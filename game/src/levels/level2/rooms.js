// De achterwand (noordmuur) van elke kamer staat in volle hoogte overeind,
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

// tekening een stuk naar rechts schuiven
function shift(p, dx, fn) { p.ctx.save(); p.ctx.translate(dx, 0); fn(p); p.ctx.restore(); }
function bookcase(p, x0, x1, h, seed) { // witte vakkenkast tot het plafond, met kastjes eronder
  p.rect(x0, 5, x1 - x0, h - 5, '#f4f0e6'); p.rect(x1 - 1, 5, 1, h - 5, '#c4bdac');
  const n = Math.max(1, Math.round((x1 - x0) / 14)), cw = (x1 - x0) / n;
  for (let c = 0; c < n; c++) {
    const x = Math.round(x0 + c * cw) + 2, w = Math.round(cw) - 3;
    for (let r = 0; r < 3; r++) { const y = 7 + r * 7; p.rect(x, y, w, 6, '#8a7c6c'); p.rect(x, y, w, 1, '#5c5048'); if ((c * 3 + r) % 5 !== 2) books(p, x, y + 1, w, 5, seed + c * 7 + r); else { p.rect(x + 2, y + 2, 4, 4, '#a8642c'); p.rect(x + 7, y + 3, 3, 3, '#d8c8a8'); } }
    p.rect(x, 30, w, 9, '#d6d0c2'); p.rect(x + 1, 31, w - 1, 8, '#fbf8f0'); p.px(x + w - 2, 34, '#4a4a4a');
  }
}
const painting = (p, x, y, w, h, bg, a, col) => frame(p, x, y, w, h, (X, Y, W, H) => { p.rect(X, Y, W, H, bg); p.rect(X, Y + (H >> 1), W, H - (H >> 1), a); }, col);

// ================= begane grond (breedtes horen bij de kamers in house.js) =================
export const WALLS = {
  // boekenwand; links de opening naar de gang met de mintgroene deur
  woonkamer: (w, holes) => backdrop(w, { holes }, (p, W, h) => {
    p.rect(22, 9, 6, 33, '#5e9c8c'); p.rect(22, 9, 1, 33, '#8cc8b4'); p.rect(27, 9, 1, 33, '#34665c'); p.rect(23, 15, 4, 8, '#4c8678'); p.rect(23, 27, 4, 10, '#4c8678'); p.px(25, 25, '#1c2424');
    bookcase(p, 32, W - 1, h, 11); hangingPlant(9, 17, 5)(p, W - 12, 5);
  }),
  keuken: (w) => backdrop(w, { wall: '#a8827c' }, (p, W, h) => {
    for (let y = 18; y < h; y++) for (let x = 0; x < 76; x++) p.px(x, y, (x % 4 === 3 || y % 4 === 3) ? '#cfcfca' : '#f2f1ea');
    p.rect(2, 14, 13, 2, '#fbf8f0'); ['#c89048', '#a84a3a', '#e0c878', '#7c9a4c'].forEach((c, i) => { p.rect(3 + i * 3, 10, 2, 4, c); p.rect(3 + i * 3, 9, 2, 1, '#8a6a4a'); });
    p.poly([[25, 5], [36, 5], [41, 18], [20, 18]], '#f4f1e8'); for (let x = 24; x < 40; x += 3) p.rect(x, 9, 1, 9, '#d4cfc2'); p.rect(19, 17, 24, 3, '#fdfbf4'); p.rect(19, 20, 24, 1, '#aaa292'); // schouw
    p.rect(47, 14, 29, 3, '#fbf8f0'); p.rect(47, 16, 29, 1, '#b4a89c'); ['#c89048', '#e4dcc8', '#a84a3a', '#d8b858', '#8cb0b8', '#c86a4c', '#6c9a6c'].forEach((c, i) => { const x = 49 + i * 4; p.rect(x, 8, 3, 6, '#e4eeee'); p.rect(x, 10, 3, 4, c); p.rect(x, 8, 3, 1, '#7a6048'); }); // lange plank met voorraadpotten
    painting(p, 116, 9, 14, 13, '#e0c8a0', '#7c9c84', '#6c4c34');
  }),
  bad: (w) => backdrop(w, { wall: '#dcd8d2' }, (p, W) => {
    p.rect(0, 5, 24, 36, '#83888a'); for (let i = 0; i < 40; i++) p.px((i * 7) % 24, 5 + (i * 11) % 35, '#a4a8a8'); p.rect(0, 17, 24, 1, '#686e70'); p.rect(0, 29, 24, 1, '#686e70');
    p.rect(11, 7, 1, 9, '#c4844c'); p.rect(8, 7, 7, 1, '#c4844c'); p.rect(8, 8, 7, 1, '#8c5a34'); p.rect(11, 23, 3, 3, '#c4844c');
    shift(p, 14, () => { for (const x of [19, 25]) p.rect(x, 8, 1, 21, '#26262a'); for (let y = 10; y < 28; y += 4) p.rect(19, y, 7, 1, '#26262a'); p.rect(20, 15, 5, 6, '#c8a08c'); p.rect(20, 21, 5, 4, '#7c5c5c'); });
    p.ellipse(48, 17, 6, 11, '#fffbe0'); p.ellipse(48, 17, 5, 10, '#ffffff'); p.ellipse(48, 17, 4, 9, '#b8d0d4'); p.line(46, 20, 50, 12, '#e4f2f4'); // ovale spiegel met licht erachter
    hangingPlant(9, 16, 8)(p, W - 9, 5);
  }),
  wc: (w) => backdrop(w, { wall: '#8c8c8c', lower: 'tile' }, (p) => { shift(p, 1, () => { p.rect(1, 16, 14, 2, '#c08c54'); p.rect(1, 18, 14, 1, '#7a5432'); p.rect(2, 12, 3, 4, '#efe6d0'); p.rect(12, 13, 2, 3, '#e8d8c0'); p.px(12, 12, '#5a9a44'); }); painting(p, 20, 9, 9, 9, '#d8b078', '#e8908c', '#4c3c30'); }),
  bijkeuken: (w) => backdrop(w, { wall: '#e8e6e0', lower: 'tile' }, (p) => { sashWindow(p, 24, 8, 13, 13, { blinds: false }); p.rect(2, 7, 16, 9, '#f6f4ee'); p.rect(2, 7, 16, 1, '#ffffff'); p.rect(10, 8, 1, 7, '#c4c0b4'); p.rect(2, 15, 16, 1, '#b8b4aa'); p.rect(40, 9, 1, 28, '#c04a3c'); p.rect(38, 35, 4, 5, '#d8b84c'); p.poly([[48, 7], [52, 7], [54, 14], [54, 38], [46, 38], [46, 14]], '#eef0e6'); for (let i = 0; i < 40; i++) p.px(47 + (i * 5) % 7, 10 + (i * 11) % 27, '#4c8c5c'); p.rect(49, 38, 1, 4, '#2c2c30'); p.rect(52, 38, 1, 4, '#2c2c30'); }),
  gangNoord: (w) => backdrop(w, { lower: 'wains' }, (p) => { // voordeur van binnen
    shift(p, 16, () => { p.rect(0, 5, 16, 37, '#ffffff'); p.rect(1, 6, 14, 36, '#2f6a58'); p.rect(3, 9, 10, 13, '#8fc0cc'); p.rect(3, 16, 10, 6, '#7fae6c'); p.rect(6, 9, 1, 13, '#2f6a58'); p.rect(9, 9, 1, 13, '#2f6a58'); p.rect(5, 26, 6, 2, '#d8c070'); p.rect(12, 25, 1, 3, '#e8d890'); p.rect(3, 31, 10, 8, '#245244'); p.rect(4, 32, 9, 7, '#387a66'); });
    painting(p, 3, 9, 9, 10, '#e4d4b0', '#b86850', '#26262a'); painting(p, 36, 9, 9, 10, '#a8c4c8', '#5c8468', '#26262a');
  }),
  gang: (w) => backdrop(w, { lower: 'wains' }, (p) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) p.rect(20 + i * 4, 7 + j * 4 + (i % 2), 3, 3, ['#d8a860', '#a87438', '#c08c48', '#8c5c2c'][(i * 3 + j) % 4]); }), // houten blokjes aan de muur
  hal: (w, holes) => backdrop(w, { lower: 'wains', holes }, (p) => { painting(p, 32, 8, 11, 11, '#e8d8b8', '#7c9ca8', '#26262a'); }),
  kamer: (w) => backdrop(w, { wall: '#d9d3c4' }, (p, W) => { painting(p, 30, 9, 13, 13, '#88a8a0', '#caa868', '#6c4c34'); painting(p, 47, 10, 9, 9, '#c87860', '#a85840', '#26262a'); hangingPlant(10, 18, 6)(p, W - 13, 5); }),
  werkkamer: (w) => backdrop(w, { wall: '#98a86c' }, (p) => { sashWindow(p, 8, 8, 13, 20); painting(p, 38, 9, 16, 12, '#7ca09a', '#4e7070', '#f8f4ea'); }),
  // saliegroene slaapkamer: twee ramen aan weerszijden van het bed
  slaapkamer: (w) => backdrop(w, { wall: '#879c78' }, (p, W) => { sashWindow(p, 20, 8, 13, 20); sashWindow(p, 79, 8, 13, 20); hangingPlant(8, 13, 3)(p, 3, 5); p.rect(0, 4, W, 2, '#f4f0e4'); }),
};

