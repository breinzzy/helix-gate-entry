// HELIX GATE — main loop: boots the scene, runs the world, paints the HUD
// (top bar, objectives, ship's log, minimap) and serves ?shot= presets so
// screenshots show the real game in late, high-stakes states.
import { World } from './world.js';
import { Scene3D } from './scene3d.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { CONFIG } from './config.js';
import { fmtClock } from './random.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot') || '';
const world = new World();
const scene = new Scene3D(world);
const input = new Input(document.getElementById('c'));
const sfx = new Sfx();
const $ = (id) => document.getElementById(id);
const toastEl = $('toast'), bannerEl = $('banner');

let lastSurvey = 0, lastHull = 100, shownEnd = false;
let bannerUntil = 0;

function toast(text) {
  toastEl.textContent = text;
  toastEl.style.display = 'block';
  setTimeout(() => { toastEl.style.display = 'none'; }, 3600);
}
function showBanner(h, p, s) {
  $('banner-h').textContent = h; $('banner-p').textContent = p; $('banner-s').textContent = s;
  bannerEl.style.display = 'block';
}

function renderObjectives() {
  const el = $('obj-list');
  const items = CONFIG.sites.filter((s) => s.id !== 'gate').map((s) => {
    const done = world.surveyed.has(s.id);
    const cls = done ? 'done' : (world.nearSite && world.nearSite.id === s.id ? 'next' : '');
    return `<div class="${cls}">${done ? '✓' : '○'} ${s.name}</div>`;
  });
  items.push(`<div class="${world.surveyCount >= 6 ? 'next' : ''}">${world.surveyCount >= 6 ? '➤' : '○'} DOCK AT HELIX GATE — sell, refuel, file the survey</div>`);
  el.innerHTML = items.join('');
}
function renderLog() {
  const el = $('log-list');
  if (!world.log.length) { el.innerHTML = '<div>— No findings yet. Fly to a marked site and press <b>E</b> to scan.</div>'; return; }
  el.innerHTML = world.log.map((t) => `<div><span class="t">▸</span> ${t}</div>`).join('');
}
function renderHud() {
  $('h-clock').textContent = fmtClock(world.timeLeft);
  $('h-fuel').textContent = `${Math.round(world.fuel)}%`;
  $('h-hull').textContent = `${Math.round(world.hull)}%`;
  $('pill-hull').classList.toggle('warn', world.hull < 35);
  $('h-cargo').textContent = `${world.cargoTotal} / ${CONFIG.cargoCap}`;
  $('h-credits').textContent = world.credits;
  $('h-survey').textContent = `${world.surveyCount} / 6`;
  renderObjectives();
  renderLog();
  if (world.message && performance.now() < world.messageUntil) toast(world.message);
  if (world.surveyCount > lastSurvey) { sfx.scan(); lastSurvey = world.surveyCount; if (world.surveyCount === 6) toast('All 6 sites charted — dock at Helix Gate!'); }
  if (world.hull < lastHull - 8) { sfx.alarm(); lastHull = world.hull; }
}
function renderMap() {
  const cv = $('map'), g = cv.getContext('2d');
  const W = cv.width, C = W / 2, k = C / 260;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(3,8,22,0.85)'; g.fillRect(0, 0, W, W);
  g.strokeStyle = 'rgba(90,140,220,0.5)';
  for (const s of CONFIG.sites) {
    if (s.dist === 0) continue;
    g.beginPath(); g.arc(C, C, s.dist * k, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(C, C, 4, 0, Math.PI * 2); g.fill(); // sun
  for (const s of world.sites) {
    const x = C + s.x * k, y = C + s.z * k;
    g.fillStyle = world.surveyed.has(s.id) ? '#7dff9e' : '#cfe6ff';
    g.beginPath(); g.arc(x, y, s.id === 'gate' ? 5 : 3.5, 0, Math.PI * 2); g.fill();
  }
  const sx = C + world.ship.x * k, sy = C + world.ship.z * k;
  g.save(); g.translate(sx, sy); g.rotate(-world.ship.heading);
  g.fillStyle = '#ff9d2e'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -4.5); g.lineTo(-5, 4.5); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#9fb8dd'; g.font = '10px Verdana'; g.fillText('KEPLER-442 SYSTEM', 6, 12);
  if (world.nearSite) { g.fillStyle = '#ffd76a'; g.fillText('NEAR: ' + world.nearSite.name, 6, W - 8); }
}

function showEnd() {
  shownEnd = true;
  $('end-title').textContent = world.won ? 'SURVEY COMPLETE' : 'SHIFT OVER';
  $('end-text').textContent = world.reason;
  $('end-score').textContent = `SCORE ${world.score()}  ·  SURVEY ${world.surveyCount}/6  ·  CREDITS ${world.credits}  ·  HULL ${Math.round(world.hull)}%`;
  $('endcard').style.display = 'flex';
  if (world.won) sfx.win();
}

addEventListener('keydown', (e) => {
  sfx.ensure();
  if ((e.key === 'r' || e.key === 'R') && world.over) location.reload();
});
document.getElementById('c').addEventListener('pointerdown', () => sfx.ensure());

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const drag = input.takeDrag();
  scene.camYaw -= drag.x * 0.004;
  scene.camPitch = Math.max(0.08, Math.min(1.2, scene.camPitch + drag.y * 0.003));
  const click = input.takeClick();
  if (click) {
    const id = scene.pickSite(click.x, click.y);
    if (id) {
      const s = world.siteById(id);
      world.autopilot = id;
      toast(`Autopilot engaged — ${s.name}`);
      sfx.blip(660, 0.1, 'sine', 0.05);
    }
  }
  if (!world.over) world.update(dt, input, now / 1000);
  scene.update(dt, now / 1000);
  renderHud();
  renderMap();
  if (world.over && !shownEnd) showEnd();
  if (bannerUntil && now > bannerUntil) { bannerEl.style.display = 'none'; bannerUntil = 0; }
  requestAnimationFrame(frame);
}

// Boot: shot presets jump straight to a late, readable state for screenshots;
// normal play opens with the title banner over the live system.
if (shotMode) {
  applyShot(shotMode, world, scene);
  if (shotMode === 'start') showBanner('HELIX GATE', 'The last survey of Kepler-442 — six sites, one shift, home before the gate goes dark.', 'PILOT MARA VOSS · FREIGHTER KESTREL');
  if (shotMode === 'end') { world.end(true, 'All six sites charted with time to spare. The last survey of Helix Gate is filed — and Mara Voss flies home.'); showEnd(); }
} else {
  showBanner('HELIX GATE', 'The last survey of Kepler-442 — six sites, one shift, home before the gate goes dark.', 'CLICK A SITE TO FLY THERE · PRESS E TO SCAN');
  bannerUntil = performance.now() + 5200;
}
renderHud();
requestAnimationFrame(frame);
