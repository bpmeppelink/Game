// Meubels en spullen in huis, naar de foto's (16 px = 1 m, 3/4-aanzicht).
import { PPM, hash, hex, makeSprite, mix, rng, shade } from './pix.js';
import { RAMP, glass, leaves, wood } from './art.js';
import { books } from './rooms.js';

const M = (m) => Math.round(m * PPM);

export function persian(wM, dM, base, dark, light, seed = 1) { // versleten Perzisch tapijt
  const w = M(wM), d = M(dM);
  return makeSprite(w, d, (p) => {
    const B = hex(base), D = hex(dark), L = hex(light);
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, d - 1 - y), mx = Math.min(x, w - 1 - x), my = Math.min(y, d - 1 - y);
      let c = B;
      if (e === 0) c = mix(B, L, 0.6); else if (e === 1 || e === 5) c = D; else if (e < 5) c = (mx + my) % 4 < 2 ? L : mix(D, B, 0.4);
      else {
        const u = Math.abs(x - w / 2 + 0.5), v = Math.abs(y - d / 2 + 0.5), q = u / (w / 2 - 6) + v / (d / 2 - 6);
        if (Math.abs(q - 0.55) < 0.06) c = D; else if (q < 0.5) c = (Math.floor(u) + Math.floor(v)) % 4 === 0 ? L : mix(D, B, 0.35); else if ((mx * 3 + my * 5) % 11 < 2) c = L; else if ((mx + my * 2) % 7 === 0) c = D;
      }
      if (e > 1) c = mix(c, B, 0.62);        // zacht patroon, zodat het poppetje en de meubels eruit springen
      if (hash(x >> 1, y >> 1, seed) < 0.12) c = mix(c, L, 0.12);
      p.px(x, y, c);
    }
    for (let y = 0; y < d; y += 2) { p.px(0, y, '#e8dcc8'); p.px(w - 1, y, '#e8dcc8'); }
  }, { outline: false });
}
export function mat(w, h, c) { return makeSprite(w, h, (p) => { p.rect(0, 0, w, h, c); for (let y = 1; y < h; y += 2) for (let x = (y >> 1) % 2; x < w; x += 3) p.px(x, y, shade(c, 0.18)); p.rect(0, 0, w, 1, shade(c, 0.25)); p.rect(0, h - 1, w, 1, shade(c, -0.35)); }, { outline: false }); }

// kast in 3/4-aanzicht: blad + front
export function cabinet(wM, dM, h, top, front, { doors = 0, planks = false, drawers = 0, stuff = null } = {}) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + h, (p) => {
    p.rect(0, 0, w, d, top); p.rect(0, 0, w, 1, shade(top, 0.3)); p.rect(0, d - 1, w, 1, shade(top, -0.2)); p.rect(0, d, w, h, front); p.rect(0, d, w, 1, shade(front, -0.3));
    if (planks) for (let x = 3; x < w; x += 4) p.rect(x, d + 1, 1, h - 2, shade(front, -0.13));
    for (let i = 0; i < doors; i++) { const x = Math.round((i * w) / doors), dw = Math.round(w / doors); p.rect(x, d, 1, h, shade(front, -0.32)); p.rect(x + 2, d + 2, dw - 3, h - 5, shade(front, 0.12)); p.rect(x + dw - 2, d + (h >> 1), 1, 1, '#2c2c30'); }
    for (let i = 1; i <= drawers; i++) { const y = d + Math.round((i * h) / (drawers + 1)); p.rect(1, y, w - 2, 1, shade(front, -0.3)); p.rect((w >> 1) - 1, y - 2, 3, 1, '#6a5a4a'); }
    p.rect(0, d + h - 1, w, 1, shade(front, -0.45)); stuff && stuff(p, w, d, h);
  });
}

