import * as THREE from 'three';

export function makeCarMesh(def, envMap, low) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const L = def.len, W = def.wid, low_ = def.low;
  const paint = new THREE.MeshPhysicalMaterial({ color: def.color, metalness: 0.55, roughness: 0.28, clearcoat: low ? 0 : 1, clearcoatRoughness: 0.08, envMap, envMapIntensity: 1.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.4, roughness: 0.5, envMap });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1018, metalness: 0.9, roughness: 0.05, envMap, envMapIntensity: 1.4 });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, L), paint); lower.position.y = 0.55 + low_ * 0.1; lower.castShadow = true; body.add(lower);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.28, L * 0.3), paint); nose.position.set(0, 0.5 + low_ * 0.1, L * 0.36); nose.rotation.x = 0.12; body.add(nose);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.3, W * 0.46, 0.5, 4, 1).rotateY(Math.PI / 4), glass); cab.scale.set(1, 1, L * 0.2); cab.position.set(0, 1.02 + low_ * 0.1, -L * 0.05); cab.castShadow = true; body.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5, 0.06, L * 0.2), paint); roof.position.set(0, 1.3 + low_ * 0.1, -L * 0.05); body.add(roof);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.07, 0.5), dark); splitter.position.set(0, 0.3, L * 0.5); body.add(splitter);
  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, L * 0.6), dark); skirtL.position.set(W / 2, 0.3, 0); const skirtR = skirtL.clone(); skirtR.position.x = -W / 2; body.add(skirtL, skirtR);
  if (def.wing > 0) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.07, 0.6), def.wing > 1 ? paint : dark); wing.position.set(0, 1.35 + def.wing * 0.1, -L * 0.47); body.add(wing);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.35), dark); p.position.set(s * W * 0.32, 1.1, -L * 0.46); body.add(p); }
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, L * 0.98), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0.4 })); stripe.position.set(0, 0.805 + low_ * 0.1, 0); body.add(stripe);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const tail = new THREE.MeshBasicMaterial({ color: 0x5a0000 }); g.userData.tail = tail;
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.08), lightMat); h.position.set(s * W * 0.32, 0.6 + low_ * 0.1, L * 0.5 + 0.02); body.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.08), tail); t.position.set(s * W * 0.32, 0.72 + low_ * 0.1, -L * 0.5 - 0.02); body.add(t);
  }
  const wheels = [], fronts = [];
  const wg = new THREE.CylinderGeometry(0.4, 0.4, 0.34, low ? 10 : 18).rotateZ(Math.PI / 2), rg = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 8).rotateZ(Math.PI / 2);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), rim = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 0.9, roughness: 0.25, envMap });
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * (W / 2 - 0.1), 0.4, sz * L * 0.32);
    const w = new THREE.Group(); const t = new THREE.Mesh(wg, tyre), r = new THREE.Mesh(rg, rim); t.castShadow = !low; w.add(t, r); piv.add(w); g.add(piv);
    wheels.push(w); if (sz > 0) fronts.push(piv);
  }
  g.userData.wheels = wheels; g.userData.fronts = fronts; g.userData.body = body;
  return g;
}
