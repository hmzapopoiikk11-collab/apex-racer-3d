import * as THREE from 'three';
import { mulberry } from './sim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
function inst(geo, mat, list, fn, shadow, col) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
  if (col) list.forEach((p, i) => m.setColorAt(i, col(p)));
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
const hash = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
function part(geo, color, y0, y1, jit = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
  const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  if (jit) for (let i = 0; i < n; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), h = Math.round(x * 50) * 7 + Math.round(y * 50) * 13 + Math.round(z * 50) * 31; pos.setXYZ(i, x + (hash(h) - 0.5) * jit, y + (hash(h + 1) - 0.5) * jit, z + (hash(h + 2) - 0.5) * jit); }
  for (let i = 0; i < n; i++) { const f = 0.9 + 0.15 * hash(Math.floor(i / 3) + y0 * 3), k = (0.6 + 0.4 * Math.min(1, Math.max(0, (pos.getY(i) - y0) / Math.max(0.01, y1 - y0)))) * f; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function pineFoliage() {
  const T = [[4.3, 4.8, 2.4], [3.6, 4.4, 4.4], [2.9, 4.0, 6.4], [2.1, 3.6, 8.4], [1.3, 3.2, 10.4]], P = T.map(([r, h, y]) => part(new THREE.ConeGeometry(r, h, 7).translate(0, y + h / 2, 0), 0xffffff, y, y + h, 0.25));
  const g = mergeGeometries(P); g.computeVertexNormals(); return g;
}
function oakFoliage() {
  const B = [[0, 6.2, 0, 2.5], [1.8, 5.4, 0.7, 1.9], [-1.6, 5.6, -0.9, 2.0], [0.3, 7.7, 0.4, 1.7], [-0.6, 5.3, 1.6, 1.6]], P = B.map(([x, y, z, r]) => part(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), 0xffffff, y - r, y + r, 0.5));
  const g = mergeGeometries(P); g.computeVertexNormals(); return g;
}
const trunkGeo = (h, r) => { const g = part(new THREE.CylinderGeometry(r * 0.6, r, h, 6).translate(0, h / 2, 0), 0x5b3f26, 0, h, 0.1); g.computeVertexNormals(); return g; };
const vmat = (o = {}) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));

