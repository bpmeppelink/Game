import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex, scan } from '../../engine/assets.js';
import { giUniforms } from '../../engine/gi.js';
import { LeanField } from '../../engine/lean.js';
import { rng, tube } from './shapes.js';

// Alles wat de natuur en het verval hebben overgenomen: klimop, bladeren, planken voor ramen,
// kapotte ruiten, roet, puin, waarschuwingen op de muur en een brandende ton.

// stukken van de bladertextuur: dicht, los, hangend, dorre bladeren (u0, v0, u1, v1)
const ATLAS = { dense: [0, 0.5, 0.5, 1], loose: [0.5, 0.5, 1, 1], hang: [0, 0, 0.5, 0.5], dry: [0.5, 0, 1, 0.5] };
let floraMat = null;
export function floraMaterial() {
  if (!floraMat) {
    floraMat = new THREE.MeshStandardMaterial({ map: tex('flora_d'), normalMap: tex('flora_n'), alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, color: 0xd0d8c0 });
    floraMat.normalScale.set(0.9, 0.9);
  }
  return floraMat;
}

export class Flora {
  constructor(seed = 1) { this.R = rng(seed); this.geos = []; }

  card(kind, w, h, m) {
    const flip = this.R() < 0.5;
    if (this.free && kind !== 'dry' && this.free(m.elements[12], m.elements[13], m.elements[14])) return;
    const g = new THREE.PlaneGeometry(w, h), r = ATLAS[kind], uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + (flip ? 1 - uv.getX(i) : uv.getX(i)) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1]));
    if (kind === 'hang') g.translate(0, -h / 2, 0);
    this.geos.push(g.applyMatrix4(m));
  }

  // Klimop langs een vlak. m: lokaal x = opzij, y = groeirichting, z = van de muur af. starts: [x, y] in dat vlak.
  climb(m, starts, { up = 4, width = 1.4, size = 0.6, steps = 0.24, skip = () => false } = {}) {
    const R = this.R, q = new THREE.Matrix4(), e = new THREE.Euler();
    for (const [sx, sy] of starts) {
      const arms = [[sx, sy, 0, up * (0.75 + R() * 0.35)]];
      while (arms.length) {
        let [x, y, a, L] = arms.pop();
        const top = L;
        while (L > 0) {
          a += (R() - 0.5) * 0.7 - a * 0.12; x += Math.sin(a) * steps; y += Math.cos(a) * steps; L -= steps;
          if (Math.abs(x - sx) > width) a = -a;
          const k = Math.max(0.35, Math.min(1, L / top + 0.25)), s = size * (0.55 + 0.6 * k) * (0.8 + R() * 0.4);
          if (!skip(x, y)) {
            e.set((R() - 0.5) * 0.7, (R() - 0.5) * 0.7, (R() - 0.5) * 2.4);
            this.card(k > 0.6 && R() < 0.7 ? 'dense' : 'loose', s, s, q.makeRotationFromEuler(e).setPosition(x + (R() - 0.5) * 0.12, y, 0.025 + R() * 0.07 * k).premultiply(m));
          }
          if (R() < 0.13 && L > 0.7 && arms.length < 5) arms.push([x, y, (R() < 0.5 ? -1 : 1) * (0.7 + R() * 0.7), L * (0.4 + R() * 0.35)]);
        }
      }
    }
    return this;
  }

  // hangende slierten langs een rand van (x0) tot (x1) in het vlak m
  hang(m, x0, x1, { len = 1.1, step = 0.4 } = {}) {
    const R = this.R, q = new THREE.Matrix4(), e = new THREE.Euler();
    for (let x = x0; x < x1; x += step * (0.6 + R() * 0.8)) {
      const h = len * (0.5 + R() * 0.7);
      e.set((R() - 0.5) * 0.15, (R() - 0.5) * 0.9, 0);
      this.card('hang', Math.min(0.9, h * 0.75), h, q.makeRotationFromEuler(e).setPosition(x, 0, 0.03 + R() * 0.08).premultiply(m));
    }
    return this;
  }

  // dorre bladeren plat op de grond
  litter(x, z, y, r, n, size = 0.7) {
    const R = this.R, q = new THREE.Matrix4(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const a = R() * 6.3, d = Math.sqrt(R()) * r, s = size * (0.6 + R() * 0.6);
      e.set(-Math.PI / 2 + (R() - 0.5) * 0.03, 0, R() * 6.3);
      this.card('dry', s, s, q.makeRotationFromEuler(e).setPosition(x + Math.cos(a) * d, y + 0.006 + R() * 0.012, z + Math.sin(a) * d));
    }
    return this;
  }

  // struik van losse takken rond een bol
  bush(x, y, z, r) {
    const R = this.R, d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), z1 = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 26 + r * 12; i++) {
      const a = R() * 6.283, h = R() * 1.0 - 0.12, k = Math.sqrt(1 - h * h); d.set(Math.cos(a) * k, h, Math.sin(a) * k);
      const n = d.clone().addScaledVector(up, 0.25).normalize(), rr = r * (0.55 + R() * 0.45 + 0.28 * Math.sin(a * 3 + x) * Math.cos(h * 4 + z)), s = r * (0.75 + R() * 0.4);
      q.setFromUnitVectors(z1, n).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.9, (R() - 0.5) * 0.9, R() * 6.28)));
      this.card(R() < 0.7 ? 'dense' : 'loose', s, s, new THREE.Matrix4().compose(new THREE.Vector3(x + d.x * rr, y + Math.max(0.12, d.y * rr * 0.9 + r * 0.3), z + d.z * rr), q, one));
    }
    return this;
  }

  build(parent, name = 'klimop') {
    if (!this.geos.length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(this.geos, false), floraMaterial());
    mesh.receiveShadow = true; mesh.name = name; mesh.matrixAutoUpdate = false; mesh.userData.noBake = true;
    parent.add(mesh);
    return mesh;
  }
}