// ---------- woonkamer ----------
export function stove(lit = true) {
  return makeSprite(19, 54, (p) => {
    for (let y = 22; y < 52; y++) for (let x = 0; x < 19; x++) { const c = ['#8d8f90', '#a3a4a2', '#77797c', '#b2b1ac'][Math.floor(hash(Math.floor(x / 5), Math.floor(y / 5), 4) * 4)]; p.px(x, y, (x % 5 === 4 || y % 5 === 4) ? '#63656a' : c); }
    p.rect(0, 49, 19, 5, '#26262a'); p.rect(0, 49, 19, 1, '#4c4c52');
    p.rect(8, 0, 3, 32, '#1a1a1e'); p.rect(8, 0, 1, 32, '#46464e');
    p.rect(3, 28, 13, 23, '#202024'); p.rect(3, 28, 13, 2, '#4a4a52'); p.rect(3, 28, 1, 23, '#3a3a42'); p.rect(5, 33, 9, 10, '#0e0e10');
    if (!lit) { p.rect(6, 40, 7, 3, '#4a3426'); p.rect(6, 40, 7, 1, '#6a4c36'); p.rect(5, 45, 9, 1, '#46464e'); p.rect(4, 51, 2, 2, '#121214'); p.rect(13, 51, 2, 2, '#121214'); return; }
    p.rect(6, 39, 7, 4, '#d8541c'); p.rect(7, 37, 2, 4, '#f08a2c'); p.rect(9, 35, 2, 6, '#f8b840'); p.rect(8, 41, 3, 2, '#fff0a0'); p.rect(5, 45, 9, 1, '#46464e'); p.rect(4, 51, 2, 2, '#121214'); p.rect(13, 51, 2, 2, '#121214');
  });
}
export function basketLogs() { return makeSprite(13, 9, (p) => { p.ellipse(6, 5, 6, 3, '#26262a'); for (const [x, y] of [[2, 1], [6, 0], [8, 2]]) { p.rect(x, y, 4, 3, '#b08050'); p.px(x + 1, y + 1, '#e0b880'); } }); }
export function roundTable() {
  return makeSprite(34, 33, (p) => {
    for (const [a, b] of [[8, 4], [23, 28]]) for (let i = 0; i < 3; i++) p.line(a + i, 18, b + i, 31, i ? '#4a3226' : '#7a5640');
    p.ellipse(16.5, 16, 16, 8, '#5e4a3c'); p.ellipse(16.5, 14, 16, 8, '#aeb0b3'); p.ellipse(15, 13, 12, 6, '#c2c4c6'); p.rect(7, 8, 10, 1, '#e2e4e4');
    p.rect(14, 6, 6, 9, '#7ab0a4'); p.rect(15, 7, 2, 7, '#c0e4da'); p.rect(14, 14, 6, 1, '#4c7c74');
    leaves(p, [[17, 3, 7, 4]], RAMP.leaf, 4); for (const [x, y, c] of [[11, 2, '#f0d040'], [15, 0, '#e85a9a'], [19, 1, '#f08ab8'], [22, 3, '#f0a040'], [17, 4, '#f4f0e0'], [13, 5, '#d84a8a']]) { p.rect(x, y, 3, 2, c); p.px(x + 1, y, shade(c, 0.4)); }
    p.rect(23, 12, 3, 3, '#4c8c98');
  });
}
export function diningChair(dir, c = '#b88a80') {
  return makeSprite(15, 21, (p) => {
    const leg = '#8a5436', d = shade(c, -0.25), l = shade(c, 0.28);
    if (dir === 'd') { p.rect(1, 0, 13, 8, c); p.rect(1, 0, 13, 1, l); p.rect(2, 7, 11, 1, d); p.rect(2, 10, 11, 6, c); p.rect(2, 10, 11, 1, l); p.rect(2, 15, 11, 1, d); p.line(2, 16, 1, 20, leg); p.line(12, 16, 13, 20, leg); }
    else if (dir === 'u') { p.rect(2, 1, 11, 5, d); p.line(2, 13, 0, 20, leg); p.line(12, 13, 14, 20, leg); p.rect(1, 5, 13, 9, c); p.rect(1, 5, 13, 1, l); p.rect(1, 13, 13, 1, d); p.rect(3, 14, 1, 4, leg); p.rect(11, 14, 1, 4, leg); }
    else { const X = (x, w) => (dir === 'r' ? x : 15 - x - w); p.rect(X(0, 4), 0, 4, 11, c); p.rect(X(0, 4), 0, 4, 1, l); p.rect(X(3, 1), 1, 1, 10, d); p.rect(X(2, 12), 9, 12, 5, c); p.rect(X(2, 12), 9, 12, 1, l); p.rect(X(2, 12), 13, 12, 1, d); p.rect(X(2, 1), 14, 1, 6, leg); p.rect(X(12, 1), 14, 1, 6, leg); }
  });
}
export function rattanLamp() {
  return makeSprite(26, 38, (p) => {
    p.rect(13, 0, 1, 17, '#2c2826');
    for (let y = 0; y < 17; y++) { const k = Math.sin(((y + 5) / 23) * Math.PI), w = Math.round(12 * Math.min(1, k * 1.06)); for (let x = -w; x <= w; x++) { const e = Math.abs(x) / (w + 0.1), m = (x + y) % 3 === 0 || (x - y + 60) % 3 === 0; p.px(13 + x, 17 + y, m ? shade('#d9a868', 0.2 - e * 0.4) : shade('#9a6c3c', 0.1 - e * 0.4)); } }
    p.rect(3, 33, 21, 1, '#8a5e34'); p.rect(9, 28, 9, 4, 'rgba(255,236,160,0.85)'); p.rect(11, 26, 5, 5, 'rgba(255,252,220,0.95)');
  }, { outline: false });
}
export function globeLamp() { return makeSprite(18, 32, (p) => { p.rect(9, 0, 1, 14, '#6a5a4a'); p.ellipse(9, 22, 7, 7, 'rgba(250,216,150,0.7)'); for (let i = -7; i <= 7; i++) { const h = Math.round(Math.sqrt(49 - i * i) * 1.1); if ((i + 8) % 2) p.rect(9 + i, 22 - h, 1, h * 2, shade('#a4703c', i < 0 ? 0.12 : -0.15)); } p.rect(7, 18, 5, 7, '#fff0b8'); p.rect(4, 14, 11, 1, '#a87444'); p.rect(4, 29, 11, 1, '#a87444'); }, { outline: false }); }
export function sofa(hM = 2.6) { // okergele velours bank langs de rechtermuur
  const h = M(hM), c = '#c8922e';
  return makeSprite(24, h + 9, (p) => {
    const px = (x, y, w, hh, k) => p.rect(x, y, w, hh, shade(c, k));
    px(0, 0, 24, h, -0.1); px(16, 3, 8, h - 3, 0.05); px(16, 3, 2, h - 3, 0.3); px(22, 3, 2, h - 3, -0.25);
    const n = 3, cu = (h - 13) / n;
    for (let i = 0; i < n; i++) { const y = Math.round(7 + i * cu), ch = Math.round(cu) - 1; px(0, y, 16, ch, 0.12); px(0, y, 16, 1, 0.38); px(0, y, 1, ch, 0.3); px(0, y + ch, 16, 1, -0.35); for (let k = 0; k < 9; k++) p.px(2 + hash(k, i, 3) * 12, y + 2 + hash(k, i, 5) * (ch - 3), shade(c, 0.26)); }
    px(0, 0, 22, 7, 0.02); px(0, 0, 22, 1, 0.34); px(0, 6, 22, 1, -0.34); px(0, h - 6, 22, 6, 0.1); px(0, h - 6, 22, 1, 0.4); px(0, h, 24, 8, -0.24); px(0, h, 24, 1, -0.42);
    p.rect(1, h + 8, 3, 1, '#2c2018'); p.rect(20, h + 8, 3, 1, '#2c2018');
    for (const [x, y, k, s] of [[10, 9, '#a9b4ae', 0], [9, 17, '#e3c8b0', 1], [11, 24, '#7a3444', 0], [9, 30, '#2f6a58', 0]]) { p.rect(x, y, 9, 8, k); p.rect(x, y, 9, 1, shade(k, 0.35)); p.rect(x, y + 7, 9, 1, shade(k, -0.35)); if (s) for (const [a, b] of [[2, 2], [5, 4], [7, 2]]) p.rect(x + a, y + b, 2, 2, '#4a2c34'); }
  });
}
export function pouf() { return makeSprite(18, 15, (p) => { p.rect(0, 1, 18, 9, '#9a9c9c'); for (let i = 0; i < 40; i++) p.px((i * 7) % 18, 1 + (i * 5) % 9, i % 2 ? '#c4c6c4' : '#7c8082'); p.rect(0, 10, 18, 5, '#6c6e72'); p.rect(0, 1, 18, 1, '#c4c6c4'); }); }
export function organicTable() { return makeSprite(26, 21, (p) => { for (const [x, y, x2, y2] of [[16, 5, 15, 13], [23, 5, 24, 13], [3, 12, 1, 20], [12, 12, 14, 20], [7, 13, 7, 20]]) p.line(x, y, x2, y2, '#17181b'); p.ellipse(19, 4, 6, 3, '#1b1c20'); p.ellipse(19, 3, 6, 3, '#3a3c44'); p.ellipse(8, 11, 8, 4, '#1b1c20'); p.ellipse(8, 10, 8, 4, '#2e3038'); p.rect(3, 8, 6, 1, '#5c6070'); p.rect(9, 8, 3, 3, '#4a86a4'); p.px(9, 8, '#a8d4e4'); }); }
export function loungeChair() { // Eames-achtige fauteuil
  return makeSprite(23, 27, (p) => {
    p.rect(3, 0, 17, 9, '#6e3f26'); p.rect(4, 1, 15, 7, '#1e1e22'); p.rect(4, 1, 15, 1, '#4c4c54');
    p.rect(3, 9, 17, 8, '#6e3f26'); p.rect(4, 9, 15, 7, '#26262b'); p.rect(4, 9, 15, 1, '#4c4c54'); p.rect(7, 9, 9, 6, '#5c2c38'); p.rect(7, 9, 9, 1, '#8c4c58');
    p.rect(0, 12, 4, 4, '#26262b'); p.rect(19, 12, 4, 4, '#26262b'); p.rect(1, 16, 21, 5, '#7e4a2c'); p.rect(3, 15, 17, 4, '#2c2c32'); p.rect(3, 15, 17, 1, '#585862'); p.rect(1, 20, 21, 1, '#4c2a1a');
    p.rect(11, 21, 2, 3, '#707478'); p.line(4, 26, 11, 24, '#54585c'); p.line(19, 26, 12, 24, '#54585c');
  });
}
export function barnDoor(hM) { // schuifdeur met afgebladderde verf en ruitjes, tegen de zijmuur, aan een zwarte rail
  const h = M(hM) + 16;
  return makeSprite(12, h, (p) => {
    p.rect(0, 0, 3, h, '#1c1c20'); p.rect(3, 2, 9, h - 2, '#efe6d2'); p.rect(3, 2, 9, 2, '#ffffff'); p.rect(11, 2, 1, h - 2, '#a89a80');
    p.rect(5, 6, 5, h * 0.42, '#9cbcc4'); p.rect(5, 6, 5, 2, '#dcecf0'); p.rect(7, 6, 1, h * 0.42, '#efe6d2'); p.rect(5, 6 + h * 0.2, 5, 1, '#efe6d2'); p.rect(5, h * 0.66, 5, h * 0.26, '#d8ccb0');
    const r = rng(6); for (let i = 0; i < 26; i++) p.rect(3 + r() * 8, 3 + r() * (h - 7), 1 + (r() < 0.3 ? 1 : 0), 1 + r() * 3, r() < 0.6 ? '#a87c48' : '#c8a874');
    p.rect(9, h * 0.55, 2, 4, '#1c1c20');
  });
}
export function wallLamp() { return makeSprite(22, 18, (p) => { p.line(21, 0, 8, 6, '#1c1c20'); p.poly([[2, 14], [6, 6], [11, 6], [15, 14]], '#24252a'); p.rect(6, 6, 5, 1, '#5c606a'); p.rect(1, 14, 15, 1, '#3c3e46'); p.rect(3, 15, 11, 2, 'rgba(255,240,180,0.8)'); }, { outline: false }); }

