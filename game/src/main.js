// LONG NIGHT TOW — main loop: boots the scene, runs the world, paints
// the HUD (top bar with storm distance and tether, tow contract, ship's
// log, route minimap) and serves ?shot= presets so screenshots show the
// real game in late, high-stakes states.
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

let lastPods = 0, lastHull = 100, shownEnd = false;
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
  const items = [];
  items.push(`<div class="${world.over && world.won ? 'done' : 'next'}">➤ TOW <b>LONG NIGHT</b> TO KEPLER GATE — ${Math.round(Math.hypot(CONFIG.gate.x - world.derelict.x, CONFIG.gate.z - world.derelict.z))} UNITS TO GO</div>`);
  for (const p of world.pods) {
    const done = world.podsFound.has(p.id);
    const cls = done ? 'done' : (world.nearPod && world.nearPod.id === p.id ? 'next' : '');
    items.push(`<div class="${cls}">${done ? '✓' : '○'} ${p.name} — ${p.value} salvage</div>`);
  }
  el.innerHTML = items.join('');
}
function renderLog() {
  const el = $('log-list');
  if (!world.log.length) { el.innerHTML = '<div>— No findings yet. Grapple a salvage pod with <b>E</b>, or fly the tow to the gate.</div>'; return; }
  el.innerHTML = world.log.map((t) => `<div><span class="t">▸</span> ${t}</div>`).join('');
}
function renderHud() {
  $('h-clock').textContent = fmtClock(world.timeLeft);
  $('h-fuel').textContent = `${Math.round(world.fuel)}%`;
  $('h-hull').textContent = `${Math.round(world.hull)}%`;
  $('pill-hull').classList.toggle('warn', world.hull < 35);
  $('h-storm').textContent = `${Math.round(world.stormDist)}`;
  $('pill-storm').classList.toggle('warn', world.stormDist < 40);
  $('h-salvage').textContent = world.salvage;
  $('h-pods').textContent = `${world.podsFound.size} / 3`;
  const tether = $('h-tether');
  tether.textContent = world.tetherSlack ? 'SLACK' : 'LOCKED';
  $('pill-tether').classList.toggle('warn', world.tetherSlack);
  renderObjectives();
  renderLog();
  if (world.message && performance.now() < world.messageUntil) toast(world.message);
  if (world.podsFound.size > lastPods) { sfx.scan(); lastPods = world.podsFound.size; }
  if (world.hull < lastHull - 5) { sfx.alarm(); lastHull = world.hull; }
}
function renderMap() {
  const cv = $('map'), g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const kx = (x) => ((x + 220) / 440) * W;
  const kz = (z) => ((z + 95) / 190) * H;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(3,8,22,0.85)'; g.fillRect(0, 0, W, H);
  // The belt: every rock as a grey dot.
  g.fillStyle = 'rgba(150,150,150,0.55)';
  for (const a of world.asteroids) g.fillRect(kx(a.x), kz(a.z), 1.6, 1.6);
  // The storm front: a red wall advancing from the left (no text label —
  // it would collide with the map title at the left edge).
  g.fillStyle = 'rgba(255,80,20,0.9)';
  g.fillRect(kx(world.stormX), 0, 3, H);
  // Salvage pods: gold diamonds (green once grappled).
  for (const p of world.pods) {
    g.fillStyle = world.podsFound.has(p.id) ? '#7dff9e' : '#ffd76a';
    const x = kx(p.x), y = kz(p.z);
    g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); g.fill();
  }
  // Kepler Gate: a green ring at the right edge.
  g.strokeStyle = '#7dff9e'; g.lineWidth = 2;
  g.beginPath(); g.arc(kx(CONFIG.gate.x), kz(CONFIG.gate.z), 8, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#7dff9e'; g.font = 'bold 9px Verdana';
  g.fillText('GATE', kx(CONFIG.gate.x) - 24, kz(CONFIG.gate.z) - 11);
  // The derelict (white bar) trailing the tug (orange arrow).
  const dx = kx(world.derelict.x), dy = kz(world.derelict.z);
  g.save(); g.translate(dx, dy); g.rotate(-world.derelict.heading);
  g.fillStyle = '#e8d9a0'; g.fillRect(-7, -2, 14, 4); g.restore();
  const sx = kx(world.ship.x), sy = kz(world.ship.z);
  g.save(); g.translate(sx, sy); g.rotate(-world.ship.heading);
  g.fillStyle = '#ff9d2e'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -4.5); g.lineTo(-5, 4.5); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#9fb8dd'; g.font = '9px Verdana'; g.fillText('SHATTERED BELT', 8, 12);
  if (world.nearPod) { g.fillStyle = '#ffd76a'; g.fillText('NEAR: ' + world.nearPod.name, 6, H - 8); }
}

function showEnd() {
  shownEnd = true;
  $('end-title').textContent = world.won ? 'DOCKED AT KEPLER GATE' : 'TOW LOST';
  $('end-text').textContent = world.reason;
  $('end-score').textContent = `SCORE ${world.score()}  ·  SALVAGE ${world.salvage}  ·  TIME BONUS ${world.timeBonus}  ·  PODS ${world.podsFound.size}/3  ·  HULL ${Math.round(world.hull)}%`;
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
  // Clamp dt at zero: under a virtual-time budget the first rAF
  // timestamp can precede the one taken at boot, and a negative dt
  // would run the world backwards and fling the camera to the far side.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const drag = input.takeDrag();
  scene.camYaw -= drag.x * 0.004;
  scene.camPitch = Math.max(0.08, Math.min(1.2, scene.camPitch + drag.y * 0.003));
  const click = input.takeClick();
  if (click) {
    const id = scene.pickSite(click.x, click.y);
    if (id) {
      world.autopilot = id;
      toast(id === 'gate' ? 'Autopilot engaged — Kepler Gate' : `Autopilot engaged — ${world.podById(id).name}`);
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

// Boot: shot presets jump straight to a late, high-stakes state for screenshots;
// normal play opens with the title banner over the live belt.
if (shotMode) {
  applyShot(shotMode, world, scene);
  if (shotMode === 'start') showBanner('LONG NIGHT TOW', 'One dead freighter. One storm. One gate at the end of the rocks.', 'PILOT DARA OKAFOR · TUG KESTREL-9');
  if (shotMode === 'end') { world.end(true, 'LONG NIGHT is through the ring with time to spare. Dara Okafor signs the tow off — and the belt keeps the rest.'); showEnd(); }
} else {
  showBanner('LONG NIGHT TOW', 'One dead freighter. One storm. One gate at the end of the rocks.', 'CLICK A POD OR THE GATE TO FLY THERE · PRESS E TO GRAPPLE · MIND THE ROCKS');
  bannerUntil = performance.now() + 5200;
}
renderHud();
requestAnimationFrame(frame);
