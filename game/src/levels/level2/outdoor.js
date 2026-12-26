// Bouwsels en tuinmeubels buiten: achtergevel met pannendak, schuur, veranda, pergola, kweekkassen, loungebanken.
import { PPM, hash, hex, makeSprite, mix, rng, shade } from './pix.js';
import { PAL, RAMP, brickAt, clump, fillPoly, glass, leaves, tileAt, wood } from './art.js';
import { grassTuft } from './flora.js';

const M = (m) => Math.round(m * PPM);
const CREAM = '#f1ead8', CREAMD = '#c9bfa8', GREEN = '#1d3b36', GREENL = '#335a50';

// ================= huis van buiten =================
export const EAVE_LO = 36, EAVE_HI = 68, SHOULDER = 32, RIDGE = 126;   // hoogtes in px boven de grond
export const HOUSE_OX = 5;                                             // overstek links

// dirty = welke ramen vies zijn; doors/wins in meters vanaf de linkerhoek van het huis
export function houseExterior(HW, HD, { kitchenDoor, livingDoor, kitchenWin, livingWin }, dirty) {
  const W = M(HW), D = M(HD), ox = HOUSE_OX, H = D + RIDGE + 4, B = H - 1, cx = ox + W / 2;
  const Lx = ox, Rx = ox + W, sl = (RIDGE - EAVE_LO) / (W / 2);
  return makeSprite(W + ox * 2, H, (p) => {
    const y = (z, d = 0) => B - z - d, hipD = 12, back = D - 10;
    // zijvlakken van het dak: linker in de zon, rechter in de schaduw
    const apex = [cx, y(RIDGE - 6, hipD)], end = [cx, y(RIDGE - 6, back - 16)];
    fillPoly(p, [[Lx - 5, y(EAVE_LO - 5)], [Lx + SHOULDER - 2, y(EAVE_HI)], apex, end, [Lx - 5, y(EAVE_LO - 5, back)]], (x, yy) => tileAt(yy + sl * (x - Lx) + 900, x + 3, 0.1, 1));
    fillPoly(p, [[Rx + 5, y(EAVE_LO - 5)], [Rx - SHOULDER + 2, y(EAVE_HI)], apex, end, [Rx + 5, y(EAVE_LO - 5, back)]], (x, yy) => { const c = tileAt(yy + sl * (Rx - x) + 900, Rx - x + 7, -0.95, 2); return mix(c, [70, 34, 56], 0.16); });
    // nok + dakramen + schoorsteen
    for (let yy = Math.round(end[1]); yy < apex[1]; yy++) { const s = (yy % 6 === 0) ? -0.35 : 0; p.px(cx - 2, yy, shade('#c9603a', s)); p.px(cx - 1, yy, shade('#ef9058', s)); p.px(cx, yy, shade('#d26a3e', s)); p.px(cx + 1, yy, shade('#8c3626', s)); }
    const sky = (x, yy) => { p.rect(x, yy, 13, 15, '#2c2f36'); p.rect(x + 1, yy + 1, 11, 13, '#5b616c'); glass(p, x + 2, yy + 2, 9, 11); p.rect(x + 2, yy + 7, 9, 1, '#474c56'); };
    sky(Lx + 22, y(EAVE_HI + 30, 96)); sky(Rx - 34, y(EAVE_HI + 30, 80)); sky(Rx - 34, y(EAVE_HI + 30, 140));
    const chx = cx - 6, chy = Math.round(end[1]) + 52;
    for (let i = 0; i < 13; i++) for (let j = 0; j < 22; j++) p.px(chx + i, chy + j, shade(brickAt(i, j, PAL.redBrick, '#c79a84'), i > 8 ? -0.3 : 0));
    p.rect(chx - 1, chy - 2, 15, 3, '#6a5a54'); p.rect(chx - 1, chy - 2, 15, 1, '#94827a'); p.rect(chx + 3, chy - 6, 3, 5, '#a4583e'); p.rect(chx + 8, chy - 6, 3, 5, '#8c4630');

    // gevel: rode baksteen boven, gele onder, met een rafelige overgang
    const gevel = [[Lx, B + 1], [Lx, y(EAVE_LO)], [Lx + SHOULDER, y(EAVE_HI)], [Rx - SHOULDER, y(EAVE_HI)], [Rx, y(EAVE_LO)], [Rx, B + 1]];
    fillPoly(p, gevel, (x, yy) => {
      const z = B - yy, bx = Math.floor((x + (Math.floor(yy / 3) & 1) * 3) / 6), lim = 25 + Math.sin((x - Lx) * 0.09) * 5 + (hash(bx, Math.floor(yy / 3), 6) - 0.5) * 12;
      const yel = z < lim && !(x > Lx + M(4.72) && x < Lx + M(4.98) && z > 12);
      let c = yel ? brickAt(x, yy, PAL.yellowBrick, '#dcc596', 1) : brickAt(x, yy, PAL.redBrick, '#d09a86', 2);
      if (z < 3) c = shade(c, -0.35); else if (z > EAVE_HI - 5) c = shade(c, -0.3);
      if (x > Rx - 10) c = shade(c, -0.1);
      return c;
    });
    // schildkap aan de tuinkant: de driehoek die je op de foto meteen ziet
    const hy = y(EAVE_HI);
    fillPoly(p, [[Lx + SHOULDER - 4, hy], [Rx - SHOULDER + 4, hy], [cx + 1, apex[1] - 1], [cx - 1, apex[1] - 1]], (x, yy) => tileAt(x + 400, yy + 400 + (hy % 5), 0.75 - (yy < apex[1] + 6 ? 0.8 : 0), 3));
    for (const s of [-1, 1]) for (let i = 0; i <= 60; i++) { // hoekkepers met ronde vorsten
      const t = i / 60, x = cx + s * t * (W / 2 - SHOULDER + 4), yy = apex[1] + t * (hy - apex[1]);
      p.rect(x - 1, yy - 1, 3, 2, i % 5 === 0 ? '#5a4a4c' : '#8d7e7a'); p.px(x - 1, yy - 1, '#c2b4aa');
    }
    p.rect(cx - 2, apex[1] - 3, 5, 3, '#a89a92');
    // goot met zwarte klossen
    p.rect(Lx + SHOULDER - 7, hy, W - SHOULDER * 2 + 14, 3, CREAM); p.rect(Lx + SHOULDER - 7, hy + 3, W - SHOULDER * 2 + 14, 1, CREAMD); p.rect(Lx + SHOULDER - 7, hy - 1, W - SHOULDER * 2 + 14, 1, '#7a8084');
    for (let x = Lx + SHOULDER + 1; x < Rx - SHOULDER; x += 9) p.rect(x, hy + 4, 2, 3, '#22262a');
    // schuine witte windveren
    for (let i = 0; i <= SHOULDER + 5; i++) {
      const yy = Math.round(y(EAVE_LO - 5) - i * (EAVE_HI - EAVE_LO + 5) / (SHOULDER + 5));
      p.rect(Lx - 5 + i, yy, 1, 4, CREAM); p.px(Lx - 5 + i, yy + 4, CREAMD); p.px(Lx - 5 + i, yy, '#ffffff');
      p.rect(Rx + 4 - i, yy, 1, 4, CREAM); p.px(Rx + 4 - i, yy + 4, CREAMD);
    }
    const X = (m) => Lx + M(m), dw = dirty || {};
    windowSash(p, X(4.25), y(61), 11, 12); windowSash(p, X(5.45), y(64), 17, 15);
    windowSash(p, X(kitchenWin[0]) - 1, y(31), M(kitchenWin[1] - kitchenWin[0]) + 2, 18, dw.kitchen);
    windowSash(p, X(livingWin[0]) - 1, y(31), M(livingWin[1] - livingWin[0]) + 2, 18, dw.living);
    frenchDoor(p, X(kitchenDoor[0]), y(47), M(kitchenDoor[1] - kitchenDoor[0]), 47, dw.kdoor);
    frenchDoor(p, X(livingDoor[0]), y(47), M(livingDoor[1] - livingDoor[0]), 47, dw.ldoor);
    // muurankers en buitenlamp
    for (const m of [2.55, 4.86, 7.25]) { p.rect(X(m), y(43), 1, 8, '#1c1c20'); p.px(X(m) - 1, y(41), '#1c1c20'); p.px(X(m) + 1, y(37), '#1c1c20'); }
    p.rect(X(4.86) - 1, y(52), 4, 2, '#2a2a2e'); p.rect(X(4.86), y(50), 3, 2, '#f8e6a0');
  });
}
function smudge(p, x, y, w, h, seed) { const r = rng(seed); for (let i = 0; i < (w * h) / 34; i++) { const a = x + r() * (w - 4), b = y + r() * (h - 2); p.rect(a, b, 2 + r() * 3, 1, 'rgba(196,180,140,0.75)'); p.rect(a + 1, b + 1, 1 + r() * 2, 1, 'rgba(150,134,100,0.8)'); } p.rect(x, y + h - 2, w, 2, 'rgba(176,160,122,0.6)'); }
function windowSash(p, x, y, w, h, dirty) {
  p.rect(x - 2, y - 2, w + 4, h + 3, CREAM); p.rect(x - 2, y - 2, w + 4, 1, '#ffffff'); p.rect(x + w + 1, y - 1, 1, h + 2, CREAMD);
  p.rect(x, y, w, h, GREEN); p.rect(x, y, w, 1, GREENL);
  glass(p, x + 1, y + 1, w - 2, h - 2, { dark: true });
  const m = x + (w >> 1); p.rect(m, y, 1, h, GREEN); p.rect(x, y + Math.round(h * 0.38), w, 1, GREEN); if (h > 16) p.rect(x, y + Math.round(h * 0.7), w, 1, GREENL);
  if (dirty) smudge(p, x + 1, y + 1, w - 2, h - 2, x);
  p.rect(x - 2, y + h + 1, w + 4, 2, '#6c767c'); p.rect(x - 2, y + h + 1, w + 4, 1, '#98a2a6');
}
function frenchDoor(p, x, y, w, h, dirty) {
  p.rect(x - 2, y - 2, w + 4, h + 2, CREAM); p.rect(x - 2, y - 2, w + 4, 1, '#ffffff'); p.rect(x + w + 1, y - 1, 1, h + 1, CREAMD);
  // bovenlicht
  p.rect(x, y, w, 12, GREEN); const half = Math.floor(w / 2);
  for (const o of [0, half]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const pw = Math.floor((half - 3) / 3); glass(p, x + 2 + o + i * pw, y + 2 + j * 5, pw - 1, 4, { dark: j === 1 }); }
  p.rect(x - 1, y + 12, w + 2, 2, CREAM); p.rect(x - 1, y + 13, w + 2, 1, CREAMD);
  // twee deuren met roeden
  const y1 = y + 14, dh = h - 14;
  p.rect(x, y1, w, dh, GREEN); p.rect(x, y1, w, 1, GREENL);
  for (const o of [0, half]) {
    const lw = half - 1, pw = Math.floor((lw - 4) / 2);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) glass(p, x + o + 2 + i * (pw + 1), y1 + 2 + j * 8, pw, 7, { dark: true });
    p.rect(x + o + 2, y1 + dh - 7, lw - 3, 5, GREENL); p.rect(x + o + 3, y1 + dh - 6, lw - 5, 3, GREEN);
  }
  p.rect(x + half - 1, y1, 1, dh, '#0f2422'); p.rect(x + half + 1, y1 + 16, 1, 3, '#d8c890');
  if (dirty) { smudge(p, x + 1, y + 1, w - 2, 10, x + 7); smudge(p, x + 1, y1 + 1, w - 2, 24, x + 9); }
  p.rect(x - 2, y + h - 1, w + 4, 1, '#7c7468');
}
// geopende tuindeur: valt over de dichte deur heen als je ervoor staat
export function openDoor(wM) {
  const w = M(wM), h = 33;
  return makeSprite(w, h, (p) => {
    p.rect(0, 0, w, h, '#4c3428'); p.rect(4, 0, w - 8, h, '#c08c56'); p.rect(4, 0, w - 8, 12, '#7c5a44'); p.rect(4, 12, w - 8, 5, '#a6764a');
    for (let y = 18; y < h; y += 4) p.rect(4, y, w - 8, 1, '#9c6e42');
    for (const x of [0, w - 4]) { p.rect(x, 0, 4, h, GREEN); for (let j = 0; j < 3; j++) p.rect(x + 1, 2 + j * 9, 2, 7, '#7fa9b0'); }
  }, { outline: false });
}

