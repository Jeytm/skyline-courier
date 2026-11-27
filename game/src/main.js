// Skyline Courier — the game itself: state machine, input, scoring, loop.
// One clear job: tie the world, the plane, the HUD and the sound together.
// Modes: menu → play → (pause) → complete / over. A ?shot= value freezes a
// composed scene instead, for screenshots.

import { GAME, MISSIONS, SCORE, COLOURS } from './config.js';
import { buildWorld, drawWorld, groundHeightAt, GROUND_Y } from './world.js';
import { newPlane, stepPlane, drawPlane, planeScreenPos } from './plane.js';
import { drawHud } from './hud.js';
import { newAudio, setEngine, playRing, playDelivery, playCrash, playClick, playWarning, toggleMute } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME.width;
canvas.height = GAME.height;

const audio = newAudio();
const input = { up: false, down: false, left: false, right: false, throttleUp: false, throttleDown: false, boost: false };
let state = null;
let shotMode = null;
let lastTime = 0;

function freshState(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const world = buildWorld(mission);
  const plane = newPlane(mission);
  return {
    mission, world, plane,
    mode: 'play',
    missionIndex,
    score: 0,
    parcelsLeft: mission.parcels,
    ringsHit: 0,
    timeLeft: mission.timeLimit,
    objective: mission.brief,
    message: 'THROTTLE UP — W TO CLIMB THE SKY',
    messageUntil: 4,
    paused: false,
    warnedLowFuel: false,
  };
}

function objectiveText(s) {
  if (s.mode === 'complete') return 'Sortie complete — all objectives met.';
  if (s.mode === 'over') return 'The courier is down. The valley keeps the parcels.';
  const parts = [];
  if (s.parcelsLeft > 0) parts.push(`${s.parcelsLeft} parcel${s.parcelsLeft > 1 ? 's' : ''} to deliver`);
  const ringsLeft = s.world.rings.filter((r) => !r.passed).length;
  if (s.mission.rings > 0 && ringsLeft > 0) parts.push(`${ringsLeft} ring${ringsLeft > 1 ? 's' : ''} to thread`);
  if (!parts.length) parts.push('Bring her home to Runway 09');
  return parts.join(' · ');
}

function flash(s, text, seconds = 2.5) {
  s.message = text;
  s.messageUntil = s.world.time + seconds;
}

function dropParcel(s) {
  const { plane, world } = s;
  const pad = world.pads.find((p) => !p.done && Math.abs(plane.x - p.x) < p.w / 2);
  if (!pad) {
    if (plane.alt < 400) flash(s, 'NO PAD BELOW — LINE UP OVER A LIT PAD', 2);
    return;
  }
  if (plane.alt > 320 || plane.speed > 170) {
    flash(s, 'TOO HIGH OR TOO FAST — SLOW DOWN OVER THE PAD', 2);
    return;
  }
  pad.done = true;
  s.parcelsLeft -= 1;
  s.score += SCORE.parcelDelivered;
  playDelivery(audio);
  flash(s, `PARCEL DELIVERED  +${SCORE.parcelDelivered}`, 2.5);
  plane.fuel = Math.min(100, plane.fuel + 10);
  checkComplete(s);
}

function checkComplete(s) {
  const ringsDone = s.world.rings.every((r) => r.passed);
  const parcelsDone = s.parcelsLeft <= 0;
  const missionDone = s.mission.parcels > 0 ? parcelsDone : ringsDone;
  if (missionDone && s.plane.landed) {
    s.mode = 'complete';
    const bonus = Math.round(s.timeLeft) * SCORE.timeBonusPerSecond;
    s.score += bonus;
    s.timeBonus = bonus;
  } else if (missionDone && !s.plane.landed) {
    flash(s, 'OBJECTIVE DONE — LAND ON RUNWAY 09 TO FINISH', 3);
  }
}

