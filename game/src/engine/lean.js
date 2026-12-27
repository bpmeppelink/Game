import * as THREE from 'three';

// Minder werk voor de telefoon, zonder dat je het ziet:
//   tidy()      voegt losse, stilstaande voorwerpen samen en knipt lange stukken straat in vakken, zodat
//               alles buiten beeld wegvalt. Dubbele hoekpunten verdwijnen, dat scheelt ongeveer de helft.
//   LeanField   bomen en gras: dichtbij helemaal, verder weg een lichtere versie, buiten beeld niets.

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'alphaMap', 'emissiveMap', 'envMap'];
const VALS = ['roughness', 'metalness', 'emissiveIntensity', 'envMapIntensity', 'transparent', 'opacity', 'side', 'alphaTest', 'vertexColors', 'depthWrite', 'depthTest', 'blending', 'fog', 'flatShading', 'bumpScale', 'aoMapIntensity',
  'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'clearcoat', 'clearcoatRoughness', 'sheen', 'transmission', 'ior', 'iridescence'];

// Zelfde uiterlijk = zelfde sleutel. Materialen die later veranderen (userData.live) blijven apart.
function lookKey(m, inner) {
  if (m.userData.live || Object.hasOwn(m, 'onBeforeCompile')) return m.uuid;
  const s = m.userData.surf, surf = s ? JSON.stringify(s, (k, v) => (v && v.isTexture ? v.uuid : v)) : '';
  return [m.type, m.color?.getHex(), m.emissive?.getHex(), m.normalScale?.toArray(), ...VALS.map((k) => m[k]), ...MAPS.map((k) => m[k]?.uuid), surf, m.userData.mirror, inner.has(m)].join('|');
}

// Effen spul zonder textuur: alleen de kleur verschilt, en die kan per hoekpunt mee. Zo wordt een hele kamer
// vol kleine gekleurde dingen één tekenopdracht. Glans wordt op stappen van 0,15 afgerond.
const plain = (m) => !m.userData.live && !m.transparent && !m.map && !m.normalMap && !m.bumpMap && !m.roughnessMap && !m.alphaMap && !m.emissiveMap && !m.userData.mirror && m.emissive.getHex() === 0 && !Object.hasOwn(m, 'onBeforeCompile');
const step = (v, s) => Math.round(v / s) * s;
const plainKey = (m, inner) => ['effen', m.type, step(m.roughness, 0.15), step(m.metalness, 0.5), m.side, m.flatShading, step(m.envMapIntensity, 0.5), m.envMap?.uuid, step(m.clearcoat || 0, 0.5), inner.has(m)].join('|');

// Schaduw heeft geen materiaal nodig, alleen vorm. Alles wat stilstaat gooit samen één schaduw per vak. Deze
// vormen zijn alleen 'aan' terwijl de schaduw getekend wordt.
const shadeMats = [THREE.FrontSide, THREE.DoubleSide].map((side) => Object.assign(new THREE.MeshBasicMaterial({ side }), { visible: false }));
export function shadowShapes(renderer) {
  const map = renderer.shadowMap, draw = map.render;
  map.render = function (...a) { for (const m of shadeMats) m.visible = true; draw.apply(this, a); for (const m of shadeMats) m.visible = false; };
}

// Hoekpunten die precies gelijk zijn, worden er één
class Welder {
  constructor(size) { this.size = size; this.v = new Float32Array(size * 1024); this.n = 0; this.idx = []; this.cap = 4096; this.table = new Int32Array(this.cap).fill(-1); this.f = new Float32Array(size); this.b = new Int32Array(this.f.buffer); }

  _find(bits, at) {
    const { size, cap, table } = this; let h = 17;
    for (let i = 0; i < size; i++) h = Math.imul(h ^ bits[at + i], 0x9E3779B1) ^ (h >>> 15);
    let k = (h >>> 0) & (cap - 1);
    const all = this.bits;
    for (;;) {
      const j = table[k]; if (j < 0) return -k - 1;
      let same = true; for (let i = 0, o = j * size; i < size; i++) if (all[o + i] !== bits[at + i]) { same = false; break; }
      if (same) return j;
      k = (k + 1) & (cap - 1);
    }
  }

  push() {
    const { size, f, b } = this;
    for (let i = 0; i < size; i++) if (f[i] === 0) f[i] = 0; // -0 en 0 zijn gelijk
    if ((this.n + 1) * size > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; this.bits = null; }
    this.bits ||= new Int32Array(this.v.buffer);
    if (this.n * 2 > this.cap) {
      this.cap *= 4; this.table = new Int32Array(this.cap).fill(-1);
      for (let j = 0; j < this.n; j++) this.table[-this._find(this.bits, j * size) - 1] = j;
    }
    let j = this._find(b, 0);
    if (j < 0) { this.table[-j - 1] = this.n; j = this.n++; this.v.set(f, j * size); }
    this.idx.push(j);
  }

  shape() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.v.slice(0, this.n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }

  geometry(color) {
    const { size, n, v } = this, g = new THREE.BufferGeometry();
    const part = (at, k) => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) a[i * k + q] = v[i * size + at + q]; return new THREE.BufferAttribute(a, k); };
    g.setAttribute('position', part(0, 3)); g.setAttribute('normal', part(3, 3)); g.setAttribute('uv', part(6, 2));
    if (color) g.setAttribute('color', part(8, 3));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const KNOWN = new Set(['position', 'normal', 'uv', 'color']);
const usable = (o) => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.morphTargetInfluences?.length && o.material.isMeshStandardMaterial && !o.userData.live
  && o.geometry.attributes.normal && Object.keys(o.geometry.attributes).every((k) => KNOWN.has(k)) && o.geometry.drawRange.count === Infinity;

// skip: takken van de scène die bewegen of apart blijven; inner: materialen van de woning; cell: lengte van een vak (m)
// Geeft { meshes, shades } terug. Nieuwe effen materialen van de woning komen in inner.
export function tidy(root, { skip = new Set(), inner = new Set(), cell = 24, shadeCell = 12 } = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), groups = new Map();
  (function walk(o) {
    if (skip.has(o) || o.userData.live || !o.visible || o.isLight) return;
    if (o !== root && usable(o)) {
      const { material: m, userData: u } = o, even = plain(m), key = [even ? plainKey(m, inner) : lookKey(m, inner), o.castShadow, o.receiveShadow, o.renderOrder, !!u.noMirror, !!u.noHit, !!u.noBake, even || !!o.geometry.attributes.color].join('#');
      let g = groups.get(key); if (!g) groups.set(key, g = { first: o, even, list: [], tris: 0, box: new THREE.Box3() });
      const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
      const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      g.list.push([o, M]); g.tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3; g.box.union(geo.boundingBox.clone().applyMatrix4(M));
    }
    for (const c of o.children) walk(c);
  })(root);

  const out = [], shades = [], shapes = new Map(), v = new THREE.Vector3(), N = new THREE.Matrix3();
  for (const g of groups.values()) {
    const long = g.box.max.x - g.box.min.x > cell * 1.6 && g.tris > 1500, color = g.even || !!g.first.geometry.attributes.color, cells = new Map(), F = g.first.material;
    const solid = g.first.castShadow && !F.transparent && !F.alphaTest && !F.alphaMap; // bladeren met gaatjes houden hun eigen schaduw
    for (const [o, M] of g.list) {
      const { position: P, normal: Q, uv: U, color: C } = o.geometry.attributes, I = o.geometry.index, n = I ? I.count : P.count, flip = M.determinant() < 0, tint = o.material.color, own = C && o.material.vertexColors;
      N.getNormalMatrix(M);
      const p = new Float32Array(P.count * 3), q = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(q, i * 3); }
      for (let t = 0; t < n; t += 3) {
        const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2;
        const k = long ? Math.floor((p[a * 3] + p[b * 3] + p[c * 3]) / 3 / cell) : 0;
        let w = cells.get(k); if (!w) cells.set(k, w = new Welder(color ? 11 : 8));
        let sh = null;
        if (solid) {
          const id = `${Math.floor(p[a * 3] / shadeCell)},${Math.floor(p[a * 3 + 2] / shadeCell)}|${F.side === THREE.DoubleSide ? 1 : 0}`;
          sh = shapes.get(id); if (!sh) shapes.set(id, sh = new Welder(3));
        }
        for (const i of flip ? [a, c, b] : [a, b, c]) {
          if (sh) { sh.f[0] = p[i * 3]; sh.f[1] = p[i * 3 + 1]; sh.f[2] = p[i * 3 + 2]; sh.push(); }
          const f = w.f; f[0] = p[i * 3]; f[1] = p[i * 3 + 1]; f[2] = p[i * 3 + 2]; f[3] = q[i * 3]; f[4] = q[i * 3 + 1]; f[5] = q[i * 3 + 2];
          f[6] = U ? U.getX(i) : 0; f[7] = U ? U.getY(i) : 0;
          if (g.even) { f[8] = tint.r * (own ? C.getX(i) : 1); f[9] = tint.g * (own ? C.getY(i) : 1); f[10] = tint.b * (own ? C.getZ(i) : 1); }
          else if (color) { f[8] = C.getX(i); f[9] = C.getY(i); f[10] = C.getZ(i); }
          w.push();
        }
      }
    }
    let mat = F;
    if (g.even) { mat = F.clone(); mat.color.set(0xffffff); mat.vertexColors = true; mat.name = 'effen'; if (inner.has(F)) inner.add(mat); }
    for (const w of cells.values()) {
      const f = g.first, m = new THREE.Mesh(w.geometry(color), mat);
      m.castShadow = f.castShadow && !solid; m.userData.tris = w.idx.length / 3; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.name = f.name; m.matrixAutoUpdate = false;
      for (const k of ['noMirror', 'noHit', 'noBake']) if (f.userData[k]) m.userData[k] = true;
      root.add(m); out.push(m);
    }
    for (const [o] of g.list) { // de losse voorwerpen gaan weg; wat eronder hangt blijft op zijn plek
      if (o.children.length) { const h = new THREE.Group(); h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); if (!o.matrixAutoUpdate) { h.matrixAutoUpdate = false; h.matrix.copy(o.matrix); } o.parent.add(h); for (const c of [...o.children]) h.add(c); }
      o.removeFromParent();
    }
  }
  for (const [id, w] of shapes) {
    const m = new THREE.Mesh(w.shape(), shadeMats[+id.split('|')[1]]);
    m.castShadow = true; m.matrixAutoUpdate = false; m.name = 'schaduw'; m.userData.noHit = m.userData.noBake = m.userData.noMirror = true;
    root.add(m); shades.push(m);
  }
  root.updateMatrixWorld(true);
  return { meshes: out, shades };
}

