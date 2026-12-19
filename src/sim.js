import { DIFF, ROSTER, CARS } from './data.js';
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
export function mulberry(seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function buildCurve(def, N = 480) {
  const f = () => new Float32Array(N);
  const c = { N, hw: def.hw, px: f(), pz: f(), tx: f(), tz: f(), nx: f(), nz: f(), s: f(), rad: f(), psi: f() };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU; let r = 1;
    for (const h of def.harm) r += h[1] * Math.cos(h[0] * a + h[2]);
    r *= def.R; c.px[i] = Math.cos(a) * r; c.pz[i] = Math.sin(a) * r;
  }
  let L = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, k = (i - 1 + N) % N;
    const dx = c.px[j] - c.px[k], dz = c.pz[j] - c.pz[k], l = Math.hypot(dx, dz);
    c.tx[i] = dx / l; c.tz[i] = dz / l; c.nx[i] = -c.tz[i]; c.nz[i] = c.tx[i]; c.psi[i] = Math.atan2(c.tx[i], c.tz[i]);
    c.s[i] = L; L += Math.hypot(c.px[j] - c.px[i], c.pz[j] - c.pz[i]);
  }
  c.L = L; c.ds = L / N;
  const raw = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, k = (i - 1 + N) % N;
    const ang = Math.abs(angDiff(c.psi[j], c.psi[k]));
    raw.push(Math.hypot(c.px[j] - c.px[k], c.pz[j] - c.pz[k]) / Math.max(ang, 1e-4));
  }
  for (let i = 0; i < N; i++) { let m = 1e9; for (let w = -4; w <= 4; w++) m = Math.min(m, raw[(i + w + N) % N]); c.rad[i] = Math.min(m, 2000); }
  return c;
}

export function makeCar(opts) {
  return Object.assign({ x: 0, z: 0, psi: 0, vx: 0, vz: 0, idx: 0, d: 0, lap: 0, prog: 0, finished: false, finishT: 0, best: 0, lapStart: 0, lapTimes: [],
    steerIn: 0, thr: 0, brk: 0, steer: 0, lane: 0, laneT: 0, laneTimer: 0, stuck: 0, wrong: false, hitCd: 0 }, opts);
}

