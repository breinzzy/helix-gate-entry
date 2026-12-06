// TIDELOCK — main loop: boots the scene, runs the world, paints the HUD
// (top bar with temperature, objectives, ship's log, minimap) and serves
// ?shot= presets so screenshots show the real game in late, high-stakes
// states.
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
  const items = CONFIG.sites.filter((s) => s.id !== 'relay').map((s) => {
    const done = world.surveyed.has(s.id);
    const cls = done ? 'done' : (world.nearSite && world.nearSite.id === s.id ? 'next' : '');
    return `<div class="${cls}">${done ? '✓' : '○'} ${s.name}</div>`;
  });
  items.push(`<div class="${world.surveyCount >= 5 ? 'next' : ''}">${world.surveyCount >= 5 ? '➤' : '○'} DOCK AT DAWN RELAY — sell, refuel, file the survey</div>`);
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
  $('h-temp').textContent = `${Math.round(world.temp)}°`;
  $('pill-temp').classList.toggle('warn', !world.inBand);
  $('pill-temp').classList.toggle('cold', world.inBand && world.temp < 25);
  $('h-cargo').textContent = `${world.cargoTotal} / ${CONFIG.cargoCap}`;
  $('h-credits').textContent = world.credits;
  $('h-survey').textContent = `${world.surveyCount} / 5`;
  renderObjectives();
  renderLog();
  if (world.message && performance.now() < world.messageUntil) toast(world.message);
  if (world.surveyCount > lastSurvey) { sfx.scan(); lastSurvey = world.surveyCount; if (world.surveyCount === 5) toast('All 5 sites charted — dock at Dawn Relay!'); }
  if (world.hull < lastHull - 8) { sfx.alarm(); lastHull = world.hull; }
}
function renderMap() {
  const cv = $('map'), g = cv.getContext('2d');
  const W = cv.width, C = W / 2, k = C / 200;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(3,8,22,0.85)'; g.fillRect(0, 0, W, W);
  // Meridian: night half on top, day half at the bottom, band across the middle.
  const R = 195 * k;
  g.save();
  g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#0a1230'; g.fillRect(C - R, C - R, R * 2, R * 2);
  g.fillStyle = '#c64a12'; g.fillRect(C - R, C, R * 2, R);
  g.fillStyle = 'rgba(110,215,255,0.9)'; g.fillRect(C - R, C - 2, R * 2, 4);
  g.restore();
  g.strokeStyle = 'rgba(90,140,220,0.5)';
  g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.stroke();
  for (const s of world.sites) {
    const x = C + s.x * k, y = C + s.z * k;
    g.fillStyle = world.surveyed.has(s.id) ? '#7dff9e' : '#cfe6ff';
    g.beginPath(); g.arc(x, y, s.id === 'relay' ? 5 : 3.5, 0, Math.PI * 2); g.fill();
  }
  const sx = C + world.ship.x * k, sy = C + world.ship.z * k;
  g.save(); g.translate(sx, sy); g.rotate(-world.ship.heading);
  g.fillStyle = '#ff9d2e'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -4.5); g.lineTo(-5, 4.5); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#9fb8dd'; g.font = '10px Verdana'; g.fillText('MERIDIAN — TERMINATOR', 6, 12);
  if (world.nearSite) { g.fillStyle = '#ffd76a'; g.fillText('NEAR: ' + world.nearSite.name, 6, W - 8); }
}

function showEnd() {
  shownEnd = true;
  $('end-title').textContent = world.won ? 'SURVEY COMPLETE' : 'SHIFT OVER';
  $('end-text').textContent = world.reason;
  $('end-score').textContent = `SCORE ${world.score()}  ·  SURVEY ${world.surveyCount}/5  ·  CREDITS ${world.credits}  ·  HULL ${Math.round(world.hull)}%`;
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
// normal play opens with the title banner over the live band.
if (shotMode) {
  applyShot(shotMode, world, scene);
  if (shotMode === 'start') showBanner('TIDELOCK', 'Five sites on the twilight band. Home before Asha’s flare season.', 'PILOT ILYA KADE · SURVEY SKIFF LARK');
  if (shotMode === 'end') { world.end(true, 'All five sites charted with time to spare. The last survey of Meridian is filed — and Ilya Kade flies home along the band.'); showEnd(); }
} else {
  showBanner('TIDELOCK', 'Five sites on the twilight band. Home before Asha’s flare season.', 'CLICK A SITE TO FLY THERE · PRESS E TO SCAN · STAY IN THE BAND');
  bannerUntil = performance.now() + 5200;
}
renderHud();
requestAnimationFrame(frame);
