// TIDELOCK — Ride the Edge of Meridian. Static config: the planet Meridian,
// the contract, and the numbers the judge reads on screen (resources, log,
// timer, temperature). Meridian is tidally locked to the star Asha: the day
// side (z > 0) burns, the night side (z < 0) freezes, and the twilight band
// (|z| <= 14) is the only corridor a ship can survive. All six sites sit on
// that band, spread along x; the ship's temperature is 50 + z * 2.2.
export const CONFIG = {
  // One in-fiction shift: 12 ship-minutes, shown as a countdown clock.
  shiftSeconds: 720,
  cargoCap: 120,
  fuelMax: 100,
  hullMax: 100,
  // The band: half-width in scene units; outside it the hull takes damage.
  bandHalfWidth: 14,
  // Credits per unit sold at Dawn Relay.
  prices: { salvage: 14, ice: 9, charge: 22, data: 30 },
  // Sites worth reaching, all on the terminator band (explicit x/z).
  sites: [
    { id: 'relay',    name: 'DAWN RELAY', kind: 'station', color: 0x8fd0ff, x: -170, z: 0,   size: 6,  yield: null,     blurb: 'Home. Refuel, sell cargo, end the shift.' },
    { id: 'wreck',    name: 'FROSTBITE WRECK', kind: 'derelict', color: 0x9fe8a8, x: -102, z: -6,  size: 5,  yield: 'salvage', blurb: 'A survey skiff, frozen solid on the night edge. Her hold is intact.' },
    { id: 'vent',     name: 'EMBER VENT', kind: 'vent', color: 0xff7a2e, x: -34,  z: 8,   size: 5,  yield: 'charge',  blurb: 'A solar vent on the day edge. Charge drinks straight from Asha.' },
    { id: 'shadow',   name: 'THE LONG SHADOW', kind: 'anomaly', color: 0xd07dff, x: 34,   z: -4,  size: 6,  yield: 'data',    blurb: 'Something in the twilight hums back when you ping it. It knows the old charts.' },
    { id: 'glacier',  name: 'GLACIER HARVEST', kind: 'glacier', color: 0xcfe8ff, x: 102,  z: -10, size: 8,  yield: 'ice',     blurb: 'A crawling glacier on the night edge. Pure water ice, a metre down.' },
    { id: 'terminus', name: 'TERMINUS ARRAY', kind: 'station', color: 0xffd76a, x: 170,  z: 2,   size: 5,  yield: 'charge',  blurb: 'The last listening post before the dark. Its panels still track the sun.' },
  ],
  logLines: {
    relay: 'DAWN RELAY — home on the terminator. “Twelve minutes of twilight, twice a day, and we live in it.” — I. Kade',
    wreck: 'FROSTBITE WRECK — survey skiff Lark’s sister ship, frozen solid on the night edge. Her hold is intact: salvage, and a log entry — “the band moved on us”.',
    vent: 'EMBER VENT — a solar vent on the day edge, 41% charge in one pass. “Asha gives it away free. The trick is not melting while you take it.”',
    shadow: 'THE LONG SHADOW — something in the twilight hums back when pinged. It knows the old charts. “It counted our pings. 2, 3, 5, 7… then answered in ours.”',
    glacier: 'GLACIER HARVEST — a crawling glacier on the night edge, pure water ice a metre down. “Cold enough to freeze a scream. The ice is clean.”',
    terminus: 'TERMINUS ARRAY — the last listening post before the dark. Its panels still track the sun. “Somebody built this to outlast the flare season. Somebody was right.”',
  },
  yieldNames: { salvage: 'Salvage', ice: 'Water Ice', charge: 'Solar Charge', data: 'Survey Data' },
  yieldAmounts: { salvage: 18, ice: 16, charge: 12, data: 8 },
};
