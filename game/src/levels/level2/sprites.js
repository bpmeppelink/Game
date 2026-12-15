// Alle objecten en het poppetje als 16-bit pixel-art, in code getekend (eigen ontwerp, 16 px = 1 m).
// makeSprite zet er automatisch een donkere contour omheen.
import { makeSprite, shade, hex, rng, mix, rgb, canvas, Pen, PPM } from './pix.js';

export const M = (m) => Math.round(m * PPM);

// ---------- algemeen: kastje / blok in 3/4-aanzicht ----------
export function block(wM, dM, h, top, front = null) {
  const w = Math.max(3, M(wM)), d = Math.max(2, M(dM));
  return makeSprite(w, d + h, (p) => {
    const fc = front || shade(top, -0.22);
    if (typeof front === 'function') front(p, 0, d, w, h); else { p.rect(0, d, w, h, fc); p.rect(0, d + h - 1, w, 1, shade(fc, -0.25)); }
    if (typeof top === 'function') top(p, 0, 0, w, d);
    else { p.rect(0, 0, w, d, top); p.rect(0, 0, w, 1, shade(top, 0.3)); p.rect(0, d - 1, w, 1, shade(top, -0.12)); }
  });
}

export function rug(wM, dM, base, border, seed = 3) {
  const w = M(wM), d = M(dM), r = rng(seed);
  base = hex(base); border = hex(border);
  return makeSprite(w, d, (p) => {
    p.rect(0, 0, w, d, border);
    p.rect(1, 1, w - 2, d - 2, shade(border, 0.25));
    p.rect(2, 2, w - 4, d - 4, base);
    p.ellipse(w / 2, d / 2, Math.max(2, Math.min(w, d) * 0.26), Math.max(1, Math.min(w, d) * 0.18), border);
    p.ellipse(w / 2, d / 2, Math.max(1, Math.min(w, d) * 0.14), Math.max(1, Math.min(w, d) * 0.08), shade(base, 0.3));
    for (let i = 0; i < w * d / 24; i++) p.px(3 + r() * (w - 6), 3 + r() * (d - 6), shade(base, -0.2));
  }, { outline: false });
}

// ---------- tuin ----------
export function tree({ crownR = 26, crownRy = 20, trunkH = 18, trunkW = 6, color = '#4d9a3a', seed = 1, fruit = null, lantern = false, gnarly = false, flowers = null }) {
  const w = crownR * 2 + 4, h = crownRy * 2 + trunkH + 2;
  return makeSprite(w, h, (p) => {
    const cx = Math.round(w / 2), by = h - 1;
    const bark = hex('#7a5238');
    for (let y = 0; y < trunkH + 6; y++) {
      const k = y / (trunkH + 6);
      const tw = Math.round(trunkW * (1 + (1 - k) * 0.4) + (gnarly ? Math.sin(y * 0.6) * 1.5 : 0));
      const sx = Math.round(cx - tw / 2 + (gnarly ? Math.sin(y * 0.25) * 2 : 0));
      p.rect(sx, by - y, tw, 1, bark);
      p.rect(sx, by - y, 1, 1, shade(bark, 0.3));
      p.rect(sx + tw - 2, by - y, 2, 1, shade(bark, -0.3));
      if (gnarly && (y % 5 === 0)) p.rect(sx + 2, by - y, Math.max(1, tw - 4), 1, shade(bark, -0.2));
    }
    p.rect(cx - trunkW, by, trunkW * 2, 1, shade(bark, -0.2));
    const ccy = by - trunkH - crownRy + 4;
    p.foliage(cx, ccy, crownR, crownRy, color, seed, { flowers });
    const r = rng(seed + 9);
    if (fruit) for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.8;
      const x = Math.round(cx + Math.cos(a) * d * crownR), y = Math.round(ccy + Math.sin(a) * d * crownRy);
      p.rect(x, y, 2, 3, shade(fruit, -0.1)); p.px(x, y, shade(fruit, 0.4)); p.px(x + 1, y + 2, shade(fruit, -0.4)); p.px(x + 1, y - 1, '#5a3a20');
    }
    if (lantern) {
      const lx = Math.round(cx - crownR * 0.4), ly = Math.round(ccy + crownRy * 0.6);
      p.rect(lx + 2, ly - 5, 1, 5, '#3a3030');
      p.ellipse(lx + 2, ly + 4, 3, 4, '#f4f0e2'); p.rect(lx + 1, ly + 1, 1, 5, '#ffffff');
      p.rect(lx, ly + 3, 5, 1, '#d4cebc'); p.rect(lx, ly + 6, 5, 1, '#d4cebc');
    }
  });
}

