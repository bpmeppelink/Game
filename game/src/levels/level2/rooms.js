// Hoge achterwanden per kamer. Ben je in een kamer, dan staat de noordmuur in volle hoogte overeind
// met alles wat er op de foto's aan of tegen die muur zit.
import { PPM, hash, hex, makeSprite, mix, rng, shade } from './pix.js';
import { RAMP, brickAt, PAL, glass, leaves, wood } from './art.js';
import { hangingPlant } from './flora.js';

export const TALL = 38;
const M = (m) => Math.round(m * PPM);
const WHITE = '#ece8de';

// wM breedte; wall = kleur; holes = deuropeningen [x0,x1] in meters vanaf links (doorzichtig)
export function backdrop(wM, { wall = WHITE, lower = null, holes = [], beams = false }, draw) {
  const w = M(wM), h = TALL + 4;
  return makeSprite(w, h, (p, W, H, ctx) => {
    const base = hex(wall);
    for (let y = 4; y < h; y++) for (let x = 0; x < w; x++) {
      let k = 0.05 - 0.13 * ((y - 4) / TALL); if (y < 8) k -= 0.12 * (8 - y) / 4; if (x < 2 || x > w - 3) k -= 0.1;
      if (hash(x >> 1, y >> 1, 12) < 0.04) k -= 0.03;
      p.px(x, y, shade(base, k));
    }
    if (lower === 'wains') { p.rect(0, 23, w, h - 23, '#e4dfd2'); for (let x = 0; x < w; x += 4) p.rect(x, 25, 1, h - 28, '#bfb9aa'); p.rect(0, 22, w, 2, '#f8f5ec'); p.rect(0, 24, w, 1, '#aca696'); }
    if (lower === 'tile') { for (let y = 20; y < h; y++) for (let x = 0; x < w; x++) p.px(x, y, (x % 5 === 4 || (y - 20) % 5 === 4) ? '#c2c6c4' : (y - 20) % 5 === 0 ? '#ffffff' : '#ebecea'); }
    if (lower !== 'tile') { p.rect(0, h - 4, w, 3, '#f3efe4'); p.rect(0, h - 4, w, 1, '#ffffff'); } p.rect(0, h - 1, w, 1, '#a59c8c');
    if (beams) atticBeams(p, w, h);
    draw && draw(p, w, h);
    p.rect(0, 0, w, 4, '#46342f'); p.rect(0, 0, w, 1, '#7a6054'); p.rect(0, 3, w, 1, '#2c1f1e');
    for (const [a, b] of holes) { const x0 = M(a), x1 = M(b); ctx.clearRect(x0, 9, x1 - x0, h - 8); p.rect(x0 - 2, 7, x1 - x0 + 4, 2, '#f6f2e8'); p.rect(x0 - 2, 7, 2, h - 7, '#f6f2e8'); p.rect(x1, 7, 2, h - 7, '#d0c9ba'); }
  }, { outline: false });
}
function atticBeams(p, w, h) { // donkere kromme spanten tegen de witte schuinte
  const dk = (x, y, len) => { for (let i = 0; i < len; i++) { p.px(x + i, y, '#8a5f42'); p.px(x + i, y + 1, i % 7 < 2 ? '#4a2f24' : '#64432f'); p.px(x + i, y + 2, '#3a251e'); } };
  for (let x = 7; x < w; x += 19) for (let y = 4; y < 27; y++) { const o = Math.round((y - 4) * 0.32 * (x < w / 2 ? -1 : 1) + Math.sin(y * 0.4 + x) * 0.6); p.px(x + o, y, '#8f6547'); p.px(x + o + 1, y, '#6a4732'); p.px(x + o + 2, y, y % 6 < 2 ? '#3a251e' : '#4e3427'); }
  dk(0, 16, w); p.rect(0, 27, w, 1, '#cfc8b8');
}
export function sashWindow(p, x, y, w, h, { blinds = true } = {}) {
  p.rect(x - 2, y - 2, w + 4, h + 4, '#faf7ee'); p.rect(x + w + 1, y - 1, 1, h + 3, '#c4bdac');
  glass(p, x, y, w, h);
  p.rect(x, y + h * 0.55, w, h * 0.45, '#6fa45a'); p.rect(x, y + h * 0.55, w, 1, '#a4cc78'); // groen van buiten
  p.rect(x + (w >> 1), y, 1, h, '#faf7ee'); p.rect(x, y + (h >> 1), w, 1, '#faf7ee');
  if (blinds) for (let j = 0; j < h * 0.62; j += 2) p.rect(x, y + j, w, 1, 'rgba(250,250,244,0.85)');
  p.rect(x - 3, y + h + 1, w + 6, 2, '#ffffff'); p.rect(x - 3, y + h + 3, w + 6, 1, '#a9a292');
}
function frame(p, x, y, w, h, inner, col = '#26262a') { p.rect(x, y, w, h, col); p.rect(x + 1, y + 1, w - 2, h - 2, '#f4f0e6'); inner && inner(x + 2, y + 2, w - 4, h - 4); p.rect(x, y + h, w, 1, 'rgba(60,50,50,0.35)'); }
const BOOKS = ['#a83a3a', '#34588c', '#d8b04a', '#3a7a5a', '#6a4678', '#c8743a', '#2c2c34', '#e6dcc4', '#78a0b4', '#8c4a34', '#c8c4bc'];
export function books(p, x, y, w, h, seed) {
  const r = rng(seed); let i = 0;
  while (i < w) { const t = r() < 0.75 ? 1 : 2, c = BOOKS[Math.floor(r() * BOOKS.length)], hh = h - Math.floor(r() * 3); if (r() < 0.06) { i += 2; continue; } p.rect(x + i, y + h - hh, Math.min(t, w - i), hh, c); if (r() < 0.4) p.px(x + i, y + h - hh + 1, shade(c, 0.45)); i += t; }
}
function door(p, x, w, col, kind = 'panel') { // dichte/half open deur tegen de wand
  p.rect(x - 2, 7, w + 4, 35, '#f6f2e8'); p.rect(x, 9, w, 33, col); p.rect(x, 9, w, 1, shade(col, 0.35)); p.rect(x + w - 1, 9, 1, 33, shade(col, -0.3));
  if (kind === 'plank') for (let i = 4; i < w; i += 4) p.rect(x + i, 10, 1, 32, shade(col, -0.22));
  else { p.rect(x + 2, 12, w - 4, 11, shade(col, -0.12)); p.rect(x + 3, 13, w - 5, 10, shade(col, 0.1)); p.rect(x + 2, 27, w - 4, 11, shade(col, -0.12)); p.rect(x + 3, 28, w - 5, 10, shade(col, 0.1)); }
  p.rect(x + w - 3, 25, 1, 3, '#3a3a3a');
}

