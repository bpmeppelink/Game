import * as THREE from 'three';

// Laadt CC0-materialen van Poly Haven uit public/textures/<naam>/{diff,nor_gl,arm}.jpg
const loader = new THREE.TextureLoader();
const cache = new Map();
const BASE = import.meta.env.BASE_URL + 'textures/';

export const loadingManager = THREE.DefaultLoadingManager;

function tex(path, srgb, maxAniso) {
  if (cache.has(path)) return cache.get(path);
  const t = loader.load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(path, t);
  return t;
}

export function pbr(name, renderer, options = {}) {
  const { normalScale, ...opts } = options;
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const arm = tex(`${BASE}${name}/arm.jpg`, false, aniso);
  const m = new THREE.MeshStandardMaterial({
    map: tex(`${BASE}${name}/diff.jpg`, true, aniso),
    normalMap: tex(`${BASE}${name}/nor_gl.jpg`, false, aniso),
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.8,
    roughness: 1,
    metalness: 0,
    ...opts,
  });
  if (normalScale !== undefined) m.normalScale.set(normalScale, normalScale);
  return m;
}

// Zet UV's op basis van wereldcoördinaten zodat texturen overal even groot zijn (tile = meters per herhaling).
// Werkt op een geometrie die al op zijn wereldpositie staat.
export function worldUV(geo, tile = 1, offset = 0) {
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u / tile + offset;
    uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
