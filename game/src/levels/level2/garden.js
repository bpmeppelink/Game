// De tuin achter het huis (naar de foto's), en de achtergevel + het dak van buiten.
import { PPM, hex, shade, mix, hash, makeSprite, canvas, rng } from './pix.js';
import * as S from './sprites.js';
import { C } from './world.js';

export const HX = 5, HY = 2;                 // linksboven van het huis in de wereld (m)
export const HW = 9.0, HD = 14.08;           // maat van het huis (m), gedraaid: tuinkant onder
export const FACADE = 46;                    // hoogte achtergevel in px
export const WORLD_W = 19.5, WORLD_H = 37.5;
const P = (m) => Math.round(m * PPM);

// gevelopeningen (lokaal, m)
export const KITCHEN_DOOR = [2.89, 4.61], LIVING_DOOR = [5.1, 7.02];

export function buildGarden(f) {
  const shadows = [];
  const addShadow = (x, y, rx, ry, a = 1) => shadows.push({ x, y, rx, ry, a });

  // --- ondergrond ---
  // buren / buiten de kaart: donker groen gras met struiken
  f.paintOnly([0, 0, WORLD_W, WORLD_H], (x, y) => mix(S.hex('#3c6a34'), S.hex('#4f7e3c'), hash(x >> 2, y >> 2, 5) * 0.6));
  // zijpad langs het huis (grind)
  f.ground([HX + HW, 4.2, HX + HW + 1.6, HY + HD], 'gravel');
  // terras over de hele breedte
  f.ground([HX - 0.2, HY + HD, 15.4, HY + HD + 3.1], 'patio');
  const Y0 = HY + HD + 3.1; // 19.18
  // gazon met klinkerrand
  f.ground([5.2, Y0, 13.1, 29.5], 'klinker');
  f.ground([5.45, Y0 + 0.25, 12.85, 29.25], 'grass');
  // linker border (aarde met planten) – beloopbaar, planten zijn obstakels
  f.ground([2.2, HY + HD, 5.2, 27.2], 'soil');
  f.ground([2.2, HY + HD, 4.9, 17.4], 'patio');
  // klinkerpad + grindstrook + moestuinbakken aan de rechterkant
  f.ground([13.1, Y0, 14.3, 31.0], 'klinker');
  f.ground([14.3, Y0, 15.0, 31.0], 'gravel');
  f.ground([15.0, Y0, 16.6, 31.0], 'gravel');
  // achterin: lounge-terras, oprit bij de schuur, veranda
  f.ground([5.2, 29.5, 11.0, 35.4], 'patio');
  f.ground([0.4, 31.0, 5.2, 36.6], 'driveway');
  f.ground([0.4, 36.6, 5.2, 37.5], 'driveway');
  f.ground([11.0, 31.0, 16.6, 35.4], 'patio');
  f.ground([11.0, 29.5, 13.1, 31.0], 'patio');

  // --- grenzen: hagen en schuttingen ---
  const hedgeE = S.hedge(P(2.8), P(37.5) - 10, 16, '#3a6a32', 12);
  f.add(hedgeE, 16.6 + 1.4, 37.5, { base: 37.6, solid: [16.6, 0, WORLD_W, WORLD_H] });
  const hedgeBack = S.hedge(P(11.4), P(1.6), 18, '#3d7034', 13);
  f.add(hedgeBack, 5.2 + 5.7, 37.5, { base: 37.4, solid: [5.2, 35.4, 16.6, WORLD_H] });
  // schutting links van het terras (buren)
  f.block([1.9, HY + HD - 0.2, 2.2, 31.0]);
  f.add(S.fenceTop(P(31 - HY - HD) - 30), 2.05, 31.0, { base: 31.0 });
  // schutting tussen buren en huis, en noordkant (voorkant) dicht
  f.block([0, 0, HX, HY + HD - 0.2]);
  f.add(S.fence(P(3.3), 30), 3.55, HY + HD - 0.05, { base: HY + HD - 0.1 });
  f.block([0, 0, WORLD_W, HY]);
  f.block([HX + HW, 0, 16.6, 4.2]);
  f.add(S.fence(P(1.6), 26, '#7a6450'), HX + HW + 0.8, 4.3, { base: 4.25 });
  // westrand van de oprit
  f.block([0, 31, 0.4, WORLD_H]);
  // hagen links (bij de buren) als decor
  f.add(S.hedge(P(4.6), P(13.6), 16, '#3f7236', 14), 2.3, HY + HD - 0.3, { base: HY + HD - 0.5 });

  // --- perenboom (oud, knoestig) met lampion, op het terras ---
  const pear = S.tree({ crownR: 62, crownRy: 44, trunkH: 46, trunkW: 12, color: '#4a8638', seed: 3, fruit: '#c8c860', lantern: true, gnarly: true });
  const pearE = f.add(pear, 14.0, 18.7, { solid: [13.75, 18.45, 14.25, 18.75] });
  pearE.sway = 1;
  addShadow(P(14.0) + 26, P(18.7) - 44, 66, 34);
  // terrasmeubels voor de woonkamerdeuren
  f.add(S.blackChair(), HX + 5.7, HY + HD + 1.5, { solid: [HX + 5.45, HY + HD + 1.15, HX + 5.95, HY + HD + 1.5] });
  f.add(S.blackChair(), HX + 6.9, HY + HD + 1.5, { solid: [HX + 6.65, HY + HD + 1.15, HX + 7.15, HY + HD + 1.5] });
  f.add(S.smallTable(), HX + 6.3, HY + HD + 1.35, { solid: [HX + 6.1, HY + HD + 1.15, HX + 6.5, HY + HD + 1.35] });
  f.add(S.whiteBench(), HX + 8.1, HY + HD + 0.75, { solid: [HX + 7.5, HY + HD + 0.4, HX + 8.7, HY + HD + 0.75] });
  f.add(S.zincTub(), HX + 4.85, HY + HD + 0.9, { solid: [HX + 4.45, HY + HD + 0.55, HX + 5.25, HY + HD + 0.9] });
  f.add(S.pot('#4a74a8', '#4f8a44'), HX + 4.4, HY + HD + 0.55, { solid: [HX + 4.2, HY + HD + 0.3, HX + 4.6, HY + HD + 0.55] });
  f.add(S.pot('#8a9aa6', '#5a9a50'), HX + 4.7, HY + HD + 0.5, {});
  // zwarte picknicktafel bij de keukendeur
  f.add(S.picnicTable(), HX + 1.4, HY + HD + 2.2, { solid: [HX + 0.5, HY + HD + 1.15, HX + 2.3, HY + HD + 2.2] });
  // hortensia's en hosta's in de border
  const plants = [
    ['hydr', 3.2, 19.6], ['hydr', 4.1, 22.6], ['hydr', 3.0, 25.4], ['hosta', 4.6, 20.6], ['hosta', 4.7, 24.6], ['hosta', 2.9, 23.4],
    ['bush', 3.4, 18.4, '#5a8a44'], ['bush', 4.4, 26.6, '#4a7c3c'],
  ];
  let sd = 20;
  for (const [k, x, y, col] of plants) {
    sd++;
    if (k === 'hydr') { f.add(S.hydrangea(sd), x, y, { solid: [x - 0.55, y - 0.4, x + 0.55, y] }); addShadow(P(x) + 4, P(y) - 4, 22, 8); }
    if (k === 'hosta') f.add(S.hosta(sd), x, y, { solid: [x - 0.3, y - 0.25, x + 0.3, y] });
    if (k === 'bush') { f.add(S.bush(40, 34, col, sd, ['#f4f2e8']), x, y, { solid: [x - 0.55, y - 0.4, x + 0.55, y] }); addShadow(P(x) + 6, P(y) - 6, 22, 9); }
  }
  // een tweede boom links achterin en een rij bomen achter de haag
  f.add(S.tree({ crownR: 44, crownRy: 34, trunkH: 36, trunkW: 9, color: '#3f7a34', seed: 8 }), 3.1, 27.0, { solid: [2.95, 26.8, 3.3, 27.0] });
  addShadow(P(3.1) + 18, P(27) - 40, 46, 26);
  for (const [x, s, r] of [[7.2, 51, 40], [10.4, 52, 46], [13.8, 53, 38], [17.6, 54, 50], [18.8, 55, 40]]) {
    f.add(S.tree({ crownR: r, crownRy: r * 0.75, trunkH: 30, trunkW: 8, color: s % 2 ? '#356a30' : '#3f7838', seed: s }), x, 37.4, { base: 37.45 });
  }
  for (const [y, s] of [[8, 61], [14, 62], [22, 63], [30, 64]]) f.add(S.tree({ crownR: 40, crownRy: 30, trunkH: 30, trunkW: 8, color: '#3a6c33', seed: s }), 18.4, y, { base: y });

  // --- moestuin rechts: verhoogde bakken met kweekkasjes en klimrekken ---
  for (const [y0, y1] of [[19.6, 22.6], [23.6, 26.6], [27.6, 30.6]]) {
    const bed = S.raisedBed(1.4, y1 - y0, Math.round(y0 * 3));
    f.add(bed, 15.8, y1 + 0.18, { ax: 0.5, solid: [15.1, y0, 16.5, y1] });
    f.add(S.coldFrame(40, 20), 15.8, y0 + 1.3, { base: y0 + 1.2 });
  }
  f.add(S.trellis(5), 14.7, 23.2, { solid: [14.45, 23.0, 14.95, 23.2] });
  f.add(S.trellis(6), 14.7, 27.2, { solid: [14.45, 27.0, 14.95, 27.2] });

  // --- schuur met oprit en kliko's ---
  f.add(S.shed(3.3, 2.6), 2.3, 31.0, { solid: [0.4, 27.6, 4.2, 31.0] });
  f.add(S.woodStack(36), 4.6, 30.9, { solid: [4.2, 30.4, 5.0, 30.9] });
  f.add(S.bins(), 4.75, 31.6, { solid: [4.45, 31.2, 5.1, 31.6] });
  addShadow(P(2.3) + 8, P(28.6), 58, 26);
  // oude boom bij de oprit
  f.add(S.tree({ crownR: 52, crownRy: 40, trunkH: 52, trunkW: 9, color: '#4a8a3c', seed: 71 }), 0.9, 35.6, { solid: [0.75, 35.4, 1.1, 35.6] });

  // --- lounge-terras met pergola ---
  f.add(S.loungeSofa(2.6, 0.8), 8.2, 31.8, { solid: [6.9, 31.0, 9.5, 31.8] });
  f.add(S.loungeChair(), 6.2, 33.2, { solid: [5.7, 32.1, 6.7, 33.2] });
  f.add(S.woodBlock(26, 18), 8.6, 33.0, { solid: [8.2, 32.5, 9.0, 33.0] });
  f.add(S.woodBlock(20, 16), 9.4, 33.2, {});
  f.add(S.fireBowl(), 7.2, 34.6, { solid: [6.9, 34.3, 7.5, 34.6] });
  for (const [x, y] of [[5.4, 30.0], [10.7, 30.0], [5.4, 35.0], [10.7, 35.0], [8.05, 30.0], [8.05, 35.0]]) f.add(S.post(58), x, y + 0.05, { solid: [x - 0.1, y - 0.1, x + 0.1, y + 0.05] });
  f.addOverhead(S.pergolaBeams(5.3, 5.0), 8.05, 35.05 - 58 / PPM, { group: 'pergola' });
  // klimrozen / blauweregen op een paal
  f.add(S.bush(26, 56, '#4a8a3a', 81, ['#b8a0dc']), 5.45, 30.05, { base: 30.1 });

  // --- veranda (grijsblauw tuinhuis met loungebank) ---
  f.add(S.block(4.6, 0.7, 10, '#d0ccc4', '#a8a49c'), 13.7, 32.4, { solid: [11.4, 31.7, 16.0, 32.4] });
  f.add(S.block(0.7, 2.6, 10, '#d0ccc4', '#a8a49c'), 15.65, 35.0, { solid: [15.3, 32.4, 16.0, 35.0] });
  for (let x = 11.8; x < 15.6; x += 0.6) f.add(S.block(0.5, 0.25, 8, '#7a7e86', '#5e626a'), x + 0.25, 31.95, { base: 32.5 });
  f.add(S.oliveTree(), 12.0, 34.6, { solid: [11.75, 34.3, 12.25, 34.6] });
  f.add(S.pot('#3a3c40', '#4e8a46', ['#9a6ad0', '#c08ae0'], 16, 7), 13.6, 34.9, { solid: [13.35, 34.6, 13.85, 34.9] });
  f.add(S.whiteBench(), 14.2, 33.6, {});
  // veranda wanden (achterkant), dak verdwijnt als je eronder staat
  f.block([11.0, 35.2, 16.6, 35.4]);
  const roof = f.addOverhead(S.verandaRoof(5.4, 4.0), 13.8, 35.4, { group: 'veranda' });
  roof.zone = [11.0, 31.0, 16.6, 35.4];
  addShadow(P(13.8), P(33.2), 70, 40, 0.5);

  // --- de achtergevel + dak ---
  const house = makeHouseExterior();
  const he = f.add(house, HX + HW / 2, HY + HD, { base: HY + HD + 0.01, group: 'roof' });
  he.x = P(HX) - 6;
  f.houseEntity = he;
  // airco-unit en lamp tegen de gevel horen bij het buitenbeeld

  // --- schaduwen ---
  const sc = canvas(f.w, f.h), sx = sc.getContext('2d');
  sx.fillStyle = 'rgb(18,40,26)';
  for (const s of shadows) { sx.globalAlpha = 1; sx.beginPath(); sx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2); sx.fill(); }
  // spikkels licht door het bladerdak
  sx.globalCompositeOperation = 'destination-out';
  const r = rng(77);
  for (const s of shadows) for (let i = 0; i < s.rx * s.ry / 40; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    sx.beginPath(); sx.ellipse(s.x + Math.cos(a) * d * s.rx, s.y + Math.sin(a) * d * s.ry, 2 + r() * 3, 1 + r() * 2, 0, 0, Math.PI * 2); sx.fill();
  }
  sx.globalCompositeOperation = 'source-over';
  // schaduw van het huis (zon staat zuidwest: korte schaduw rechts van het huis op het zijpad)
  sx.fillRect(P(HX + HW), P(HY), P(0.9), P(HD) - 10);
  // schaduw van de haag rechts op het grind
  sx.fillRect(P(16.0), P(19), P(0.6), P(16));
  // tot de juiste dekking terugbrengen
  const fin = canvas(f.w, f.h), fx = fin.getContext('2d');
  fx.globalAlpha = 0.26; fx.drawImage(sc, 0, 0);
  f.shadowCanvas = fin;
}

