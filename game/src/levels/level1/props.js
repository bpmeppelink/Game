import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Simpele, procedureel gebouwde objecten. Lage polycount, samengevoegd per materiaal.

function tube(a, b, r, seg = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g.toNonIndexed();
}

function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

// Hollandse fiets (oma-fiets), langs de x-as. Geeft { frame, tires } geometrieën terug.
export function bikeGeometry(variant = 0) {
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const R = 0.34;
  const rear = V(-0.55, R), front = V(0.55, R);
  const bb = V(-0.08, 0.3); // trapas
  const seatTop = V(-0.22, 0.85);
  const headTop = V(0.42, 0.95), headBot = V(0.47, 0.72);
  const frame = [];
  const r = 0.018;
  frame.push(tube(bb, seatTop, r));
  frame.push(tube(bb, headBot, r));
  if (variant === 0) frame.push(tube(seatTop.clone().add(V(0.02, -0.08)), headTop.clone().add(V(0, -0.12)), r)); // herenfiets
  else frame.push(tube(bb.clone().add(V(0.05, 0.08)), headBot.clone().add(V(-0.02, 0.12)), r)); // damesfiets: lage buis
  frame.push(tube(headBot, headTop, r * 1.2));
  // vork
  frame.push(tube(headBot, front.clone().add(V(0, 0, 0.04)), r * 0.8));
  frame.push(tube(headBot, front.clone().add(V(0, 0, -0.04)), r * 0.8));
  // achtervork
  for (const z of [0.05, -0.05]) {
    frame.push(tube(bb.clone().setZ(z), rear.clone().setZ(z), r * 0.7));
    frame.push(tube(seatTop.clone().add(V(0.02, -0.08)).setZ(z), rear.clone().setZ(z), r * 0.7));
  }
  // stuur
  const bar = V(0.36, 1.05);
  frame.push(tube(headTop, bar, r));
  frame.push(tube(bar.clone().setZ(-0.28), bar.clone().setZ(0.28), r));
  // zadel
  const seat = new THREE.BoxGeometry(0.24, 0.06, 0.15);
  seat.translate(seatTop.x - 0.02, seatTop.y + 0.08, 0);
  frame.push(seat.toNonIndexed());
  frame.push(tube(seatTop, seatTop.clone().add(V(-0.01, 0.06)), r));
  // bagagedrager
  const rack = new THREE.BoxGeometry(0.42, 0.015, 0.14);
  rack.translate(rear.x + 0.02, 0.8, 0);
  frame.push(rack.toNonIndexed());
  frame.push(tube(V(rear.x, R, 0.06), V(rear.x - 0.1, 0.8, 0.06), 0.008));
  frame.push(tube(V(rear.x, R, -0.06), V(rear.x - 0.1, 0.8, -0.06), 0.008));
  // spatborden (stukje torus)
  for (const c of [rear, front]) {
    const f = new THREE.TorusGeometry(R + 0.03, 0.025, 3, 14, Math.PI * 0.9);
    f.rotateZ(Math.PI * 0.05);
    f.translate(c.x, c.y, 0);
    frame.push(f.toNonIndexed());
  }
  // kettingkast
  const cc = new THREE.BoxGeometry(0.5, 0.12, 0.02);
  cc.translate((bb.x + rear.x) / 2, 0.32, 0.07);
  frame.push(cc.toNonIndexed());

  const tires = [];
  for (const c of [rear, front]) {
    const t = new THREE.TorusGeometry(R, 0.022, 5, 24);
    t.translate(c.x, c.y, 0);
    tires.push(t.toNonIndexed());
    // spaken als dunne ring + naaf (goedkoop)
    const hub = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6);
    hub.rotateX(Math.PI / 2);
    hub.translate(c.x, c.y, 0);
    tires.push(hub.toNonIndexed());
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      tires.push(tube(c, V(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R), 0.003, 3));
    }
  }
  return { frame: mergeGeometries(frame.map(clean)), tires: mergeGeometries(tires.map(clean)) };
}

// Kale boom: recursieve takken.
export function treeGeometry(seed = 1) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const parts = [];
  function branch(start, dir, len, rad, depth) {
    const end = start.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(rad * 0.7, rad, len, Math.max(3, 6 - (4 - depth)), 1, true);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(start.x, start.y, start.z);
    parts.push(clean(g));
    if (depth <= 0) return;
    const n = depth > 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const nd = dir.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.4, rnd() * 0.5, (rnd() - 0.5) * 1.4)).normalize();
      branch(end, nd, len * (0.62 + rnd() * 0.15), rad * 0.6, depth - 1);
    }
  }
  branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 3.2, 0.18, 5);
  return mergeGeometries(parts);
}

// Moderne lantaarnpaal (zoals op de foto): taps toelopende mast met kap bovenin.
export function lanternGeometry() {
  const pole = new THREE.CylinderGeometry(0.05, 0.08, 6, 8);
  pole.translate(0, 3, 0);
  const head = new THREE.BoxGeometry(0.5, 0.1, 0.22);
  head.translate(0.18, 6.0, 0);
  const arm = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6);
  arm.rotateZ(Math.PI / 2);
  arm.translate(0.05, 5.95, 0);
  const lamp = new THREE.PlaneGeometry(0.4, 0.16);
  lamp.rotateX(Math.PI / 2);
  lamp.translate(0.2, 5.945, 0);
  return { pole: mergeGeometries([pole, head, arm].map(clean)), lamp: clean(lamp) };
}
