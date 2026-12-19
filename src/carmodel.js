// Procedural detailed race-car models: lofted body surfaces, lathe wheels, PBR materials.
// The player's car upgrades to a Ferrari 458 GLB (CC BY 4.0, vicent091036) loaded at runtime from a CDN.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const TAU = Math.PI * 2, sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function curve(k) {
  const n = k.length;
  return (u) => {
    if (u <= k[0][0]) return k[0][1]; if (u >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (k[i + 1][0] < u) i++;
    const [u1, v1] = k[i], [u2, v2] = k[i + 1], v0 = i ? k[i - 1][1] : v1, v3 = i + 2 < n ? k[i + 2][1] : v2, t = (u - u1) / (u2 - u1), t2 = t * t;
    return 0.5 * (2 * v1 + (v2 - v0) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 + (3 * v1 - v0 - 3 * v2 + v3) * t2 * t);
  };
}
function loft(cnt, M, sec, o = {}) {
  const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, R = M + 1, pos = [], uv = [], col = [], idx = [], full = o.a1 === undefined;
  for (let i = 0; i <= cnt; i++) {
    const s = sec(u0 + (u1 - u0) * i / cnt), yc = (s.y0 + s.y1) / 2, hh = (s.y1 - s.y0) / 2;
    for (let j = 0; j <= M; j++) {
      const a = a0 + (a1 - a0) * j / M, y = yc + hh * sp(Math.sin(a), 2 / s.n), t = hh > 1e-4 ? (y - s.y0) / (2 * hh) : 1, k = o.ao ? 0.4 + 0.6 * sstep(0, 0.42, t) : 1;
      pos.push(s.hw * sp(Math.cos(a), 2 / s.n), y, s.z); uv.push(s.uu, a / TAU); col.push(k, k, k);
    }
  }
  for (let i = 0; i < cnt; i++) for (let j = 0; j < M; j++) { const a = i * R + j, c = a + R; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  if (o.caps) for (const e of [0, cnt]) {
    const s = sec(e ? u1 : u0), ci = pos.length / 3; pos.push(0, (s.y0 + s.y1) / 2, s.z); uv.push(s.uu, 0.25); col.push(1, 1, 1);
    for (let j = 0; j < M; j++) { const a = e * R + j; if (e) idx.push(ci, a, a + 1); else idx.push(ci, a + 1, a); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  if (full) { const nr = g.attributes.normal; for (let i = 0; i <= cnt; i++) { const p = i * R, q = p + M, x = nr.getX(p) + nr.getX(q), y = nr.getY(p) + nr.getY(q), z = nr.getZ(p) + nr.getZ(q), l = Math.hypot(x, y, z) || 1; nr.setXYZ(p, x / l, y / l, z / l); nr.setXYZ(q, x / l, y / l, z / l); } }
  return g;
}

const rrect = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const ext = (s, d, b = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -d / 2);
function put(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))); }
class Bag {
  constructor() { this.l = []; }
  add(g, c) {
    g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (c !== undefined || !g.attributes.color) { const a = new Float32Array(n * 3), cc = new THREE.Color(c ?? 0xffffff); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); }
    this.l.push(g); return this;
  }
  merge() { return this.l.length ? mergeGeometries(this.l, false) : null; }
}

