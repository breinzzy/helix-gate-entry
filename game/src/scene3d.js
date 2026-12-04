// Three.js scene: star, planets with procedural canvas textures, the belt,
// Helix Gate station, the derelict, the anomaly, and Mara's ship.
// No external assets — every texture is painted on a canvas at load.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

function canvasTexture(w, h, paint) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
function planetTexture(base, spots, seed) {
  const rnd = mulberry32(seed);
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = spots[Math.floor(rnd() * spots.length)];
      g.globalAlpha = 0.12 + rnd() * 0.25;
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 26;
      g.beginPath(); g.ellipse(x, y, r, r * (0.35 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 0.25; g.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) { g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 60, 1.5); }
    g.globalAlpha = 1;
  });
}
function labelSprite(text, color = '#cfe6ff') {
  const tx = canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = 'rgba(2,8,24,0.62)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,200,255,0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = color; g.font = 'bold 26px Verdana, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  sp.scale.set(21, 2.6, 1);
  return sp;
}

export class Scene3D {
  constructor(world) {
    this.world = world;
    const canvas = document.getElementById('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060f);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
    this.raycaster = new THREE.Raycaster();
    this.pickables = [];
    this.siteMeshes = {};
    this.camYaw = 0; this.camPitch = 0.42; this.camDist = 26;
    this.buildLights();
    this.buildStars();
    this.buildSun();
    this.buildSites();
    this.buildShip();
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
    this.scene.add(new THREE.AmbientLight(0x8899bb, 0.75));
    const sun = new THREE.DirectionalLight(0xfff2cc, 2.2);
    sun.position.set(-120, 90, 60);
    this.scene.add(sun);
  }
  buildStars() {
    const rnd = mulberry32(442);
    const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 380 + rnd() * 500, th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.6;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const b = 0.5 + rnd() * 0.5, tint = rnd();
      col[i * 3] = b; col[i * 3 + 1] = b * (0.85 + tint * 0.15); col[i * 3 + 2] = b * (0.9 + (1 - tint) * 0.1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, sizeAttenuation: false })));
    // Faint nebula billboards for depth.
    const neb = canvasTexture(256, 256, (c, w, h) => {
      const gr = c.createRadialGradient(128, 128, 8, 128, 128, 128);
      gr.addColorStop(0, 'rgba(90,40,160,0.55)'); gr.addColorStop(0.6, 'rgba(30,60,140,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    for (const [x, y, z, s] of [[-260, 60, -260, 420], [300, -40, -200, 380], [60, 120, 320, 360]]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: neb, transparent: true, depthWrite: false, opacity: 0.85 }));
      sp.position.set(x, y, z); sp.scale.set(s, s, 1); this.scene.add(sp);
    }
  }
  buildSun() {
    const glow = canvasTexture(128, 128, (c) => {
      const gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,246,200,1)'); gr.addColorStop(0.35, 'rgba(255,200,90,0.85)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    });
    const sun = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
    sun.position.set(-190, 40, -190);
    this.scene.add(sun);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false }));
    halo.position.copy(sun.position); halo.scale.set(150, 150, 1);
    this.scene.add(halo);
    const light = new THREE.PointLight(0xffe9a8, 9000, 900, 1.6);
    light.position.copy(sun.position); this.scene.add(light);
  }
  buildSites() {
    const world = this.world;
    const texByKind = {
      b442: planetTexture('#1b5fd6', ['#0d3f96', '#3fa9ff', '#bfe6ff', '#0a2c66'], 11),
      c442: planetTexture('#c64a12', ['#ff8a3d', '#7a2400', '#ffd23d', '#5a1500'], 22),
      d442: planetTexture('#d7e6f2', ['#9db8cc', '#ffffff', '#7d99ad', '#eef6ff'], 33),
    };
    for (const s of world.sites) {
      const group = new THREE.Group();
      group.position.set(s.x, s.y, s.z);
      if (s.kind === 'planet') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(s.size, 40, 28), new THREE.MeshStandardMaterial({ map: texByKind[s.id], roughness: 0.9, metalness: 0.05 }));
        m.userData.siteId = s.id; group.add(m); this.pickables.push(m);
        // Orbit ring around the sun (system centre) for readability.
        const ring = new THREE.Mesh(new THREE.RingGeometry(s.dist - 0.4, s.dist + 0.4, 128), new THREE.MeshBasicMaterial({ color: 0x2a4a7a, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(0, -1.5, 0);
        this.scene.add(ring);
        if (s.id === 'b442') { // thin ice ring
          const ir = new THREE.Mesh(new THREE.RingGeometry(s.size + 2, s.size + 6, 64), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }));
          ir.rotation.x = Math.PI / 2.6; group.add(ir);
        }
      } else if (s.kind === 'station') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x8fa8c8, roughness: 0.5, metalness: 0.7 });
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 12, 12), mat); hub.rotation.z = Math.PI / 2; group.add(hub);
        const ringM = new THREE.Mesh(new THREE.TorusGeometry(7, 0.9, 10, 40), new THREE.MeshStandardMaterial({ color: 0x5f7ea8, roughness: 0.4, metalness: 0.8 }));
        ringM.rotation.y = Math.PI / 2; group.add(ringM);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 14), new THREE.MeshStandardMaterial({ color: 0x1d4fa8, roughness: 0.3, metalness: 0.6 }));
        panel.position.set(0, 0, 0); group.add(panel);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd76a }));
        beacon.position.set(6.5, 0, 0); beacon.name = 'beacon'; group.add(beacon);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(9, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        hit.userData.siteId = s.id; group.add(hit); this.pickables.push(hit);
      } else if (s.kind === 'belt') {
        const rnd = mulberry32(99);
        const geo = new THREE.DodecahedronGeometry(1, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 1 });
        const inst = new THREE.InstancedMesh(geo, mat, 260);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 260; i++) {
          const a = rnd() * Math.PI * 2, r = 6 + rnd() * 34;
          dummy.position.set(Math.cos(a) * r, (rnd() - 0.5) * 5, Math.sin(a) * r);
          dummy.scale.setScalar(0.5 + rnd() * 1.8);
          dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
          dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
        }
        group.add(inst);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(22, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        hit.userData.siteId = s.id; group.add(hit); this.pickables.push(hit);
      } else if (s.kind === 'derelict') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x6a7a72, roughness: 0.85, metalness: 0.4 });
        const hullM = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 16, 10), mat);
        hullM.rotation.z = Math.PI / 2.4; group.add(hullM);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 3), mat); fin.position.set(2, 2.4, 0); group.add(fin);
        const dish = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fe8a8, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }));
        dish.position.set(-9, 1.5, 0); dish.rotation.z = 1.1; group.add(dish);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        hit.userData.siteId = s.id; group.add(hit); this.pickables.push(hit);
      } else if (s.kind === 'anomaly') {
        const core = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 18), new THREE.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.85 }));
        group.add(core);
        const ringM = new THREE.Mesh(new THREE.TorusGeometry(7, 0.35, 8, 48), new THREE.MeshBasicMaterial({ color: 0xe0aaff, transparent: true, opacity: 0.8 }));
        ringM.name = 'spin'; group.add(ringM);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(10, 0.2, 8, 48), new THREE.MeshBasicMaterial({ color: 0x7d4dff, transparent: true, opacity: 0.5 }));
        ring2.rotation.x = Math.PI / 2.4; ring2.name = 'spin2'; group.add(ring2);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        hit.userData.siteId = s.id; group.add(hit); this.pickables.push(hit);
      }
      const label = labelSprite(s.name, s.id === 'gate' ? '#ffd76a' : '#cfe6ff');
      label.position.y = s.size + 6;
      label.name = 'siteLabel';
      group.add(label);
      group.userData.siteId = s.id;
      this.siteMeshes[s.id] = group;
      this.scene.add(group);
    }
  }
  buildShip() {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xd8dee8, roughness: 0.35, metalness: 0.75 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xff9d2e, roughness: 0.4, metalness: 0.6 });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 8), hullMat);
    nose.rotation.x = Math.PI / 2; nose.position.z = -2.6; g.add(nose);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.85, 3.6, 8), hullMat);
    body.rotation.x = Math.PI / 2; g.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.6), accent);
    wing.position.set(0, -0.1, 0.9); g.add(wing);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), new THREE.MeshStandardMaterial({ color: 0x11335e, roughness: 0.1, metalness: 0.9 }));
    canopy.position.set(0, 0.62, -0.9); canopy.scale.set(1, 0.7, 1.4); g.add(canopy);
    const glowTx = canvasTexture(64, 64, (c) => {
      const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(140,220,255,1)'); gr.addColorStop(1, 'rgba(140,220,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTx, transparent: true, depthWrite: false }));
    glow.position.set(0, 0, 2.4); glow.scale.set(3.2, 3.2, 1); glow.name = 'engineGlow'; g.add(glow);
    const light = new THREE.PointLight(0x9fd8ff, 60, 40, 1.8);
    light.position.set(0, 2, 0); g.add(light);
    this.shipMesh = g;
    this.scene.add(g);
  }
  pickSite(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    return hits.length ? hits[0].object.userData.siteId : null;
  }
  update(dt, time) {
    const w = this.world, ship = w.ship;
    // Ship transform: nose points along heading.
    this.shipMesh.position.set(ship.x, 2 + Math.sin(time * 1.4) * 0.35, ship.z);
    this.shipMesh.rotation.y = ship.heading;
    const glow = this.shipMesh.getObjectByName('engineGlow');
    if (glow) { const s = 2.2 + Math.abs(ship.speed) * 0.14 + Math.sin(time * 22) * 0.3; glow.scale.set(s, s, 1); }
    // Chase camera with drag orbit.
    const camDist = this.camDist, camH = 11;
    const cy = this.camYaw, cp = this.camPitch;
    const cx = ship.x + Math.sin(ship.heading + Math.PI + cy) * Math.cos(cp) * camDist;
    const cz = ship.z + Math.cos(ship.heading + Math.PI + cy) * Math.cos(cp) * camDist;
    const cyy = 2 + Math.sin(cp) * camDist + camH * 0.4;
    this.camera.position.lerp(new THREE.Vector3(cx, cyy, cz), Math.min(1, dt * 5));
    this.camera.lookAt(ship.x, 2, ship.z);
    // Animate: anomaly spins, station beacon pulses, planets turn slowly.
    // Site labels stay readable at any range: their width tracks the camera,
    // and a label whose site projects off-frame stays hidden instead of
    // leaving a stray empty box at the screen edge.
    const _v = new THREE.Vector3();
    for (const g of Object.values(this.siteMeshes)) {
      const label = g.getObjectByName('siteLabel');
      if (label) {
        const d = this.camera.position.distanceTo(g.position);
        const s = Math.max(9, Math.min(22, d * 0.30));
        label.scale.set(s, s / 8, 1);
        _v.copy(g.position).project(this.camera);
        label.visible = _v.z < 1 && Math.abs(_v.x) < 0.92 && _v.y > -0.92 && _v.y < 0.92;
      }
    }
    const an = this.siteMeshes.anomaly;
    if (an) { const r1 = an.getObjectByName('spin'); if (r1) r1.rotation.z += dt * 0.7; const r2 = an.getObjectByName('spin2'); if (r2) r2.rotation.y += dt * 0.5; }
    const gate = this.siteMeshes.gate;
    if (gate) { const b = gate.getObjectByName('beacon'); if (b) b.material.color.setHex(Math.sin(time * 3) > 0 ? 0xffd76a : 0xff5d5d); gate.rotation.y += dt * 0.05; }
    for (const id of ['b442', 'c442', 'd442']) {
      const m = this.siteMeshes[id]; if (m) m.children[0].rotation.y += dt * 0.02;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