// buurhuis met oranje pannendak
export function neighbourHouse(wM, dM, roofKind = 'orange') {
  const w = M(wM), d = M(dM), wall = 26, rise = 40;
  return makeSprite(w, d + wall + rise, (p) => {
    const top = 0, eave = d + rise;
    for (let y = top; y < eave; y++) for (let x = 0; x < w; x++) {
      let c = tileAt(x + 50, y + 3, 0.4 - (y / eave) * 0.2 + (y < 8 ? 0.5 : 0), 7);
      if (roofKind === 'slate') { const l = (c[0] + c[1] + c[2]) / 3; c = [l * 0.72, l * 0.76, l * 0.92]; } else c = mix(c, [236, 150, 92], 0.18);
      p.px(x, y, c);
    }
    for (let x = 0; x < w; x += 6) { p.rect(x, 0, 5, 3, roofKind === 'slate' ? '#62667a' : '#e0885a'); p.rect(x, 0, 5, 1, roofKind === 'slate' ? '#8a8ea2' : '#f6b080'); }
    const sx = w - 40; p.rect(sx, eave - 70, 16, 19, '#33363e'); glass(p, sx + 2, eave - 68, 12, 15); p.rect(sx + 26, eave - 104, 5, 11, '#4a4d54'); p.rect(sx + 25, eave - 106, 7, 3, '#6c7078');
    p.rect(0, eave - 1, w, 3, '#d8d4c8'); p.rect(0, eave + 1, w, 1, '#8c8a84');
    for (let y = eave + 2; y < eave + wall; y++) for (let x = 0; x < w; x++) p.px(x, y, shade(brickAt(x, y, PAL.redBrick, '#c89884', 5), y < eave + 6 ? -0.3 : -0.05));
  });
}
export function airco() { return makeSprite(16, 13, (p) => { p.rect(0, 0, 16, 11, '#e8e8e2'); p.rect(0, 0, 16, 1, '#ffffff'); p.rect(0, 10, 16, 1, '#b4b4ae'); p.ellipse(6, 5, 4, 4, '#a8aaa8'); p.ellipse(6, 5, 3, 3, '#6c7070'); p.rect(6, 2, 1, 7, '#c4c6c4'); p.rect(3, 5, 7, 1, '#c4c6c4'); p.rect(12, 3, 3, 1, '#b8b8b2'); p.rect(12, 5, 3, 1, '#b8b8b2'); p.rect(2, 11, 2, 2, '#5a5a5a'); p.rect(12, 11, 2, 2, '#5a5a5a'); }); }

