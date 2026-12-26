// Alles wat in je rugzak past: oogst, eieren, peren en gerechten. Prijs = wat de verkoopkist ervoor geeft.
import { makeSprite } from './pix.js';
import { CROPS, CROP_KEYS, produceIcon } from './farm.js';

const bowl = (soup, dot) => (p) => { p.ellipse(6, 5, 5, 2, '#f4f0e4'); p.ellipse(6, 5, 4, 1, soup); p.px(4, 5, dot); p.px(7, 4, dot); p.rect(2, 7, 9, 2, '#d8d0c0'); p.rect(3, 9, 7, 2, '#b8b0a0'); p.rect(5, 1, 1, 2, '#ffffff'); p.rect(8, 0, 1, 2, '#ffffff'); };
const pie = (fruit, light) => (p) => { p.ellipse(6, 6, 5, 3, '#c88a44'); p.ellipse(6, 5, 4, 2, fruit); for (const [x, y] of [[4, 4], [7, 4], [6, 6]]) p.px(x, y, light); p.rect(2, 8, 9, 2, '#a86a30'); p.rect(3, 10, 7, 1, '#e8e4d8'); };

const other = {
  ei: { name: 'Ei', plural: 'eieren', price: 10, draw: (p) => { p.ellipse(6, 6, 3, 4, '#f8ecd8'); p.ellipse(6, 7, 4, 3, '#f8ecd8'); p.rect(4, 4, 2, 2, '#ffffff'); p.rect(4, 10, 5, 1, '#d8c0a0'); } },
  peer: { name: 'Peer', plural: 'peren', price: 8, draw: (p) => { p.ellipse(6, 8, 4, 3, '#c8c840'); p.ellipse(6, 5, 2, 3, '#c8c840'); p.rect(4, 6, 2, 3, '#f0f088'); p.rect(6, 0, 1, 2, '#6a4a2a'); p.rect(7, 1, 3, 1, '#4aa838'); } },
  vlees: { name: 'Kip', plural: 'stukken kip', price: 40, draw: (p) => { p.ellipse(5, 5, 4, 3, '#c87838'); p.rect(3, 3, 3, 1, '#e8a060'); p.line(8, 8, 10, 10, '#f4f0e4'); p.rect(10, 9, 2, 2, '#f4f0e4'); } },
};
// gerechten: need = ingrediënten, energy/happy = wat je ervan krijgt als je het opeet, level = vanaf welk niveau je het recept kent
export const RECIPES = {
  gebakkenei: { name: 'Gebakken ei', plural: 'gebakken eieren', price: 18, need: { ei: 1 }, energy: 25, happy: 3, level: 1, draw: (p) => { p.ellipse(5, 6, 5, 4, '#3a3c44'); p.ellipse(5, 6, 4, 3, '#ffffff'); p.ellipse(5, 5, 1, 1, '#f8b820'); p.rect(10, 6, 2, 1, '#8a5a30'); } },
  salade: { name: 'Salade', plural: 'salades', price: 46, need: { sla: 1, tomaat: 1 }, energy: 25, happy: 6, level: 1, draw: (p) => { p.ellipse(6, 4, 5, 3, '#6ac848'); p.px(3, 3, '#c8f890'); p.rect(5, 3, 2, 2, '#e83a2a'); p.rect(8, 4, 2, 2, '#e83a2a'); p.rect(1, 6, 11, 3, '#c89058'); p.rect(3, 9, 7, 2, '#8a5a30'); } },
  wortelsoep: { name: 'Wortelsoep', plural: 'kommen wortelsoep', price: 45, need: { wortel: 2 }, energy: 35, happy: 5, level: 1, draw: bowl('#f09030', '#6ac040') },
  tomatensoep: { name: 'Tomatensoep', plural: 'kommen tomatensoep', price: 60, need: { tomaat: 2 }, energy: 40, happy: 6, level: 2, draw: bowl('#e04028', '#f8f0d8') },
  omelet: { name: 'Omelet', plural: 'omeletten', price: 62, need: { ei: 2, tomaat: 1 }, energy: 50, happy: 6, level: 2, draw: (p) => { p.ellipse(6, 7, 5, 3, '#e8e4d8'); p.ellipse(6, 5, 4, 3, '#f8d048'); p.rect(3, 4, 2, 1, '#fff0a0'); p.rect(6, 5, 2, 1, '#e83a2a'); p.px(8, 4, '#4aa838'); } },
  perentaart: { name: 'Perentaart', plural: 'perentaarten', price: 60, need: { peer: 3, ei: 1 }, energy: 40, happy: 10, level: 3, draw: pie('#d8d058', '#fff8b0') },
  stoofpot: { name: 'Stoofpot', plural: 'stoofpotten', price: 85, need: { vlees: 1, wortel: 1 }, energy: 70, happy: 6, level: 3, draw: (p) => { p.rect(1, 4, 10, 7, '#b83828'); p.rect(1, 4, 10, 1, '#f07858'); p.ellipse(6, 3, 5, 1, '#7a4a28'); p.px(4, 3, '#f09030'); p.px(8, 3, '#f09030'); p.rect(0, 5, 1, 2, '#701c14'); p.rect(11, 5, 1, 2, '#701c14'); } },
  aardbeientaart: { name: 'Aardbeientaart', plural: 'aardbeientaarten', price: 130, need: { aardbei: 3, ei: 1 }, energy: 50, happy: 15, level: 4, draw: pie('#e8304a', '#ffd0d8') },
  pompoensoep: { name: 'Pompoensoep', plural: 'kommen pompoensoep', price: 120, need: { pompoen: 1, wortel: 1 }, energy: 80, happy: 10, level: 5, draw: bowl('#e87818', '#fff0c0') },
};
const cropPlural = { wortel: 'wortels', sla: 'kroppen sla', tomaat: 'tomaten', aardbei: 'aardbeien', pompoen: 'pompoenen' };

