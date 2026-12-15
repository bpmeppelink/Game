// De tuin achter het huis (naar de foto's), en de achtergevel + het dak van buiten.
import { PPM, hex, shade, mix, hash, makeSprite, canvas, rng } from './pix.js';
import * as S from './sprites.js';
import { C } from './world.js';

export const HX = 5, HY = 2;                 // linksboven van het huis in de wereld (m)
export const HW = 9.0, HD = 14.08;           // maat van het huis (m), gedraaid: tuinkant onder
export const FACADE = 40;                    // hoogte achtergevel in px
export const WORLD_W = 19.5, WORLD_H = 37.5;
const P = (m) => Math.round(m * PPM);

export const KITCHEN_DOOR = [2.89, 4.61], LIVING_DOOR = [5.1, 7.02];
export const KITCHEN_WIN = [1.32, 2.18], LIVING_WIN = [7.51, 8.38];

export function buildGarden(f) {
  const shadows = [];
  const addShadow = (x, y, rx, ry) => shadows.push({ x, y, rx, ry });

  // buren / buiten de kaart
  f.paintOnly([0, 0, WORLD_W, WORLD_H], (x, y) => (hash(x >> 2, y >> 2, 5) < 0.5 ? [64, 120, 52] : [72, 130, 56]));
  f.ground([HX + HW, 4.2, HX + HW + 1.6, HY + HD], 'gravel');
  f.ground([HX - 0.2, HY + HD, 15.4, HY + HD + 3.1], 'patio');
  const Y0 = HY + HD + 3.1; // 19.18
  f.ground([5.2, Y0, 13.1, 29.5], 'klinker');
  f.ground([5.45, Y0 + 0.25, 12.85, 29.25], 'grass');
  f.ground([2.2, HY + HD, 5.2, 27.2], 'soil');
  f.ground([2.2, HY + HD, 4.9, 17.4], 'patio');
  f.ground([13.1, Y0, 14.3, 31.0], 'klinker');
  f.ground([14.3, Y0, 16.6, 31.0], 'gravel');
  f.ground([5.2, 29.5, 11.0, 35.4], 'patio');
  f.ground([0.4, 31.0, 5.2, 37.5], 'driveway');
  f.ground([11.0, 31.0, 16.6, 35.4], 'patio');
  f.ground([11.0, 29.5, 13.1, 31.0], 'patio');

  // moestuinbakken (gemetselde rand, grond erin is beplantbaar)
  for (const y0 of [20, 24, 28]) {
    f.ground([14.8, y0 - 0.2, 16.2, y0 + 2.2], 'klinker');
    f.ground([15.0, y0, 16.0, y0 + 2.0], 'soil');
    f.decals.push({ img: S.raisedBedRim(1.4, 2.1), x: P(14.8) - 1, y: P(y0 - 0.2) - 1, late: true });
  }

  // grenzen
  f.add(S.hedge(P(2.8), P(37.5) - 10, 10, '#3a7a32', 12), 16.6 + 1.4, 37.5, { base: 37.6, solid: [16.6, 0, WORLD_W, WORLD_H] });
  f.add(S.hedge(P(11.4), P(1.6), 12, '#3d8034', 13), 5.2 + 5.7, 37.5, { base: 37.4, solid: [5.2, 35.4, 16.6, WORLD_H] });
  f.block([1.9, HY + HD - 0.2, 2.2, 31.0]);
  f.add(S.fenceTop(P(31 - HY - HD) - 18), 2.05, 31.0, { base: 31.0 });
  f.block([0, 0, HX, HY + HD - 0.2]);
  f.add(S.fence(P(3.3), 20), 3.55, HY + HD - 0.05, { base: HY + HD - 0.1 });
  f.block([0, 0, WORLD_W, HY]);
  f.block([HX + HW, 0, 16.6, 4.2]);
  f.add(S.fence(P(1.6), 18, '#8a6a50'), HX + HW + 0.8, 4.3, { base: 4.25 });
  f.block([0, 31, 0.4, WORLD_H]);
  f.add(S.hedge(P(4.6), P(13.6), 10, '#3f7a36', 14), 2.3, HY + HD - 0.3, { base: HY + HD - 0.5 });

  // perenboom met lampion
  const pearE = f.add(S.tree({ crownR: 32, crownRy: 23, trunkH: 22, trunkW: 6, color: '#4a9238', seed: 3, fruit: '#d8d060', lantern: true, gnarly: true }), 14.0, 18.7, { solid: [13.75, 18.45, 14.25, 18.75] });
  pearE.sway = 1;
  addShadow(P(14.0) + 12, P(18.7) - 20, 34, 17);
  // terras
  f.add(S.blackChair(), HX + 5.7, HY + HD + 1.5, { solid: [HX + 5.45, HY + HD + 1.15, HX + 5.95, HY + HD + 1.5] });
  f.add(S.blackChair(), HX + 6.9, HY + HD + 1.5, { solid: [HX + 6.65, HY + HD + 1.15, HX + 7.15, HY + HD + 1.5] });
  f.add(S.smallTable(), HX + 6.3, HY + HD + 1.35, { solid: [HX + 6.1, HY + HD + 1.15, HX + 6.5, HY + HD + 1.35] });
  f.add(S.whiteBench(), HX + 8.1, HY + HD + 0.75, { solid: [HX + 7.5, HY + HD + 0.4, HX + 8.7, HY + HD + 0.75] });
  f.add(S.zincTub(), HX + 4.85, HY + HD + 0.9, { solid: [HX + 4.45, HY + HD + 0.55, HX + 5.25, HY + HD + 0.9] });
  f.add(S.pot('#4a74b8', '#4f9a44'), HX + 4.4, HY + HD + 0.55, { solid: [HX + 4.2, HY + HD + 0.3, HX + 4.6, HY + HD + 0.55] });
  f.add(S.picnicTable(), HX + 1.4, HY + HD + 2.2, { solid: [HX + 0.5, HY + HD + 1.15, HX + 2.3, HY + HD + 2.2] });
  f.add(S.rainBarrel(), HX + 0.25, HY + HD + 0.75, { solid: [HX + 0.0, HY + HD + 0.35, HX + 0.55, HY + HD + 0.75] });
  f.crateEntity = f.add(S.crate(), 12.2, HY + HD + 2.9, { solid: [11.65, HY + HD + 2.45, 12.75, HY + HD + 2.9] });
  f.rackEntity = f.add(S.dryingRack(false), 10.6, HY + HD + 2.85, { solid: [9.85, HY + HD + 2.6, 11.35, HY + HD + 2.85] });

  // border
  const plants = [['hydr', 3.2, 19.6], ['hosta', 4.6, 20.6], ['bush', 3.4, 18.4, '#5a9a44'], ['bush', 4.5, 27.0, '#4a8a3c']];
  let sd = 20;
  for (const [k, x, y, col] of plants) {
    sd++;
    if (k === 'hydr') { f.add(S.hydrangea(sd), x, y, { solid: [x - 0.55, y - 0.4, x + 0.55, y] }); addShadow(P(x) + 2, P(y) - 2, 11, 4); }
    if (k === 'hosta') f.add(S.hosta(sd), x, y, { solid: [x - 0.3, y - 0.25, x + 0.3, y] });
    if (k === 'bush') { f.add(S.bush(20, 17, col, sd, ['#f8f6ec']), x, y, { solid: [x - 0.55, y - 0.4, x + 0.55, y] }); addShadow(P(x) + 3, P(y) - 3, 11, 5); }
  }
  f.add(S.tree({ crownR: 22, crownRy: 17, trunkH: 18, trunkW: 5, color: '#3f8a34', seed: 8 }), 3.1, 27.0, { solid: [2.95, 26.8, 3.3, 27.0] });
  addShadow(P(3.1) + 9, P(27) - 20, 23, 13);
  for (const [x, s, r] of [[7.2, 51, 20], [10.4, 52, 23], [13.8, 53, 19], [17.6, 54, 25], [18.8, 55, 20]]) {
    f.add(S.tree({ crownR: r, crownRy: Math.round(r * 0.75), trunkH: 15, trunkW: 4, color: s % 2 ? '#357a30' : '#3f8838', seed: s }), x, 37.4, { base: 37.45 });
  }
  for (const [y, s] of [[8, 61], [14, 62], [22, 63], [30, 64]]) f.add(S.tree({ crownR: 20, crownRy: 15, trunkH: 15, trunkW: 4, color: '#3a7a33', seed: s }), 18.4, y, { base: y });

  // klimrekken bij de moestuin
  f.add(S.trellis(5), 14.55, 23.6, { solid: [14.35, 23.4, 14.75, 23.6] });
  f.add(S.trellis(6), 14.55, 27.6, { solid: [14.35, 27.4, 14.75, 27.6] });
  f.add(S.coldFrame(16, 9), 15.5, 31.0, { solid: [15.0, 30.4, 16.0, 31.0] });

  // schuur, oprit, kliko's
  f.shedEntity = f.add(S.shed(3.3, 2.6), 2.3, 31.0, { solid: [0.4, 27.6, 4.2, 31.0] });
  f.add(S.woodStack(18), 4.6, 30.9, { solid: [4.2, 30.4, 5.0, 30.9] });
  f.binsEntity = f.add(S.bins(), 4.75, 31.6, { solid: [4.45, 31.2, 5.1, 31.6] });
  addShadow(P(2.3) + 4, P(28.6), 29, 13);
  f.add(S.tree({ crownR: 26, crownRy: 20, trunkH: 26, trunkW: 5, color: '#4a9a3c', seed: 71 }), 0.9, 35.6, { solid: [0.75, 35.4, 1.1, 35.6] });

  // lounge-terras met pergola
  f.add(S.loungeSofa(2.6, 0.8), 8.2, 31.8, { solid: [6.9, 31.0, 9.5, 31.8] });
  f.add(S.loungeChair(), 6.2, 33.2, { solid: [5.7, 32.1, 6.7, 33.2] });
  f.add(S.woodBlock(13, 9), 8.6, 33.0, { solid: [8.2, 32.5, 9.0, 33.0] });
  f.add(S.woodBlock(10, 8), 9.4, 33.2, {});
  f.add(S.fireBowl(), 7.2, 34.6, { solid: [6.9, 34.3, 7.5, 34.6] });
  for (const [x, y] of [[5.4, 30.0], [10.7, 30.0], [5.4, 35.0], [10.7, 35.0], [8.05, 30.0], [8.05, 35.0]]) f.add(S.post(30), x, y + 0.05, { solid: [x - 0.1, y - 0.1, x + 0.1, y + 0.05] });
  f.addOverhead(S.pergolaBeams(5.3, 5.0), 8.05, 35.05 - 30 / PPM, { group: 'pergola' });
  f.add(S.bush(13, 28, '#4a9a3a', 81, ['#c0a8e4']), 5.45, 30.05, { base: 30.1 });

  // veranda
  f.add(S.block(4.6, 0.7, 6, '#d8d4cc', '#b0aca4'), 13.7, 32.4, { solid: [11.4, 31.7, 16.0, 32.4] });
  f.add(S.block(0.7, 2.6, 6, '#d8d4cc', '#b0aca4'), 15.65, 35.0, { solid: [15.3, 32.4, 16.0, 35.0] });
  for (let x = 11.8; x < 15.6; x += 0.6) f.add(S.block(0.5, 0.25, 4, '#7a7e88', '#5e626c'), x + 0.25, 31.95, { base: 32.5 });
  f.add(S.oliveTree(), 12.0, 34.6, { solid: [11.75, 34.3, 12.25, 34.6] });
  f.add(S.pot('#3a3c40', '#4e9a46', ['#9a6ad0', '#c08ae0'], 8, 7), 13.6, 34.9, { solid: [13.35, 34.6, 13.85, 34.9] });
  f.block([11.0, 35.2, 16.6, 35.4]);
  const roof = f.addOverhead(S.verandaRoof(5.4, 4.0), 13.8, 35.4, { group: 'veranda' });
  roof.zone = [11.0, 31.0, 16.6, 35.4];

  // achtergevel + dak
  const he = f.add(makeHouseExterior(), HX + HW / 2, HY + HD, { base: HY + HD + 0.01, group: 'roof' });
  he.x = P(HX) - 3;
  f.houseEntity = he;

  // schaduwen
  const sc = canvas(f.w, f.h), sx = sc.getContext('2d');
  sx.fillStyle = 'rgb(18,40,26)';
  for (const s of shadows) { sx.beginPath(); sx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2); sx.fill(); }
  sx.globalCompositeOperation = 'destination-out';
  const r = rng(77);
  for (const s of shadows) for (let i = 0; i < s.rx * s.ry / 30; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    sx.fillRect(Math.round(s.x + Math.cos(a) * d * s.rx), Math.round(s.y + Math.sin(a) * d * s.ry), 2, 1);
  }
  sx.globalCompositeOperation = 'source-over';
  sx.fillRect(P(HX + HW), P(HY), P(0.9), P(HD) - 5);
  sx.fillRect(P(16.0), P(19), P(0.6), P(16));
  const fin = canvas(f.w, f.h), fx = fin.getContext('2d');
  fx.globalAlpha = 0.3; fx.drawImage(sc, 0, 0);
  f.shadowCanvas = fin;
}

