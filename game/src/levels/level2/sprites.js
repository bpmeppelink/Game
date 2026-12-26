// Alle objecten en het poppetje als 16-bit pixel-art, in code getekend (eigen ontwerp, 16 px = 1 m).
// makeSprite zet er automatisch een donkere contour omheen.
import { makeSprite, shade, canvas } from './pix.js';

export function crate(open = false) {
  return makeSprite(18, 14, (p) => {
    p.rect(0, 5, 18, 9, '#a8743e'); for (let y = 7; y < 14; y += 3) p.rect(0, y, 18, 1, '#865a2e');
    p.rect(0, 5, 2, 9, '#c89058'); p.rect(16, 5, 2, 9, '#7a5028');
    if (open) { p.rect(0, 0, 18, 3, '#7a5028'); p.rect(1, 3, 16, 2, '#2a1a10'); }
    else { p.rect(0, 2, 18, 4, '#c08850'); p.rect(0, 2, 18, 1, '#e0aa70'); p.rect(8, 4, 2, 3, '#e8d070'); }
  });
}
export function dryingRack(full = false) {
  return makeSprite(26, 18, (p) => {
    p.rect(1, 6, 1, 12, '#c8c8c4'); p.rect(24, 6, 1, 12, '#c8c8c4');
    for (let y = 5; y <= 9; y += 2) p.rect(1, y, 24, 1, '#e8e8e4');
    if (full) { const cols = ['#e86a6a', '#6a9ae8', '#f4f4ee', '#e8c84a', '#7ac07a', '#c88ad8']; for (let i = 0; i < 6; i++) p.rect(2 + i * 4, 6 + (i % 2) * 2, 3, 6, cols[i]); }
  });
}
export function butterflyFrames(c1 = '#f8f4e8', c2 = '#f0a040') {
  return [0, 1].map((f) => makeSprite(5, 4, (p) => {
    if (f === 0) { p.rect(0, 0, 2, 2, c1); p.rect(3, 0, 2, 2, c1); p.px(0, 0, c2); p.px(4, 0, c2); } else { p.rect(1, 0, 1, 2, c1); p.rect(3, 0, 1, 2, c1); }
    p.rect(2, 0, 1, 3, '#3a3a3a');
  }, { outline: false }));
}
export function birdFrames() {
  return [0, 1, 2].map((f) => makeSprite(6, 5, (p) => {
    const b = '#8a6040';
    p.rect(1, 2, 4, 2, b); p.rect(3, 1, 2, 2, b); p.px(5, 2, '#f0b040'); p.px(4, 1, '#111');
    p.rect(1, 3, 3, 1, '#e8d4b0');
    if (f === 1) p.rect(0, 1, 3, 1, shade(b, -0.2));
    if (f === 2) { p.rect(0, 0, 2, 1, shade(b, -0.2)); p.rect(3, 0, 2, 1, shade(b, -0.2)); }
    if (f === 0) { p.px(2, 4, '#3a3a3a'); p.px(3, 4, '#3a3a3a'); }
  }, { outline: false }));
}

// ---------- personage (16x30, eigen ontwerp) ----------
const SK = '#f4c09a', SKD = '#d4906e', HAIR = '#584438', HAIRL = '#86705e', GREY = '#9a948c', GREYD = '#746c66', BEARD = '#7c5440', BEARDD = '#5e3e30', BROW = '#4a3428',
  RED = '#d23c34', REDM = '#8c2228', REDD = '#3a1420', TEE = '#24222c', BELT = '#4a3020', JEANS = '#4a74b8', JEANSD = '#30508c', SHOE = '#4a3426', SHOEL = '#6a4a36', OUT = '#1c1626';