export const ITEMS = { ...Object.fromEntries(CROP_KEYS.map((k) => [k, { ...CROPS[k], plural: cropPlural[k], draw: null }])), ...other, ...RECIPES };
export const itemIcon = (k) => (ITEMS[k].draw ? makeSprite(12, 12, ITEMS[k].draw) : produceIcon(k));
export const amount = (n, k) => `${n} ${n === 1 ? ITEMS[k].name.toLowerCase() : ITEMS[k].plural}`;

// ---- versiering uit de schuur: plek (m) en tekening; elke versiering maakt je elke ochtend iets gelukkiger ----
export const DECOR = {
  kabouter: { name: 'Tuinkabouter', price: 40, at: [19.15, 31.2], size: [9, 16], draw: (p) => { p.poly([[4, 0], [8, 6], [0, 6]], '#d83028'); p.rect(3, 2, 1, 4, '#ff7060'); p.rect(1, 6, 7, 3, '#f4c09a'); p.px(2, 7, '#1c1626'); p.px(6, 7, '#1c1626'); p.rect(1, 8, 7, 4, '#ffffff'); p.rect(2, 12, 5, 2, '#ffffff'); p.rect(0, 10, 1, 4, '#3a68b8'); p.rect(8, 10, 1, 4, '#3a68b8'); p.rect(1, 12, 1, 3, '#3a68b8'); p.rect(7, 12, 1, 3, '#3a68b8'); p.rect(2, 14, 5, 1, '#3a68b8'); p.rect(1, 15, 3, 1, '#4a3426'); p.rect(5, 15, 3, 1, '#4a3426'); } },
  molentje: { name: 'Windmolentje', price: 35, at: [11.75, 33.7], size: [13, 24], draw: (p) => { p.rect(6, 6, 1, 18, '#b89060'); p.poly([[6, 6], [6, 0], [10, 2]], '#e84858'); p.poly([[6, 6], [12, 6], [10, 10]], '#f8c830'); p.poly([[6, 6], [6, 12], [2, 10]], '#48a8e8'); p.poly([[6, 6], [0, 6], [2, 2]], '#58c048'); p.rect(5, 5, 3, 3, '#ffffff'); } },
  bloembak: { name: 'Bloembak', price: 50, at: [18.0, 28.2], size: [22, 15], draw: (p) => { for (let i = 0; i < 7; i++) { p.ellipse(2 + i * 3, 6 - (i % 2) * 2, 2, 2, i % 2 ? '#3a9038' : '#2c7430'); p.rect(1 + i * 3, 2 + (i % 3), 2, 2, ['#f85878', '#f8d040', '#ffffff', '#b070e0'][i % 4]); } p.rect(0, 8, 22, 7, '#b0703c'); p.rect(0, 8, 22, 1, '#e0a468'); p.rect(0, 11, 22, 1, '#8a5228'); } },
  vogelbad: { name: 'Vogelbad', price: 65, at: [14.75, 34.3], size: [18, 18], draw: (p) => { p.ellipse(9, 3, 8, 3, '#c8c8c0'); p.ellipse(9, 3, 6, 2, '#58b0e0'); p.rect(6, 2, 4, 1, '#c8f0ff'); p.rect(7, 6, 4, 8, '#b0b0a8'); p.rect(7, 6, 1, 8, '#e0e0d8'); p.rect(4, 14, 10, 3, '#a0a098'); p.rect(12, 0, 3, 2, '#c85838'); p.px(15, 0, '#f0b040'); } },
  vlaggetjes: { name: 'Vlaggenlijn', price: 70, at: [15.0, 21.6], base: 23.2, size: [84, 14], draw: (p) => { const c = ['#e84858', '#f8d040', '#48a8e8', '#ffffff', '#58c048']; for (let i = 0; i < 12; i++) { const y = Math.round(Math.sin(((i + 0.5) / 12) * Math.PI) * 5); p.rect(i * 7, y, 7, 1, '#f4f0e4'); p.poly([[i * 7 + 1, y + 1], [i * 7 + 6, y + 1], [i * 7 + 3.5, y + 7]], c[i % 5]); } } },
  lampionnen: { name: 'Lampionnen', price: 90, at: [20.0, 25.6], base: 27.6, size: [44, 26], draw: (p) => { [[4, 6, '#f85868'], [18, 12, '#f8c840'], [32, 4, '#68c8f0']].forEach(([x, y, c]) => { p.rect(x + 4, 0, 1, y, '#3a2a20'); p.ellipse(x + 4, y + 5, 4, 5, c); p.rect(x + 2, y + 2, 2, 6, '#ffffff'); p.rect(x + 2, y, 5, 1, '#3a2a20'); p.rect(x + 2, y + 10, 5, 1, '#3a2a20'); }); } },
};
export const decorImg = (k) => makeSprite(...DECOR[k].size, DECOR[k].draw);