// Pol lang gras: gebogen sprieten, onderaan donker, de punten verdord
function tuftGeometry(seed, blades, wide = 1) {
  const R = rng(seed), pos = [], nor = [], col = [], c0 = new THREE.Color(0x2c3414), c1 = new THREE.Color(), dead = new THREE.Color(0x8a7a42), green = new THREE.Color(0x4a5c22);
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * 0.12, h = 0.12 + R() * R() * 0.42, lean = 0.05 + R() * 0.26, w = (0.0028 + R() * 0.003) * wide, dx = Math.cos(a), dz = Math.sin(a), tw = a + 1.57 + (R() - 0.5), sx = Math.cos(tw) * w, sz = Math.sin(tw) * w;
    c1.copy(green).lerp(dead, R() * R() * 1.2 > 0.35 ? 0.9 : R() * 0.35);
    const P = (t) => [dx * (r + lean * t * t), h * t * (1 - 0.25 * t * lean * 4), dz * (r + lean * t * t)], S = [0, 0.4, 0.75, 1].map(P), W = [1, 0.9, 0.6, 0], K = [0, 0.45, 0.8, 1];
    const v = (k, s) => { pos.push(S[k][0] + sx * W[k] * s, S[k][1], S[k][2] + sz * W[k] * s); nor.push(dx * 0.45, 0.85, dz * 0.45); const c = c0.clone().lerp(c1, K[k]); col.push(c.r, c.g, c.b); };
    for (let k = 0; k < 2; k++) { v(k, -1); v(k, 1); v(k + 1, 1); v(k, -1); v(k + 1, 1); v(k + 1, -1); }
    v(2, -1); v(2, 1); v(3, 0);
    // ook de achterkant, met dezelfde belichting
    for (let k = 0; k < 2; k++) { v(k, 1); v(k, -1); v(k + 1, 1); v(k + 1, 1); v(k, -1); v(k + 1, -1); }
    v(2, 1); v(2, -1); v(3, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
let grassMat = null, tufts = null, thin = null;
// spots: [x, y, z, grootte]; veld buiten: ver weg minder sprieten (zie LeanField)
export function grass(parent, spots, seed = 1, outside = false) {
  grassMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  tufts ||= [[11, 34], [12, 22], [13, 46]].map(([s, n]) => tuftGeometry(s, n));
  const R = rng(seed), m = new THREE.Matrix4(), c = new THREE.Color();
  if (outside) {
    thin ||= [[11, 9], [12, 6], [13, 12]].map(([s, n]) => tuftGeometry(s, n, 2.2));
    const items = [];
    tufts.forEach((g, k) => spots.filter((_, i) => i % 3 === k).forEach(([x, y, z, s]) => items.push({ k, m: new THREE.Matrix4().makeRotationY(R() * 6.28).scale(new THREE.Vector3(s, s * (0.8 + R() * 0.5), s)).setPosition(x, y, z), c: new THREE.Color().setHSL(0.17 + R() * 0.06, 0.2, 0.62 + R() * 0.3), r: 0.6 * s, h: 0.2 })));
    return new LeanField(parent, { kinds: tufts.map((g, k) => [g, thin[k]]), dist: [6, 24], items, material: grassMat, name: 'gras', noMirror: true, noBake: true, fade: true });
  }
  tufts.forEach((g, k) => {
    const mine = spots.filter((_, i) => i % 3 === k); if (!mine.length) return;
    const im = new THREE.InstancedMesh(g, grassMat, mine.length);
    mine.forEach(([x, y, z, s], i) => { im.setMatrixAt(i, m.makeRotationY(R() * 6.28).scale(new THREE.Vector3(s, s * (0.8 + R() * 0.5), s)).setPosition(x, y, z)); im.setColorAt(i, c.setHSL(0.17 + R() * 0.06, 0.2, 0.62 + R() * 0.3)); });
    im.receiveShadow = true; im.name = 'gras'; im.userData.noBake = im.userData.noMirror = true; parent.add(im);
  });
}

// vlak met oorsprong o, opzij = t, omhoog = u
export function frame(o, t, u) {
  const T = new THREE.Vector3(...t).normalize(), U = new THREE.Vector3(...u).normalize();
  return new THREE.Matrix4().makeBasis(T, U, T.clone().cross(U)).setPosition(...o);
}

function canvasT(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ingeslagen ruit: zwart gat met scherpe punten, barsten eromheen
function brokenGlassTex() {
  return canvasT(256, 256, (g, w) => {
    const R = rng(31), c = w / 2; g.lineCap = 'round';
    for (let i = 0; i < 17; i++) { const a = R() * 6.3; let x = c + Math.cos(a) * 55, y = c + Math.sin(a) * 55; g.strokeStyle = 'rgba(150,160,165,0.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += Math.cos(a) * 17 + (R() - 0.5) * 12; y += Math.sin(a) * 17 + (R() - 0.5) * 12; g.lineTo(x, y); } g.stroke(); }
    g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = i % 2 ? 46 + R() * 26 : 74 + R() * 42; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath();
    g.fillStyle = '#030303'; g.fill(); g.strokeStyle = 'rgba(170,185,190,0.95)'; g.lineWidth = 2; g.stroke();
  });
}
function sootTex() {
  return canvasT(128, 256, (g, w, h) => {
    const R = rng(8);
    for (let i = 0; i < 260; i++) { const t = R(), y = h * (1 - t * 0.95), s = 14 + t * 26, x = w / 2 + (R() - 0.5) * w * (0.75 - t * 0.35); const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(6,5,4,${0.16 * (1 - t)})`); q.addColorStop(1, 'rgba(6,5,4,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
    g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.2, '#000'); e.addColorStop(0.8, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  });
}
function sprayTex(lines) {
  return canvasT(512, 384, (g, w, h) => {
    const R = rng(12); g.textAlign = 'center'; g.fillStyle = '#8a120c'; g.shadowColor = '#8a120c'; g.shadowBlur = 7;
    lines.forEach((t, i) => { g.save(); g.translate(w / 2 + (R() - 0.5) * 20, 98 + i * 108); g.rotate((R() - 0.5) * 0.09); g.font = `bold ${t.length > 6 ? 82 : 104}px "Comic Sans MS", "Segoe Print", cursive, sans-serif`; g.fillText(t, 0, 0, w - 40); g.restore(); });
    g.shadowBlur = 2; for (let i = 0; i < 20; i++) { const x = 50 + R() * (w - 100), y = 70 + Math.floor(R() * lines.length) * 108; g.fillRect(x, y, 2 + R() * 3, 24 + R() * 80); }
    // verweerd
    g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 0; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.6})`; g.fillRect(R() * w, R() * h, 1 + R() * 5, 1 + R() * 4); }
  });
}

// planken voor een raam, schots en scheef gespijkerd
export function boards(b, key, x0, x1, y0, y1, z, seed, m = null) {
  const R = rng(seed), n = Math.max(3, Math.round((y1 - y0) / 0.3));
  for (let i = 0; i < n; i++) {
    if (R() < 0.12) continue;
    const g = new THREE.BoxGeometry(x1 - x0 + 0.16 + R() * 0.14, 0.15 + R() * 0.08, 0.024);
    g.rotateZ((R() - 0.5) * (R() < 0.25 ? 0.5 : 0.1)); g.translate((x0 + x1) / 2 + (R() - 0.5) * 0.08, y0 + (i + 0.5) / n * (y1 - y0), z + 0.013 + i % 2 * 0.012);
    b.add(key, g, m || undefined);
  }
}

// hoop puin: brokken metselwerk, losse stenen en beton
export function rubble(b, x, z, y, r, h, n, seed) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.3, d = Math.pow(R(), 0.65) * r * 1.35, big = R() < 0.16, brick = R() < 0.72, top = Math.max(0, h * (1 - (d / r) ** 1.3));
    const s = brick ? (big ? [0.4 + R() * 0.3, 0.2 + R() * 0.15, 0.24] : [0.21, 0.055, 0.1]) : big ? [0.35 + R() * 0.5, 0.12, 0.3 + R() * 0.3] : [0.08 + R() * 0.16, 0.06 + R() * 0.07, 0.08 + R() * 0.12];
    const g = new THREE.BoxGeometry(...s, big ? 2 : 1, 1, big ? 2 : 1);
    if (big || !brick) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + 0.16 * Math.sin(p.getX(k) * 47 + p.getY(k) * 31 + p.getZ(k) * 59 + i); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f); } g.computeVertexNormals(); }
    const loose = top < 0.05;
    g.rotateX((R() - 0.5) * (loose ? 0.1 : 1.7)); g.rotateY(R() * 6.3); g.rotateZ((R() - 0.5) * (loose ? 0.1 : 1.2));
    g.translate(x + Math.cos(a) * d, y + top * (0.55 + R() * 0.5) + s[1] * 0.45, z + Math.sin(a) * d);
    b.add(brick ? (big ? 'brick' : 'steen') : 'concrete', g);
  }
}

