// Tekenbasis voor de 16-bit stijl: kleurverlopen met verschuivende tint, gebladerte uit losse blaadjes,
// metselwerk en dakpannen. Alles is eigen werk en wordt in code getekend.
import { Pen, hash, hex, mix, rgb, rng, shade, vnoise } from './pix.js';

// van diepe schaduw (koel) naar zonlicht (warm)
export const RAMP = {
  leaf: ['#123a30', '#1c5a34', '#2f7d35', '#4f9f38', '#82c244', '#bfe262'],
  pear: ['#1a3c2c', '#275a30', '#3f7a34', '#639a3a', '#98bd4a', '#cfe070'],
  ivy: ['#0f3229', '#17492e', '#236432', '#37843a', '#5ca845', '#94cd5a'],
  hedge: ['#133a2a', '#1d5430', '#2f7234', '#46903a', '#6db044', '#a0d058'],
  bright: ['#1f5030', '#327334', '#52973a', '#7ab943', '#a9d552', '#dcf080'],
  olive: ['#35463a', '#4b6149', '#6b8159', '#90a36d', '#b6c38b', '#dbe2b0'],
  hosta: ['#1d4a3c', '#2f6e4a', '#4d925a', '#83bb74', '#c4e096', '#f2f2c4'],
  autumn: ['#4a4a22', '#6b6a28', '#94902e', '#bcb23a', '#dcd252', '#f2ec86'],
  fern: ['#173f36', '#1f6040', '#33824a', '#58a452', '#8cc662', '#c4e688'],
};
export const PAL = {
  redBrick: ['#8e3a30', '#a5463a', '#b65341', '#9b4034', '#c4664e'],
  yellowBrick: ['#b08a58', '#c39c64', '#a57e52', '#d0ab74', '#94704c'],
  path: ['#8a6a56', '#9c7a5e', '#a88a68', '#7c6458', '#b0906c', '#94705c'],
  tile: ['#5e2420', '#8c3626', '#b54a2c', '#d2602f', '#e87f42', '#f6a262'],
};

const LEAF = [
  [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]],
];
// Bladerdek: een lijst bollen [x, y, rx, ry]; elk wordt gevuld met losse blaadjes die van linksboven licht krijgen.
export function leaves(p, blobs, ramp, seed = 1, { density = 1, light = 0 } = {}) {
  const r = rng(seed * 7919 + 13), cols = ramp.map((c) => (Array.isArray(c) ? rgb(c) : c));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y, a, b] of blobs) { x0 = Math.min(x0, x - a); x1 = Math.max(x1, x + a); y0 = Math.min(y0, y - b); y1 = Math.max(y1, y + b); }
  const ctx = p.ctx;
  for (const [x, y, a, b] of blobs) p.ellipse(x, y, a - 1, b - 1, cols[0]);
  for (const [bx, by, a, b] of [...blobs].sort((m, n) => (m[1] + m[3]) - (n[1] + n[3]))) {
    p.ellipse(bx, by + 1, Math.max(1, a - 2), Math.max(1, b - 2), cols[1]);
    const n = Math.round(a * b * 0.95 * density), pts = [];
    for (let i = 0; i < n; i++) { const t = r() * Math.PI * 2, d = Math.sqrt(r()); pts.push([Math.cos(t) * d, Math.sin(t) * d]); }
    pts.sort((m, q) => m[1] - q[1]);
    for (const [nx, ny] of pts) {
      const X = Math.round(bx + nx * a), Y = Math.round(by + ny * b);
      const gx = (X - x0) / (x1 - x0 + 1), gy = (Y - y0) / (y1 - y0 + 1);
      const l = 2.6 - nx * 0.9 - ny * 1.7 - (gy - 0.45) * 1.5 - (gx - 0.5) * 0.8 + (r() - 0.5) * 1.5 + light;
      const k = Math.max(1, Math.min(cols.length - 1, Math.round(l)));
      const s = LEAF[Math.floor(r() * LEAF.length)];
      ctx.fillStyle = cols[k - 1]; ctx.fillRect(X + 1, Y + 1, 2, 1);
      ctx.fillStyle = cols[k]; for (const [dx, dy] of s) ctx.fillRect(X + dx, Y + dy, 1, 1);
      if (k < cols.length - 1 && r() < 0.35) { ctx.fillStyle = cols[k + 1]; ctx.fillRect(X, Y, 1, 1); }
    }
  }
}
// bollen verdeeld over een ovaal, voor kronen en struiken
export function clump(cx, cy, rx, ry, seed, n = 9, size = 0.42) {
  const r = rng(seed * 131 + 7), out = [[cx, cy, rx * 0.72, ry * 0.72]];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5, d = 0.58 + r() * 0.12, s = size * (0.8 + r() * 0.45);
    out.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, Math.max(3, rx * s), Math.max(3, ry * s)]);
  }
  return out;
}