// ---------- keuken ----------
const GRAN = '#2e3036', FRONT = '#eeeade';
function granite(p, x, y, w, h) { p.rect(x, y, w, h, GRAN); for (let i = 0; i < (w * h) / 9; i++) p.px(x + Math.floor(hash(i, w, 1) * w), y + Math.floor(hash(i, h, 2) * h), i % 3 ? '#454850' : '#646874'); }
export function counterSide(hM, dM) { // lang aanrecht langs de linkermuur (blad van bovenaf)
  const h = M(hM), w = M(dM);
  return makeSprite(w, h, (p) => {
    granite(p, 0, 0, w, h); p.rect(w - 2, 0, 2, h, '#c8c2b4'); p.rect(w - 3, 0, 1, h, '#5a5e68');
    p.rect(2, 3, 5, 6, '#2a2c30'); p.rect(2, 3, 5, 1, '#8a9098'); p.rect(3, 6, 3, 2, '#b8bcc0'); // koffiezetter
    p.ellipse(4, 16, 3, 2, '#7a4c30'); p.rect(2, 14, 2, 2, '#e8b030'); p.rect(4, 14, 2, 2, '#d85a2c'); p.px(6, 15, '#7cb040');
    p.rect(2, 23, 4, 7, '#d8b078'); p.rect(2, 23, 4, 1, '#f0d4a4'); p.rect(3, 34, 3, 4, '#8cb0b8');
  });
}
export function kitchenRun(wM, dM, h = 12) { // aanrecht met witte plankenfronten
  return makeSprite(M(wM), M(dM) + h, (p, w) => { const d = M(dM); granite(p, 0, 0, w, d); p.rect(0, d - 1, w, 1, '#5a5e68'); p.rect(0, d, w, h, FRONT); for (let x = 3; x < w; x += 4) p.rect(x, d + 1, 1, h - 2, '#cdc7b8'); p.rect(0, d, w, 1, '#a49e90'); for (let x = 9; x < w; x += 12) { p.rect(x, d, 1, h, '#a49e90'); p.rect(x - 3, d + 3, 2, 2, '#3a3a3e'); } p.rect(0, d + h - 1, w, 1, '#8c8678'); });
}
export function cooker() { // zwart fornuis
  return makeSprite(19, 24, (p) => {
    p.rect(0, 0, 19, 10, '#202226'); for (const [x, y] of [[4, 2], [14, 2], [4, 7], [14, 7], [9, 4]]) { p.ellipse(x, y, 2, 1, '#4c5058'); p.px(x, y, '#121214'); }
    p.rect(12, 0, 5, 4, '#b8bcc0'); p.rect(12, 0, 5, 1, '#e8ecee'); p.rect(0, 10, 19, 14, '#2c2e34'); p.rect(0, 10, 19, 1, '#80858e'); for (let x = 2; x < 18; x += 3) p.px(x, 12, '#c8ccd0');
    p.rect(2, 14, 15, 7, '#15161a'); p.rect(3, 15, 13, 5, '#30343c'); p.rect(4, 15, 4, 1, '#7c848e'); p.rect(2, 13, 15, 1, '#a8adb4'); p.rect(4, 14, 6, 7, '#34507c'); p.rect(4, 16, 6, 1, '#e4e8ec'); p.rect(4, 19, 6, 1, '#e4e8ec');
  });
}
export function fridge() { // crème retro koelkast
  return makeSprite(16, 38, (p) => {
    p.rect(1, 0, 14, 38, '#ece5cf'); p.rect(0, 2, 16, 35, '#ece5cf'); p.rect(1, 1, 2, 35, '#fdfaee'); p.rect(13, 2, 3, 35, '#c4bba0'); p.rect(2, 0, 12, 2, '#fffdf4');
    p.rect(0, 20, 16, 1, '#a69c82'); p.rect(0, 21, 16, 1, '#fffdf4'); p.rect(3, 16, 7, 2, '#a4a8ac'); p.rect(3, 16, 7, 1, '#eef0f0'); p.rect(3, 24, 7, 2, '#a4a8ac'); p.rect(3, 24, 7, 1, '#eef0f0'); p.rect(4, 5, 6, 1, '#b8b4a8'); p.rect(1, 37, 14, 1, '#6c6452');
  });
}
export function dresser() { // aubergine buffetkast met glazen deurtjes
  return makeSprite(17, 40, (p) => {
    const c = '#643044'; p.rect(0, 0, 17, 19, c); p.rect(0, 0, 17, 1, shade(c, 0.35)); for (const x of [1, 9]) { p.rect(x + 1, 3, 6, 14, '#b8c4bc'); for (const y of [4, 9, 13]) { p.rect(x + 1, y + 2, 6, 1, '#ece4d0'); p.rect(x + 2, y, 1, 2, '#e8dcc0'); p.rect(x + 4, y, 2, 2, '#7c9ca0'); } p.rect(x + 4, 3, 1, 14, c); p.rect(x + 1, 10, 6, 1, c); }
    p.rect(0, 19, 17, 6, '#ded8ca'); p.rect(3, 20, 7, 4, '#f4f2ec'); p.rect(3, 20, 7, 1, '#b0b4b4'); p.rect(0, 24, 17, 3, '#2c2c32'); p.rect(0, 24, 17, 1, '#5c5c66');
    p.rect(0, 27, 17, 13, c); for (let x = 3; x < 17; x += 3) p.rect(x, 28, 1, 11, shade(c, -0.25)); p.rect(8, 27, 1, 13, shade(c, -0.5)); p.px(6, 32, '#ecdcc0'); p.px(10, 32, '#ecdcc0'); p.rect(0, 39, 17, 1, shade(c, -0.5));
  });
}
export function sink(dirty) {
  return makeSprite(18, 12, (p) => {
    p.rect(1, 2, 16, 8, '#aeb4b6'); p.rect(2, 3, 14, 6, '#6e767c'); p.rect(2, 3, 14, 1, '#4c5258'); p.rect(3, 8, 12, 1, '#98a0a4'); p.rect(8, 0, 2, 4, '#dce2e4'); p.rect(8, 3, 2, 2, '#f8fafa');
    if (dirty) { p.ellipse(5, 5, 3, 2, '#f6f4ec'); p.ellipse(5, 4, 3, 1, '#ffffff'); p.ellipse(12, 5, 3, 2, '#e4e8f0'); p.rect(3, 1, 4, 2, '#e8c0a0'); p.px(12, 4, '#b86a3c'); p.rect(10, 1, 4, 3, '#d86a5c'); p.rect(14, 2, 1, 6, '#c8ccd0'); }
  });
}
export function trashBin(full) { return makeSprite(12, 18, (p) => { p.rect(1, 13, 1, 5, '#1a1b1e'); p.rect(10, 13, 1, 5, '#1a1b1e'); p.rect(0, 4, 12, 11, '#33363c'); p.rect(0, 4, 2, 11, '#5a5e68'); p.rect(0, 4, 12, 1, '#747a86'); p.rect(0, 7, 12, 1, '#1e2024'); if (full) { p.rect(2, 0, 8, 4, '#e8e4d8'); p.rect(4, 0, 2, 2, '#c4bfb0'); p.px(8, 1, '#c86a3c'); } }); }

