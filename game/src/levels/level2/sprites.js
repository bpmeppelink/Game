// Alle objecten en personages als pixel-art, in code getekend (eigen ontwerp).
import { makeSprite, shade, hex, rng, mix, rgb, canvas, Pen, PPM } from './pix.js';

const M = (m) => Math.round(m * PPM);

// ---------- algemeen: kastje / blok in 3/4-aanzicht ----------
// w,d in meters (voetafdruk), h in px (hoogte), top en front: kleur of functie(pen, x, y, w, h)
export function block(wM, dM, h, top, front = null, { outline = true } = {}) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + h, (p) => {
    const ol = shade(typeof top === 'string' || Array.isArray(top) ? top : '#888888', -0.6);
    // voorkant
    if (typeof front === 'function') front(p, 0, d, w, h);
    else p.rect(0, d, w, h, front || shade(top, -0.2));
    // bovenkant
    if (typeof top === 'function') top(p, 0, 0, w, d);
    else { p.rect(0, 0, w, d, top); p.rect(0, 0, w, 1, shade(top, 0.2)); }
    if (outline) {
      p.rect(0, 0, w, 1, ol); p.rect(0, 0, 1, d + h, ol); p.rect(w - 1, 0, 1, d + h, ol); p.rect(0, d + h - 1, w, 1, ol);
      p.rect(1, d, w - 2, 1, shade(typeof top === 'function' ? '#777777' : top, -0.35));
    }
  });
}

// vloerkleed (wordt op de vloer geplakt)
export function rug(wM, dM, base, border, seed = 3) {
  const w = M(wM), d = M(dM), r = rng(seed);
  base = hex(base); border = hex(border);
  return makeSprite(w, d, (p) => {
    p.rect(0, 0, w, d, border);
    p.rect(2, 2, w - 4, d - 4, base);
    p.rect(4, 4, w - 8, d - 8, shade(base, 0.08));
    // oosters patroon: medaillon + vlekjes
    p.ellipse(w / 2, d / 2, Math.min(w, d) * 0.25, Math.min(w, d) * 0.18, border);
    p.ellipse(w / 2, d / 2, Math.min(w, d) * 0.15, Math.min(w, d) * 0.1, shade(base, -0.15));
    for (let i = 0; i < w * d / 40; i++) p.px(4 + r() * (w - 8), 4 + r() * (d - 8), r() < 0.5 ? shade(base, -0.18) : shade(border, 0.1));
    for (let x = 0; x < w; x += 2) { p.px(x, 0, shade(border, 0.3)); p.px(x, d - 1, shade(border, 0.3)); }
  });
}

// ---------- tuin ----------
export function tree({ crownR = 50, crownRy = 38, trunkH = 34, trunkW = 10, color = '#4d8a3a', seed = 1, fruit = null, lantern = false, gnarly = false }) {
  const w = crownR * 2 + 8, h = crownRy * 2 + trunkH + 6;
  return makeSprite(w, h, (p) => {
    const cx = w / 2, by = h - 1;
    // stam
    const bark = hex('#5e4a3c');
    for (let y = 0; y < trunkH + 8; y++) {
      const k = y / (trunkH + 8);
      const tw = trunkW * (1 + (1 - k) * 0.5) + (gnarly ? Math.sin(y * 0.4) * 2 : 0);
      const sx = cx - tw / 2 + (gnarly ? Math.sin(y * 0.15) * 3 : 0);
      p.rect(sx, by - y, tw, 1, bark);
      p.rect(sx, by - y, 2, 1, shade(bark, 0.25));
      p.rect(sx + tw - 3, by - y, 3, 1, shade(bark, -0.35));
      if (gnarly && (y * 7) % 11 < 2) p.rect(sx + 3, by - y, tw - 6, 1, shade(bark, -0.2));
    }
    // wortelvoet
    p.ellipse(cx, by - 1, trunkW * 0.9, 2, shade(bark, -0.2));
    // takken
    p.line(cx, by - trunkH, cx - crownR * 0.5, by - trunkH - crownRy * 0.6, shade(bark, -0.1));
    p.line(cx, by - trunkH, cx + crownR * 0.45, by - trunkH - crownRy * 0.5, shade(bark, -0.1));
    // kruin
    const ccy = by - trunkH - crownRy + 4;
    p.foliage(cx, ccy, crownR, crownRy, color, seed, { density: 1.2 });
    const r = rng(seed + 9);
    if (fruit) for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.85;
      const x = cx + Math.cos(a) * d * crownR, y = ccy + Math.sin(a) * d * crownRy;
      p.rect(x, y, 2, 3, fruit); p.px(x, y, shade(fruit, 0.35)); p.px(x + 1, y + 2, shade(fruit, -0.3));
    }
    if (lantern) {
      const lx = cx - crownR * 0.35, ly = ccy + crownRy * 0.55;
      p.line(lx + 4, ly - 10, lx + 4, ly, '#444444');
      p.ellipse(lx + 4, ly + 7, 5, 7, '#e9e6dc');
      p.ellipse(lx + 3, ly + 5, 3, 4, '#fbfaf4');
      for (let i = 1; i < 14; i += 3) p.rect(lx, ly + i, 9, 1, '#d6d1c4');
    }
  });
}

