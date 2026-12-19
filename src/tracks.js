import * as THREE from 'three';
import { mulberry } from './sim.js';

function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
function ribbon(cv, a, b, y, vs) {
  const N = cv.N, pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i % N, s = i === N ? cv.L : cv.s[k];
    pos.set([cv.px[k] + cv.nx[k] * a, y, cv.pz[k] + cv.nz[k] * a, cv.px[k] + cv.nx[k] * b, y, cv.pz[k] + cv.nz[k] * b], i * 6);
    uv.set([0, s / vs, 1, s / vs], i * 4);
    if (i < N) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function wall(cv, o, h, vs) {
  const N = cv.N, pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i % N, s = i === N ? cv.L : cv.s[k], x = cv.px[k] + cv.nx[k] * o, z = cv.pz[k] + cv.nz[k] * o;
    pos.set([x, 0, z, x, h, z], i * 6); uv.set([0, s / vs, 1, s / vs], i * 4);
    if (i < N) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const dummy = new THREE.Object3D();
function inst(geo, mat, list, fn, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
  m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; return m;
}
function scatter(cv, count, minOff, maxOff, rng) {
  const out = []; let tries = 0, N = cv.N;
  while (out.length < count && tries < count * 8) {
    tries++; const i = Math.floor(rng() * N), side = rng() < 0.5 ? -1 : 1, off = minOff + rng() * (maxOff - minOff);
    const x = cv.px[i] + cv.nx[i] * side * off, z = cv.pz[i] + cv.nz[i] * side * off; let ok = true;
    for (let j = 0; j < N; j += 2) { const dx = x - cv.px[j], dz = z - cv.pz[j]; if (dx * dx + dz * dz < (minOff - 1) * (minOff - 1)) { ok = false; break; } }
    if (ok) out.push({ x, z, r: rng(), r2: rng(), r3: rng() });
  }
  return out;
}
const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));

