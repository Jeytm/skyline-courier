// Skyline Courier — shared tuning and mission definitions.
// One clear job: every number the rest of the game balances on lives here,
// so a tweak never means hunting through the physics or the renderer.

export const GAME = {
  width: 1280,
  height: 720,
  gravity: 26, // ft/s^2 of sink the wing must fight at low speed
  maxAltitude: 3200, // ft, the ceiling the HUD and the sky both respect
  groundScroll: 1, // world scrolls left-to-right past a fixed camera
  worldLength: 14000, // px of flyable valley, runway to runway
};

export const PLANE = {
  minSpeed: 55, // kt — below this the wing stops flying
  cruiseSpeed: 130, // kt — the throttle's happy middle
  maxSpeed: 235, // kt — full throttle, level, clean
  climbRate: 420, // ft/min at full power and best pitch
  sinkRate: 260, // ft/min gliding with the throttle closed
  fuelBurnCruise: 0.32, // % per second at cruise throttle
  fuelBurnFull: 0.62, // % per second at full throttle
  fuelPerRing: 14, // % refunded for threading a ring
  maxDamage: 100,
  buildingHitDamage: 34,
  terrainHitDamage: 60,
};

export const SCORE = {
  parcelDelivered: 500,
  ringThreaded: 150,
  softLanding: 200,
  perfectLanding: 350, // touchdown under 90 kt and under 120 ft/min sink
  timeBonusPerSecond: 5, // leftover seconds on a timed sortie
};

// Three sorties, three different decisions. The menu offers all three;
// the campaign plays them in order.
export const MISSIONS = [
  {
    id: 'harbour-run',
    name: 'Harbour Run',
    tagline: 'Three parcels, three pads, one river valley.',
    brief: 'Lift off from Skyline Field, drop a parcel on each lit pad, and bring her home. Watch the fuel gauge — rings top it up.',
    parcels: 3,
    rings: 6,
    fuelStart: 100,
    wind: 0,
    timeLimit: 300, // seconds
    pads: [2600, 6200, 10100],
    runwayAt: 12400,
  },
  {
    id: 'ring-rally',
    name: 'Ring Rally',
    tagline: 'Eight rings over the old town. No cargo, just nerve.',
    brief: 'Thread every golden ring above the rooftops. Rings pay fuel and points; the town pays no forgiveness for clipping a chimney.',
    parcels: 0,
    rings: 8,
    fuelStart: 85,
    wind: 6,
    timeLimit: 240,
    pads: [],
    runwayAt: 12400,
  },
  {
    id: 'storm-courier',
    name: 'Storm Courier',
    tagline: 'Four parcels through a gusting dusk storm.',
    brief: 'The weather turned. Gusts shove the nose around, fuel burns faster, and four pads still need their parcels before dark.',
    parcels: 4,
    rings: 5,
    fuelStart: 100,
    wind: 16,
    timeLimit: 360,
    pads: [2400, 5200, 8300, 11200],
    runwayAt: 13000,
  },
];

export const COLOURS = {
  skyTop: '#1c2f5e',
  skyMid: '#e8804f',
  skyLow: '#f7c873',
  sun: '#ffd98a',
  mountainFar: '#5a4a7d',
  mountainNear: '#3c3358',
  ground: '#2e4a2f',
  groundLight: '#55703a',
  river: '#3f7fb5',
  cityRoof: '#2b2f45',
  cityWall: '#454b6b',
  windowLit: '#ffd166',
  runway: '#33363e',
  runwayMark: '#f5f2e8',
  ring: '#ffc233',
  ringGlow: 'rgba(255,194,51,0.35)',
  hudPanel: 'rgba(8,14,28,0.72)',
  hudText: '#eaf2ff',
  hudAmber: '#ffb347',
  hudGreen: '#7dff9b',
  hudRed: '#ff5d5d',
  planeBody: '#ff8c42',
  planeBelly: '#fff3e0',
  planeTrim: '#1d3557',
};