// Geruite houthakkersblouse: blokjes van 2 px, waar twee donkere banen kruisen wordt het bijna zwart.
// rect tekent (eventueel gespiegeld); oy laat de ruit meebewegen met het lijf, dark is de schaduwkant.
function plaid(rect, x, y, w, h, oy, dark = false) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const n = ((i >> 1) & 1) + (((j - oy) >> 1) & 1), c = [RED, REDM, REDD][n];
    rect(i, j, 1, 1, dark ? shade(c, -0.22) : c);
  }
}

// Staand poppetje. Met walk = { swing, bob } krijg je alleen het bovenlijf (armzwaai -3..3, lijf 0 of 1 px omlaag);
// de lopende benen komen uit walkLegs.
export function drawChar(p, dir, walk = null, { eyesClosed = false, armUp = 0 } = {}) {
  const idle = !walk, o = walk ? walk.dip : 0, sw = walk ? walk.swing : 0;
  if (dir === 'down' || dir === 'up') {
    const P = (x, y, w, h, c) => p.rect(x, y, w, h, c);
    if (idle) for (const [x, c] of dir === 'down' ? [[4, JEANS], [8, JEANSD]] : [[4, JEANSD], [8, JEANS]]) { P(x, 22, 4, 6, c); P(x, 28, 4, 2, SHOE); P(x, 28, 4, 1, SHOEL); }
    const aL = Math.trunc(sw * 0.67), aR = -aL;
    plaid(P, 2, 13 + o, 2, 7 + aL - armUp, o); P(2, 20 + o + aL - armUp, 2, 2, SK);
    plaid(P, 12, 13 + o, 2, 7 + aR - armUp, o, true); P(12, 20 + o + aR - armUp, 2, 2, SKD);
    plaid(P, 4, 12 + o, 8, 10, o); plaid(P, 10, 13 + o, 2, 9, o, true);
    P(4, 22 + o, 8, 1, BELT);
    if (dir === 'down') { P(6, 12 + o, 4, 1, SKD); P(7, 13 + o, 2, 1, TEE); P(5, 12 + o, 1, 2, RED); P(10, 12 + o, 1, 2, RED); P(7, 22 + o, 2, 1, '#d8b860'); }
    P(3, 2 + o, 10, 10, SK); P(11, 3 + o, 2, 9, SKD);
    if (dir === 'down') {
      // kort haar: donker bovenop, grijs aan de slapen
      P(3, 0 + o, 10, 3, HAIR); P(5, 0 + o, 5, 1, HAIRL); P(4, 1 + o, 2, 1, HAIRL); P(8, 1 + o, 2, 1, HAIRL); P(4, 3 + o, 2, 1, HAIR); P(10, 3 + o, 2, 1, HAIR);
      P(2, 2 + o, 1, 5, GREY); P(3, 3 + o, 1, 3, GREY); P(13, 2 + o, 1, 5, GREYD); P(12, 3 + o, 1, 3, GREYD);
      if (!eyesClosed) { P(5, 5 + o, 2, 1, BROW); P(9, 5 + o, 2, 1, BROW); }
      if (eyesClosed) { P(5, 7 + o, 2, 1, BROW); P(9, 7 + o, 2, 1, BROW); }
      else { P(5, 6 + o, 2, 2, '#2a2030'); P(9, 6 + o, 2, 2, '#2a2030'); P(5, 6 + o, 1, 1, '#ffffff'); P(9, 6 + o, 1, 1, '#ffffff'); }
      P(7, 8 + o, 2, 1, SKD);
      // korte baard met snor
      P(3, 8 + o, 1, 4, BEARD); P(12, 8 + o, 1, 4, BEARDD); P(4, 10 + o, 8, 2, BEARD); P(6, 9 + o, 4, 1, BEARD); P(10, 10 + o, 2, 2, BEARDD); P(4, 11 + o, 8, 1, BEARDD);
      P(7, 10 + o, 2, 1, '#d08470');
      P(2, 7 + o, 1, 2, SK); P(13, 7 + o, 1, 2, SKD);
    } else {
      P(2, 1 + o, 12, 8, HAIR); P(3, 0 + o, 10, 1, HAIR); P(5, 0 + o, 5, 1, HAIRL); P(4, 2 + o, 3, 1, HAIRL); P(8, 3 + o, 3, 1, HAIRL);
      P(2, 3 + o, 1, 4, GREY); P(13, 3 + o, 1, 4, GREYD); P(3, 7 + o, 10, 2, GREYD); P(3, 6 + o, 1, 1, GREYD); P(12, 6 + o, 1, 1, GREYD); P(5, 7 + o, 2, 1, HAIR); P(9, 7 + o, 1, 1, HAIR); P(4, 9 + o, 8, 1, GREYD);
      P(2, 7 + o, 1, 2, SK); P(13, 7 + o, 1, 2, SKD); P(3, 9 + o, 1, 2, SK); P(5, 11 + o, 6, 1, SKD);
      P(4, 12 + o, 8, 1, REDM);
    }
  } else {
    const flip = dir === 'right';
    const R = (x, y, w, h, c) => p.rect(flip ? 16 - x - w : x, y, w, h, c);
    if (idle) { R(6, 22, 4, 6, JEANS); R(5, 28, 5, 2, SHOE); R(5, 28, 5, 1, SHOEL); }
    else for (let y = 0; y < 8; y++) { const x = 7 + Math.round((sw * 1.3 * y) / 7); if (y > 5) R(x, 13 + o + y, 2, 1, SKD); else plaid(R, x, 13 + o + y, 2, 1, o, true); } // verste arm zwaait tegengesteld
    plaid(R, 5, 12 + o, 7, 10, o); plaid(R, 10, 13 + o, 2, 9, o, true); R(5, 22 + o, 7, 1, BELT);
    if (armUp) { R(4, 13, 3, 7 - armUp, RED); for (let y = 14; y < 20 - armUp; y += 2) R(4, y, 3, 1, REDM); R(4, 20 - armUp, 3, 2, SK); }
    // de mouw is wat lichter met dwarsbanen, zodat de arm loskomt van de ruit op het lijf
    else for (let y = 0; y < 9; y++) { // elleboog: de onderarm buigt iets extra naar voren
      const x = 7 - Math.round((sw * 1.25 * y) / 8 + (walk && y > 4 ? 0.6 : 0)), hand = y > 6;
      R(x - 1, 13 + o + y, 1, 1, hand ? OUT : REDD); R(x, 13 + o + y, 3, 1, hand ? SK : y === 6 ? REDM : RED); if (!hand) R(x + 2, 13 + o + y, 1, 1, REDM); R(x + 3, 13 + o + y, 1, 1, hand ? OUT : REDD);
    }
    R(3, 2 + o, 10, 10, SK); R(2, 7 + o, 1, 2, SK);
    R(3, 0 + o, 10, 3, HAIR); R(4, 0 + o, 5, 1, HAIRL); R(5, 1 + o, 2, 1, HAIRL); R(9, 1 + o, 2, 1, HAIRL); R(12, 1 + o, 2, 7, HAIR);
    R(8, 3 + o, 5, 1, HAIR); R(8, 4 + o, 5, 2, GREY); R(9, 3 + o, 2, 1, GREY); R(12, 4 + o, 1, 1, HAIR); R(10, 5 + o, 4, 4, GREYD); R(8, 5 + o, 1, 3, GREY); R(11, 9 + o, 2, 1, GREYD);
    R(9, 6 + o, 2, 2, SK); R(10, 7 + o, 1, 1, SKD); R(10, 10 + o, 3, 2, SKD);
    if (!eyesClosed) R(4, 5 + o, 2, 1, BROW);
    if (eyesClosed) R(4, 7 + o, 2, 1, BROW); else { R(4, 6 + o, 2, 2, '#2a2030'); R(4, 6 + o, 1, 1, '#ffffff'); }
    R(8, 8 + o, 2, 2, BEARD); R(3, 9 + o, 3, 1, BEARD); R(3, 10 + o, 7, 2, BEARD); R(4, 11 + o, 6, 1, BEARDD); R(3, 10 + o, 1, 1, '#d08470');
  }
}

