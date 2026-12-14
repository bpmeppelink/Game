// Kleine hulpjes om pixel-art in code te tekenen (alle tekeningen zijn eigen werk, er worden geen plaatjes geladen).

export const T = 16;          // pixels per tegel
export const PPM = 32;        // pixels per meter (1 tegel = 0,5 m)

// Deterministische ruis zodat de wereld er elke keer hetzelfde uitziet
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
// waardenruis (glad), voor grote vlekken in gras e.d.
export function vnoise(x, y, scale, s = 0) {
  const fx = x / scale, fy = y / scale;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function hex(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb(c) { return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; }
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function shade(c, k) { c = hex(c); return k >= 0 ? mix(c, [255, 250, 235], k) : mix(c, [20, 14, 24], -k); }

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return c;
}

// Pen: eenvoudige tekenfuncties op een 2D-context met hele pixels
export class Pen {
  constructor(ctx) { this.ctx = ctx; }
  rect(x, y, w, h, c) { if (w <= 0 || h <= 0) return this; this.ctx.fillStyle = typeof c === 'string' ? c : rgb(c); this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  px(x, y, c) { return this.rect(x, y, 1, 1, c); }
  // rechthoek met donkere rand, lichte bovenkant en schaduw onder
  box(x, y, w, h, c, { outline = true, light = 0.18, dark = -0.22 } = {}) {
    c = hex(c);
    if (outline) { this.rect(x, y, w, h, shade(c, -0.6)); x++; y++; w -= 2; h -= 2; }
    this.rect(x, y, w, h, c);
    this.rect(x, y, w, 1, shade(c, light));
    this.rect(x, y, 1, h, shade(c, light * 0.6));
    this.rect(x, y + h - 1, w, 1, shade(c, dark));
    this.rect(x + w - 1, y, 1, h, shade(c, dark * 0.7));
    return this;
  }
  ellipse(cx, cy, rx, ry, c) {
    const col = typeof c === 'string' ? c : rgb(c);
    this.ctx.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
      this.ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
    return this;
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  poly(pts, c) {
    const ctx = this.ctx; ctx.fillStyle = typeof c === 'string' ? c : rgb(c);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fill();
    return this;
  }
  // bladerdek: veel kleine blobjes met licht van linksboven
  foliage(cx, cy, rx, ry, base, seed = 1, { density = 1, flowers = null } = {}) {
    const r = rng(seed); base = hex(base);
    this.ellipse(cx, cy + 1, rx, ry, shade(base, -0.45));
    const n = Math.floor(rx * ry * 0.18 * density) + 6;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = cx + Math.cos(a) * d * (rx - 2), y = cy + Math.sin(a) * d * (ry - 2);
      const lit = (-(x - cx) / rx - (y - cy) / ry) * 0.5 + 0.5; // licht van linksboven
      const k = -0.25 + lit * 0.45 + (r() - 0.5) * 0.12;
      const s = 2 + Math.floor(r() * 2);
      this.ellipse(x, y, s, s - 1, shade(base, k));
      if (r() < 0.35) this.px(x - 1, y - 1, shade(base, k + 0.25));
    }
    if (flowers) for (let i = 0; i < n * 0.25; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.9;
      const x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
      const fc = flowers[Math.floor(r() * flowers.length)];
      this.rect(x, y, 2, 2, fc); this.px(x, y, shade(fc, 0.3));
    }
    return this;
  }
}

// Een sprite = canvas + ankerpunt (voeten / onderkant) in wereldpixels
export function makeSprite(w, h, draw) {
  const c = canvas(w, h);
  draw(new Pen(c.getContext('2d')), w, h, c.getContext('2d'));
  return c;
}