// ================= schuttingen en muurtjes =================
export function fenceFront(wM, h = 28) { // liggende planken tussen betonpalen
  const w = M(wM);
  return makeSprite(w, h, (p) => {
    for (let y = 2; y < h; y += 4) { wood(p, 0, y, w, 4, y % 8 === 2 ? '#a08c72' : '#94806a', { plank: 4, seed: y }); p.rect(0, y + 3, w, 1, '#5c4c40'); }
    for (let x = 0; x < w; x += 28) { p.rect(x, 0, 3, h, '#b0aca0'); p.rect(x, 0, 1, h, '#d0ccc0'); p.rect(x + 2, 0, 1, h, '#7c786e'); }
    p.rect(0, 1, w, 1, '#c8b494');
  });
}
export function fenceSide(hM, right = false) { // schutting in de lengterichting: van opzij gezien
  const h = M(hM), face = 24;
  return makeSprite(6, h + face, (p) => {
    p.rect(1, 0, 4, h, '#a8947a'); p.rect(right ? 1 : 4, 0, 1, h, '#6c5a4a'); p.rect(2, 0, 1, h, '#c8b496');
    for (let y = 0; y < h; y += 28) { p.rect(0, y, 6, 4, '#b8b4a8'); p.rect(0, y, 6, 1, '#dcd8cc'); p.rect(0, y + 4, 6, 1, '#6c685e'); }
    p.rect(1, h, 4, face, '#8c7860'); p.rect(1, h, 1, face, '#a8947a');
  });
}
export function brickEdge(wM, courses = 2, seed = 1) { // voorkant van een laag muurtje
  const w = M(wM), h = 3 + courses * 3;
  return makeSprite(w, h, (p) => {
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      if (y < 3) { const b = Math.floor(x / 4); p.px(x, y, x - b * 4 === 3 ? '#66443a' : mix(hex(['#ac6c4e', '#9c604a', '#b87a58', '#925e50'][Math.floor(hash(b, seed, 3) * 4)]), [240, 200, 160], y === 0 ? 0.35 : 0)); }
      else p.px(x, y, shade(brickAt(x, y - 3, ['#8e5a48', '#7c4c40', '#9a6650', '#84584c'], '#5c4a42', seed), -0.12));
    }
  }, { outline: false });
}