// ---------- lopen ----------
// Acht vaste poses per cyclus (twee stappen), gekoppeld aan de afgelegde afstand. Per pose schuift een neergezette
// voet net zo ver naar achteren als het lijf vooruit gaat. Alles op hetzelfde pixelraster als de rest van het poppetje.
export const WALK_FRAMES = 8;
export const walkCycle = (dx) => (Math.abs(dx) > 0.5 ? 16 : 14); // px per cyclus: opzij, recht omhoog/omlaag
// het lijf zakt een pixel als de voeten uit elkaar staan en komt omhoog als de benen elkaar passeren
const walkDip = (f) => (f % 4 < 2 ? 1 : 0);
// zijaanzicht, per rij van heup naar enkel de plek van het been (vooruit = +); shoe = [x, y, breedte]
const SIDE_LEG = [
  { rows: [0, 1, 1, 2, 3, 3], shoe: [3, 28, 5] },     // hiel raakt de grond
  { rows: [0, 0, 1, 1, 2, 2], shoe: [2, 28, 5] },
  { rows: [0, 0, 0, 0, 0, 0], shoe: [0, 28, 5] },     // recht onder het lijf
  { rows: [0, 0, 0, -1, -1, -2], shoe: [-2, 28, 5] },
  { rows: [0, 0, -1, -2, -3], shoe: [-4, 27, 4], toe: [-2, 29, 2] }, // afzetten op de tenen
  { rows: [0, 1, 1, 0, -2], shoe: [-4, 26, 4] },      // onderbeen zwaait naar achteren
  { rows: [0, 1, 2, 2, 1], shoe: [1, 27, 4] },        // knie naar voren
  { rows: [0, 1, 2, 3, 3], shoe: [3, 27, 5] },
];
// voor- en achteraanzicht: hoe ver de voet in de looprichting staat en hoe hoog hij is opgetild
const VERT_LEG = [[2, 0], [1, 0], [-1, 0], [-2, 0], [-2, 1], [-1, 2], [0, 2], [1, 1]];

