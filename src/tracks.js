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
const hsla = (h, s, l, a) => `hsla(${h},${s}%,${l}%,${a})`;
function grassTex(seed, kind) {
  const hue = kind === 'dry' ? [38, 52] : [70, 112], dry = kind === 'dry';
  return cv2(128, 128, (x, w, h) => {
    const r = mulberry(seed), heads = []; x.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const bx = 8 + r() * 112, bh = 38 + r() * 84, lean = (r() - 0.5) * 40, wd = 1.6 + r() * 3.2, hu = hue[0] + r() * (hue[1] - hue[0]), g = x.createLinearGradient(0, h, 0, h - bh);
      g.addColorStop(0, dry ? '#4a3a1c' : '#1f3a10'); g.addColorStop(0.55, hsla(hu, dry ? 40 : 50, dry ? 42 : 30, 1)); g.addColorStop(1, hsla(hu - 6, dry ? 45 : 60, dry ? 62 : 52, 1));
      x.fillStyle = g; x.beginPath(); x.moveTo(bx - wd, h); x.quadraticCurveTo(bx + lean * 0.3, h - bh * 0.6, bx + lean, h - bh); x.quadraticCurveTo(bx + lean * 0.3 + wd * 0.5, h - bh * 0.6, bx + wd, h); x.fill();
      if (kind === 'flower' && r() < 0.14) heads.push([bx + lean, h - bh]);
    }
    for (const [fx, fy] of heads) { x.fillStyle = ['#f4f1e6', '#f2d24a', '#b98adf', '#e86a6a'][Math.floor(r() * 4)]; x.beginPath(); x.arc(fx, fy, 2 + r() * 2, 0, 6.283); x.fill(); }
  });
}
function groundTex(env, base) {
  return cv2(512, 512, (x, w, h) => {
    const r = mulberry(21), b = new THREE.Color(base); x.fillStyle = '#' + b.getHexString(); x.fillRect(0, 0, w, h);
    const wrap = (px, py, m, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const X = px + dx, Y = py + dy; if (X > -m && X < w + m && Y > -m && Y < h + m) fn(X, Y); } };
    const P = { forest: { blots: [[100, 40, 16], [78, 45, 26], [58, 45, 34], [30, 35, 24]], blade: [70, 112, 14, 50], n: 11000 }, desert: { blots: [[35, 45, 58], [30, 50, 44], [40, 40, 70]], blade: [38, 52, 36, 66], n: 2500 }, snow: { blots: [[210, 30, 90], [215, 25, 80], [200, 20, 96]], blade: [205, 215, 78, 96], n: 1200 } }[env];
    for (let i = 0; i < 16; i++) { const [hh, ss, ll] = P.blots[i % P.blots.length], rad = 40 + r() * 80; wrap(r() * w, r() * h, rad, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, hsla(hh, ss, ll, 0.4)); g.addColorStop(1, hsla(hh, ss, ll, 0)); x.fillStyle = g; x.fillRect(X - rad, Y - rad, rad * 2, rad * 2); }); }
    for (let i = 0; i < P.n; i++) {
      const t = i / P.n, len = 6 + r() * 10, a = -1.5708 + (r() - 0.5) * 0.9, hu = P.blade[0] + r() * (P.blade[1] - P.blade[0]), l = P.blade[2] + (P.blade[3] - P.blade[2]) * (0.25 * r() + 0.75 * t), sat = env === 'snow' ? 18 : 28 + r() * 30, lw = 1 + r() * 0.8;
      wrap(r() * w, r() * h, len, (X, Y) => { x.strokeStyle = hsla(hu, sat, l, 0.85); x.lineWidth = lw; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len); x.stroke(); });
    }
    const sp = env === 'forest' ? 140 : env === 'desert' ? 320 : 700;
    for (let i = 0; i < sp; i++) { const rr = 0.8 + r() * 2, c = env === 'snow' ? `rgba(255,255,255,${0.4 + r() * 0.5})` : hsla(25 + r() * 20, 12 + r() * 25, 22 + r() * 40, 0.8), rot = r() * 3; wrap(r() * w, r() * h, 4, (X, Y) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, rr * 1.3, rr, rot, 0, 6.283); x.fill(); }); }
    if (env === 'forest') for (let i = 0; i < 50; i++) { const c = ['#f4f1e6', '#f2d24a', '#c9a0e8'][Math.floor(r() * 3)], rr = 1.1 + r() * 1.1; wrap(r() * w, r() * h, 4, (X, Y) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, rr, 0, 6.283); x.fill(); }); }
  });
}
function macroTex(env) {
  return cv2(256, 256, (x, w, h) => {
    const r = mulberry(5), C = env === 'forest' ? [[95, 40, 14], [55, 55, 40], [28, 35, 28], [110, 45, 30]] : env === 'desert' ? [[30, 50, 40], [40, 45, 72], [25, 45, 30]] : [[210, 30, 70], [210, 20, 95], [200, 25, 80]];
    x.clearRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      const [hh, ss, ll] = C[i % C.length], rad = 25 + r() * 60, px = r() * w, py = r() * h;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const X = px + dx, Y = py + dy; if (X < -rad || X > w + rad || Y < -rad || Y > h + rad) continue; const g = x.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, hsla(hh, ss, ll, 0.3)); g.addColorStop(1, hsla(hh, ss, ll, 0)); x.fillStyle = g; x.fillRect(X - rad, Y - rad, rad * 2, rad * 2); }
    }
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
  const P = [0, 1.0472, 2.0944].map((a) => new THREE.PlaneGeometry(1.8, 1.2).translate(0, 0.6, 0).rotateY(a).toNonIndexed()), m = mergeGeometries(P), n = new Float32Array(m.attributes.position.count * 3);
  for (let i = 0; i < n.length; i += 3) n[i + 1] = 1;
  m.setAttribute('normal', new THREE.BufferAttribute(n, 3)); m.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.length).fill(1), 3)); return m;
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
  const gt = tex(256, 256, (c, w, h) => {
    c.fillStyle = '#' + def.ground.toString(16).padStart(6, '0'); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const v = Math.random() * 50 - 25; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`; const r = 6 + Math.random() * 22; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, r, 0, 7); c.fill(); }
    for (let i = 0; i < 5000; i++) { const v = Math.random() * 70 - 35; c.strokeStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`; const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 4); c.stroke(); }
  }, [200, 200]);
  const gt2 = ['forest', 'desert', 'snow'].includes(def.env) ? groundTex(def.env, def.ground) : null; if (gt2) gt2.repeat.set(def.env === 'snow' ? 300 : 600, def.env === 'snow' ? 300 : 600);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), lam(0xffffff, { map: gt2 || gt })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; g.add(ground);
  if (gt2) { const mt = macroTex(def.env); mt.repeat.set(30, 30); const ov = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ map: mt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ov.rotation.x = -Math.PI / 2; ov.position.y = -0.015; ov.renderOrder = -1; g.add(ov); }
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
    for (const [kind, seed, n] of [['green', 31, 520], ['green', 32, 420], ['flower', 33, 260]]) {
      const GR = scatter(cv, Math.round(n * sc), hw + 2.8, 70, rng);
      g.add(inst(grassGeo(), leafMat(grassTex(seed, kind)), GR, (d, p) => { const s = 0.7 + p.r * 1.3; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.8 + p.r3 * 0.7), s); }, 0, (p) => new THREE.Color().setHSL(0.2 + p.r2 * 0.1, 0.3, 0.85 + p.r3 * 0.15)));
    }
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
    const DT = scatter(cv, Math.round(380 * sc), hw + 3, 90, rng);
    g.add(inst(grassGeo(), leafMat(grassTex(41, 'dry')), DT, (d, p) => { const s = 0.7 + p.r * 1.1; d.position.set(p.x, 0, p.z); d.rotation.y = p.r2 * 6.28; d.scale.set(s, s * (0.7 + p.r3 * 0.6), s); }, 0, (p) => new THREE.Color().setHSL(0.1 + p.r2 * 0.05, 0.3, 0.85 + p.r3 * 0.15)));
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
