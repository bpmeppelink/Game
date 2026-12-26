// Bomen, struiken, klimop en potplanten, naar de tuin op de foto's.
import { hex, makeSprite, rng, shade } from './pix.js';
import { RAMP, clump, leaves, wood } from './art.js';

function trunk(p, cx, by, h, w, { gnarly = false, color = '#8a6a50', seed = 1 } = {}) {
  const r = rng(seed + 5);
  for (let y = 0; y < h; y++) {
    const k = y / h, tw = Math.round(w * (1.25 - k * 0.5) + (y < 3 ? 3 - y : 0)), dx = gnarly ? Math.round(Math.sin(y * 0.16) * 2.4) : 0, x = Math.round(cx - tw / 2 + dx);
    for (let i = 0; i < tw; i++) {
      const u = i / tw; let s = u < 0.2 ? 0.22 : u < 0.55 ? 0 : u < 0.8 ? -0.25 : -0.45;
      if (gnarly ? (i + Math.floor(Math.sin(y * 0.3 + i) * 1.5)) % 3 === 0 : r() < 0.12) s -= 0.18;
      p.px(x + i, by - y, shade(color, s));
    }
  }
}
export function tree({ rx = 26, ry = 21, th = 20, tw = 5, ramp = RAMP.leaf, seed = 1, n = 10 } = {}) {
  const w = rx * 2 + 6, h = ry * 2 + th;
  return makeSprite(w, h, (p) => {
    trunk(p, w / 2, h - 1, th + 8, tw, { seed });
    leaves(p, clump(w / 2, ry + 1, rx, ry, seed, n), ramp, seed);
  });
}
// ronde boom in klassieke SNES-vorm: brede kruin met schubben van bladeren in lichtringen, en een korte stam met wortels
export function roundTree(rx, ry, ramp = RAMP.leaf, seed = 1) {
  const w = rx * 2 + 4, th = 13, h = ry * 2 + th;
  return makeSprite(w, h, (p) => {
    const cx = w / 2, cy = ry + 1, by = h - 1, W = '#a87444';
    for (const [d, len] of [[-1, 11], [1, 11], [-1, 6], [1, 6]]) for (let i = 0; i < 9; i++) { const x = cx + d * (len * (i / 9) ** 1.6 + 2), y = by - 9 + i; p.rect(x - 2, y, 4, 2, d < 0 ? W : shade(W, -0.3)); }
    p.rect(cx - 6, by - 14, 12, 13, W); p.rect(cx - 6, by - 14, 3, 13, shade(W, 0.25)); p.rect(cx + 2, by - 14, 4, 13, shade(W, -0.35)); p.rect(cx - 1, by - 8, 2, 7, shade(W, -0.45)); p.rect(cx - 6, by - 14, 12, 3, shade(W, -0.55));
    const c = ramp.map(hex), lx = cx - rx * 0.12, ly = cy - ry * 0.22;
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const e = (x / rx) ** 2 + (y / ry) ** 2; if (e > 1) continue;
      const X = Math.round(cx + x), Y = cy + y, d = Math.hypot((X - lx) / rx, (Y - ly) / ry);
      // schubben: halve boogjes in rijen, om en om verspringend
      const row = Math.floor((y + 200) / 5), u = ((x + 200 + (row & 1) * 4) % 8) - 3.5, v = (y + 200) % 5, arc = v - (u * u) / 4.2;
      let k = d < 0.34 ? 4 : d < 0.66 ? 3 : d < 0.98 ? 2 : 1;
      if (arc < 0) k -= 1; else if (arc < 1 && d < 0.8) k += 1;
      if (e > 0.88) k = Math.min(k, 1);
      p.px(X, Y, c[Math.max(0, Math.min(5, k))]);
    }
    const r = rng(seed); for (let i = 0; i < 5; i++) { const a = r() * 6.28, q = 0.3 + r() * 0.4; p.rect(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q, 2, 1, c[5]); }
  });
}
// laag klaverstruikje: vier ronde bladeren met een donker hart, in rijen te planten
export function clover(ramp = RAMP.leaf) {
  return makeSprite(15, 14, (p) => {
    for (const [x, y] of [[3.5, 3], [10.5, 3], [3.5, 9.5], [10.5, 9.5]]) { p.ellipse(x, y, 3, 3, ramp[2]); p.ellipse(x - 0.5, y - 0.5, 2, 2, ramp[3]); p.rect(x - 1, y - 2, 2, 1, ramp[4]); p.px(x + 1, y + 1, ramp[1]); }
    p.rect(6, 5, 3, 3, ramp[1]); p.px(7, 6, ramp[0]);
  });
}
// afrastering van ronde paaltjes met twee liggers; n = aantal vakken van 1 m
export function logFence(n) {
  const w = n * 16 + 8, W = '#b88450';
  return makeSprite(w, 20, (p) => {
    for (const y of [7, 13]) { p.rect(2, y, w - 4, 3, W); p.rect(2, y, w - 4, 1, shade(W, 0.35)); p.rect(2, y + 2, w - 4, 1, shade(W, -0.4)); }
    for (let i = 0; i <= n; i++) { const x = i * 16; p.rect(x, 3, 7, 17, W); p.rect(x, 3, 2, 17, shade(W, 0.22)); p.rect(x + 5, 3, 2, 17, shade(W, -0.35)); p.ellipse(x + 3, 2, 3, 2, shade(W, 0.4)); p.rect(x + 2, 2, 3, 1, shade(W, -0.2)); p.rect(x, 5, 7, 1, shade(W, -0.35)); }
  });
}
// de oude perenboom met witte lampion
export function pearTree() {
  const w = 96, h = 104;
  return makeSprite(w, h, (p) => {
    trunk(p, 52, h - 1, 52, 9, { gnarly: true, color: '#94765c', seed: 2 });
    for (const [x0, y0, x1, y1] of [[50, 62, 28, 44], [54, 58, 74, 42], [51, 60, 44, 30]]) for (let o = 0; o < 3; o++) p.line(x0 + o, y0, x1 + o, y1, o === 2 ? '#4e3a30' : '#7c604a');
    const B = [[48, 30, 30, 22], [22, 34, 19, 14], [74, 33, 19, 15], [36, 17, 21, 14], [62, 17, 21, 14], [48, 46, 24, 12], [17, 48, 13, 9], [80, 48, 13, 10], [50, 10, 16, 9], [30, 53, 11, 7], [66, 52, 13, 8]];
    leaves(p, B, RAMP.pear, 3, { density: 1.05 });
    const r = rng(41);
    for (let i = 0; i < 22; i++) {
      const b = B[Math.floor(r() * B.length)], a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.85, x = Math.round(b[0] + Math.cos(a) * d * b[2]), y = Math.round(b[1] + Math.sin(a) * d * b[3]);
      p.px(x + 1, y - 1, '#4a3420'); p.rect(x, y, 2, 1, '#c8c85a'); p.rect(x - 1, y + 1, 4, 2, '#b2b848'); p.rect(x, y + 3, 2, 1, '#7c8a38'); p.px(x - 1, y + 1, '#eceb92'); p.px(x + 2, y + 2, '#7c8a38');
    }
    // lampion
    p.rect(26, 56, 1, 7, '#3a3030');
    p.ellipse(26, 70, 5, 7, '#e9e6da'); p.rect(22, 65, 3, 10, '#ffffff'); p.rect(29, 65, 2, 10, '#bfc0ba');
    for (let y = 64; y < 78; y += 2) p.rect(22, y, 9, 1, 'rgba(150,150,140,0.45)');
    p.rect(24, 62, 5, 1, '#8a8a80'); p.rect(24, 77, 5, 1, '#8a8a80');
  });
}
export function conifer(seed = 1, h = 58) {
  const w = 34;
  return makeSprite(w, h, (p) => {
    p.rect(w / 2 - 2, h - 8, 4, 8, '#5c4234');
    for (let i = 0; i < 6; i++) { const k = i / 5, y = 6 + k * (h - 20), a = 4 + k * 12; leaves(p, [[w / 2, y, a, 6]], RAMP.ivy, seed + i); }
  });
}
export function bush(w, h, ramp = RAMP.leaf, seed = 1, flowers = null) {
  return makeSprite(w, h, (p) => {
    leaves(p, clump(w / 2, h / 2, w / 2 - 1, h / 2 - 1, seed, 6, 0.5), ramp, seed);
    if (flowers) dots(p, w / 2, h / 2, w / 2 - 2, h / 2 - 2, flowers, Math.round(w * h / 45), seed);
  });
}
function dots(p, cx, cy, rx, ry, cols, n, seed) {
  const r = rng(seed * 17 + 3);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.9, x = Math.round(cx + Math.cos(a) * d * rx), y = Math.round(cy + Math.sin(a) * d * ry), c = cols[Math.floor(r() * cols.length)]; p.rect(x, y, 2, 2, c); p.px(x, y, shade(c, 0.45)); p.px(x + 1, y + 1, shade(c, -0.25)); }
}
// hortensia: grote crème-groene bollen
export function hydrangea(seed = 5, w = 34, h = 28) {
  return makeSprite(w, h, (p) => {
    leaves(p, clump(w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 3, seed, 7, 0.46), RAMP.leaf, seed);
    const r = rng(seed + 77);
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()), x = Math.round(w / 2 + Math.cos(a) * d * (w / 2 - 5)), y = Math.round(h / 2 - 2 + Math.sin(a) * d * (h / 2 - 5));
      p.ellipse(x, y + 1, 3, 3, '#7f9a56'); p.ellipse(x, y, 3, 2, '#c9d798'); p.rect(x - 2, y - 2, 3, 2, '#f2f3cf'); p.px(x + 1, y, '#e4eab4'); p.px(x - 1, y + 1, '#a9bd72'); p.px(x + 2, y + 1, '#a9bd72');
    }
  });
}
function hostaAt(p, cx, cy, s = 1) {
  const L = [[-8, 1], [8, 1], [-6, -3], [6, -3], [0, -5], [-4, 3], [4, 3], [0, 0]];
  for (const [dx, dy] of L) {
    const x = Math.round(cx + dx * s), y = Math.round(cy + dy * s), a = Math.max(2, Math.round(4 * s));
    p.ellipse(x, y + 1, a, 2, RAMP.hosta[1]); p.ellipse(x, y, a, 2, RAMP.hosta[3]); p.rect(x - a + 1, y - 1, a, 1, RAMP.hosta[4]); p.rect(x - 1, y, a, 1, RAMP.hosta[2]); p.px(x - a, y, RAMP.hosta[5]);
  }
}
export function hosta() { return makeSprite(24, 14, (p) => hostaAt(p, 12, 8, 0.95)); }
// halve wijnton met hosta, vast onderdeel van het terras
export function barrelHosta() {
  return makeSprite(26, 25, (p) => {
    p.ellipse(13, 20, 10, 4, '#6e6458');
    for (let x = 3; x < 24; x++) { const u = (x - 3) / 21; p.rect(x, 12, 1, 9 + Math.round(Math.sin(u * Math.PI) * 3), shade('#9a8c78', u < 0.25 ? 0.2 : u > 0.7 ? -0.3 : (x % 4 === 0 ? -0.18 : 0))); }
    for (const y of [15, 20]) p.rect(3, y, 21, 1, '#5c5a58');
    hostaAt(p, 13, 8, 1.05);
  });
}
export function zincPot(kind = 'bush', seed = 4, s = 1) {
  const w = Math.round(13 * s), h = Math.round(18 * s), ph = Math.round(8 * s);
  return makeSprite(w, h, (p) => {
    const y = h - ph;
    for (let x = 1; x < w - 1; x++) { const u = x / w; p.rect(x, y, 1, ph, shade('#9aa4a6', u < 0.3 ? 0.3 : u > 0.68 ? -0.32 : 0)); }
    p.rect(1, y, w - 2, 1, '#d4dcdc'); p.rect(1, y + Math.round(ph * 0.6), w - 2, 1, '#7c868a');
    if (kind === 'bush') leaves(p, clump(w / 2, y - 3, w / 2 - 0.5, y - 4 > 3 ? 6 : 4, seed, 5, 0.5), seed % 2 ? RAMP.olive : RAMP.leaf, seed);
    if (kind === 'empty') p.ellipse(w / 2 - 0.5, y, w / 2 - 2, 1, '#4c565a');
    if (kind === 'fern') hostaAt(p, w / 2, y - 3, 0.6);
  });
}
export function petunias() { // paarse petunia's op een boomstam
  return makeSprite(20, 27, (p) => {
    wood(p, 4, 18, 12, 9, '#b8864e', { vertical: true, plank: 3 }); p.ellipse(9.5, 18, 6, 2, '#dcb47a'); p.ellipse(9.5, 18, 3, 1, '#b98c54');
    p.rect(6, 12, 8, 6, '#26282c'); p.rect(6, 12, 2, 6, '#44474e');
    leaves(p, clump(10, 8, 9, 6, 9, 6, 0.5), RAMP.fern, 9); dots(p, 10, 8, 9, 6, ['#7a58c8', '#9a78e0', '#5c3fa8'], 15, 6);
  });
}
export function oliveTree() {
  return makeSprite(30, 58, (p) => {
    for (let x = 8; x < 22; x++) { const u = (x - 8) / 14; p.rect(x, 45, 1, 13 - (u < 0.1 || u > 0.9 ? 1 : 0), shade('#2b2c31', u < 0.25 ? 0.24 : u > 0.75 ? -0.3 : 0.05)); }
    p.rect(7, 44, 16, 2, '#4a4c54'); p.ellipse(15, 45, 5, 1, '#8a5a3c');
    p.rect(14, 22, 2, 23, '#a28e72'); p.px(14, 30, '#c8b694'); p.rect(15, 22, 1, 23, '#77664f');
    leaves(p, clump(15, 13, 13, 11, 21, 8, 0.4), RAMP.olive, 21, { density: 0.9 });
  });
}
// dichte haag: bovenkant in het licht, voorkant in de schaduw
export function hedge(w, d, face = 14, ramp = RAMP.hedge, seed = 11) {
  return makeSprite(w, d + face, (p) => {
    p.rect(1, 2, w - 2, d + face - 2, ramp[1]);
    const B = [], F = [], r = rng(seed);
    for (let x = 4; x < w; x += 9) for (let y = d + 3; y < d + face; y += 6) F.push([x + r() * 3, y, 7, 5]);
    for (let y = 5; y < d + 2; y += 8) for (let x = 5; x < w; x += 10) B.push([Math.min(w - 5, x + r() * 4), y + r() * 2, 7, 6]);
    leaves(p, F, ramp, seed + 1, { light: -0.9, density: 0.8 });
    leaves(p, B, ramp, seed, { light: 0.35, density: 0.8 });
  });
}
// klimop/wingerd die ergens overheen hangt
export function vine(w, h, seed = 1, ramp = RAMP.ivy, flowers = null) {
  return makeSprite(w, h, (p) => {
    const r = rng(seed + 3), B = [];
    for (let i = 0; i < Math.max(4, (w * h) / 70); i++) { const x = 5 + r() * (w - 10), y = 4 + r() * r() * (h - 8); B.push([x, y, 4 + r() * 3, 3 + r() * 2]); }
    leaves(p, B, ramp, seed);
    if (flowers) dots(p, w / 2, h / 2, w / 2 - 3, h / 2 - 2, flowers, Math.round(w * h / 60), seed);
  });
}
// paal van de pergola, helemaal begroeid met braam
export function bramblePost() {
  return makeSprite(26, 54, (p) => {
    wood(p, 10, 0, 6, 54, '#a89a86', { vertical: true, plank: 6 });
    leaves(p, [[13, 10, 11, 8], [10, 21, 9, 7], [16, 30, 9, 7], [11, 40, 9, 7], [14, 48, 10, 6]], RAMP.ivy, 19);
    dots(p, 13, 26, 10, 22, ['#c03a46', '#3a2440', '#d8606a'], 13, 23);
  });
}
export function groundIvy(p, cx, cy, rx, ry, seed) { leaves(p, clump(cx, cy, rx, ry, seed, 8, 0.5), ['#1d4030', '#2c5a34', '#4a7a3c', '#6d8f42', '#9a9a4a', '#b86a48'], seed, { density: 0.75, light: -0.4 }); }
export function grassTuft(seed = 1) {
  return makeSprite(12, 10, (p) => { const r = rng(seed); for (let i = 0; i < 9; i++) { const x = 2 + r() * 8; p.line(x, 9, x + (r() - 0.5) * 7, r() * 4, RAMP.bright[1 + Math.floor(r() * 4)]); } }, { outline: false });
}
export function lavender(seed = 1) {
  return makeSprite(18, 16, (p) => { const r = rng(seed); for (let i = 0; i < 20; i++) { const x = 3 + r() * 12, tx = x + (x - 9) * 0.35, ty = 1 + r() * 6; p.line(x, 15, tx, ty, RAMP.olive[1 + Math.floor(r() * 3)]); p.rect(tx, ty, 1, 3, r() < 0.5 ? '#9a86c8' : '#7a68b0'); } }, { outline: false });
}
// kamerplanten
export function houseplant(kind, seed = 1, s = 1, pot = '#33343a') {
  const w = Math.round(24 * s), h = Math.round(38 * s), ph = Math.round(9 * s);
  return makeSprite(w, h, (p) => {
    const cx = w / 2, y = h - ph;
    for (let x = Math.round(cx - 4 * s); x < cx + 4 * s; x++) p.rect(x, y, 1, ph, shade(pot, x < cx - 1.5 * s ? 0.22 : x > cx + 2 * s ? -0.3 : 0));
    p.rect(cx - 5 * s, y, Math.round(10 * s), 2, shade(pot, 0.12));
    const r = rng(seed);
    if (kind === 'tall') { p.rect(cx - 1, y - 18 * s, 2, 18 * s, '#6c523a'); leaves(p, [[cx, h * 0.17, w * 0.32, h * 0.13], [cx - w * 0.2, h * 0.33, w * 0.27, h * 0.11], [cx + w * 0.2, h * 0.36, w * 0.27, h * 0.12], [cx, h * 0.5, w * 0.36, h * 0.12]], RAMP.fern, seed); }
    else for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.7, l = (9 + r() * 10) * s, x = cx + Math.cos(a) * l * 0.75, yy = y + Math.sin(a) * l;
      p.line(cx, y, x, yy, RAMP.fern[1]);
      const k = 2 + Math.floor(r() * 2), a2 = kind === 'strel' ? 2 * s : 3 * s, b2 = kind === 'strel' ? 5 * s : 2 * s;
      p.ellipse(x, yy + 1, a2, b2, RAMP.fern[1]); p.ellipse(x, yy, a2, b2, RAMP.fern[k]); p.rect(x - a2 + 1, yy - b2 * 0.6, Math.max(1, a2), 1, RAMP.fern[k + 2]);
    }
  });
}
export function hangingPlant(w = 12, h = 20, seed = 1) {
  return (p, x, y) => { p.rect(x + w / 2, y, 1, 6, '#b8a888'); p.rect(x + w / 2 - 3, y + 6, 7, 4, '#6a5a4c'); leaves(p, [[x + w / 2, y + 6, w / 2, 3], [x + w / 2 - 2, y + 11, w / 3, 4], [x + w / 2 + 3, y + h - 6, w / 4, 5]], RAMP.fern, seed); };
}
export { hex };
