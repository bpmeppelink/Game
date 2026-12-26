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
  SHIRT = '#f4f4ee', SHIRTD = '#c8ccd4', JEANS = '#4068b0', JEANSD = '#2c4c88', SHOE = '#4a3426', SHOEL = '#6a4a36', OUT = '#1c1626';

// Staand poppetje. Met walk = { swing, bob } krijg je alleen het bovenlijf (armzwaai -3..3, lijf 0 of 1 px omhoog);
// de lopende benen tekent drawLegs los, omdat de voeten vast op de grond moeten blijven staan.
export function drawChar(p, dir, walk = null, { eyesClosed = false, armUp = 0 } = {}) {
  const idle = !walk, o = walk ? -walk.bob : 0, sw = walk ? walk.swing : 0;
  if (dir === 'down' || dir === 'up') {
    if (idle) for (const [x, c] of dir === 'down' ? [[4, JEANS], [8, JEANSD]] : [[4, JEANSD], [8, JEANS]]) { p.rect(x, 22, 4, 6, c); p.rect(x, 28, 4, 2, SHOE); p.rect(x, 28, 4, 1, SHOEL); }
    const aL = sw, aR = -sw;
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
    if (idle) { R(6, 22, 4, 6, JEANSD); R(6, 28, 5, 2, SHOE); R(6, 22, 4, 6, JEANS); R(5, 28, 5, 2, SHOE); R(5, 28, 5, 1, SHOEL); }
    else for (let y = 0; y < 8; y++) R(7 + Math.round((sw * 1.3 * y) / 7), 13 + o + y, 2, 2, y > 5 ? SKD : '#aeb4c0'); // verste arm zwaait tegengesteld
    R(5, 12 + o, 7, 11, SHIRT); R(10, 13 + o, 2, 10, SHIRTD); R(5, 12 + o, 7, 1, '#ffffff'); R(5, 22 + o, 7, 1, '#6a4a32');
    if (armUp) { R(4, 13, 3, 7 - armUp, SHIRTD); R(4, 20 - armUp, 3, 2, SK); }
    else for (let y = 0; y < 9; y++) R(7 - Math.round((sw * 1.3 * y) / 8), 13 + o + y, 3, 1, y > 6 ? SK : SHIRTD);
    R(3, 2 + o, 10, 10, SK); R(2, 7 + o, 1, 2, SK); R(3, 11 + o, 10, 1, SKD);
    R(3, 0 + o, 11, 4, HAIR); R(9, 2 + o, 5, 7, HAIR); R(4, 0 + o, 6, 1, HAIRL); R(10, 8 + o, 3, 1, HAIRD);
    R(10, 6 + o, 2, 2, SKD);
    if (eyesClosed) R(4, 8 + o, 2, 1, '#7a4a32'); else { R(4, 6 + o, 2, 3, '#2a2030'); R(4, 6 + o, 1, 1, '#ffffff'); }
    R(3, 9 + o, 1, 1, '#f0a090'); R(3, 10 + o, 2, 1, '#c06a50');
  }
}

// Lopen: stap = afstand tussen twee voetafdrukken in px. Een voet staat een halve cyclus stil op de grond
// (schuift dus even snel naar achteren als het lijf vooruit gaat) en zwaait daarna opgetild naar voren.
export const stepLength = (dx, dy) => (Math.abs(dx) > 0.5 ? 10 : 8);
export function footAt(u, step) {
  u -= Math.floor(u);
  if (u < 0.5) return { off: step / 2 - u * 2 * step, lift: 0 };
  const s = (u - 0.5) * 2, e = s * s * (3 - 2 * s);
  return { off: -step / 2 + step * e, lift: Math.sin(s * Math.PI) * 3 };
}
// X, Y: wereld naar scherm (op hele schermpixels); hierdoor staat een neergezette voet echt stil op de vloer
export function drawLegs(g, X, Y, q, bob) {
  const step = stepLength(q.wx, q.wy), side = q.dir === 'left' || q.dir === 'right', face = q.dir === 'left' ? -1 : 1;
  const feet = [0, 1].map((i) => { // 0 = dichtstbijzijnde been
    const f = footAt(q.u + i * 0.5, step), k = f.off * q.amp;
    return { x: q.x + k * q.wx + (side ? 0 : i ? 2 : -2), y: q.y + k * q.wy - (side && i ? 1 : 0), lift: Math.round(f.lift * q.amp), hip: q.x + (side ? 0 : i ? 2 : -2), near: !i };
  });
  if (!side) feet.sort((a, b) => a.y - b.y); else feet.reverse();
  const hipY = q.y - 8 - bob;
  for (const line of [true, false]) for (const f of feet) {
    const w = 4, fx = f.x - 2, fy = f.y - 2 - f.lift, n = Math.max(2, Math.round(fy - hipY)), dx = f.hip - f.x;
    for (let j = 0; j < n; j++) { // been van schoen naar heup, in hele tekenpixels ten opzichte van de voet
      const k = j / n, bend = f.lift && side ? Math.round(Math.sin(k * Math.PI) * f.lift * 0.6) * face : 0, x = fx + Math.round(dx * k) + bend;
      if (line) { g.fillStyle = OUT; g.fillRect(X(x - 1), Y(fy - 1 - j), w + 2, 1); } else { g.fillStyle = f.near ? JEANS : JEANSD; g.fillRect(X(x), Y(fy - 1 - j), w, 1); }
    }
    const sx = side && face < 0 ? fx - 1 : fx, sw = side ? 5 : 4;
    if (line) { g.fillStyle = OUT; g.fillRect(X(sx - 1), Y(fy), sw + 2, 3); } else { g.fillStyle = SHOE; g.fillRect(X(sx), Y(fy), sw, 2); g.fillStyle = SHOEL; g.fillRect(X(sx), Y(fy), sw, 1); }
  }
}

export function charSheet() {
  const sheet = {};
  for (const d of ['down', 'up', 'left', 'right']) {
    sheet[d] = [0, 1].map((bob) => [-3, -2, -1, 0, 1, 2, 3].map((swing) => makeSprite(16, 30, (p) => drawChar(p, d, { swing, bob }))));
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

