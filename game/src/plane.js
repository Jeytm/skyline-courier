// Skyline Courier — the courier aircraft: flight model and drawing.
// One clear job: how the plane flies (throttle, pitch, wind, fuel, damage)
// and how it looks (a built little prop plane, not a triangle).

import { COLOURS, GAME, PLANE } from './config.js';
import { GROUND_Y, groundHeightAt, buildingTopAt } from './world.js';

export function newPlane(mission) {
  return {
    x: 700, // world px along the valley
    alt: 0, // ft above the valley floor
    speed: 0, // kt
    pitch: 0, // degrees, nose up positive
    throttle: 0, // 0..1
    fuel: mission.fuelStart,
    damage: 0,
    heading: 90, // degrees — the valley runs due east
    verticalSpeed: 0, // ft/min, for the HUD and landing judgement
    gearDown: false,
    crashed: false,
    landed: false,
    particles: [],
    propAngle: 0,
    bank: 0, // degrees of roll, for the drawing and the heading drift
  };
}

// One physics step. Input: {up, down, left, right, throttleUp, throttleDown,
// boost}. Returns an event string ('ring' handled by caller, 'crash', 'land',
// 'fuel-empty') or null.
export function stepPlane(plane, world, input, dt) {
  if (plane.crashed || plane.landed) return null;
  const mission = world.mission;

  // Throttle: W/S or Up/Down on the throttle axis, Shift for a short boost.
  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.7);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.9);
  if (input.boost && plane.fuel > 0) plane.throttle = 1;

  // Pitch: ArrowUp climbs, ArrowDown descends; the nose follows smoothly.
  const pitchTarget = input.up ? 14 : input.down ? -12 : 0;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 3.2);

  // Bank: A/D or Left/Right roll the wings and drift the heading.
  const bankTarget = input.left ? -22 : input.right ? 22 : 0;
  plane.bank += (bankTarget - plane.bank) * Math.min(1, dt * 3.5);
  plane.heading = 90 + plane.bank * 0.55 + Math.sin(world.time * 0.4) * 1.5;

  // Wind gusts shove the nose in the storm sortie.
  const gust = mission.wind > 0
    ? Math.sin(world.time * 1.7 + plane.x * 0.002) * mission.wind
    : 0;

  // Speed chases the throttle; drag grows with the square of speed.
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.speed -= plane.speed * plane.speed * 0.000004 * dt * 60;
  if (plane.speed < 0) plane.speed = 0;

  // Lift: enough speed and the wing flies; too little and she sinks.
  const liftFactor = Math.min(1, plane.speed / 95);
  const climb = (plane.pitch / 14) * PLANE.climbRate * liftFactor;
  const sink = (1 - liftFactor) * PLANE.sinkRate + (plane.throttle < 0.15 ? 60 : 0);
  plane.verticalSpeed = climb - sink + gust * 2;
  plane.alt += (plane.verticalSpeed * dt) / 60;
  if (plane.alt > GAME.maxAltitude) { plane.alt = GAME.maxAltitude; plane.verticalSpeed = 0; }
  plane.x += (plane.speed * 1.45 + plane.bank * 0.4) * dt; // kt to world px/s, roughly
  if (plane.x > GAME.worldLength) plane.x = GAME.worldLength;

  // Fuel: throttle burns it; the boost drinks it.
  const burn = (PLANE.fuelBurnCruise + plane.throttle * (PLANE.fuelBurnFull - PLANE.fuelBurnCruise))
    * (input.boost ? 1.6 : 1) * (mission.id === 'storm-courier' ? 1.25 : 1);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0 && plane.throttle > 0.25) plane.throttle = 0.25;

  plane.propAngle += dt * (6 + plane.throttle * 30);
  plane.gearDown = plane.alt < 260 && plane.speed < 150;

  // Exhaust puffs, denser at full throttle.
  if (Math.random() < plane.throttle * 0.55) {
    plane.particles.push({ x: plane.x - 34, y: plane.alt, life: 0.7, size: 3 + Math.random() * 4 });
  }
  for (const p of plane.particles) p.life -= dt;
  plane.particles = plane.particles.filter((p) => p.life > 0);

  // --- The ground, the buildings and the runway decide the flight's end. ---
  const ground = groundHeightAt(world, plane.x);
  const building = buildingTopAt(world, plane.x);
  const overRunway = Math.abs(plane.x - world.runway.x) < world.runway.w / 2;
  const pad = world.pads.find((pd) => Math.abs(plane.x - pd.x) < pd.w / 2 && !pd.done);

  if (building !== null && plane.alt < building) {
    plane.damage += PLANE.buildingHitDamage;
    plane.alt = building + 30; // bounce off the rooftop, hurting
    plane.speed *= 0.55;
    if (plane.damage >= PLANE.maxDamage) { plane.crashed = true; return 'crash'; }
    return 'building';
  }

  if (plane.alt <= ground) {
    if ((overRunway || pad) && plane.verticalSpeed > -260 && plane.speed < 175) {
      plane.alt = ground;
      plane.landed = true;
      return pad ? 'parcel' : 'land';
    }
    plane.damage += PLANE.terrainHitDamage;
    plane.alt = ground;
    plane.crashed = true;
    return 'crash';
  }

  if (plane.fuel <= 0 && plane.alt <= ground + 2) {
    plane.crashed = true;
    return 'crash';
  }
  return null;
}

