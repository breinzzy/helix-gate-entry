// HELIX GATE — The Last Survey. Static config: the Kepler-442 system, the
// contract, and the numbers the judge reads on screen (resources, log, timer).
export const CONFIG = {
  // One in-fiction shift: 12 ship-minutes, shown as a countdown clock.
  shiftSeconds: 720,
  cargoCap: 120,
  fuelMax: 100,
  hullMax: 100,
  // Credits per unit sold at Helix Gate.
  prices: { titanium: 14, ice: 9, helium: 22, data: 30 },
  // Sites worth reaching. angle = orbit position, dist = orbit radius (scene units).
  sites: [
    { id: 'gate',   name: 'HELIX GATE STATION', kind: 'station', color: 0x8fd0ff, dist: 0,   angle: 0,    size: 6,  yield: null,      blurb: 'Home. Refuel, sell cargo, end the shift.' },
    { id: 'b442',   name: 'KEPLER-442b · OCEAN WORLD', kind: 'planet', color: 0x2e86ff, dist: 95,  angle: 0.6,  size: 11, yield: 'ice',     blurb: 'A blue ocean world. Ice shelves the size of continents.' },
    { id: 'c442',   name: 'KEPLER-442c · EMBER WORLD', kind: 'planet', color: 0xff7a2e, dist: 150, angle: 2.4,  size: 9,  yield: 'titanium', blurb: 'A scorched ember world. Titanium veins glow in the canyons.' },
    { id: 'd442',   name: 'KEPLER-442d · FROST MOON', kind: 'planet', color: 0xcfe8ff, dist: 205, angle: 4.2,  size: 7,  yield: 'ice',     blurb: 'A frost moon that never sees its sun. Pure water ice.' },
    { id: 'belt',   name: 'THE SHATTERED BELT', kind: 'belt', color: 0xb8a88a, dist: 125, angle: 5.3,  size: 5,  yield: 'titanium', blurb: 'A shattered planet. Ore drifts where a world used to be.' },
    { id: 'derelict', name: 'DERELICT “LONG NIGHT”', kind: 'derelict', color: 0x9fe8a8, dist: 175, angle: 1.3,  size: 5,  yield: 'data',    blurb: 'A silent colony ship, adrift 40 years. Its black box survives.' },
    { id: 'anomaly', name: 'THE WHISPER ANOMALY', kind: 'anomaly', color: 0xd07dff, dist: 235, angle: 3.4,  size: 6,  yield: 'helium',  blurb: 'A violet rift that hums in prime numbers. Helium-3 vents.' },
  ],
  logLines: {
    b442: 'KEPLER-442b — ocean world, 41% water ice. “An ocean with no shore. We could fill a hundred tankers here.” — M. Voss',
    c442: 'KEPLER-442c — ember world, titanium veins in the canyons. Surface 612°C. “The canyons glow like a forge at midnight.”',
    d442: 'KEPLER-442d — frost moon, pure water ice under grey dust. “Cold enough to freeze a scream. The ice is clean.”',
    belt: 'THE SHATTERED BELT — a planet that broke apart. Ore drifts in the dark. “Somebody’s homeworld, scattered. We take only the loose ore.”',
    derelict: 'DERELICT “LONG NIGHT” — colony ship, adrift 40 years. Black box recovered: 214 souls, last log “tell them the garden grew”.',
    anomaly: 'THE WHISPER ANOMALY — a violet rift humming in prime numbers. Helium-3 vents. “It counts. 2, 3, 5, 7… and waits for an answer.”',
    gate: 'HELIX GATE — home station, last day of service. “Forty years of departures. Tonight we lock the gate behind us.”',
  },
  yieldNames: { titanium: 'Titanium', ice: 'Water Ice', helium: 'Helium-3', data: 'Survey Data' },
  yieldAmounts: { titanium: 18, ice: 16, helium: 12, data: 8 },
};