// ---------- huis van buiten ----------
export function makeHouseExterior(dirtyWindows = null) {
  const W = P(HW) + 6, depth = P(HD), H = depth + FACADE;
  return makeSprite(W, H, (p) => {
    const ox = 3, e = depth, RH = 18, HIP = 30, cx = Math.round(W / 2);
    const tile = (x, y, dir, base) => { // dakpannen: rijen met duidelijke golf
      const a = dir === 'h' ? y : x, b = dir === 'h' ? x : y;
      const course = Math.floor(a / 4), la = a - course * 4, wv = (b + course * 2) % 5;
      let c = hash(Math.floor(b / 5), course, 3) < 0.5 ? hex('#c8583a') : hex('#d4643e');
      if (hash(Math.floor(b / 5), course, 4) < 0.05) c = hex('#8a8a4a');
      c = shade(c, base + (wv === 0 ? 0.22 : wv >= 3 ? -0.16 : 0));
      if (la === 3) c = shade(c, -0.45);
      return c;
    };
    const fillPoly = (pts, fn) => {
      const minY = Math.floor(Math.min(...pts.map((q) => q[1]))), maxY = Math.ceil(Math.max(...pts.map((q) => q[1])));
      for (let y = minY; y <= maxY; y++) {
        const xs = [];
        for (let i = 0; i < pts.length; i++) {
          const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
          if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]); x < xs[k + 1]; x++) p.px(x, y, fn(x, y));
      }
    };
    const top = 0, rTop = top + HIP - RH, rBot = e - HIP - RH + 9;
    fillPoly([[0, top], [W, top], [cx, rTop]], (x, y) => tile(x, y, 'h', -0.3));
    fillPoly([[0, top], [cx, rTop], [cx, rBot], [0, e]], (x, y) => tile(x, y, 'v', 0.02));
    fillPoly([[W, top], [cx, rTop], [cx, rBot], [W, e]], (x, y) => tile(x, y, 'v', -0.16));
    fillPoly([[0, e], [W, e], [cx, rBot]], (x, y) => tile(x, y, 'h', 0.1));
    p.rect(cx - 1, rTop, 3, rBot - rTop, '#8a3a24'); p.rect(cx - 1, rTop, 1, rBot - rTop, '#c05a3a');
    p.line(0, top, cx, rTop, '#8a3a24'); p.line(W, top, cx, rTop, '#8a3a24');
    p.line(0, e, cx, rBot, '#8a3a24'); p.line(W - 1, e, cx, rBot, '#8a3a24');
    p.rect(cx + 13, rTop + 35, 6, 13, '#9a4430'); p.rect(cx + 13, rTop + 35, 2, 13, '#c0604a'); p.rect(cx + 12, rTop + 34, 8, 2, '#4a4440');
    for (const [x, y] of [[cx - 30, rTop + 60], [cx + 20, rTop + 100], [cx - 25, rTop + 130]]) { p.rect(x, y, 8, 10, '#3c4048'); p.rect(x + 1, y + 1, 6, 8, '#8ab0d0'); p.rect(x + 2, y + 2, 2, 2, '#e0f0ff'); }
    p.rect(0, e - 1, W, 2, '#6a6e72'); p.rect(0, e - 1, W, 1, '#a0a6aa');

    // achtergevel: baksteen
    const fx0 = ox + P(0.47), fx1 = ox + P(HW);
    for (let y = e + 1; y < H; y++) for (let x = fx0; x < fx1; x++) {
      const row = Math.floor((y - e) / 3), off = (row & 1) * 3, bx = Math.floor((x + off) / 6);
      const yellow = x < ox + P(4.75) && y > e + 10;
      let c = yellow ? (hash(bx, row, 9) < 0.5 ? hex('#d8b070') : hex('#e2bc80')) : (hash(bx, row, 8) < 0.5 ? hex('#b8503a') : hex('#c85e42'));
      if ((x + off) % 6 === 0 || (y - e) % 3 === 0) c = yellow ? hex('#f0e0c0') : hex('#e0c8b4');
      if (y > H - 3) c = shade(c, -0.35);
      p.px(x, y, c);
    }
    // geveltopje boven de woonkamer
    const gx0 = ox + P(5.3), gx1 = ox + P(8.4), gcx = Math.round((gx0 + gx1) / 2);
    fillPoly([[gx0, e + 1], [gx1, e + 1], [gcx, e - 18]], (x, y) => {
      const row = Math.floor((y - e + 30) / 3), off = (row & 1) * 3;
      return ((x + off) % 6 === 0 || (y - e + 30) % 3 === 0) ? hex('#e0c8b4') : (hash(Math.floor((x + off) / 6), row, 8) < 0.5 ? hex('#b8503a') : hex('#c85e42'));
    });
    p.line(gx0 - 2, e + 1, gcx, e - 19, '#ffffff'); p.line(gx1 + 2, e + 1, gcx, e - 19, '#ffffff');
    p.line(gx0 - 1, e + 2, gcx, e - 18, '#d4d2cc'); p.line(gx1 + 1, e + 2, gcx, e - 18, '#d4d2cc');
    win(p, gcx - 3, e - 9, 6, 6, false);
    const X = (m) => ox + P(m);
    win(p, X(KITCHEN_WIN[0]), e + 8, X(KITCHEN_WIN[1]) - X(KITCHEN_WIN[0]), 14, dirtyWindows && dirtyWindows.kitchen);
    frenchDoor(p, X(KITCHEN_DOOR[0]), e + 2, X(KITCHEN_DOOR[1]) - X(KITCHEN_DOOR[0]), FACADE - 2, dirtyWindows && dirtyWindows.kdoor);
    frenchDoor(p, X(LIVING_DOOR[0]), e + 2, X(LIVING_DOOR[1]) - X(LIVING_DOOR[0]), FACADE - 2, dirtyWindows && dirtyWindows.ldoor);
    win(p, X(LIVING_WIN[0]), e + 8, X(LIVING_WIN[1]) - X(LIVING_WIN[0]), 14, dirtyWindows && dirtyWindows.living);
    p.rect(X(0.6), e + 5, 10, 8, '#ecece8'); p.rect(X(0.6), e + 5, 10, 1, '#ffffff'); p.ellipse(X(0.6) + 5, e + 9, 2, 2, '#9a9c98');
    p.rect(X(4.8), e + 6, 2, 4, '#2a2a2a');
  });
}

