import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldUV } from './textures.js';

// Doos met een klein afgeschuind randje (zonder randje als hij te dun is).
export function bevelBox(w, h, d, bevel) {
  const min = Math.min(w, h, d);
  if (!bevel || min < 0.012) return new THREE.BoxGeometry(w, h, d);
  const b = Math.min(bevel, min * 0.25), H = [w / 2, h / 2, d / 2];
  const pos = [], nor = [];
  const quad = (p, n) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); nor.push(...n[i]); } };
  const unit = (a, s) => { const v = [0, 0, 0]; v[a] = s; return v; };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const pt = (su, sv) => { const q = [0, 0, 0]; q[a] = s * H[a]; q[u] = su * (H[u] - b); q[v] = sv * (H[v] - b); return q; };
      const c = s > 0 ? [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)] : [pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1)];
      const n = unit(a, s); quad(c, [n, n, n, n]);
    }
    // randen evenwijdig aan as a, met een doorlopende (ronde) belichting
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const A = (t) => { const q = [0, 0, 0]; q[a] = t * (H[a] - b); q[u] = su * H[u]; q[v] = sv * (H[v] - b); return q; };
      const B = (t) => { const q = [0, 0, 0]; q[a] = t * (H[a] - b); q[u] = su * (H[u] - b); q[v] = sv * H[v]; return q; };
      const nu = unit(u, su), nv = unit(v, sv);
      if (su * sv < 0) quad([A(-1), B(-1), B(1), A(1)].reverse(), [nu, nv, nv, nu].reverse());
      else quad([A(-1), B(-1), B(1), A(1)], [nu, nv, nv, nu]);
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const p = [[sx * H[0], sy * (H[1] - b), sz * (H[2] - b)], [sx * (H[0] - b), sy * H[1], sz * (H[2] - b)], [sx * (H[0] - b), sy * (H[1] - b), sz * H[2]]];
    const n = [[sx, 0, 0], [0, sy, 0], [0, 0, sz]];
    const o = sx * sy * sz > 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of o) { pos.push(...p[i]); nor.push(...n[i]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  // elk vlak krijgt de hele textuur (0..1), net als bij een gewone doos
  const uv = [], size = [w, h, d];
  for (let i = 0; i < pos.length; i += 9) {
    const m = [0, 1, 2].map((k) => Math.abs(nor[i + k] + nor[i + 3 + k] + nor[i + 6 + k])), ax = m.indexOf(Math.max(...m));
    const [p, q] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1];
    for (let j = 0; j < 9; j += 3) uv.push(pos[i + j + p] / size[p] + 0.5, pos[i + j + q] / size[q] + 0.5);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// Verzamelt losse stukjes geometrie per materiaal en voegt ze samen tot één mesh per materiaal.
// Minder draw calls = sneller op de telefoon.
export class Batch {
  constructor({ bevel = 0 } = {}) {
    this.bevel = bevel; // afschuining van dozen in meters: randen vangen dan licht, net als echt
    this.parts = new Map(); // key -> { material, geos: [], tile, shadow }
  }

  material(key, material, { tile = 1, castShadow = true, receiveShadow = true, keepUV = false, grain = null } = {}) {
    this.parts.set(key, { material, geos: [], tile, castShadow, receiveShadow, keepUV, grain });
  }

  // geo moet al op de juiste plek staan (of geef een matrix mee)
  add(key, geo, matrix) {
    const p = this.parts.get(key);
    if (!p) throw new Error('onbekend materiaal ' + key);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.clearGroups();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!p.keepUV || !g.attributes.uv) worldUV(g, p.tile, p.grain);
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    }
    p.geos.push(g);
    return g;
  }

  box(key, x0, y0, z0, x1, y1, z1) {
    const g = bevelBox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), this.bevel);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(key, g);
  }

  build(parent) {
    const meshes = {};
    for (const [key, p] of this.parts) {
      if (!p.geos.length) continue;
      const geo = mergeGeometries(p.geos, false);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, p.material);
      mesh.castShadow = p.castShadow;
      mesh.receiveShadow = p.receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.name = key;
      parent.add(mesh);
      meshes[key] = mesh;
    }
    return meshes;
  }
}
