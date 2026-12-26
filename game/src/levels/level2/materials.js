// Vloer- en grondmaterialen in 16-bit stijl: weinig ruis, duidelijke tegels/planken, verzadigde kleuren.
// Per pixel een kleur, in wereldcoördinaten (16 px = 1 m) zodat alles naadloos doorloopt.
import { hash, vnoise, mix } from './pix.js';

const pick = (v, cols) => cols[Math.min(cols.length - 1, Math.floor(v * cols.length))];

export const MAT = {
  grass(x, y) {
    // zonnig gazon: grote zachte vlekken, daarover losse sprietjes in lichte en donkere tinten
    const n = vnoise(x, y, 26, 1) * 0.7 + vnoise(x, y, 9, 2) * 0.3 + (((x + y) & 1) ? 0.03 : -0.03);
    let k = n < 0.34 ? 0 : n < 0.55 ? 1 : n < 0.74 ? 2 : 3;
    const cols = [[78, 146, 48], [94, 164, 52], [110, 180, 56], [130, 196, 64]];
    const tx = Math.floor(x / 5), ty = Math.floor(y / 4), lx = x - tx * 5, ly = y - ty * 4, h = hash(tx, ty, 3);
    const ox = Math.floor(hash(tx, ty, 4) * 3), oy = Math.floor(hash(tx, ty, 5) * 2);
    if (h < 0.5) {
      if (lx === ox && (ly === oy || ly === oy + 1)) return [162, 214, 84];
      if (lx === ox + 1 && (ly === oy + 1 || ly === oy + 2)) return [62, 128, 46];
      if (h < 0.2 && lx === ox + 2 && ly === oy) return [146, 204, 76];
    } else if (h < 0.68 && lx === ox && ly === oy + 1) return [66, 132, 46];
    if (hash(tx, ty, 9) < 0.012) { if (lx === 2 && ly === 2) return [252, 226, 96]; if ((lx === 1 || lx === 3) && ly === 2) return [252, 252, 244]; if (lx === 2 && (ly === 1 || ly === 3)) return [252, 252, 244]; }
    return cols[k];
  },
  wild(x, y) { // ruig groen buiten de tuin
    const c = MAT.grass(x + 700, y + 300);
    return mix([c[0] * 0.72, c[1] * 0.8, c[2] * 0.86], [40, 90, 60], 0.18);
  },
  soil(x, y) {
    const n = vnoise(x, y, 5, 50), h = hash(x, y, 52);
    let c = n < 0.35 ? [98, 64, 44] : n < 0.7 ? [114, 76, 50] : [130, 88, 58];
    if (h < 0.05) c = [74, 48, 36]; else if (h > 0.965) c = [164, 122, 84];
    else if (hash(x >> 1, y >> 1, 53) < 0.05) c = [148, 104, 70];
    return c;
  },
  border(x, y) { // beplante rand: aarde met bladafval
    const h = hash(x >> 1, y, 57);
    if (h < 0.08) return [70, 116, 54]; if (h > 0.96) return [178, 122, 62];
    return mix(MAT.soil(x, y), [58, 56, 40], 0.35);
  },
  patio(x, y) { // grijze betontegels, per vier omlijst door een rij klinkers (zoals op de foto's)
    const P = 23, tx = Math.floor(x / P), ty = Math.floor(y / P), lx = x - tx * P, ly = y - ty * P;
    if (lx >= 19 || ly >= 19) {
      const along = lx >= 19 ? y : x, ac = lx >= 19 ? lx - 19 : ly - 19;
      if (ac === 0 || ac === 3) return hash(x, y, 21) < 0.42 ? [98, 124, 62] : [104, 92, 78];
      const b = Math.floor(along / 5); if (along - b * 5 === 4) return [104, 92, 78];
      return pick(hash(b, tx * 7 + ty, 24), [[158, 116, 84], [142, 104, 80], [170, 130, 94], [132, 108, 92]]);
    }
    const sx = lx < 9 ? lx : lx - 10, sy = ly < 9 ? ly : ly - 10;
    if (lx === 9 || ly === 9) return hash(x, y, 21) < 0.35 ? [104, 128, 70] : [120, 116, 104];
    const s = hash(tx * 2 + (lx > 9 ? 1 : 0), ty * 2 + (ly > 9 ? 1 : 0), 22);
    let c = pick(s, [[178, 174, 160], [188, 184, 168], [170, 164, 152], [194, 188, 174]]);
    if (sy === 0 || sx === 0) c = mix(c, [226, 222, 206], 0.5); else if (sy === 8 || sx === 8) c = mix(c, [128, 122, 112], 0.5);
    const g = hash(x, y, 23); if (g < 0.06) c = mix(c, [120, 116, 104], 0.5); else if (g > 0.95) c = mix(c, [232, 228, 214], 0.5);
    if (vnoise(x, y, 7, 25) > 0.8) c = mix(c, [136, 150, 104], 0.4);
    return c;
  },
  klinker(x, y) { // oud klinkerpad in gemengde bruinen
    const row = Math.floor(y / 3), off = (row & 1) * 3, bx = Math.floor((x + off) / 6), lx = (x + off) - bx * 6, ly = y - row * 3;
    if (lx === 5 || ly === 2) return hash(x, y, 33) < 0.16 ? [92, 116, 58] : [92, 74, 62];
    const c = pick(hash(bx, row, 32), [[156, 118, 90], [168, 134, 100], [140, 106, 88], [178, 146, 108], [150, 110, 80], [128, 104, 92]]);
    return ly === 0 ? mix(c, [226, 196, 156], 0.28) : c;
  },
  driveway(x, y) { return mix(MAT.klinker(y, x), [186, 164, 116], 0.3); },
  kerb(x, y) { // donkere opsluitband met groen
    if (hash(x >> 1, y >> 1, 36) < 0.24) return [104, 148, 62];
    return Math.floor(y / 6) !== Math.floor((y - 1) / 6) ? [64, 60, 60] : pick(hash(0, Math.floor(y / 6), 35), [[108, 102, 100], [120, 112, 106], [96, 90, 92]]);
  },
  wallTop(x, y) { // bovenkant van het lage stenen muurtje langs het gazon
    const b = Math.floor(y / 4);
    if (y - b * 4 === 3) return [96, 62, 50];
    return mix(pick(hash(b, 1, 38), [[172, 108, 78], [156, 96, 74], [184, 122, 88], [146, 94, 80]]), [232, 190, 150], y - b * 4 === 0 ? 0.3 : 0);
  },
  gravel(x, y) { // wit split
    const cx = Math.floor((x + (Math.floor(y / 2) & 1)) / 3), cy = Math.floor(y / 2), h = hash(cx, cy, 41), lx = x + (cy & 1) - cx * 3, ly = y - cy * 2;
    if (h < 0.1) return [150, 144, 132];
    if (ly === 1 && lx === 2) return [158, 152, 140];
    const c = pick(hash(cx, cy, 42), [[214, 208, 194], [226, 221, 208], [204, 196, 180], [236, 232, 222]]);
    return ly === 0 && lx === 0 ? [250, 248, 240] : c;
  },
  oak(x, y) { // vloer beneden: warm eiken met nerf
    const row = Math.floor(y / 5), ly = y - row * 5, len = 34 + Math.floor(hash(row, 0, 61) * 22), off = Math.floor(hash(row, 1, 62) * len), bx = Math.floor((x + off) / len), lx = x + off - bx * len;
    if (ly === 4) return [128, 92, 60];
    if (lx === 0) return [134, 98, 64];
    let c = pick(hash(bx, row, 63), [[190, 146, 100], [180, 136, 92], [200, 156, 110], [174, 132, 92]]);
    if (vnoise(x, row * 17 + ly * 5, 8, 64) > 0.66) c = mix(c, [146, 106, 70], 0.45);
    return ly === 0 ? mix(c, [232, 196, 146], 0.4) : c;
  },
  oakPale(x, y) { return mix(MAT.oak(x, y), [226, 214, 196], 0.42); },
  darkwood(x, y) { // slaapkamer: oude roodbruine delen (noord-zuid)
    return mix(MAT.pine(x, y), [104, 58, 40], 0.48);
  },
  pine(x, y) { // zolder: oranje vurenhout met noesten
    const col = Math.floor(x / 6), lx = x - col * 6, seg = Math.floor((y + hash(col, 2, 70) * 60) / 52);
    if (lx === 5) return [150, 88, 44];
    let c = pick(hash(col, seg, 71), [[222, 148, 82], [212, 136, 72], [232, 162, 96], [204, 130, 72]]);
    if (vnoise(col * 23 + lx * 4, y, 9, 72) > 0.68) c = mix(c, [176, 104, 54], 0.5);
    if (lx > 0 && lx < 4 && hash(col, y >> 2, 73) < 0.035) return [138, 78, 40];
    return lx === 0 ? mix(c, [252, 206, 142], 0.45) : c;
  },
  terracotta(x, y) { // plavuizen in ruitpatroon
    const u = x + y, v = x - y + 4000, S = 10, tu = Math.floor(u / S), tv = Math.floor(v / S), lu = u - tu * S, lv = v - tv * S;
    if (lu === 0 || lv === 0) return [186, 152, 128];
    const c = pick(hash(tu, tv, 81), [[190, 108, 74], [178, 96, 66], [202, 122, 84], [168, 90, 66]]);
    return (lu === 1 || lv === 1) ? mix(c, [236, 172, 130], 0.4) : (lu >= S - 2 && lv >= S - 2) ? mix(c, [130, 70, 52], 0.3) : c;
  },
  whiteTile(x, y) {
    if (x % 6 === 5 || y % 6 === 5) return [186, 190, 192];
    return (x % 6 === 0 || y % 6 === 0) ? [250, 250, 248] : pick(hash(Math.floor(x / 6), Math.floor(y / 6), 82), [[230, 232, 230], [236, 238, 236]]);
  },
  bathWood(x, y) { return mix(MAT.oak(x, y), [236, 214, 180], 0.3); },
  roofInside() { return [32, 26, 30]; },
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