// ---------- hal / trap ----------
export function stairs(wM, dM) {
  const w = M(wM), h = M(dM);
  return makeSprite(w, h + 6, (p) => {
    const n = 9; for (let i = 0; i < n; i++) { const y = Math.round((i * (h + 6)) / n), y2 = Math.round(((i + 1) * (h + 6)) / n), k = -0.42 + i * 0.05; p.rect(0, y, w, y2 - y, shade('#f0ebde', k)); p.rect(0, y, w, 2, shade('#fffdf4', k + 0.02)); p.rect(0, y2 - 1, w, 1, shade('#b4ad9c', k)); }
  });
}
export function stairRail(dM) { const h = M(dM); return makeSprite(5, h + 16, (p) => { p.rect(0, 14, 5, h + 2, 'rgba(120,112,100,0.25)'); for (let y = 6; y < h + 12; y += 9) p.rect(1, y, 2, 7, '#d8d2c4'); p.rect(0, 0, 4, h + 8, '#f6f2e8'); p.rect(0, 0, 1, h + 8, '#ffffff'); p.rect(3, 0, 1, h + 8, '#b8b1a2'); p.rect(0, h + 4, 5, 12, '#f6f2e8'); p.rect(4, h + 4, 1, 12, '#b8b1a2'); }); }
export function hallBench() { return makeSprite(9, 26, (p) => { p.rect(1, 6, 7, 16, '#26282e'); p.rect(1, 6, 2, 16, '#4c505a'); p.rect(1, 22, 2, 4, '#17181c'); p.rect(6, 22, 2, 4, '#17181c'); p.rect(2, 1, 5, 8, '#3a8a94'); p.rect(3, 3, 3, 4, '#f8e8a8'); p.rect(3, 0, 3, 1, '#26282e'); p.rect(2, 14, 5, 5, '#3c4048'); leaves(p, [[4, 13, 3, 2]], RAMP.fern, 3); }); }
export function vacuum() { return makeSprite(12, 20, (p) => { p.line(8, 1, 10, 13, '#5c6066'); p.line(7, 1, 9, 13, '#9aa0a6'); p.rect(5, 0, 4, 2, '#2c2c30'); p.rect(0, 11, 9, 7, '#c8403c'); p.rect(0, 11, 9, 2, '#f08878'); p.rect(6, 13, 3, 5, '#8c2428'); p.ellipse(2, 18, 1, 1, '#1c1c20'); p.ellipse(7, 18, 1, 1, '#1c1c20'); p.rect(8, 17, 4, 2, '#33363c'); }); }

