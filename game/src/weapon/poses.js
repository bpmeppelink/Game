import * as THREE from 'three';
import { hand } from './hands.js';

// De drie grepen, vastgezet ten opzichte van het wapen (zie model.js voor de assen).
const place = (g, X, Y, Z, from, to) => {
  const m = new THREE.Matrix4().makeBasis(X.normalize(), Y.normalize(), Z.normalize());
  g.quaternion.setFromRotationMatrix(m);
  g.position.copy(new THREE.Vector3(...from).applyMatrix4(m).negate().add(new THREE.Vector3(...to)));
  return g;
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// rechts: om de pistoolgreep, wijsvinger bij de trekker
export function gripHand(M) {
  const g = hand(M, 1, { curl: [[0.35, 0.75, 0.35], [1.15, 1.25, 0.7], [1.2, 1.25, 0.7], [1.2, 1.2, 0.7]], thumb: [0.35, 0.35, 0.35], spread: [-0.12, 0, 0, 0] }, [0.12, 1, 0.35]);
  const a = -0.3, F = V(Math.cos(a), Math.sin(a), 0), X = V(0, 0, 1), Y = F.clone().negate();
  return place(g, X, Y, X.clone().cross(Y), [0.016, -0.012, 0.012], [-0.25, -0.115, 0.018]);
}
// links: onder het voorhout, duim links, vingers rechts omhoog
export function foreHand(M) {
  const g = hand(M, -1, { curl: [[0.75, 0.85, 0.45], [0.8, 0.9, 0.45], [0.85, 0.9, 0.5], [0.9, 0.9, 0.5]], thumb: [-0.25, -0.1, 0.1] }, [0.55, 1, 0.1]);
  const F = V(0.42, 0.05, 0.9).normalize(), X = V(0, 1, 0), Y = F.clone().negate();
  X.addScaledVector(Y, -X.dot(Y)).normalize();
  return place(g, X, Y, X.clone().cross(Y), [-0.017, -0.022, 0.006], [0.105, -0.066, 0]);
}
// links: patroon tussen duim en vingers, wijst naar voren
export function shellHand(M) {
  const g = hand(M, -1, { curl: [[0.75, 0.75, 0.4], [0.85, 0.8, 0.4], [1.15, 1.1, 0.6], [1.3, 1.2, 0.7]], thumb: [0.45, 0.55, 0.4] }, [0.3, 1, 0.15]);
  const F = V(0.8, 0.35, 0.48).normalize(), X = V(-0.25, 0.95, 0), Y = F.clone().negate();
  X.addScaledVector(Y, -X.dot(Y)).normalize();
  return place(g, X, Y, X.clone().cross(Y), [0.022, -0.06, -0.036], [0.016, -0.002, 0]);
}
