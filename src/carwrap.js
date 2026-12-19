import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { makeCarMesh as makeProc, CAR_SPECS } from './carmodel.js';

const URLS = [
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/ferrari.glb',
  'https://threejs.org/examples/models/gltf/ferrari.glb',
];
let pending = null, tpl = null, credited = false;

function load() {
  if (pending) return pending;
  const draco = new DRACOLoader(); draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
  pending = (async () => {
    for (const u of URLS) { try { const g = await loader.loadAsync(u); return g.scene; } catch (e) { /* try next */ } }
    return null;
  })();
  return pending;
}

function prepare(scene) {
  const root = new THREE.Group(); root.add(scene);
  const box = () => new THREE.Box3().setFromObject(root), v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  let b = box(), s = b.getSize(v.clone());
  if (s.x > s.z) { scene.rotation.y = Math.PI / 2; root.updateMatrixWorld(true); b = box(); s = b.getSize(v.clone()); }
  let c = b.getCenter(v.clone());
  const tb = new THREE.Box3(); let found = false;
  scene.traverse((o) => { if (o.isMesh && o.material && /tail/i.test(o.material.name || '')) { tb.expandByObject(o); found = true; } });
  if (found && tb.getCenter(v.clone()).z > c.z) { scene.rotation.y += Math.PI; root.updateMatrixWorld(true); b = box(); s = b.getSize(v.clone()); c = b.getCenter(v.clone()); }
  scene.position.x -= c.x; scene.position.z -= c.z; scene.position.y -= b.min.y;
  root.userData.len = s.z;
  return root;
}

function credit() {
  if (credited || typeof document === 'undefined') return; credited = true;
  const d = document.createElement('div');
  d.textContent = 'Ferrari 458 model: vicent091036 (CC BY 4.0)';
  d.style.cssText = 'position:fixed;left:6px;bottom:4px;font:10px sans-serif;color:#fff;opacity:.45;pointer-events:none;z-index:1;';
  document.body.appendChild(d);
}

function apply(g, S, env, low) {
  const m = tpl.clone(true), k = S.L / tpl.userData.len; m.scale.setScalar(k);
  const body = m.getObjectByName('body');
  const P = low ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
  if (body && body.isMesh) body.material = new P({ color: new THREE.Color(S.base), metalness: 0.85, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.2 });
  m.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = !low; o.frustumCulled = false;
    if (o !== body && o.material && o.material.isMeshStandardMaterial && env) { o.material.envMap = env; o.material.needsUpdate = true; }
  });
  const wn = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => m.getObjectByName(n)).filter(Boolean);
  const u = g.userData;
  u.body.children.forEach((c) => { c.visible = false; });
  u.body.add(m);
  if (wn.length === 4) { for (const p of u.pivots) p.visible = false; u.wheels = wn; u.fronts = []; }
}

export function makeCarMesh(def, env, low, useGLB) {
  const g = makeProc(def, env, low), S = CAR_SPECS[def.id] || CAR_SPECS.falcon;
  if (useGLB) load().then((sc) => {
    if (!sc) return;
    try { if (!tpl) tpl = prepare(sc); apply(g, S, env, low); credit(); } catch (e) { /* keep procedural car */ }
  });
  return g;
}