export const boardSprite = () => makeSprite(24, 30, (p) => {
  p.rect(2, 4, 3, 26, '#8a5a30'); p.rect(19, 4, 3, 26, '#8a5a30'); p.rect(2, 4, 1, 26, '#b88050');
  p.poly([[-1, 5], [12, -1], [25, 5]], '#b8402c'); p.rect(0, 5, 24, 1, '#7a2418');
  p.rect(1, 6, 22, 15, '#a8743e'); p.rect(2, 7, 20, 13, '#d8a868');
  p.rect(4, 8, 6, 7, '#fff8e0'); p.rect(5, 10, 4, 1, '#a0a0b0'); p.rect(5, 12, 3, 1, '#a0a0b0'); p.px(6, 8, '#e83848');
  p.rect(12, 9, 7, 5, '#fff080'); p.rect(13, 11, 5, 1, '#b09840'); p.px(15, 9, '#3a68d8'); p.rect(11, 15, 6, 4, '#c0e8ff'); p.rect(12, 17, 4, 1, '#7098b0'); p.px(13, 15, '#e83848');
});
export const weedSprite = () => makeSprite(11, 10, (p) => { for (const [x, y, c] of [[1, 3, '#7a9a28'], [9, 2, '#8cb030'], [4, 0, '#a8c840'], [6, 4, '#6a8a20']]) p.line(5, 9, x, y, c); p.rect(3, 0, 3, 2, '#f8d830'); p.px(4, 0, '#fff8a0'); p.rect(8, 2, 2, 2, '#f8d830'); });
