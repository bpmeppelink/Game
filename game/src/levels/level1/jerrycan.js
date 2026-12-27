import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rounded, plate, canvas } from '../../weapon/model.js';

// Rode stalen jerrycan van tien liter, zelf gemodelleerd: twee geperste schalen met een kruis erin, een lasnaad
// eromheen, een beugel en een schuine tuit met klepdop. Oorsprong midden onder; x = kant van de tuit, y = omhoog.
export const CAN = { w: 0.29, h: 0.355, d: 0.145, bar: [-0.035, 0.392, 0], spout: [0.155, 0.366, 0] };

const OUT = [[-0.145, 0, 0.03], [0.145, 0, 0.03], [0.145, 0.285, 0.022], [0.098, 0.345, 0.022], [-0.145, 0.345, 0.032]];

// Hoogte van de geperste plaat: verdiept vlak met een kruis en een rand (0..1), over het vak van de zijkant
function press(u, v) {
  const x = (u - 0.5) * CAN.w, y = v * 0.345, S = THREE.MathUtils.smoothstep;
  const e = Math.min(x + 0.145, 0.145 - x, y, 0.345 - y, (0.145 - x) * 0.78 + (0.285 - y) * 0.62 + 0.0);
  let h = 1 - S(e, 0.026, 0.036); // rand steekt uit
  const cx = 0, cy = 0.16, a = Math.atan2(0.105, 0.085), dx = x - cx, dy = y - cy, c = Math.cos(a), s = Math.sin(a);
  const d = Math.min(Math.abs(dx * s - dy * c), Math.abs(dx * s + dy * c)), disc = Math.abs(Math.hypot(dx, dy) - 0.032);
  h = Math.max(h, 1 - S(d, 0.007, 0.015), 1 - S(disc, 0.004, 0.011));
  return h;
}
function noise(seed) { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; }

let maps = null;
function textures() {
  if (maps) return maps;
  // links de geperste plaat (P breed), rechts een effen strook voor de smalle randen
  const W = 640, H = 608, P = 512, R = noise(9), hgt = new Float32Array(W * H), chip = new Float32Array(W * H);
  // deukjes en plekken waar de lak eraf is
  const dents = Array.from({ length: 9 }, () => [R(), R(), 0.03 + R() * 0.06, 0.25 + R() * 0.5]);
  const V = Array.from({ length: 64 * 64 }, R), vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (p, q) => V[(p & 63) + (q & 63) * 64]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  const fb = (x, y) => vn(x, y) * 0.5 + vn(x * 2.1 + 9, y * 2.1) * 0.27 + vn(x * 4.3, y * 4.3 + 5) * 0.15 + vn(x * 9, y * 9) * 0.08;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / P, v = 1 - j / H, flat = i >= P; let h = flat ? 0.5 : press(u, v); const p = flat ? 1 : h;
    for (const [x, y, r, d] of dents) { const q = Math.hypot(u - x, (v - y) * 1.19) / r; if (q < 1 && !flat) h -= d * (1 - q * q) ** 2 * 0.6; }
    const ridge = 4 * p * (1 - p), edge = flat ? 0.3 : Math.max(0, 1 - Math.min(u, 1 - u, v, 1 - v) * 16);
    const c = THREE.MathUtils.smoothstep(fb(u * 22, v * 26) + 0.10 * ridge + 0.16 * edge + 0.10 * Math.max(0, 0.25 - v) * 4, 0.735, 0.775);
    hgt[j * W + i] = h - c * 0.05 + fb(u * 60, v * 60) * 0.03; chip[j * W + i] = c;
  }
  const img = (fn, srgb) => canvas(W, H, (g) => { const d = g.createImageData(W, H); for (let k = 0; k < W * H; k++) { const [r, q, b] = fn(k % W, (k / W) | 0, k); d.data.set([r, q, b, 255], k * 4); } g.putImageData(d, 0, 0); }, srgb);
  const at = (i, j) => hgt[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];
  const map = img((i, j, k) => {
    const u = i / P, v = 1 - j / H, c = chip[k], near = Math.min(1, fb(u * 22, v * 26) * 1.5), f = fb(u * 7 + 3, v * 7), run = THREE.MathUtils.smoothstep(fb(u * 34, v * 3 + 7), 0.55, 0.8), low = THREE.MathUtils.smoothstep(0.35 - v, 0, 0.35);
    const lak = [168 - 34 * f, 20 + 8 * f, 14 + 6 * f], g = 1 - 0.42 * run * (0.4 + low) - 0.25 * low * f - 0.12 * near, rust = [92 + 60 * (fb(u * 80, v * 80) - 0.5), 46 + 34 * (fb(u * 70, v * 70) - 0.5), 24], bare = THREE.MathUtils.smoothstep(c, 0.6, 1) * (fb(u * 40, v * 40 + 20) > 0.52 ? 1 : 0);
    return lak.map((q, n) => (q * g * (1 - c) + (rust[n] * (1 - bare) + [122, 118, 112][n] * bare) * c));
  }, true);
  const normalMap = img((i, j) => { const x = (at(i - 1, j) - at(i + 1, j)) * 4.4, y = (at(i, j + 1) - at(i, j - 1)) * 4.4, l = Math.hypot(x, y, 1); return [127.5 + 127.5 * x / l, 127.5 + 127.5 * y / l, 127.5 + 127.5 / l]; }, false);
  const roughnessMap = img((i, j, k) => [255, 70 + 150 * chip[k] + 60 * fb(i / 40, j / 40), 0], false);
  for (const t of [map, normalMap, roughnessMap]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return (maps = { map, normalMap, roughnessMap });
}