const _s = new THREE.Sphere(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _p = new THREE.Vector3();

// Veel dezelfde voorwerpen. kinds[k] = [geometrie dichtbij, lichter, nog lichter, …], dist = tot hoe ver elke versie geldt.
// items: { k, m: Matrix4, c?: Color, r: straal, h: hoogte van het midden }
export class LeanField {
  constructor(parent, { kinds, dist, items, material, cast = false, name = '', noMirror = false, noBake = false, fade = false }) {
    this.dist = dist; this.fade = fade; this.items = items.map((i) => { const e = i.m.elements; return { ...i, x: e[12], y: e[13] + i.h, z: e[14], lod: -1 }; });
    this.all = true; this.on = true;
    this.sets = kinds.map((lods, k) => lods.map((g) => {
      const mine = this.items.filter((i) => i.k === k); if (!mine.length) return null;
      const im = new THREE.InstancedMesh(g, material, mine.length);
      if (mine[0].c) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3);
      im.castShadow = cast; im.receiveShadow = true; im.name = name; im.boundingSphere = new THREE.Sphere();
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (noMirror) im.userData.noMirror = true; if (noBake) im.userData.noBake = true;
      parent.add(im); return im;
    }));
    this._fill(() => 0);
  }

  far(d) { this.dist[this.dist.length - 1] = d; }
  cast(on) { for (const lods of this.sets) for (const im of lods) if (im) im.castShadow = on; }

  _fill(pick) {
    let moved = !this._once;
    for (const i of this.items) { const l = pick(i); if (l !== i.lod || (this.fade && l >= 0 && i.near !== i.was)) moved = true; i.lod = l; i.was = i.near; }
    if (!moved) return;
    this._once = true;
    this.sets.forEach((lods, k) => lods.forEach((im, l) => {
      if (!im) return;
      let n = 0; const b = im.boundingSphere.makeEmpty();
      for (const i of this.items) if (i.k === k && i.lod === l) {
        if (this.fade && i.near < 1) im.setMatrixAt(n, _m.copy(i.m).scale(_p.setScalar(i.near))); else im.setMatrixAt(n, i.m);
        if (i.c) im.setColorAt(n, i.c);
        b.union(_s.set(_p.set(i.x, i.y, i.z), i.r)); n++;
      }
      im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }));
  }

  // all: ook buiten beeld (als de maanschaduw opnieuw getekend wordt)
  update(camera, all = false) {
    if (!this.on) { this._fill(() => -1); return; }
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const c = camera.position, D = this.dist, end = D[D.length - 1]; // is het einde dichterbij dan een tussenstap, dan geldt het einde
    this._fill((i) => {
      const d = Math.hypot(i.x - c.x, i.z - c.z);
      if (d > end) return -1;
      // alleen links, rechts en achter telt: de spiegeling in de straat laat ook zien wat boven in de lucht zit
      if (!all && d > i.r + 1) for (let q = 0; q < 2; q++) if (_f.planes[q].distanceToPoint(_p.set(i.x, i.y, i.z)) < -i.r) return -1;
      if (this.fade) i.near = Math.min(1, Math.round((end - d) / end * 4 * 8) / 8);
      let l = 0; while (d > D[l] + (i.lod === l ? 1 : 0)) l++; // iets speling, anders springt hij heen en weer
      return Math.min(l, D.length - 1);
    });
  }
}
