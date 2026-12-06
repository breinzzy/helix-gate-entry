// World state: the tug, the derelict on its tow cable, the asteroid belt,
// the three salvage pods, the storm front, and the scoring. Pure logic —
// no Three.js here, so the rules stay readable in the dossier.
//
// The rule that makes LONG NIGHT TOW different: the ship is not exploring,
// it is HAULING. A 34-unit dead freighter trails the tug on a 22-unit
// cable, and both hulls can hit rocks. The storm front starts 90 units
// behind the convoy and advances 0.55 units a second — every detour for a
// salvage pod lets it get closer. Win by bringing the derelict's centre
// within the gate's dock radius while slow; lose to the clock, the storm,
// or a hull torn open on the rocks.
import { CONFIG } from './config.js';
import { clamp, mulberry32 } from './random.js';

// The belt: one seeded field, shared by the world (collisions) and the
// scene (meshes). Clear of the start lane, the gate, and the pods.
function buildAsteroids() {
  const rnd = mulberry32(CONFIG.asteroidSeed);
  const rocks = [];
  let guard = 0;
  while (rocks.length < CONFIG.asteroidCount && guard++ < 4000) {
    const x = -205 + rnd() * 410;
    const z = -80 + rnd() * 160;
    if (Math.hypot(x - CONFIG.start.x, z - CONFIG.start.z) < 30) continue;
    if (Math.hypot(x - CONFIG.gate.x, z - CONFIG.gate.z) < 32) continue;
    if (CONFIG.pods.some((p) => Math.hypot(x - p.x, z - p.z) < 15)) continue;
    const r = 2 + rnd() * rnd() * 5; // mostly small, a few big ones
    rocks.push({
      x, z, r,
      y: -1 + rnd() * 4,
      spin: (rnd() - 0.5) * 0.5,
      tilt: rnd() * Math.PI * 2,
      variant: Math.floor(rnd() * 4),
      shade: Math.floor(rnd() * 2),
    });
  }
  return rocks;
}

