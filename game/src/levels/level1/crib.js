import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldUV } from '../../engine/textures.js';
import { scan } from '../../engine/assets.js';
import { tube, slab, outline } from './shapes.js';

// Oud wit ledikant met gebogen kopeinden, ronde spijlen en een houten mobile. Lengte langs x, oorsprong op de vloer.

export const CRIB = { L: 1.27, W: 0.7, rail: 0.79, bed: 0.5 }; // buitenmaten, hoogte van de zijkant en van het matras

const spindle = (r, len) => {
  // gedraaide spijl: in het midden iets dikker
  const g = new THREE.CylinderGeometry(1, 1, len, 10, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / len * 2, q = Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? r * (1 - 0.22 * k * k) : 0; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); }
  const uv = g.attributes.uv, o = Math.random(); for (let i = 0; i < uv.count; i++) uv.setXY(i, o + uv.getX(i) * 0.17, o * 5 + uv.getY(i) * len / 0.42);
  g.computeVertexNormals(); g.userData.own = true; return g;
};
// lat met afgeronde randen langs een lijn in het vlak x = 0
function bar(pts, w, h, seg = 26) {
  const c = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), n = 16, pos = [], idx = [], uv = [], u0 = Math.random(), len = c.getLength(), P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, P); c.getTangentAt(i / seg, T);
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5 * w / 2, v = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5 * h / 2; pos.push(P.x + u, P.y + v * T.z, P.z - v * T.y); uv.push(u0 + k / n * 0.38, u0 * 7 + i / seg * len / 0.42); }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + 1, q = n + 1; idx.push(a, b, a + q, b, b + q, a + q); }
  for (const [o, s] of [[0, 1], [seg * (n + 1), -1]]) for (let k = 1; k < n - 1; k++) idx.push(o, o + (s > 0 ? k + 1 : k), o + (s > 0 ? k : k + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * (n + 1), b = a + n; P.fromBufferAttribute(N, a).add(T.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, P.x, P.y, P.z); N.setXYZ(b, P.x, P.y, P.z); }
  g.userData.own = true; return g;
}
const merge = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));

