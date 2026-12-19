import * as THREE from 'three';
import { makeCarMesh as makeBase, CAR_SPECS } from './carmodel.js';

const URLS = [
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/ferrari.glb',
  'https://threejs.org/examples/models/gltf/ferrari.glb',
];
const DRACO = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
const WN = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];
let tpl = null, pending = null;
const waiting = new Set();

function credit() {
  if (typeof document === 'undefined' || document.getElementById('glb-credit')) return;
  const d = document.createElement('div'); d.id = 'glb-credit';
  d.textContent = 'Car model: Ferrari 458 by vicent091036 (CC BY 4.0)';
  d.style.cssText = 'position:fixed;left:6px;bottom:3px;font:9px sans-serif;color:#fff;opacity:.45;pointer-events:none;z-index:5';
  document.body.appendChild(d);
}

function prep(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
  const s = 4.5 / (size.z || 4.5), dy = -box.min.y * s;
  const W = WN.map((n) => scene.getObjectByName(n));
  let flip = false, wp = null, R = 0.35;
  if (W.every(Boolean)) {
    const P = W.map((w) => w.getWorldPosition(new THREE.Vector3()));
    flip = P[0].z < P[2].z;
    wp = P.map((p, i) => [(flip ? -p.x : p.x) * s, (flip ? -p.z : p.z) * s, i < 2]);
    R = new THREE.Box3().setFromObject(W[0]).getSize(new THREE.Vector3()).y / 2 * s;
  }
  return { scene, s, dy, flip, wp, R };
}

function load() {
  if (pending) return pending;
  pending = (async () => {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
      const dr = new DRACOLoader(); dr.setDecoderPath(DRACO);
      const gl = new GLTFLoader(); gl.setDRACOLoader(dr);
      for (const u of URLS) {
        try { const g = await gl.loadAsync(u); return prep(g.scene); } catch (e) { console.warn('GLB load failed', u, e); }
      }
    } catch (e) { console.warn('GLB loader unavailable', e); }
    return null;
  })().then((t) => { tpl = t; if (t) { credit(); for (const f of waiting) f(); } waiting.clear(); return t; });
  return pending;
}

function inst(def) {
  const m = tpl.scene.clone(true), holder = new THREE.Group(); holder.add(m);
  m.scale.setScalar(tpl.s); if (tpl.flip) m.rotation.y = Math.PI; m.position.y = tpl.dy;
  const spec = CAR_SPECS[def.id] || CAR_SPECS.falcon, b = m.getObjectByName('body');
  if (b && b.isMesh) b.material = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(spec.base), metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const wheels = WN.map((n) => m.getObjectByName(n)).filter(Boolean);
  return { holder, wheels };
}

export function makeCarMesh(def, env, low, glb = true) {
  const base = makeBase(def, env, low);
  if (!glb) return base;
  const root = new THREE.Group(); root.add(base); root.userData = base.userData;
  const apply = () => {
    if (!tpl || root.userData.glb) return;
    const g = inst(def), bu = base.userData;
    root.remove(base); root.add(g.holder); root.add(bu.beams);
    root.userData = { glb: true, tail: { color: { setHex() {} } }, wheels: g.wheels, fronts: [], pivots: [0, 1, 2, 3].map(() => new THREE.Object3D()), body: g.holder, beams: bu.beams, R: tpl.wp ? tpl.R : bu.R, L: bu.L, W: bu.W, wp: tpl.wp || bu.wp };
  };
  if (tpl) apply(); else { waiting.add(apply); load(); }
  return root;
}