function dirt(p, x, y, w, h, seed) {
  const r = rng(seed);
  for (let i = 0; i < w * h / 6; i++) p.px(x + Math.floor(r() * w), y + Math.floor(r() * h), r() < 0.5 ? '#8a7a5a' : '#a89470');
}
function win(p, x, y, w, h, dirty) {
  p.rect(x - 1, y - 1, w + 2, h + 2, '#f4f2ec');
  p.rect(x, y, w, h, '#1e4a3a');
  const tr = Math.max(2, Math.round(h * 0.3));
  p.rect(x + 1, y + 1, w - 2, tr - 1, '#8ab0c4');
  p.rect(x + 1, y + tr + 1, w - 2, h - tr - 2, '#6a94ac');
  p.rect(x + Math.floor(w / 2), y + tr, 1, h - tr, '#1e4a3a');
  p.rect(x + 2, y + tr + 2, 2, 1, '#e0f0f8'); p.rect(x + 2, y + tr + 3, 1, 2, '#e0f0f8');
  if (dirty) dirt(p, x + 1, y + 1, w - 2, h - 2, x);
  p.rect(x - 2, y + h + 1, w + 4, 1, '#e8e6e0');
}
function frenchDoor(p, x, y, w, h, dirty) {
  p.rect(x - 1, y - 1, w + 2, h + 1, '#f4f2ec');
  p.rect(x, y, w, 6, '#1e4a3a');
  const n = 3, sw = Math.floor((w - 2) / n);
  for (let i = 0; i < n; i++) p.rect(x + 1 + i * sw, y + 1, sw - 1, 4, '#8ab0c4');
  if (dirty) dirt(p, x + 1, y + 1, w - 2, 4, x + 7);
  p.rect(x, y + 6, w, h - 6, '#3a2c24');
  p.rect(x + 2, y + 8, w - 4, h - 10, '#4a3a2e');
  p.rect(x + 2, y + h - 4, w - 4, 3, '#c09060');
  for (const lx of [x - 3, x + w]) { p.rect(lx, y + 6, 3, h - 6, '#1e4a3a'); p.rect(lx + 1, y + 7, 1, h - 9, '#8ab0c4'); if (dirty) dirt(p, lx + 1, y + 7, 1, h - 9, lx); }
}

export { C };
