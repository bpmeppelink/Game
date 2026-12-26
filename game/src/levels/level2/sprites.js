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
const SK = '#f8c898', SKD = '#d89870', HAIR = '#7a4628', HAIRL = '#a86a3a', HAIRD = '#52301c',
  SHIRT = '#f4f4ee', SHIRTD = '#c8ccd4', JEANS = '#4068b0', JEANSD = '#2c4c88', SHOE = '#4a3426', SHOEL = '#6a4a36';

// pose: 0 = contact (linkerbeen voor), 1 = doorzwaai, 2 = contact (rechterbeen voor), 3 = doorzwaai, 'idle'
export function drawChar(p, dir, pose, { eyesClosed = false, armUp = 0 } = {}) {
  const idle = pose === 'idle';
  const o = (pose === 1 || pose === 3) ? -1 : 0; // bij het doorzwaaien komt het lijf iets omhoog
  if (dir === 'down' || dir === 'up') {
    let lL = 0, lR = 0;
    if (pose === 0) { lL = 1; lR = -2; } else if (pose === 2) { lL = -2; lR = 1; } else if (pose === 1) lR = -1; else if (pose === 3) lL = -1;
    const leg = (x, len, c) => { p.rect(x, 22 + o, 4, 6 + len - o, c); p.rect(x, 28 + len, 4, 2, SHOE); p.rect(x, 28 + len, 4, 1, SHOEL); };
    if (dir === 'down') { leg(4, lL, JEANS); leg(8, lR, JEANSD); } else { leg(4, lR, JEANSD); leg(8, lL, JEANS); }
    const aL = idle ? 0 : (pose === 0 ? -2 : pose === 2 ? 2 : 0), aR = -aL;
    p.rect(2, 13 + o, 2, 7 + aL - armUp, SHIRTD); p.rect(2, 20 + o + aL - armUp, 2, 2, SK);
    p.rect(12, 13 + o, 2, 7 + aR - armUp, SHIRTD); p.rect(12, 20 + o + aR - armUp, 2, 2, SK);
    p.rect(4, 12 + o, 8, 11, SHIRT); p.rect(10, 13 + o, 2, 10, SHIRTD); p.rect(4, 12 + o, 8, 1, '#ffffff');
    p.rect(4, 22 + o, 8, 1, '#6a4a32');
    if (dir === 'down') { p.rect(6, 12 + o, 4, 1, SKD); }
    p.rect(3, 2 + o, 10, 10, SK); p.rect(11, 3 + o, 2, 9, SKD); p.rect(3, 11 + o, 10, 1, SKD);
    if (dir === 'down') {
      p.rect(2, 0 + o, 12, 4, HAIR); p.rect(2, 4 + o, 2, 4, HAIR); p.rect(12, 4 + o, 2, 4, HAIR);
      p.rect(4, 4 + o, 4, 1, HAIR); p.rect(9, 4 + o, 2, 1, HAIRD);
      p.rect(4, 0 + o, 6, 1, HAIRL); p.rect(3, 1 + o, 3, 1, HAIRL);
      if (eyesClosed) { p.rect(5, 8 + o, 2, 1, '#7a4a32'); p.rect(9, 8 + o, 2, 1, '#7a4a32'); }
      else { p.rect(5, 6 + o, 2, 3, '#2a2030'); p.rect(9, 6 + o, 2, 3, '#2a2030'); p.px(5, 6 + o, '#ffffff'); p.px(9, 6 + o, '#ffffff'); }
      p.rect(4, 9 + o, 1, 1, '#f0a090'); p.rect(11, 9 + o, 1, 1, '#f0a090');
      p.rect(7, 10 + o, 2, 1, '#c06a50');
      p.rect(2, 7 + o, 1, 2, SK); p.rect(13, 7 + o, 1, 2, SKD);
    } else {
      p.rect(2, 0 + o, 12, 11, HAIR); p.rect(4, 0 + o, 6, 1, HAIRL); p.rect(3, 2 + o, 9, 1, HAIRL); p.rect(4, 6 + o, 8, 1, HAIRD);
      p.rect(2, 7 + o, 1, 2, SK); p.rect(13, 7 + o, 1, 2, SKD);
    }
  } else {
    const flip = dir === 'right';
    const R = (x, y, w, h, c) => p.rect(flip ? 16 - x - w : x, y, w, h, c);
    let f = 0, b = 0, knee = 0;
    if (pose === 0 || pose === 2) { f = -3; b = 3; } else if (pose === 1 || pose === 3) { f = -1; b = 1; knee = 1; }
    const backC = pose === 2 || pose === 3 ? JEANS : JEANSD, frontC = pose === 2 || pose === 3 ? JEANSD : JEANS;
    R(6 + b, 22 + o, 4, 6 - o, backC); R(6 + b, 28, 5, 2, SHOE);
    R(6 + f, 22 + o, 4, 6 - o - knee, frontC); R(5 + f, 28 - knee, 5, 2, SHOE); R(5 + f, 28 - knee, 5, 1, SHOEL);
    R(5, 12 + o, 7, 11, SHIRT); R(10, 13 + o, 2, 10, SHIRTD); R(5, 12 + o, 7, 1, '#ffffff'); R(5, 22 + o, 7, 1, '#6a4a32');
    const as = idle ? 0 : (pose === 0 ? 2 : pose === 2 ? -2 : 0);
    R(7 + (armUp ? -3 : as), 13 + o, 3, 7 - armUp, SHIRTD); R(7 + (armUp ? -3 : as), 20 + o - armUp, 3, 2, SK);
    R(3, 2 + o, 10, 10, SK); R(2, 7 + o, 1, 2, SK); R(3, 11 + o, 10, 1, SKD);
    R(3, 0 + o, 11, 4, HAIR); R(9, 2 + o, 5, 7, HAIR); R(4, 0 + o, 6, 1, HAIRL); R(10, 8 + o, 3, 1, HAIRD);
    R(10, 6 + o, 2, 2, SKD);
    if (eyesClosed) R(4, 8 + o, 2, 1, '#7a4a32'); else { R(4, 6 + o, 2, 3, '#2a2030'); R(4, 6 + o, 1, 1, '#ffffff'); }
    R(3, 9 + o, 1, 1, '#f0a090'); R(3, 10 + o, 2, 1, '#c06a50');
  }
}

export function charSheet() {
  const dirs = ['down', 'up', 'left', 'right'], sheet = {};
  for (const d of dirs) {
    sheet[d] = [0, 1, 2, 3].map((f) => makeSprite(16, 30, (p) => drawChar(p, d, f)));
    sheet[d + 'Idle'] = makeSprite(16, 30, (p) => drawChar(p, d, 'idle'));
    sheet[d + 'Use'] = makeSprite(16, 30, (p) => drawChar(p, d, 'idle', { armUp: 4 }));
  }
  const lie = (closed) => {
    const src = makeSprite(16, 30, (p) => drawChar(p, 'down', 'idle', { eyesClosed: closed }));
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