export function buildTrack(def, cv, q) {
  const g = new THREE.Group(), rng = mulberry(def.id.length * 977 + def.R), hw = cv.hw, N = cv.N;
  const night = def.night;
  const road = tex(512, 512, (c, w, h) => {
    c.fillStyle = night ? '#24242c' : '#3a3a42'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 30 + Math.random() * 60; c.fillStyle = `rgba(${v},${v},${v + 5},${0.15 + Math.random() * 0.3})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    for (const x of [0.3, 0.7]) { const g = c.createLinearGradient((x - 0.12) * w, 0, (x + 0.12) * w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(8,8,10,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect((x - 0.12) * w, 0, 0.24 * w, h); }
    c.strokeStyle = 'rgba(10,10,12,0.5)'; c.lineWidth = 1.5; for (let i = 0; i < 7; i++) { c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += Math.random() * 25; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h * 0.985, w, h * 0.015);
    c.fillStyle = 'rgba(245,245,245,0.92)'; c.fillRect(10, 0, 12, h); c.fillRect(w - 22, 0, 12, h);
    c.fillStyle = 'rgba(255,208,60,0.95)'; c.fillRect(w / 2 - 5, 0, 10, h * 0.25); c.fillRect(w / 2 - 5, h * 0.5, 10, h * 0.25);
  });
  const roadMesh = new THREE.Mesh(ribbon(cv, -hw, hw, 0.03, 24), lam(0xffffff, { map: road })); roadMesh.receiveShadow = true; g.add(roadMesh);
  const kerb = tex(32, 64, (c, w, h) => { c.fillStyle = '#d82020'; c.fillRect(0, 0, w, h / 2); c.fillStyle = '#fff'; c.fillRect(0, h / 2, w, h / 2); });
  const km = lam(0xffffff, { map: kerb });
  g.add(new THREE.Mesh(ribbon(cv, hw, hw + 1.4, 0.05, 8), km), new THREE.Mesh(ribbon(cv, -hw - 1.4, -hw, 0.05, 8), km));
  const wt = tex(64, 64, (c, w, h) => { c.fillStyle = night ? '#2a2a55' : '#e9e9ee'; c.fillRect(0, 0, w, h); c.fillStyle = night ? '#ff2bd6' : '#d82020'; c.fillRect(0, 0, w, h * 0.3); c.fillRect(0, h * 0.7, w, h * 0.3); });
  const wm = lam(0xffffff, { map: wt, side: THREE.DoubleSide }); if (night) { wm.emissive = new THREE.Color(0x553377); wm.emissiveMap = wt; }
  const wo = hw + 2.4; g.add(new THREE.Mesh(wall(cv, wo, 1.1, 12), wm), new THREE.Mesh(wall(cv, -wo, 1.1, 12), wm));
  const ft = tex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(190,200,215,0.9)'; c.lineWidth = 2; for (let i = -h; i < w + h; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } });
  const fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: true });
  for (const sd of [-1, 1]) { const fg = wall(cv, sd * wo, 3.4, 8); fg.translate(0, 1.1, 0); g.add(new THREE.Mesh(fg, fm)); }
  const PS = []; for (let i = 0; i < N; i += 3) for (const sd of [-1, 1]) PS.push({ x: cv.px[i] + cv.nx[i] * sd * wo, z: cv.pz[i] + cv.nz[i] * sd * wo });
  g.add(inst(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 5).translate(0, 2.25, 0), lam(0x666b75), PS, (d, p) => d.position.set(p.x, 0, p.z)));
  const gt = tex(256, 256, (c, w, h) => {
    c.fillStyle = '#' + def.ground.toString(16).padStart(6, '0'); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const v = Math.random() * 50 - 25; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`; const r = 6 + Math.random() * 22; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, r, 0, 7); c.fill(); }
    for (let i = 0; i < 5000; i++) { const v = Math.random() * 70 - 35; c.strokeStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`; const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 4); c.stroke(); }
  }, [200, 200]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), lam(0xffffff, { map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; g.add(ground);
  const p0 = { x: cv.px[0], z: cv.pz[0], psi: cv.psi[0] };
  const sl = tex(64, 16, (c, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 8, y * 8, 8, 8); } });
  const slm = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 3).rotateX(-Math.PI / 2), lam(0xffffff, { map: sl })); slm.position.set(p0.x, 0.06, p0.z); slm.rotation.y = p0.psi; g.add(slm);
  const arch = new THREE.Group(); arch.position.set(p0.x, 0, p0.z); arch.rotation.y = p0.psi;
  const pm = lam(0x22252e); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 1.4), pm); p.position.set(s * (hw + 3), 5, 0); arch.add(p); }
  const bt = tex(512, 96, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let x = 0; x < 32; x++) for (let y = 0; y < 6; y++) if ((x + y) % 2) c.fillRect(x * 16, y * 6, 16, 6); c.fillStyle = '#ff2d2d'; c.font = 'bold 48px sans-serif'; c.textAlign = 'center'; c.fillText('START / FINISH', w / 2, 62); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 6, 3, 1), lam(0xffffff, { map: bt })); beam.position.y = 10; arch.add(beam); g.add(arch);
  const ct = tex(128, 32, (c, w, h) => { c.fillStyle = '#2b2f3a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = ['#e63946', '#f1c40f', '#3498db', '#ecf0f1', '#2ecc71', '#ff7ad9'][Math.floor(Math.random() * 6)]; c.fillRect(Math.random() * w, Math.random() * h, 2, 3); } });
  ct.repeat.set(6, 1);
  for (const sd of [-1, 1]) {
    const i0 = 6, gs = new THREE.Group(); gs.position.set(cv.px[i0] + cv.nx[i0] * sd * (hw + 14), 0, cv.pz[i0] + cv.nz[i0] * sd * (hw + 14)); gs.rotation.y = cv.psi[i0];
    const st = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 46), lam(0xffffff, { map: ct })); st.position.y = 3.5;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 48), lam(0x3b4252)); roof.position.set(-sd * 0.6, 9, 0); gs.add(st, roof); g.add(gs);
  }
  const sc = q.scenery, env = def.env;
  if (env === 'forest') {
    const L = scatter(cv, Math.round(420 * sc), hw + 8, 170, rng), PI = L.filter((p) => p.r3 < 0.62), OK = L.filter((p) => p.r3 >= 0.62);
    const pf = (d, p) => { const s = 0.8 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.9 + p.r3 * 0.45), s); };
    g.add(inst(trunkGeo(3.2, 0.55), vmat(), L, pf));
    g.add(inst(pineFoliage(), vmat(), PI, pf, 0, (p) => new THREE.Color().setHSL(0.34 + p.r2 * 0.05, 0.5 + p.r * 0.2, 0.22 + p.r3 * 0.1)));
    g.add(inst(oakFoliage(), vmat(), OK, pf, 0, (p) => p.r2 > 0.86 ? new THREE.Color().setHSL(0.07 + p.r * 0.04, 0.75, 0.42) : new THREE.Color().setHSL(0.22 + p.r2 * 0.08, 0.55 + p.r * 0.15, 0.3 + p.r3 * 0.12)));
    const BU = scatter(cv, Math.round(160 * sc), hw + 5, 45, rng);
    g.add(inst(new THREE.IcosahedronGeometry(1.2, 1).translate(0, 0.7, 0), lam(0xffffff, { flatShading: true }), BU, (d, p) => { const s = 0.7 + p.r * 1.1; d.position.set(p.x, 0, p.z); d.scale.set(s * 1.3, s, s * 1.3); }, 0, (p) => new THREE.Color().setHSL(0.25 + p.r2 * 0.1, 0.5, 0.2 + p.r * 0.12)));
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
    const T = scatter(cv, Math.round(360 * sc), hw + 8, 160, rng), tf = (d, p) => { const s = 0.8 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.9 + p.r3 * 0.4), s); };
    g.add(inst(trunkGeo(3.2, 0.5), vmat(), T, tf));
    g.add(inst(pineFoliage(), vmat(), T, tf, 0, (p) => new THREE.Color().setHSL(0.5 + p.r2 * 0.08, 0.12 + p.r * 0.15, 0.78 + p.r3 * 0.15)));
    const I = scatter(cv, Math.round(120 * sc), hw + 6, 130, rng);
    g.add(inst(new THREE.IcosahedronGeometry(1, 0), lam(0x9cc7e8, { flatShading: true }), I, (d, p) => { const s = 1.2 + p.r * 3; d.position.set(p.x, s * 0.4, p.z); d.scale.set(s, s * 1.2, s); d.rotation.y = p.r2 * 6; }));
    const H = scatter(cv, 14, 260, 700, rng);
    g.add(inst(new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), lam(0xcfdff0, { flatShading: true }), H, (d, p) => { const s = 100 + p.r * 150; d.position.set(p.x, 0, p.z); d.scale.set(s, s * (0.6 + p.r2 * 0.7), s); }));
  }
  return g;
}

function buildSkyBase(def) {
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

export function buildSky(def) {
  const g = buildSkyBase(def), mk = (fn, size) => { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  if (!def.night) {
    const ct = mk((x, S) => { for (let i = 0; i < 9; i++) { const cx = S * (0.2 + Math.random() * 0.6), cy = S * (0.4 + Math.random() * 0.2), r = S * (0.1 + Math.random() * 0.14), gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S); } }, 128);
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, e = 0.12 + Math.random() * 0.4, r = 1900, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: 0.85 })); sp.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); sp.scale.set(520 + Math.random() * 380, 200 + Math.random() * 120, 1); g.add(sp); }
    const gl = mk((x, S) => { const gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(255,245,220,1)'); gr.addColorStop(0.25, 'rgba(255,230,180,0.45)'); gr.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S); }, 128);
    const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); sg.position.set(-900, 700, -1300); sg.scale.set(900, 900, 1); g.add(sg);
  }
  return g;
}