const FIRE = new THREE.Vector3(4.7, 0, 3.75);

export function sprayMaterial(lines) {
  return Object.assign(new THREE.MeshStandardMaterial({ map: sprayTex(lines), transparent: true, depthWrite: false, roughness: 0.8 }), { polygonOffset: true, polygonOffsetFactor: -2 });
}

// Ton met brandend hout erin (de vlammen zelf: makeFire)
export function fireBarrel(level, b, colliders, at) {
  const R = rng(15), y = 0.88, r = 0.29, prof = [[r - 0.015, 0], [r, 0.01]]; for (let i = 1; i < 30; i++) { const t = i / 30; prof.push([r + (Math.abs(t - 0.34) < 0.02 || Math.abs(t - 0.67) < 0.02 ? 0.013 : 0) + 0.003 * Math.sin(t * 50), t * y]); } prof.push([r + 0.012, y], [r - 0.012, y], [r - 0.014, 0.45], [0.001, 0.45]);
  b.add('metal', new THREE.LatheGeometry(prof.map(([p, q]) => new THREE.Vector2(p, q)), 28).translate(at.x, 0, at.z));
  for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(0.05, 0.75, 0.035); g.rotateZ((R() - 0.5) * 0.7); g.rotateY(i * 1.1); g.translate(at.x + Math.cos(i * 2) * 0.1, 0.78, at.z + Math.sin(i * 2) * 0.1); b.add('cabinWood', g); }
  colliders.push({ type: 'circle', x: at.x, z: at.z, r: 0.42 });
  level.bakeLights.push({ p: [at.x, 1.3, at.z], c: [16, 6.6, 1.7], g: 0 });
}

