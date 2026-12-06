// Three.js scene: the Shattered Belt — a dead freighter on a tow cable,
// a detailed tug, a dense cratered asteroid field, a ringed planet, a
// nebula sky, and the solar storm front closing in from behind.
// No external assets — every texture is painted on a canvas at load.
//
// NOTE on the camera (lesson from v2): the old chase camera sat ~90° off
// the ship's nose axis, so nose targets framed at the screen edge. Here
// the camera offset is built from the ship's true forward vector
// (cos h, -sin h), the camera looks 16 units AHEAD of the nose, and
// camYaw only slides the camera sideways — so the tow lane stays centred.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

function canvasTexture(w, h, paint) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
function labelSprite(text, color = '#cfe6ff') {
  // Size the pill to the text: the old fixed 512-wide canvas clipped long
  // pod labels ("POD 01 — CREW MODULE — 120 SALVAGE" lost its P and E).
  // Measure first, then paint on a canvas that fits the whole line.
  const font = 'bold 26px Verdana, sans-serif';
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = font;
  const W = Math.max(256, Math.ceil(meas.measureText(text).width) + 40);
  const tx = canvasTexture(W, 64, (g, w, h) => {
    g.fillStyle = 'rgba(2,8,24,0.62)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,200,255,0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = color; g.font = font;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  sp.userData.aspect = W / 64;
  sp.scale.set(2.6 * (W / 64), 2.6, 1);
  return sp;
}
// The nebula sky: one big sphere, painted with cloud blobs and stars.
function skyTexture() {
  const rnd = mulberry32(7);
  return canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#02040c'; g.fillRect(0, 0, w, h);
    const blobs = [
      ['rgba(58,26,106,0.55)', 0.22, 0.3, 260], ['rgba(10,58,74,0.5)', 0.68, 0.62, 300],
      ['rgba(74,10,26,0.45)', 0.45, 0.75, 220], ['rgba(20,40,110,0.5)', 0.9, 0.25, 240],
      ['rgba(90,40,20,0.35)', 0.05, 0.8, 200],
    ];
    for (const [c, x, y, r] of blobs) {
      const gr = g.createRadialGradient(x * w, y * h, 8, x * w, y * h, r);
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.85 ? '#cfe6ff' : '#ffffff';
      g.globalAlpha = 0.25 + rnd() * 0.75;
      const s = rnd() > 0.95 ? 2 : 1;
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
    g.globalAlpha = 1;
  });
}
// A cratered rock face: grey regolith, dark craters, pale rims.
function rockTexture(base, dark) {
  const rnd = mulberry32(31);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 30, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 16;
      g.fillStyle = dark; g.globalAlpha = 0.35 + rnd() * 0.3;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, r, Math.PI * 0.9, Math.PI * 1.9); g.stroke();
    }
    g.globalAlpha = 1;
  });
}
// LONG NIGHT's hull plating: panel grid, rivets, rust streaks, her name.
function derelictTexture() {
  const rnd = mulberry32(99);
  return canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = '#5a6068'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,24,30,0.8)'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = 'rgba(30,34,40,0.9)';
    for (let x = 32; x < w; x += 64) for (let y = 32; y < h; y += 64) { g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill(); }
    // Rust bleeding down from the seams.
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(122,72,32,${0.12 + rnd() * 0.25})`;
      const x = rnd() * w, y = rnd() * h * 0.6;
      g.fillRect(x, y, 3 + rnd() * 5, 12 + rnd() * 60);
    }
    // Her name, big, on the flank — plus hazard striping at the bow.
    g.fillStyle = '#e8d9a0'; g.font = 'bold 44px Verdana, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('LONG NIGHT', w * 0.5, h * 0.42);
    g.font = 'bold 20px Verdana, sans-serif'; g.fillStyle = '#c8b880';
    g.fillText('REG. KEPLER-442 · FREIGHTER · 214 CREW', w * 0.5, h * 0.68);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#e8b820' : '#181818';
      g.save(); g.translate(w - 130 + i * 16, h - 26); g.rotate(-0.5); g.fillRect(0, 0, 12, 30); g.restore();
    }
  });
}
function tugTexture() {
  const rnd = mulberry32(17);
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#c8ccd4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,48,60,0.7)'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = '#ff9d2e'; g.fillRect(0, h - 14, w, 10);
    g.fillStyle = '#1d4fa8'; g.font = 'bold 22px Verdana, sans-serif';
    g.textAlign = 'center'; g.fillText('KESTREL-9', w / 2, 34);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(90,60,30,${0.1 + rnd() * 0.2})`;
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 6 + rnd() * 20);
    }
  });
}
// The storm front: horizontal bands of burning plasma.
function stormTexture() {
  const rnd = mulberry32(55);
  const tx = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#1a0500'; g.fillRect(0, 0, w, h);
    const bands = ['#ff5d1e', '#ffb03d', '#ff2e00', '#ffd23d', '#c64a12'];
    for (let i = 0; i < 90; i++) {
      g.fillStyle = bands[Math.floor(rnd() * bands.length)];
      g.globalAlpha = 0.12 + rnd() * 0.35;
      const y = rnd() * h;
      g.beginPath(); g.ellipse(rnd() * w, y, 20 + rnd() * 90, 3 + rnd() * 10, (rnd() - 0.5) * 0.4, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 200; i++) {
      g.fillStyle = rnd() > 0.5 ? '#fff6c8' : '#ff8d3d';
      g.globalAlpha = 0.3 + rnd() * 0.6;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    g.globalAlpha = 1;
  });
  tx.wrapS = THREE.RepeatWrapping;
  return tx;
}
// A ringed planet, painted in bands.
function planetTexture() {
  const rnd = mulberry32(21);
  return canvasTexture(512, 256, (g, w, h) => {
    const bands = ['#2a4a7a', '#4a7a9a', '#7ab0c8', '#2a5a6a', '#3a6a8a', '#8ac0d8', '#1a3a5a'];
    let y = 0;
    while (y < h) {
      const bh = 8 + rnd() * 26;
      g.fillStyle = bands[Math.floor(rnd() * bands.length)];
      g.fillRect(0, y, w, bh);
      y += bh;
    }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 80, 2 + rnd() * 4);
    // One great storm spot.
    g.fillStyle = 'rgba(220,120,60,0.8)';
    g.beginPath(); g.ellipse(w * 0.62, h * 0.6, 34, 14, 0, 0, Math.PI * 2); g.fill();
  });
}
function glowTexture(inner, outer) {
  return canvasTexture(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  });
}
// Displaced icosahedron variants — displacement is a function of position,
// so shared vertices move together and the mesh stays watertight.
function rockGeometry(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = 1 + 0.22 * Math.sin(x * 4.1 + seed) * Math.sin(y * 3.7 + seed * 1.3) * Math.sin(z * 4.7 + seed * 0.7)
      + 0.12 * Math.sin(x * 9.3 + seed * 2.1) * Math.cos(y * 7.1 + seed);
    pos.setXYZ(i, x * d, y * d, z * d);
  }
  geo.computeVertexNormals();
  return geo;
}