// ================= moestuin =================
export function bedRim(wM, dM) { // gemetselde rand om 1 bak; midden blijft open
  const w = M(wM), d = M(dM), T = 4;
  return makeSprite(w, d + 6, (p) => {
    const b = (x, y, c = 0) => p.px(x, y, shade(brickAt(x, y, ['#a8624a', '#985642', '#b8705a', '#8c5444'], '#c0a08a', 9), c));
    for (let y = 0; y < d + 6; y++) for (let x = 0; x < w; x++) if (y < T || y >= d - T || x < T || x >= w - T) b(x, y, y >= d ? -0.3 : y === 0 || x === 0 ? 0.2 : 0);
    p.rect(T, T, w - T * 2, 2, 'rgba(30,18,14,0.45)'); p.rect(T, T, 1, d - T * 2, 'rgba(30,18,14,0.3)');
  }, { outline: false });
}
export function coldFrameLid(wM) { // zwart stalen kweekkasje met open, spiegelende klep
  const w = M(wM), h = 30;
  return makeSprite(w, h, (p) => {
    const k = '#1f2328', kl = '#4c545c';
    p.rect(0, 14, w, 16, 'rgba(150,196,190,0.28)');
    for (let y = 2; y < 15; y++) { const i = Math.round((14 - y) * 0.28); p.rect(i, y, w - i * 2, 1, y < 5 ? 'rgba(232,244,246,0.9)' : 'rgba(176,212,216,0.72)'); }
    for (let i = 0; i < 9; i++) p.rect(7 + i, 12 - i, 4, 1, 'rgba(255,255,255,0.75)');
    p.line(0, 14, 4, 1, k); p.line(w - 1, 14, w - 5, 1, k); p.rect(4, 0, w - 8, 2, k); p.rect(4, 0, w - 8, 1, kl);
    p.rect(0, 14, w, 2, k); p.rect(0, 14, w, 1, kl); p.rect((w >> 1) - 1, 1, 2, 29, k);
    p.rect(0, 14, 2, 16, k); p.rect(w - 2, 14, 2, 16, k); p.rect(0, 28, w, 2, k);
    p.line(2, 27, (w >> 1) - 2, 17, 'rgba(255,255,255,0.35)'); p.line((w >> 1) + 2, 27, w - 4, 17, 'rgba(255,255,255,0.35)');
  });
}
export function trellis(wM, seed = 3) { // vurenhouten klimrek met gespannen touw
  const w = M(wM), h = 44;
  return makeSprite(w, h, (p) => {
    for (let x = 5; x < w - 4; x += 5) for (let y = 3; y < h - 3; y++) if (y % 2) p.px(x + Math.round(Math.sin(y * 0.35 + x) * 1.2), y, '#e4d8bc');
    for (let i = 0; i < 4; i++) p.line(3, 6 + i * 10, w - 4, 12 + i * 9, '#d8ccb0');
    for (const x of [0, w - 3]) { p.rect(x, 1, 3, h - 1, '#d09a5c'); p.rect(x, 1, 1, h - 1, '#ecc48a'); p.rect(x + 2, 1, 1, h - 1, '#96683a'); }
    p.rect(0, 0, w, 3, '#d8a466'); p.rect(0, 0, w, 1, '#f2cc94');
    const r = rng(seed); leaves(p, Array.from({ length: 9 }, () => { const y = 8 + Math.sqrt(r()) * (h - 12); return [5 + r() * (w - 10), y, 3.5, 3]; }), RAMP.bright, seed, { density: 0.8 });
    for (let i = 0; i < 5; i++) { const x = 5 + r() * (w - 10), y = 14 + r() * 22; p.rect(x, y, 1, 4, '#5a9a34'); p.px(x, y, '#a8dc6a'); }
  });
}