// Dingen die in de grote bundel van de straat meegaan (moet vóór b.build)
export function decayStreet(level, b, colliders) {
  const M = level.M;
  const hole = new THREE.MeshStandardMaterial({ map: brokenGlassTex(), alphaTest: 0.35, roughness: 0.5 });
  const soot = new THREE.MeshStandardMaterial({ map: sootTex(), transparent: true, depthWrite: false, roughness: 1 });
  const spray = new THREE.MeshStandardMaterial({ map: sprayTex(['NIET', 'NAAR', 'BINNEN']), transparent: true, depthWrite: false, roughness: 0.8 });
  for (const [k, m] of [['ruitgat', hole], ['roet', soot], ['spuitverf', spray]]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; b.material(k, m, { keepUV: true, castShadow: false }); }
  b.material('steen', scan('flaking', { envMap: level.env, color: 0x8a4c3a, surf: { dirt: 0.9, floor: -9, moss: 0.3 } }), { tile: 0.5, castShadow: false });
  b.material('kabel', new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.8 }), { castShadow: false });
  const quad = (k, x0, x1, y0, y1, z, rot = 0) => b.add(k, new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateZ(rot).translate((x0 + x1) / 2, (y0 + y1) / 2, z));

  // ramen: dichtgetimmerd, ingegooid of uitgebrand
  const bd = (x0, x1, y0, y1, z, s) => boards(b, 'cabinWood', x0, x1, y0, y1, z, s);
  const smash = (x, y, s, z = -0.152) => quad('ruitgat', x - s / 2, x + s / 2, y - s / 2, y + s / 2, z, x * 3 + y);
  const burn = (x0, x1, y1, z = 0.012) => quad('roet', x0 - 0.35, x1 + 0.35, y1 - 0.12, y1 + 1.5, z);
  bd(1.4, 3.0, 0.8, 2.35, 0.0, 3); bd(-2.3, -1.4, 1.2, 2.2, 0.0, 5); // naast de ingang
  bd(5.35, 6.45, 0.75, 2.35, 0.5, 9);
  smash(-2.95, 7.1, 0.75); smash(1.98, 4.5, 0.8); smash(2.7, 7.3, 0.9); smash(0.25, 4.3, 0.6, -0.15); smash(-2.2, 4.2, 0.62);
  smash(5.55, 7.3, 0.8, 0.44); smash(6.4, 4.4, 0.95, 0.44); smash(-7.7, 7.2, 0.7, 0.51);
  burn(1.6, 3.0, 8.1 - 0.9); burn(-3.3, -1.9, 5.25);
  for (const ox of [17.9, 35.8]) {
    bd(ox - 3.3, ox - 1.9, 3.55, 5.25, 0, ox + 1); bd(ox + 1.4, ox + 3, 0.8, 2.35, 0, ox + 2); bd(ox - 8.25, ox - 6.1, 0.8, 2.35, 0.64, ox + 3); bd(ox + 5.35, ox + 6.45, 3.55, 5.25, 0.5, ox + 4);
    smash(ox + 2.0, 4.5, 0.9); smash(ox - 2.9, 7.2, 0.8); smash(ox - 7.4, 4.5, 1, 0.51); smash(ox + 2.6, 7.2, 1); smash(ox - 1.9, 1.7, 0.6);
    burn(ox + 1.6, ox + 3, 5.25); burn(ox - 3.3, ox - 1.9, 8.1 - 1);
  }
  quad('spuitverf', -3.66, -2.36, 0.62, 1.92, 0.014, 0.03);

  // puin tegen de gevel en losgeraakte klinkers
  const pile = (x, z, r, h, n, s, y = 0) => { rubble(b, x, z, y, r, h, n, s); colliders.push({ type: 'circle', x, z, r: r * 0.7 }); };
  pile(9.4, 1.6, 1.25, 0.62, 150, 3, 0.12); pile(-12.6, 1.4, 1.2, 0.6, 130, 4, 0.12); pile(21.5, 1.7, 1.7, 0.85, 170, 5, 0.12); pile(33, 1.5, 1.5, 0.7, 110, 6, 0.12);
  const R = rng(77);
  for (let i = 0; i < 46; i++) { const g = new THREE.BoxGeometry(0.2, 0.065, 0.066), c = i % 3; g.rotateX((R() - 0.5) * 0.5); g.rotateY(R() * 6); g.translate([1.2, -6.8, 8.5][c] + (R() - 0.5) * (2.2 + R() * 4), 0.028, [7.4, 7.7, 5.5][c] + (R() - 0.5) * 1.5); b.add('steen', g); }

  // losgeraakte kabels tussen de daken en de lantaarnpalen
  const cable = (a, c, sag) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]); } b.add('kabel', tube(pts, 0.014, 20, 4, 0.5)); };
  cable([-8.9, 8.5, 0.9], [-6.3, 6.1, 2.5], 0.9); cable([-1.2, 8.5, 0.9], [-6.3, 6.1, 2.5], 1.3); cable([12, 8.5, 0.9], [12, 7.9, 16.6], 2.1); cable([8.8, 8.5, 0.95], [1.3, 8.5, 0.95], 1.7); cable([26, 8.5, 0.9], [34, 7.9, 16.6], 2.4);
  cable([8.8, 8.4, 0.92], [8.9, 0.5, 1.5], 0.0);

  // brandende ton: iemand is hier nog niet lang weg
  {
    fireBarrel(level, b, colliders, FIRE);
    // omgekeerde kratten om op te zitten
    for (let i = 0; i < 4; i++) { const y0 = 0.02 + i * 0.09; for (const [x0, z0, x1, z1] of [[5.55, 3.7, 6.0, 3.715], [5.55, 4.085, 6.0, 4.1], [5.55, 3.7, 5.565, 4.1], [5.985, 3.7, 6.0, 4.1]]) b.box('cabinWood', x0, y0, z0, x1, y0 + 0.075, z1); b.box('cabinWood', 5.55, 0.375, 3.7 + i * 0.103, 6.0, 0.39, 3.79 + i * 0.103); } colliders.push({ type: 'circle', x: 5.78, z: 3.9, r: 0.28 });
  }
}