export function bush(wPx, hPx, color, seed, flowers = null) {
  return makeSprite(wPx, hPx, (p) => {
    p.ellipse(wPx / 2, hPx - 4, wPx / 2 - 1, 3, 'rgba(0,0,0,0)');
    p.foliage(wPx / 2, hPx / 2 + 1, wPx / 2 - 1, hPx / 2 - 2, color, seed, { flowers });
  });
}

export function hydrangea(seed = 5) {
  return makeSprite(44, 30, (p) => {
    p.foliage(22, 17, 20, 12, '#3f7a36', seed);
    const r = rng(seed);
    for (let i = 0; i < 9; i++) {
      const x = 6 + r() * 32, y = 6 + r() * 16;
      p.ellipse(x, y, 4, 3, '#cfdcb8'); p.ellipse(x - 1, y - 1, 2, 1, '#f4f6e6');
      p.px(x + 2, y + 1, '#9fb488');
    }
  });
}

export function hosta(seed = 7, w = 26) {
  return makeSprite(w, 16, (p) => {
    const r = rng(seed);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, x = w / 2 + Math.cos(a) * (w / 2 - 6), y = 9 + Math.sin(a) * 4;
      p.ellipse(x, y, 5, 3, '#4c7f5a'); p.ellipse(x - 1, y - 1, 3, 1, '#9cc49a');
      p.px(x + 1, y, '#e6edc8');
    }
    p.ellipse(w / 2, 8, 4, 3, '#5d9468');
    if (r() > 2) p.px(0, 0, '#000');
  });
}

export function hedge(wPx, hPx, face = 14, color = '#3c6e34', seed = 11) {
  return makeSprite(wPx, hPx + face, (p) => {
    const base = hex(color);
    p.rect(0, hPx, wPx, face, shade(base, -0.3));
    const r = rng(seed);
    for (let i = 0; i < wPx * face / 10; i++) { const x = r() * wPx, y = hPx + r() * face; p.ellipse(x, y, 2, 1, shade(base, -0.15 - r() * 0.3)); }
    p.rect(0, hPx + face - 2, wPx, 2, shade(base, -0.55));
    p.rect(0, 0, wPx, hPx, shade(base, -0.05));
    for (let i = 0; i < wPx * hPx / 9; i++) {
      const x = r() * wPx, y = r() * hPx, k = -0.15 + r() * 0.35;
      p.ellipse(x, y, 2, 1, shade(base, k));
    }
    for (let i = 0; i < wPx * hPx / 40; i++) p.px(r() * wPx, r() * hPx, shade(base, 0.35));
  });
}

// houten schutting (horizontale planken), gezien van de voorkant
export function fence(wPx, h = 30, color = '#8a7258') {
  return makeSprite(wPx, h + 4, (p) => {
    const c = hex(color);
    p.rect(0, 0, wPx, 4, shade(c, 0.15));
    for (let y = 4; y < h + 4; y += 4) { p.rect(0, y, wPx, 4, shade(c, ((y / 4) % 2) * 0.06 - 0.05)); p.rect(0, y + 3, wPx, 1, shade(c, -0.35)); }
    for (let x = 0; x < wPx; x += 60) { p.rect(x, 0, 4, h + 4, shade(c, -0.25)); p.rect(x, 0, 1, h + 4, shade(c, 0.1)); }
  });
}
// schutting van boven gezien (lopend van noord naar zuid)
export function fenceTop(hPx, color = '#8a7258') {
  return makeSprite(6, hPx + 30, (p) => {
    const c = hex(color);
    p.rect(0, 0, 6, hPx + 30, shade(c, -0.25));
    p.rect(1, 0, 3, hPx, shade(c, 0.15));
    for (let y = 0; y < hPx + 30; y += 60) p.rect(0, y, 6, 4, shade(c, -0.4));
  });
}