export function buildCrib(env) {
  const { L, W, rail } = CRIB, g = new THREE.Group(), parts = [], add = (geo) => parts.push(geo.userData.own ? geo : worldUV(geo, 0.42, true));
  const wood = scan('wieg', { envMap: env, surf: { dirt: 0.9, floor: 4.0 } });
  const arc = (z) => 0.985 + 0.13 * Math.cos(Math.PI * z / (W * 0.98)); // bovenkant van een kopeinde
  for (const sx of [-1, 1]) {
    const x = sx * (L / 2 - 0.025);
    for (const sz of [-1, 1]) add(bar([[0, 0], [0, 0.5], [0, 0.99]], 0.05, 0.055, 6).translate(x, 0, sz * (W / 2 - 0.028)));
    const top = []; for (let i = 0; i <= 12; i++) { const z = (i / 12 - 0.5) * (W + 0.03); top.push([z, arc(z)]); }
    add(bar(top, 0.056, 0.07).translate(x, 0, 0));
    add(bar([[-W / 2 + 0.03, 0.3], [0, 0.3], [W / 2 - 0.03, 0.3]], 0.03, 0.06, 4).translate(x, 0, 0));
    for (let i = 1; i < 7; i++) { const z = (i / 7 - 0.5) * (W - 0.05), h = arc(z) - 0.31; add(spindle(0.0115, h).translate(x, 0.3 + h / 2, z)); }
  }
  for (const sz of [-1, 1]) {
    const z = sz * (W / 2 - 0.028), along = (y, w, h) => bar([[-L / 2 + 0.04, 0], [0, 0], [L / 2 - 0.04, 0]], w, h, 8).rotateY(Math.PI / 2).translate(0, y, z);
    add(along(rail, 0.036, 0.05)); add(along(0.3, 0.03, 0.055));
    for (let i = 1; i < 13; i++) { if (sz < 0 && i === 9) continue; const x = (i / 13 - 0.5) * (L - 0.06), h = rail - 0.3; add(spindle(0.0105, h).translate(x, 0.3 + h / 2, z)); }
  }
  add(new THREE.BoxGeometry(L - 0.06, 0.02, W - 0.07).translate(0, CRIB.bed - 0.125, 0)); // bodem onder het matras
  // mobile: paal aan de achterste lat, met een klem
  const mz = -W / 2 + 0.01, mx = 0.2;
  add(tube([[mx, 0.72, mz], [mx, 1.1, mz], [mx + 0.01, 1.38, mz + 0.01], [mx - 0.02, 1.49, mz + 0.08], [mx - 0.05, 1.5, mz + 0.2]], 0.0095, 30, 8));
  const add2 = (geo) => add(geo); add2(bar([[-0.03, 0], [0, 0], [0.03, 0]], 0.075, 0.09, 4).translate(mx, rail, mz));
  const body = new THREE.Mesh(merge(parts), wood); g.add(body);
  // ijzeren haakje op de hoek
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.65, metalness: 0.7, envMap: env });
  g.add(new THREE.Mesh(merge([new THREE.TorusGeometry(0.016, 0.0035, 6, 14), new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8).translate(0, -0.03, 0), new THREE.SphereGeometry(0.009, 10, 8)].map((q) => q.translate(-L / 2 + 0.03, rail + 0.045, W / 2 + 0.004))), iron));
  // draaiend deel
  const spin = new THREE.Group(); spin.position.set(mx - 0.05, 1.5, mz + 0.2); const w2 = [], str = [], hang = [];
  w2.push(new THREE.SphereGeometry(0.034, 18, 14).translate(0, -0.055, 0), new THREE.CylinderGeometry(0.017, 0.02, 0.035, 14).translate(0, -0.115, 0)); str.push(new THREE.CylinderGeometry(0.0014, 0.0014, 0.13, 5).translate(0, -0.05, 0));
  const S = (pts, k) => slab(outline(pts.map(([x, y]) => [x * k, y * k])), 0.007, 0.004).translate(0, 0, -0.0035);
  const shapes = [
    S([[-1, 0.5], [-0.8, 0.95], [-0.55, 0.75], [-0.45, 0.3], [0.5, 0.35], [0.85, 0.55], [0.95, 0.2], [0.7, 0], [0.75, -0.8], [0.45, -0.8], [0.35, -0.2], [-0.3, -0.2], [-0.35, -0.8], [-0.65, -0.8], [-0.62, 0.1], [-0.8, 0.3]], 0.042), // paardje
    S([[0, 1], [0.55, 0.6], [0.8, -0.1], [0.45, -0.8], [-0.1, -0.95], [-0.65, -0.55], [-0.75, 0.15], [-0.45, 0.75]], 0.04), // maan
    S([[-0.45, 1], [0.1, 1], [0.2, 0.2], [0.8, -0.1], [0.95, -0.6], [0.4, -0.85], [-0.4, -0.7], [-0.6, 0.1]], 0.042), // schoentje
    S([[0, 0.55], [0.6, 0.6], [1.05, 0.1], [0.75, -0.4], [0.1, -0.5], [-0.6, -0.35], [-1.0, 0.05], [-0.55, 0.45]], 0.042), // vogeltje
  ];
  shapes.forEach((sh, i) => {
    const a = i * Math.PI / 2 + 0.4, c = Math.cos(a), s = Math.sin(a), R = 0.17, len = [0.15, 0.10, 0.12, 0.2][i];
    w2.push(tube([[0, -0.115, 0], [c * R * 0.5, -0.1, s * R * 0.5], [c * R, -0.135, s * R]], 0.0075, 14, 8));
    str.push(new THREE.CylinderGeometry(0.0009, 0.0009, len, 4).translate(c * R, -0.135 - len / 2, s * R));
    const h = new THREE.Mesh(worldUV(sh.translate(0, -len - 0.035, 0), 0.3), wood); h.position.set(c * R, -0.135, s * R); h.rotation.y = i * 1.9; spin.add(h); hang.push(h);
  });
  spin.add(new THREE.Mesh(worldUV(merge(w2.map((q) => worldUV(q, 0.3))), 0.3), wood), new THREE.Mesh(merge(str), new THREE.MeshStandardMaterial({ color: 0x8a7c62, roughness: 1 })));
  g.add(spin);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { group: g, spin, hang, materials: [wood, iron] };
}
