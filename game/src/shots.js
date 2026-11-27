// Skyline Courier — screenshot scenes.
// One clear job: put the game into a composed, deterministic state for each
// ?shot= value, using only the game's own rendering. These are real renders
// of the game's code, frozen mid-flight so a screenshot catches the best
// moment instead of a random frame.

import { MISSIONS } from './config.js';
import { buildWorld } from './world.js';
import { newPlane } from './plane.js';

// Returns { mission, world, plane, mode, score, parcelsLeft, ringsHit,
// timeLeft, objective, message, messageUntil } for the named shot.
export function setupShot(name) {
  const mission = MISSIONS[0]; // Harbour Run: parcels, rings and runway all in one valley
  const world = buildWorld(mission);
  const plane = newPlane(mission);
  world.time = 6;

  if (name === 'start') {
    // Title screen: the plane parked on the runway at dusk, city behind.
    plane.x = world.runway.x - 700;
    plane.alt = 0;
    plane.speed = 0;
    plane.throttle = 0;
    world.rings.forEach((r) => { r.passed = true; }); // clean sky behind the title
    return {
      mission, world, plane, mode: 'menu', score: 0,
      parcelsLeft: mission.parcels, ringsHit: 0, timeLeft: mission.timeLimit,
      objective: 'Lift off from Skyline Field and deliver 3 parcels.',
      message: '', messageUntil: 0,
    };
  }

  if (name === 'land') {
    // Final approach: gear down, low and slow, runway 09 filling the frame.
    plane.x = world.runway.x - 550;
    plane.alt = 190;
    plane.speed = 118;
    plane.throttle = 0.42;
    plane.pitch = -4;
    plane.gearDown = true;
    plane.fuel = 61;
    world.pads.forEach((p) => { p.done = true; });
    world.rings.forEach((r) => { r.passed = true; });
    return {
      mission, world, plane, mode: 'play', score: 1850,
      parcelsLeft: 0, ringsHit: 4, timeLeft: 142,
      objective: 'All parcels delivered — bring her home to Runway 09.',
      message: 'FINAL APPROACH — RUNWAY 09', messageUntil: 999,
    };
  }

  // 'play' (and any unknown value): the money shot. Mid-flight over the lit
  // city, a golden ring just ahead, the river behind, full HUD lit.
  plane.x = 7900;
  plane.alt = 1180;
  plane.speed = 168;
  plane.throttle = 0.72;
  plane.pitch = 3;
  plane.fuel = 74;
  plane.damage = 0;
  world.rings[0].passed = true;
  world.rings[1].passed = true;
  world.pads[0].done = true;
  world.pads[1].done = true;
  return {
    mission, world, plane, mode: 'play', score: 1150,
    parcelsLeft: 1, ringsHit: 2, timeLeft: 213,
    objective: 'Deliver 1 more parcel — thread rings for fuel.',
    message: 'RING +150  ·  FUEL +14%', messageUntil: 999,
  };
}
