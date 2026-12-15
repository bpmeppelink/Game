// Vloer- en grondmaterialen in 16-bit stijl: weinig ruis, duidelijke tegels/planken, verzadigde kleuren.
// Per pixel een kleur, in wereldcoördinaten (16 px = 1 m) zodat alles naadloos doorloopt.
import { hash, vnoise, mix } from './pix.js';

const pick = (v, cols) => cols[Math.min(cols.length - 1, Math.floor(v * cols.length))];

export const MAT = {
  grass(x, y) {
    // grote zachte vlekken in 3 tinten, plus handgetekende grasplukjes per tegel
    const n = vnoise(x, y, 22, 1);
    let c = n < 0.38 ? [92, 168, 56] : n < 0.7 ? [104, 180, 60] : [118, 192, 66];
    const tx = Math.floor(x / 8), ty = Math.floor(y / 8), lx = x - tx * 8, ly = y - ty * 8;
    const h = hash(tx, ty, 3);
    if (h < 0.45) { // plukje: V-vorm
      const ox = 2 + Math.floor(hash(tx, ty, 4) * 3), oy = 2 + Math.floor(hash(tx, ty, 5) * 3);
      const dx = lx - ox, dy = ly - oy;
      if ((dy === 0 && (dx === 0 || dx === 2)) || (dy === 1 && dx === 1)) c = [64, 136, 48];
      if (dy === -1 && (dx === 0 || dx === 2)) c = [150, 212, 86];
    }
    if (hash(tx, ty, 9) < 0.025 && lx === 4 && ly === 4) c = [250, 250, 240];      // madeliefje
    if (hash(tx, ty, 9) < 0.025 && lx === 5 && ly === 4) c = [250, 214, 70];
    return c;
  },
  soil(x, y) {
    const tx = Math.floor(x / 4), ty = Math.floor(y / 4);
    let c = hash(tx, ty, 51) < 0.5 ? [146, 98, 60] : [136, 90, 56];
    if (hash(x, y, 52) < 0.06) c = [104, 70, 46];
    if (hash(x, y, 53) < 0.03) c = [170, 124, 84];
    return c;
  },
  patio(x, y) { // betontegels van 50 cm
    const tx = Math.floor(x / 8), ty = Math.floor(y / 8), lx = x - tx * 8, ly = y - ty * 8;
    if (lx === 7 || ly === 7) return hash(x, y, 21) < 0.2 ? [104, 140, 72] : [148, 138, 122];
    const base = pick(hash(tx, ty, 22), [[206, 198, 180], [214, 206, 188], [198, 192, 176]]);
    if (lx === 0 || ly === 0) return mix(base, [244, 238, 222], 0.55);
    if (lx === 6 || ly === 6) return mix(base, [150, 140, 124], 0.35);
    return base;
  },
  klinker(x, y) { // rode klinkers, halfsteens
    const row = Math.floor(y / 3), off = (row & 1) * 3;
    const bx = Math.floor((x + off) / 6), lx = (x + off) - bx * 6, ly = y - row * 3;
    if (lx === 5 || ly === 2) return [118, 70, 54];
    const c = pick(hash(bx, row, 32), [[184, 96, 64], [168, 86, 60], [196, 110, 72]]);
    return ly === 0 ? mix(c, [236, 160, 112], 0.35) : c;
  },
  gravel(x, y) {
    const h = hash(x >> 1, y >> 1, 41);
    if (h < 0.16) return [160, 152, 138];
    if (h > 0.88) return [242, 238, 224];
    return h < 0.5 ? [208, 200, 182] : [220, 212, 194];
  },
  oak(x, y) { // lichte eiken planken (oost-west), 4 px hoog
    const row = Math.floor(y / 4), ly = y - row * 4;
    const len = 22 + Math.floor(hash(row, 0, 61) * 18), off = Math.floor(hash(row, 1, 62) * len);
    const bx = Math.floor((x + off) / len), lx = (x + off) - bx * len;
    if (ly === 3) return [168, 118, 72];
    if (lx === 0) return [176, 124, 76];
    const c = pick(hash(bx, row, 63), [[226, 180, 122], [218, 172, 114], [232, 190, 132]]);
    return ly === 0 ? mix(c, [248, 220, 170], 0.4) : c;
  },
  oakPale(x, y) { return mix(MAT.oak(x, y), [244, 232, 208], 0.3); },
  pine(x, y) { // zolder: brede oranjige vurenhouten delen (noord-zuid)
    const col = Math.floor(x / 5), lx = x - col * 5;
    if (lx === 4) return [150, 86, 44];
    const c = pick(hash(col, Math.floor(y / 40), 71), [[232, 152, 84], [222, 142, 76], [240, 164, 94]]);
    if (lx === 0) return mix(c, [252, 196, 130], 0.4);
    if (hash(col, y >> 1, 73) < 0.04) return [176, 100, 52];
    return c;
  },
  terracotta(x, y) { // plavuizen in ruitpatroon
    const u = x + y, v = x - y + 4000;
    const tu = Math.floor(u / 8), tv = Math.floor(v / 8), lu = u - tu * 8, lv = v - tv * 8;
    if (lu === 0 || lv === 0) return [196, 168, 140];
    const c = pick(hash(tu, tv, 81), [[196, 98, 60], [184, 90, 56], [206, 112, 68]]);
    return (lu === 1 || lv === 1) ? mix(c, [236, 156, 110], 0.4) : c;
  },
  whiteTile(x, y) {
    if (x % 4 === 3 || y % 4 === 3) return [190, 196, 200];
    return (x % 4 === 0 || y % 4 === 0) ? [252, 252, 250] : [236, 240, 240];
  },
  greyTile(x, y) {
    if (x % 8 === 7 || y % 8 === 7) return [104, 106, 110];
    return (x % 8 === 0 || y % 8 === 0) ? [176, 178, 180] : [150, 152, 156];
  },
  driveway(x, y) { return mix(MAT.klinker(y, x), [140, 130, 110], 0.18); },
  roofInside(x, y) { // zolder: schuin dak van binnen, witte vlakken met oude donkere balken
    const b = (x + 2) % 12;
    if (b < 3) return b === 0 ? [70, 44, 30] : [112, 74, 48];
    return (y % 16 === 0) ? [214, 206, 190] : [236, 230, 216];
  },
  lawnEdge(x, y) { return MAT.klinker(x, y); },
  dark() { return [34, 28, 30]; },
};

// Vul een rechthoek (wereldpixels) in een ImageData-buffer met een materiaal
export function paint(img, x0, y0, x1, y1, fn, ox = 0, oy = 0) {
  const W = img.width, H = img.height, d = img.data;
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
  x1 = Math.min(W, Math.round(x1)); y1 = Math.min(H, Math.round(y1));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const c = fn(x + ox, y + oy), i = (y * W + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
}