// ---------- badkamer, wc, bijkeuken ----------
export function bath(hM) { const h = M(hM); return makeSprite(14, h + 7, (p) => { p.rect(0, 0, 14, h, '#f8f8f4'); p.rect(2, 2, 10, h - 4, '#c6d4d6'); p.rect(3, 4, 9, h - 7, '#e2ecec'); p.rect(3, 3, 9, 2, '#a4b4b8'); p.ellipse(7, h - 6, 1, 1, '#98a0a2'); p.rect(0, h, 14, 7, '#d4d2ca'); p.rect(0, h, 14, 1, '#a8a69e'); p.rect(11, 8, 3, 6, '#c08448'); p.rect(9, 10, 3, 1, '#e8b47c'); p.line(12, 14, 9, 19, '#a87040'); }); }
export function shower(wM, dM) { const w = M(wM), h = M(dM) + 20; return makeSprite(w, h, (p) => { p.rect(0, 20, w, h - 20, 'rgba(96,102,106,0.5)'); glassPane(p, 0, 14, w, h - 14); p.rect(0, 0, w, 2, '#17181c'); p.rect(0, 0, 2, h, '#17181c'); p.rect(w - 2, 0, 2, h, '#17181c'); p.rect(Math.round(w * 0.48), h - 34, 1, 34, '#17181c'); p.rect(0, h - 2, w, 2, '#17181c'); p.rect(w * 0.48 + 3, h - 20, 1, 6, '#17181c'); p.rect(0, h - 34, w, 1, '#17181c'); }, { outline: false }); }
function glassPane(p, x, y, w, h) { p.rect(x, y, w, h, 'rgba(200,224,228,0.22)'); for (let i = 0; i < 14; i++) p.rect(x + 3 + i, y + h - 6 - i, 2, 1, 'rgba(255,255,255,0.4)'); }
export function vanity() { return makeSprite(27, 22, (p) => { p.rect(0, 0, 27, 10, '#7b7e80'); p.rect(0, 0, 27, 1, '#aeb0b0'); for (const x of [3, 15]) { p.rect(x, 3, 9, 5, '#1c1d20'); p.rect(x, 3, 9, 1, '#0c0c0e'); p.rect(x + 4, 0, 1, 4, '#c98e50'); p.rect(x + 3, 0, 3, 1, '#ecc088'); } wood(p, 0, 10, 27, 12, '#6b4028', { vertical: true, plank: 5 }); p.rect(13, 10, 1, 12, '#3a2014'); p.rect(0, 10, 27, 1, '#3a2014'); }); }
export function stool() { return makeSprite(8, 10, (p) => { p.ellipse(4, 2, 4, 2, '#6a4a38'); p.rect(1, 3, 6, 6, '#4a3026'); p.rect(2, 5, 4, 2, '#3a241c'); }); }
export function toilet() { return makeSprite(12, 20, (p) => { p.rect(1, 0, 10, 8, '#f2f1ea'); p.rect(1, 0, 10, 1, '#ffffff'); p.rect(1, 7, 10, 1, '#b8b8b0'); p.rect(5, 1, 2, 1, '#a8a8a2'); p.ellipse(5.5, 12, 5, 4, '#fbfaf4'); p.ellipse(5.5, 12, 3, 2, '#d4dcdc'); p.rect(3, 16, 6, 4, '#dcdad0'); }); }
export function washer(running, f = 0) {
  return makeSprite(16, 25, (p) => {
    const o = running && f ? 1 : 0; p.rect(o, 0, 15, 7, '#e8c89c'); p.rect(o, 0, 15, 1, '#fce4c0'); p.rect(o, 7, 15, 18, '#f0f0ec'); p.rect(o, 7, 15, 1, '#b0b0ac'); p.rect(o + 1, 9, 5, 2, '#c4c8c8'); p.rect(o + 9, 9, 5, 2, '#24262a'); if (running) p.px(o + 12, 9, '#50f060'); else p.px(o + 12, 9, '#c8d0d8');
    p.ellipse(o + 7, 17, 6, 5, '#24262a'); p.ellipse(o + 7, 17, 4, 4, '#7a8a94'); p.ellipse(o + 7, 18, 3, 2, running ? '#5a9ad0' : '#4c5a64'); if (running) { p.rect(o + 5 + f * 2, 16, 3, 3, '#e86a6a'); p.rect(o + 7 - f * 2, 18, 3, 2, '#f4f0e0'); } p.px(o + 5, 15, '#e4f0f4'); p.rect(o, 24, 15, 1, '#a4a4a0');
  });
}
export function basket(full) { return makeSprite(15, 15, (p) => { for (let y = 5; y < 15; y++) for (let x = 0; x < 15; x++) p.px(x, y, ((x >> 1) + (y >> 1)) % 2 ? '#c89c60' : '#e0bc84'); p.rect(0, 5, 15, 1, '#f4d8a4'); p.rect(0, 14, 15, 1, '#8a6638'); if (full) { p.rect(1, 1, 6, 5, '#d8605c'); p.rect(1, 1, 6, 1, '#f49c90'); p.rect(6, 0, 5, 5, '#5c8cc8'); p.rect(6, 0, 5, 1, '#a0c4ec'); p.rect(10, 2, 4, 4, '#f0ece0'); } else p.rect(1, 6, 13, 2, '#6c4c28'); }); }