// ================= begane grond =================
export const WALLS = {
  // boekenwand met balk en mintgroene deur (deur zit in de opening links)
  woonkamer: () => backdrop(3.97, { holes: [[0.19, 1.03]] }, (p, w, h) => {
    // mintgroene deur, open tegen de muur
    p.rect(17, 9, 5, 33, '#5e9c8c'); p.rect(17, 9, 1, 33, '#8cc8b4'); p.rect(21, 9, 1, 33, '#34665c'); p.rect(18, 14, 4, 1, '#2c3a3a'); p.rect(18, 34, 4, 1, '#2c3a3a'); p.px(20, 26, '#1c2424');
    const x0 = 23;
    p.rect(x0, 5, w - x0, h - 5, '#f4f0e6'); p.rect(w - 1, 5, 1, h - 5, '#c4bdac');
    const cols = [[x0 + 1, 7], [x0 + 13, 8], [x0 + 22, 8], [x0 + 31, 8]];
    cols.forEach(([x, cw], c) => { for (let r = 0; r < 4; r++) { const y = 6 + r * 6; p.rect(x, y, cw, 5, '#8a7c6c'); p.rect(x, y, cw, 1, '#5c5048'); if ((c === 1 && r === 0) || (c === 3 && r === 2)) continue; books(p, x, y + 1, cw, 4, 11 + c * 7 + r); } });
    p.rect(x0 + 15, 7, 4, 4, '#a8642c'); p.rect(x0 + 16, 6, 2, 2, '#e8b878'); // beeldje
    p.rect(x0 + 34, 18, 3, 5, '#c06a3c'); p.rect(x0 + 34, 18, 3, 2, '#ecc090'); p.px(x0 + 35, 18, '#7a4a2c');
    p.rect(x0 + 9, 4, 4, h - 4, '#5c3c2c'); p.rect(x0 + 9, 4, 1, h - 4, '#8c6448'); for (let y = 6; y < h; y += 5) p.px(x0 + 11, y, '#3a241c');
    // witte kastjes eronder
    p.rect(x0, 30, 9, 11, '#fbf8f0'); p.rect(x0 + 13, 30, w - x0 - 13, 11, '#fbf8f0'); p.rect(x0, 30, w - x0, 1, '#ffffff'); p.rect(x0, 40, w - x0, 1, '#b4ad9e');
    for (const x of [x0 + 1, x0 + 14, x0 + 23, x0 + 32]) { p.rect(x, 32, 7, 7, '#d6d0c2'); p.rect(x + 1, 33, 6, 6, '#fbf8f0'); p.px(x + 5, 35, '#4a4a4a'); }
    p.rect(x0 + 9, 30, 4, 12, '#5c3c2c'); p.rect(x0 + 9, 30, 1, 12, '#8c6448');
    hangingPlant(9, 17, 5)(p, w - 10, 5);
  }),
  keuken: () => backdrop(3.83, { wall: '#93706c' }, (p, w, h) => {
    for (let y = 16; y < h; y++) for (let x = 0; x < 42; x++) p.px(x, y, (x % 4 === 3 || y % 4 === 3) ? '#cfcfca' : '#f2f1ea');
    // plank met potjes
    p.rect(1, 15, 13, 2, '#fbf8f0'); p.rect(1, 17, 13, 1, '#b4a89c');
    ['#c89048', '#a84a3a', '#e0c878', '#7c9a4c', '#d8d4c8'].forEach((c, i) => { p.rect(2 + i * 2.4, 11, 2, 4, '#dfe6e4'); p.rect(2 + i * 2.4, 12, 2, 3, c); p.rect(2 + i * 2.4, 10, 2, 1, '#8a6a4a'); });
    for (let i = 0; i < 5; i++) p.rect(2 + i * 2, 20, 1, 4, i % 2 ? '#8a9298' : '#3a3c40'); p.rect(1, 19, 11, 1, '#34363a');
    // witte schouw boven het fornuis
    p.poly([[17, 6], [31, 6], [35, 19], [13, 19]], '#f4f1e8'); for (let x = 16; x < 34; x += 3) p.rect(x, 9, 1, 10, '#d4cfc2'); p.rect(12, 18, 25, 4, '#fdfbf4'); p.rect(12, 21, 25, 1, '#aaa292');
    // balk + baksteen
    for (let y = 4; y < h; y++) for (let x = 36; x < 40; x++) p.px(x, y, x < 38 ? brickAt(x, y, PAL.redBrick, '#c89c88') : hex(x === 38 ? '#7a5034' : '#553522'));
  }),
  bad: () => backdrop(2.27, { wall: '#dcd8d2' }, (p, w) => {
    p.rect(0, 5, 15, 36, '#83888a'); for (let i = 0; i < 26; i++) p.px((i * 7) % 15, 5 + (i * 11) % 35, '#a4a8a8'); p.rect(0, 18, 15, 1, '#686e70'); p.rect(0, 31, 15, 1, '#686e70');
    p.rect(6, 7, 1, 8, '#c4844c'); p.rect(4, 7, 6, 1, '#c4844c'); p.rect(4, 8, 6, 1, '#8c5a34'); p.rect(6, 24, 3, 3, '#c4844c');
    for (const x of [19, 25]) p.rect(x, 8, 1, 21, '#26262a'); for (let y = 10; y < 28; y += 4) p.rect(19, y, 7, 1, '#26262a'); p.rect(20, 15, 5, 6, '#c8a08c'); p.rect(20, 21, 5, 4, '#7c5c5c'); p.rect(20, 17, 5, 1, '#e4c4b0');
    hangingPlant(9, 16, 8)(p, w - 10, 5);
  }),
  wc: () => backdrop(1.01, { wall: '#858585', lower: 'tile' }, (p) => { p.rect(1, 16, 14, 2, '#c08c54'); p.rect(1, 18, 14, 1, '#7a5432'); p.rect(2, 12, 3, 4, '#efe6d0'); p.rect(6, 9, 5, 7, '#d8b078'); p.rect(7, 10, 3, 5, '#e8908c'); p.px(8, 11, '#6ca04c'); p.rect(12, 13, 2, 3, '#e8d8c0'); p.px(12, 12, '#5a9a44'); p.px(13, 12, '#e8a03c'); p.rect(2, 26, 3, 4, '#c89868'); p.rect(1, 25, 4, 1, '#222'); }),
  bijkeuken: () => backdrop(1.68, { wall: '#e8e6e0', lower: 'tile' }, (p) => { sashWindow(p, 9, 9, 10, 12, { blinds: false }); p.rect(1, 6, 6, 9, '#f6f4ee'); p.rect(1, 6, 6, 1, '#ffffff'); p.rect(1, 14, 6, 1, '#b8b4aa'); p.rect(22, 10, 1, 28, '#c04a3c'); p.rect(24, 9, 1, 29, '#3c7aa8'); p.rect(21, 36, 3, 4, '#d8b84c'); }),
  gangNoord: () => backdrop(0.99, { lower: 'wains' }, (p) => { // voordeur van binnen
    p.rect(1, 6, 14, 36, '#f6f2e8'); p.rect(2, 8, 12, 33, '#e9e5da'); p.rect(3, 10, 10, 13, '#8fc0cc'); p.rect(3, 17, 10, 6, '#7fae6c'); p.rect(6, 10, 1, 13, '#f6f2e8'); p.rect(9, 10, 1, 13, '#f6f2e8'); p.rect(3, 16, 10, 1, '#f6f2e8'); p.rect(5, 27, 6, 2, '#4a4e52'); p.rect(12, 26, 1, 3, '#b8b8b0'); p.rect(3, 31, 10, 8, '#d4cfc2'); p.rect(4, 32, 9, 7, '#f0ece2');
  }),
  gang: () => backdrop(2.41, { lower: 'wains' }, (p) => { frame(p, 8, 9, 11, 10, (x, y, w, h) => { for (let i = 0; i < w; i += 2) for (let j = 0; j < h; j += 2) p.rect(x + i, y + j, 1 + (i % 3 ? 1 : 0), 1, (i + j) % 4 ? '#c89a58' : '#8c6234'); }, '#b48a50'); p.rect(26, 10, 1, 8, '#2c2c30'); p.rect(25, 17, 3, 1, '#2c2c30'); }),
  kamer: () => backdrop(2.75, { wall: '#d9d3c4' }, (p) => { frame(p, 6, 9, 12, 14, (x, y, w, h) => { p.rect(x, y, w, h, '#88a8a0'); p.rect(x, y + 6, w, h - 6, '#caa868'); }, '#6c4c34'); frame(p, 22, 10, 9, 9, (x, y, w, h) => p.rect(x, y, w, h, '#b86850')); hangingPlant(10, 18, 6)(p, 33, 5); }),
  // groene wand uit de werkkamer
  werkkamer: () => backdrop(2.75, { wall: '#98a86c' }, (p) => { sashWindow(p, 5, 9, 12, 20); frame(p, 23, 10, 13, 12, (x, y, w, h) => { p.rect(x, y, w, h, '#4e7070'); p.rect(x + 2, y + 2, w - 4, h - 4, '#7ca09a'); }, '#f8f4ea'); }),
  // saliegroene slaapkamer: twee ramen aan weerszijden van het bed
  slaapkamer: () => backdrop(4.4, { wall: '#879c78' }, (p, w) => {
    sashWindow(p, 14, 8, 11, 21); sashWindow(p, 44, 8, 11, 21); hangingPlant(8, 13, 3)(p, 3, 5);
    p.rect(58, 33, 12, 7, '#f2eee2'); for (let x = 59; x < 70; x += 2) p.rect(x, 34, 1, 5, '#c8c2b2');
    p.rect(0, 4, w, 2, '#f4f0e4');
  }),
};