const BASE = {
  L: 4.5, W: 1.9, n: 3.2, R: 0.35, tw: 0.27, spokes: 5, wing: 'duck', head: 'round', tail: 'bar', base: '#c8202a', stripe: '#ffffff', num: '7', accent: 0xe02020, double: true,
  hw: [[0, .78], [.08, .93], [.2, 1], [.5, .94], [.8, .97], [.93, .9], [1, .7]],
  top: [[0, .74], [.12, .85], [.3, .9], [.5, .9], [.72, .78], [.9, .62], [1, .5]],
  bot: [[0, .36], [.08, .4], [.2, .54], [.3, .4], [.4, .22], [.6, .22], [.7, .4], [.8, .54], [.92, .34], [1, .26]],
  cab: { u0: .3, u1: .74, w: .84, n: 2.4, h: [[0, 0], [.12, .2], [.3, .36], [.65, .36], [.85, .17], [1, 0]] },
};
const SPECS = {
  falcon: { id: 'falcon', wing: 'duck', tail: 'round' },
  viper: { id: 'viper', L: 4.55, W: 2.0, R: 0.37, tw: 0.3, spokes: 10, wing: 'none', base: '#1f8f46', stripe: '#f4f4f4', num: '13', accent: 0x1fd060, exhaust: true,
    top: [[0, .76], [.12, .88], [.3, .93], [.5, .9], [.7, .84], [.9, .7], [1, .58]], cab: { u0: .36, u1: .74, w: .82, n: 2.4, h: [[0, 0], [.12, .2], [.3, .34], [.65, .34], [.88, .15], [1, 0]] } },
  phantom: { id: 'phantom', L: 4.6, W: 2.0, spokes: 6, wing: 'duck', head: 'slit', base: '#16181d', stripe: '#e11d2e', num: '0', accent: 0xe11d2e,
    top: [[0, .7], [.12, .8], [.3, .84], [.5, .84], [.72, .72], [.9, .56], [1, .44]], cab: { u0: .32, u1: .7, w: .8, n: 2.6, h: [[0, 0], [.1, .18], [.3, .3], [.65, .3], [.85, .14], [1, 0]] } },
  titan: { id: 'titan', L: 4.4, W: 2.02, spokes: 5, wing: 'gt', head: 'slit', tail: 'round', base: '#f2b705', stripe: '#111111', num: '88', accent: 0x111111, intake: true,
    hw: [[0, .8], [.08, .95], [.22, 1.02], [.5, .95], [.8, .96], [.93, .9], [1, .7]], top: [[0, .82], [.12, .9], [.3, .92], [.5, .88], [.7, .76], [.9, .6], [1, .46]], cab: { u0: .38, u1: .68, w: .84, n: 2.4, h: [[0, 0], [.12, .22], [.3, .38], [.7, .38], [.88, .2], [1, 0]] } },
  nova: { id: 'nova', L: 4.7, W: 2.0, R: 0.36, tw: 0.32, spokes: 0, wing: 'big', head: 'slit', base: '#2060e8', stripe: '#ffffff', num: '5', accent: 0xffffff,
    top: [[0, .78], [.1, .84], [.3, .88], [.5, .84], [.72, .68], [.9, .5], [1, .4]], cab: { u0: .36, u1: .66, w: .62, n: 2.2, h: [[0, 0], [.15, .3], [.35, .45], [.65, .45], [.85, .25], [1, 0]] } },
  specter: { id: 'specter', L: 4.8, W: 2.05, R: 0.36, tw: 0.3, spokes: 7, wing: 'big', head: 'slit', base: '#7b2cff', stripe: '#00e5ff', num: '99', accent: 0x00e5ff, fin: true, glow: 0x7b2cff,
    top: [[0, .72], [.1, .82], [.3, .86], [.5, .8], [.72, .64], [.9, .46], [1, .34]], cab: { u0: .42, u1: .74, w: .78, n: 2.5, h: [[0, 0], [.1, .22], [.3, .34], [.6, .34], [.85, .2], [1, 0]] } },
};
for (const k in SPECS) SPECS[k] = Object.assign({}, BASE, SPECS[k]);