export function blackChair() {
  return makeSprite(20, 26, (p) => {
    const k = hex('#25262a');
    p.rect(3, 18, 2, 8, k); p.rect(15, 18, 2, 8, k);
    p.box(2, 12, 16, 9, '#303238');
    p.box(3, 0, 14, 14, '#2a2b30');
    for (let y = 2; y < 13; y += 2) p.rect(5, y, 10, 1, '#3e4048');
    p.rect(0, 10, 3, 10, k); p.rect(17, 10, 3, 10, k);
  });
}
export function smallTable(color = '#2a2b30') {
  return makeSprite(14, 16, (p) => { p.rect(6, 6, 2, 10, shade(color, -0.3)); p.ellipse(7, 5, 6, 4, color); p.ellipse(6, 4, 4, 2, shade(color, 0.2)); });
}
export function whiteBench() {
  return makeSprite(38, 18, (p) => {
    p.rect(2, 8, 3, 10, '#c9c6bc'); p.rect(33, 8, 3, 10, '#c9c6bc');
    p.box(0, 0, 38, 11, '#efede6');
    for (let x = 4; x < 36; x += 6) p.rect(x, 2, 1, 7, '#d8d5cc');
  });
}
export function zincTub(plant = true) {
  return makeSprite(30, 30, (p) => {
    p.box(3, 14, 24, 16, '#a7a9a6', { light: 0.3 });
    for (let y = 18; y < 29; y += 4) p.rect(4, y, 22, 1, '#8b8d8a');
    p.ellipse(15, 14, 12, 4, '#5a5b55');
    if (plant) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.ellipse(15 + Math.cos(a) * 9, 9 + Math.sin(a) * 4, 6, 4, i % 2 ? '#4f8a5a' : '#6aa36a'); p.ellipse(15 + Math.cos(a) * 9 - 1, 8 + Math.sin(a) * 4, 3, 1, '#c4dcae'); }
  });
}
export function pot(color = '#3b6aa0', plant = '#5d9a4a', flowers = null, w = 14, seed = 4) {
  return makeSprite(w + 6, w + 14, (p) => {
    p.box(3, 14, w, w, color);
    p.foliage(w / 2 + 3, 10, w / 2 + 2, 9, plant, seed, { flowers });
  });
}
export function oliveTree() {
  return makeSprite(36, 66, (p) => {
    p.box(9, 46, 18, 20, '#26272b');
    p.rect(17, 20, 3, 28, '#6a5a48');
    p.foliage(18, 16, 16, 15, '#7c9468', 21);
  });
}
export function picnicTable() {
  return makeSprite(60, 40, (p) => {
    const c = '#2c2d31';
    p.box(0, 2, 60, 7, c); p.box(4, 14, 52, 14, c); p.box(0, 30, 60, 7, c);
    for (let x = 6; x < 56; x += 8) p.rect(x, 15, 1, 12, '#3b3c42');
  });
}
export function raisedBed(wM, dM, seed = 2) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + 6, (p) => {
    p.rect(0, 0, w, d + 6, '#7c4a38');
    for (let x = 0; x < w; x += 8) for (let y = 0; y < d + 6; y += 4) { p.rect(x + ((y / 4) % 2) * 4, y, 7, 3, (x + y) % 3 ? '#a45a42' : '#8e4e3a'); }
    p.rect(3, 3, w - 6, d - 6, '#5c4030');
    const r = rng(seed);
    for (let i = 0; i < w * d / 30; i++) { const x = 5 + r() * (w - 10), y = 5 + r() * (d - 10); p.ellipse(x, y, 2, 1, r() < 0.5 ? '#5d9a3c' : '#7cb64a'); }
  });
}
export function coldFrame(wPx = 46, dPx = 24) {
  return makeSprite(wPx, dPx + 12, (p) => {
    p.rect(0, 12, wPx, dPx, '#3e5a44');
    const g = 'rgba(200,230,235,0.55)';
    p.rect(1, 0, wPx - 2, dPx, g);
    p.rect(1, dPx, wPx - 2, 12, 'rgba(180,215,225,0.6)');
    p.rect(0, 0, wPx, 1, '#9aa0a4'); p.rect(0, dPx, wPx, 1, '#b6bcc0'); p.rect(0, 0, 1, dPx + 12, '#8c9296'); p.rect(wPx - 1, 0, 1, dPx + 12, '#8c9296');
    p.rect(wPx / 2, 0, 1, dPx + 12, '#a4aaae');
    p.line(3, 3, 10, 10, 'rgba(255,255,255,0.8)'); p.line(wPx / 2 + 3, 3, wPx / 2 + 8, 8, 'rgba(255,255,255,0.7)');
    p.ellipse(wPx * 0.3, dPx + 4, 6, 3, '#5d9a3c'); p.ellipse(wPx * 0.72, dPx + 5, 5, 3, '#6aa848');
  });
}
export function trellis(seed = 3) {
  return makeSprite(40, 74, (p) => {
    const wd = '#b89366';
    p.line(4, 73, 18, 2, wd); p.line(5, 73, 19, 2, shade(wd, -0.2));
    p.line(36, 73, 22, 2, wd); p.line(35, 73, 21, 2, shade(wd, -0.2));
    p.rect(14, 1, 12, 3, shade(wd, -0.1));
    for (let y = 14; y < 72; y += 12) p.rect(6 + (73 - y) * 0.2, y, 28 - (73 - y) * 0.4, 1, '#d8c8a8');
    const r = rng(seed);
    for (let i = 0; i < 34; i++) { const y = 8 + r() * 62, side = r() < 0.5; const x = side ? 4 + (73 - y) * 0.19 : 36 - (73 - y) * 0.19; p.ellipse(x + (r() - 0.5) * 4, y, 2, 2, r() < 0.5 ? '#4c8a3a' : '#6aa84a'); }
  });
}
export function loungeSofa(wM = 2.6, dM = 0.9) {
  const w = M(wM), d = M(dM);
  return makeSprite(w, d + 12, (p) => {
    const wood = '#b7a58c';
    p.box(0, 0, w, d + 12, wood);
    for (let x = 0; x < w; x += 10) p.rect(x, d, 1, 12, shade(wood, -0.25));
    p.rect(0, d + 4, w, 1, shade(wood, -0.2));
    p.box(4, 4, w - 8, d - 4, '#5b5f66');
    for (let x = 4; x < w - 10; x += 22) { p.box(x + 2, 1, 20, 9, '#4a4e55'); }
    p.box(10, 8, 12, 10, '#e9e7e0'); p.box(w - 26, 8, 12, 10, '#d9d6cd');
  });
}
export function loungeChair() {
  return makeSprite(36, 36, (p) => {
    p.box(0, 0, 36, 36, '#b7a58c');
    p.box(4, 6, 28, 22, '#efede8'); p.box(4, 1, 28, 9, '#e1ded7');
    p.box(8, 12, 10, 9, '#2f3237'); p.box(18, 10, 10, 9, '#3a3d44');
  });
}
export function woodBlock(wPx = 26, dPx = 18) { return block(wPx / PPM, dPx / PPM, 8, '#b5a48a', '#9c8a70'); }
export function fireBowl() {
  return makeSprite(26, 16, (p) => { p.ellipse(13, 9, 12, 6, '#6e3a22'); p.ellipse(13, 8, 10, 4, '#3a2016'); p.ellipse(11, 7, 4, 1, '#8a4a2a'); p.rect(8, 13, 2, 3, '#4a2a1a'); p.rect(16, 13, 2, 3, '#4a2a1a'); });
}
export function bins() {
  return makeSprite(36, 34, (p) => {
    for (const x of [0, 18]) { p.box(x, 8, 17, 26, '#2a2c2e'); p.box(x - 1, 2, 19, 9, '#1f2123'); p.rect(x + 3, 4, 10, 1, '#3c3e42'); }
  });
}
export function woodStack(wPx = 40) {
  return makeSprite(wPx, 40, (p) => {
    p.rect(0, 0, wPx, 6, '#2b2d30');
    p.rect(0, 6, wPx, 34, '#4a3628');
    const r = rng(8);
    for (let y = 8; y < 39; y += 5) for (let x = 1; x < wPx - 3; x += 5) { p.ellipse(x + 2, y + 2, 2, 2, mix(hex('#b88a5c'), hex('#8a6040'), r())); p.px(x + 2, y + 2, '#6a4a30'); }
  });
}