// ---------- werkkamer / kamer ----------
export function desk(wM, top, leg, { pc = true, h = 20 } = {}) {
  const w = M(wM); return makeSprite(w, h + 12, (p) => {
    const y = 10; for (const x of [1, w - 5]) { p.rect(x, y + 9, 4, h - 7, leg); p.rect(x, y + 9, 1, h - 7, shade(leg, 0.3)); p.rect(x, y + 14, 4, 1, shade(leg, -0.3)); }
    wood(p, 0, y, w, 9, top, { plank: 5 }); p.rect(0, y + 9, w, 2, shade(top, -0.38)); p.rect(1, y + 11, w - 2, 2, leg);
    if (pc) { p.rect(w * 0.42, 0, 15, 10, '#1c1d22'); p.rect(w * 0.42 + 1, 1, 13, 8, '#3c6a98'); p.rect(w * 0.42 + 2, 2, 5, 3, '#8cc0dc'); p.rect(w * 0.42 + 6, 10, 3, 3, '#33363c'); p.rect(w * 0.42 + 1, y + 5, 10, 2, '#d8dadc'); }
    p.line(3, y + 2, 6, 2, '#2c2e34'); p.line(6, 2, 10, 5, '#2c2e34'); p.rect(8, 5, 4, 2, '#3c3f47'); p.rect(w - 7, y + 3, 5, 4, '#d8703c');
  });
}
export function officeChair(back = '#2c2e35') { return makeSprite(16, 25, (p) => { p.rect(2, 0, 12, 13, back); p.rect(2, 0, 12, 1, shade(back, 0.35)); p.rect(2, 0, 1, 13, shade(back, 0.2)); p.rect(4, 3, 8, 7, shade(back, 0.1)); p.rect(1, 12, 14, 5, shade(back, -0.1)); p.rect(1, 12, 14, 1, shade(back, 0.3)); p.rect(0, 8, 2, 5, '#1c1d21'); p.rect(14, 8, 2, 5, '#1c1d21'); p.rect(7, 17, 2, 4, '#6c7078'); p.line(2, 24, 7, 21, '#33363c'); p.line(13, 24, 8, 21, '#33363c'); p.rect(7, 21, 2, 4, '#33363c'); }); }
export function statue() { // groot heiligenbeeld: donkerbruine mantel, crème kleed en een geheven hand, op het groene krukje
  return makeSprite(17, 42, (p) => {
    p.rect(0, 30, 17, 3, '#9cc084'); p.rect(0, 30, 17, 1, '#cfe6b4'); for (const x of [1, 13]) p.rect(x, 33, 3, 9, '#7ca066'); p.rect(2, 37, 13, 1, '#7ca066');
    p.poly([[4, 11], [13, 11], [14, 30], [3, 30]], '#6a3c22'); p.rect(3, 12, 2, 18, '#8c5432'); p.rect(12, 13, 2, 17, '#4a2816');
    p.poly([[7, 11], [11, 11], [12, 29], [6, 29]], '#e2b860'); p.rect(7, 12, 1, 16, '#f8dc94'); p.rect(10, 13, 1, 16, '#b08438'); p.line(5, 24, 12, 13, '#8c5432'); p.line(5, 25, 12, 14, '#6a3c22');
    p.rect(6, 2, 6, 8, '#edc49a'); p.rect(5, 1, 8, 3, '#5a3420'); p.rect(5, 3, 1, 8, '#5a3420'); p.rect(12, 3, 1, 8, '#5a3420'); p.rect(7, 7, 4, 4, '#6e4228'); p.px(7, 5, '#3a2418'); p.px(10, 5, '#3a2418');
    p.rect(14, 11, 3, 3, '#6a3c22'); p.rect(14, 7, 3, 4, '#edc49a'); p.rect(1, 17, 4, 3, '#edc49a');
  });
}
export function goldStatue(p, x, y) { p.rect(x, y + 10, 6, 2, '#8c6420'); p.rect(x + 1, y + 4, 4, 6, '#d8a83c'); p.rect(x + 1, y + 4, 1, 6, '#f8dc80'); p.rect(x + 2, y, 3, 4, '#ecc45c'); p.px(x + 2, y, '#fff0b0'); }
export function blackCabinet() { // zwarte ladekast met het gouden beeldje
  return makeSprite(24, 34, (p) => {
    p.rect(0, 12, 24, 7, '#34353c'); p.rect(0, 12, 24, 1, '#62656f'); p.rect(0, 19, 24, 15, '#22232a'); for (const y of [23, 28]) p.rect(1, y, 22, 1, '#0e0f12'); for (const y of [21, 25, 30]) p.rect(10, y, 4, 1, '#8a8e98'); p.rect(0, 33, 24, 1, '#0a0a0c');
    goldStatue(p, 3, 3); p.rect(15, 12, 5, 3, '#4c8c94');
  });
}
export function birdcage() { return makeSprite(21, 42, (p) => { p.rect(0, 20, 21, 21, '#2d2f35'); p.rect(0, 20, 21, 2, '#5a5e68'); p.rect(10, 22, 1, 19, '#17181c'); p.rect(8, 30, 1, 3, '#a8acb0'); p.rect(12, 30, 1, 3, '#a8acb0'); for (let x = 9; x < 20; x += 2) p.rect(x, 7, 1, 13, '#b48c58'); p.poly([[8, 8], [14.5, 1], [21, 8]], '#8a6438'); p.rect(8, 13, 12, 1, '#b48c58'); p.rect(8, 19, 12, 1, '#7a5630'); leaves(p, [[5, 13, 6, 6], [3, 18, 4, 4]], RAMP.fern, 8); p.rect(3, 17, 5, 3, '#3a3c42'); }); }
export function armchair() { return makeSprite(21, 23, (p) => { p.rect(1, 9, 2, 13, '#a8784a'); p.rect(18, 9, 2, 13, '#a8784a'); p.rect(0, 9, 5, 2, '#c89860'); p.rect(16, 9, 5, 2, '#c89860'); leaves(p, [[10, 6, 8, 6], [10, 14, 7, 5]], ['#a89c88', '#c4b8a2', '#dcd2be', '#ece4d4', '#f8f4e8', '#fffdf6'], 5, { density: 1.1 }); }); }
export function wardrobe() { return makeSprite(18, 42, (p) => { p.rect(1, 0, 16, 5, '#a8784a'); for (let x = 1; x < 17; x += 2) p.px(x, 2, '#7a5430'); p.rect(0, 5, 18, 36, '#ebe6d8'); p.rect(0, 5, 18, 2, '#fffdf4'); p.rect(9, 7, 1, 32, '#a8a08e'); for (const x of [2, 11]) { p.rect(x, 10, 5, 12, '#c8d4d0'); p.rect(x, 25, 5, 12, '#d2ccbc'); } p.rect(0, 38, 18, 1, '#b8b0a0'); p.rect(1, 41, 3, 1, '#a8a08e'); p.rect(14, 41, 3, 1, '#a8a08e'); }); }
export function shelfSide(hM, seed = 5) { const h = M(hM); return makeSprite(10, h + 10, (p) => { p.rect(0, 0, 10, h + 10, '#f2eee2'); p.rect(0, 0, 1, h + 10, '#ffffff'); p.rect(0, h, 10, 10, '#dcd6c8'); for (let x = 1; x < 10; x += 2) p.rect(x, h + 1, 1, 8, '#aea796'); for (let y = 2, i = 0; y < h - 6; y += 9, i++) { p.rect(2, y, 7, 7, '#b4aa9a'); if (i % 2) books(p, 2, y + 1, 7, 6, seed + i); else { p.rect(3, y + 3, 2, 4, ['#8c5a3a', '#3c6a6c'][i % 2 ? 1 : 0]); p.rect(6, y + 2, 2, 5, '#d8b478'); } } }); }

