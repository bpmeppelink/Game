import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hold } from './model.js';

// Gehandschoende handen. Het model (generic-hand uit WebXR Input Profiles, MIT) heeft losse botjes; die worden
// hier één keer in een greep gezet en vastgelegd, zodat het spelen niets extra's kost.
// Ruststand rechterhand: vingers naar -y, handpalm naar -x, duim naar -z.

let src = null;
export async function loadHand() {
  const g = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'weapon/hand.glb');
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (o.isSkinnedMesh) src = o; });
}

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];

// curl: per vinger [knokkel, midden, top] in radialen; thumb: [zijwaarts, buigen, top]; spread per vinger
function pose({ curl, thumb, spread = [0, 0, 0, 0] }) {
  const bones = src.skeleton.bones, at = (n) => new THREE.Vector3().setFromMatrixPosition(bones.find((b) => b.name.replace(/[^a-z]/g, '') === n.replace(/[^a-z]/g, '')).matrixWorld);
  const delta = new Map(), key = (n) => n.replace(/[^a-z]/g, '');
  const turn = (p, axis, a) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(axis, a)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  FINGERS.forEach((f, i) => {
    let m = new THREE.Matrix4();
    ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'].forEach((j, k) => {
      const p = at(`${f}-${j}`);
      if (!k) m = m.multiply(turn(p, new THREE.Vector3(1, 0, 0), spread[i]));
      m = m.clone().multiply(turn(p, new THREE.Vector3(0, 0, 1), -curl[i][k]));
      delta.set(key(`${f}-${j}`), m);
    });
    delta.set(key(`${f}-tip`), m);
  });
  let m = turn(at('thumb-metacarpal'), new THREE.Vector3(0, 1, 0), thumb[0]);
  delta.set(key('thumb-metacarpal'), m);
  const bend = new THREE.Vector3(0.86, -0.48, 0).normalize();
  m = m.clone().multiply(turn(at('thumb-phalanx-proximal'), bend, thumb[1])); delta.set(key('thumb-phalanx-proximal'), m);
  m = m.clone().multiply(turn(at('thumb-phalanx-distal'), bend, thumb[2])); delta.set(key('thumb-phalanx-distal'), m); delta.set(key('thumb-tip'), m);

  const g = src.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = new THREE.Matrix4();
  const D = bones.map((b) => delta.get(key(b.name)) || I), out = new Float32Array(P.count * 3), v = new THREE.Vector3(), a = new THREE.Vector3(), nor = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    a.set(0, 0, 0); let sum = 0;
    for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; sum += w; a.addScaledVector(v.fromBufferAttribute(P, i).addScaledVector(new THREE.Vector3().fromBufferAttribute(nor, i), 0.0012).applyMatrix4(D[J.getComponent(i, k)]), w); }
    a.divideScalar(sum || 1); out.set([a.x, a.y, a.z], i * 3);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(out, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(g.attributes.uv.array, (q) => q * 1.6), 2));
  r.setIndex(g.index.clone());
  r.computeVertexNormals();
  // naden van de textuur: normalen op dezelfde plek gelijk maken
  const seen = new Map(), N = r.attributes.normal;
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; if (!seen.has(k)) seen.set(k, []); seen.get(k).push(i); }
  for (const l of seen.values()) if (l.length > 1) { a.set(0, 0, 0); for (const i of l) a.add(v.fromBufferAttribute(N, i)); a.normalize(); for (const i of l) N.setXYZ(i, a.x, a.y, a.z); }
  return r;
}

// Mouw: van de pols schuin weg, met plooien en een omgeslagen boord
function sleeve(dir) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 26, 36, true), p = g.attributes.position, d = new THREE.Vector3(...dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), v = new THREE.Vector3(), uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i));
    let r = 0.036 + t * 0.024 + 0.0022 * Math.sin(t * 40 + Math.sin(a * 2) * 2.2) * Math.min(1, t * 5) + 0.0016 * Math.sin(a * 3 + t * 19);
    if (t < 0.075) r += 0.0035; if (t < 0.001) r -= 0.006;
    v.set(Math.cos(a) * r, t * 0.42, Math.sin(a) * r * 0.86).applyQuaternion(q);
    p.setXYZ(i, v.x + 0.026, v.y + 0.05, v.z + 0.006); uv.setXY(i, uv.getX(i) * 1.2, t * 2);
  }
  g.computeVertexNormals();
  return g;
}

function mirrored(g) {
  g = g.clone(); g.scale(-1, 1, 1);
  const i = g.index; for (let k = 0; k < i.count; k += 3) { const b = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, b); }
  return g;
}

export function hand(M, side, p, arm) {
  const g = new THREE.Group(); let h = pose(p), s = sleeve(arm);
  if (side < 0) { h = mirrored(h); s = mirrored(s); }
  M.glove.side = M.cloth.side = THREE.DoubleSide;
  g.add(hold(new THREE.Mesh(h, M.glove)), hold(new THREE.Mesh(s, M.cloth)));
  return g;
}