// zwarte houten schuur met dubbele deur (deur op het zuiden)
export function shed(wM, dM) {
  const w = M(wM), d = M(dM), face = 44;
  return makeSprite(w + 8, d + face, (p) => {
    // dak (golfplaat, donker)
    p.rect(0, 0, w + 8, d + 4, '#3a3e44');
    for (let x = 1; x < w + 8; x += 4) p.rect(x, 0, 1, d + 4, '#4c5158');
    p.rect(0, d + 2, w + 8, 3, '#25282c');
    // voorgevel
    p.rect(4, d + 4, w, face - 4, '#22262c');
    for (let x = 4; x < w + 4; x += 5) p.rect(x, d + 4, 1, face - 4, '#2e333a');
    // dubbele deur
    const dx = 4 + w * 0.28, dw = w * 0.44;
    p.rect(dx, d + 10, dw, face - 10, '#1c1f24');
    p.rect(dx + dw / 2, d + 10, 1, face - 10, '#0e1013');
    for (let x = dx + 3; x < dx + dw; x += 5) p.rect(x, d + 11, 1, face - 12, '#2a2f36');
    p.rect(dx, d + 10, dw, 1, '#3a4048');
    p.rect(dx + dw / 2 - 3, d + 26, 2, 2, '#8a8a80'); p.rect(dx + dw / 2 + 2, d + 26, 2, 2, '#8a8a80');
    // lampje
    p.rect(dx - 8, d + 10, 3, 4, '#c8c0a0');
  });
}