// ================= zolder =================
export const ATTIC = {
  slaap: (w, holes) => backdrop(w, { beams: true, holes }, (p) => shift(p, 14, () => { // boogvenster
    p.rect(15, 11, 16, 24, '#fbf8ee'); p.ellipse(23, 13, 8, 6, '#fbf8ee'); p.ellipse(23, 13, 6, 5, '#a9c8cc'); p.rect(17, 13, 13, 20, '#a9c8cc'); for (let i = 0; i < 12; i++) p.rect(17 + i, 32 - i, 2, 1, '#dcece8');
    for (const x of [21, 25]) p.rect(x, 8, 1, 25, '#fbf8ee'); for (const y of [14, 20, 26]) p.rect(17, y, 13, 1, '#fbf8ee'); p.rect(14, 34, 18, 1, '#a9a292');
  })),
  overloop: (w, holes) => backdrop(w, { beams: true, holes }, (p) => shift(p, 32, () => { p.rect(25, 13, 4, 8, '#2c2c30'); p.rect(26, 14, 2, 6, '#e8dcc0'); p.rect(26, 8, 1, 5, '#2c2c30'); })),
  sport: (w) => backdrop(w, { beams: true }, (p) => { skylight(p, 46, 8); }),
  kind: (w) => backdrop(w, { wall: '#c9beae', beams: true }, (p) => { skylight(p, 45, 7); }),
};
function skylight(p, x, y) { p.rect(x, y, 14, 18, '#c49058'); p.rect(x, y, 14, 1, '#e8bc84'); p.rect(x + 2, y + 2, 10, 14, '#a8d4ea'); p.rect(x + 2, y + 2, 10, 5, '#d4ecf6'); p.rect(x + 4, y + 9, 6, 2, '#f4fafc'); p.rect(x + 6, y + 8, 3, 1, '#f4fafc'); }
export { leaves, RAMP, wood, mix };
