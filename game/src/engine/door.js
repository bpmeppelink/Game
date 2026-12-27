import * as THREE from 'three';
import { Batch } from './batch.js';

// Schuin lijstwerk rond een verdiept paneel, aan beide kanten van de deur: van de stijl (x = xo) naar het paneel (x = xi).
export function moulding(z0, y0, z1, y1, xo, xi, w = 0.016) {
  const pos = [], O = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], c = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const s of [1, -1]) for (const [a, b, xa, xb] of [[0, 0.35, xo, xo - (xo - xi) * 0.12], [0.35, 1, xo - (xo - xi) * 0.4, xi]]) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, P = (k, t, x) => [s * x, O[k][1] + c[k][1] * w * t, O[k][0] + c[k][0] * w * t];
    const A = P(i, a, xa), B = P(j, a, xa), C = P(j, b, xb), D = P(i, b, xb), q = s > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
    for (const v of q) pos.push(...v);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// Draaiend deurblad als botsvorm: een lijnstuk van scharnier naar slot, in elke stand.
// Verwacht this.pivot, this.width, this.base en this.openSign.
const LEAF = 0.17; // afstand die de speler tot het blad houdt: het camerabeeld komt er dan nooit doorheen
export class DoorLeaf {
  constructor(o = {}) { this.type = 'door'; Object.assign(this, o); }

  // Afstand van p tot het blad, en de richting ervandaan
  near(p) {
    const h = this.pivot.position, a = this.pivot.rotation.y, ex = Math.sin(a), ez = Math.cos(a);
    const s = Math.max(0, Math.min(this.width, (p.x - h.x) * ex + (p.z - h.z) * ez));
    const x = p.x - h.x - ex * s, z = p.z - h.z - ez * s;
    return { x, z, d: Math.hypot(x, z) };
  }

  overlap(p) { return Math.max(0, LEAF - this.near(p).d); }

  // Duw p van het blad af
  push(p) {
    const n = this.near(p);
    if (n.d >= LEAF || n.d < 1e-5) return false;
    p.x += (n.x / n.d) * (LEAF - n.d); p.z += (n.z / n.d) * (LEAF - n.d);
    return true;
  }

  // Staat p aan de kant waar de deur vandaan draait bij het opengaan?
  behind(p) {
    const h = this.pivot.position, a = this.pivot.rotation.y;
    return -this.openSign * ((p.x - h.x) * Math.cos(a) - (p.z - h.z) * Math.sin(a)) < 0;
  }

  // Afstand langs een kijkstraal tot het deurblad (of Infinity); de hoogte doet er niet toe.
  hit(o, d) {
    const p = this.pivot.position, a = this.pivot.rotation.y;
    const ex = Math.sin(a), ez = Math.cos(a);
    const det = d.x * ez - d.z * ex;
    if (Math.abs(det) < 1e-4) return Infinity;
    const x = p.x - o.x, z = p.z - o.z;
    const t = (x * ez - z * ex) / det, s = (x * d.z - z * d.x) / det;
    return t > 0 && s > 0 && s < this.width ? t : Infinity;
  }
}