function walkLegs(p, dir, f) {
  if (dir === 'left' || dir === 'right') {
    const R = (x, y, w, h, c) => p.rect(dir === 'right' ? x : 16 - x - w, y, w, h, c);
    for (const near of [false, true]) {
      const q = SIDE_LEG[(f + (near ? 0 : 4)) % 8], c = near ? JEANS : JEANSD, x0 = near ? 6 : 7;
      const n = q.shoe[1] - 22; // aantal rijen tot de schoen
      for (let j = 0; j < n; j++) R(x0 + q.rows[Math.min(q.rows.length - 1, j)], 22 + j, j < 2 ? 4 : 3, 1, c);
      if (near) for (let j = 1; j < n; j++) R(x0 + q.rows[Math.min(q.rows.length - 1, j)], 22 + j, 1, 1, JEANSD);
      R(x0 + q.shoe[0], q.shoe[1], q.shoe[2], 2, near ? SHOE : '#38261c'); if (near) R(x0 + q.shoe[0], q.shoe[1], q.shoe[2], 1, SHOEL);
      if (q.toe) R(x0 + q.toe[0], q.toe[1], q.toe[2], 1, near ? SHOE : '#38261c');
    }
    return;
  }
  const down = dir === 'down', legs = [0, 1].map((i) => { const [k, lift] = VERT_LEG[(f + i * 4) % 8]; return { x: i ? 8 : 4, y: 28 + (down ? k : -k) - lift, lift, back: k < 0 }; });
  legs.sort((a, b) => a.y - b.y);
  legs.forEach((l, i) => { // het been dat het dichtst bij de camera is, is lichter
    p.rect(l.x, 22, 4, l.y - 22, i ? JEANS : JEANSD); p.rect(l.x === 4 ? 7 : 8, 22, 1, l.y - 22, JEANSD);
    if (!down && l.back && l.lift) { p.rect(l.x, l.y, 4, 2, '#2c1e18'); p.rect(l.x + 1, l.y, 2, 1, '#54402f'); } // je ziet de zool
    else { p.rect(l.x, l.y, 4, 2, SHOE); p.rect(l.x, l.y, 4, 1, SHOEL); }
  });
}