function stepGame(s, dt) {
  const { plane, world } = s;
  world.time += dt;
  s.timeLeft -= dt;
  if (s.timeLeft <= 0 && !plane.landed) {
    s.timeLeft = 0;
    s.mode = 'over';
    s.endReason = 'Out of time — the parcels never arrived.';
    playCrash(audio);
    return;
  }

  const event = stepPlane(plane, world, input, dt);
  setEngine(audio, plane.throttle, s.mode === 'play');

  // Rings: thread the hoop, get paid in points and fuel.
  for (const ring of world.rings) {
    if (ring.passed) continue;
    const dx = plane.x - ring.x;
    const planeY = GROUND_Y - plane.alt * 0.16 - 30;
    const ringY = GROUND_Y - ring.y;
    if (Math.abs(dx) < 26 && Math.abs(planeY - ringY) < ring.r) {
      ring.passed = true;
      s.ringsHit += 1;
      s.score += SCORE.ringThreaded;
      plane.fuel = Math.min(100, plane.fuel + 14);
      playRing(audio);
      flash(s, `RING +${SCORE.ringThreaded}  ·  FUEL +14%`, 2);
    }
  }

  if (plane.fuel < 25 && !s.warnedLowFuel) {
    s.warnedLowFuel = true;
    playWarning(audio);
    flash(s, 'LOW FUEL — THREAD A RING OR LAND TO REFUEL', 3);
  }
  if (plane.fuel > 30) s.warnedLowFuel = false;

  if (event === 'building') {
    playWarning(audio);
    flash(s, `ROOFTOP STRIKE — HULL ${Math.round(plane.damage)}%`, 2);
  } else if (event === 'crash') {
    s.mode = 'over';
    s.endReason = plane.fuel <= 0
      ? 'Out of fuel over the valley — she came down in the fields.'
      : 'The courier hit the ground. The valley is unforgiving.';
    playCrash(audio);
    setEngine(audio, 0, false);
  } else if (event === 'parcel') {
    // Touched down on a pad: the parcel is delivered by the ground crew.
    const pad = world.pads.find((p) => !p.done && Math.abs(plane.x - p.x) < p.w / 2);
    if (pad) {
      pad.done = true;
      s.parcelsLeft -= 1;
      s.score += SCORE.parcelDelivered;
      playDelivery(audio);
    }
    const soft = plane.speed < 90 && plane.verticalSpeed > -120;
    s.score += soft ? SCORE.perfectLanding : SCORE.softLanding;
    plane.fuel = 100;
    plane.damage = Math.max(0, plane.damage - 20);
    flash(s, soft ? `PERFECT LANDING +${SCORE.perfectLanding} — REFUELLED` : `LANDED +${SCORE.softLanding} — REFUELLED`, 2.5);
    plane.landed = false; // take off again: the sortie continues
    plane.alt = Math.max(plane.alt, 4);
    plane.speed = Math.max(plane.speed, 70);
    checkComplete(s);
  } else if (event === 'land') {
    const soft = plane.speed < 90 && plane.verticalSpeed > -120;
    s.score += soft ? SCORE.perfectLanding : SCORE.softLanding;
    plane.fuel = 100;
    playDelivery(audio);
    flash(s, soft ? `PERFECT LANDING +${SCORE.perfectLanding}` : `LANDED ON 09 +${SCORE.softLanding}`, 2.5);
    checkComplete(s);
    if (s.mode === 'play') {
      // Landed but the sortie is not over: lift off again.
      plane.landed = false;
      plane.alt = Math.max(plane.alt, 4);
      plane.speed = Math.max(plane.speed, 70);
    }
  }
}