// ================= zolder =================
export const ATTIC = {
  slaap: () => backdrop(4.14, { beams: true, holes: [[2.42, 3.28]] }, (p) => { // boogvenster + deur
    p.rect(15, 11, 16, 24, '#fbf8ee'); p.ellipse(23, 13, 8, 6, '#fbf8ee'); p.ellipse(23, 13, 6, 5, '#a9c8cc'); p.rect(17, 13, 13, 20, '#a9c8cc'); for (let i = 0; i < 12; i++) p.rect(17 + i, 32 - i, 2, 1, '#dcece8');
    for (const x of [21, 25]) p.rect(x, 8, 1, 25, '#fbf8ee'); for (const y of [14, 20, 26]) p.rect(17, y, 13, 1, '#fbf8ee'); p.rect(14, 34, 18, 1, '#a9a292');
  }),
  overloop: () => backdrop(2.82, { beams: true, holes: [[0.55, 1.41], [1.9, 2.76]] }, (p) => { p.rect(25, 13, 4, 8, '#2c2c30'); p.rect(26, 14, 2, 6, '#e8dcc0'); p.rect(26, 8, 1, 5, '#2c2c30'); }),
  sport: () => backdrop(2.9, { beams: true }, (p) => { skylight(p, 14, 8); p.rect(34, 28, 6, 7, '#d8d2c4'); p.rect(35, 29, 5, 6, '#a49c8c'); p.rect(36, 32, 2, 3, '#c89a68'); }),
  kind: () => backdrop(4.43, { wall: '#c9beae', beams: true }, (p) => { skylight(p, 27, 7); p.rect(6, 29, 17, 9, '#f2efe6'); for (let x = 7; x < 23; x += 2) p.rect(x, 30, 1, 7, '#c4beb0'); }),
};
function skylight(p, x, y) { p.rect(x, y, 14, 18, '#c49058'); p.rect(x, y, 14, 1, '#e8bc84'); p.rect(x + 2, y + 2, 10, 14, '#a8d4ea'); p.rect(x + 2, y + 2, 10, 5, '#d4ecf6'); p.rect(x + 4, y + 9, 6, 2, '#f4fafc'); p.rect(x + 6, y + 8, 3, 1, '#f4fafc'); }
export { leaves, RAMP, wood, mix };
