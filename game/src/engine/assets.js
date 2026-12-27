import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Laadt gescande materialen (KTX2, blijft gecomprimeerd in het geheugen van de telefoon) en
// 3D-modellen. Alles komt van Poly Haven (CC0) en is bewerkt met de scripts in tools/.

const BASE = import.meta.env.BASE_URL;
const textures = new Map();
const props = new Map();
let ktx2 = null, aniso = 4;

export function initAssets(renderer) {
  if (ktx2) return;
  ktx2 = new KTX2Loader().setTranscoderPath(BASE + 'basis/').setWorkerLimit(3).detectSupport(renderer);
  aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
}

export const textureLoader = () => ktx2;

export async function loadTextures(names) {
  await Promise.all(names.map(async (n) => {
    if (textures.has(n)) return;
    const t = await ktx2.loadAsync(`${BASE}tex/${n}.ktx2`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.name = n;
    textures.set(n, t);
  }));
}

export function tex(name) {
  const t = textures.get(name);
  if (!t) throw new Error('textuur niet geladen: ' + name);
  return t;
}

// Gescand materiaal: kleur, oneffenheden en glans. surf = slijtage en vuil (zie gi.js).
export function scan(name, { surf, normalScale = 1, maps = 'dna', ...opts } = {}) {
  const arm = maps.includes('a') ? tex(name + '_a') : null;
  const m = new THREE.MeshStandardMaterial({
    map: tex(name + '_d'),
    normalMap: maps.includes('n') ? tex(name + '_n') : null,
    roughnessMap: arm, aoMap: arm, aoMapIntensity: 0.9,
    roughness: 1, metalness: 0,
    ...opts,
  });
  m.normalScale.set(normalScale, normalScale);
  if (surf) m.userData.surf = surf;
  return m;
}

export const layer = (name) => ({ map: tex(name + '_d'), normalMap: tex(name + '_n') });

// Geverfd hout: dekkende verf met een vleugje nerf, die hier en daar tot op het hout is afgebladderd.
// grain: textuurrichting van de kwaststreken is v.
export function paint(color, { peel = -0.52, dirt = 0.6, low = 0.3, roughness = 0.42, floor = 0, ceil = 1000, smooth = false, ...opts } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex('verf_d'), normalMap: tex('verf_n'), color, roughness, ...opts });
  m.normalScale.set(0.8, 0.8);
  if (smooth) { m.map = tex('plaster_d'); m.normalMap = tex('oak_n'); m.normalScale.set(0.12, 0.12); } // emaille en keramiek: geen kwaststreken
  m.userData.surf = { peel, low, dirt, floor, ceil, layer: layer('peel'), layerRough: 0.85 };
  return m;
}

export async function loadProps(packs) {
  const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(packs.map(async (p) => {
    const g = await loader.loadAsync(`${BASE}props/${p}.glb`);
    g.scene.updateMatrixWorld(true);
    for (const n of g.scene.children) props.set(n.name, n);
  }));
}

function plain(attr, size) {
  // gecomprimeerde getallen terug naar gewone getallen, zodat alles samengevoegd kan worden
  const a = new Float32Array(attr.count * size);
  const get = [attr.getX, attr.getY, attr.getZ];
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) a[i * size + k] = get[k].call(attr, i);
  return new THREE.BufferAttribute(a, size);
}

// Verzamelt modellen en voegt ze per materiaal samen (weinig tekenopdrachten).
export class PropSet {
  constructor() { this.parts = new Map(); this.mats = new Map(); }

  // only/skip: reguliere expressie op onderdeelnamen; center: zet het onderdeel zelf op de oorsprong
  add(name, matrix, { only, skip, center = false, tint } = {}) {
    const src = props.get(name);
    if (!src) throw new Error('model niet geladen: ' + name);
    const found = [];
    src.traverse((o) => {
      if (!o.isMesh) return;
      const label = `${o.name} ${o.parent ? o.parent.name : ''} ${o.material.name}`;
      if ((only && !only.test(label)) || (skip && skip.test(label))) return;
      found.push(o);
    });
    const shift = new THREE.Matrix4();
    if (center) {
      const b = new THREE.Box3(); for (const o of found) b.expandByObject(o, true);
      const c = b.getCenter(new THREE.Vector3()); shift.makeTranslation(-c.x, -b.min.y, -c.z);
    }
    for (const o of found) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', plain(o.geometry.attributes.position, 3));
      g.setAttribute('normal', plain(o.geometry.attributes.normal, 3));
      g.setAttribute('uv', o.geometry.attributes.uv ? plain(o.geometry.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(o.geometry.index.array), 1));
      const m = new THREE.Matrix4().multiplyMatrices(matrix, shift).multiply(o.matrixWorld);
      g.applyMatrix4(m);
      let key = o.material.uuid, mat = o.material;
      if (tint !== undefined) {
        key += tint;
        if (!this.mats.has(key)) { const c = mat.clone(); c.color.multiply(new THREE.Color(tint)); this.mats.set(key, c); }
        mat = this.mats.get(key);
      }
      if (!this.parts.has(key)) this.parts.set(key, { mat, geos: [] });
      this.parts.get(key).geos.push(g);
    }
    return found.length;
  }

  build(parent, { env = null, cast = true } = {}) {
    const out = [];
    for (const { mat, geos } of this.parts.values()) {
      if (mat.map) { mat.map.anisotropy = aniso; }
      if (mat.transparent && mat.alphaTest === 0 && mat.map) { mat.transparent = false; mat.alphaTest = 0.45; mat.side = THREE.DoubleSide; }
      if (mat.isMeshPhysicalMaterial && mat.transmission) { mat.transmission = 0; mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false; }
      mat.envMap = env;
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = cast && !mat.transparent;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'prop:' + mat.name;
      parent.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}