// ================= schuur en veranda =================
export function shed(wM, dM) { // zwart gepotdekseld, wit windbord, dubbele deuren, blauweregen over het dak
  const w = M(wM), d = M(dM), lo = 28, hi = 50, cx = w / 2 + 3, H = d + hi + 2, B = H - 1;
  return makeSprite(w + 6, H, (p) => {
    const sl = (hi - lo) / (w / 2);
    const roof = (x, y, k) => { const u = Math.floor((y + sl * Math.abs(x - cx)) / 4); return shade('#6b6e74', ((y + Math.round(sl * Math.abs(x - cx))) % 4 === 0 ? -0.3 : (y + Math.round(sl * Math.abs(x - cx))) % 4 === 1 ? 0.16 : 0) + k + (hash(u, x >> 3, 5) - 0.5) * 0.12); };
    fillPoly(p, [[0, B - lo + 3], [cx, B - hi], [cx, B - hi - d], [0, B - lo + 3 - d]], (x, y) => roof(x, y, 0.08));
    fillPoly(p, [[w + 6, B - lo + 3], [cx, B - hi], [cx, B - hi - d], [w + 6, B - lo + 3 - d]], (x, y) => roof(x, y, -0.18));
    fillPoly(p, [[3, B + 1], [3, B - lo], [cx, B - hi], [w + 3, B - lo], [w + 3, B + 1]], (x, y) => { const l = (B - y) % 4; return shade('#2b2f38', l === 0 ? -0.4 : l === 3 ? 0.16 : (hash(x >> 2, y >> 2, 8) - 0.5) * 0.08); });
    for (let i = 0; i <= w / 2 + 3; i++) { const y = Math.round(B - lo + 3 - i * (hi - lo + 2) / (w / 2 + 3)); for (const x of [i, w + 5 - i]) { p.rect(x, y, 1, 3, '#ece8dc'); p.px(x, y + 3, '#a8a498'); } }
    // dubbele deuren
    const dw = Math.round(w * 0.56), dx = Math.round(cx - dw / 2), dh = 25;
    p.rect(dx - 1, B - dh - 1, dw + 2, dh + 2, '#14161b');
    for (let x = 0; x < dw; x++) p.rect(dx + x, B - dh, 1, dh, shade('#343a45', x % 4 === 0 ? -0.4 : x % 4 === 1 ? 0.14 : 0));
    p.rect(dx + (dw >> 1), B - dh, 1, dh + 1, '#0e1014');
    for (const x of [dx, dx + dw - 6]) for (const y of [B - dh + 4, B - 6]) p.rect(x, y, 6, 1, '#6a707c');
    p.rect(dx + (dw >> 1) + 2, B - 13, 2, 3, '#d0c8a8');
    p.rect(cx - 3, B - hi + 9, 6, 6, '#ece8dc'); glass(p, cx - 2, B - hi + 10, 4, 4, { dark: true });
    // begroeiing
    leaves(p, [[w * 0.8, d * 0.38, 13, 10], [w * 0.62, d * 0.2, 13, 8], [w * 0.95, d * 0.7, 8, 12], [w * 0.4, d * 0.12, 10, 6], [w * 0.84, d * 0.9, 8, 6]], RAMP.fern, 33, { density: 0.95 });
  });
}
export function veranda(wM) { // blauwgrijze overkapping met lange bank, vogelhuisjes en golfplaat
  const w = M(wM), h = 62;
  return makeSprite(w, h, (p) => {
    for (let y = 16; y < 48; y++) for (let x = 3; x < w - 3; x++) { const l = (y - 16) % 5; p.px(x, y, shade('#8296a4', (l === 4 ? -0.34 : l === 0 ? 0.2 : 0) - (y < 22 ? 0.24 : 0) + (hash(x >> 3, y, 4) - 0.5) * 0.06)); }
    for (const x of [w * 0.2, w * 0.32]) { p.rect(x, 23, 5, 7, '#3a3d44'); p.poly([[x - 1, 24], [x + 2.5, 20], [x + 6, 24]], '#24262c'); p.px(x + 2, 26, '#d8c8a0'); }
    // bank
    p.rect(4, 45, w - 8, 14, '#3e444c'); for (let x = 6; x < w - 6; x += 3) p.rect(x, 52, 1, 6, '#2c3138');
    p.rect(4, 43, w - 8, 8, '#9aa0a6'); p.rect(4, 43, w - 8, 1, '#c4c9cc'); p.rect(4, 50, w - 8, 1, '#6c737a');
    const cs = ['#a89c94', '#bdbfc0', '#8c9094', '#c6c2ba', '#7f868c'];
    for (let i = 0, x = 6; x < w - 14; i++, x += 10) { p.rect(x, 35, 10, 10, cs[i % 5]); p.rect(x, 35, 10, 1, shade(cs[i % 5], 0.35)); p.rect(x + 9, 36, 1, 9, shade(cs[i % 5], -0.3)); p.rect(x, 44, 10, 1, shade(cs[i % 5], -0.3)); }
    // golfplaten dak
    for (let x = 0; x < w; x++) p.rect(x, 1, 1, 13, shade('#8d8f8e', x % 4 === 0 ? 0.32 : x % 4 === 2 ? -0.3 : 0));
    p.rect(0, 0, w, 1, '#c0c2be'); wood(p, 0, 14, w, 4, '#a08a70', { plank: 4 }); p.rect(0, 17, w, 1, '#5c4a3a');
    for (let x = 4; x < w; x += 9) { p.px(x, 18, '#3a3a3a'); p.rect(x, 19, 1, 2, '#ffeca0'); }
    for (const x of [0, w - 4]) wood(p, x, 16, 4, h - 16, '#a89478', { vertical: true, plank: 4 });
    leaves(p, [[w * 0.12, 6, 14, 7], [w * 0.3, 3, 14, 5], [4, 18, 6, 9]], RAMP.fern, 34);
    for (const [x, y] of [[8, 14], [18, 9], [3, 24], [28, 7]]) { p.rect(x, y, 2, 4, '#a48ad8'); p.px(x, y, '#d0c0f0'); }
  });
}

