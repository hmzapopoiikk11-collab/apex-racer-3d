import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TRACKS } from './data.js';
import { buildCurve, Race, clamp, angDiff } from './sim.js';
import { buildTrack, buildSky, disposeGroup } from './tracks.js';
import { makeCarMesh } from './carwrap.js';

export class Game {
  constructor(canvas, quality) {
    this.canvas = canvas; this.q = this.qual(quality);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa, powerPreference: 'high-performance' });
    r.setPixelRatio(this.q.pr); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this.q.shadow; r.shadowMap.type = THREE.PCFShadowMap;
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.5, 3500);
    this.scene = new THREE.Scene(); this.menuScene = this.buildMenuScene();
    this.mode = 'menu'; this.camView = 0; this.camPsi = 0; this.clock = new THREE.Clock(); this.fpsT = 0; this.fpsN = 0; this.meshes = new Map();
    this.sparks = this.makeParticles(160, 0xffc040, 0.9); this.smoke = this.makeParticles(120, 0xdddddd, 3.2, 0.5);
    this.resize(); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    this.input = { steer: 0, thr: 0, brk: 0 }; this.preview = null; this.previewId = null;
    this.loop = this.loop.bind(this); r.setAnimationLoop(this.loop);
  }
  qual(mode) {
    const touch = matchMedia('(pointer:coarse)').matches, weak = touch || (navigator.hardwareConcurrency || 4) <= 4;
    if (mode === 'auto') mode = weak ? 'low' : 'high';
    return mode === 'low' ? { name: 'low', aa: false, shadow: false, pr: Math.min(devicePixelRatio || 1, 1.25), scenery: 0.45, map: 1024 }
      : { name: 'high', aa: true, shadow: true, pr: Math.min(devicePixelRatio || 1, 2), scenery: 1, map: 2048 };
  }
  setQuality(mode) {
    this.q = this.qual(mode); this.renderer.setPixelRatio(this.q.pr); this.renderer.shadowMap.enabled = this.q.shadow; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  makeParticles(n, color, size, op = 1) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    p.frustumCulled = false; return { pts: p, n, i: 0, vel: new Float32Array(n * 3), life: new Float32Array(n) };
  }
  emit(ps, x, y, z, vx, vy, vz, life) {
    const i = ps.i = (ps.i + 1) % ps.n, a = ps.pts.geometry.attributes.position.array;
    a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; ps.vel[i * 3] = vx; ps.vel[i * 3 + 1] = vy; ps.vel[i * 3 + 2] = vz; ps.life[i] = life;
  }
  tickParticles(ps, dt, grav) {
    const a = ps.pts.geometry.attributes.position.array;
    for (let i = 0; i < ps.n; i++) if (ps.life[i] > 0) {
      ps.life[i] -= dt; if (ps.life[i] <= 0) { a[i * 3 + 1] = -9999; continue; }
      ps.vel[i * 3 + 1] -= grav * dt; a[i * 3] += ps.vel[i * 3] * dt; a[i * 3 + 1] += ps.vel[i * 3 + 1] * dt; a[i * 3 + 2] += ps.vel[i * 3 + 2] * dt;
    }
    ps.pts.geometry.attributes.position.needsUpdate = true;
  }
  buildMenuScene() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0d18); s.fog = new THREE.Fog(0x0a0d18, 12, 40); s.environment = this.env;
    const f = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x151a2b, metalness: 0.6, roughness: 0.35, envMap: this.env })); f.rotation.x = -Math.PI / 2; s.add(f);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.55, 64), new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; s.add(ring);
    const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(5, 8, 6); s.add(l); s.add(new THREE.HemisphereLight(0x88aaff, 0x221133, 0.8));
    const pl = new THREE.PointLight(0xff2bd6, 40, 20); pl.position.set(-5, 2, -4); s.add(pl); return s;
  }
  setPreview(def) {
    if (this.preview) this.menuScene.remove(this.preview);
    this.preview = makeCarMesh(def, this.env, this.q.name === 'low', true); this.menuScene.add(this.preview); this.previewId = def.id;
  }
  showMenu() { this.mode = 'menu'; if (this.race) this.unload(); }
  unload() {
    if (this.trackGroup) { this.scene.remove(this.trackGroup); disposeGroup(this.trackGroup); this.trackGroup = null; }
    if (this.skyGroup) { this.scene.remove(this.skyGroup); disposeGroup(this.skyGroup); this.skyGroup = null; }
    for (const m of this.meshes.values()) this.scene.remove(m); this.meshes.clear(); this.race = null;
  }
  startRace(o) {
    this.unload(); const def = TRACKS.find((t) => t.id === o.trackId); this.trackDef = def; const cv = this.cv = buildCurve(def);
    this.race = new Race({ track: def, curve: cv, mode: o.mode, difficulty: o.difficulty, laps: o.laps || 3, playerCar: o.car, playerName: o.name });
    const s = this.scene; s.environment = this.env; s.fog = new THREE.Fog(def.fog, 120, def.night ? 650 : 1100); s.background = new THREE.Color(def.fog);
    this.skyGroup = buildSky(def); s.add(this.skyGroup); this.trackGroup = buildTrack(def, cv, this.q); s.add(this.trackGroup);
    this.hemi && s.remove(this.hemi); this.hemi = new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]); s.add(this.hemi);
    if (this.sun) { s.remove(this.sun); s.remove(this.sun.target); }
    const sun = this.sun = new THREE.DirectionalLight(def.sun, def.sunI); sun.castShadow = this.q.shadow; sun.shadow.mapSize.set(this.q.map, this.q.map);
    const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 200; sun.shadow.bias = -0.0005; s.add(sun, sun.target);
    s.add(this.sparks.pts, this.smoke.pts);
    for (const c of this.race.cars) { const m = makeCarMesh(c.def, this.env, this.q.name === 'low' || !c.isPlayer, !!c.isPlayer); m.userData.beams.visible = !!def.night; m.traverse((o) => { if (o.isMesh) o.castShadow = this.q.shadow && o.castShadow; }); this.meshes.set(c, m); s.add(m); }
    if (this.head) { s.remove(this.head); s.remove(this.head.target); this.head = null; }
    if (def.night) { this.head = new THREE.SpotLight(0xfff0d0, 260, 90, 0.5, 0.55, 1.2); s.add(this.head, this.head.target); }
    if (def.env === 'snow') this.makeSnow(); else if (this.snow) { this.scene.remove(this.snow); this.snow = null; }
    this.camPsi = this.race.player.psi; this.mode = 'race'; this.paused = false; this.fpsAdapt = 0; this.fpsT = 0; this.fpsN = 0; this.snapCamera();
    this.mini = this.makeMini();
  }
  makeSnow() {
    if (this.snow) this.scene.remove(this.snow); const n = this.q.name === 'low' ? 300 : 700, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 120; p[i * 3 + 1] = Math.random() * 40; p[i * 3 + 2] = (Math.random() - 0.5) * 120; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, transparent: true, opacity: 0.85 })); this.snow.frustumCulled = false; this.scene.add(this.snow);
  }
  makeMini() {
    const cv = this.cv, S = 130, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (let i = 0; i < cv.N; i++) { minx = Math.min(minx, cv.px[i]); maxx = Math.max(maxx, cv.px[i]); minz = Math.min(minz, cv.pz[i]); maxz = Math.max(maxz, cv.pz[i]); }
    const sc = (S - 16) / Math.max(maxx - minx, maxz - minz), ox = (S - (maxx - minx) * sc) / 2 - minx * sc, oz = (S - (maxz - minz) * sc) / 2 - minz * sc;
    const map = (px, pz) => [px * sc + ox, S - (pz * sc + oz)];
    x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineJoin = 'round'; x.beginPath();
    for (let i = 0; i <= cv.N; i++) { const [a, b] = map(cv.px[i % cv.N], cv.pz[i % cv.N]); i ? x.lineTo(a, b) : x.moveTo(a, b); } x.stroke();
    return { base: c, map, S, ctx: null };
  }
  drawMini(canvas) {
    if (!this.mini) return; const x = canvas.getContext('2d'); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(this.mini.base, 0, 0, canvas.width, canvas.height);
    const k = canvas.width / this.mini.S;
    for (const c of this.race.cars) { const [a, b] = this.mini.map(c.x, c.z); x.fillStyle = c.isPlayer ? '#00e5ff' : '#ff4d6d'; x.beginPath(); x.arc(a * k, b * k, c.isPlayer ? 5 : 3.5, 0, 7); x.fill(); }
  }
  snapCamera() {
    const p = this.race.player; this.camPsi = p.psi; this.camera.position.set(p.x - Math.sin(p.psi) * 9, 4, p.z - Math.cos(p.psi) * 9); this.camera.lookAt(p.x, 1, p.z);
  }
  cycleCam() { this.camView = (this.camView + 1) % 3; }
  updateVisuals(dt) {
    const r = this.race, hwid = r.cv.hw;
    for (const [c, m] of this.meshes) {
      const u = m.userData, st = c.vis || (c.vis = { y: 0, vy: 0, p: 0, pv: 0, ro: 0, rv: 0, acc: 0, ps: c.speed || 0 }), sp = c.speed || 0, yr = c.yawRate || 0;
      m.position.set(c.x, 0, c.z); m.rotation.y = c.psi; if (dt <= 0) continue;
      st.acc += (((sp - st.ps) / dt) - st.acc) * Math.min(1, dt * 5); st.ps = sp;
      const cs = Math.cos(c.psi), sn = Math.sin(c.psi), off = Math.abs(c.d) > hwid, amp = (0.022 + (off ? 0.07 : 0)) * Math.min(1, Math.abs(sp) / 25), hs = [];
      for (let i = 0; i < 4; i++) { const w = u.wp[i], wx = c.x + cs * w[0] + sn * w[1], wz = c.z - sn * w[0] + cs * w[1]; hs.push((Math.sin(wx * 0.9 + wz * 0.35) * Math.sin(wz * 1.7 - wx * 0.4) * 0.5 + 0.25) * amp); u.pivots[i].position.y = u.R + hs[i]; }
      const hf = (hs[0] + hs[1]) / 2, hr = (hs[2] + hs[3]) / 2, hl = (hs[0] + hs[2]) / 2, hrr = (hs[1] + hs[3]) / 2;
      const tp = clamp(-st.acc * 0.0032, -0.06, 0.07) + Math.atan((hr - hf) / 2.7) * 0.7, tr = clamp(-yr * sp * 0.0032, -0.1, 0.1) + Math.atan((hrr - hl) / 1.6) * 0.7, ty = (hf + hr) * 0.4;
      st.vy += ((ty - st.y) * 160 - st.vy * 13) * dt; st.y += st.vy * dt; st.pv += ((tp - st.p) * 90 - st.pv * 11) * dt; st.p += st.pv * dt; st.rv += ((tr - st.ro) * 90 - st.rv * 11) * dt; st.ro += st.rv * dt;
      if (!(Number.isFinite(st.y) && Number.isFinite(st.p) && Number.isFinite(st.ro) && Number.isFinite(st.acc))) { st.y = st.vy = st.p = st.pv = st.ro = st.rv = st.acc = 0; st.ps = sp; }
      u.body.position.y = st.y; u.body.rotation.x = st.p; u.body.rotation.z = st.ro;
      for (const w of u.wheels) w.rotation.x += sp * dt / u.R;
      for (const f of u.fronts) f.rotation.y = -c.steer * 0.45;
      u.tail.color.setHex(c.brk > 0.1 ? 0xff2412 : 0x5a0000);
      if ((c.slip > 5 && Math.abs(sp) > 18) || (off && sp > 10)) { const fx = Math.sin(c.psi), fz = Math.cos(c.psi); this.emit(this.smoke, c.x - fx * 1.6, 0.3, c.z - fz * 1.6, (Math.random() - 0.5) * 2, 0.8, (Math.random() - 0.5) * 2, 0.7); }
    }
    const p = r.player;
    if (this.head) { const fx = Math.sin(p.psi), fz = Math.cos(p.psi); this.head.position.set(p.x + fx * 2, 1.1, p.z + fz * 2); this.head.target.position.set(p.x + fx * 30, 0, p.z + fz * 30); this.head.target.updateMatrixWorld(); }
  }
  handleEvents(cb) {
    for (const e of this.race.events) {
      if ((e.type === 'wall' || e.type === 'bump') && e.car.isPlayer) {
        const c = e.car; for (let i = 0; i < 14; i++) this.emit(this.sparks, c.x, 0.6, c.z, (Math.random() - 0.5) * 14, Math.random() * 6, (Math.random() - 0.5) * 14, 0.45);
      }
      cb && cb(e);
    }
  }
  updateCamera(dt) {
    const p = this.race.player, sp = Math.hypot(p.vx, p.vz), k = 1 - Math.exp(-dt * 5);
    this.camPsi += angDiff(p.psi, this.camPsi) * k;
    const fx = Math.sin(this.camPsi), fz = Math.cos(this.camPsi), v = this.camView;
    const back = v === 0 ? 8.5 + sp * 0.025 : v === 1 ? 15 + sp * 0.05 : -0.4, up = v === 0 ? 3.5 : v === 1 ? 6.5 : 1.15;
    const tx = p.x - fx * back, ty = up, tz = p.z - fz * back, c = this.camera;
    if (v === 2) c.position.set(tx, ty, tz); else c.position.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-dt * 9));
    c.lookAt(p.x + fx * (v === 2 ? 20 : 9), v === 2 ? 1.1 : 1.3, p.z + fz * (v === 2 ? 20 : 9));
    const shake = clamp((sp - 40) / 40, 0, 1) * 0.035; if (shake) { c.position.x += (Math.random() - 0.5) * shake; c.position.y += (Math.random() - 0.5) * shake; } c.rotateZ(clamp(-p.steer * sp * 0.00035, -0.035, 0.035));
    const fov = 62 + clamp(sp / 80, 0, 1) * 20; if (Math.abs(c.fov - fov) > 0.1) { c.fov += (fov - c.fov) * 0.1; c.updateProjectionMatrix(); }
    this.sun.position.set(p.x + 40, 70, p.z + 30); this.sun.target.position.set(p.x, 0, p.z); this.sun.target.updateMatrixWorld();
    this.skyGroup.position.set(c.position.x, 0, c.position.z);
    if (this.snow) { const a = this.snow.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * 6; if (a[i + 1] < 0) { a[i + 1] = 40; a[i] = c.position.x + (Math.random() - 0.5) * 120; a[i + 2] = c.position.z + (Math.random() - 0.5) * 120; } } this.snow.geometry.attributes.position.needsUpdate = true; }
  }
  loop() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    if (this.mode === 'race' && this.race) {
      if (!this.paused) {
        const steps = Math.ceil(dt / (1 / 60)), h = dt / steps;
        for (let i = 0; i < steps; i++) { this.race.update(h, this.input); if (this.race.events.length) this.handleEvents(this.onEvent); }
        this.tickParticles(this.sparks, dt, 18); this.tickParticles(this.smoke, dt, -1);
      }
      this.updateVisuals(this.paused ? 0 : dt); this.updateCamera(dt); this.onFrame && this.onFrame(dt);
      this.fpsT += dt; this.fpsN++;
      if (this.fpsT > 3) { const fps = this.fpsN / this.fpsT; if (fps < 38 && this.renderer.getPixelRatio() > 0.75) { this.renderer.setPixelRatio(Math.max(0.75, this.renderer.getPixelRatio() - 0.25)); this.resize(); this.renderer.shadowMap.enabled = this.renderer.shadowMap.enabled && fps > 28; } this.fpsT = 0; this.fpsN = 0; this.fps = fps; }
      this.renderer.render(this.scene, this.camera);
    } else {
      if (this.preview) this.preview.rotation.y += dt * 0.5;
      this.camera.position.set(Math.sin(performance.now() / 6000) * 2 + 0, 2.2, 8.2); this.camera.lookAt(0, 0.8, 0); this.camera.fov = 45; this.camera.updateProjectionMatrix();
      this.renderer.render(this.menuScene, this.camera);
    }
  }
}
