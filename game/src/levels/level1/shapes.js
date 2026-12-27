import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Vormen voor in huis: kussens, gordijnen, kleden, klimop, gitaren. Alles rond en een beetje onregelmatig.

export function rng(seed) {
  let s = (seed * 9301 + 49297) % 2147483647;
  if (s <= 0) s += 2147483646; // ook met een negatief getal (plekken links van de flat) moet er 0..1 uitkomen
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const smooth = (g) => {
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals();
  return m;
};

// Zacht blok met ronde randen dat naar het midden toe bol staat. Onderkant staat op y = 0.
export function cushion(w, h, d, { r = 0.05, puff = 0.03, seed = 1, wrinkle = 0.004, seg = 9 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d, seg, Math.max(3, Math.round(seg / 2)), seg);
  const p = g.attributes.position, H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95);
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -H[0] + r, H[0] - r), THREE.MathUtils.clamp(v.y, -H[1] + r, H[1] - r), THREE.MathUtils.clamp(v.z, -H[2] + r, H[2] - r));
    const n = v.clone().sub(c).normalize();
    const u = v.x / H[0], q = v.z / H[2], t = v.y / H[1];
    v.copy(c).addScaledVector(n, r);
    v.y += Math.sign(t) * Math.min(1, Math.abs(t) * 1.2) * puff * (1 - u * u) * (1 - q * q);
    v.z += Math.sign(q) * (Math.abs(q) > 0.99 ? 1 : 0) * puff * 0.5 * (1 - u * u) * (1 - t * t);
    const wv = Math.sin(v.x * 31 + seed * 2.1 + Math.sin(v.z * 17) * 1.6) * Math.sin(v.z * 27 + seed + v.y * 19);
    v.addScaledVector(n, wv * wrinkle * 2);
    p.setXYZ(i, v.x, v.y + H[1], v.z);
  }
  return smooth(g);
}

// Doek of laken over iets heen, met hangende geplooide randen. Onderkant op y = 0.
export function sheeted(w, h, d, seed = 1, seg = 18) {
  const g = new THREE.BoxGeometry(w, h, d, seg, 6, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + h / 2) / h, edgeX = Math.abs(x) > w / 2 - 1e-4, edgeZ = Math.abs(z) > d / 2 - 1e-4;
    const fold = Math.sin((edgeX ? z : x) * 21 + seed * 3 + Math.sin((edgeX ? z : x) * 7 + seed) * 1.7);
    if (edgeX) x += Math.sign(x) * ((1 - t) * 0.05 + fold * 0.018 * (1 - t));
    if (edgeZ) z += Math.sign(z) * ((1 - t) * 0.05 + fold * 0.018 * (1 - t));
    if (t > 0.99) { const e = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)); y += Math.sin(x * 9 + seed) * Math.sin(z * 8 + seed * 2) * 0.012 + Math.sin(x * 23 + z * 19 + seed) * 0.004 - Math.max(0, 0.05 - e) * 0.5; }
    if (t < 0.01) y += fold * 0.012;
    p.setXYZ(i, x, y + h / 2, z);
  }
  return smooth(g);
}

// Hangend gordijn: breedte langs x, bovenkant op y = 0, plooien in z
export function curtain(w, h, { folds = 8, amp = 0.035, seed = 1, gather = 0 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, folds * 7, 10);
  const p = g.attributes.position, R = rng(seed), ph = Array.from({ length: folds + 2 }, () => R());
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5, y = p.getY(i) - h / 2, t = -y / h;
    const f = u * folds + Math.sin(u * 9 + seed) * 0.35, k = Math.floor(Math.max(0, f));
    const a = amp * (0.7 + 0.7 * (ph[k] ?? 0.5)) * (0.75 + 0.5 * t);
    const pinch = 1 - gather * Math.exp(-(((t - 0.55) / 0.16) ** 2));
    p.setXYZ(i, (u - 0.5) * w * pinch + Math.sin(f * 6.283) * 0.008, y - Math.sin(f * 6.28) * 0.006 * t, Math.sin(f * 6.283 + t * (ph[k] ?? 0) * 1.4) * a);
  }
  g.computeVertexNormals();
  return g;
}

// Gladde gesloten omtrek door punten
export function outline(pts) {
  return new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(pts.length * 5).slice(0, -1).map((v) => new THREE.Vector2(v.x, v.y)));
}

export function slab(shape, depth, round = 0.008) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 3, curveSegments: 6 });
}

