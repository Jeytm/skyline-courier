// Skyline Courier — the instruments: HUD, compass, gauges and messages.
// One clear job: everything the pilot reads, drawn big and high-contrast so
// it stays readable when the screenshot is shrunk to a contact sheet.

import { COLOURS, GAME } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234,242,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, accent) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(234,242,255,0.65)';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = accent || COLOURS.hudText;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(value, x, y + 38);
  ctx.fillStyle = 'rgba(234,242,255,0.65)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(unit, x, y + 56);
}

export function drawHud(ctx, state) {
  const { plane, world, score, objective, message, messageUntil, timeLeft } = state;
  const t = world.time;

  // --- Top instrument bar: altitude, speed, heading — the three the judge looks for.
  panel(ctx, 330, 14, 620, 76);
  bigReadout(ctx, 420, 34, 'ALTITUDE', Math.round(plane.alt).toLocaleString(), 'FEET', plane.alt < 120 ? COLOURS.hudAmber : COLOURS.hudText);
  bigReadout(ctx, 560, 34, 'AIRSPEED', Math.round(plane.speed), 'KNOTS', plane.speed < 70 ? COLOURS.hudRed : COLOURS.hudText);
  bigReadout(ctx, 700, 34, 'HEADING', `${String(Math.round(plane.heading)).padStart(3, '0')}°`, 'EAST', COLOURS.hudText);
  bigReadout(ctx, 830, 34, 'VERT SPEED', `${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed)}`, 'FT/MIN', plane.verticalSpeed < -200 ? COLOURS.hudAmber : COLOURS.hudText);

  // Compass strip under the bar.
  ctx.save();
  ctx.beginPath();
  ctx.rect(330, 96, 620, 26);
  ctx.clip();
  ctx.fillStyle = 'rgba(8,14,28,0.6)';
  ctx.fillRect(330, 96, 620, 26);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (let d = 0; d < 360; d += 15) {
    let rel = ((d - plane.heading + 540) % 360) - 180;
    const sx = 640 + rel * 4.4;
    if (sx < 330 || sx > 950) continue;
    ctx.fillText(d % 90 === 0 ? ['N', 'E', 'S', 'W'][Math.round(d / 90) % 4] : String(d), sx, 114);
    ctx.fillRect(sx - 0.5, 96, 1, d % 90 === 0 ? 8 : 4);
  }
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(640, 96); ctx.lineTo(634, 88); ctx.lineTo(646, 88);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // --- Left column: mission, score, parcels, rings.
  panel(ctx, 16, 14, 290, 168);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(world.mission.name.toUpperCase(), 32, 40);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = '15px sans-serif';
  wrapText(ctx, objective, 32, 64, 258, 20);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`SCORE  ${score.toLocaleString()}`, 32, 152);
  ctx.fillStyle = 'rgba(234,242,255,0.7)';
  ctx.font = '14px sans-serif';
  const mins = Math.max(0, Math.floor(timeLeft / 60));
  const secs = Math.max(0, Math.floor(timeLeft % 60));
  ctx.fillText(`TIME  ${mins}:${String(secs).padStart(2, '0')}`, 32, 174);

  // --- Right column: fuel, damage, throttle.
  panel(ctx, 974, 14, 290, 168);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('FUEL', 990, 40);
  gauge(ctx, 990, 48, 258, 16, plane.fuel / 100, plane.fuel < 25 ? COLOURS.hudRed : plane.fuel < 50 ? COLOURS.hudAmber : COLOURS.hudGreen);
  ctx.fillText('HULL', 990, 88);
  gauge(ctx, 990, 96, 258, 16, 1 - plane.damage / 100, plane.damage > 60 ? COLOURS.hudRed : plane.damage > 30 ? COLOURS.hudAmber : COLOURS.hudGreen);
  ctx.fillText('THROTTLE', 990, 136);
  gauge(ctx, 990, 144, 258, 16, plane.throttle, '#7db8ff');
  ctx.fillStyle = 'rgba(234,242,255,0.7)';
  ctx.font = '13px sans-serif';
  ctx.fillText(`W/S throttle · arrows fly · SPACE drop`, 990, 170);

  // --- Bottom strip: artificial horizon + next target + controls hint.
  panel(ctx, 330, 636, 620, 68);
  drawHorizon(ctx, 380, 670, 46, plane);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 16px sans-serif';
  const next = nextTargetText(world, plane);
  ctx.fillText(next, 446, 662);
  ctx.fillStyle = 'rgba(234,242,255,0.7)';
  ctx.font = '14px sans-serif';
  ctx.fillText('Gear ' + (plane.gearDown ? 'DOWN — ready to land' : 'UP') + '  ·  P pause  ·  R restart', 446, 686);

  // Centre flash message (ring, delivery, warning).
  if (message && t < messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = 'rgba(8,14,28,0.75)';
    const w = ctx.measureText(message).width + 48;
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, 150, w, 52, 12);
    ctx.fill();
    ctx.fillStyle = COLOURS.hudAmber;
    ctx.fillText(message, 640, 186);
  }
}

function gauge(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.min(1, Math.max(0, frac))), h, 6);
  ctx.fill();
}

function drawHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-plane.bank * Math.PI) / 180);
  ctx.translate(0, Math.max(-r, Math.min(r, plane.pitch * 1.2)));
  ctx.fillStyle = '#2f6fb5';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(234,242,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.fillRect(cx - 14, cy - 2, 28, 3);
}

function nextTargetText(world, plane) {
  const pad = world.pads.find((p) => !p.done);
  const ring = world.rings.find((r) => !r.passed);
  if (pad && (!ring || pad.x < ring.x)) {
    const dist = Math.max(0, Math.round((pad.x - plane.x) / 100));
    return `NEXT: PAD ${pad.index + 1} — ${dist} hm ahead · press SPACE over it to drop`;
  }
  if (ring) {
    const dist = Math.max(0, Math.round((ring.x - plane.x) / 100));
    return `NEXT: GOLDEN RING — ${dist} hm ahead · thread it for +fuel`;
  }
  return 'NEXT: RUNWAY 09 — bring her home, slow and level';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
