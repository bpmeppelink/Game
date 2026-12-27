// Looproutes voor zombies. Eén raster met wat vrij is, en daarop het aantal stappen tot de speler. Alle
// zombies lezen datzelfde raster, dus het zoeken kost niet meer als er meer zombies zijn. Het rekenwerk
// gaat in kleine stukjes per frame; zolang het nieuwe veld nog niet af is, lopen ze op het vorige.
const FAR = 65535, PUSH = 15, RING = 32; // PUSH: zoveel extra stappen kost een vakje met een open deur, dus liever eromheen

export class Nav {
  // box: { minX, maxX, minZ, maxZ }; free(x, z): kan een zombie hier staan (alleen vaste dingen);
  // moving(x, z): staat er iets in de weg dat kan veranderen, zoals een open deur; signature(): verandert als dat verandert
  // reach: zo ver van de speler wordt gezocht (meters)
  constructor(box, cell, free, { moving = null, signature = null, reach = 30, budget = 2500 } = {}) {
    Object.assign(this, { x0: box.minX, z0: box.minZ, cell, moving, signature, budget });
    this.W = Math.ceil((box.maxX - box.minX) / cell); this.H = Math.ceil((box.maxZ - box.minZ) / cell);
    const n = this.W * this.H;
    this.wall = new Uint8Array(n); this.now = this.wall;
    for (let k = 0; k < n; k++) this.wall[k] = free(this.cx(k), this.cz(k)) ? 0 : 1;
    this.dist = new Uint16Array(n).fill(FAR); this.next = new Uint16Array(n).fill(FAR);
    this.limit = Math.round(reach / cell) * 2;
    this.goal = -1; this.ready = false; this.job = null;
  }

  cx(k) { return this.x0 + (k % this.W + 0.5) * this.cell; }
  cz(k) { return this.z0 + (Math.floor(k / this.W) + 0.5) * this.cell; }
  at(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell); return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i; }

  // dichtstbijzijnde vrije vakje
  snap(x, z, max = 6) {
    const k = this.at(x, z); if (k >= 0 && !this.now[k]) return k;
    let best = -1, bd = 1e9; const i0 = Math.floor((x - this.x0) / this.cell), j0 = Math.floor((z - this.z0) / this.cell);
    for (let j = Math.max(0, j0 - max); j <= Math.min(this.H - 1, j0 + max); j++) for (let i = Math.max(0, i0 - max); i <= Math.min(this.W - 1, i0 + max); i++) {
      const q = j * this.W + i, d = (i - i0) ** 2 + (j - j0) ** 2; if (!this.now[q] && d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // Elke frame één keer: rekent een stukje verder aan het veld naar (x, z)
  update(x, z) {
    if (!this.job) {
      const sig = this.signature ? this.signature() : 0;
      if (sig !== this._sig) {
        this._sig = sig; this.goal = -1;
        if (this.moving) { this.now = this.wall.slice(); for (let k = 0; k < this.now.length; k++) if (!this.now[k] && this.moving(this.cx(k), this.cz(k))) this.now[k] = 2; }
      }
      const g = this.snap(x, z); if (g < 0 || g === this.goal) return;
      this.goal = g; this.next.fill(FAR); this.next[g] = 0;
      this.job = { ring: Array.from({ length: RING }, (_, i) => (i ? [] : [g])), d: 0, empty: 0 };
    }
    // recht = 2, schuin = 3 stappen (ongeveer 1 : 1,41)
    const { W, H, next: D, now: B, job } = this; let left = this.budget;
    while (left > 0) {
      const list = job.ring[job.d % RING];
      if (!list.length) { if (++job.empty >= RING || job.d > this.limit) { [this.dist, this.next] = [this.next, this.dist]; this.job = null; this.ready = true; return; } job.d++; continue; }
      job.empty = 0;
      const k = list.pop(); if (D[k] !== job.d) continue; left--;
      const i = k % W, j = (k - i) / W, l = i > 0 && B[k - 1] !== 1, r = i < W - 1 && B[k + 1] !== 1, u = j > 0 && B[k - W] !== 1, v = j < H - 1 && B[k + W] !== 1;
      const put = (q, c) => { const e = job.d + c + (B[q] ? PUSH : 0); if (e < D[q]) { D[q] = e; job.ring[e % RING].push(q); } };
      if (l) put(k - 1, 2); if (r) put(k + 1, 2); if (u) put(k - W, 2); if (v) put(k + W, 2);
      // schuin alleen als beide zijden vrij zijn, dus nooit door een hoek heen
      if (l && u && B[k - W - 1] !== 1) put(k - W - 1, 3); if (r && u && B[k - W + 1] !== 1) put(k - W + 1, 3);
      if (l && v && B[k + W - 1] !== 1) put(k + W - 1, 3); if (r && v && B[k + W + 1] !== 1) put(k + W + 1, 3);
    }
  }

  // Rechte lijn over het raster vrij?
  line(x, z, tx, tz) {
    const dx = tx - x, dz = tz - z, n = Math.ceil(Math.hypot(dx, dz) / (this.cell * 0.5));
    for (let i = 1; i <= n; i++) { const k = this.at(x + dx * i / n, z + dz * i / n); if (k < 0 || this.now[k]) return false; }
    return true;
  }

  // Meters lopen tot de speler, of Infinity
  steps(x, z) { const k = this.snap(x, z, 3); return k < 0 || this.dist[k] === FAR ? Infinity : this.dist[k] * this.cell / 2; }

  // push: de weg loopt hier door een open deur, dus die moet opzij.
  // Waar moet iemand op (x, z) nu heen? Volgt het veld een eindje en kiest het verste punt dat in één rechte lijn te lopen is.
  towards(x, z, ahead = 2.6) {
    const { W, H, dist: D } = this; let k = this.snap(x, z, 4);
    if (k < 0 || D[k] === FAR) return null;
    const start = k; let best = k, inside = this.at(x, z) === k;
    if (!inside) return { x: this.cx(k), z: this.cz(k) }; // staat net in een rand: eerst naar het vrije vakje
    for (let s = 0; s < ahead / this.cell; s++) {
      const i = k % W, j = (k - i) / W; let q = k;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((!a && !b) || i + a < 0 || i + a >= W || j + b < 0 || j + b >= H) continue;
        const e = k + a + b * W; if (D[e] >= D[q]) continue;
        if (a && b && (this.now[k + a] === 1 || this.now[k + b * W] === 1)) continue;
        q = e;
      }
      if (q === k) break;
      k = q; if (this.now[k] === 2) return { x: this.cx(k), z: this.cz(k), push: true };
      if (!this.line(x, z, this.cx(k), this.cz(k))) break; best = k;
    }
    return best === start && k === start ? null : { x: this.cx(best === start ? k : best), z: this.cz(best === start ? k : best) };
  }
}