// armen zwaaien tegen de benen in
const ARM_SWING = [-3, -2, 0, 2, 3, 2, 0, -2];
export function charSheet() {
  const sheet = {};
  for (const d of ['down', 'up', 'left', 'right']) {
    sheet[d] = Array.from({ length: WALK_FRAMES }, (_, f) => makeSprite(16, 32, (p) => { walkLegs(p, d, f); drawChar(p, d, { swing: ARM_SWING[f], dip: walkDip(f) }); }));
    sheet[d + 'Blink'] = makeSprite(16, 30, (p) => drawChar(p, d, null, { eyesClosed: true }));
    sheet[d + 'Idle'] = makeSprite(16, 30, (p) => drawChar(p, d));
    sheet[d + 'Use'] = makeSprite(16, 30, (p) => drawChar(p, d, null, { armUp: 4 }));
  }
  const lie = (closed) => {
    const src = makeSprite(16, 30, (p) => drawChar(p, 'down', null, { eyesClosed: closed }));
    const c = canvas(src.height, src.width), ctx = c.getContext('2d');
    ctx.translate(0, src.width); ctx.rotate(-Math.PI / 2); ctx.drawImage(src, 0, 0);
    return c;
  };
  sheet.lie = lie(true); sheet.lieOpen = lie(false);
  return sheet;
}

// ---------- gereedschap (pictogrammen; ook klein in de hand) ----------
export const TOOL_ICONS = {
  hand: (p) => { p.rect(4, 6, 8, 7, '#f8c898'); p.rect(4, 2, 2, 5, '#f8c898'); p.rect(7, 1, 2, 6, '#f8c898'); p.rect(10, 2, 2, 5, '#f8c898'); p.rect(12, 7, 2, 4, '#f8c898'); p.rect(5, 12, 6, 2, '#d89870'); },
  hoe: (p) => { p.line(3, 14, 11, 4, '#a8743e'); p.line(4, 14, 12, 4, '#c89058'); p.rect(9, 1, 6, 3, '#9aa4b0'); p.rect(9, 1, 6, 1, '#e0e8f0'); },
  can: (p) => { p.rect(2, 6, 9, 8, '#4a90d0'); p.rect(2, 6, 9, 1, '#8ac0f0'); p.rect(10, 8, 3, 2, '#4a90d0'); p.rect(12, 5, 3, 3, '#4a90d0'); p.rect(4, 3, 5, 3, '#2a6aa8'); },
  seeds: (p) => { p.rect(3, 4, 10, 11, '#e8d098'); p.rect(3, 4, 10, 2, '#c0a070'); p.rect(6, 8, 4, 4, '#6ab04a'); p.px(7, 9, '#a8e070'); },
  vacuum: (p) => { p.rect(2, 9, 9, 5, '#d04a4a'); p.rect(2, 9, 9, 1, '#f08a8a'); p.rect(3, 14, 2, 1, '#333'); p.rect(8, 14, 2, 1, '#333'); p.line(10, 9, 13, 2, '#555'); p.rect(12, 1, 3, 2, '#333'); },
  sponge: (p) => { p.rect(2, 6, 11, 7, '#f0d040'); p.rect(2, 6, 11, 2, '#6ab04a'); p.px(6, 10, '#c8a820'); p.px(10, 11, '#c8a820'); p.rect(12, 2, 2, 2, '#bfe4ff'); p.px(10, 3, '#bfe4ff'); },
};
export function toolIcon(name) { return makeSprite(16, 16, TOOL_ICONS[name]); }

