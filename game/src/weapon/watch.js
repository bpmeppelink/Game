import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hold, plate, rounded, canvas } from './model.js';
import { section } from './hands.js';

// Zwart digitaal horloge om de linkerpols, op de kant van de duim gedraaid zodat je de tijd ziet.
// Zelfde tijd als in het camerabeeld: 23:47.
let face = null;
function faceTexture() {
  return (face ||= canvas(256, 256, (g) => {
    g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#55585a'; g.lineWidth = 3; g.beginPath(); g.roundRect(22, 34, 212, 188, 26); g.stroke();
    g.fillStyle = '#8f9684'; g.beginPath(); g.roundRect(40, 78, 176, 104, 8); g.fill();
    g.fillStyle = '#a9aeb0'; g.textAlign = 'center'; g.font = 'bold 20px Arial'; g.fillText('ALARM CHRONO', 128, 64); g.font = '16px Arial'; g.fillText('WATER RESIST', 128, 206);
    g.fillStyle = '#15180f'; g.font = 'bold 19px monospace'; g.fillText('MO   1-2', 128, 98);
    // cijfers van zeven streepjes
    const seg = { 2: 'abged', 3: 'abgcd', 4: 'fgbc', 7: 'abc' };
    const digit = (n, x, y, w, h) => { const t = 6.5, L = { a: [x + 3, y, w - 6, t], g: [x + 3, y + h / 2 - t / 2, w - 6, t], d: [x + 3, y + h - t, w - 6, t], f: [x, y + 3, t, h / 2 - 5], b: [x + w - t, y + 3, t, h / 2 - 5], e: [x, y + h / 2 + 2, t, h / 2 - 5], c: [x + w - t, y + h / 2 + 2, t, h / 2 - 5] }; for (const s of seg[n]) g.fillRect(...L[s]); };
    digit(2, 50, 110, 29, 58); digit(3, 86, 110, 29, 58); digit(4, 136, 110, 29, 58); digit(7, 172, 110, 29, 58); g.fillRect(122, 126, 7, 7); g.fillRect(122, 146, 7, 7);
  }));
}

export function watchModel(M, A = -2.35) { // A: draaiing om de pols (0 = rug van de hand)
  const S = 0.046, [rx, rz] = section(S), g = new THREE.Group();
  const pt = (a, o) => new THREE.Vector3(-Math.cos(a) * (rx + 0.0012 + o), S, Math.sin(a) * (rz + 0.0012 + o));
  // band: strook om de pols met ribbels
  const N = 72, prof = [[-0.0105, 0.0004], [-0.0105, 0.0026], [-0.007, 0.0034], [0.007, 0.0034], [0.0105, 0.0026], [0.0105, 0.0004]], pos = [], idx = [], col = [];
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, near = Math.cos(a - A), w = 0.82 + 0.35 * Math.max(0, near) ** 3, rib = 0.0007 * (Math.sin(i * 2.1) > 0.4 ? -1 : 0); prof.forEach(([y, o], j) => { const p = pt(a, o + (j > 1 && j < 4 ? rib : 0)); pos.push(p.x, p.y + y * w, p.z); col.push(1, 1, 1); if (i && j) { const c = i * 6 + j; idx.push(c - 7, c - 1, c - 6, c - 6, c - 1, c); } }); }
  let strap = new THREE.BufferGeometry(); strap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strap.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); strap.setIndex(idx); strap.computeVertexNormals(); strap = strap.toNonIndexed(); strap.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(strap.attributes.position.count * 2), 2));
  // kast: achthoekig blok met verhoogde rand, vier knopjes en schroeven
  const k = new THREE.Group(), n = pt(A, 0).setY(0), out = new THREE.Vector3(-Math.cos(A) / rx, 0, Math.sin(A) / rz).normalize(), up = new THREE.Vector3(0, -1, 0), right = up.clone().cross(out);
  const oct = (w, h, c, r) => rounded([[-w, -h + c, r], [-w + c, -h, r], [w - c, -h, r], [w, -h + c, r], [w, h - c, r], [w - c, h, r], [-w + c, h, r], [-w, h - c, r]]);
  const ring = oct(0.0212, 0.0225, 0.008, 0.003); ring.holes.push(rounded([[-0.0142, -0.013, 0.003], [0.0142, -0.013, 0.003], [0.0142, 0.013, 0.003], [-0.0142, 0.013, 0.003]], THREE.Path));
  const parts = [plate(oct(0.0205, 0.0235, 0.007, 0.003), -0.002, 0.0072, 0.0015, { wear: 0.3 }), plate(ring, 0.006, 0.0108, 0.0014, { wear: 0.5 })];
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const b = new THREE.CylinderGeometry(0.0019, 0.0019, 0.0035, 10).toNonIndexed().rotateZ(Math.PI / 2).translate(x * 0.0217, y * 0.0105, 0.004); b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(1.6), 3)); parts.push(b); }
  const body = hold(new THREE.Mesh(mergeGeometries(parts.map((q) => { q.deleteAttribute('uv'); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q.index ? q.toNonIndexed() : q; })), M.resin));
  const lcd = hold(new THREE.Mesh(new THREE.PlaneGeometry(0.0286, 0.0262), M.lcd ||= M.make({ map: faceTexture(), roughness: 0.18, envMap: M.metal.envMap }, M.define))); lcd.position.z = 0.0078;
  k.add(body, lcd);
  // cijfers lezen dwars op de arm, zoals een echt horloge
  k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out)); k.position.copy(n).setY(S).addScaledVector(out, 0.0012);
  g.add(hold(new THREE.Mesh(strap, M.resin)), k);
  return g;
}
