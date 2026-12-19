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
function cv2(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function barkTex() {
  return cv2(128, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2e241b'); g.addColorStop(0.5, '#4d3b2b'); g.addColorStop(1, '#2e241b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = mulberry(7);
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(${r() < 0.5 ? '15,10,6' : '110,90,66'},${0.25 + r() * 0.4})`; x.lineWidth = 1 + r() * 3; x.beginPath(); let y = 0, xx = r() * w; x.moveTo(xx, y); while (y < h) { y += 12 + r() * 20; xx += (r() - 0.5) * 6; x.lineTo(xx, y); } x.stroke(); }
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(r() * w, r() * h, 2 + r() * 4, 1 + r() * 8); }
  });
}
const GREEN = ['#2c5a17', '#40802a', '#58a634', '#7ac443', '#a3dc5e'], AUTUMN = ['#6a300d', '#9a5314', '#c77f21', '#e5ae38', '#d4601d'];
function leafTex(seed, pal) {
  return cv2(256, 256, (x, w, h) => {
    const r = mulberry(seed); x.clearRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
      const k = Math.min(pal.length - 1, Math.floor((i / 170) * pal.length * 0.85 + r() * 1.4)), cx = 128 + (r() - 0.5) * 220, cy = 128 + (r() - 0.5) * 220;
      if (Math.hypot(cx - 128, cy - 128) > 112) continue;
      const len = 26 + r() * 20; x.save(); x.translate(cx, cy); x.rotate(r() * 6.283); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0); x.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0);
      x.fillStyle = pal[k]; x.fill(); x.lineWidth = 1; x.strokeStyle = 'rgba(8,24,4,0.55)'; x.stroke(); x.strokeStyle = 'rgba(255,255,210,0.22)'; x.beginPath(); x.moveTo(len * 0.05, 0); x.lineTo(len * 0.9, 0); x.stroke(); x.restore();
    }
  });
}
function needleTex(seed, snow) {
  return cv2(256, 128, (x, w, h) => {
    const r = mulberry(seed), cy = h / 2; x.clearRect(0, 0, w, h); x.strokeStyle = '#3a2a1a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, cy); x.lineTo(w * 0.95, cy); x.stroke();
    for (let i = 0; i < 520; i++) { const t = r(), px = t * w * 0.95, a = (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7), len = (1 - t * 0.55) * (34 + r() * 22); x.strokeStyle = `hsl(${95 + r() * 30},${40 + r() * 25}%,${14 + r() * 20}%)`; x.lineWidth = 1.3; x.beginPath(); x.moveTo(px, cy + (r() - 0.5) * 4); x.lineTo(px + Math.cos(a) * len * 0.6, cy + Math.sin(a) * len); x.stroke(); }
    if (snow) for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(245,250,255,${0.5 + r() * 0.5})`; x.fillRect(r() * w * 0.95, cy + (r() - 0.5) * 90, 2 + r() * 4, 1 + r() * 3); }
  });
}
function grassTex(seed) {
  return cv2(128, 128, (x, w, h) => {
    const r = mulberry(seed); x.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const bx = 10 + r() * 108, bh = 40 + r() * 80, lean = (r() - 0.5) * 34, wd = 2 + r() * 3, g = x.createLinearGradient(0, h, 0, h - bh); g.addColorStop(0, '#2a4a14'); g.addColorStop(1, `hsl(${70 + r() * 30},55%,${38 + r() * 20}%)`); x.fillStyle = g; x.beginPath(); x.moveTo(bx - wd, h); x.quadraticCurveTo(bx + lean * 0.3, h - bh * 0.6, bx + lean, h - bh); x.quadraticCurveTo(bx + lean * 0.3 + wd * 0.4, h - bh * 0.6, bx + wd, h); x.fill(); }
  });
}
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
function limb(a, b, r0, r1) {
  const d = new V3().subVectors(b, a), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, 6, 1, true).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z);
  const n = g.toNonIndexed(), uv = n.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, r0 * 3), uv.getY(i) * Math.max(0.3, len * 0.3));
  return n;
}
function shade(g, crown, R) {
  const p = g.attributes.position, n = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), t = new V3();
  for (let i = 0; i < p.count; i++) { t.set(p.getX(i) - crown.x, p.getY(i) - crown.y, p.getZ(i) - crown.z); const d = t.length(); t.normalize(); n[i * 3] = t.x; n[i * 3 + 1] = t.y; n[i * 3 + 2] = t.z; const k = 0.74 + 0.26 * Math.min(1, d / R); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function leafCard(c, w, h, q, crown, R) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(); g.applyQuaternion(q); g.translate(c.x, c.y, c.z); return shade(g, crown, R);
}
function broadleaf(seed) {
  const r = mulberry(seed), bark = [], leaves = [], C = new V3(0, 6.4, 0), R = 4.4, pts = [], rad = [0.6, 0.44, 0.34, 0.27, 0.2], bx = (r() - 0.5) * 0.7, bz = (r() - 0.5) * 0.7;
  bark.push(limb(new V3(0, -0.2, 0), new V3(0, 0.7, 0), 0.85, 0.55)); let prev = new V3(0, 0.7, 0);
  for (let i = 1; i <= 4; i++) { const p = new V3(bx * i * 0.35, 0.7 + i * 1.05, bz * i * 0.35); bark.push(limb(prev, p, rad[i - 1], rad[i])); pts.push(p); prev = p; }
  const tips = [], nb = 6;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * 6.283 + r() * 0.6, e = 0.5 + r() * 0.5, L = 2.6 + r() * 2, s = pts[1 + (i % 3)], d = new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), en = s.clone().addScaledVector(d, L);
    bark.push(limb(s, en, 0.2, 0.07)); tips.push(en);
    for (let k = 0; k < 2; k++) { const m = s.clone().lerp(en, 0.55), a2 = a + (k ? 0.8 : -0.8), d2 = new V3(Math.cos(a2) * 0.8, 0.6 + r() * 0.4, Math.sin(a2) * 0.8).normalize(), e2 = m.clone().addScaledVector(d2, 1.5 + r()); bark.push(limb(m, e2, 0.07, 0.03)); tips.push(e2); }
  }
  tips.push(new V3(0, 8 + r(), 0)); tips.push(pts[3].clone().add(new V3(0, 2, 0)));
  const q = new THREE.Quaternion(), eu = new THREE.Euler(), add = (c, sz) => { eu.set((r() - 0.5) * 2.4, r() * 6.283, (r() - 0.5) * 1.6); q.setFromEuler(eu); leaves.push(leafCard(c, sz, sz, q, C, R)); };
  for (const t of tips) for (let k = 0; k < 4; k++) add(t.clone().add(new V3((r() - 0.5) * 2.2, (r() - 0.3) * 1.6, (r() - 0.5) * 2.2)), 2.6 + r() * 1.6);
  for (let k = 0; k < 10; k++) add(C.clone().add(new V3((r() - 0.5) * 6, (r() - 0.5) * 4, (r() - 0.5) * 6)), 2.8 + r() * 1.6);
  return { bark: mergeGeometries(bark), leaves: mergeGeometries(leaves) };
}
function pineTree(seed) {
  const r = mulberry(seed), bark = [], leaves = [], rad = [0.65, 0.5, 0.36, 0.22, 0.1]; let prev = new V3(0, -0.2, 0);
  for (let i = 1; i <= 4; i++) { const p = new V3((r() - 0.5) * 0.15 * i, i * 3, (r() - 0.5) * 0.15 * i); bark.push(limb(prev, p, rad[i - 1], rad[i])); prev = p; }
  for (let y = 2; y < 11.2; y += 0.7) {
    const t = (y - 2) / 9.2, len = 4.6 * (1 - t) + 0.9, n = t > 0.8 ? 4 : 6;
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + y * 1.3 + r() * 0.4, g = new THREE.PlaneGeometry(len, len * 0.55).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(len / 2, 0, 0); g.rotateZ(-(0.35 + r() * 0.35)); g.rotateY(-a); g.translate(0, y, 0); leaves.push(shade(g, new V3(0, y - 1.2, 0), len)); }
  }
  return { bark: mergeGeometries(bark), leaves: mergeGeometries(leaves) };
}
const leafMat = (t) => new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true });
function addTree(g, T, list, bm, lm, place, tint) {
  if (!list.length) return; g.add(inst(T.bark, bm, list, place)); g.add(inst(T.leaves, lm, list, place, 0, tint));
}
function grassGeo() {
  const a = new THREE.PlaneGeometry(1.7, 1.15).translate(0, 0.57, 0).toNonIndexed(), b = new THREE.PlaneGeometry(1.7, 1.15).translate(0, 0.57, 0).rotateY(Math.PI / 2).toNonIndexed(), m = mergeGeometries([a, b]), n = new Float32Array(m.attributes.position.count * 3);
  for (let i = 0; i < n.length; i += 3) n[i + 1] = 1; m.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return m;
}
const hash = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const vh = (i, j) => hash(i * 127.1 + j * 311.7);
const vnoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (vh(i, j) * (1 - u) + vh(i + 1, j) * u) * (1 - v) + (vh(i, j + 1) * (1 - u) + vh(i + 1, j + 1) * u) * v; };
function groundTex(base, grass) {
  const hsl = {}; new THREE.Color(base).getHSL(hsl);
  return cv2(512, 512, (x, w, h) => {
    const r = mulberry(21), cl = (v, a, b) => Math.max(a, Math.min(b, v)), col = (dh, ds, dl, a = 1) => `hsla(${Math.round(hsl.h * 360 + dh)},${Math.round(cl(hsl.s * 100 + ds, 0, 100))}%,${Math.round(cl(hsl.l * 100 + dl, 4, 92))}%,${a})`;
    const wrap = (px, py, f) => { for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) { const X = px + ox, Y = py + oy; if (X > -24 && X < w + 24 && Y > -24 && Y < h + 24) f(X, Y); } };
    x.fillStyle = col(0, 0, 0); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const px = r() * w, py = r() * h, rad = 20 + r() * 50, dh = (r() - 0.5) * 26, ds = (r() - 0.5) * 20, dl = (r() - 0.5) * 18; wrap(px, py, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, col(dh, ds, dl, 0.45)); g.addColorStop(1, col(dh, ds, dl, 0)); x.fillStyle = g; x.fillRect(X - rad, Y - rad, rad * 2, rad * 2); }); }
    if (grass) {
      for (let i = 0; i < 9; i++) { const px = r() * w, py = r() * h, rad = 25 + r() * 35; wrap(px, py, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, 'hsla(30,35%,26%,0.5)'); g.addColorStop(1, 'hsla(30,35%,26%,0)'); x.fillStyle = g; x.fillRect(X - rad, Y - rad, rad * 2, rad * 2); }); }
      for (let i = 0; i < 14000; i++) { const px = r() * w, py = r() * h, len = 5 + r() * 9, a = -Math.PI / 2 + (r() - 0.5) * 1.2, dx = Math.cos(a) * len, dy = Math.sin(a) * len; x.strokeStyle = col((r() - 0.5) * 36 - 6, 8 + r() * 20, (r() - 0.45) * 40, 0.55 + r() * 0.4); x.lineWidth = 0.8 + r() * 1.2; wrap(px, py, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.lineTo(X + dx, Y + dy); x.stroke(); }); }
      for (let i = 0; i < 70; i++) { x.fillStyle = ['#f4f1e6', '#f2d64a', '#b99be0'][Math.floor(r() * 3)]; const px = r() * w, py = r() * h; wrap(px, py, (X, Y) => { x.beginPath(); x.arc(X, Y, 1 + r() * 0.8, 0, 6.3); x.fill(); }); }
    } else for (let i = 0; i < 7000; i++) { x.fillStyle = col(0, 0, (r() - 0.5) * 30, 0.35); const px = r() * w, py = r() * h; wrap(px, py, (X, Y) => x.fillRect(X, Y, 1 + r() * 3, 1 + r() * 3)); }
  });
}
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
  const grassy = def.env === 'forest', gtex = groundTex(def.ground, grassy), rp = grassy ? 420 : 220; gtex.repeat.set(rp, rp);
  let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (let i = 0; i < N; i++) { mnx = Math.min(mnx, cv.px[i]); mxx = Math.max(mxx, cv.px[i]); mnz = Math.min(mnz, cv.pz[i]); mxz = Math.max(mxz, cv.pz[i]); }
  const cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2, gsz = Math.max(mxx - mnx, mxz - mnz) + 1600, gg = new THREE.PlaneGeometry(gsz, gsz, 100, 100).rotateX(-Math.PI / 2), gp = gg.attributes.position, gcol = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const wx = gp.getX(i) + cx, wz = gp.getZ(i) + cz, t = 0.6 * vnoise(wx / 170, wz / 170) + 0.4 * vnoise(wx / 40 + 9, wz / 40 + 4);
    if (grassy) { gcol[i * 3] = 0.62 + t * 0.55; gcol[i * 3 + 1] = 0.82 + t * 0.26; gcol[i * 3 + 2] = 0.6 + t * 0.12; } else { const b = 0.78 + t * 0.4; gcol[i * 3] = b; gcol[i * 3 + 1] = b; gcol[i * 3 + 2] = b; }
  }
  gg.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  const ground = new THREE.Mesh(gg, lam(0xffffff, { map: gtex, vertexColors: true })); ground.position.set(cx, -0.02, cz); ground.receiveShadow = true; g.add(ground);
  const farG = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), lam(new THREE.Color(def.ground).multiplyScalar(0.8))); farG.position.set(cx, -0.08, cz); g.add(farG);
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
    const bm = new THREE.MeshLambertMaterial({ map: barkTex() }), BL = [broadleaf(11), broadleaf(23), broadleaf(37)], PN = [pineTree(5), pineTree(9)];
    const lm = [leafMat(leafTex(1, GREEN)), leafMat(leafTex(2, GREEN)), leafMat(leafTex(3, AUTUMN))], pm = leafMat(needleTex(4, false));
    const L = scatter(cv, Math.round(360 * sc), hw + 8, 170, rng), G = [[], [], [], [], []];
    L.forEach((p) => G[p.r3 < 0.2 ? 0 : p.r3 < 0.4 ? 1 : p.r3 < 0.5 ? 2 : p.r3 < 0.75 ? 3 : 4].push(p));
    const place = (d, p) => { const s = 0.9 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.9 + p.r3 * 0.3), s); };
    const gt = (p) => new THREE.Color().setHSL(0.24 + p.r2 * 0.08, 0.25, 0.93 + p.r * 0.07), wt = () => new THREE.Color(1, 1, 1);
    addTree(g, BL[0], G[0], bm, lm[0], place, gt); addTree(g, BL[1], G[1], bm, lm[1], place, gt); addTree(g, BL[2], G[2], bm, lm[2], place, wt);
    addTree(g, PN[0], G[3], bm, pm, place, gt); addTree(g, PN[1], G[4], bm, pm, place, gt);
    const GR = scatter(cv, Math.round(1100 * sc), hw + 3.2, 45, rng);
    g.add(inst(grassGeo(), leafMat(grassTex(8)), GR, (d, p) => { const s = 0.8 + p.r * 1.2; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.8 + p.r3 * 0.6), s); }, 0, (p) => new THREE.Color().setHSL(0.2 + p.r2 * 0.1, 0.35, 0.78 + p.r3 * 0.2)));
    const BU = scatter(cv, Math.round(120 * sc), hw + 5, 45, rng);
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
    const bm = new THREE.MeshLambertMaterial({ map: barkTex() }), PN = [pineTree(5), pineTree(9)], pm = leafMat(needleTex(4, true)), T = scatter(cv, Math.round(340 * sc), hw + 8, 160, rng), G = [[], []];
    T.forEach((p) => G[p.r3 < 0.5 ? 0 : 1].push(p));
    const place = (d, p) => { const s = 0.9 + p.r * 0.9; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.9 + p.r3 * 0.3), s); };
    const tint = (p) => new THREE.Color().setHSL(0.55, 0.15, 0.85 + p.r * 0.15);
    addTree(g, PN[0], G[0], bm, pm, place, tint); addTree(g, PN[1], G[1], bm, pm, place, tint);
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
