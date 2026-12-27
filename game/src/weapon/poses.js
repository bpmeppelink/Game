import * as THREE from 'three';
import { hand } from './hands.js';
import { watchModel } from './watch.js';
import { worldMaterials } from './model.js';

// De drie grepen, vastgezet ten opzichte van het wapen (zie model.js voor de assen).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// F = richting van de vingers, P = kant waar de handpalm heen kijkt; from (hand) komt op to (wapen)
function frame(side, F, P, from, to) {
  const Y = V(...F).normalize().negate(), X = V(...P).multiplyScalar(-side); X.addScaledVector(Y, -X.dot(Y)).normalize();
  const m = new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y));
  return m.setPosition(V(...from).applyMatrix4(m).negate().add(V(...to)));
}
function make(M, side, m, sdf, p, extra) {
  // sdf rekent in wapenruimte; de vingers sluiten in de (ongespiegelde) ruimte van de hand
  const q = V(), g = hand(M, side, { ...p, sdf: sdf && ((v) => sdf(q.set(v.x * side, v.y, v.z).applyMatrix4(m))) }, extra);
  m.decompose(g.position, g.quaternion, g.scale);
  return g;
}
const boxy = (x, y, z, hx, hy, hz, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)) - r; };

const foreEnd = (p) => Math.min(boxy(p.x - 0.105, p.y + 0.0385, p.z, 0.103, 0.0265, 0.0236, 0.009), Math.hypot(p.y, p.z) - 0.0122);
const grip = (p) => { const x = p.x + 0.253, y = p.y + 0.135, c = Math.cos(0.3), s = Math.sin(0.3); return boxy(x * c - y * s, x * s + y * c, p.z, 0.031, 0.075, 0.0178, 0.012); };

// rechts: om de pistoolgreep, wijsvinger bij de trekker, duim over de greep heen
export function gripHand(M) {
  const a = -0.24, m = frame(1, [Math.cos(a), Math.sin(a), -0.12], [0.1, 0, -1], [0.0135, -0.012, 0.012], [-0.256, -0.1, 0.0185]);
  const all = (p) => Math.min(grip(p), boxy(p.x + 0.14, p.y + 0.0265, p.z, 0.135, 0.0415, 0.0205, 0.008));
  return make(M, 1, m, all, { curl: [[0.3, 0.4, 0.25], [1.1, 1.2, 0.6], [1.1, 1.2, 0.6], [1.1, 1.2, 0.6]], thumb: [-0.45, 0.1, 0.15, 0], spread: [-0.14, 0, 0, 0], fit: [0, 1, 1, 1, 1] });
}
// links: om het voorhout, duim langs de linkerkant naar voren, met het horloge
export function foreHand(M) {
  const m = frame(-1, [0.5, -0.2, 0.84], [0, 0.97, 0.26], [-0.0135, -0.022, 0.004], [0.1, -0.0655, -0.004]);
  return make(M, -1, m, foreEnd, { curl: [[0.7, 0.8, 0.4], [0.8, 0.9, 0.4], [0.8, 0.9, 0.4], [0.8, 0.9, 0.4]], thumb: [-0.1, 0, 0.1, 0] }, watchModel(M));
}
// links: patroon tussen duim en vingers, wijst naar voren
export function shellHand(M) {
  const m = frame(-1, [0.8, 0.3, 0.5], [0.25, 0.93, 0.1], [0.003, -0.066, -0.026], [0.02, 0, 0]);
  const g = make(M, -1, m, null, { curl: [[0.58, 0.9, 0.34], [0.74, 0.95, 0.4], [1.0, 1.05, 0.5], [1.2, 1.1, 0.6]], thumb: [0.56, -0.16, 0.32, -0.1] }, watchModel(M));
  g.updateMatrix(); g.position.add(V(0.018, 0, 0).sub(g.pinch.clone().applyMatrix4(g.matrix)));
  return g;
}

// Losse linkerarm, zonder wapen: hand van bovenaf om een ronde lat met straal r. De lat loopt langs x door het
// nulpunt van de groep, de vingers gaan er aan de kant van -z overheen, de duim blijft aan de kant van +z.
// .aim(plek van de elleboog in de wereld) richt de onderarm; roep dat aan nadat de groep op zijn plek hangt.
//   const arm = barArm(level.weapon.M, 0.022); camera.add(arm); arm.aim(elleboog)
export function barArm(M, r = 0.022) {
  const W = worldMaterials(M), m = frame(-1, [0.12, -0.12, -1], [0, -1, 0.1], [-0.0135, -0.03, 0.004], [0, r + 0.001, 0]);
  const g = make(W, -1, m, (p) => Math.hypot(p.y, p.z) - r, { curl: [[0.6, 0.9, 0.4], [0.6, 0.9, 0.4], [0.6, 0.9, 0.4], [0.6, 0.9, 0.4]], thumb: [0.25, 0.2, 0.3, 0.2] }, watchModel(W, -0.4));
  const o = new THREE.Group(); o.add(g); o.aim = g.aim; return o;
}
