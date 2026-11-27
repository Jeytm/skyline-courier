// Skyline Courier — the valley: terrain, sky, city, river, runway and rings.
// One clear job: build the world from a seed and draw everything that is not
// the aircraft or the instruments. The physics asks it two questions only:
// groundHeightAt(x) and what, if anything, the plane just hit.

import { COLOURS, GAME, MISSIONS } from './config.js';
import { mulberry32, hashSeed } from './random.js';

const GROUND_Y = 640; // px on screen where flat ground sits (sea level of the valley)

// Gentle rolling ground profile, in feet of elevation above the valley floor.
function groundElevationAt(worldX, seed) {
  const s = Math.sin(worldX * 0.00042 + seed) * 46
    + Math.sin(worldX * 0.0011 + seed * 2.7) * 22
    + Math.sin(worldX * 0.0029 + seed * 5.1) * 9;
  return Math.max(0, s);
}

export function buildWorld(mission) {
  const rand = mulberry32(hashSeed(mission.id));
  const seed = rand() * 10;

  // The river cuts the valley at a fixed crossing; the city hugs its far bank.
  const river = { x: 4300, width: 620 };
  const city = { x0: 5100, x1: 9800, buildings: [] };
  let bx = city.x0;
  while (bx < city.x1) {
    const w = 90 + rand() * 130;
    const h = 90 + rand() * 170;
    const windows = [];
    const cols = Math.max(2, Math.floor(w / 26));
    const rows = Math.max(3, Math.floor(h / 30));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.55) windows.push({ c, r, lit: rand() < 0.75 });
      }
    }
    city.buildings.push({ x: bx, w, h, windows, cols, rows, roof: rand() < 0.3 });
    bx += w + 24 + rand() * 40;
  }

  // Golden rings hang in the sky along the route, one per gap between stops.
  const rings = [];
  const stops = [...mission.pads, mission.runwayAt].sort((a, b) => a - b);
  let prev = 900;
  const ringXs = [];
  for (const stop of stops) {
    ringXs.push(prev + (stop - prev) * 0.55);
    prev = stop;
  }
  while (ringXs.length < mission.rings) ringXs.push(1200 + ringXs.length * 1500);
  for (let i = 0; i < mission.rings; i++) {
    rings.push({
      x: ringXs[i % ringXs.length] + (i >= stops.length ? 900 : 0),
      y: 300 - (i % 3) * 55, // altitude band in px above the ground line
      r: 46,
      passed: false,
    });
  }

  const pads = mission.pads.map((x, i) => ({ x, index: i, done: false, w: 220 }));
  const runway = { x: mission.runwayAt, w: 560 };

  return { mission, seed, river, city, rings, pads, runway, time: 0 };
}

// Feet of terrain under a world x. The runway and pads are flat at zero.
export function groundHeightAt(world, worldX) {
  for (const pad of world.pads) {
    if (Math.abs(worldX - pad.x) < pad.w / 2) return 0;
  }
  if (Math.abs(worldX - world.runway.x) < world.runway.w / 2) return 0;
  if (worldX > world.river.x && worldX < world.river.x + world.river.width) return -6;
  return groundElevationAt(worldX, world.seed);
}

// Building top (in feet) at a world x, or null when the sky is clear there.
export function buildingTopAt(world, worldX) {
  for (const b of world.city.buildings) {
    if (worldX >= b.x && worldX <= b.x + b.w) return b.h * 0.9;
  }
  return null;
}