function livery(S, low) {
  const w = low ? 512 : 1024, h = low ? 256 : 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = S.base; x.fillRect(0, 0, w, h);
  const band = (v, hv, col) => { x.fillStyle = col; x.fillRect(0.04 * w, (v - hv / 2) * h, 0.92 * w, hv * h); };
  if (S.double) { band(0.25 - 0.045, 0.035, S.stripe); band(0.25 + 0.045, 0.035, S.stripe); } else band(0.25, 0.08, S.stripe);
  x.fillStyle = S.stripe; x.fillRect(0, 0.005 * h, w, 0.012 * h); x.fillRect(0, 0.485 * h, w, 0.012 * h);
  x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2;
  for (const vc of [0, 0.5, 1]) { const y0 = (vc - 0.09) * h, y1 = (vc + 0.07) * h; for (const ux of [0.37, 0.52, 0.64]) { x.beginPath(); x.moveTo(ux * w, y0); x.lineTo(ux * w, y1); x.stroke(); } }
  for (const vc of [0, 0.5, 1]) { x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(0.455 * w, vc * h - 0.015 * h, 0.05 * w, 0.06 * h, 0, 0, TAU); x.fill(); x.fillStyle = '#111'; x.font = 'bold ' + Math.round(h * 0.1) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(S.num, 0.455 * w, vc * h - 0.012 * h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

const airfoil = (c, t) => { const s = new THREE.Shape(); s.moveTo(-c / 2, 0); s.quadraticCurveTo(-c / 2, t, -c * 0.1, t); s.quadraticCurveTo(c * 0.35, t * 0.8, c / 2, t * 0.1); s.lineTo(c / 2, -t * 0.25); s.quadraticCurveTo(0, -t * 0.35, -c / 2, 0); return s; };
const wingGeo = (c, t, span) => ext(airfoil(c, t), span).rotateY(-Math.PI / 2);
const ell = (sx, sy, sz) => new THREE.SphereGeometry(1, 14, 10).scale(sx, sy, sz);
const cyl = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);

function bodyParts(S, low) {
  const B = { paint: new Bag(), trim: new Bag(), glass: new Bag(), light: new Bag(), tail: new Bag() };
  const M = low ? 20 : 32, C = low ? 28 : 44, L = S.L, W = S.W, PI = Math.PI;
  const hwK = curve(S.hw), tK = curve(S.top), bK = curve(S.bot), hK = curve(S.cab.h);
  const hwAt = (u) => hwK(u) * W / 2, zAt = (u) => (u - 0.5) * L;
  const sideX = (u, y) => { const b = bK(u), t = tK(u), yc = (b + t) / 2, hh = (t - b) / 2, q = Math.min(0.97, Math.abs((y - yc) / hh)); return hwAt(u) * Math.pow(1 - Math.pow(q, S.n), 1 / S.n); };
  const hull = (u) => { const f = 0.3 + 0.7 * Math.sqrt(Math.min(1, Math.min(u, 1 - u) / 0.05)), top = tK(u), bot = bK(u); return { z: zAt(u), hw: hwAt(u) * f, y0: bot + (1 - f) * (top - bot) * 0.3, y1: top - (1 - f) * (top - bot) * 0.2, n: S.n, uu: u }; };
  B.paint.add(loft(C, M, hull, { caps: true, ao: true }));
  const cu0 = S.cab.u0, cu1 = S.cab.u1;
  const cs = (g = 0) => (v) => { const u = cu0 + (cu1 - cu0) * v, e = 0.35 + 0.65 * Math.sqrt(Math.min(1, Math.min(v, 1 - v) / 0.1)); return { z: zAt(u), hw: hwAt(u) * S.cab.w * e + g, y0: tK(u) - 0.07, y1: tK(u) + 0.02 + hK(v) + g, n: S.cab.n, uu: u }; };
  B.glass.add(loft(24, 20, cs(0), { caps: true }));
  B.paint.add(loft(20, 14, cs(0.006), { u0: 0.13, u1: 0.87, a0: 0.5, a1: PI - 0.5 }));
  for (const vp of [0.5, 0.88]) B.paint.add(loft(3, 12, cs(0.006), { u0: vp - 0.03, u1: vp + 0.03, a0: -0.12, a1: PI + 0.12 }));
  const uc = (cu0 + cu1) / 2, zc = zAt(uc), dk = tK(uc), H = hK(0.5), cw = hwAt(uc) * S.cab.w;
  for (const sx of [-1, 1]) {
    const x = sx * cw * 0.42;
    B.trim.add(put(new THREE.CapsuleGeometry(0.15, 0.2, 3, 8).rotateX(PI / 2), x, dk + 0.08, zc - 0.02, 0, 0, 0, 1, 0.6, 1.1), 0x16171b);
    B.trim.add(put(new THREE.CapsuleGeometry(0.14, 0.18, 3, 8), x, dk + 0.18, zc - 0.25, -0.22, 0, 0, 1, 1, 0.5), 0x1b1c22);
    B.trim.add(put(ell(0.08, 0.1, 0.06), x, dk + Math.min(H - 0.04, 0.34), zc - 0.28), 0x1b1c22);
  }
  const dx = -cw * 0.42;
  B.trim.add(put(ell(0.1, 0.1, 0.1), dx, dk + Math.min(H - 0.08, 0.33), zc - 0.14), 0xf2f2f2); B.trim.add(put(ell(0.075, 0.035, 0.05), dx, dk + Math.min(H - 0.08, 0.33), zc - 0.06), 0x05070a);
  B.trim.add(put(new THREE.TorusGeometry(0.11, 0.014, 8, 18), dx, dk + 0.2, zc + 0.3, -1.1), 0x0c0c0e);
  B.trim.add(put(ext(rrect(cw * 1.7, 0.14, 0.05), 0.22), 0, dk + 0.1, zc + 0.5, -0.25), 0x101114);
  const um = cu0 + 0.06;
  for (const sx of [-1, 1]) {
    B.paint.add(put(ell(0.12, 0.075, 0.055), sx * (hwAt(um) * S.cab.w * 0.98 + 0.13), tK(um) + 0.12, zAt(um), 0, sx * 0.25, 0));
    B.trim.add(put(cyl(0.012, 0.16, 6).rotateZ(PI / 2), sx * (hwAt(um) * S.cab.w * 0.98 + 0.05), tK(um) + 0.1, zAt(um)), 0x0b0b0d);
    B.trim.add(put(new THREE.CapsuleGeometry(0.018, 0.14, 3, 6).rotateX(PI / 2), sx * sideX(0.47, tK(0.47) - 0.17) * 1.003, tK(0.47) - 0.17, zAt(0.47)), 0x0b0b0d);
  }
  return { B, hwAt, zAt, tK, bK, sideX, uc, zc, dk };
}

function details(S, X, low) {
  const { B, hwAt, zAt, tK, bK, sideX } = X, L = S.L, W = S.W, PI = Math.PI, R = S.R;
  const nz = zAt(0.955), ny = tK(0.955) - 0.07;
  for (const sx of [-1, 1]) {
    if (S.head === 'round') { B.light.add(put(ell(0.13, 0.075, 0.12), sx * hwAt(0.955) * 0.64, ny, nz, 0.25, sx * 0.3, 0)); B.trim.add(put(ell(0.16, 0.1, 0.11), sx * hwAt(0.945) * 0.64, ny, zAt(0.945), 0.25, sx * 0.3, 0), 0x0a0a0c); }
    else { B.light.add(put(ext(rrect(0.46, 0.045, 0.02), 0.05), sx * hwAt(0.95) * 0.62, ny + 0.02, nz, 0.25, sx * 0.45, 0, 1, 1, 1)); B.light.add(put(ext(rrect(0.3, 0.025, 0.012), 0.04), sx * hwAt(0.95) * 0.6, ny - 0.045, nz, 0.25, sx * 0.45, 0)); B.trim.add(put(ext(rrect(0.52, 0.12, 0.04), 0.03), sx * hwAt(0.948) * 0.62, ny - 0.01, zAt(0.946), 0.25, sx * 0.45, 0), 0x0a0a0c); }
    if (S.tail === 'round') B.tail.add(put(ell(0.12, 0.07, 0.05), sx * hwAt(0.04) * 0.62, tK(0.02) - 0.09, zAt(0.005), 0, 0, 0));
    B.paint.add(put(new THREE.TorusGeometry(R + 0.075, 0.035, 8, low ? 14 : 22, PI * 1.12).rotateZ(PI / 2 - PI * 0.56).rotateY(PI / 2), sx * hwAt(0.2) * 0.985, R, zAt(0.2)));
    B.paint.add(put(new THREE.TorusGeometry(R + 0.075, 0.035, 8, low ? 14 : 22, PI * 1.12).rotateZ(PI / 2 - PI * 0.56).rotateY(PI / 2), sx * hwAt(0.8) * 0.985, R, zAt(0.8)));
    if (S.intake) B.trim.add(put(ell(0.03, 0.12, 0.3), sx * (sideX(0.6, 0.55) + 0.01), 0.55, zAt(0.6)), 0x050506);
  }
  if (S.tail === 'bar') B.tail.add(put(ext(rrect(hwAt(0.04) * 1.55, 0.045, 0.02), 0.04), 0, tK(0.02) - 0.085, zAt(0.0) - 0.002));
  for (const u of [0.2, 0.8]) B.trim.add(put(new THREE.CylinderGeometry(R + 0.05, R + 0.05, hwAt(u) * 1.94, low ? 14 : 20, 1, true, 0, PI).rotateZ(PI / 2), 0, R, zAt(u), 0, 0, 0), 0x07080a);
  B.trim.add(put(ext(rrect(W * 0.9, 0.5, 0.05), 0.035), 0, 0.2, zAt(0.985) - 0.1, PI / 2), 0x0a0a0c);
  B.trim.add(put(ext(rrect(W * 0.62, 0.45, 0.05), 0.03), 0, 0.3, zAt(0.07), PI / 2 + 0.28), 0x0a0a0c);
  B.trim.add(put(ell(hwAt(0.97) * 0.42, 0.06, 0.05), 0, 0.37, zAt(0.99)), 0x050506);
  for (const sx of [-1, 1]) B.trim.add(put(ext(rrect(0.2, 0.05, 0.02), 0.03), sx * 0.3, tK(0.86) + 0.01, zAt(0.86), PI / 2), 0x08080a);
  if (S.exhaust) for (const sx of [-1, 1]) B.trim.add(put(cyl(0.045, 0.7, 10).rotateX(PI / 2), sx * (hwAt(0.45) * 0.98), 0.27, zAt(0.45), 0, 0, 0), 0xb9bec6);
  else for (const sx of [-1, 1]) B.trim.add(put(cyl(0.055, 0.14, 10).rotateX(PI / 2), sx * 0.3, 0.34, zAt(0) - 0.01), 0xb9bec6);
  const wy = S.wing === 'duck' ? tK(0.06) + 0.03 : tK(0.05) + (S.wing === 'big' ? 0.52 : 0.4), wz = zAt(S.wing === 'duck' ? 0.07 : 0.03), span = W * (S.wing === 'big' ? 0.98 : 0.9);
  if (S.wing === 'duck') B.paint.add(put(wingGeo(0.34, 0.05, W * 0.74), 0, wy, wz, 0.08));
  else if (S.wing !== 'none') {
    B.paint.add(put(wingGeo(S.wing === 'big' ? 0.62 : 0.5, 0.07, span), 0, wy, wz, 0.1));
    if (S.wing === 'big') B.paint.add(put(wingGeo(0.3, 0.05, span * 0.96), 0, wy + 0.1, wz + 0.2, 0.5));
    for (const sx of [-1, 1]) {
      B.paint.add(put(ext(rrect(S.wing === 'big' ? 0.74 : 0.56, S.wing === 'big' ? 0.3 : 0.2, 0.04), 0.025), sx * span / 2, wy + 0.04, wz, 0, PI / 2, 0));
      B.trim.add(put(cyl(0.025, wy - tK(0.05) + 0.05, 8), sx * 0.34, (wy + tK(0.05)) / 2, wz + 0.05), 0x0a0a0c);
    }
  }
  if (S.fin) { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(1.1, 0); f.lineTo(0, 0.4); B.paint.add(put(ext(f, 0.035).rotateY(-PI / 2), 0, tK(0.12), zAt(0.06), 0, 0, 0)); }
  return B;
}

function wheelGeos(S, low) {
  const R = S.R, hw = S.tw / 2, rr = R * 0.6, seg = low ? 18 : 30, PI = Math.PI, V = (a) => a.map((p) => new THREE.Vector2(p[0], p[1])), c0 = 0xcfd3da;
  const tyre = new THREE.LatheGeometry(V([[rr, -hw], [R - 0.05, -hw], [R - 0.012, -hw * 0.9], [R, -hw * 0.6], [R, hw * 0.6], [R - 0.012, hw * 0.9], [R - 0.05, hw], [rr, hw]]), seg).rotateZ(PI / 2);
  const rim = new Bag();
  rim.add(new THREE.LatheGeometry(V([[rr, hw * 0.9], [rr * 0.96, hw * 0.5], [rr * 0.96, -hw * 0.5], [rr, -hw * 0.9]]), seg).rotateZ(PI / 2), 0x9aa0a8);
  for (const s of [-1, 1]) rim.add(new THREE.LatheGeometry(V([[0, s * hw * 0.78], [rr * 0.3, s * hw * 0.78], [rr * 0.6, s * hw * 0.62], [rr * 0.96, s * hw * 0.88]]), seg).rotateZ(PI / 2), 0x30343b);
  rim.add(cyl(rr * 0.82, hw * 0.5, 20).rotateZ(PI / 2), 0x555a62); rim.add(cyl(0.045, hw * 1.9, 10).rotateZ(PI / 2), 0xe8e8e8);
  if (S.spokes > 0) {
    const sh = new THREE.Shape(); sh.moveTo(rr * 0.1, -0.025); sh.lineTo(rr * 0.95, -0.05); sh.lineTo(rr * 0.95, 0.05); sh.lineTo(rr * 0.1, 0.025); sh.closePath();
    const g0 = ext(sh, 0.03).rotateY(PI / 2);
    for (const s of [-1, 1]) for (let k = 0; k < S.spokes; k++) rim.add(g0.clone().rotateX(k * 2 * PI / S.spokes).translate(s * hw * 0.84, 0, 0), c0);
  } else for (const s of [-1, 1]) rim.add(cyl(rr * 0.95, 0.02, 24).rotateZ(PI / 2).translate(s * hw * 0.9, 0, 0), 0x20242b);
  return { tyre, rim: rim.merge() };
}

function build(S, env, low) {
  const X = bodyParts(S, low), B = details(S, X, low), tex = livery(S, low), E = { envMap: env };
  const paint = low ? new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, metalness: 0.45, roughness: 0.35, envMapIntensity: 1.1, ...E })
    : new THREE.MeshPhysicalMaterial({ map: tex, vertexColors: true, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3, ...E });
  const M = { paint, trim: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5, ...E }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0e1a24, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false, ...E }),
    light: new THREE.MeshBasicMaterial({ color: 0xfff2cf }), tyre: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.92, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide, ...E }) };
  const G = {}; for (const k of ['paint', 'trim', 'glass', 'light', 'tail']) G[k] = B[k].merge();
  const wp = []; for (const [sx, u] of [[-1, 0.8], [1, 0.8], [-1, 0.2], [1, 0.2]]) wp.push([sx * (X.hwAt(u) * 0.99 - S.tw / 2 + 0.02), X.zAt(u), u > 0.5]);
  return { S, G, M, wg: wheelGeos(S, low), wp, low };
}

