// LONG NIGHT TOW — Salvage Run in the Shattered Belt. Static config: the
// tow contract, and the numbers the judge reads on screen (salvage, hull,
// storm distance, tether, log, timer). Pilot Dara Okafor, tug Kestrel-9,
// must drag the dead freighter LONG NIGHT through the Shattered Belt to
// Kepler Gate before the solar storm front (720 s) swallows the convoy.
// The route runs along +x, from x = -170 to the gate at x = 185. Three
// salvage pods sit off the lane — each one costs storm time to grab.
export const CONFIG = {
  // One tow: 12 ship-minutes before the storm front overruns the belt.
  shiftSeconds: 720,
  fuelMax: 100,
  hullMax: 100,
  // The storm front starts behind the convoy and advances along +x.
  stormStartX: -260,
  stormSpeed: 0.55, // units per second
  // The tow cable: the derelict trails this far behind the tug's nose.
  tetherLength: 22,
  gate: { x: 185, z: 0, dockRadius: 22 },
  start: { x: -170, z: 0, heading: 0 },
  // Salvage pods worth reaching, off the tow lane (explicit x/z).
  pods: [
    { id: 'pod1', name: 'POD 01 — CREW MODULE', color: 0x9fe8a8, x: -95, z: 28,  value: 120, blurb: 'A sealed crew module, drifting since the belt took her ship. Personal effects inside — and a working nav core.' },
    { id: 'pod2', name: 'POD 02 — ORE CANISTER', color: 0xffd76a, x: -5,  z: -32, value: 150, blurb: 'A cracked ore canister, still holding refined titanium. Heavy, but the manifest says it is worth the detour.' },
    { id: 'pod3', name: 'POD 03 — REACTOR CORE', color: 0xff9d5e, x: 95,  z: 26,  value: 180, blurb: 'A shielded reactor core from a dead hauler. Hot, heavy, and the single most valuable thing in the belt.' },
  ],
  logLines: {
    pod1: 'POD 01 — CREW MODULE — a sealed crew module, drifting since the belt took her ship. Personal effects inside — and a working nav core. “Somebody’s whole life, in a steel box.” — D. Okafor',
    pod2: 'POD 02 — ORE CANISTER — a cracked ore canister, still holding refined titanium. “Heavy enough to feel the cable strain. The manifest says it is worth it.”',
    pod3: 'POD 03 — REACTOR CORE — a shielded reactor core from a dead hauler. “Hot, heavy, and worth more than the tug. Do not drop it.”',
    gate: 'KEPLER GATE — the ring is lit and the lane is clear. “Home is a ring of light at the end of a rock field.”',
  },
  asteroidSeed: 913,
  asteroidCount: 95,
};