// Klimop en bladeren buiten, vlammen en vonken
// Lekkages in de woning: x, z, straal, fase van de druppels. Het vlekkenpatroon zit in gi.js.
export const LEAKS = [[-7.35, -1.25, 1.25, 0.1], [-6.35, -6.25, 1.15, 0.45], [-2.1, -5.2, 0.8, 0.7], [-4.15, -7.5, 0.95, 0.25], [-3.95, -1.55, 0.95, 0.85], [-1.75, -7.45, 0.95, 0.6], [-5.55, -3.55, 0.6, 0.35], [-4.35, -3.9, 0.6, 0.95]];

// Klimop, varens, gras en druppels binnen. P = PropSets per kamergroep, rooms = de groepen zelf.
export function growInside({ F, C, rooms, b, doors = [] }) {
  LEAKS.forEach((l, i) => giUniforms.uLeak.value[i].set(...l));
  const fw = new Flora(21), fr = new Flora(22), R = rng(5);
  // geen klimop waar een deur doorheen draait
  fr.free = fw.free = (x, y, z) => y < F + 2.15 && doors.some((d) => d.sweeps(x, z, 0.2));
  // muur = frame met lokale x langs de muur, y omhoog, z de kamer in
  const wallX = (x, nx) => frame([x, F, 0], [0, 0, -nx], [0, 1, 0]), wallZ = (z, nz) => frame([0, F, z], [nz, 0, 0], [0, 1, 0]);
  const ceil = (x, z, dx, dz) => frame([x, C - 0.01, z], [dz, 0, -dx], [dx, 0, dz]); // langs het plafond in richting (dx, dz)
  const s = 0.34, st = 0.15;
  // woonkamer: door het kapotte raam naar binnen, langs de linkermuur en over het plafond
  fw.climb(wallX(-8.58, 1), [[0.1, 0], [-0.15, 0.7], [0.55, 0]], { up: 2.6, width: 0.7, size: s, steps: st });
  fw.climb(ceil(-8.3, 0.1, 0.25, -1), [[0, 0], [-0.3, 0]], { up: 2.2, width: 0.6, size: 0.32, steps: st });
  fw.climb(wallZ(0.33, -1), [[8.35, 0.2]], { up: 2.6, width: 0.12, size: 0.3, steps: st });
  fw.climb(wallX(-5.04, -1), [[-3.4 + 0.1, 0]], { up: 0.5, width: 0.2, size: 0.2, steps: st });
  fw.hang(frame([0, C - 0.02, -1.05], [1, 0, 0], [0, 1, 0]), -7.75, -7.0, { len: 0.75, step: 0.24 });
  // eetkamer: vanaf de balkondeur en het achterraam
  fr.climb(wallZ(-8.53, 1), [[-7.36, 0], [-8.5, 0], [-5.5, 0]], { up: 2.9, width: 0.13, size: s, steps: st });
  fr.climb(wallX(-8.58, 1), [[8.4, 0], [7.9, 0]], { up: 2.8, width: 0.6, size: s, steps: st });
  fr.climb(ceil(-8.2, -8.45, 0.35, 1), [[0, 0], [0.5, 0], [-1.6, 0]], { up: 2.1, width: 0.5, size: 0.34, steps: st });
  fr.climb(wallX(-5.4, -1), [[-8.4, 0]], { up: 2.7, width: 0.35, size: 0.3, steps: st });
  // slaapkamers, keuken, hal en badkamer
  fr.climb(wallZ(-0.36, -1), [[3.5, 0], [1.76, 0.2], [4.6, 0]], { up: 2.8, width: 0.16, size: s, steps: st });
  fr.climb(ceil(-2.9, -0.45, -0.2, -1), [[0, 0], [0.5, 0]], { up: 1.6, width: 0.5, size: 0.32, steps: st });
  fr.climb(wallZ(-8.52, 1), [[-4.95, 0], [-3.95, 0], [-3.4, 0.9]], { up: 2.7, width: 0.12, size: 0.3, steps: st });
  fr.climb(ceil(-3.7, -8.45, 0, 1), [[0, 0]], { up: 1.3, width: 0.4, size: 0.3, steps: st });
  fr.climb(wallX(-1.0, -1), [[-8.3, 0]], { up: 2.8, width: 0.4, size: s, steps: st });
  fr.climb(wallZ(-5.8, 1), [[-1.25, 0]], { up: 2.5, width: 0.3, size: 0.28, steps: st });
  fr.climb(wallZ(-9.95, 1), [[-1.35, 0], [-2.75, 0.9]], { up: 2.0, width: 0.25, size: 0.28, steps: st });
  // balkon: borstwering helemaal begroeid
  fr.climb(frame([0, F, -9.95], [1, 0, 0], [0, 1, 0]), [[-8.4, 0], [-7.2, 0], [-6.1, 0], [-4.4, 0]], { up: 1.3, width: 0.6, size: 0.4, steps: 0.18 });
  fr.hang(frame([0, C + 0.3, -10.2], [1, 0, 0], [0, 1, 0]), -8.9, -4, { len: 1.1, step: 0.35 });
  // bladeren op de vloer
  fr.litter(-7.6, -7.6, F, 0.9, 9, 0.5).litter(-4.4, -8.0, F, 0.5, 4, 0.4).litter(-3.95, -1.1, F, 0.45, 6, 0.45).litter(-2.0, -5.4, F, 0.5, 4, 0.4).litter(-6.5, -9.4, F, 1.3, 10, 0.5);
  fw.litter(-7.6, -0.6, F, 0.8, 7, 0.45);
  fw.build(rooms.woon.group); fr.build(rooms.rest.group);
  // varens en gras in de natte hoeken en uit de kieren
  const at = (x, z, sc) => new THREE.Matrix4().makeRotationY(x * 5 + z).scale(new THREE.Vector3(sc, sc, sc)).setPosition(x, F, z);
  const fern = (set, x, z, sc, k) => set.add('fern_02', at(x, z, sc), { center: true, only: new RegExp(`02_${'abcd'[k]}\\b`) });
  fern(rooms.woon.props, -8.3, -1.75, 0.75, 0); fern(rooms.woon.props, -7.95, 0.05, 0.6, 1);
  fern(rooms.rest.props, -5.65, -8.2, 0.7, 2); fern(rooms.rest.props, -8.25, -7.0, 0.8, 3); fern(rooms.rest.props, -1.25, -8.2, 0.7, 0); fern(rooms.rest.props, -4.9, -9.7, 0.8, 1); fern(rooms.rest.props, -3.75, -0.62, 0.5, 2); fern(rooms.rest.props, -1.25, -9.75, 0.5, 3);
  const spots = { woon: [], rest: [] };
  for (const [x, z, , ] of LEAKS) for (let i = 0; i < 7; i++) { const a = R() * 6.28, d = 0.45 + R() * 0.4; spots[z > -4.5 && x < -5 ? 'woon' : 'rest'].push([x + Math.cos(a) * d, F - 0.004, z + Math.sin(a) * d * 0.8, 0.25 + R() * 0.35]); }
  for (let i = 0; i < 26; i++) spots.rest.push([-8.6 + R() * 4.6, F - 0.004, R() < 0.5 ? -9.9 + R() * 0.1 : -8.95 - R() * 0.08, 0.4 + R() * 0.7]);
  for (let i = 0; i < 9; i++) spots.woon.push([-8.55 + R() * 0.12, F - 0.004, 0.2 - R() * 3.2, 0.35 + R() * 0.4]);
  // geen gras dat door een muur steekt of onder een draaiende deur staat
  for (const k of ['woon', 'rest']) spots[k] = spots[k].filter(([x, , z]) => !doors.some((d) => d.sweeps(x, z, 0.12)));
  grass(rooms.woon.group, spots.woon.filter(([x, , z]) => x > -8.6 && x < -5.1 && z < 0.3 && z > -4.3), 3);
  grass(rooms.rest.group, spots.rest.filter(([x, , z]) => (x > -8.6 && x < -5.45 && z < -5.4) || (x > -5.2 && x < -3.35 && z < -6.1) || (x > -3.1 && x < -1.05 && z < -6.1) || (x > -4.8 && x < -1.75 && z > -2.6 && z < -0.4) || (x > -2.35 && x < -1.05 && z < -4.35 && z > -5.75) || (x > -4.8 && x < -3.95 && z < -2.95)), 4);
  // losgekomen plafond: gat met latten, afhangende lappen en brokken op de vloer
  const flap = (x, z, w, len, ang, ry) => { const g = new THREE.PlaneGeometry(w, len, 5, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / len, u = p.getX(i) / w, c = ang * t; p.setXYZ(i, p.getX(i) * (1 - 0.35 * t * (0.6 + 0.4 * Math.sin(u * 9 + x))), -Math.sin(c) * len * t * 0.8 - 0.006, len * t * Math.cos(c * 0.8) + 0.02 * Math.sin(u * 7)); } g.computeVertexNormals(); g.rotateY(ry); g.translate(x, C, z); b.add('vault', g); };
  LEAKS.forEach(([x, z, r], i) => {
    const h = r * (i === 0 ? 0 : 0.3);
    if (h) {
      const sh = new THREE.Shape(); for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283, q = h * (0.65 + R() * 0.6); sh[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, z + Math.sin(a) * q); }
      const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2); g.translate(0, C - 0.004, 0); b.add('hole', g);
      for (let k = -2; k <= 2; k++) { const lg = new THREE.BoxGeometry(0.028, 0.012, h * 2 * Math.sqrt(Math.max(0.1, 1 - (k / 2.6) ** 2))); lg.translate(x + k * h * 0.4, C - 0.008, z); b.add('lath', lg); }
      for (let k = 0; k < 14; k++) { const w = 0.03 + R() * 0.12, g2 = new THREE.BoxGeometry(w, 0.018, w * (0.5 + R())); g2.rotateY(R() * 3); g2.rotateX((R() - 0.5) * 0.3); g2.translate(x + (R() - 0.5) * r, F + 0.014, z + (R() - 0.5) * r); b.add('rubble', g2); }
    }
    const e = h || 0.5; for (let k = 0; k < 3; k++) { const a = R() * 6.28; flap(x + Math.sin(a) * e * 0.95, z + Math.cos(a) * e * 0.95, 0.16 + R() * 0.2, 0.18 + R() * 0.22, 0.9 + R() * 0.7, a + Math.PI); }
  });
  // vallende druppels: dunne streepjes, precies op tijd met de kringen in de plas
  const n = LEAKS.length, pos = new Float32Array(n * 18), ph = new Float32Array(n * 6);
  LEAKS.forEach(([x, z, , w], i) => { const Q = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]; for (let k = 0; k < 6; k++) { pos.set([x + Q[k][0] * 0.0035, Q[k][1], z], (i * 6 + k) * 3); ph[i * 6 + k] = w; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('fase', new THREE.BufferAttribute(ph, 1));
  const drops = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uT: giUniforms.uGiTime },
    vertexShader: `attribute float fase; uniform float uT; void main(){ float t = (1.0 - fract(uT / 2.6 + fase)) * 2.6; float d = max(0.0, ${(C - F - 0.02).toFixed(2)} - 4.9 * pow(max(0.0, ${Math.sqrt((C - F - 0.02) / 4.9).toFixed(3)} - t), 2.0));
      vec3 p = vec3(position.x, ${F.toFixed(3)} + d + position.y * (t < ${Math.sqrt((C - F - 0.02) / 4.9).toFixed(3)} ? 0.07 : 0.012), position.z); vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(0.55, 0.5, 0.42, 0.55); }`,
  }));
  drops.frustumCulled = false; drops.userData.noBake = true; rooms.rest.group.add(drops);
}

