import * as THREE from 'three';

// Zet UV's op basis van wereldcoördinaten zodat texturen overal even groot zijn (tile = meters per herhaling).
// Per driehoek wordt de best passende richting gekozen. grain: 'u' of 'v' = nerfrichting van de foto;
// die volgt dan de langste kant van het onderdeel, en elk onderdeel krijgt een ander stukje hout.
let piece = 0;
export function worldUV(geo, tile = 1, grain = null) {
  const pos = geo.attributes.position, idx = geo.index;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal, uv = new Float32Array(pos.count * 2);
  const P = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  let long = -1, off = 0;
  if (grain) {
    geo.computeBoundingBox();
    const b = geo.boundingBox, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
    long = d.indexOf(Math.max(...d)); off = ((++piece * 0.618) % 1) * 3;
  }
  const set = (i, ax) => {
    const p = P(i);
    let a = ax === 0 ? 2 : 0, b = ax === 1 ? 2 : 1;
    if (grain && (grain === 'u' ? b : a) === long) [a, b] = [b, a];
    uv[i * 2] = p[a] / tile + off; uv[i * 2 + 1] = p[b] / tile + off * 1.7;
  };
  const axis = (x, y, z) => { x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); return y >= x && y >= z ? 1 : x >= z ? 0 : 2; };
  if (idx) for (let i = 0; i < pos.count; i++) set(i, axis(nor.getX(i), nor.getY(i), nor.getZ(i)));
  else for (let i = 0; i + 2 < pos.count; i += 3) {
    const ax = axis(nor.getX(i) + nor.getX(i + 1) + nor.getX(i + 2), nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2), nor.getZ(i) + nor.getZ(i + 1) + nor.getZ(i + 2));
    set(i, ax); set(i + 1, ax); set(i + 2, ax);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