// ---------- slaapkamer ----------
export function bed(wM, lM, { duvet = '#dfe4cc', line = '#94a87a', frame = '#a89c92', style = 'check', messy = false, headboard = true } = {}) {
  const w = M(wM), l = M(lM), hb = headboard ? 10 : 4;
  return makeSprite(w, l + hb + 6, (p) => {
    p.rect(0, 0, w, hb + 4, shade(frame, -0.08)); p.rect(0, 0, w, 1, shade(frame, 0.32)); for (let x = 8; x < w; x += 9) p.rect(x, 1, 1, hb, shade(frame, -0.22));
    p.rect(0, hb, w, l, frame); p.rect(1, hb + 1, w - 2, l - 2, '#f6f4ea');
    const pw = w > 20 ? (w - 6) / 2 : w - 6; for (let i = 0; i < (w > 20 ? 2 : 1); i++) { const x = 2 + i * (pw + 2); p.rect(x, hb + 1, pw, 8, duvet); p.rect(x, hb + 1, pw, 2, '#ffffff'); p.rect(x, hb + 8, pw, 1, shade(duvet, -0.32)); if (style === 'check') for (let a = 2; a < pw; a += 4) p.rect(x + a, hb + 2, 1, 6, line); }
    const y0 = hb + (messy ? 15 : 11);
    for (let y = y0; y < l + hb - 1; y++) for (let x = 1; x < w - 1; x++) {
      const yy = y - y0, wob = messy ? Math.round(Math.sin(x * 0.45) * 2 + Math.sin(yy * 0.5)) : 0; let c;
      if (style === 'tri') { const u = (x + wob) % 6, v = (yy + wob + 60) % 5; c = u < v ? '#5f8498' : '#e6ecec'; }
      else if (style === 'feather') c = hash((x + wob) >> 1, yy >> 1, 8) < 0.25 ? ['#54748c', '#d8b4a0', '#8cb0b4'][(x + yy) % 3] : '#eef0ee';
      else c = ((x + wob) % 5 === 0 || (yy + wob + 60) % 5 === 0) ? line : duvet;
      let k = yy === 0 ? 0.35 : yy < 3 ? 0.12 : 0; if (x < 3 || x > w - 4) k -= 0.16; if (messy && Math.sin(x * 0.5 + yy * 0.35) > 0.75) k -= 0.2; if (messy && yy < 3 + Math.sin(x * 0.6) * 2) k -= 0.1;
      p.px(x, y, shade(c, k));
    }
    p.rect(0, l + hb - 1, w, 7, shade(frame, -0.16)); p.rect(0, l + hb - 1, w, 1, shade(frame, 0.25)); p.rect(0, l + hb + 5, w, 1, shade(frame, -0.5));
  });
}
export function nightstand() { return makeSprite(11, 26, (p) => { p.rect(1, 13, 9, 5, '#2e3036'); p.rect(1, 13, 9, 1, '#5c606a'); p.rect(1, 18, 1, 8, '#1e2024'); p.rect(9, 18, 1, 8, '#1e2024'); p.rect(5, 6, 1, 7, '#2c2c30'); p.ellipse(5, 4, 4, 3, '#33443c'); p.rect(2, 2, 4, 1, '#6c8478'); p.rect(3, 7, 5, 1, '#fff0b4'); }); }
export function fireplace(hM) { const h = M(hM); return makeSprite(14, h + 16, (p) => { p.rect(0, 0, 14, h + 4, '#f4f0e4'); p.rect(0, 0, 14, 2, '#ffffff'); p.rect(12, 0, 2, h + 4, '#c0b9a8'); p.rect(0, h + 4, 14, 12, '#e2dccd'); p.rect(0, h + 4, 14, 1, '#a8a192'); p.rect(3, h + 6, 8, 10, '#1b1b1f'); p.rect(4, h + 12, 6, 3, '#5c4436'); p.px(6, h + 12, '#d8702c'); p.ellipse(5, h / 2, 3, 8, '#8a9894'); p.ellipse(4, h / 2 - 1, 2, 6, '#c4d4d0'); p.rect(9, 5, 2, 5, '#3c8a8a'); p.rect(9, 3, 2, 2, '#f4ecd0'); p.rect(9, h - 6, 2, 5, '#3c8a8a'); p.rect(9, h - 8, 2, 2, '#f4ecd0'); }); }
export function velvetChair(c = '#225848') { return makeSprite(15, 22, (p) => { p.rect(1, 0, 13, 8, c); p.rect(1, 0, 13, 1, shade(c, 0.35)); p.rect(2, 7, 11, 1, shade(c, -0.4)); p.rect(1, 10, 13, 6, shade(c, 0.08)); p.rect(1, 10, 13, 1, shade(c, 0.4)); p.rect(1, 15, 13, 1, shade(c, -0.4)); p.rect(1, 7, 1, 14, '#1c1c20'); p.rect(13, 7, 1, 14, '#1c1c20'); p.rect(3, 16, 1, 4, '#1c1c20'); p.rect(11, 16, 1, 4, '#1c1c20'); }); }
export function chalkCabinet() { return makeSprite(13, 37, (p) => { p.rect(0, 0, 13, 20, '#8a6844'); p.rect(1, 1, 11, 18, '#26282c'); p.rect(3, 5, 6, 1, '#b8bcb8'); p.rect(4, 9, 5, 1, '#8c908c'); p.rect(3, 13, 7, 1, '#b8bcb8'); p.rect(0, 20, 13, 17, '#ece7da'); p.rect(0, 20, 13, 2, '#fffdf4'); p.rect(2, 24, 9, 10, '#cfc9ba'); p.rect(3, 25, 8, 9, '#f4f0e6'); p.rect(0, 36, 13, 1, '#a49d8c'); }); }
export function closetTops(wM, dM) { const w = M(wM), d = M(dM); return makeSprite(w, d + 10, (p) => { p.rect(0, 0, w, d + 10, '#ece7db'); p.rect(0, 0, w, 1, '#ffffff'); for (let x = 0; x < w; x += 10) p.rect(x, 0, 1, d + 10, '#c4bdad'); p.rect(0, d, w, 1, '#c4bdad'); }); }