export function growStreet(level, parent) {
  const f = new Flora(4), wall = frame([0, 0.12, 0.02], [1, 0, 0], [0, 1, 0]);
  const windows = [[-3.4, -1.85, 3.4, 5.2], [-3.4, -1.85, 6.3, 8.1], [-0.95, 0.95, 0, 5.4], [-4.65, -3.65, 0, 2.1], [1.3, 3.05, 0.9, 2.2], [-3.7, -2.3, 0.4, 1.9]];
  const free = (x, y) => windows.some(([a, c, d, e]) => x > a && x < c && y > d && y < e) || y > 8.2;
  f.climb(wall, [[-5.2, 0], [-5.0, 0], [-3.4, 0], [-4.9, 2.4]], { up: 7.4, width: 1.3, size: 0.66, skip: free });
  f.climb(wall, [[1.2, 0], [1.35, 0], [3.2, 0], [3.3, 0]], { up: 7.6, width: 1.1, size: 0.66, skip: free });
  // de erker rechts is bijna helemaal dichtgegroeid
  f.climb(frame([0, 0.12, 0.54], [1, 0, 0], [0, 1, 0]), [[5.0, 0], [6.2, 0], [6.9, 0]], { up: 6.5, width: 0.8, size: 0.7 });
  f.climb(wall, [[7.6, 0], [8.2, 0], [8.7, 0]], { up: 8, width: 1.1, size: 0.72, skip: (x, y) => y > 8.3 });
  // linkerhoek en de nieuwbouw ernaast
  f.climb(frame([0, 0.12, 0.66], [1, 0, 0], [0, 1, 0]), [[-8.8, 0]], { up: 6, width: 0.45, size: 0.55 });
  f.climb(frame([0, 0.12, -0.26], [1, 0, 0], [0, 1, 0]), [[-10.2, 0], [-13, 0], [-14.4, 0], [-19, 0], [-24, 0], [-25.2, 0]], { up: 9, width: 1.8, size: 1.0, steps: 0.42 });
  for (const ox of [17.9, 35.8]) f.climb(wall, [[ox - 5, 0], [ox + 3.4, 0], [ox + 7.9, 0], [ox + 8.6, 0]], { up: 8, width: 1.7, size: 1.05, steps: 0.42, skip: (x, y) => y > 8.3 });
  // slierten vanaf de goot, het portiek en de balkons
  const edge = (y, z) => frame([0, y, z], [1, 0, 0], [0, 1, 0]);
  f.hang(edge(8.75, 1.06), -5.4, -3.2, { len: 1.5 }).hang(edge(8.75, 1.06), 0.6, 9, { len: 1.7, step: 0.45 }).hang(edge(8.75, 1.06), 13, 30, { len: 2, step: 1.1 });
  f.hang(edge(3.08, 0.43), -1.25, 1.3, { len: 0.62, step: 0.42 });
  for (let x = -12; x > -36; x -= 5) f.hang(edge(6.3, 1.12), x - 1.4, x + 1.4, { len: 1.7, step: 0.5 }).hang(edge(10.3, 1.12), x - 1.4, x + 1.4, { len: 1.5, step: 0.7 });
  // lantaarnpaal, verkeersbord en bomen
  const pole = (x, z, y0, up, r, s) => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; f.climb(frame([x + Math.sin(a) * r, y0, z + Math.cos(a) * r], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0]), [[0, 0]], { up: up * (0.6 + 0.2 * k), width: 0.1, size: s, steps: 0.2 }); } };
  pole(-6.3, 2.6, 0.12, 2.4, 0.06, 0.32); pole(3.7, 2.7, 0.12, 1.3, 0.03, 0.26);
  for (const [x, z] of level.nearTrees || []) if (Math.abs(x) < 24) pole(x, z, 0.1, 3.4, 0.2, 0.5);
  // brug: balans en leuning
  f.hang(frame([0, 7.3, 18.9], [1, 0, 0], [0, 1, 0]), -6, 1, { len: 2.2, step: 0.5 });
  for (const x of [-5.8, 0.8]) f.hang(frame([x, 1.2, 0], [0, 0, x < -2 ? 1 : -1], [0, 1, 0]), x < -2 ? 17 : -25, x < -2 ? 25 : -17, { len: 0.8, step: 0.6 });
  // dorre bladeren: in de goot, op hopen en verspreid
  for (const [x, z, y, r, n, s] of [[-5.2, 2.0, 0.12, 0.9, 6, 0.7], [-1.9, 1.6, 0.12, 0.7, 4, 0.6], [2.4, 1.0, 0.12, 1.0, 6, 0.7], [0, 1.55, 0.12, 0.7, 3, 0.5], [7, 1.3, 0.12, 1.4, 7, 0.8], [-3.5, 8.0, 0, 1.2, 6, 0.7], [3, 8.0, 0, 1.6, 7, 0.8], [-10, 8.0, 0, 2, 8, 0.9], [-7.5, 3.1, 0, 1.4, 6, 0.7], [1, 3.1, 0, 1.6, 7, 0.7], [9, 3.2, 0, 1.6, 7, 0.8], [-3, 5.8, 0, 3.2, 7, 0.6], [6, 6, 0, 3.4, 7, 0.6], [-12, 5.5, 0, 3, 7, 0.8], [0, 13.5, 0, 5, 12, 0.9]]) f.litter(x, z, y, r, n, s);
  for (let x = -22; x < 26; x += 2.1) f.litter(x, 9.4, 0.1, 0.9, 2, 0.95);
  for (const [x, z, r] of [[-10.6, 0.2, 0.7], [-14.9, 0.1, 0.8], [8.3, 0.5, 0.5], [11.4, 0.4, 0.7], [-8.4, 9.5, 0.6], [4.4, 9.8, 0.5], [15.6, 0.5, 0.9], [-21, 0.2, 0.9], [13.4, 9.5, 0.8], [-18, 9.6, 0.7], [-2.75, 0.2, 0.32], [2.2, 0.25, 0.36], [24.5, 0.6, 1]]) f.bush(x, 0.1, z, r);
  // gras langs de randen, in de voegen en hoog in de berm
  const G = [], g = f.R;
  for (let i = 0; i < 90; i++) { const x = -15 + g() * 34; if (Math.abs(x) > 1.35 || i % 2) G.push([x, 0.115, i % 2 ? 2.57 + g() * 0.05 : x < -5.4 ? 0.7 + g() * 0.1 : 0.05 + g() * 0.1, 0.5 + g() * 0.7]); }
  for (let i = 0; i < 80; i++) G.push([-16 + g() * 36, -0.004, i % 2 ? 8.25 - g() * 0.1 : 2.79 + g() * 0.08, 0.4 + g() * 0.6]);
  for (let i = 0; i < 330; i++) G.push([-22 + g() * 46, 0.09, 8.5 + g() * 1.8, 0.7 + g() * 1.1]);
  for (let i = 0; i < 60; i++) { const k = Math.floor(g() * 5), c = [[-1.5, 7.3], [-6.5, 4.2], [7.5, 7.2], [2.5, 4.6], [-11, 6.8]][k]; G.push([c[0] + (g() - 0.5) * 1.8, -0.006, c[1] + (g() - 0.5) * 1.1, 0.25 + g() * 0.45]); }
  for (let i = 0; i < 26; i++) G.push([-12 + g() * 26, -0.004, 10.62 + g() * 0.1, 0.4 + g() * 0.6]);
  level.grassStreet = grass(parent, G, 9, true);
  level.ivy = f.build(parent);

  return makeFire(parent, FIRE);
}