// grijsblauwe veranda/tuinhuis: los dak (verdwijnt als je eronder staat) en achter/zijwanden
export function verandaRoof(wM, dM) {
  const w = M(wM), d = M(dM);
  return makeSprite(w + 10, d + 30, (p) => {
    p.rect(0, 0, w + 10, d + 6, '#7d8286');
    for (let x = 2; x < w + 10; x += 5) p.rect(x, 0, 2, d + 6, '#90959a');
    p.rect(0, d + 4, w + 10, 3, '#5a5e62');
    // voorkant (zuidkant, de achterwand van het tuinhuis)
    p.rect(5, d + 7, w, 23, '#7e95a6');
    for (let x = 5; x < w + 5; x += 4) p.rect(x, d + 7, 1, 23, '#6d8394');
    p.rect(5, d + 7, w, 2, '#94aab9');
    // klimop/blauweregen over het dak
    p.foliage(w * 0.2, d * 0.5, w * 0.2, d * 0.35, '#4f8a3c', 31);
    p.foliage(w * 0.85, d * 0.25, w * 0.15, d * 0.25, '#5a9442', 32, { flowers: ['#b39ad8', '#9a82c8'] });
  });
}

// pergola: palen + balken (balken = overhead)
export function pergolaBeams(wM, dM) {
  const w = M(wM), d = M(dM);
  return makeSprite(w + 8, d + 8, (p) => {
    const wd = '#a88f70';
    for (const y of [0, d]) { p.rect(0, y, w + 8, 5, wd); p.rect(0, y, w + 8, 1, shade(wd, 0.3)); p.rect(0, y + 4, w + 8, 1, shade(wd, -0.4)); }
    for (const x of [0, w / 2, w]) { p.rect(x, 0, 6, d + 5, wd); p.rect(x, 0, 1, d + 5, shade(wd, 0.3)); }
    // lichtsnoer
    for (let x = 6; x < w; x += 12) { p.px(x, 6 + Math.sin(x / 9) * 2, '#fff6c0'); }
    p.foliage(w * 0.75, 6, 22, 8, '#4e8a3a', 41, { flowers: ['#b8a0dc', '#a08ad0'] });
    p.foliage(w * 0.1, d - 2, 16, 7, '#5a9442', 42);
  });
}
export function post(hPx = 50, color = '#a88f70') {
  return makeSprite(6, hPx, (p) => { p.rect(0, 0, 6, hPx, color); p.rect(0, 0, 1, hPx, shade(color, 0.3)); p.rect(5, 0, 1, hPx, shade(color, -0.4)); });
}

