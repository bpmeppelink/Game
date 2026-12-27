import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Oude trompet met een blikken demper in de beker. Mondstuk in de oorsprong, beker wijst naar +z.
export const VALVES = new THREE.Vector3(0, -0.02, 0.2);

export function trumpetModel(env) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), brass = [], tin = [];
  const tube = (pts, r, n = 24) => brass.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n, r, 8));
  const lathe = (list, pts, seg = 28) => list.push(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2));
  // mondstuk
  lathe(brass, [[0.0001, 0.012], [0.007, 0.004], [0.0125, 0], [0.0135, 0.004], [0.011, 0.018], [0.0055, 0.03], [0.0048, 0.075], [0.006, 0.09]], 16);
  // mondpijp, stembocht voorin, terug naar de ventielen
  tube([V(0, 0, 0.08), V(0, 0, 0.2), V(0, 0, 0.33), V(0, -0.008, 0.362), V(0, -0.036, 0.375), V(0, -0.064, 0.362), V(0, -0.072, 0.33), V(0, -0.072, 0.24)], 0.0062, 40);
  // van de ventielen naar achteren, bocht achterin, en de lange buis naar de beker
  tube([V(0.012, -0.072, 0.16), V(0.012, -0.072, 0.1), V(0.012, -0.064, 0.068), V(0.012, -0.036, 0.055), V(0.012, -0.008, 0.068), V(0.012, 0, 0.1), V(0.012, 0, 0.3)], 0.0064, 40);
  // beker, met een deuk
  const bell = new THREE.LatheGeometry([[0.0064, 0.29], [0.0085, 0.35], [0.0125, 0.4], [0.021, 0.44], [0.036, 0.467], [0.056, 0.482], [0.0615, 0.485], [0.06, 0.4835], [0.034, 0.463], [0.018, 0.43]].map(([r, z]) => new THREE.Vector2(r, z)), 32).rotateX(Math.PI / 2).translate(0.012, 0, 0);
  const p = bell.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 0.012, y = p.getY(i), k = Math.exp(-(((x - 0.045) / 0.02) ** 2) - ((y - 0.035) / 0.02) ** 2); p.setZ(i, p.getZ(i) - k * 0.014); }
  bell.computeVertexNormals(); brass.push(bell);
  // drie ventielen met knoppen, dwarsbuisjes, steunen en een vingerhaak
  for (let i = 0; i < 3; i++) {
    const z = 0.172 + i * 0.027, cyl = (r, h, y, s = 14) => new THREE.CylinderGeometry(r, r, h, s).translate(0.006, y, z);
    brass.push(cyl(0.0112, 0.112, -0.034), cyl(0.0128, 0.007, 0.024), cyl(0.0128, 0.007, -0.092), cyl(0.0025, 0.026 - (i === 1 ? 0.012 : 0), 0.036), cyl(0.0085, 0.004, 0.05 - (i === 1 ? 0.012 : 0)));
    brass.push(new THREE.TorusGeometry(0.013, 0.0045, 6, 14, Math.PI).rotateZ(Math.PI / 2 * (i === 1 ? -1 : 1)).translate(i === 1 ? 0.017 : -0.005, -0.045 - i * 0.008, z));
  }
  for (const z of [0.12, 0.27]) brass.push(new THREE.CylinderGeometry(0.0025, 0.0025, 0.07, 6).translate(0.006, -0.036, z));
  brass.push(new THREE.TorusGeometry(0.011, 0.002, 6, 12, 4.4).rotateY(Math.PI / 2).translate(0, 0.014, 0.262));
  // demper: steekt met zijn brede kant uit de beker
  lathe(tin, [[0.019, 0.445], [0.026, 0.47], [0.041, 0.52], [0.046, 0.545], [0.044, 0.552], [0.02, 0.549], [0.012, 0.553], [0.0001, 0.553]]); tin[0].translate(0.012, 0, 0);
  const mk = (list, m) => { const g = mergeGeometries(list.map((q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n; })); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const g = new THREE.Group();
  g.add(mk(brass, new THREE.MeshStandardMaterial({ color: 0x9a7434, metalness: 0.95, roughness: 0.34, envMap: env, side: THREE.DoubleSide })), mk(tin, new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.95, roughness: 0.3, envMap: env, side: THREE.DoubleSide })));
  return g;
}