function drawSky(ctx, world, t) {
  const g = ctx.createLinearGradient(0, 0, 0, GAME.height);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.45, COLOURS.skyMid);
  g.addColorStop(0.75, COLOURS.skyLow);
  g.addColorStop(1, '#8a6a4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME.width, GAME.height);

  // Low dusk sun with a soft halo, fixed in the sky so the scene reads at once.
  const sunX = 1020, sunY = 190;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,217,138,0.9)');
  halo.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = COLOURS.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds, two parallax layers.
  ctx.fillStyle = 'rgba(255,235,210,0.16)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 317 + t * (6 + i * 2)) % (GAME.width + 320)) - 160;
    const cy = 60 + (i % 4) * 52;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90 + (i % 3) * 30, 16 + (i % 2) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountains(ctx, cameraX) {
  for (const [par, colour, base, amp] of [[0.25, COLOURS.mountainFar, 470, 150], [0.45, COLOURS.mountainNear, 520, 110]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, GAME.height);
    for (let sx = 0; sx <= GAME.width; sx += 32) {
      const wx = sx + cameraX * par;
      const y = base - Math.abs(Math.sin(wx * 0.0016 + par * 9)) * amp - Math.sin(wx * 0.004) * 26;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(GAME.width, GAME.height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx, world, cameraX) {
  const horizon = GROUND_Y;
  // Rolling fields, near layer.
  ctx.fillStyle = COLOURS.ground;
  ctx.beginPath();
  ctx.moveTo(0, GAME.height);
  for (let sx = 0; sx <= GAME.width; sx += 16) {
    const wx = sx + cameraX;
    ctx.lineTo(sx, horizon - groundHeightAt(world, wx) * 0.55);
  }
  ctx.lineTo(GAME.width, GAME.height);
  ctx.closePath();
  ctx.fill();

  // The river: a blue band with a moving glint.
  const rx0 = world.river.x - cameraX;
  const rx1 = rx0 + world.river.width;
  if (rx1 > 0 && rx0 < GAME.width) {
    ctx.fillStyle = COLOURS.river;
    ctx.fillRect(Math.max(0, rx0), horizon - 4, Math.min(GAME.width, rx1) - Math.max(0, rx0), GAME.height - horizon + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 4; i++) {
      const gx = rx0 + ((world.time * 30 + i * 170) % world.river.width);
      ctx.fillRect(gx, horizon + 6 + i * 8, 60, 2);
    }
  }

  // The city: lit windows against the dusk, rooftops in silhouette.
  for (const b of world.city.buildings) {
    const bx = b.x - cameraX;
    if (bx + b.w < 0 || bx > GAME.width) continue;
    const top = horizon - b.h;
    ctx.fillStyle = COLOURS.cityWall;
    ctx.fillRect(bx, top, b.w, b.h);
    ctx.fillStyle = COLOURS.cityRoof;
    ctx.fillRect(bx - 3, top - (b.roof ? 12 : 4), b.w + 6, b.roof ? 12 : 4);
    if (b.roof) {
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(bx + b.w / 2 - 3, top - 22, 6, 10); // aerial beacon
    }
    for (const win of b.windows) {
      ctx.fillStyle = win.lit ? COLOURS.windowLit : 'rgba(120,140,190,0.5)';
      ctx.fillRect(bx + 8 + win.c * ((b.w - 16) / b.cols), top + 10 + win.r * ((b.h - 20) / b.rows), 10, 12);
    }
  }
}

function drawRunwayAndPads(ctx, world, cameraX) {
  // Main runway: threshold bars, centreline dashes, edge lights, PAPI.
  const rw = world.runway;
  const rx = rw.x - cameraX;
  if (rx + rw.w > 0 && rx - rw.w < GAME.width) {
    ctx.fillStyle = COLOURS.runway;
    ctx.fillRect(rx - rw.w / 2, GROUND_Y - 2, rw.w, 14);
    ctx.fillStyle = COLOURS.runwayMark;
    for (let i = -3; i <= 3; i++) ctx.fillRect(rx + i * 70 - 22, GROUND_Y + 2, 44, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('09', rx, GROUND_Y - 26);
    // PAPI lights: two red, two white on a good glidepath.
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < 2 ? '#ff4444' : '#ffffff';
      ctx.beginPath();
      ctx.arc(rx - rw.w / 2 - 26 - i * 16, GROUND_Y - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Delivery pads: lit discs with a parcel glyph and a number.
  for (const pad of world.pads) {
    const px = pad.x - cameraX;
    if (px + pad.w / 2 < 0 || px - pad.w / 2 > GAME.width) continue;
    ctx.fillStyle = pad.done ? '#2f7d4f' : '#c98a1b';
    ctx.fillRect(px - pad.w / 2, GROUND_Y - 2, pad.w, 10);
    ctx.strokeStyle = pad.done ? '#7dff9b' : '#ffe08a';
    ctx.lineWidth = 3;
    ctx.strokeRect(px - pad.w / 2 + 8, GROUND_Y - 2, pad.w - 16, 10);
    ctx.fillStyle = '#fff3e0';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pad.done ? '✓ DELIVERED' : `PAD ${pad.index + 1} — DROP PARCEL`, px, GROUND_Y - 18);
  }
}

function drawRings(ctx, world, cameraX, t) {
  for (const ring of world.rings) {
    if (ring.passed) continue;
    const rx = ring.x - cameraX;
    const ry = GROUND_Y - ring.y;
    if (rx < -80 || rx > GAME.width + 80) continue;
    const pulse = 1 + Math.sin(t * 3 + ring.x) * 0.05;
    ctx.save();
    ctx.shadowColor = COLOURS.ring;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = COLOURS.ring;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(rx, ry, ring.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = COLOURS.ringGlow;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(rx, ry, ring.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3e0';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RING', rx, ry - ring.r - 10);
  }
}

export function drawWorld(ctx, world, cameraX, t) {
  world.time = t;
  drawSky(ctx, world, t);
  drawMountains(ctx, cameraX);
  drawGround(ctx, world, cameraX);
  drawRunwayAndPads(ctx, world, cameraX);
  drawRings(ctx, world, cameraX, t);
}

export { GROUND_Y };