export function buildTrack(def, cv, q) {
  const g = new THREE.Group(), rng = mulberry(def.id.length * 977 + def.R), hw = cv.hw, N = cv.N;
  const night = def.night;
  const road = tex(256, 256, (c, w, h) => {
    c.fillStyle = night ? '#25252d' : '#3b3b42'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = 40 + Math.random() * 40; c.fillStyle = `rgba(${v},${v},${v + 4},0.35)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    c.fillStyle = '#f2f2f2'; c.fillRect(6, 0, 7, h); c.fillRect(w - 13, 0, 7, h);
    c.fillStyle = '#ffd34d'; c.fillRect(w / 2 - 3, 0, 6, h * 0.25); c.fillRect(w / 2 - 3, h * 0.5, 6, h * 0.25);
  });
  const roadMesh = new THREE.Mesh(ribbon(cv, -hw, hw, 0.03, 24), lam(0xffffff, { map: road })); roadMesh.receiveShadow = true; g.add(roadMesh);
  const kerb = tex(32, 64, (c, w, h) => { c.fillStyle = '#d82020'; c.fillRect(0, 0, w, h / 2); c.fillStyle = '#fff'; c.fillRect(0, h / 2, w, h / 2); });
  const km = lam(0xffffff, { map: kerb });
  g.add(new THREE.Mesh(ribbon(cv, hw, hw + 1.4, 0.05, 8), km), new THREE.Mesh(ribbon(cv, -hw - 1.4, -hw, 0.05, 8), km));
  const wt = tex(64, 64, (c, w, h) => { c.fillStyle = night ? '#2a2a55' : '#e9e9ee'; c.fillRect(0, 0, w, h); c.fillStyle = night ? '#ff2bd6' : '#d82020'; c.fillRect(0, 0, w, h * 0.3); c.fillRect(0, h * 0.7, w, h * 0.3); });
  const wm = lam(0xffffff, { map: wt, side: THREE.DoubleSide }); if (night) { wm.emissive = new THREE.Color(0x553377); wm.emissiveMap = wt; }
  const wo = hw + 2.4; g.add(new THREE.Mesh(wall(cv, wo, 1.1, 12), wm), new THREE.Mesh(wall(cv, -wo, 1.1, 12), wm));
  const gt = tex(128, 128, (c, w, h) => { c.fillStyle = '#' + def.ground.toString(16).padStart(6, '0'); c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { const v = Math.random() * 40 - 20; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, [260, 260]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), lam(0xffffff, { map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; g.add(ground);
  const p0 = { x: cv.px[0], z: cv.pz[0], psi: cv.psi[0] };
  const sl = tex(64, 16, (c, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 8, y * 8, 8, 8); } });
  const slm = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 3).rotateX(-Math.PI / 2), lam(0xffffff, { map: sl })); slm.position.set(p0.x, 0.06, p0.z); slm.rotation.y = p0.psi; g.add(slm);
  const arch = new THREE.Group(); arch.position.set(p0.x, 0, p0.z); arch.rotation.y = p0.psi;
  const pm = lam(0x22252e); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 1.4), pm); p.position.set(s * (hw + 3), 5, 0); arch.add(p); }
  const bt = tex(512, 96, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let x = 0; x < 32; x++) for (let y = 0; y < 6; y++) if ((x + y) % 2) c.fillRect(x * 16, y * 6, 16, 6); c.fillStyle = '#ff2d2d'; c.font = 'bold 48px sans-serif'; c.textAlign = 'center'; c.fillText('START / FINISH', w / 2, 62); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 6, 3, 1), lam(0xffffff, { map: bt })); beam.position.y = 10; arch.add(beam); g.add(arch);
  const sc = q.scenery, env = def.env;
  if (env === 'forest') {
    const L = scatter(cv, Math.round(420 * sc), hw + 8, 170, rng);
    g.add(inst(new THREE.CylinderGeometry(0.5, 0.8, 5, 6).translate(0, 2.5, 0), lam(0x6b4a2b), L, (d, p) => { const s = 0.8 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.scale.set(s, s, s); }));
    g.add(inst(new THREE.ConeGeometry(4.2, 11, 7).translate(0, 9, 0), lam(0x2c7a34), L, (d, p) => { const s = 0.8 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.scale.set(s, s * (0.9 + p.r2 * 0.5), s); }));
    const H = scatter(cv, 14, 260, 700, rng);
    g.add(inst(new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), lam(0x3c6a44), H, (d, p) => { const s = 90 + p.r * 160; d.position.set(p.x, 0, p.z); d.scale.set(s, s * (0.5 + p.r2 * 0.5), s); }));
  } else if (env === 'desert') {
    const R = scatter(cv, Math.round(260 * sc), hw + 6, 150, rng);
    g.add(inst(new THREE.IcosahedronGeometry(1, 0), lam(0x9a6a45, { flatShading: true }), R, (d, p) => { const s = 1 + p.r * 3.5; d.position.set(p.x, s * 0.4, p.z); d.scale.set(s * 1.3, s, s); d.rotation.y = p.r2 * 6; }));
    const C = scatter(cv, Math.round(120 * sc), hw + 8, 120, rng);
    g.add(inst(new THREE.CapsuleGeometry(0.6, 4, 3, 8).translate(0, 2.8, 0), lam(0x3d7a3a), C, (d, p) => { const s = 0.8 + p.r * 0.8; d.position.set(p.x, 0, p.z); d.scale.set(s, s, s); }));
    const M = scatter(cv, 18, 140, 520, rng);
    g.add(inst(new THREE.CylinderGeometry(0.8, 1, 1, 7).translate(0, 0.5, 0), lam(0xb8643a, { flatShading: true }), M, (d, p) => { const s = 40 + p.r * 70; d.position.set(p.x, 0, p.z); d.scale.set(s, 30 + p.r2 * 80, s); }));
  } else if (env === 'city') {
    const wtx = tex(64, 128, (c, w, h) => { c.fillStyle = '#0b0b16'; c.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) if (Math.random() < 0.55) { c.fillStyle = ['#ffe08a', '#7fe9ff', '#ff7ad9'][Math.floor(Math.random() * 3)]; c.fillRect(x, y, 4, 4); } });
    const B = scatter(cv, Math.round(230 * sc), hw + 16, 190, rng);
    g.add(inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: wtx, emissiveMap: wtx, emissive: 0xffffff }), B, (d, p) => { const w = 14 + p.r * 18; d.position.set(p.x, 0, p.z); d.scale.set(w, 25 + p.r2 * 95, w); }));
    const P = []; for (let i = 0; i < N; i += 10) for (const s of [-1, 1]) P.push({ x: cv.px[i] + cv.nx[i] * s * (hw + 5), z: cv.pz[i] + cv.nz[i] * s * (hw + 5), i });
    g.add(inst(new THREE.CylinderGeometry(0.15, 0.2, 9, 5).translate(0, 4.5, 0), lam(0x333344), P, (d, p) => d.position.set(p.x, 0, p.z)));
    g.add(inst(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }), P, (d, p) => d.position.set(p.x, 9.2, p.z)));
  } else {
    const T = scatter(cv, Math.round(360 * sc), hw + 8, 160, rng);
    g.add(inst(new THREE.CylinderGeometry(0.4, 0.6, 4, 6).translate(0, 2, 0), lam(0x5a4632), T, (d, p) => { const s = 0.8 + p.r * 0.8; d.position.set(p.x, 0, p.z); d.scale.set(s, s, s); }));
    g.add(inst(new THREE.ConeGeometry(3.6, 12, 7).translate(0, 8, 0), lam(0xe8f2fb), T, (d, p) => { const s = 0.8 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.scale.set(s, s, s); }));
    const I = scatter(cv, Math.round(120 * sc), hw + 6, 130, rng);
    g.add(inst(new THREE.IcosahedronGeometry(1, 0), lam(0x9cc7e8, { flatShading: true }), I, (d, p) => { const s = 1.2 + p.r * 3; d.position.set(p.x, s * 0.4, p.z); d.scale.set(s, s * 1.2, s); d.rotation.y = p.r2 * 6; }));
    const H = scatter(cv, 14, 260, 700, rng);
    g.add(inst(new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), lam(0xcfdff0, { flatShading: true }), H, (d, p) => { const s = 100 + p.r * 150; d.position.set(p.x, 0, p.z); d.scale.set(s, s * (0.6 + p.r2 * 0.7), s); }));
  }
  return g;
}

export function buildSky(def) {
  const t = tex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, def.sky[0]); gr.addColorStop(0.5, def.sky[1]); gr.addColorStop(1, def.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); s.renderOrder = -2; g.add(s);
  if (def.night) {
    const n = 500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.3 + 0.1, r = 2100; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xffffff, size: 4, sizeAttenuation: false, fog: false })));
  } else {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(70, 16, 12), new THREE.MeshBasicMaterial({ color: def.sun, fog: false })); sun.position.set(-900, 700, -1300); g.add(sun);
  }
  return g;
}

export function disposeGroup(g) {
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { ['map', 'emissiveMap'].forEach((k) => m[k] && m[k].dispose()); m.dispose(); }); } });
}