const cache = new Map();
function makeProcMesh(def, envMap, low) {
  const S = SPECS[def.id] || SPECS.falcon, key = S.id + (low ? 'L' : 'H') + (envMap ? envMap.uuid : '');
  let c = cache.get(key); if (!c) { c = build(S, envMap, low); cache.set(key, c); }
  const { G, M } = c, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, mat, cast, ord) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast && !low; if (ord) m.renderOrder = ord; body.add(m); return m; };
  add(G.paint, M.paint, true); add(G.trim, M.trim, true); add(G.light, M.light);
  const tail = new THREE.MeshBasicMaterial({ color: 0x5a0000 }); add(G.tail, tail); add(G.glass, M.glass, false, 3);
  const wheels = [], fronts = [], pivots = [];
  for (const [x, z, fr] of c.wp) {
    const piv = new THREE.Group(), w = new THREE.Group(); piv.position.set(x, S.R, z);
    const t = new THREE.Mesh(c.wg.tyre, M.tyre); t.castShadow = !low; w.add(t, new THREE.Mesh(c.wg.rim, M.rim)); piv.add(w); g.add(piv);
    wheels.push(w); pivots.push(piv); if (fr) fronts.push(piv);
  }
  const beams = new THREE.Group(), bm = new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 8), bm); b.position.set(sx * S.W * 0.3, 0.62, S.L * 0.45); beams.add(b); }
  beams.visible = false; g.add(beams);
  if (S.glow) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(S.W * 1.5, S.L * 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: S.glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); gl.position.y = 0.06; g.add(gl); }
  g.userData = { tail, wheels, fronts, pivots, body, beams, R: S.R, L: S.L, W: S.W, wp: c.wp };
  return g;
}
export const CAR_SPECS = SPECS;