let shapes = null;
function geometries() {
  if (shapes) return shapes;
  const uv = (g) => { // de zijkanten krijgen de geperste plaat, de smalle randen een effen stukje lak
    const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const f = Math.abs(n.getZ(i)); if (f > 0.5) { a[i * 2] = Math.min(0.796, (p.getX(i) / CAN.w + 0.5) * 0.8); a[i * 2 + 1] = p.getY(i) / 0.345; } else { a[i * 2] = 0.9 + 0.18 * p.getZ(i) / CAN.d; a[i * 2 + 1] = 0.04 + 0.9 * (Math.abs(n.getX(i)) > 0.5 ? p.getY(i) / 0.345 : p.getX(i) / CAN.w + 0.5); } }
    g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); g.deleteAttribute('color'); return g;
  };
  const grow = (d) => OUT.map(([x, y, r]) => [x + Math.sign(x) * d, y < 0.01 ? -d : y + d, r + d]);
  const bar = (z, r = 0.0068) => { // beugel: omhoog, plat stuk, omlaag
    const c = new THREE.CatmullRomCurve3([[-0.118, 0.338, z], [-0.112, 0.374, z], [-0.09, 0.391, z], [-0.035, 0.392, z], [0.018, 0.391, z], [0.04, 0.374, z], [0.046, 0.338, z]].map((q) => new THREE.Vector3(...q)), false, 'centripetal');
    return new THREE.TubeGeometry(c, 40, r, 10).toNonIndexed();
  };
  const cyl = (r0, r1, h, x, y, z = 0, rot = -0.67, seg = 24) => new THREE.CylinderGeometry(r0, r1, h, seg).rotateZ(rot).translate(x, y, z).toNonIndexed();
  const body = mergeGeometries([plate(rounded(OUT), -0.0705, 0.0705, 0.016, { wear: 0, seg: 5, curve: 8 }), plate(rounded(grow(0.0055)), -0.0022, 0.0022, 0.0012, { wear: 0, seg: 2 }), bar(0, 0.0085)].map(uv));
  const steel = mergeGeometries([cyl(0.0225, 0.0245, 0.034, 0.131, 0.333), ...[-1, 1].map((s) => cyl(0.004, 0.004, 0.03, 0.143, 0.346, s * 0.026))].map((g) => { g.deleteAttribute('uv'); return g; }));
  const cap = mergeGeometries([cyl(0.027, 0.027, 0.012, 0.1455, 0.3515), cyl(0.02, 0.026, 0.007, 0.1515, 0.359), new THREE.BoxGeometry(0.052, 0.005, 0.016).rotateZ(-0.67).translate(0.139, 0.372, 0).toNonIndexed(), new THREE.BoxGeometry(0.006, 0.03, 0.05).rotateZ(-0.67).translate(0.118, 0.366, 0).toNonIndexed()].map((g) => { g.deleteAttribute('uv'); return g; }));
  const hole = new THREE.CircleGeometry(0.0185, 24).rotateX(-Math.PI / 2).rotateZ(-0.67).translate(0.1418, 0.3465, 0);
  return (shapes = { body, steel, cap, hole });
}

// make(opties) maakt een materiaal: gewoon voor in de wereld, of dat van de handen (weapon/material.js)
export function jerrycan(make, env) {
  const t = textures(), s = geometries(), g = new THREE.Group();
  const lak = make({ ...t, roughness: 1, metalness: 0.05, envMap: env }), staal = make({ color: 0x8f8a80, roughness: 0.5, metalness: 0.45, envMap: env }), zwart = make({ color: 0x030303, roughness: 1, envMap: env });
  lak.normalScale.set(1, 1);
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.userData.live = o.userData.noBake = true; g.add(o); return o; };
  add(s.body, lak); add(s.steel, staal); g.cap = add(s.cap, staal); add(s.hole, zwart);
  g.materials = [lak, staal, zwart]; g.open = (on) => { g.cap.visible = !on; }; return g;
}