export function bush(wPx, hPx, color, seed, flowers = null) {
  return makeSprite(wPx, hPx, (p) => p.foliage(wPx / 2, hPx / 2, wPx / 2 - 1, hPx / 2 - 1, color, seed, { flowers }));
}
export function hydrangea(seed = 5) {
  return makeSprite(22, 15, (p) => {
    p.foliage(11, 8, 10, 6, '#3f8a36', seed);
    const r = rng(seed);
    for (let i = 0; i < 6; i++) {
      const x = Math.round(4 + r() * 14), y = Math.round(3 + r() * 7);
      p.ellipse(x, y, 2, 2, '#c8dcb0'); p.rect(x - 1, y - 1, 2, 1, '#ffffff'); p.px(x + 1, y + 1, '#98b888');
    }
  });
}
export function hosta() {
  return makeSprite(14, 9, (p) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, x = Math.round(7 + Math.cos(a) * 4), y = Math.round(5 + Math.sin(a) * 2);
      p.ellipse(x, y, 3, 2, '#4a8a6a'); p.rect(x - 1, y - 1, 2, 1, '#a8d4a0');
    }
    p.ellipse(7, 4, 2, 2, '#5aa078');
  });
}
export function hedge(wPx, hPx, face = 10, color = '#3f7a34', seed = 11) {
  return makeSprite(wPx, hPx + face, (p) => {
    const base = hex(color), r = rng(seed);
    p.rect(0, hPx, wPx, face, shade(base, -0.35));
    for (let x = 0; x < wPx; x += 4) for (let y = hPx; y < hPx + face - 1; y += 3) p.rect(x + ((y / 3) % 2) * 2, y, 3, 2, shade(base, -0.2 - r() * 0.2));
    p.rect(0, hPx + face - 1, wPx, 1, shade(base, -0.6));
    p.rect(0, 0, wPx, hPx, shade(base, -0.1));
    for (let y = 0; y < hPx; y += 4) for (let x = ((y / 4) % 2) * 3; x < wPx; x += 6) { p.ellipse(x + 2, y + 2, 3, 2, shade(base, -0.02)); p.rect(x, y, 2, 1, shade(base, 0.22)); }
    p.rect(0, hPx - 1, wPx, 1, shade(base, 0.1));
  });
}
export function fence(wPx, h = 20, color = '#9a7a58') {
  return makeSprite(wPx, h + 3, (p) => {
    const c = hex(color);
    p.rect(0, 0, wPx, 3, shade(c, 0.2));
    for (let y = 3; y < h + 3; y += 3) { p.rect(0, y, wPx, 3, shade(c, ((y / 3) % 2) * 0.06)); p.rect(0, y + 2, wPx, 1, shade(c, -0.35)); }
    for (let x = 0; x < wPx; x += 30) { p.rect(x, 0, 3, h + 3, shade(c, -0.2)); p.rect(x, 0, 1, h + 3, shade(c, 0.2)); }
  });
}
export function fenceTop(hPx, color = '#9a7a58') {
  return makeSprite(3, hPx + 18, (p) => {
    const c = hex(color);
    p.rect(0, 0, 3, hPx + 18, shade(c, -0.2)); p.rect(1, 0, 1, hPx, shade(c, 0.2));
    for (let y = 0; y < hPx + 18; y += 30) p.rect(0, y, 3, 2, shade(c, -0.45));
  });
}
export function blackChair() {
  return makeSprite(10, 14, (p) => {
    p.rect(1, 10, 1, 4, '#26262c'); p.rect(8, 10, 1, 4, '#26262c');
    p.rect(1, 6, 8, 5, '#3a3c44'); p.rect(1, 6, 8, 1, '#5a5c66');
    p.rect(2, 0, 6, 7, '#2c2e34'); for (let y = 1; y < 6; y += 2) p.rect(3, y, 4, 1, '#4a4c56');
    p.rect(0, 5, 1, 5, '#202024'); p.rect(9, 5, 1, 5, '#202024');
  });
}
export function smallTable(color = '#2c2d32') {
  return makeSprite(8, 9, (p) => { p.rect(3, 4, 2, 5, shade(color, -0.3)); p.ellipse(4, 3, 4, 2, color); p.rect(2, 2, 3, 1, shade(color, 0.35)); });
}
export function whiteBench() {
  return makeSprite(20, 10, (p) => {
    p.rect(1, 6, 2, 4, '#c4c0b4'); p.rect(17, 6, 2, 4, '#c4c0b4');
    p.rect(0, 0, 20, 6, '#f4f2ea'); p.rect(0, 0, 20, 1, '#ffffff'); p.rect(0, 5, 20, 1, '#d4d0c4');
    for (let x = 3; x < 18; x += 4) p.rect(x, 1, 1, 4, '#e0ddd2');
  });
}
export function zincTub(plant = true) {
  return makeSprite(15, 15, (p) => {
    p.rect(1, 7, 13, 8, '#a8acaa'); p.rect(1, 7, 2, 8, '#d0d4d2'); p.rect(11, 7, 3, 8, '#868a88');
    for (let y = 9; y < 15; y += 3) p.rect(1, y, 13, 1, '#8a8e8c');
    p.ellipse(7, 7, 6, 2, '#5a5c56');
    if (plant) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const x = 7 + Math.cos(a) * 4, y = 4 + Math.sin(a) * 2; p.ellipse(x, y, 3, 2, i % 2 ? '#4a9a5a' : '#6ab46a'); p.px(x - 1, y - 1, '#c8e8b0'); }
  });
}
export function pot(color = '#3b6aa8', plant = '#5aa04a', flowers = null, w = 8, seed = 4) {
  return makeSprite(w + 2, w + 8, (p) => {
    p.rect(1, 8, w, w, color); p.rect(1, 8, w, 1, shade(color, 0.3)); p.rect(w - 1, 9, 2, w - 1, shade(color, -0.3));
    p.foliage(w / 2 + 1, 5, w / 2 + 1, 5, plant, seed, { flowers });
  });
}
export function oliveTree() {
  return makeSprite(18, 34, (p) => {
    p.rect(4, 24, 10, 10, '#2a2c30'); p.rect(4, 24, 10, 1, '#4a4c52');
    p.rect(8, 10, 2, 15, '#7a6a52');
    p.foliage(9, 9, 8, 8, '#8aa070', 21);
  });
}
export function picnicTable() {
  return makeSprite(30, 20, (p) => {
    const c = '#2e3036';
    p.rect(0, 0, 30, 3, c); p.rect(0, 0, 30, 1, '#4c4e56');
    p.rect(2, 6, 26, 7, c); p.rect(2, 6, 26, 1, '#50525a'); for (let x = 5; x < 27; x += 4) p.rect(x, 7, 1, 5, '#3c3e46');
    p.rect(0, 16, 30, 3, c); p.rect(0, 16, 30, 1, '#4c4e56');
    p.rect(4, 13, 1, 3, '#202226'); p.rect(25, 13, 1, 3, '#202226');
  });
}
// gemetselde moestuinbak: een rand rondom; de grond binnenin is beplantbaar (wordt apart getekend)
export function raisedBedRim(wM, dM) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + 4, (p) => {
    const brick = (x, y, ww, hh) => { p.rect(x, y, ww, hh, '#9a5038'); for (let yy = y; yy < y + hh; yy += 3) for (let xx = x + ((yy / 3) % 2) * 3; xx < x + ww; xx += 6) p.rect(xx, yy, Math.min(5, x + ww - xx), Math.min(2, y + hh - yy), (xx + yy) % 4 ? '#b8644a' : '#a8583e'); };
    brick(0, 0, w, 3); brick(0, d, w, 4); brick(0, 0, 3, d + 4); brick(w - 3, 0, 3, d + 4);
    p.rect(0, 0, w, 1, '#d88a66');
  });
}
export function coldFrame(wPx = 16, dPx = 10) {
  return makeSprite(wPx, dPx + 6, (p) => {
    p.rect(0, 0, wPx, dPx + 6, 'rgba(190,230,240,0.7)');
    p.rect(0, dPx, wPx, 6, 'rgba(160,210,225,0.85)');
    p.rect(0, 0, wPx, 1, '#c8d0d4'); p.rect(0, dPx, wPx, 1, '#e0e8ec'); p.rect(Math.floor(wPx / 2), 0, 1, dPx + 6, '#b0b8bc');
    p.rect(2, 2, 3, 1, '#ffffff'); p.rect(2, 3, 1, 2, '#ffffff');
  });
}
export function trellis(seed = 3) {
  return makeSprite(20, 38, (p) => {
    const wd = '#c8a070';
    p.line(2, 37, 9, 1, wd); p.line(18, 37, 11, 1, wd);
    p.rect(8, 0, 5, 2, shade(wd, -0.15));
    for (let y = 8; y < 36; y += 7) { const k = (37 - y) * 0.19; p.rect(3 + k, y, 14 - k * 2, 1, '#e8d4b0'); }
    const r = rng(seed);
    for (let i = 0; i < 16; i++) { const y = 4 + r() * 32, side = r() < 0.5, k = (37 - y) * 0.19; const x = side ? 2 + k : 18 - k; p.ellipse(x, y, 2, 1, r() < 0.5 ? '#4a9a3a' : '#72b84a'); }
  });
}
export function loungeSofa(wM = 2.6, dM = 0.8) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + 6, (p) => {
    const wood = '#c4b294';
    p.rect(0, 0, w, d + 6, wood); p.rect(0, d, w, 6, shade(wood, -0.15));
    for (let x = 0; x < w; x += 6) p.rect(x, d, 1, 6, shade(wood, -0.3));
    p.rect(2, 2, w - 4, d - 3, '#626872'); p.rect(2, 2, w - 4, 1, '#7a808a');
    for (let x = 3; x < w - 8; x += 11) { p.rect(x, 0, 10, 4, '#545a64'); p.rect(x, 0, 10, 1, '#727882'); }
    p.rect(5, 4, 6, 5, '#f0eee6'); p.rect(w - 12, 4, 6, 5, '#e4e0d4');
  });
}
export function loungeChair() {
  return makeSprite(18, 18, (p) => {
    p.rect(0, 0, 18, 18, '#c4b294'); p.rect(0, 14, 18, 4, '#a89878');
    p.rect(2, 3, 14, 10, '#f2f0ea'); p.rect(2, 0, 14, 4, '#e4e0d6');
    p.rect(4, 6, 5, 4, '#363a42'); p.rect(9, 5, 5, 4, '#424650');
  });
}
export function woodBlock(wPx = 13, dPx = 9) { return block(wPx / PPM, dPx / PPM, 4, '#c4b294', '#a89878'); }
export function fireBowl() { return makeSprite(13, 8, (p) => { p.ellipse(6, 4, 6, 3, '#7a4024'); p.ellipse(6, 4, 4, 2, '#3a2016'); p.rect(4, 3, 2, 1, '#9a5a30'); }); }
export function bins() {
  return makeSprite(18, 17, (p) => {
    for (const x of [0, 9]) { p.rect(x, 4, 8, 13, '#2c3034'); p.rect(x, 4, 2, 13, '#40464c'); p.rect(x, 1, 9, 4, '#22262a'); p.rect(x, 1, 9, 1, '#4a5056'); }
  });
}
export function woodStack(wPx = 18) {
  return makeSprite(wPx, 20, (p) => {
    p.rect(0, 0, wPx, 3, '#2c2e32');
    p.rect(0, 3, wPx, 17, '#4a3628');
    const r = rng(8);
    for (let y = 4; y < 19; y += 3) for (let x = 1; x < wPx - 2; x += 3) { p.rect(x, y, 2, 2, mix(hex('#d0a070'), hex('#a07048'), r())); p.px(x, y, '#e8c090'); }
  });
}
export function shed(wM, dM) {
  const w = M(wM), d = M(dM), face = 26;
  return makeSprite(w + 4, d + face, (p) => {
    p.rect(0, 0, w + 4, d + 2, '#454a52');
    for (let x = 1; x < w + 4; x += 3) p.rect(x, 0, 1, d + 2, '#5a606a');
    p.rect(0, d + 1, w + 4, 2, '#2a2e34');
    p.rect(2, d + 3, w, face - 3, '#2a2e36');
    for (let x = 2; x < w + 2; x += 3) p.rect(x, d + 3, 1, face - 3, '#363c46');
    const dx = Math.round(2 + w * 0.28), dw = Math.round(w * 0.44);
    p.rect(dx, d + 7, dw, face - 7, '#1e2228'); p.rect(dx + (dw >> 1), d + 7, 1, face - 7, '#101216');
    for (let x = dx + 2; x < dx + dw; x += 3) p.rect(x, d + 8, 1, face - 9, '#2c3240');
    p.rect(dx, d + 7, dw, 1, '#4a5260');
    p.rect(dx + (dw >> 1) - 2, d + 15, 1, 2, '#b8b4a0'); p.rect(dx + (dw >> 1) + 2, d + 15, 1, 2, '#b8b4a0');
    p.rect(dx - 5, d + 7, 2, 3, '#f0e0a0');
  });
}
export function verandaRoof(wM, dM) {
  const w = M(wM), d = M(dM);
  return makeSprite(w + 4, d + 14, (p) => {
    p.rect(0, 0, w + 4, d + 3, '#8a9096');
    for (let x = 1; x < w + 4; x += 3) p.rect(x, 0, 1, d + 3, '#a2a8ae');
    p.rect(0, d + 2, w + 4, 2, '#5e6468');
    p.rect(2, d + 4, w, 10, '#86a0b4'); for (let x = 2; x < w + 2; x += 3) p.rect(x, d + 4, 1, 10, '#728ca0'); p.rect(2, d + 4, w, 1, '#a4bccc');
    p.foliage(w * 0.2, d * 0.45, w * 0.2, d * 0.35, '#4f9a3c', 31);
    p.foliage(w * 0.85, d * 0.25, w * 0.15, d * 0.25, '#5aa442', 32, { flowers: ['#b8a0e0', '#9a82d0'] });
  });
}
export function pergolaBeams(wM, dM) {
  const w = M(wM), d = M(dM);
  return makeSprite(w + 4, d + 4, (p) => {
    const wd = '#b89a74';
    for (const y of [0, d]) { p.rect(0, y, w + 4, 3, wd); p.rect(0, y, w + 4, 1, shade(wd, 0.3)); p.rect(0, y + 2, w + 4, 1, shade(wd, -0.35)); }
    for (const x of [0, Math.round(w / 2), w]) { p.rect(x, 0, 3, d + 3, wd); p.rect(x, 0, 1, d + 3, shade(wd, 0.3)); }
    for (let x = 4; x < w; x += 6) p.px(x, 4 + Math.round(Math.sin(x / 5)), '#fff8c0');
    p.foliage(w * 0.75, 3, 12, 4, '#4e9a3a', 41, { flowers: ['#c0a8e4', '#a890d8'] });
    p.foliage(w * 0.1, d - 1, 9, 4, '#5aa442', 42);
  }, { outline: false });
}
export function post(hPx = 30, color = '#b89a74') {
  return makeSprite(3, hPx, (p) => { p.rect(0, 0, 3, hPx, color); p.rect(0, 0, 1, hPx, shade(color, 0.3)); });
}
export function crate(open = false) {
  return makeSprite(18, 14, (p) => {
    p.rect(0, 5, 18, 9, '#a8743e'); for (let y = 7; y < 14; y += 3) p.rect(0, y, 18, 1, '#865a2e');
    p.rect(0, 5, 2, 9, '#c89058'); p.rect(16, 5, 2, 9, '#7a5028');
    if (open) { p.rect(0, 0, 18, 3, '#7a5028'); p.rect(1, 3, 16, 2, '#2a1a10'); }
    else { p.rect(0, 2, 18, 4, '#c08850'); p.rect(0, 2, 18, 1, '#e0aa70'); p.rect(8, 4, 2, 3, '#e8d070'); }
  });
}
export function rainBarrel() {
  return makeSprite(11, 16, (p) => {
    p.rect(0, 3, 11, 13, '#3a7a4a'); p.rect(0, 3, 2, 13, '#5aa06a'); p.rect(9, 3, 2, 13, '#28583a');
    p.rect(0, 6, 11, 1, '#28583a'); p.rect(0, 12, 11, 1, '#28583a');
    p.ellipse(5, 3, 5, 2, '#2a5a3a'); p.ellipse(5, 3, 3, 1, '#5a8ab8');
    p.rect(9, 10, 2, 2, '#c0c0b8');
  });
}
export function dryingRack(full = false) {
  return makeSprite(26, 18, (p) => {
    p.rect(1, 6, 1, 12, '#c8c8c4'); p.rect(24, 6, 1, 12, '#c8c8c4');
    for (let y = 5; y <= 9; y += 2) p.rect(1, y, 24, 1, '#e8e8e4');
    if (full) { const cols = ['#e86a6a', '#6a9ae8', '#f4f4ee', '#e8c84a', '#7ac07a', '#c88ad8']; for (let i = 0; i < 6; i++) p.rect(2 + i * 4, 6 + (i % 2) * 2, 3, 6, cols[i]); }
  });
}
export function butterflyFrames(c1 = '#f8f4e8', c2 = '#f0a040') {
  return [0, 1].map((f) => makeSprite(5, 4, (p) => {
    if (f === 0) { p.rect(0, 0, 2, 2, c1); p.rect(3, 0, 2, 2, c1); p.px(0, 0, c2); p.px(4, 0, c2); } else { p.rect(1, 0, 1, 2, c1); p.rect(3, 0, 1, 2, c1); }
    p.rect(2, 0, 1, 3, '#3a3a3a');
  }, { outline: false }));
}
export function birdFrames() {
  return [0, 1, 2].map((f) => makeSprite(6, 5, (p) => {
    const b = '#8a6040';
    p.rect(1, 2, 4, 2, b); p.rect(3, 1, 2, 2, b); p.px(5, 2, '#f0b040'); p.px(4, 1, '#111');
    p.rect(1, 3, 3, 1, '#e8d4b0');
    if (f === 1) p.rect(0, 1, 3, 1, shade(b, -0.2));
    if (f === 2) { p.rect(0, 0, 2, 1, shade(b, -0.2)); p.rect(3, 0, 2, 1, shade(b, -0.2)); }
    if (f === 0) { p.px(2, 4, '#3a3a3a'); p.px(3, 4, '#3a3a3a'); }
  }, { outline: false }));
}