export function butterflyFrames(c1 = '#f4efe0', c2 = '#e0a040') {
  return [0, 1].map((f) => makeSprite(7, 5, (p) => {
    if (f === 0) { p.rect(0, 0, 3, 3, c1); p.rect(4, 0, 3, 3, c1); p.px(1, 1, c2); p.px(5, 1, c2); }
    else { p.rect(1, 1, 2, 2, c1); p.rect(4, 1, 2, 2, c1); }
    p.rect(3, 0, 1, 4, '#333');
  }));
}
export function birdFrames() {
  return [0, 1, 2].map((f) => makeSprite(9, 7, (p) => {
    const b = '#7a5a40';
    p.ellipse(4, 4, 3, 2, b); p.px(7, 2, b); p.rect(6, 2, 2, 2, b); p.px(8, 3, '#e0b040'); p.px(7, 2, '#111');
    p.rect(2, 4, 3, 1, '#d8c8a8');
    if (f === 1) p.rect(1, 1, 4, 2, shade(b, -0.2));
    if (f === 2) { p.rect(0, 0, 4, 2, shade(b, -0.2)); p.rect(5, 0, 3, 2, shade(b, -0.2)); }
    p.px(4, 6, '#444'); p.px(5, 6, '#444');
  }));
}

// ---------- personage ----------
// Een eigen poppetje: bruin haar, wit T-shirt, spijkerbroek. 16x28 px.
const SK = '#f0c8a0', SKD = '#d39e78', HAIR = '#5a3a26', HAIRL = '#7a5236', SHIRT = '#eceae2', SHIRTD = '#c4c2bc', JEANS = '#3c5680', JEANSD = '#2c4064', SHOE = '#2a2522';