const GLB_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/ferrari.glb';
const DRACO_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/';
let glbState = 0, glbRoot = null; const waiting = new Set();
function loadGLB() {
  if (glbState !== 0) return; glbState = 1;
  try {
    const dr = new DRACOLoader().setDecoderPath(DRACO_URL), ld = new GLTFLoader().setDRACOLoader(dr);
    ld.load(GLB_URL, (gltf) => { glbRoot = gltf.scene; glbState = 2; for (const w of waiting) applyGLB(w.g, w.S, w.low); waiting.clear(); dr.dispose(); }, undefined, () => { glbState = -1; waiting.clear(); });
  } catch (e) { glbState = -1; }
}
function applyGLB(g, S, low) {
  const u = g.userData; if (u.glb) return;
  try {
    const car = glbRoot.clone(true), h = new THREE.Group(); h.add(car); h.rotation.y = Math.PI; h.scale.setScalar(S.L / 4.4);
    const tailMats = [];
    if (low) for (const n of ['interior_dark', 'interior_light', 'leather', 'carpet', 'carbon_fibre_trim', 'steering_wheel', 'wipers', 'nuts']) car.traverse((o) => { if (o.name === n) o.visible = false; });
    car.traverse((o) => { if (!o.isMesh) return; o.castShadow = !low; const m = o.material; if (m && m.name === 'Body_Color') { o.material = m.clone(); o.material.color.set(S.base); } else if (m && m.name === 'Taillight_Glass') { o.material = m.clone(); tailMats.push(o.material); } });
    const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => car.getObjectByName(n)).filter(Boolean);
    if (wheels.length !== 4) return;
    for (const c of u.body.children) c.visible = false;
    u.body.add(h);
    for (const p of u.pivots) p.visible = false;
    u.wheels = wheels.map((n) => ({ rotation: { get x() { return -n.rotation.x; }, set x(v) { n.rotation.x = -v; } } }));
    u.fronts = [];
    const tl = { setHex(hx) { const on = hx === 0xff2412; for (const m of tailMats) if (m.emissive) { m.emissive.setHex(on ? 0xff2412 : 0x000000); m.emissiveIntensity = on ? 2 : 0; } } };
    u.tail = { color: tl }; u.glb = true;
  } catch (e) { /* keep procedural model */ }
}
export function makeCarMesh(def, envMap, low, useGlb = false) {
  const g = makeProcMesh(def, envMap, low), S = SPECS[def.id] || SPECS.falcon;
  if (!useGlb) return g;
  if (glbState === 2) applyGLB(g, S, low); else if (glbState >= 0) { waiting.add({ g, S, low }); loadGLB(); }
  return g;
}