// ---------- personage (16x30, eigen ontwerp) ----------
const SK = '#f8c898', SKD = '#d89870', HAIR = '#7a4628', HAIRL = '#a86a3a', HAIRD = '#52301c',
  SHIRT = '#f4f4ee', SHIRTD = '#c8ccd4', JEANS = '#4068b0', JEANSD = '#2c4c88', SHOE = '#4a3426', SHOEL = '#6a4a36';

// pose: 0 = contact (linkerbeen voor), 1 = doorzwaai, 2 = contact (rechterbeen voor), 3 = doorzwaai, 'idle'
export function drawChar(p, dir, pose, { eyesClosed = false, armUp = 0 } = {}) {
  const idle = pose === 'idle';
  const o = (pose === 1 || pose === 3) ? -1 : 0; // bij het doorzwaaien komt het lijf iets omhoog
  if (dir === 'down' || dir === 'up') {
    let lL = 0, lR = 0;
    if (pose === 0) { lL = 1; lR = -2; } else if (pose === 2) { lL = -2; lR = 1; } else if (pose === 1) lR = -1; else if (pose === 3) lL = -1;
    const leg = (x, len, c) => { p.rect(x, 22 + o, 4, 6 + len - o, c); p.rect(x, 28 + len, 4, 2, SHOE); p.rect(x, 28 + len, 4, 1, SHOEL); };
    if (dir === 'down') { leg(4, lL, JEANS); leg(8, lR, JEANSD); } else { leg(4, lR, JEANSD); leg(8, lL, JEANS); }
    const aL = idle ? 0 : (pose === 0 ? -2 : pose === 2 ? 2 : 0), aR = -aL;
    p.rect(2, 13 + o, 2, 7 + aL - armUp, SHIRTD); p.rect(2, 20 + o + aL - armUp, 2, 2, SK);
    p.rect(12, 13 + o, 2, 7 + aR - armUp, SHIRTD); p.rect(12, 20 + o + aR - armUp, 2, 2, SK);
    p.rect(4, 12 + o, 8, 11, SHIRT); p.rect(10, 13 + o, 2, 10, SHIRTD); p.rect(4, 12 + o, 8, 1, '#ffffff');
    p.rect(4, 22 + o, 8, 1, '#6a4a32');
    if (dir === 'down') { p.rect(6, 12 + o, 4, 1, SKD); }
    p.rect(3, 2 + o, 10, 10, SK); p.rect(11, 3 + o, 2, 9, SKD); p.rect(3, 11 + o, 10, 1, SKD);
    if (dir === 'down') {
      p.rect(2, 0 + o, 12, 4, HAIR); p.rect(2, 4 + o, 2, 4, HAIR); p.rect(12, 4 + o, 2, 4, HAIR);
      p.rect(4, 4 + o, 4, 1, HAIR); p.rect(9, 4 + o, 2, 1, HAIRD);
      p.rect(4, 0 + o, 6, 1, HAIRL); p.rect(3, 1 + o, 3, 1, HAIRL);
      if (eyesClosed) { p.rect(5, 8 + o, 2, 1, '#7a4a32'); p.rect(9, 8 + o, 2, 1, '#7a4a32'); }
      else { p.rect(5, 6 + o, 2, 3, '#2a2030'); p.rect(9, 6 + o, 2, 3, '#2a2030'); p.px(5, 6 + o, '#ffffff'); p.px(9, 6 + o, '#ffffff'); }
      p.rect(4, 9 + o, 1, 1, '#f0a090'); p.rect(11, 9 + o, 1, 1, '#f0a090');
      p.rect(7, 10 + o, 2, 1, '#c06a50');
      p.rect(2, 7 + o, 1, 2, SK); p.rect(13, 7 + o, 1, 2, SKD);
    } else {
      p.rect(2, 0 + o, 12, 11, HAIR); p.rect(4, 0 + o, 6, 1, HAIRL); p.rect(3, 2 + o, 9, 1, HAIRL); p.rect(4, 6 + o, 8, 1, HAIRD);
      p.rect(2, 7 + o, 1, 2, SK); p.rect(13, 7 + o, 1, 2, SKD);
    }
  } else {
    const flip = dir === 'right';
    const R = (x, y, w, h, c) => p.rect(flip ? 16 - x - w : x, y, w, h, c);
    let f = 0, b = 0, knee = 0;
    if (pose === 0 || pose === 2) { f = -3; b = 3; } else if (pose === 1 || pose === 3) { f = -1; b = 1; knee = 1; }
    const backC = pose === 2 || pose === 3 ? JEANS : JEANSD, frontC = pose === 2 || pose === 3 ? JEANSD : JEANS;
    R(6 + b, 22 + o, 4, 6 - o, backC); R(6 + b, 28, 5, 2, SHOE);
    R(6 + f, 22 + o, 4, 6 - o - knee, frontC); R(5 + f, 28 - knee, 5, 2, SHOE); R(5 + f, 28 - knee, 5, 1, SHOEL);
    R(5, 12 + o, 7, 11, SHIRT); R(10, 13 + o, 2, 10, SHIRTD); R(5, 12 + o, 7, 1, '#ffffff'); R(5, 22 + o, 7, 1, '#6a4a32');
    const as = idle ? 0 : (pose === 0 ? 2 : pose === 2 ? -2 : 0);
    R(7 + (armUp ? -3 : as), 13 + o, 3, 7 - armUp, SHIRTD); R(7 + (armUp ? -3 : as), 20 + o - armUp, 3, 2, SK);
    R(3, 2 + o, 10, 10, SK); R(2, 7 + o, 1, 2, SK); R(3, 11 + o, 10, 1, SKD);
    R(3, 0 + o, 11, 4, HAIR); R(9, 2 + o, 5, 7, HAIR); R(4, 0 + o, 6, 1, HAIRL); R(10, 8 + o, 3, 1, HAIRD);
    R(10, 6 + o, 2, 2, SKD);
    if (eyesClosed) R(4, 8 + o, 2, 1, '#7a4a32'); else { R(4, 6 + o, 2, 3, '#2a2030'); R(4, 6 + o, 1, 1, '#ffffff'); }
    R(3, 9 + o, 1, 1, '#f0a090'); R(3, 10 + o, 2, 1, '#c06a50');
  }
}