// metselwerk: kleur van een pixel in halfsteensverband (6x3)
export function brickAt(x, y, pal, mortar, seed = 0) {
  const row = Math.floor(y / 3), off = (row & 1) * 3, bx = Math.floor((x + off) / 6), lx = x + off - bx * 6, ly = y - row * 3;
  const c = hex(pal[Math.floor(hash(bx, row, 90 + seed) * pal.length)]);
  if (ly === 2) return mix(hex(mortar), c, 0.35);
  if (lx === 5) return mix(hex(mortar), c, 0.45);
  return ly === 0 ? mix(c, [255, 214, 170], lx === 0 ? 0.22 : 0.12) : c;
}
// oud-Hollandse pannen. u loopt langs de rij, v omlaag over het dak
export function tileAt(u, v, lit = 0, seed = 0) {
  const row = Math.floor(v / 5), ly = v - row * 5, col = Math.floor(u / 5), lx = u - col * 5;
  const h = hash(col, row, 200 + seed);
  let k = lx < 1 ? 2 : lx < 3 ? 4 : lx < 4 ? 3 : 1.6;
  if (ly < 1) k -= 1.7; else if (ly >= 4) k += 0.5;
  k += lit + (h - 0.5) * 1.1;
  if (h > 0.955) k -= 1.2;
  const i = Math.max(0, Math.min(PAL.tile.length - 1, k)), a = Math.floor(i), b = Math.min(PAL.tile.length - 1, a + 1);
  let c = mix(hex(PAL.tile[a]), hex(PAL.tile[b]), (i - a) > 0.5 ? 1 : 0);
  if (h < 0.05) c = mix(c, [120, 116, 70], 0.4);
  return c;
}
// veelhoek vullen met een kleurfunctie
export function fillPoly(p, pts, fn) {
  let y0 = 1e9, y1 = -1e9;
  for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    const xs = [], yc = y + 0.5;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) p.px(x, y, fn(x, y));
  }
}
// planken of houten vlak met nerf
export function wood(p, x, y, w, h, c, { vertical = false, plank = 5, seed = 1 } = {}) {
  c = hex(c);
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const a = vertical ? i : j, b = vertical ? j : i, n = Math.floor(a / plank), l = a - n * plank;
    let k = (hash(n, seed, 31) - 0.5) * 0.16;
    if (l === plank - 1) k -= 0.32; else if (l === 0) k += 0.16; else if (vnoise(b, n * 9 + l * 3, 6, seed) > 0.68) k -= 0.12;
    p.px(x + i, y + j, shade(c, k));
  }
}
export function glass(p, x, y, w, h, { dark = false } = {}) {
  const a = dark ? '#22363f' : '#4f7f94', b = dark ? '#35525c' : '#79aabb', c = dark ? '#7fa9b0' : '#c9e8ec';
  p.rect(x, y, w, h, a);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = (i + j + x) % 9; if (d < 3) p.px(x + i, y + j, b); if (d === 0 && (i + j) % 2 === 0) p.px(x + i, y + j, c); }
}
export { Pen };