// Scharnierende deur. Werkt voor elke level: geef scharnierpunt, eindpunt en materialen mee.
// style: 'panel' (matglas bovenin, liggende panelen, jaren-30) | 'glass' (suitedeur met ruitjes) | 'glassTop' (matglas boven)
export class Door extends DoorLeaf {
  constructor({ hinge, end, y = 0, height = 2.05, thickness = 0.04, wood, glass, knob, style = 'panel', openSign = 1, openAngle = 1.6, angle = 0, creak = 0.6 }) {
    super();
    this.openSign = openSign;
    this.openAngle = openAngle;
    this.angle = angle; // huidige stand (0 = dicht)
    this.target = angle;
    this.creak = creak;
    const dx = end[0] - hinge[0], dz = end[1] - hinge[1];
    const W = Math.hypot(dx, dz);
    this.width = W;
    this.base = Math.atan2(dx, dz); // lokale +z wijst van scharnier naar slot
    this.pivot = new THREE.Group();
    this.pivot.position.set(hinge[0], y, hinge[1]);
    const leaf = new THREE.Group();
    this.pivot.add(leaf);
    const T = thickness;
    const b = new Batch({ bevel: 0.004 });
    b.material('wood', wood, { tile: 0.9, grain: 'v' }); b.material('glass', glass, { tile: 0.12, castShadow: false }); if (knob) b.material('knob', knob);
    const box = (z0, y0, z1, y1, th, k = 'wood', x = 0) => b.box(k, x - th / 2, y0, z0, x + th / 2, y1, z1);
    const H = height, s = 0.105, base = s * 1.7; // stijlbreedte, onderregel
    box(0.005, 0.006, s, H, T); box(W - s, 0.006, W - 0.005, H, T);
    box(s, 0.006, W - s, base, T - 0.002); box(s, H - s, W - s, H, T - 0.002);
    // paneel met een smal lijstje eromheen
    const panel = (y0, y1) => {
      box(s, y0, W - s, y1, T * 0.42);
      b.add('wood', moulding(s, y0, W - s, y1, T / 2, T * 0.21, 0.02));
    };
    if (style === 'panel') {
      const gy = H - s - 0.24, n = 4, gap = 0.075, ph = (gy - gap - base - gap * (n - 1)) / n;
      box(s, gy, W - s, H - s, 0.008, 'glass'); box(s, gy - gap, W - s, gy, T - 0.002);
      for (let i = 0; i < n; i++) { const a = base + i * (ph + gap); panel(a, a + ph); if (i < n - 1) box(s, a + ph, W - s, a + ph + gap, T - 0.002); }
    } else if (style === 'glassTop') {
      panel(base, 0.95); box(s, 0.95, W - s, 1.05, T - 0.002); box(s, 1.05, W - s, H - s, 0.008, 'glass');
    } else {
      // suitedeur: smalle stijlen, een kolom ruitjes in een raster
      panel(base, 0.55); box(s, 0.55, W - s, 0.62, T - 0.002);
      const rows = 5, y0 = 0.62, y1 = H - s;
      for (let r = 1; r < rows; r++) box(s, y0 + ((y1 - y0) * r) / rows - 0.012, W - s, y0 + ((y1 - y0) * r) / rows + 0.012, T * 0.8);
      box(s, y0, W - s, y1, 0.006, 'glass');
    }
    if (knob) for (const x of [-1, 1]) {
      b.box('knob', Math.min(x * T / 2, x * (T / 2 + 0.006)), 0.93, W - 0.07, Math.max(x * T / 2, x * (T / 2 + 0.006)), 1.1, W - 0.035);
      const q = (px, y, z) => new THREE.Vector3(x * (T / 2 + px), y, W - z);
      b.add('knob', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([q(0, 1.04, 0.052), q(0.045, 1.04, 0.052), q(0.05, 1.04, 0.07), q(0.046, 1.032, 0.17)], false, 'catmullrom', 0.1), 14, 0.0075, 8));
    }
    if (knob) for (const x of [-1, 1]) { // sleutelgat en scharnieren
      b.add('knob', new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 12).rotateZ(Math.PI / 2).translate(x * (T / 2 + 0.007), 0.975, W - 0.052)); b.add('knob', new THREE.BoxGeometry(0.003, 0.012, 0.004).translate(x * (T / 2 + 0.007), 0.967, W - 0.052));
      for (const y of [0.25, H - 0.25]) { b.box('knob', x * T / 2 - 0.0015, y - 0.045, 0.004, x * T / 2 + 0.0015, y + 0.045, 0.026); for (const k of [-0.03, 0, 0.03]) b.add('knob', new THREE.SphereGeometry(0.0032, 8, 6).translate(x * (T / 2 + 0.002), y + k, 0.017)); }
    }
    for (const y of [0.25, H - 0.25]) b.add('wood', new THREE.CylinderGeometry(0.008, 0.008, 0.1, 10).translate(T / 2, y, 0.002));
    this.meshes = Object.values(b.build(leaf));
    for (const m of this.meshes) m.userData.noBake = true;
    this._apply();
  }

  _apply() {
    this.pivot.rotation.y = this.base - this.openSign * this.angle;
  }

  // Ligt (x, z) in het stuk vloer waar de deur overheen draait?
  sweeps(x, z, pad = 0.1) {
    const h = this.pivot.position, dx = x - h.x, dz = z - h.z, r = Math.hypot(dx, dz);
    if (r > this.width + pad) return false;
    const a = this.openSign * (this.base - Math.atan2(dx, dz)), t = Math.atan2(Math.sin(a), Math.cos(a)), m = pad / Math.max(r, pad);
    return t > -m && t < this.openAngle + m;
  }

  // een deur op een kier gaat bij een tik eerst verder open
  get isOpen() { return this.target > this.openAngle - 0.4; }

  toggle() {
    this.target = this.isOpen ? 0 : this.openAngle;
  }

  update(dt) {
    if (Math.abs(this.target - this.angle) < 0.001) return false;
    const speed = 1.3;
    const d = this.target - this.angle;
    this.angle += Math.sign(d) * Math.min(Math.abs(d), dt * speed * (0.4 + Math.min(1, Math.abs(d))));
    this._apply();
    return true;
  }
}