export class Race {
  constructor(o) {
    this.track = o.track; this.cv = o.curve; this.mode = o.mode; this.diff = DIFF[o.difficulty]; this.laps = o.laps || 3;
    this.rng = o.rng || Math.random; this.events = []; this.phase = 'countdown'; this.cd = 3; this.cdAnn = 4; this.time = 0; this.auto = !!o.playerAuto;
    const pc = o.playerCar; const cars = [];
    const nAI = o.mode === 'time' ? 0 : 5;
    const grid = [];
    for (let i = 0; i < nAI + 1; i++) grid.push(i);
    const pslot = Math.min(3, nAI);
    const stat = (s) => ({ vmax: pc.vmax * s, acc: pc.acc * (0.9 + 0.1 * s), grip: pc.grip * (0.93 + 0.07 * s) });
    let ai = 0;
    for (let slot = 0; slot <= nAI; slot++) {
      let car;
      if (slot === pslot) car = makeCar({ isPlayer: true, name: o.playerName || 'أنت', def: pc, stat: stat(1), skill: 1 });
      else {
        const sk = this.diff.skill[0] + this.rng() * (this.diff.skill[1] - this.diff.skill[0]);
        const vis = CARS[Math.floor(this.rng() * CARS.length)];
        car = makeCar({ isPlayer: false, name: ROSTER[ai % ROSTER.length], def: vis, stat: stat(sk), skill: sk, laneT: (this.rng() - 0.5) * 1.2 }); ai++;
      }
      car.slot = slot; this.place(car, slot, this.cv); cars.push(car);
    }
    this.cars = cars; this.player = cars.find((c) => c.isPlayer);
  }
  place(c, slot, cv) {
    const row = Math.floor(slot / 2), col = slot % 2, back = 10 + row * 10;
    const idx = (cv.N - Math.round(back / cv.ds) + cv.N) % cv.N, lat = (col ? 1 : -1) * cv.hw * 0.42;
    c.x = cv.px[idx] + cv.nx[idx] * lat; c.z = cv.pz[idx] + cv.nz[idx] * lat; c.psi = cv.psi[idx]; c.vx = c.vz = 0; c.idx = idx; c.prevIdx = idx; c.lap = 0; c.d = lat; c.lane = lat / cv.hw;
    this.progOf(c);
  }
  reset(c) {
    const cv = this.cv; let best = 0, bd = 1e18;
    for (let i = 0; i < cv.N; i++) { const dx = c.x - cv.px[i], dz = c.z - cv.pz[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; best = i; } }
    c.x = cv.px[best]; c.z = cv.pz[best]; c.psi = cv.psi[best]; c.vx = c.vz = 0; c.idx = best; c.prevIdx = best; c.d = 0; c.stuck = 0; c.wrong = false;
  }
  progOf(c) { const N = this.cv.N; c.prog = c.lap * N + c.idx - (c.lap === 0 && c.idx > N * 0.75 ? N : 0); }
  rank(c) { return this.cars.slice().sort((a, b) => this.cmp(a, b)).indexOf(c) + 1; }
  cmp(a, b) { if (a.finished && b.finished) return a.finishT - b.finishT; if (a.finished) return -1; if (b.finished) return 1; return b.prog - a.prog; }
  locate(c) {
    const cv = this.cv, N = cv.N; let best = c.idx, bd = 1e18;
    for (let w = -14; w <= 14; w++) { const i = (c.idx + w + N) % N; const dx = c.x - cv.px[i], dz = c.z - cv.pz[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; best = i; } }
    c.prevIdx = c.idx; c.idx = best; c.d = (c.x - cv.px[best]) * cv.nx[best] + (c.z - cv.pz[best]) * cv.nz[best];
    if (c.prevIdx > N * 0.75 && best < N * 0.25) this.cross(c, 1);
    else if (c.prevIdx < N * 0.25 && best > N * 0.75) this.cross(c, -1);
    this.progOf(c);
  }
  cross(c, dir) {
    if (dir < 0) { c.lap = Math.max(0, c.lap - 1); return; }
    c.lap++;
    if (c.lap === 1) { c.lapStart = this.time; return; }
    const lt = this.time - c.lapStart; c.lapStart = this.time; c.lapTimes.push(lt);
    if (!c.best || lt < c.best) c.best = lt;
    this.events.push({ type: 'lap', car: c, time: lt, lap: c.lap - 1 });
    if (c.lap > this.laps && !c.finished) { c.finished = true; c.finishT = this.time; this.events.push({ type: 'finish', car: c }); }
  }
  ai(c, dt) {
    const cv = this.cv, N = cv.N, sp = Math.hypot(c.vx, c.vz);
    c.laneTimer -= dt;
    if (c.laneTimer <= 0) { c.laneTimer = 2 + this.rng() * 3; c.laneT = (this.rng() - 0.5) * 1.3; }
    for (const o of this.cars) {
      if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, dist = Math.hypot(dx, dz);
      const fx = Math.sin(c.psi), fz = Math.cos(c.psi);
      if (dist < 16 && dx * fx + dz * fz > 0 && Math.abs(o.d - c.d) < 3) { c.laneT = o.d > c.d ? -0.75 : 0.75; c.laneTimer = 1.2; }
    }
    c.lane += (c.laneT - c.lane) * Math.min(1, dt * 1.5);
    const la = Math.round((10 + sp * 0.5) / cv.ds), ti = (c.idx + la) % N, off = c.lane * cv.hw * 0.7;
    const tx = cv.px[ti] + cv.nx[ti] * off, tz = cv.pz[ti] + cv.nz[ti] * off;
    c.steerIn = clamp(-angDiff(Math.atan2(tx - c.x, tz - c.z), c.psi) * 2.2, -1, 1);
    let rb = 0;
    if (this.mode !== 'time' && !c.isPlayer && this.player) rb = clamp(-((c.prog - this.player.prog) * cv.ds) / 700, -0.05, 0.05) * this.diff.rb;
    const sk = c.skill * (1 + rb), K = Math.round((sp * sp / 60) / cv.ds) + 14;
    const fx = Math.sin(c.psi), fz = Math.cos(c.psi), vf = c.vx * fx + c.vz * fz;
    let vt = c.stat.vmax * sk;
    for (let j = 0; j < K; j++) { const r = cv.rad[(c.idx + j) % N]; const vc = Math.sqrt(c.stat.grip * 0.8 * r) * sk; vt = Math.min(vt, Math.sqrt(vc * vc + 2 * 32 * j * cv.ds)); }
    c.thr = vf < vt ? 1 : 0; c.brk = vf > vt + 2 ? clamp((vf - vt) / 9, 0, 1) : 0;
  }
  step(c, dt) {
    const cv = this.cv, st = c.stat, fx = Math.sin(c.psi), fz = Math.cos(c.psi), rx = -fz, rz = fx;
    let vf = c.vx * fx + c.vz * fz, vs = c.vx * rx + c.vz * rz;
    const off = Math.abs(c.d) > cv.hw, vmax = st.vmax * (off ? 0.85 : 1);
    c.steer += (c.steerIn - c.steer) * Math.min(1, dt * 9);
    if (c.thr > 0 && vf > -0.5) vf += st.acc * c.thr * Math.max(-0.5, 1 - vf / vmax) * dt;
    else if (c.thr > 0) vf += 40 * dt;
    if (c.brk > 0) { if (vf > 1) vf = Math.max(0, vf - 48 * c.brk * dt); else vf = Math.max(-14, vf - 14 * c.brk * dt); }
    if (c.thr === 0 && c.brk === 0) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 4 * dt);
    if (off) vf -= vf * 0.8 * dt;
    vf -= vf * Math.min(1, Math.abs(vs) * 0.03) * dt;
    const slide = c.brk > 0.6 && Math.abs(vf) > 20;
    vs *= Math.exp(-st.grip * (slide ? 0.1 : 0.22) * dt);
    c.slip = Math.abs(vs);
    const yaw = c.steer * Math.min(2.0, st.grip * 0.95 / (Math.abs(vf) + 0.001)) * clamp(Math.abs(vf) / 6, 0, 1) * Math.sign(vf || 1);
    c.vx = fx * vf + rx * vs; c.vz = fz * vf + rz * vs;
    c.psi -= yaw * dt; c.yawRate = yaw; c.x += c.vx * dt; c.z += c.vz * dt; c.speed = vf;
    this.locate(c);
    const lim = cv.hw + 1.5;
    if (Math.abs(c.d) > lim) {
      const i = c.idx, s = Math.sign(c.d), ex = Math.abs(c.d) - lim;
      c.x -= cv.nx[i] * s * ex; c.z -= cv.nz[i] * s * ex;
      const vn = c.vx * cv.nx[i] + c.vz * cv.nz[i];
      if (vn * s > 0) {
        c.vx -= 1.25 * vn * cv.nx[i]; c.vz -= 1.25 * vn * cv.nz[i]; c.vx *= 0.96; c.vz *= 0.96;
        c.psi -= angDiff(c.psi, cv.psi[i]) * 0.12;
        if (Math.abs(vn) > 3 && c.hitCd <= 0) { c.hitCd = 0.25; this.events.push({ type: 'wall', car: c, power: Math.abs(vn) }); }
      }
      c.d = Math.sign(c.d) * lim;
    }
    c.hitCd -= dt;
  }
  update(dt, inp) {
    this.events.length = 0;
    const cars = this.cars, p = this.player;
    if (this.phase === 'countdown') {
      this.cd -= dt; const n = Math.ceil(this.cd);
      if (n < this.cdAnn && n >= 1) { this.cdAnn = n; this.events.push({ type: 'count', n }); }
      if (this.cd <= 0) { this.phase = 'racing'; this.time = 0; this.events.push({ type: 'go' }); }
      return;
    }
    if (this.phase === 'done') return;
    this.time += dt;
    for (const c of cars) {
      if (c.isPlayer && !this.auto && !c.finished) { c.steerIn = inp.steer; c.thr = inp.thr; c.brk = inp.brk; }
      else {
        const sv = c.skill; if (c.isPlayer) c.skill = c.finished ? 0.6 : 0.98; this.ai(c, dt); c.skill = sv;
      }
      this.step(c, dt);
      const sp = Math.hypot(c.vx, c.vz);
      c.stuck = sp < 2 && !c.isPlayer ? c.stuck + dt : 0;
      if (c.stuck > 2.5) this.reset(c);
      if (c.isPlayer) { const dot = c.vx * this.cv.tx[c.idx] + c.vz * this.cv.tz[c.idx]; c.wrong = sp > 6 && dot < -3; }
    }
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d < 3.4 && d > 1e-4) {
        const nx = dx / d, nz = dz / d, pen = (3.4 - d) / 2;
        a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
        const vr = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (vr < 0) {
          const jn = -(1.3) * vr / 2; a.vx -= jn * nx; a.vz -= jn * nz; b.vx += jn * nx; b.vz += jn * nz; a.vx *= 0.99; a.vz *= 0.99; b.vx *= 0.99; b.vz *= 0.99;
          if ((a.isPlayer || b.isPlayer) && -vr > 3 && p.hitCd <= 0) { p.hitCd = 0.3; this.events.push({ type: 'bump', car: p, power: -vr }); }
        }
      }
    }
    if (p.finished && !this.doneAt) this.doneAt = this.time + 2.5;
    if (this.doneAt && this.time >= this.doneAt) this.phase = 'done';
  }
  results() {
    const order = this.cars.slice().sort((a, b) => this.cmp(a, b));
    return order.map((c, i) => ({ pos: i + 1, name: c.name, isPlayer: !!c.isPlayer, finished: c.finished, time: c.finished ? c.finishT : null, best: c.best || null }));
  }
}
