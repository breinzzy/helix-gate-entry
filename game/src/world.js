// World state: the ship, the sites, the survey log, resources and scoring.
// Pure logic — no Three.js here, so the rules stay readable in the dossier.
import { CONFIG } from './config.js';
import { clamp } from './random.js';

export class World {
  constructor() {
    this.reset();
  }
  reset() {
    this.timeLeft = CONFIG.shiftSeconds;
    this.fuel = CONFIG.fuelMax;
    this.hull = CONFIG.hullMax;
    this.credits = 0;
    this.cargo = { titanium: 0, ice: 0, helium: 0, data: 0 };
    this.surveyed = new Set();
    this.log = [];
    this.over = false;
    this.won = false;
    this.reason = '';
    // Ship starts docked beside Helix Gate, nose toward Kepler-442b.
    this.ship = { x: 14, y: 2, z: 26, heading: -0.5, speed: 0, vx: 0, vz: 0 };
    this.autopilot = null; // site id or null
    this.sites = CONFIG.sites.map((s) => ({ ...s, x: Math.cos(s.angle) * s.dist, z: Math.sin(s.angle) * s.dist, y: s.kind === 'planet' ? 0 : 2 }));
    this.mined = new Set(); // site ids already harvested (re-mine after selling? no: once per site)
    this.scanProgress = 0; // 0..1 while holding E near a site
    this.nearSite = null;
    this.message = '';
    this.messageUntil = 0;
  }
  get cargoTotal() { return Object.values(this.cargo).reduce((a, b) => a + b, 0); }
  get surveyCount() { return this.surveyed.size; }
  siteById(id) { return this.sites.find((s) => s.id === id); }
  nearestSite(maxDist) {
    let best = null, bd = maxDist;
    for (const s of this.sites) {
      const d = Math.hypot(s.x - this.ship.x, s.z - this.ship.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  // Called every frame by main.js with dt seconds and the input state.
  update(dt, input, now) {
    if (this.over) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.end(false, 'The station closed at 06:00. Helix Gate went dark with your survey unfinished.'); return; }
    const ship = this.ship;
    // Autopilot: steer toward the target site, ease off inside 12 units.
    if (this.autopilot) {
      const t = this.siteById(this.autopilot);
      const dx = t.x - ship.x, dz = t.z - ship.z;
      const dist = Math.hypot(dx, dz);
      const want = Math.atan2(-dz, dx);
      let diff = want - ship.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.heading += clamp(diff, -1.6 * dt, 1.6 * dt);
      if (dist > 14) { ship.speed = Math.min(26, ship.speed + 14 * dt); this.burnFuel(0.55 * dt); }
      else { ship.speed = Math.max(0, ship.speed - 20 * dt); if (dist < 13) this.autopilot = null; }
    } else {
      ship.heading += input.turn * 1.9 * dt;
      if (input.thrust !== 0) {
        ship.speed = clamp(ship.speed + input.thrust * 16 * dt, -8, 30);
        if (input.thrust > 0) this.burnFuel(0.8 * dt);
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
    // Keep the ship inside the system; the edge pushes back gently.
    const r = Math.hypot(ship.x, ship.z);
    if (r > 268) { ship.x *= 268 / r; ship.z *= 268 / r; ship.speed *= 0.5; }
    // Asteroid belt: drifting through the ring chips the hull.
    const belt = this.siteById('belt');
    const beltR = Math.hypot(ship.x - belt.x, ship.z - belt.z);
    if (beltR < 26 && Math.abs(ship.speed) > 6) {
      this.hull = Math.max(0, this.hull - 6 * dt);
      if (this.hull <= 0) { this.end(false, 'Hull breach in the Shattered Belt. The Kestrel came home in pieces.'); return; }
    }
    this.nearSite = this.nearestSite(16);
    // Scanning: hold E near an unscanned site to log it.
    if (input.takeInteract() && this.nearSite) this.scanTick(dt, true);
    if (this.nearSite && input.keys.has('e')) this.scanTick(dt, false);
    else this.scanProgress = Math.max(0, this.scanProgress - dt * 0.5);
    // Docking at Helix Gate refuels, sells cargo, and ends the run if surveyed.
    const gate = this.siteById('gate');
    const gateD = Math.hypot(gate.x - ship.x, gate.z - ship.z);
    if (gateD < 13 && Math.abs(ship.speed) < 4) this.dock();
  }
  scanTick(dt, instant) {
    const s = this.nearSite;
    if (!s || s.id === 'gate') return;
    this.scanProgress += dt * (instant ? 0.34 : 0.9);
    if (this.scanProgress >= 1) {
      this.scanProgress = 0;
      const first = !this.surveyed.has(s.id);
      this.surveyed.add(s.id);
      if (first) this.addLog(CONFIG.logLines[s.id] || s.name);
      this.harvest(s);
    }
  }
  harvest(s) {
    if (!s.yield || this.mined.has(s.id)) return;
    const amount = CONFIG.yieldAmounts[s.yield];
    const room = CONFIG.cargoCap - this.cargoTotal;
    const got = Math.min(amount, room);
    if (got > 0) {
      this.cargo[s.yield] += got;
      this.mined.add(s.id);
      this.say(`+${got} ${CONFIG.yieldNames[s.yield]} secured from ${s.name}`);
    } else {
      this.say('Cargo hold full — sell at Helix Gate first.');
    }
  }
  dock() {
    if (this.fuel < CONFIG.fuelMax) { this.fuel = CONFIG.fuelMax; this.say('Refuelled at Helix Gate.'); }
    const total = this.cargoTotal;
    if (total > 0) {
      let earned = 0;
      for (const k of Object.keys(this.cargo)) { earned += this.cargo[k] * CONFIG.prices[k]; this.cargo[k] = 0; }
      this.credits += earned;
      this.say(`Sold ${total} units at Helix Gate: +${earned} credits.`);
    }
    if (this.surveyCount >= 6) {
      const bonus = Math.round(this.timeLeft) * 2 + Math.round(this.hull);
      this.credits += bonus;
      this.end(true, `All six sites charted with ${this.fmtTime()} to spare. The last survey of Helix Gate is filed — and Mara Voss flies home.`);
    }
  }
  burnFuel(rate) { this.fuel = Math.max(0, this.fuel - rate); if (this.fuel <= 0) { this.end(false, 'Fuel exhausted, adrift between the stars. A rescue tug found the Kestrel three days later.'); } }
  addLog(text) { this.log.unshift(text); if (this.log.length > 5) this.log.pop(); }
  say(text) { this.message = text; this.messageUntil = performance.now() + 3600; }
  end(won, reason) { this.over = true; this.won = won; this.reason = reason; }
  fmtTime() { const s = Math.max(0, Math.ceil(this.timeLeft)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  score() { return this.credits + this.surveyCount * 150 + Math.round(this.hull); }
}