export function drawChar(p, dir, frame, { eyesClosed = false } = {}) {
  const step = frame % 4; // 0 staan, 1 linkerbeen, 2 staan, 3 rechterbeen
  const bob = step === 1 || step === 3 ? -1 : 0;
  const o = bob;
  if (dir === 'down' || dir === 'up') {
    // benen
    const lL = step === 1 ? 1 : step === 3 ? -1 : 0;
    p.rect(5, 20 + o, 3, 6 + lL, JEANS); p.rect(8, 20 + o, 3, 6 - lL, JEANSD);
    p.rect(5, 26 + o + lL, 3, 2, SHOE); p.rect(8, 26 + o - lL, 3, 2, SHOE);
    // armen
    const aL = step === 1 ? -1 : step === 3 ? 1 : 0;
    p.rect(3, 13 + o, 2, 6, SHIRTD); p.rect(11, 13 + o, 2, 6, SHIRTD);
    p.rect(3, 19 + o + aL, 2, 2, SK); p.rect(11, 19 + o - aL, 2, 2, SK);
    // romp
    p.rect(4, 12 + o, 8, 9, SHIRT); p.rect(4, 12 + o, 8, 1, '#ffffff'); p.rect(10, 13 + o, 2, 8, SHIRTD);
    p.rect(4, 20 + o, 8, 1, '#5a4a3a'); // riem
    // hoofd
    p.rect(4, 3 + o, 8, 9, SK); p.rect(11, 4 + o, 1, 8, SKD);
    p.rect(7, 11 + o, 2, 1, SKD);
    if (dir === 'down') {
      p.rect(3, 1 + o, 10, 4, HAIR); p.rect(3, 5 + o, 1, 3, HAIR); p.rect(12, 5 + o, 1, 3, HAIR); p.rect(5, 1 + o, 5, 1, HAIRL);
      p.rect(4, 4 + o, 3, 1, HAIR);
      if (eyesClosed) { p.rect(5, 8 + o, 2, 1, '#6a4030'); p.rect(9, 8 + o, 2, 1, '#6a4030'); }
      else { p.rect(5, 7 + o, 2, 2, '#2a2030'); p.rect(9, 7 + o, 2, 2, '#2a2030'); p.px(5, 7 + o, '#ffffff'); p.px(9, 7 + o, '#ffffff'); }
      p.rect(7, 10 + o, 2, 1, '#c07860');
      p.rect(3, 8 + o, 1, 2, SKD); p.rect(12, 8 + o, 1, 2, SKD); // oren
    } else {
      p.rect(3, 1 + o, 10, 10, HAIR); p.rect(5, 1 + o, 5, 1, HAIRL); p.rect(4, 3 + o, 8, 1, HAIRL);
      p.rect(3, 7 + o, 1, 2, SKD); p.rect(12, 7 + o, 1, 2, SKD);
    }
  } else {
    const flip = dir === 'right';
    const X = (x, w = 1) => flip ? 16 - x - w : x;
    const R = (x, y, w, h, c) => p.rect(X(x, w), y, w, h, c);
    // benen: voor/achter
    const sw = step === 1 ? 2 : step === 3 ? -2 : 0;
    R(7 + sw, 20 + o, 3, 6, JEANSD); R(7 - sw, 20 + o, 3, 6, JEANS);
    R(6 + sw, 26 + o, 4, 2, SHOE); R(6 - sw, 26 + o, 4, 2, SHOE);
    // romp
    R(5, 12 + o, 7, 9, SHIRT); R(10, 13 + o, 2, 8, SHIRTD); R(5, 20 + o, 7, 1, '#5a4a3a');
    // arm
    const as = step === 1 ? -2 : step === 3 ? 2 : 0;
    R(7 + as, 13 + o, 3, 6, SHIRTD); R(7 + as, 19 + o, 3, 2, SK);
    // hoofd (kijkt naar links)
    R(4, 3 + o, 8, 9, SK); R(3, 7 + o, 1, 2, SK);
    R(4, 1 + o, 9, 4, HAIR); R(9, 3 + o, 4, 6, HAIR); R(5, 1 + o, 5, 1, HAIRL);
    R(10, 7 + o, 1, 2, SKD);
    if (eyesClosed) R(5, 8 + o, 2, 1, '#6a4030'); else { R(5, 7 + o, 2, 2, '#2a2030'); R(5, 7 + o, 1, 1, '#ffffff'); }
    R(4, 10 + o, 2, 1, '#c07860');
    R(7, 11 + o, 3, 1, SKD);
  }
}

// Tekent het 16x28-ontwerp op dubbele grootte met een fijne omlijning, zodat het poppetje
// even groot is als een volwassene in deze wereld (32 px per meter).
function upscale(src) {
  const c = canvas(src.width * 2 + 2, src.height * 2 + 2), ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 1, 1, src.width * 2, src.height * 2);
  const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data, W = c.width, H = c.height;
  const a = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0;
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push((y * W + x) * 4);
  for (const i of out) { d[i] = 46; d[i + 1] = 30; d[i + 2] = 26; d[i + 3] = 255; }
  // lichtrandje linksboven binnen het silhouet
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    const i = (y * W + x) * 4;
    if (d[i + 3] && !(d[i] === 46 && d[i + 1] === 30) && (d[((y - 1) * W + x) * 4] === 46 && d[((y - 1) * W + x) * 4 + 1] === 30)) { d[i] = Math.min(255, d[i] + 22); d[i + 1] = Math.min(255, d[i + 1] + 22); d[i + 2] = Math.min(255, d[i + 2] + 18); }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function charSheet() {
  const dirs = ['down', 'up', 'left', 'right'], sheet = {};
  for (const d of dirs) sheet[d] = [0, 1, 2, 3].map((f) => upscale(makeSprite(16, 28, (p) => drawChar(p, d, f))));
  // liggend in het gras, 90 graden gedraaid
  const lie = (closed) => {
    const src = upscale(makeSprite(16, 28, (p) => drawChar(p, 'down', 0, { eyesClosed: closed })));
    const c = canvas(src.height, src.width), ctx = c.getContext('2d');
    ctx.translate(0, src.width); ctx.rotate(-Math.PI / 2); ctx.drawImage(src, 0, 0);
    return c;
  };
  sheet.lie = lie(true); sheet.lieOpen = lie(false);
  return sheet;
}

export { rgb, shade, hex, mix, canvas, Pen, makeSprite, M };
