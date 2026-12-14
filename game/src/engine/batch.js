import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldUV } from './textures.js';

// Verzamelt losse stukjes geometrie per materiaal en voegt ze samen tot één mesh per materiaal.
// Minder draw calls = sneller op de telefoon.
export class Batch {
  constructor() {
    this.parts = new Map(); // key -> { material, geos: [], tile, shadow }
  }

  material(key, material, { tile = 1, castShadow = true, receiveShadow = true, keepUV = false } = {}) {
    this.parts.set(key, { material, geos: [], tile, castShadow, receiveShadow, keepUV });
  }

  // geo moet al op de juiste plek staan (of geef een matrix mee)
  add(key, geo, matrix) {
    const p = this.parts.get(key);
    if (!p) throw new Error('onbekend materiaal ' + key);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.clearGroups();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!p.keepUV || !g.attributes.uv) worldUV(g, p.tile);
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    }
    p.geos.push(g);
    return g;
  }

  box(key, x0, y0, z0, x1, y1, z1) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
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