export function tube(points, r, seg = 24, sides = 8, tension = 0.1) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension), seg, r, sides);
}

export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// Eén hartvormig blad, gevouwen over de nerf; steel in de oorsprong, blad langs -y
function leaf(s) {
  const P = [[0, 0, 0], [0.42, 0.12, 0.12], [0.55, -0.25, 0.1], [0.3, -0.75, 0.04], [0, -1.15, -0.12], [0, -0.45, -0.06], [-0.3, -0.75, 0.04], [-0.55, -0.25, 0.1], [-0.42, 0.12, 0.12]].map((q) => q.map((v) => v * s));
  const F = [[0, 5, 1], [1, 5, 2], [2, 5, 3], [3, 5, 4], [4, 5, 6], [6, 5, 7], [7, 5, 8], [8, 5, 0]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
  g.setIndex(F.flat()); g.computeVertexNormals();
  return g;
}

// Hangende ranken vanaf een punt. n ranken over breedte w; vooruit = +z
export function vines({ n = 8, len = 1.2, w = 0.6, seed = 1, size = 0.06, out = 0.14, wall = 0.05 }) {
  const R = rng(seed), leaves = [], stems = [];
  for (let i = 0; i < n; i++) {
    const L = len * (0.35 + R() * 0.75), x0 = (R() - 0.5) * w, pts = [[x0, 0.06, -0.05]];
    let x = x0, z = out * (0.5 + R() * 0.7);
    pts.push([x, 0.07, z * 0.6]);
    for (let y = -0.03; y > -L; y -= 0.1) { x += (R() - 0.5) * 0.05; z = Math.max(wall, z + (R() - 0.55) * 0.03); pts.push([x, y, z]); }
    if (pts.length < 4) continue;
    stems.push(tube(pts, 0.0022, pts.length * 2, 4, 0.5));
    for (let k = 1; k < pts.length; k++) for (let q = 0; q < 2; q++) {
      if (R() < 0.18) continue;
      const g = leaf(size * (0.55 + R() * 0.75));
      g.rotateX(-0.25 - R() * 0.9); g.rotateY((R() - 0.5) * 2.6); g.rotateZ((R() - 0.5) * 1.3);
      g.translate(pts[k][0] + (R() - 0.5) * 0.03, pts[k][1] + R() * 0.05, pts[k][2] + 0.006); leaves.push(g);
    }
  }
  return { leaves: mergeGeometries(leaves), stems: mergeGeometries(stems) };
}

// Palmachtige kamerplant: gebogen bladstelen met smalle blaadjes
export function palm({ fronds = 11, h = 1.1, seed = 1, droop = 1 }) {
  const R = rng(seed), pos = [];
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.4 + R() * 0.6, L = h * (0.75 + R() * 0.4), lean = 0.25 + R() * 0.55, dir = [Math.cos(a), Math.sin(a)];
    const at = (t) => { const r = L * lean * (t + t * t * 0.6), y = L * (t * (1.1 - lean * 0.4) - t * t * t * (0.25 + lean * 0.7) * droop); return new THREE.Vector3(dir[0] * r, y, dir[1] * r); };
    const side = new THREE.Vector3(-dir[1], 0, dir[0]);
    for (let k = 0; k < 10; k++) { const p = at(k / 10), q = at((k + 1) / 10); pos.push(...p.clone().addScaledVector(side, -0.004).toArray(), ...p.clone().addScaledVector(side, 0.004).toArray(), ...q.toArray()); }
    for (let k = 3; k < 17; k++) {
      const t = k / 17, p = at(t), T = at(t + 0.03).sub(p).normalize(), ll = 0.26 * h * Math.sin(Math.min(1, t * 1.25) * 2.6) + 0.05;
      for (const s of [-1, 1]) {
        if (R() < 0.15) continue;
        const d = side.clone().multiplyScalar(s).addScaledVector(T, 0.7).normalize(); d.y -= 0.35 + R() * 0.5 * droop;
        const m = p.clone().addScaledVector(d, ll * 0.45), e = p.clone().addScaledVector(d, ll); e.y -= ll * 0.25;
        const wv = T.clone().multiplyScalar(0.011 * h);
        pos.push(...p.toArray(), ...m.clone().add(wv).toArray(), ...m.clone().sub(wv).toArray(), ...m.clone().add(wv).toArray(), ...e.toArray(), ...m.clone().sub(wv).toArray());
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