export class World {
  constructor() {
    this.reset();
  }
  reset() {
    this.timeLeft = CONFIG.shiftSeconds;
    this.fuel = CONFIG.fuelMax;
    this.hull = CONFIG.hullMax;
    this.salvage = 0; // credits from pods only
    this.credits = 0; // salvage + time bonus (bonus added on docking)
    this.timeBonus = 0;
    this.podsFound = new Set();
    this.log = [];
    this.over = false;
    this.won = false;
    this.reason = '';
    // Tug starts at the belt's edge, nose down the lane toward +x.
    this.ship = { x: CONFIG.start.x, y: 2, z: CONFIG.start.z, heading: CONFIG.start.heading, speed: 0, vx: 0, vz: 0 };
    // The derelict trails on the cable, bow toward the tug.
    this.derelict = { x: CONFIG.start.x - CONFIG.tetherLength, z: CONFIG.start.z, heading: CONFIG.start.heading };
    this.stormX = CONFIG.stormStartX;
    this.asteroids = buildAsteroids();
    this.pods = CONFIG.pods.map((p) => ({ ...p }));
    this.autopilot = null; // pod id, 'gate', or null
    this.nearPod = null;
    this.message = '';
    this.messageUntil = 0;
    this.hitCooldown = 0;
    this.stormWarned = false;
    this.stormCloseWarned = false;
  }
  get stormDist() { return Math.max(0, this.ship.x - this.stormX); }
  get tetherSlack() { return this.ship.speed < -2; }
  podById(id) { return this.pods.find((p) => p.id === id); }
  nearestPod(maxDist) {
    let best = null, bd = maxDist;
    for (const p of this.pods) {
      if (this.podsFound.has(p.id)) continue;
      const d = Math.hypot(p.x - this.ship.x, p.z - this.ship.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  // Called every frame by main.js with dt seconds and the input state.
  update(dt, input, now) {
    if (this.over) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.end(false, 'The storm front overran the belt with the tow unfinished. Kepler Gate went dark behind the wall of fire.'); return; }
    this.stormX = CONFIG.stormStartX + (CONFIG.shiftSeconds - this.timeLeft) * CONFIG.stormSpeed;
    const ship = this.ship;
    // The storm front: inside 25 units it starts chewing the hull; caught
    // means the run is over.
    if (this.stormX >= ship.x - 8) { this.end(false, 'The storm front swallowed the convoy — tug, freighter and all — in one white wall of fire.'); return; }
    if (this.stormDist < 25) {
      this.hull = Math.max(0, this.hull - 3 * dt);
      if (!this.stormCloseWarned) { this.stormCloseWarned = true; this.say('STORM FRONT ON YOUR TAIL — burn forward, the wall is eating the lane!'); }
      if (this.hull <= 0) { this.end(false, 'The storm front stripped the hull plating off the Kestrel-9 before the gate was in sight.'); return; }
    } else {
      this.stormCloseWarned = false;
    }
    if (this.stormDist < 60 && !this.stormWarned) { this.stormWarned = true; this.say('Storm front closing in — the wall is 60 behind and gaining.'); }
    // Autopilot: steer toward a pod or the gate, ease off inside 14 units.
    if (this.autopilot) {
      const t = this.autopilot === 'gate' ? CONFIG.gate : this.podById(this.autopilot);
      const dx = t.x - ship.x, dz = t.z - ship.z;
      const dist = Math.hypot(dx, dz);
      const want = Math.atan2(-dz, dx);
      let diff = want - ship.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.heading += clamp(diff, -1.6 * dt, 1.6 * dt);
      if (dist > 14) { ship.speed = Math.min(24, ship.speed + 14 * dt); this.burnFuel(0.35 * dt); }
      else { ship.speed = Math.max(0, ship.speed - 20 * dt); if (dist < 13) this.autopilot = null; }
    } else {
      ship.heading += input.turn * 1.9 * dt;
      if (input.thrust !== 0) {
        ship.speed = clamp(ship.speed + input.thrust * 16 * dt, -8, 26);
        if (input.thrust > 0) this.burnFuel(0.35 * dt);
      } else {
        ship.speed *= Math.pow(0.4, dt);
        if (Math.abs(ship.speed) < 0.2) ship.speed = 0;
      }
      if (input.brake) ship.speed *= Math.pow(0.05, dt);
    }
    ship.vx = Math.cos(ship.heading) * ship.speed;
    ship.vz = -Math.sin(ship.heading) * ship.speed;
    ship.x += ship.vx * dt;
    ship.z += ship.vz * dt;
    // Keep the convoy inside the belt.
    if (ship.x < -215) { ship.x = -215; ship.speed *= 0.5; }
    if (ship.x > 212) { ship.x = 212; ship.speed *= 0.5; }
    if (ship.z < -95) { ship.z = -95; ship.speed *= 0.5; }
    if (ship.z > 95) { ship.z = 95; ship.speed *= 0.5; }
    // The derelict trails the tug on the cable: it chases the point 22
    // units behind the tug's nose, easing around corners like a real tow.
    const fx = Math.cos(ship.heading), fz = -Math.sin(ship.heading);
    const tx = ship.x - fx * CONFIG.tetherLength;
    const tz = ship.z - fz * CONFIG.tetherLength;
    const k = Math.min(1, dt * 2.6);
    this.derelict.x += (tx - this.derelict.x) * k;
    this.derelict.z += (tz - this.derelict.z) * k;
    let hd = ship.heading - this.derelict.heading;
    while (hd > Math.PI) hd -= Math.PI * 2;
    while (hd < -Math.PI) hd += Math.PI * 2;
    this.derelict.heading += hd * Math.min(1, dt * 2.2);
    // Rocks: the tug is small and quick, the derelict is a 34-unit barn
    // door — both hulls take hits, with a short cooldown per impact.
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.hitCooldown <= 0) {
      for (const a of this.asteroids) {
        const dtug = Math.hypot(a.x - ship.x, a.z - ship.z);
        const dder = Math.hypot(a.x - this.derelict.x, a.z - this.derelict.z);
        if (dtug < a.r * 0.9 + 2.5) { this.hitRock(a, ship, dtug, 5, 'Rock strike on the tug — hull plating torn.'); break; }
        if (dder < a.r * 0.9 + 10) { this.hitRock(a, this.derelict, dder, 8, 'Rock strike on LONG NIGHT — her old hull rings like a bell.'); break; }
      }
    }
    if (this.over) return;
    this.nearPod = this.nearestPod(14);
    // Grapple: hold E near an unfound pod to winch it aboard.
    if (input.takeInteract() && this.nearPod) this.collectPod(this.nearPod);
    if (this.nearPod && input.keys.has('e')) this.collectPod(this.nearPod);
    // Docking: the derelict's centre inside the gate ring, slow, and the
    // cable still attached — that is a delivered tow.
    const gateD = Math.hypot(CONFIG.gate.x - this.derelict.x, CONFIG.gate.z - this.derelict.z);
    if (gateD < CONFIG.gate.dockRadius && Math.abs(ship.speed) < 6) {
      this.timeBonus = Math.round(this.timeLeft) * 2;
      this.credits = this.salvage + this.timeBonus;
      this.addLog(CONFIG.logLines.gate);
      this.end(true, `LONG NIGHT is through the ring with ${this.fmtTime()} of storm to spare. Dara Okafor signs the tow off — and the belt keeps the rest.`);
    }
  }
  hitRock(a, target, dist, dmg, text) {
    this.hitCooldown = 0.7;
    this.hull = Math.max(0, this.hull - dmg);
    // Shove the tug clear of the rock so one impact cannot chain.
    if (target === this.ship) {
      const dx = this.ship.x - a.x, dz = this.ship.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      this.ship.x = a.x + (dx / d) * (a.r * 0.9 + 3);
      this.ship.z = a.z + (dz / d) * (a.r * 0.9 + 3);
      this.ship.speed *= 0.4;
    }
    this.say(text);
    if (this.hull <= 0) { this.end(false, 'The hull gave out among the rocks — tug and freighter both, adrift in the Shattered Belt.'); }
  }
  collectPod(p) {
    if (this.podsFound.has(p.id)) return;
    this.podsFound.add(p.id);
    this.salvage += p.value;
    this.credits = this.salvage + this.timeBonus;
    this.fuel = Math.min(CONFIG.fuelMax, this.fuel + 25);
    this.addLog(CONFIG.logLines[p.id] || p.name);
    this.say(`+${p.value} salvage — ${p.name} grappled aboard. Fuel +25.`);
  }
  burnFuel(rate) { this.fuel = Math.max(0, this.fuel - rate); }
  addLog(text) { this.log.unshift(text); if (this.log.length > 5) this.log.pop(); }
  say(text) { this.message = text; this.messageUntil = performance.now() + 3600; }
  end(won, reason) { this.over = true; this.won = won; this.reason = reason; }
  fmtTime() { const s = Math.max(0, Math.ceil(this.timeLeft)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  score() { return this.credits + this.podsFound.size * 50 + Math.round(this.hull); }
}
