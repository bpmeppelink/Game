// Vloer- en grondmaterialen: per pixel een kleur, in wereldcoördinaten zodat alles naadloos doorloopt.
import { hash, vnoise, mix } from './pix.js';

const J = (x, y, s, a) => (hash(x, y, s) - 0.5) * a; // kleine ruis

export const MAT = {
  grass(x, y) {
    const n = vnoise(x, y, 26, 1) * 0.6 + vnoise(x, y, 7, 2) * 0.4;
    let c = mix([74, 140, 52], [128, 186, 70], n);
    const h = hash(x, y, 3);
    if (h < 0.09) c = mix(c, [168, 214, 96], 0.55);      // lichte grassprietjes
    else if (h > 0.93) c = mix(c, [40, 92, 38], 0.5);   // donkere plukjes
    // sprietjes: kort verticaal streepje
    if (hash(x, y - 1, 3) < 0.05) c = mix(c, [150, 204, 88], 0.4);
    if (hash(x >> 1, y >> 1, 9) < 0.0025) c = [246, 244, 232]; // madeliefje
    if (hash((x - 1) >> 1, y >> 1, 9) < 0.0025 && hash(x, y, 10) < 0.5) c = [246, 210, 70];
    return c;
  },
  lawnShade(x, y) { return mix(MAT.grass(x, y), [40, 80, 50], 0.25); },
  patio(x, y) {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16), lx = x - tx * 16, ly = y - ty * 16;
    if (lx === 0 || ly === 0) {
      const moss = hash(x, y, 21) < 0.25;
      return moss ? [96, 120, 70] : [128, 118, 104];
    }
    const v = hash(tx, ty, 22) * 0.18;
    let c = mix([164, 160, 148], [196, 190, 172], v * 4);
    c = mix(c, [120, 116, 108], Math.max(0, vnoise(x, y, 5, 23) - 0.62) * 1.2);
    if (lx === 1 || ly === 1) c = mix(c, [214, 210, 196], 0.35);
    if (hash(x, y, 24) < 0.05) c = mix(c, [140, 136, 126], 0.6);
    return c;
  },
  klinker(x, y) {
    // halfsteens verband van ouderwetse rode klinkers
    const row = Math.floor(y / 4), off = (row & 1) * 4;
    const bx = Math.floor((x + off) / 8), lx = (x + off) - bx * 8, ly = y - row * 4;
    if (lx === 0 || ly === 0) return hash(x, y, 31) < 0.3 ? [104, 116, 70] : [150, 132, 104];
    const v = hash(bx, row, 32);
    let c = v < 0.33 ? [150, 84, 62] : v < 0.66 ? [128, 74, 58] : [166, 102, 74];
    c = mix(c, [86, 56, 48], J(x, y, 33, 0.3) + 0.1);
    if (ly === 1) c = mix(c, [200, 140, 104], 0.25);
    return c;
  },
  gravel(x, y) {
    const h = hash(x, y, 41);
    let c = mix([170, 164, 150], [214, 208, 192], vnoise(x, y, 3, 42));
    if (h < 0.18) c = [130, 124, 116]; else if (h > 0.9) c = [236, 232, 220];
    return c;
  },
  soil(x, y) {
    let c = mix([82, 58, 42], [110, 80, 56], vnoise(x, y, 4, 51));
    if (hash(x, y, 52) < 0.1) c = [60, 42, 32];
    return c;
  },
  oak(x, y) { // lichte eiken vinyl planken (noord-zuid)
    const px = Math.floor(x / 6), lx = x - px * 6;
    const len = 40 + Math.floor(hash(px, 0, 61) * 30), off = Math.floor(hash(px, 1, 62) * len);
    const py = Math.floor((y + off) / len), ly = (y + off) % len;
    if (lx === 0) return [150, 116, 78];
    if (ly === 0) return [160, 124, 84];
    let c = mix([206, 170, 122], [222, 190, 142], hash(px, py, 63));
    c = mix(c, [176, 136, 92], vnoise(x * 3, y * 0.4, 6, 64) * 0.35);
    return c;
  },
  oakPale(x, y) { return mix(MAT.oak(x, y), [236, 222, 200], 0.3); },
  pine(x, y) { // zolder: brede vurenhouten delen, oranjig
    const px = Math.floor(x / 8), lx = x - px * 8;
    if (lx === 0) return [128, 76, 40];
    let c = mix([214, 146, 82], [232, 170, 104], hash(px, Math.floor(y / 90), 71));
    if (vnoise(x * 4, y * 0.3, 8, 72 + px) > 0.72) c = mix(c, [176, 104, 54], 0.5);
    if (hash(px, Math.floor(y / 3), 73) < 0.03) c = mix(c, [120, 70, 40], 0.6); // knoestje
    return c;
  },
  terracotta(x, y) { // plavuizen in ruitpatroon
    const u = x + y, v = x - y + 4000;
    const tu = Math.floor(u / 14), tv = Math.floor(v / 14), lu = u - tu * 14, lv = v - tv * 14;
    if (lu === 0 || lv === 0) return [176, 150, 126];
    let c = mix([170, 88, 56], [196, 112, 70], hash(tu, tv, 81));
    c = mix(c, [150, 74, 50], vnoise(x, y, 4, 82) * 0.3);
    if (lu === 1 || lv === 1) c = mix(c, [220, 150, 110], 0.25);
    return c;
  },
  whiteTile(x, y) {
    if (x % 7 === 0 || y % 7 === 0) return [196, 198, 196];
    return mix([234, 236, 234], [246, 246, 244], hash(Math.floor(x / 7), Math.floor(y / 7), 91));
  },
  greyTile(x, y) {
    if (x % 18 === 0 || y % 18 === 0) return [112, 112, 112];
    return mix([150, 150, 148], [170, 168, 166], vnoise(x, y, 9, 92));
  },
  driveway(x, y) { return mix(MAT.klinker(y, x), [120, 110, 90], 0.12); },
  // zolder: schuin dak van binnen: witte vlakken met donkere oude balken
  roofInside(x, y) {
    const b = (x + 3) % 22;
    if (b < 4) {
      const c = mix([76, 54, 40], [104, 76, 54], hash(Math.floor(x / 22), Math.floor(y / 5), 101));
      return b === 0 ? [48, 34, 28] : mix(c, [40, 28, 22], vnoise(x, y, 3, 102) * 0.4);
    }
    return mix([226, 220, 208], [240, 236, 226], vnoise(x, y, 7, 103));
  },
  dark(x, y) { return [24, 22, 26]; },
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