// ================= lounge en pergola =================
const GREYWOOD = '#a99f94';
export function loungeSofa(wM) { // steigerhouten bank, van voren
  const w = M(wM), h = 28;
  return makeSprite(w, h, (p) => {
    wood(p, 0, 4, w, 22, GREYWOOD, { plank: 6, seed: 3 });
    p.rect(6, 4, w - 12, 11, '#c9ccce'); p.rect(6, 4, w - 12, 1, '#eceef0');
    const cw = 13; for (let x = 8, i = 0; x < w - 14; x += cw, i++) { const c = ['#4a4e57', '#585d66', '#4a4e57', '#d5cec2'][i % 4]; p.rect(x, 6, cw - 1, 9, c); p.rect(x, 6, cw - 1, 1, shade(c, 0.3)); p.rect(x + cw - 2, 7, 1, 8, shade(c, -0.3)); }
    p.rect(6, 15, w - 12, 6, '#dfe1e1'); p.rect(6, 15, w - 12, 1, '#f8f8f6'); p.rect(6, 20, w - 12, 1, '#a4a8aa');
    for (const x of [0, w - 7]) { wood(p, x, 2, 7, 25, '#b4aa9e', { vertical: true, plank: 4 }); p.rect(x, 2, 7, 3, '#ccc3b6'); p.rect(x, 2, 7, 1, '#e4dcd0'); }
    p.rect(0, 26, w, 2, '#5c544e');
  });
}
export function loungeSofaSide(hM) { // dezelfde bank, kijkt naar links
  const h = M(hM);
  return makeSprite(24, h + 10, (p) => {
    wood(p, 0, 0, 24, h, GREYWOOD, { vertical: true, plank: 6 });
    p.rect(2, 6, 15, h - 12, '#dfe1e1'); p.rect(2, 6, 1, h - 12, '#ffffff'); p.rect(2, h - 7, 15, 1, '#a4a8aa');
    p.rect(16, 5, 4, h - 10, '#c0c4c6'); p.rect(20, 0, 4, h, '#c0b6aa'); p.rect(20, 0, 1, h, '#ded6ca');
    const P = [['#4a4e57', 8], ['#e2dccf', 21], ['#585d66', 34]]; for (const [c, y] of P) if (y + 11 < h) { p.rect(9, y, 9, 11, c); p.rect(9, y, 9, 1, shade(c, 0.3)); p.rect(9, y + 10, 9, 1, shade(c, -0.3)); if (y === 21) for (let i = 0; i < 9; i += 2) p.px(9 + i, y + 3 + (i % 4), '#a89c8c'); }
    wood(p, 0, h, 24, 10, '#988e84', { vertical: true, plank: 5 }); p.rect(0, h, 24, 1, '#ccc3b6');
  });
}
export function woodCube(w = 18) { return makeSprite(w, 17, (p) => { wood(p, 0, 0, w, 9, '#c2b8ab', { plank: 4 }); wood(p, 0, 9, w, 8, '#988e84', { plank: 4, seed: 4 }); p.rect(0, 0, w, 1, '#e4dcd0'); p.rect(0, 9, w, 1, '#766c64'); p.rect(0, 9, 1, 8, '#766c64'); }); }
export function fireBowl() { return makeSprite(24, 12, (p) => { p.ellipse(12, 6, 11, 5, '#6e3c26'); p.ellipse(12, 5, 11, 4, '#a4603a'); p.ellipse(12, 5, 9, 3, '#34221c'); p.line(7, 5, 15, 3, '#8a7260'); p.line(9, 3, 17, 6, '#6c584c'); p.px(12, 5, '#d8743a'); p.rect(3, 4, 4, 1, '#d08a5c'); }); }
export function beam(wM) { // horizontale pergolabalk met lampjes en schoren
  const w = M(wM);
  return makeSprite(w, 18, (p) => {
    wood(p, 0, 0, w, 5, '#ab9a84', { plank: 5 }); p.rect(0, 0, w, 1, '#d8c9b2'); p.rect(0, 4, w, 1, '#66574a');
    for (const [x, s] of [[5, 1], [w - 6, -1]]) for (let i = 0; i < 9; i++) p.rect(x + s * (9 - i) - 1, 5 + i, 3, 1, i % 4 ? '#9a8a76' : '#847462');
    for (let x = 9; x < w - 8; x += 11) { const y = 6 + Math.round(Math.abs(Math.sin(x / 13)) * 2); p.px(x, y - 1, '#2c2c2c'); p.rect(x, y, 2, 2, '#ffe89a'); p.px(x, y, '#ffffff'); }
  });
}
export function beamLong(hM) { const h = M(hM); return makeSprite(5, h, (p) => { wood(p, 0, 0, 5, h, '#b3a28c', { vertical: true, plank: 5 }); p.rect(0, 0, 1, h, '#dccdb6'); p.rect(4, 0, 1, h, '#6c5c4e'); }); }
export function post(h = 36) { return makeSprite(6, h, (p) => { wood(p, 0, 0, 6, h, '#a89a86', { vertical: true, plank: 6 }); p.rect(0, h - 3, 6, 3, '#6a6a6c'); }); }