export function charSheet() {
  const dirs = ['down', 'up', 'left', 'right'], sheet = {};
  for (const d of dirs) {
    sheet[d] = [0, 1, 2, 3].map((f) => makeSprite(16, 30, (p) => drawChar(p, d, f)));
    sheet[d + 'Idle'] = makeSprite(16, 30, (p) => drawChar(p, d, 'idle'));
    sheet[d + 'Use'] = makeSprite(16, 30, (p) => drawChar(p, d, 'idle', { armUp: 4 }));
  }
  const lie = (closed) => {
    const src = makeSprite(16, 30, (p) => drawChar(p, 'down', 'idle', { eyesClosed: closed }));
    const c = canvas(src.height, src.width), ctx = c.getContext('2d');
    ctx.translate(0, src.width); ctx.rotate(-Math.PI / 2); ctx.drawImage(src, 0, 0);
    return c;
  };
  sheet.lie = lie(true); sheet.lieOpen = lie(false);
  return sheet;
}

// ---------- gereedschap (pictogrammen; ook klein in de hand) ----------
export const TOOL_ICONS = {
  hand: (p) => { p.rect(4, 6, 8, 7, '#f8c898'); p.rect(4, 2, 2, 5, '#f8c898'); p.rect(7, 1, 2, 6, '#f8c898'); p.rect(10, 2, 2, 5, '#f8c898'); p.rect(12, 7, 2, 4, '#f8c898'); p.rect(5, 12, 6, 2, '#d89870'); },
  hoe: (p) => { p.line(3, 14, 11, 4, '#a8743e'); p.line(4, 14, 12, 4, '#c89058'); p.rect(9, 1, 6, 3, '#9aa4b0'); p.rect(9, 1, 6, 1, '#e0e8f0'); },
  can: (p) => { p.rect(2, 6, 9, 8, '#4a90d0'); p.rect(2, 6, 9, 1, '#8ac0f0'); p.rect(10, 8, 3, 2, '#4a90d0'); p.rect(12, 5, 3, 3, '#4a90d0'); p.rect(4, 3, 5, 3, '#2a6aa8'); },
  seeds: (p) => { p.rect(3, 4, 10, 11, '#e8d098'); p.rect(3, 4, 10, 2, '#c0a070'); p.rect(6, 8, 4, 4, '#6ab04a'); p.px(7, 9, '#a8e070'); },
  vacuum: (p) => { p.rect(2, 9, 9, 5, '#d04a4a'); p.rect(2, 9, 9, 1, '#f08a8a'); p.rect(3, 14, 2, 1, '#333'); p.rect(8, 14, 2, 1, '#333'); p.line(10, 9, 13, 2, '#555'); p.rect(12, 1, 3, 2, '#333'); },
  sponge: (p) => { p.rect(2, 6, 11, 7, '#f0d040'); p.rect(2, 6, 11, 2, '#6ab04a'); p.px(6, 10, '#c8a820'); p.px(10, 11, '#c8a820'); p.rect(12, 2, 2, 2, '#bfe4ff'); p.px(10, 3, '#bfe4ff'); },
};
export function toolIcon(name) { return makeSprite(16, 16, TOOL_ICONS[name]); }

export { rgb, shade, hex, mix, canvas, Pen, makeSprite };