// Screen position of the plane: fixed on the canvas, the world scrolls.
export function planeScreenPos(plane) {
  return { x: 330, y: GROUND_Y - plane.alt * 0.16 - 30 };
}

export function drawPlane(ctx, plane, t) {
  const { x, y } = planeScreenPos(plane);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-plane.pitch * Math.PI) / 180 + (plane.bank * Math.PI) / 180 * 0.12);

  // Shadow on the ground far below, faint when high.
  ctx.restore();
  const shadowAlpha = Math.max(0.04, 0.3 - plane.alt / 4000);
  ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(x + 40, GROUND_Y + 6, 46, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.2, 1.2);
  ctx.rotate((-plane.pitch * Math.PI) / 180);

  // Exhaust puffs behind the tail.
  for (const p of plane.particles) {
    ctx.fillStyle = `rgba(220,220,220,${p.life * 0.4})`;
    ctx.beginPath();
    ctx.arc(-46 - (0.7 - p.life) * 60, 4 + (Math.random() - 0.5) * 6, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail, fuselage, wing, cockpit, prop — a built little courier plane.
  ctx.fillStyle = COLOURS.planeTrim;
  ctx.beginPath(); // tail fin
  ctx.moveTo(-34, -4); ctx.lineTo(-52, -30); ctx.lineTo(-40, -30); ctx.lineTo(-24, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.planeBody;
  ctx.beginPath(); // fuselage
  ctx.moveTo(-52, 2);
  ctx.quadraticCurveTo(-30, -14, 6, -12);
  ctx.quadraticCurveTo(38, -10, 48, 0);
  ctx.quadraticCurveTo(38, 8, 6, 10);
  ctx.quadraticCurveTo(-30, 12, -52, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.planeBelly; // belly stripe
  ctx.beginPath();
  ctx.moveTo(-40, 6); ctx.quadraticCurveTo(0, 11, 44, 3); ctx.lineTo(40, 7); ctx.quadraticCurveTo(0, 12, -40, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe8ff'; // cockpit glass
  ctx.beginPath();
  ctx.ellipse(16, -9, 13, 7, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.planeTrim; // wing
  ctx.beginPath();
  ctx.moveTo(-6, 2); ctx.lineTo(14, 26); ctx.lineTo(26, 26); ctx.lineTo(12, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3e0'; // fuselage lettering
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKYLINE', -8, 1);

  // Spinning prop + spinner.
  ctx.save();
  ctx.translate(50, -1);
  ctx.rotate(plane.propAngle);
  ctx.strokeStyle = 'rgba(30,30,40,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 26); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath(); ctx.arc(50, -1, 5, 0, Math.PI * 2); ctx.fill();

  // Navigation lights: red left, green right, blinking white tail.
  ctx.fillStyle = '#ff4444';
  ctx.beginPath(); ctx.arc(8, 26, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37ff7a';
  ctx.beginPath(); ctx.arc(14, -12, 3, 0, Math.PI * 2); ctx.fill();
  if (Math.floor(t * 2) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-52, 2, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