// ================= terras =================
export function wickerChair(flip = false) { // zwarte rotan stoel
  return makeSprite(19, 26, (p) => {
    const X = (x, w) => (flip ? 19 - x - w : x), k = '#25272c', l = '#50545c';
    p.rect(X(3, 13), 0, 13, 14, '#1b1c20'); for (let x = 4; x < 16; x += 2) p.rect(X(x, 1), 1, 1, 12, l); p.rect(X(3, 13), 0, 13, 2, '#3a3d44'); p.rect(X(3, 13), 6, 13, 1, k);
    p.rect(X(2, 15), 13, 15, 6, k); p.rect(X(2, 15), 13, 15, 1, '#5c606a'); for (let x = 3; x < 16; x += 2) p.rect(X(x, 1), 14, 1, 4, '#3a3d44');
    p.rect(X(0, 3), 8, 3, 3, '#3a3d44'); p.rect(X(16, 3), 8, 3, 3, '#3a3d44'); p.rect(X(1, 1), 11, 1, 14, k); p.rect(X(17, 1), 11, 1, 14, k); p.rect(X(5, 1), 19, 1, 4, k); p.rect(X(13, 1), 19, 1, 4, k);
  });
}
export function sideTable() { return makeSprite(11, 14, (p) => { p.ellipse(5, 3, 5, 2, '#2c2e34'); p.ellipse(5, 2, 5, 2, '#454952'); p.rect(3, 1, 3, 1, '#747a86'); p.line(3, 5, 1, 13, '#24262a'); p.line(7, 5, 9, 13, '#24262a'); p.rect(5, 5, 1, 7, '#24262a'); }); }
export function whiteBench() { return makeSprite(26, 18, (p) => { leaves(p, [[7, 4, 4, 3], [15, 4, 4, 3]], RAMP.autumn, 5); p.rect(4, 5, 6, 3, '#a8765c'); p.rect(12, 5, 6, 3, '#8c8e8c'); p.rect(0, 7, 26, 4, '#efeadc'); p.rect(0, 7, 26, 1, '#ffffff'); p.rect(0, 11, 26, 2, '#cfc8b6'); p.rect(1, 13, 3, 5, '#ded8c8'); p.rect(22, 13, 3, 5, '#bdb6a4'); p.rect(4, 15, 18, 1, '#c8c2b0'); }); }
export function picnicTable() { // zwarte picknicktafel
  return makeSprite(44, 34, (p) => {
    const k = (x, y, w, h, s) => { wood(p, x, y, w, h, '#454850', { plank: 4, seed: s }); p.rect(x, y, w, 1, '#767a86'); p.rect(x, y + h, w, 2, '#1c1e22'); };
    for (const x of [5, 36]) { p.rect(x, 5, 3, 7, '#22242a'); p.rect(x, 20, 3, 12, '#22242a'); }
    k(1, 1, 42, 4, 1); k(0, 9, 44, 12, 2); k(1, 27, 42, 4, 3);
    p.rect(8, 6, 7, 8, '#5fa0a0'); p.rect(9, 8, 5, 5, '#d8f0e8'); p.rect(9, 4, 5, 2, '#3f7c7e'); p.rect(11, 9, 1, 3, '#f4d890'); // lantaarn
  });
}
export function rainBarrel() {
  return makeSprite(16, 25, (p) => {
    for (let x = 0; x < 16; x++) { const u = x / 15, i = Math.round(Math.abs(u - 0.5) * 3); p.rect(x, 3 + 0, 1, 22 - i, shade('#3d4a48', u < 0.28 ? 0.26 : u > 0.7 ? -0.34 : 0)); }
    for (const y of [8, 18]) p.rect(0, y, 16, 1, '#232c2c');
    p.ellipse(7.5, 3, 7, 2, '#2a3434'); p.ellipse(7.5, 3, 5, 1, '#6fa6c4'); p.rect(4, 3, 3, 1, '#c4e6f0'); p.rect(12, 17, 3, 2, '#d0b468');
  });
}
export function wateringCan() { return makeSprite(15, 13, (p) => { p.rect(3, 4, 8, 9, '#2f78b4'); p.rect(3, 4, 2, 9, '#5ca4d8'); p.rect(9, 5, 2, 8, '#1f5484'); p.line(11, 9, 14, 3, '#2f78b4'); p.rect(13, 2, 2, 2, '#5ca4d8'); p.rect(0, 3, 1, 7, '#1f5484'); p.rect(0, 3, 4, 1, '#2f78b4'); p.rect(4, 0, 6, 1, '#1f5484'); p.rect(4, 0, 1, 4, '#1f5484'); p.rect(9, 0, 1, 4, '#1f5484'); }); }
export function woodStore() { // houthok naast de schuur
  return makeSprite(20, 38, (p) => {
    p.rect(0, 0, 20, 5, '#5a5d63'); p.rect(0, 0, 20, 1, '#8a8e94'); p.rect(1, 5, 18, 33, '#3a2a22');
    const r = rng(8); for (let y = 7; y < 37; y += 5) for (let x = 2; x < 16; x += 5) { const c = ['#c89a64', '#b08050', '#d8b078'][Math.floor(r() * 3)]; p.ellipse(x + 2, y + 2, 2, 2, shade(c, -0.35)); p.rect(x + 1, y + 1, 3, 2, c); p.px(x + 2, y + 2, shade(c, -0.3)); }
    p.rect(0, 5, 2, 33, '#c89858'); p.rect(18, 5, 2, 33, '#a87c44');
  });
}
export function bins() { return makeSprite(31, 25, (p) => { for (const x of [0, 16]) { p.rect(x + 1, 6, 13, 18, '#2b3036'); p.rect(x + 1, 6, 3, 18, '#454c54'); p.rect(x + 11, 6, 3, 18, '#1b1e22'); p.rect(x, 2, 15, 5, '#363c44'); p.rect(x, 2, 15, 1, '#626a74'); p.rect(x + 4, 0, 7, 2, '#20242a'); p.rect(x + 5, 12, 5, 4, '#7c8894'); p.rect(x + 2, 22, 3, 3, '#0f1114'); } }); }
export function seedStand() { // kistje met zaaigoed bij de schuur
  return makeSprite(26, 24, (p) => {
    wood(p, 0, 9, 26, 5, '#c08c54', { plank: 5 }); wood(p, 1, 14, 24, 9, '#a07042', { plank: 4 }); p.rect(0, 9, 26, 1, '#e8bc84');
    ['#e88a34', '#7cc04c', '#d84838', '#e8506a', '#e8a030'].forEach((c, i) => { p.rect(1 + i * 5, 3, 4, 7, '#f0e4c4'); p.rect(1 + i * 5, 3, 4, 1, '#b8a47c'); p.rect(2 + i * 5, 5, 2, 3, c); });
    p.rect(3, 23, 2, 1, '#5a3c24'); p.rect(21, 23, 2, 1, '#5a3c24');
  });
}
export { grassTuft, clump };