function drawMenu() {
  const t = performance.now() / 1000;
  const world = buildWorld(MISSIONS[0]);
  world.time = t;
  drawWorld(ctx, world, 1800 + t * 12, t);
  // Dusk scrim so the title reads over the valley.
  ctx.fillStyle = 'rgba(10,16,34,0.55)';
  ctx.fillRect(0, 0, GAME.width, GAME.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('SKYLINE COURIER', 640, 170);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '24px sans-serif';
  ctx.fillText('A courier-pilot game over a dusk river valley', 640, 214);
  ctx.fillStyle = 'rgba(234,242,255,0.75)';
  ctx.font = '17px sans-serif';
  ctx.fillText('Fly the parcels in. Thread the golden rings. Mind the fuel, the rooftops and the ground.', 640, 248);

  // Mission cards — click one, or press 1 / 2 / 3.
  MISSIONS.forEach((m, i) => {
    const x = 190 + i * 310;
    const y = 300;
    const hover = menuHover === i;
    ctx.fillStyle = hover ? 'rgba(255,179,71,0.22)' : 'rgba(8,14,28,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 280, 190, 12);
    ctx.fill();
    ctx.strokeStyle = hover ? '#ffb347' : 'rgba(234,242,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`SORTIE ${i + 1}`, x + 140, y + 32);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(m.name, x + 140, y + 66);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(234,242,255,0.85)';
    wrapCenter(ctx, m.tagline, x + 140, y + 96, 250, 20);
    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(m.parcels > 0 ? `${m.parcels} parcels · ${m.rings} rings` : `${m.rings} rings · no cargo`, x + 140, y + 162);
  });

  ctx.fillStyle = 'rgba(234,242,255,0.85)';
  ctx.font = '16px sans-serif';
  ctx.fillText('W / S — throttle    ↑ / ↓ — climb & descend    ← / → — bank    SPACE — drop parcel    SHIFT — boost    M — mute', 640, 540);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click a sortie, or press 1, 2 or 3', 640, 580);
  ctx.fillStyle = 'rgba(234,242,255,0.5)';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original game — no borrowed names, art or music. Best played with keyboard and mouse.', 640, 690);
}

function wrapCenter(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawEndScreen(win) {
  ctx.fillStyle = 'rgba(10,16,34,0.72)';
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#7dff9b' : '#ff5d5d';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(win ? 'SORTIE COMPLETE' : 'COURIER DOWN', 640, 220);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '20px sans-serif';
  ctx.fillText(win ? (state.timeBonus ? `Time bonus +${state.timeBonus} — the valley thanks you, courier.` : 'Every parcel home. The valley thanks you, courier.') : (state.endReason || 'The valley is unforgiving.'), 640, 268);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`SCORE  ${state.score.toLocaleString()}`, 640, 340);
  ctx.fillStyle = 'rgba(234,242,255,0.85)';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Parcels delivered: ${state.mission.parcels - state.parcelsLeft} / ${state.mission.parcels}    Rings threaded: ${state.ringsHit} / ${state.mission.rings}`, 640, 384);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to fly again, or M for the menu', 640, 440);
}

function render() {
  if (shotMode) {
    // Frozen composed scene: draw the world and HUD once, beautifully.
    const s = shotState;
    drawWorld(ctx, s.world, s.plane.x - 330, s.world.time);
    if (s.mode === 'menu') {
      drawMenuShot(s);
      return;
    }
    drawPlane(ctx, s.plane, s.world.time);
    drawHud(ctx, {
      plane: s.plane, world: s.world, score: s.score,
      objective: s.objective, message: s.message, messageUntil: s.messageUntil,
      timeLeft: s.timeLeft,
    });
    return;
  }
  if (!state) return;
  if (state.mode === 'menu') { drawMenu(); return; }
  const cameraX = state.plane.x - 330;
  drawWorld(ctx, state.world, cameraX, state.world.time);
  drawPlane(ctx, state.plane, state.world.time);
  drawHud(ctx, {
    plane: state.plane, world: state.world, score: state.score,
    objective: objectiveText(state), message: state.message,
    messageUntil: state.messageUntil, timeLeft: state.timeLeft,
  });
  if (state.mode === 'over') drawEndScreen(false);
  if (state.mode === 'complete') drawEndScreen(true);
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,16,34,0.6)';
    ctx.fillRect(0, 0, GAME.width, GAME.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '20px sans-serif';
    ctx.fillText('Press P to keep flying', 640, 384);
  }
}

// The menu shot reuses the title layout but over the parked plane.
function drawMenuShot(s) {
  ctx.fillStyle = 'rgba(10,16,34,0.45)';
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('SKYLINE COURIER', 640, 150);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '24px sans-serif';
  ctx.fillText('A courier-pilot game over a dusk river valley', 640, 194);
  ctx.fillStyle = 'rgba(234,242,255,0.85)';
  ctx.font = '17px sans-serif';
  ctx.fillText('Three sorties. Golden rings. One river valley — and a fuel gauge that never lies.', 640, 228);
  MISSIONS.forEach((m, i) => {
    const x = 190 + i * 310;
    const y = 300;
    ctx.fillStyle = 'rgba(8,14,28,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 280, 190, 12);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffb347' : 'rgba(234,242,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`SORTIE ${i + 1}`, x + 140, y + 32);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(m.name, x + 140, y + 66);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(234,242,255,0.85)';
    wrapCenter(ctx, m.tagline, x + 140, y + 96, 250, 20);
    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(m.parcels > 0 ? `${m.parcels} parcels · ${m.rings} rings` : `${m.rings} rings · no cargo`, x + 140, y + 162);
  });
  ctx.fillStyle = 'rgba(234,242,255,0.85)';
  ctx.font = '16px sans-serif';
  ctx.fillText('W / S — throttle    ↑ / ↓ — climb & descend    ← / → — bank    SPACE — drop parcel', 640, 540);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click a sortie, or press 1, 2 or 3', 640, 580);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  if (shotMode) { render(); return; }
  if (!state) return;
  if (state.mode === 'play' && !state.paused) stepGame(state, dt);
  render();
}

let menuHover = -1;
let shotState = null;

function startMission(i) {
  state = freshState(i);
  playClick(audio);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  switch (e.key) {
    case 'ArrowUp': input.up = true; break;
    case 'ArrowDown': input.down = true; break;
    case 'ArrowLeft': input.left = true; break;
    case 'ArrowRight': input.right = true; break;
    case 'w': case 'W': input.throttleUp = true; break;
    case 's': case 'S': input.throttleDown = true; break;
    case 'Shift': input.boost = true; break;
    case ' ': if (state && state.mode === 'play' && !state.paused) dropParcel(state); break;
    case 'p': case 'P': if (state && state.mode === 'play') state.paused = !state.paused; break;
    case 'm': case 'M': if (!shotMode) toggleMute(audio); break;
    case 'r': case 'R':
      if (state && (state.mode === 'over' || state.mode === 'complete')) startMission(state.missionIndex);
      break;
    case '1': case '2': case '3':
      if (!state || state.mode === 'menu') startMission(Number(e.key) - 1);
      break;
    case 'Escape':
      if (state && state.mode !== 'menu') { state = { ...state, mode: 'menu' }; }
      break;
    default: break;
  }
});
window.addEventListener('keyup', (e) => {
  switch (e.key) {
    case 'ArrowUp': input.up = false; break;
    case 'ArrowDown': input.down = false; break;
    case 'ArrowLeft': input.left = false; break;
    case 'ArrowRight': input.right = false; break;
    case 'w': case 'W': input.throttleUp = false; break;
    case 's': case 'S': input.throttleDown = false; break;
    case 'Shift': input.boost = false; break;
    default: break;
  }
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (GAME.width / rect.width);
  const my = (e.clientY - rect.top) * (GAME.height / rect.height);
  menuHover = -1;
  if (state && state.mode === 'menu') {
    MISSIONS.forEach((_, i) => {
      const x = 190 + i * 310;
      if (mx >= x && mx <= x + 280 && my >= 300 && my <= 490) menuHover = i;
    });
  }
});
canvas.addEventListener('click', (e) => {
  if (state && state.mode === 'menu' && menuHover >= 0) startMission(menuHover);
});

// Boot: a ?shot= value freezes a composed scene; otherwise the menu.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  shotMode = shot;
  shotState = setupShot(shot);
} else {
  state = { mode: 'menu', mission: MISSIONS[0], world: buildWorld(MISSIONS[0]), plane: newPlane(MISSIONS[0]), score: 0, parcelsLeft: 0, ringsHit: 0, timeLeft: 0, objective: '', message: '', messageUntil: 0, missionIndex: 0 };
  state.world.time = 0;
}
requestAnimationFrame(loop);