// Vlammen en vonken boven een ton
export function makeFire(parent, at) {
  const fire = new THREE.Group(); fire.position.set(at.x, 0.7, at.z);
  const flame = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uNoise: giUniforms.uNoise, uT: giUniforms.uGiTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec3 c = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; vec3 d = cameraPosition - c; vec3 r = normalize(vec3(d.z, 0.0, -d.x));
      vec3 p = c + r * position.x + vec3(0.0, position.y, 0.0) + normalize(vec3(d.x, 0.0, d.z)) * 0.12; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uT; varying vec2 vUv; void main(){
      vec2 u = vUv; float n = texture2D(uNoise, vec2(u.x * 0.32, u.y * 0.34 - uT * 0.55)).r * 0.6 + texture2D(uNoise, vec2(u.x * 0.8 + 0.3, u.y * 0.7 - uT * 0.95)).g * 0.4;
      float x = (u.x - 0.5) * 2.0 + (n - 0.5) * 1.1 * u.y;
      float w = 0.62 * (1.0 - u.y * 0.75) * smoothstep(0.0, 0.10, u.y + 0.06);
      float b = smoothstep(w, w * 0.15, abs(x)) * smoothstep(1.0, 0.2, u.y + (0.62 - n) * 1.25);
      vec3 c = mix(vec3(1.2, 0.16, 0.01), vec3(5.0, 1.9, 0.32), smoothstep(0.15, 0.8, b)); c = mix(c, vec3(8.0, 4.6, 1.5), smoothstep(0.75, 1.0, b) * (1.0 - u.y));
      gl_FragColor = vec4(c * b * 0.62, 1.0); }`,
  });
  const fg = new THREE.PlaneGeometry(0.95, 1.25); fg.translate(0, 0.6, 0);
  const fm = new THREE.Mesh(fg, flame); fm.frustumCulled = false; fm.renderOrder = 3; fire.add(fm);
  const N = 34, seed = new Float32Array(N * 3), R = rng(3); for (let i = 0; i < N * 3; i++) seed[i] = R();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: giUniforms.uGiTime },
    vertexShader: `uniform float uT; varying float vA; void main(){ float t = fract(uT * (0.16 + position.y * 0.22) + position.x); float a = position.z * 6.28;
      vec3 p = vec3(cos(a) * (0.12 + t * 0.5), 0.35 + t * 3.0, sin(a) * (0.12 + t * 0.5)); p.x += sin(uT * 2.1 + a * 3.0) * 0.16 * t + t * t * 0.7; p.z += cos(uT * 1.7 + a * 5.0) * 0.16 * t;
      vA = (1.0 - t) * smoothstep(0.0, 0.06, t) * step(0.35, fract(position.y * 7.0 + uT * 0.07)); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(17.0 / -v.z, 1.5, 6.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(6.0, 2.0, 0.4) * vA * smoothstep(0.5, 0.1, d), 1.0); }`,
  }));
  sparks.frustumCulled = false; fire.add(sparks);
  parent.add(fire);
  return { pos: at.clone().setY(1.45) };
}