export class Scene3D {
  constructor(world) {
    this.world = world;
    const canvas = document.getElementById('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02040c);
    this.scene.fog = new THREE.FogExp2(0x030509, 0.00085);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2200);
    this.raycaster = new THREE.Raycaster();
    this.pickables = [];
    this.camYaw = 0; this.camPitch = 0.42; this.camDist = 30;
    // Shot presets may pin the thrusters on full burn so the tug reads
    // at screenshot distance (0 = flames follow the ship's real speed).
    this.flameBoost = 0;
    this.time = 0;
    this.buildLights();
    this.buildSky();
    this.buildPlanet();
    this.buildDust();
    this.buildAsteroids();
    this.buildGate();
    this.buildStorm();
    this.buildDerelict();
    this.buildShip();
    this.buildTether();
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  buildLights() {
    this.scene.add(new THREE.AmbientLight(0x445577, 0.7));
    // The local sun, warm, from high starboard.
    const sun = new THREE.DirectionalLight(0xffe0b8, 2.1);
    sun.position.set(180, 160, -140);
    this.scene.add(sun);
    // Cold rim light from the planet side, for silhouette.
    const rim = new THREE.DirectionalLight(0x6fa8d8, 0.7);
    rim.position.set(-220, 60, 220);
    this.scene.add(rim);
  }
  buildSky() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(950, 32, 24),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
    );
    this.scene.add(sky);
    const rnd = mulberry32(442);
    const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 420 + rnd() * 460, th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.55;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const b = 0.5 + rnd() * 0.5, tint = rnd();
      col[i * 3] = b; col[i * 3 + 1] = b * (0.85 + tint * 0.15); col[i * 3 + 2] = b * (0.9 + (1 - tint) * 0.1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.7, vertexColors: true, sizeAttenuation: false })));
    const neb = glowTexture('rgba(90,40,160,0.5)', 'rgba(0,0,0,0)');
    for (const [x, y, z, s] of [[-320, 90, -380, 480], [360, -60, -300, 420], [80, 160, 420, 400]]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: neb, transparent: true, depthWrite: false, opacity: 0.8 }));
      sp.position.set(x, y, z); sp.scale.set(s, s, 1); this.scene.add(sp);
    }
  }
  buildPlanet() {
    // Kepler-442b, ringed, hanging over the belt's far edge.
    const group = new THREE.Group();
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(55, 48, 32),
      new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 0.9, metalness: 0 }),
    );
    group.add(planet);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x9fb8d8, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(78, 3.5, 8, 72), ringMat);
    ring1.rotation.x = Math.PI / 2.35; group.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(98, 2, 8, 72), new THREE.MeshBasicMaterial({ color: 0x7a9ac8, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
    ring2.rotation.x = Math.PI / 2.35; group.add(ring2);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), new THREE.MeshStandardMaterial({ map: rockTexture('#8a8578', '#3a3630'), roughness: 1 }));
    moon.position.set(120, 42, 30); group.add(moon);
    group.position.set(260, 150, -380);
    this.scene.add(group);
  }
  buildDust() {
    // Belt dust: a thin slab of drifting motes along the lane.
    const rnd = mulberry32(123);
    const N = 1400, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = -220 + rnd() * 440;
      pos[i * 3 + 1] = -6 + rnd() * 26;
      pos[i * 3 + 2] = -95 + rnd() * 190;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8fa8c8, size: 0.9, transparent: true, opacity: 0.5 }));
    this.scene.add(this.dust);
  }
  buildAsteroids() {
    const geos = [rockGeometry(1.7), rockGeometry(4.3), rockGeometry(7.9), rockGeometry(11.2)];
    const mats = [
      new THREE.MeshStandardMaterial({ map: rockTexture('#6a6258', '#2e2a24'), roughness: 1, metalness: 0.05 }),
      new THREE.MeshStandardMaterial({ map: rockTexture('#4a4640', '#1e1c18'), roughness: 1, metalness: 0.05 }),
    ];
    this.rocks = [];
    for (const a of this.world.asteroids) {
      const m = new THREE.Mesh(geos[a.variant], mats[a.shade]);
      m.position.set(a.x, a.y, a.z);
      m.scale.setScalar(a.r);
      m.rotation.set(a.tilt, a.tilt * 1.7, a.tilt * 0.6);
      m.userData.spin = a.spin;
      this.scene.add(m);
      this.rocks.push(m);
    }
    // The pods: small beacons in the rock field, each with a label.
    this.podMeshes = {};
    for (const p of this.world.pods) {
      const group = new THREE.Group();
      group.position.set(p.x, 2, p.z);
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.2, 5.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x8a7a4a, roughness: 0.6, metalness: 0.7 }),
      );
      can.rotation.z = Math.PI / 2; group.add(can);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 4.6), new THREE.MeshBasicMaterial({ color: 0xffd76a }));
      group.add(stripe);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7dff9e }));
      beacon.position.set(0, 3.2, 0); beacon.name = 'beacon'; group.add(beacon);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(9, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.userData.siteId = p.id; group.add(hit); this.pickables.push(hit);
      const label = labelSprite(`${p.name} — ${p.value} SALVAGE`, '#ffd76a');
      label.position.y = 8; label.name = 'siteLabel'; group.add(label);
      group.userData.siteId = p.id;
      this.podMeshes[p.id] = group;
      this.scene.add(group);
    }
  }
  buildGate() {
    // Kepler Gate: a lit ring at the end of the lane, pylons and beacons.
    const group = new THREE.Group();
    group.position.set(CONFIG.gate.x, 2, CONFIG.gate.z);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(16, 1.3, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x2a6a8a, roughness: 0.35, metalness: 0.8, emissive: 0x1a5a7a, emissiveIntensity: 0.8 }),
    );
    ring.name = 'ring'; group.add(ring);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(15, 48),
      new THREE.MeshBasicMaterial({ color: 0x6fd7ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    group.add(inner);
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x5f7ea8, roughness: 0.5, metalness: 0.7 });
    for (const [dx, dz] of [[0, 19], [0, -19], [19, 0], [-19, 0]]) {
      const py = new THREE.Mesh(new THREE.BoxGeometry(3, 10, 3), pylonMat);
      py.position.set(dx, 0, dz); group.add(py);
      const bc = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7dff9e }));
      bc.position.set(dx, 6, dz); bc.name = 'beacon'; group.add(bc);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(110,215,255,0.85)', 'rgba(110,215,255,0)'), transparent: true, depthWrite: false }));
    glow.scale.set(46, 46, 1); group.add(glow);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(18, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.siteId = 'gate'; group.add(hit); this.pickables.push(hit);
    const label = labelSprite('KEPLER GATE', '#7dff9e');
    label.position.y = 22; label.name = 'siteLabel'; group.add(label);
    group.userData.siteId = 'gate';
    group.rotation.y = Math.PI / 2; // ring plane faces the tow lane
    this.gateMesh = group;
    this.scene.add(group);
  }
  buildStorm() {
    // The storm front: a burning wall that advances down the lane.
    this.stormTex = stormTexture();
    const wallMat = new THREE.MeshBasicMaterial({
      map: this.stormTex, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.stormWall = new THREE.Mesh(new THREE.PlaneGeometry(560, 210), wallMat);
    this.stormWall.rotation.y = Math.PI / 2;
    this.stormWall.position.set(this.world.stormX, 75, 0);
    this.scene.add(this.stormWall);
    const wall2 = new THREE.Mesh(
      new THREE.PlaneGeometry(560, 150),
      new THREE.MeshBasicMaterial({ map: this.stormTex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    wall2.rotation.y = Math.PI / 2;
    wall2.position.set(this.world.stormX - 14, 60, 0);
    this.stormWall2 = wall2;
    this.scene.add(wall2);
    // Lightning crawling across the wall.
    const boltTx = glowTexture('rgba(255,246,200,1)', 'rgba(255,120,20,0)');
    this.bolts = [];
    const rnd = mulberry32(202);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: boltTx, transparent: true, depthWrite: false, opacity: 0 }));
      sp.position.set(this.world.stormX + 2, 30 + rnd() * 120, -220 + rnd() * 440);
      this.scene.add(sp);
      this.bolts.push({ sp, flash: 0, next: 1 + rnd() * 4 });
    }
    this.stormLight = new THREE.PointLight(0xff8844, 300, 420, 1.5);
    this.stormLight.position.set(this.world.stormX + 10, 80, 0);
    this.scene.add(this.stormLight);
    // Embers the storm throws ahead of the wall: orange sparks drifting
    // down the lane, so the front reads in the forward view too.
    const eN = 220, ePos = new Float32Array(eN * 3);
    const eRnd = mulberry32(303);
    for (let i = 0; i < eN; i++) {
      ePos[i * 3] = this.world.stormX - 5 + eRnd() * 70;
      ePos[i * 3 + 1] = -4 + eRnd() * 42;
      ePos[i * 3 + 2] = -90 + eRnd() * 180;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    this.embers = new THREE.Points(eGeo, new THREE.PointsMaterial({
      color: 0xff8d3d, size: 1.7, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.embers);
    const label = labelSprite('STORM FRONT', '#ff9d5e');
    label.position.set(this.world.stormX, 60, 0); // mid-wall, so it reads from a side view
    label.name = 'stormLabel';
    this.stormLabel = label;
    this.scene.add(label);
  }
  buildDerelict() {
    // LONG NIGHT: 34 units of dead freighter — plated hull, container
    // stacks, a bridge tower, a snapped mast, a dish, and cold engines.
    // Local +x is the bow (toward the tug).
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ map: derelictTexture(), roughness: 0.8, metalness: 0.35 });
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 30, 14), hullMat);
    hull.rotation.z = Math.PI / 2; g.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(4.5, 6, 14), new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.8, metalness: 0.4 }));
    bow.rotation.z = -Math.PI / 2; bow.position.x = 18; g.add(bow);
    const stern = new THREE.Mesh(new THREE.BoxGeometry(6, 7.5, 7.5), new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.85, metalness: 0.4 }));
    stern.position.x = -16; g.add(stern);
    // Engine nozzles, cold — a dim orange breath, not a burn.
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.8 });
    for (const [dy, dz] of [[1.8, 1.8], [1.8, -1.8], [-1.8, 0]]) {
      const nz = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 2.5, 10), nozzleMat);
      nz.rotation.z = Math.PI / 2; nz.position.set(-19.5, dy, dz); g.add(nz);
    }
    const engGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,140,60,0.55)', 'rgba(255,80,20,0)'), transparent: true, depthWrite: false }));
    engGlow.position.set(-21.5, 0, 0); engGlow.scale.set(12, 12, 1); engGlow.name = 'engineGlow'; g.add(engGlow);
    const engLight = new THREE.PointLight(0xff7733, 30, 70, 1.8);
    engLight.position.set(-20, 0, 0); g.add(engLight);
    // Container stacks on the spine, in faded shipping colours.
    const contCols = [0x8a6a3a, 0x4a6a8a, 0x7a4a3a, 0x5a7a4a, 0x6a5a7a, 0x8a8a7a];
    const rnd = mulberry32(77);
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(4.5, 2.6, 3.2),
        new THREE.MeshStandardMaterial({ color: contCols[i % contCols.length], roughness: 0.85, metalness: 0.3 }),
      );
      c.position.set(-12 + i * 2.9 + (rnd() - 0.5), 5.4 + (i % 2) * 0.4, (rnd() - 0.5) * 1.2);
      c.rotation.y = (rnd() - 0.5) * 0.12;
      g.add(c);
    }
    // Bridge tower with a lit window strip.
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(5, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.7, metalness: 0.5 }));
    bridge.position.set(10, 6.5, 0); g.add(bridge);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 6.2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
    windows.position.set(10, 7.6, 0); g.add(windows);
    // Snapped mast, leaning, with a dangling cable.
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 9, 8), new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.8, metalness: 0.5 }));
    mast.position.set(-6, 8, 1); mast.rotation.z = 0.7; g.add(mast);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 6), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    cable.position.set(-9, 5.5, 1); cable.rotation.z = 0.4; g.add(cable);
    // Dish antenna, still tracking a dead sky.
    const dish = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }));
    dish.position.set(5, 7.5, -2); dish.rotation.z = 1.0; dish.rotation.x = 0.4; g.add(dish);
    // Running lights: red port, green starboard, white masthead.
    this.derelictLights = [];
    for (const [x, y, z, c] of [[14, 2, 4.6, 0xff4040], [14, 2, -4.6, 0x40ff60], [-14, 2, 4.6, 0xff4040], [-14, 2, -4.6, 0x40ff60], [10, 9, 0, 0xffffff]]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: c }));
      l.position.set(x, y, z); l.name = 'runlight'; g.add(l); this.derelictLights.push(l);
    }
    const label = labelSprite('LONG NIGHT — DEAD FREIGHTER', '#e8d9a0');
    label.position.y = 13; label.name = 'siteLabel'; g.add(label);
    this.derelictLabel = label;
    this.derelictMesh = g;
    this.scene.add(g);
  }
  buildShip() {
    // Kestrel-9: a working tug — glass canopy, tow arm, twin thrusters
    // with live flame, RCS puffs, nav lights. Local +x is the nose.
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ map: tugTexture(), roughness: 0.4, metalness: 0.7 });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 8), hullMat);
    nose.rotation.z = -Math.PI / 2; nose.position.x = 2.6; g.add(nose);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.85, 3.6, 8), hullMat);
    body.rotation.z = Math.PI / 2; g.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 4.6), new THREE.MeshStandardMaterial({ color: 0xff9d2e, roughness: 0.4, metalness: 0.6 }));
    wing.position.set(-0.5, -0.1, 0); g.add(wing);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0x11335e, roughness: 0.08, metalness: 0.95 }),
    );
    canopy.position.set(0.8, 0.62, 0); canopy.scale.set(1.4, 0.7, 1); g.add(canopy);
    // Tow arm at the stern, with a claw that holds the cable.
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.5, metalness: 0.8 }));
    arm.position.set(-2.4, -0.4, 0); g.add(arm);
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffd76a, roughness: 0.4, metalness: 0.8 }));
    claw.position.set(-3.4, -0.4, 0); claw.rotation.y = Math.PI / 2; g.add(claw);
    // Twin thruster nozzles + live flame cones.
    this.flames = [];
    for (const dz of [0.7, -0.7]) {
      const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.85 }));
      nz.rotation.z = Math.PI / 2; nz.position.set(-2.1, 0, dz); g.add(nz);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 2.6, 10),
        new THREE.MeshBasicMaterial({ color: 0xffb03d, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      flame.rotation.z = Math.PI / 2; flame.position.set(-3.6, 0, dz); flame.name = 'flame';
      g.add(flame); this.flames.push(flame);
    }
    // Nav lights: red port, green starboard.
    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
    navL.position.set(0, 0.4, 2.35); g.add(navL);
    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40ff60 }));
    navR.position.set(0, 0.4, -2.35); g.add(navR);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(140,220,255,1)', 'rgba(140,220,255,0)'), transparent: true, depthWrite: false }));
    glow.position.set(-2.6, 0, 0); glow.scale.set(3.4, 3.4, 1); glow.name = 'engineGlow'; g.add(glow);
    const light = new THREE.PointLight(0x9fd8ff, 50, 55, 1.8);
    light.position.set(0, 2.5, 0); g.add(light);
    this.shipMesh = g;
    this.scene.add(g);
  }
  buildTether() {
    // The tow cable: a gold line with a real sag, re-strung every frame
    // between the tug's claw and the freighter's bow.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    this.tetherLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95 }));
    this.scene.add(this.tetherLine);
    const attachTx = glowTexture('rgba(255,215,106,1)', 'rgba(255,215,106,0)');
    this.tetherGlowA = new THREE.Sprite(new THREE.SpriteMaterial({ map: attachTx, transparent: true, depthWrite: false }));
    this.tetherGlowA.scale.set(2.5, 2.5, 1); this.scene.add(this.tetherGlowA);
    this.tetherGlowB = new THREE.Sprite(new THREE.SpriteMaterial({ map: attachTx, transparent: true, depthWrite: false }));
    this.tetherGlowB.scale.set(2.5, 2.5, 1); this.scene.add(this.tetherGlowB);
  }
  // Where the chase camera wants to be, from the ship's true forward
  // vector: behind the tug, slid sideways by camYaw, looking 16 units
  // ahead of the nose — so the tow lane, the gate and the next rock stay
  // centred. Shared by the per-frame lerp and by snapCamera().
  cameraTarget() {
    const ship = this.world.ship;
    const fwdX = Math.cos(ship.heading), fwdZ = -Math.sin(ship.heading);
    const cp = this.camPitch, cd = this.camDist;
    const rightX = Math.sin(ship.heading), rightZ = Math.cos(ship.heading);
    const lat = this.camYaw * cd;
    const cx = ship.x - fwdX * Math.cos(cp) * cd + rightX * lat;
    const cz = ship.z - fwdZ * Math.cos(cp) * cd + rightZ * lat;
    const cy = 2 + Math.sin(cp) * cd + 5;
    return { pos: new THREE.Vector3(cx, cy, cz), look: new THREE.Vector3(ship.x + fwdX * 16, 2, ship.z + fwdZ * 16) };
  }
  // Put the camera exactly on its preset in one step. Screenshot runs
  // under a virtual-time budget may execute only a handful of frames —
  // and the first frame can even carry a negative dt — so a camera that
  // only lerps from the origin never arrives, and labels hidden while
  // it wanders stay hidden. Shot presets call this after setting
  // camYaw/camPitch/camDist; the per-frame lerp then holds it there.
  snapCamera() {
    const t = this.cameraTarget();
    this.camera.position.copy(t.pos);
    this.camera.lookAt(t.look);
  }
  pickSite(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    return hits.length ? hits[0].object.userData.siteId : null;
  }
  update(dt, time) {
    this.time = time;
    const w = this.world, ship = w.ship;
    const fwdX = Math.cos(ship.heading), fwdZ = -Math.sin(ship.heading);
    // Tug transform: nose along the true forward vector.
    this.shipMesh.position.set(ship.x, 2 + Math.sin(time * 1.4) * 0.3, ship.z);
    this.shipMesh.rotation.y = ship.heading;
    // Derelict trails on the cable.
    this.derelictMesh.position.set(w.derelict.x, 2 + Math.sin(time * 0.9 + 2) * 0.4, w.derelict.z);
    this.derelictMesh.rotation.y = w.derelict.heading;
    // Engine flames breathe with speed; the glow pulses. A shot preset
    // may pin them on full burn so the tug reads at screenshot distance.
    const thrust = Math.max(Math.abs(ship.speed) / 26, this.flameBoost || 0);
    for (const f of this.flames) {
      const s = 0.5 + thrust * 1.6 + Math.sin(time * 26) * 0.18;
      f.scale.set(1, Math.max(0.15, s), 1);
      f.material.opacity = 0.35 + thrust * 0.55;
    }
    const glow = this.shipMesh.getObjectByName('engineGlow');
    if (glow) { const s = 2.4 + thrust * 1.8 + Math.sin(time * 22) * 0.3; glow.scale.set(s, s, 1); }
    // Re-string the tow cable: claw to bow, sagging in the middle.
    const ax = ship.x - fwdX * 3.4, az = ship.z - fwdZ * 3.4;
    const dfx = Math.cos(w.derelict.heading), dfz = -Math.sin(w.derelict.heading);
    const bx = w.derelict.x + dfx * 17.5, bz = w.derelict.z + dfz * 17.5;
    const pos = this.tetherLine.geometry.attributes.position;
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      pos.setXYZ(i,
        ax + (bx - ax) * t,
        1.6 - Math.sin(t * Math.PI) * 1.6 + Math.sin(time * 1.4 + i) * 0.08,
        az + (bz - az) * t);
    }
    pos.needsUpdate = true;
    this.tetherGlowA.position.set(ax, 1.6, az);
    this.tetherGlowB.position.set(bx, 1.6, bz);
    // Chase camera, built from the true forward vector: behind the tug,
    // slid sideways by camYaw, looking 16 units ahead of the nose — so
    // the tow lane, the gate and the next rock stay centred.
    const t = this.cameraTarget();
    this.camera.position.lerp(t.pos, Math.min(1, dt * 5));
    this.camera.lookAt(t.look);
    // The storm wall advances with the world, its texture crawling.
    this.stormWall.position.x = w.stormX;
    this.stormWall2.position.x = w.stormX - 14;
    this.stormTex.offset.x -= dt * 0.012;
    this.stormLight.position.x = w.stormX + 10;
    this.stormLabel.position.x = w.stormX;
    let flashSum = 0;
    for (const b of this.bolts) {
      b.flash *= Math.pow(0.02, dt);
      if (time > b.next) {
        b.flash = 1;
        b.next = time + 2 + Math.random() * 5;
        b.sp.position.set(w.stormX + 2, 25 + Math.random() * 130, -230 + Math.random() * 460);
      }
      flashSum += b.flash;
      b.sp.material.opacity = b.flash * 0.85;
      const s = 34 + b.flash * 60;
      b.sp.scale.set(s, s, 1);
    }
    this.stormLight.intensity = 300 + flashSum * 1600;
    // Embers drift down the lane ahead of the wall, then recycle behind it.
    {
      const p = this.embers.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i) + dt * 3.5;
        if (x > w.stormX + 70) x = w.stormX - 5 - Math.random() * 8;
        p.setX(i, x);
      }
      p.needsUpdate = true;
    }
    // Asteroids tumble slowly; the gate ring turns; dust drifts.
    for (const m of this.rocks) { m.rotation.x += m.userData.spin * dt; m.rotation.y += m.userData.spin * 0.7 * dt; }
    const ring = this.gateMesh.getObjectByName('ring');
    if (ring) ring.rotation.z += dt * 0.15;
    this.dust.rotation.y += dt * 0.0015;
    // Derelict running lights blink in sequence; pod beacons pulse.
    const blink = Math.sin(time * 3) > 0;
    for (const l of this.derelictLights) l.visible = blink || l.material.color.getHex() === 0xffffff;
    for (const g of Object.values(this.podMeshes)) {
      const b = g.getObjectByName('beacon');
      if (b) { const s = 1 + Math.sin(time * 4) * 0.3; b.scale.set(s, s, s); }
      const label = g.getObjectByName('siteLabel');
      if (label) label.visible = !this.world.podsFound.has(g.userData.siteId);
    }
    // Labels stay readable at any range and hide off-frame. Fixed text
    // height, width follows each pill's aspect — a long pod label reads
    // the same height as a short one, just wider, never clipped.
    const _v = new THREE.Vector3();
    const labelGroups = [...Object.values(this.podMeshes), this.gateMesh, this.derelictMesh];
    for (const g of labelGroups) {
      const label = g.getObjectByName('siteLabel');
      if (!label) continue;
      // Non-pod labels reset each frame: one hidden while the camera
      // was settling (or dragged off-frame) must be able to come back.
      // Pod labels are reset by the beacon block above, from the set.
      if (!String(g.userData.siteId || '').startsWith('pod')) label.visible = true;
      if (!label.visible) continue;
      const d = this.camera.position.distanceTo(g.position);
      const hh = Math.max(1.125, Math.min(3, d * 0.0375));
      label.scale.set(hh * (label.userData.aspect || 8), hh, 1);
      _v.copy(g.position).project(this.camera);
      if (_v.z >= 1 || Math.abs(_v.x) >= 0.92 || _v.y < -0.92 || _v.y > 0.92) label.visible = false;
    }
    // The storm label rides the wall, always facing the camera — scale
    // it like the other labels so STORM FRONT reads from the side view.
    {
      const sd = this.camera.position.distanceTo(this.stormLabel.position);
      const sh = Math.max(1.125, Math.min(3, sd * 0.0375));
      this.stormLabel.scale.set(sh * (this.stormLabel.userData.aspect || 8), sh, 1);
    }
    // The storm label rides the wall, always facing the camera.
    this.stormLabel.lookAt(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}