// ---------- zolder ----------
export function stairWell(wM, hM) { const w = M(wM), h = M(hM); return makeSprite(w, h, (p) => { p.rect(0, 0, w, h, '#2b2320'); const n = 7, sw = M(0.8); for (let i = 0; i < n; i++) { const y = Math.round((i * h) / n); p.rect(w - sw - 2, y, sw, Math.ceil(h / n), shade('#efe9dc', -0.05 - i * 0.09)); p.rect(w - sw - 2, y, sw, 1, shade('#ffffff', -i * 0.08)); } p.rect(0, 0, w, 2, '#5c4234'); }, { outline: false }); }
export function railing(wM) { const w = M(wM); return makeSprite(w, 18, (p) => { for (const y of [0, 6, 12]) { p.rect(0, y, w, 3, '#f2eee2'); p.rect(0, y, w, 1, '#ffffff'); p.rect(0, y + 2, w, 1, '#bcb5a4'); } for (const x of [0, w - 3]) { p.rect(x, 0, 3, 18, '#f8f5ea'); p.rect(x + 2, 0, 1, 18, '#bcb5a4'); } }); }
export function railingSide(hM) { const h = M(hM); return makeSprite(4, h + 14, (p) => { p.rect(0, 0, 4, h, '#f6f2e6'); p.rect(0, 0, 1, h, '#ffffff'); p.rect(3, 0, 1, h, '#bcb5a4'); p.rect(0, h, 4, 14, '#dcd6c6'); p.rect(0, h, 4, 1, '#aea796'); }); }
export function snackWall() { // gele snackautomaat
  return makeSprite(13, 44, (p) => { p.rect(0, 0, 13, 44, '#1f1d1c'); p.rect(1, 1, 11, 42, '#e8b41c'); p.rect(1, 1, 11, 1, '#ffe270'); p.rect(2, 2, 9, 4, '#c42a24'); for (let x = 3; x < 10; x += 2) p.rect(x, 3, 1, 2, '#fff4d8'); for (let y = 8; y < 40; y += 6) { p.rect(2, y, 7, 5, '#c8ccca'); p.rect(3, y + 1, 5, 3, '#5a5048'); p.rect(3, y + 2, 4, 1, y % 4 ? '#d89a4c' : '#b8683c'); p.rect(3, y + 1, 2, 1, '#eef4f4'); p.rect(10, y + 1, 1, 3, '#7a5a10'); } });
}
export function podium(wM, dM) { const w = M(wM), d = M(dM); return makeSprite(w, d + 6, (p) => { wood(p, 0, 0, w, d, '#cf8c4e', { vertical: true, plank: 6 }); p.rect(0, 0, w, 1, '#f0b87c'); wood(p, 0, d, w, 6, '#9c602f', { plank: 6 }); }); }
export function lowShelf(wM) { const w = M(wM); return makeSprite(w, 21, (p) => { p.rect(0, 6, w, 15, '#f4f1e6'); p.rect(0, 6, w, 1, '#ffffff'); for (let x = 1; x < w - 4; x += 12) { p.rect(x + 1, 11, 10, 8, '#8c8478'); books(p, x + 1, 12, 10, 7, 30 + x); } p.rect(2, 0, 6, 8, '#1f2025'); p.ellipse(5, 4, 1, 1, '#5c606a'); p.rect(w - 9, 0, 6, 8, '#1f2025'); p.ellipse(w - 6, 4, 1, 1, '#5c606a'); p.rect(w / 2 - 4, 1, 8, 6, '#3c8c94'); p.rect(w / 2 - 3, 2, 4, 3, '#e8c84c'); }); }
export function rower() { return makeSprite(44, 24, (p) => { p.rect(12, 16, 31, 3, '#3a3d44'); p.rect(12, 16, 31, 1, '#7c828c'); p.ellipse(9, 13, 8, 8, '#1f2025'); p.ellipse(9, 13, 6, 6, '#3a3d44'); p.ellipse(9, 13, 2, 2, '#8c929c'); p.line(14, 8, 18, 0, '#26282d'); p.line(15, 8, 19, 0, '#26282d'); p.rect(15, 0, 8, 5, '#1f2025'); p.rect(16, 1, 6, 3, '#6c9c8c'); p.rect(29, 11, 9, 4, '#1f2025'); p.rect(29, 11, 9, 1, '#5c606a'); p.rect(38, 19, 3, 4, '#26282d'); p.rect(4, 21, 12, 2, '#26282d'); }); }
export function chairBed() { return makeSprite(24, 31, (p) => { p.rect(1, 0, 22, 14, '#eeebe2'); p.rect(1, 0, 22, 1, '#ffffff'); p.rect(21, 1, 2, 13, '#c4bfb2'); p.rect(0, 13, 24, 9, '#f8f6ee'); p.rect(0, 13, 24, 1, '#ffffff'); p.rect(0, 21, 24, 8, '#d8d3c6'); for (let x = 3; x < 24; x += 5) p.rect(x, 22, 1, 7, '#b8b2a4'); p.rect(6, 6, 12, 8, '#1f5a4c'); p.rect(6, 6, 12, 1, '#4c9480'); for (let i = 0; i < 6; i++) p.px(7 + i * 2, 8 + (i * 3) % 5, '#3c8a70'); p.rect(2, 29, 2, 2, '#5c5850'); p.rect(20, 29, 2, 2, '#5c5850'); }); }
export function cubes(kind) { return makeSprite(29, 27, (p) => { // open vakkenkast: grijs met oranje mappen, of wit met blauwe bakken
  const f = kind === 'kid' ? '#f0eee6' : '#8b8882'; p.rect(0, 4, 29, 23, f); p.rect(0, 4, 29, 2, shade(f, 0.35)); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 2 + i * 9, y = 8 + j * 9; p.rect(x, y, 7, 7, shade(f, -0.6)); if (kind === 'kid') { if (j || i === 2) { p.rect(x, y + 1, 7, 6, '#53627a'); p.rect(x + 2, y + 3, 3, 1, '#8c9cb4'); } else books(p, x, y + 1, 7, 6, 80 + i); } else if ((i + j) % 2 === 0) { p.rect(x + 1, y + 1, 5, 6, '#d08434'); p.rect(x + 3, y + 1, 1, 6, '#9a5c20'); p.rect(x + 1, y + 3, 2, 2, '#f4e8d0'); } } if (kind === 'kid') { p.ellipse(6, 3, 3, 3, '#4c9cc4'); p.rect(5, 1, 2, 2, '#7cb45c'); } else leaves(p, [[7, 3, 4, 3]], RAMP.fern, 5); }); }
export function bedstee(wM, dM) { const w = M(wM), h = M(dM) + 20; return makeSprite(w, h, (p) => { // bedstee met openslaande deurtjes
  p.rect(0, 0, w, h, '#ece7db'); for (let x = 0; x < w; x += 5) p.rect(x, 0, 1, 9, '#c0b9a8'); p.rect(0, 8, w, 1, '#c0b9a8'); p.rect(4, 10, w - 8, h - 14, '#8c8478'); p.rect(4, 10, w - 8, 7, '#5c544c');
  for (let y = 18; y < h - 10; y++) for (let x = 5; x < w - 5; x++) p.px(x, y, (x % 4 === 0 || y % 4 === 0) ? '#1f5060' : '#2f7484'); p.rect(5, 17, w - 10, 3, '#f0ece0'); p.rect(4, h - 10, w - 8, 6, '#a8a298');
  for (const x of [0, w - 4]) { p.rect(x, 9, 4, h - 10, '#faf6ea'); p.rect(x + 3, 9, 1, h - 10, '#b4ad9c'); p.rect(x + 1, 14, 2, 1, '#3a3a3a'); p.rect(x + 1, h - 14, 2, 1, '#3a3a3a'); } }); }
export function kidDesk() { return makeSprite(26, 34, (p) => { for (const x of [1, 23]) { p.rect(x, 20, 2, 14, '#c4c8c8'); } p.rect(0, 12, 26, 10, '#e2ddd2'); p.rect(0, 12, 26, 1, '#ffffff'); p.rect(0, 21, 26, 2, '#a8a296'); p.rect(3, 2, 10, 12, '#f4f0e6'); p.rect(4, 3, 8, 10, '#5cb0b0'); p.rect(6, 5, 4, 6, '#e86a7c'); p.rect(8, 4, 3, 3, '#f0c84c'); p.rect(17, 10, 7, 6, '#c8dcdc'); p.rect(18, 12, 5, 3, '#e8a04c'); p.rect(18, 13, 2, 2, '#6cb06c'); }); }
export { glass, M };
