// Massa aan veren: zes richtingen (x, y, z in meters; kantelen, draaien, rollen in radialen).
// De veren zijn net niet helemaal gedempt, daardoor veert en zwaait een zwaar voorwerp zichtbaar na.
const FREQ = [12, 12, 14, 10, 9.5, 9], DAMP = [0.62, 0.6, 0.7, 0.55, 0.58, 0.55];
const LIMIT = [0.09, 0.09, 0.16, 0.5, 0.32, 0.5]; // hoe ver het van zijn doel af mag slingeren door duwtjes

export class Heft {
  constructor(start) { this.x = [...start]; this.v = [0, 0, 0, 0, 0, 0]; }
  // stoot: verandert de snelheid
  push(...d) { for (let i = 0; i < 6; i++) this.v[i] += d[i]; }
  // verschuiving: het lichaam beweegt, het voorwerp blijft achter
  shift(...d) { for (let i = 0; i < 6; i++) this.x[i] += d[i]; }
  step(dt, goal, stiff = 1) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < 6; i++) {
      const w = FREQ[i] * stiff, c = 2 * DAMP[i] * w; let x = this.x[i], v = this.v[i];
      for (let k = 0; k < n; k++) {
        const e = x - goal[i], over = Math.max(0, Math.abs(e) - LIMIT[i]) * Math.sign(e);
        v += (-w * w * (e + over * 0.5) - c * v) * h; x += v * h;
      }
      this.x[i] = x; this.v[i] = v;
    }
  }
}
