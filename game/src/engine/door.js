import * as THREE from 'three';
import { worldUV } from './textures.js';

// Scharnierende deur. Werkt voor elke level: geef scharnierpunt, eindpunt en materialen mee.
// style: 'panel' (vijf liggende panelen, jaren-30) | 'glass' (suitedeur met ruitjes) | 'glassTop' (matglas boven)
export class Door {
  constructor({ hinge, end, y = 0, height = 2.05, thickness = 0.04, wood, glass, knob, style = 'panel', openSign = 1, openAngle = 1.6, angle = 0, creak = 0.6 }) {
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
    this.meshes = [];

    const T = thickness;
    const add = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      leaf.add(m);
      this.meshes.push(m);
      return m;
    };
    const box = (z0, y0, z1, y1, th, mat, x = 0) => {
      const g = new THREE.BoxGeometry(th, y1 - y0, z1 - z0);
      g.translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
      worldUV(g, 0.9);
      return add(g, mat);
    };
    const H = height, s = 0.11; // stijl-breedte
    box(0.005, 0, W - 0.005, s * 1.2, T, wood);
    box(0.005, H - s, W - 0.005, H, T, wood);
    box(0.005, 0, s, H, T, wood);
    box(W - s, 0, W - 0.005, H, T, wood);
    if (style === 'panel') {
      // vijf liggende panelen met regels ertussen
      const top = H - s, bot = s * 1.2, n = 5, gap = 0.06;
      const ph = (top - bot - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const a = bot + i * (ph + gap);
        box(s, a, W - s, a + ph, T * 0.45, wood);
        if (i < n - 1) box(s, a + ph, W - s, a + ph + gap, T, wood);
      }
    } else if (style === 'glassTop') {
      box(s, s * 1.2, W - s, 1.05, T * 0.45, wood);
      box(s, 1.05, W - s, 1.15, T, wood);
      box(s, 1.15, W - s, H - s, 0.012, glass);
    } else {
      // suitedeur: smalle stijlen, ruitjes in een raster
      box(s, s * 1.2, W - s, 0.6, T * 0.45, wood);
      const rows = 4, y0 = 0.6, y1 = H - s;
      for (let r = 1; r < rows; r++) box(s, y0 + ((y1 - y0) * r) / rows - 0.015, W - s, y0 + ((y1 - y0) * r) / rows + 0.015, T, wood);
      box(W / 2 - 0.015, y0, W / 2 + 0.015, y1, T, wood);
      box(s, y0, W - s, y1, 0.01, glass);
    }
    if (knob) {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), knob);
      k.rotation.z = Math.PI / 2;
      k.position.set(0, 1.0, W - 0.08);
      leaf.add(k);
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.13), knob);
      h1.position.set(T / 2 + 0.05, 1.0, W - 0.13);
      const h2 = h1.clone(); h2.position.x = -h1.position.x;
      leaf.add(h1, h2);
    }
    this._apply();
  }

  _apply() {
    this.pivot.rotation.y = this.base - this.openSign * this.angle;
  }

  get isOpen() { return this.target > 0.3; }

  toggle() {
    this.target = this.isOpen ? 0 : this.openAngle;
  }

  // Botsvorm zolang de deur (bijna) dicht is.
  collider() {
    if (this.angle > 0.35) return null;
    const p = this.pivot.position;
    const ex = p.x + Math.sin(this.pivot.rotation.y) * this.width;
    const ez = p.z + Math.cos(this.pivot.rotation.y) * this.width;
    return { type: 'box', minX: Math.min(p.x, ex) - 0.04, maxX: Math.max(p.x, ex) + 0.04, minZ: Math.min(p.z, ez) - 0.04, maxZ: Math.max(p.z, ez) + 0.04 };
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