// ---------- huis van buiten: achtergevel met deuren + pannendak ----------
function makeHouseExterior() {
  const W = P(HW) + 12, depth = P(HD), H = depth + FACADE;
  return makeSprite(W, H, (p, _w, _h, ctx) => {
    const ox = 6;                       // overstek
    const e = depth;                    // y van de goot aan de tuinkant (in sprite)
    const RH = 34, HIP = 56, cx = W / 2;
    const tile = (x, y, dir, base) => { // oranjerode pannen
      const a = dir === 'h' ? y : x, b = dir === 'h' ? x : y;
      const course = Math.floor(a / 6), la = a - course * 6;
      const wv = (b + course * 3) % 7;
      let c = mix(hex('#c4643c'), hex('#d8784a'), hash(Math.floor(b / 7), course, 3));
      if (hash(Math.floor(b / 7), course, 4) < 0.06) c = mix(c, hex('#6a7a4a'), 0.35); // mos
      c = shade(c, base + (wv < 2 ? 0.14 : wv > 5 ? -0.2 : 0));
      if (la === 5) c = shade(c, -0.4);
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
    const top = 0, rTop = top + HIP - RH, rBot = e - HIP - RH + 18;
    // noordschild (achterkant, nauwelijks zichtbaar)
    fillPoly([[0, top], [W, top], [cx, rTop]], (x, y) => tile(x, y, 'h', -0.3));
    // linker- en rechterdakvlak
    fillPoly([[0, top], [cx, rTop], [cx, rBot], [0, e]], (x, y) => tile(x, y, 'v', -0.04));
    fillPoly([[W, top], [cx, rTop], [cx, rBot], [W, e]], (x, y) => tile(x, y, 'v', -0.16));
    // zuidschild (naar de zon)
    fillPoly([[0, e], [W, e], [cx, rBot]], (x, y) => tile(x, y, 'h', 0.06));
    // nok en hoekkepers
    p.line(cx, rTop, cx, rBot, '#7a3a24'); p.line(cx + 1, rTop, cx + 1, rBot, '#a04c30');
    p.line(0, top, cx, rTop, '#8a4028'); p.line(W, top, cx, rTop, '#8a4028');
    p.line(0, e, cx, rBot, '#8a4028'); p.line(W - 1, e, cx, rBot, '#8a4028');
    // schoorsteen
    p.box(cx + 26, rTop + 70, 12, 26, '#8a3c2c');
    p.rect(cx + 24, rTop + 68, 16, 4, '#4a4440');
    // dakraampjes
    for (const [x, y] of [[cx - 60, rTop + 120], [cx + 40, rTop + 200], [cx - 50, rTop + 260]]) { p.box(x, y, 16, 20, '#3c4048'); p.rect(x + 2, y + 2, 12, 16, '#8aa8c0'); p.line(x + 3, y + 3, x + 8, y + 10, '#d0e4f0'); }
    // goot
    p.rect(0, e - 2, W, 3, '#6a6e72'); p.rect(0, e - 2, W, 1, '#9aa0a4');

    // achtergevel
    const fx0 = ox + P(0.47), fx1 = ox + P(HW);
    for (let y = e; y < H; y++) for (let x = fx0; x < fx1; x++) {
      const row = Math.floor((y - e) / 3), off = (row & 1) * 3, bx = Math.floor((x + off) / 7);
      const yellow = x < ox + P(4.75) && y > e + 14; // geel/oker metselwerk aan de keukenkant
      let c = yellow ? mix(hex('#c8a066'), hex('#d8b47a'), hash(bx, row, 9)) : mix(hex('#a84a32'), hex('#c45e3e'), hash(bx, row, 8));
      if ((x + off) % 7 === 0 || (y - e) % 3 === 0) c = yellow ? hex('#e4d4b4') : hex('#d8c4b0');
      if (y > H - 4) c = shade(c, -0.35);
      p.px(x, y, c);
    }
    // gevel-topje boven de woonkamer (wit boeiboord en klein raampje)
    const gx0 = ox + P(5.3), gx1 = ox + P(8.4), gcx = (gx0 + gx1) / 2;
    fillPoly([[gx0, e + 1], [gx1, e + 1], [gcx, e - 30]], (x, y) => {
      const row = Math.floor((y - e + 40) / 3), off = (row & 1) * 3;
      return ((x + off) % 7 === 0 || (y - e + 40) % 3 === 0) ? hex('#d8c4b0') : mix(hex('#a84a32'), hex('#c45e3e'), hash(Math.floor((x + off) / 7), row, 8));
    });
    p.line(gx0 - 3, e + 2, gcx, e - 32, '#f2f0ea'); p.line(gx1 + 3, e + 2, gcx, e - 32, '#f2f0ea');
    p.line(gx0 - 2, e + 3, gcx, e - 31, '#d4d2cc'); p.line(gx1 + 2, e + 3, gcx, e - 31, '#d4d2cc');
    win(p, gcx - 6, e - 16, 12, 12);
    // ramen en tuindeuren (deuren staan open)
    const X = (m) => ox + P(m);
    win(p, X(1.32), e + 10, X(2.18) - X(1.32), 22);
    frenchDoor(p, X(2.89), e + 2, X(4.61) - X(2.89), FACADE - 2);
    frenchDoor(p, X(5.1), e + 2, X(7.02) - X(5.1), FACADE - 2);
    win(p, X(7.51), e + 10, X(8.38) - X(7.51), 22);
    // airco-unit en buitenlamp
    p.box(X(0.6), e + 6, 18, 14, '#e8e8e4'); p.ellipse(X(0.6) + 9, e + 13, 5, 5, '#b8bab6'); p.ellipse(X(0.6) + 9, e + 13, 2, 2, '#888a86');
    p.rect(X(4.85), e + 8, 3, 6, '#2a2a2a'); p.rect(X(4.85) - 1, e + 7, 5, 2, '#1a1a1a');
    void ctx;
  });
}

function win(p, x, y, w, h) {
  p.rect(x - 1, y - 1, w + 2, h + 3, '#f2f0ea');           // witte omlijsting
  p.rect(x, y, w, h, '#22443a');                          // donkergroen kozijn
  const tr = Math.round(h * 0.3);
  p.rect(x + 2, y + 2, w - 4, tr - 3, '#8ea8b4');
  p.rect(x + 2, y + tr + 1, w - 4, h - tr - 3, '#6a8a98');
  p.rect(x + Math.floor(w / 2), y + tr, 1, h - tr, '#22443a');
  p.line(x + 3, y + tr + 3, x + 7, y + tr + 8, '#cfe0e8');
  p.rect(x - 2, y + h + 1, w + 4, 2, '#e8e6e0');           // vensterbank
}
function frenchDoor(p, x, y, w, h) {
  // bovenlicht
  p.rect(x - 1, y - 1, w + 2, h + 1, '#f2f0ea');
  p.rect(x, y, w, 9, '#22443a');
  for (let i = 0; i < 3; i++) p.rect(x + 2 + i * Math.floor((w - 4) / 3), y + 2, Math.floor((w - 4) / 3) - 2, 5, '#8ea8b4');
  // open deur: donkere binnenkant met een streep licht op de vloer
  p.rect(x, y + 9, w, h - 9, '#2c2420');
  p.rect(x + 3, y + 12, w - 6, h - 14, '#3c322a');
  p.rect(x + 3, y + h - 6, w - 6, 5, '#a8865c');
  // openstaande deurvleugels (smal, zijkanten)
  for (const lx of [x - 6, x + w]) { p.rect(lx, y + 9, 6, h - 9, '#22443a'); p.rect(lx + 1, y + 11, 4, h - 14, '#7898a4'); p.rect(lx + 1, y + 11 + Math.floor((h - 14) / 2), 4, 1, '#22443a'); }
}

export { C };
