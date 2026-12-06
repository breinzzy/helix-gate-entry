// World state: the ship, the sites on Meridian's terminator, the survey log,
// resources, temperature and scoring. Pure logic — no Three.js here, so the
// rules stay readable in the dossier.
//
// The rule that makes TIDELOCK different: the ship lives or dies by z.
// Meridian is tidally locked — z > 0 is Asha's burning day side, z < 0 is
// the frozen night side, and only the twilight band (|z| <= bandHalfWidth)
// is survivable. Temperature runs 0 (frozen) to 100 (burning); 50 is the
// band. Outside the band the hull takes damage until the ship gets back.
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
    this.cargo = { salvage: 0, ice: 0, charge: 0, data: 0 };
    this.surveyed = new Set();
    this.log = [];
    this.over = false;
    this.won = false;
    this.reason = '';
    // Ship starts docked beside Dawn Relay, nose down the band toward +x.
    this.ship = { x: -148, y: 2, z: 2, heading: 0, speed: 0, vx: 0, vz: 0 };
    this.autopilot = null; // site id or null
    this.sites = CONFIG.sites.map((s) => ({ ...s, x: s.x, z: s.z, y: s.kind === 'glacier' ? 0 : 2 }));
    this.mined = new Set(); // site ids already harvested (once per site)
    this.scanProgress = 0; // 0..1 while holding E near a site
    this.nearSite = null;
    this.message = '';
    this.messageUntil = 0;
    this.tempWarned = false; // one toast per excursion outside the band
  }
  get cargoTotal() { return Object.values(this.cargo).reduce((a, b) => a + b, 0); }
  get surveyCount() { return this.surveyed.size; }
  // Ship temperature: 50 on the band, 0 deep in the night, 100 deep in the day.
  get temp() { return clamp(50 + this.ship.z * 2.2, 0, 100); }
  get inBand() { return Math.abs(this.ship.z) <= CONFIG.bandHalfWidth; }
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
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.end(false, 'Flare season began at 06:00. Asha washed the band in fire with your survey unfinished.'); return; }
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
    // Keep the ship inside the surveyed stretch of the band.
    if (ship.x < -196) { ship.x = -196; ship.speed *= 0.5; }
    if (ship.x > 196) { ship.x = 196; ship.speed *= 0.5; }
    if (ship.z < -90) { ship.z = -90; ship.speed *= 0.5; }
    if (ship.z > 90) { ship.z = 90; ship.speed *= 0.5; }
    // Off the band the ship burns or freezes: hull drains the further out it is.
    if (!this.inBand) {
      const excess = Math.abs(ship.z) - CONFIG.bandHalfWidth;
      this.hull = Math.max(0, this.hull - (2 + excess * 0.45) * dt);
      if (!this.tempWarned) {
        this.tempWarned = true;
        this.say(ship.z > 0 ? 'TOO HOT — back to the band, the day side is burning the hull!' : 'FREEZING — back to the band, the night side is icing the hull!');
      }
      if (this.hull <= 0) { this.end(false, ship.z > 0 ? 'The Lark cooked on the day side of Meridian. Her shadow is still on the glass.' : 'The Lark froze on the night side of Meridian. They will find her in the spring thaw.'); return; }
    } else {
      this.tempWarned = false;
    }
    this.nearSite = this.nearestSite(16);
    // Scanning: hold E near an unscanned site to log it.
    if (input.takeInteract() && this.nearSite) this.scanTick(dt, true);
    if (this.nearSite && input.keys.has('e')) this.scanTick(dt, false);
    else this.scanProgress = Math.max(0, this.scanProgress - dt * 0.5);
    // Docking at Dawn Relay refuels, sells cargo, and ends the run if surveyed.
    const relay = this.siteById('relay');
    const relayD = Math.hypot(relay.x - ship.x, relay.z - ship.z);
    if (relayD < 13 && Math.abs(ship.speed) < 4) this.dock();
  }
  scanTick(dt, instant) {
    const s = this.nearSite;
    if (!s || s.id === 'relay') return;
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
      this.say('Cargo hold full — sell at Dawn Relay first.');
    }
  }
  dock() {
    if (this.fuel < CONFIG.fuelMax) { this.fuel = CONFIG.fuelMax; this.say('Refuelled at Dawn Relay.'); }
    const total = this.cargoTotal;
    if (total > 0) {
      let earned = 0;
      for (const k of Object.keys(this.cargo)) { earned += this.cargo[k] * CONFIG.prices[k]; this.cargo[k] = 0; }
      this.credits += earned;
      this.say(`Sold ${total} units at Dawn Relay: +${earned} credits.`);
    }
    if (this.surveyCount >= 5) {
      const bonus = Math.round(this.timeLeft) * 2 + Math.round(this.hull);
      this.credits += bonus;
      this.end(true, `All five sites charted with ${this.fmtTime()} to spare. The last survey of Meridian is filed — and Ilya Kade flies home along the band.`);
    }
  }
  burnFuel(rate) { this.fuel = Math.max(0, this.fuel - rate); if (this.fuel <= 0) { this.end(false, 'Fuel exhausted, adrift above the terminator. A rescue tug found the Lark three days later.'); } }
  addLog(text) { this.log.unshift(text); if (this.log.length > 5) this.log.pop(); }
  say(text) { this.message = text; this.messageUntil = performance.now() + 3600; }
  end(won, reason) { this.over = true; this.won = won; this.reason = reason; }
  fmtTime() { const s = Math.max(0, Math.ceil(this.timeLeft)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  score() { return this.credits + this.surveyCount * 150 + Math.round(this.hull); }
}
