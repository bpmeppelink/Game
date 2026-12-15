// Moestuin: schoffelen, zaaien, water geven, groeien per dag, oogsten. Tegels van 1 m (16 px).
import { makeSprite, shade, PPM } from './pix.js';
import { C } from './world.js';

export const CROPS = {
  wortel: { name: 'Wortel', days: 3, price: 15, seed: 5, regrow: 0 },
  sla: { name: 'Sla', days: 3, price: 12, seed: 4, regrow: 0 },
  tomaat: { name: 'Tomaat', days: 5, price: 20, seed: 8, regrow: 2 },
  aardbei: { name: 'Aardbei', days: 4, price: 25, seed: 10, regrow: 3 },
  pompoen: { name: 'Pompoen', days: 6, price: 60, seed: 20, regrow: 0 },
};
export const CROP_KEYS = Object.keys(CROPS);

// ---- plantjes in 5 groeistadia (0 = zaadje ... 4 = oogstklaar) ----
function cropSprite(kind, st) {
  return makeSprite(14, 18, (p) => {
    const g = '#4aa838', gd = '#2e7a28', gl = '#8ad85a';
    const bx = 7, by = 16;
    if (st === 0) { p.rect(4, 14, 2, 1, '#e8d8a0'); p.rect(8, 15, 2, 1, '#e8d8a0'); p.rect(6, 13, 1, 1, '#e8d8a0'); return; }
    if (st === 1) { p.rect(bx, by - 3, 1, 3, gd); p.rect(bx - 2, by - 4, 2, 1, g); p.rect(bx + 1, by - 5, 2, 1, gl); return; }
    if (kind === 'wortel') {
      const h = st === 2 ? 5 : 8;
      for (const dx of [-3, -1, 1, 3]) { p.line(bx, by, bx + dx, by - h, gd); p.px(bx + dx, by - h, gl); p.px(bx + dx - 1, by - h + 1, g); }
      if (st >= 3) p.rect(bx - 2, by - 1, 4, 2, st === 4 ? '#f08a20' : '#c87830');
      if (st === 4) { p.rect(bx - 2, by - 1, 4, 1, '#ffb050'); }
    } else if (kind === 'sla') {
      const r = st === 2 ? 3 : st === 3 ? 5 : 6;
      p.ellipse(bx, by - r, r, r - 1, gd); p.ellipse(bx, by - r - 1, r - 1, r - 2, st === 4 ? '#9ae060' : g); p.ellipse(bx - 1, by - r - 2, Math.max(1, r - 3), Math.max(1, r - 4), gl);
    } else if (kind === 'tomaat') {
      p.rect(bx + 3, by - 16, 1, 16, '#b89060');
      const h = st === 2 ? 7 : 13;
      for (let y = by - h; y < by; y += 3) { p.rect(bx - 2, y, 5, 2, (y % 2) ? g : gd); p.px(bx - 2, y, gl); }
      if (st === 4) for (const [x, y] of [[bx - 3, by - 8], [bx + 1, by - 5], [bx - 1, by - 12]]) { p.rect(x, y, 3, 3, '#e83a2a'); p.px(x, y, '#ff8a70'); }
      if (st === 3) p.rect(bx, by - 7, 2, 2, '#7ac040');
    } else if (kind === 'aardbei') {
      const r = st === 2 ? 3 : 5;
      for (const dx of [-r + 1, 0, r - 1]) { p.ellipse(bx + dx, by - 3, 2, 2, gd); p.ellipse(bx + dx, by - 4, 2, 1, g); }
      if (st >= 3) p.px(bx - 2, by - 7, '#f8f8f0');
      if (st === 4) for (const [x, y] of [[bx - 4, by - 2], [bx + 1, by - 1], [bx + 3, by - 4]]) { p.rect(x, y, 2, 2, '#e8304a'); p.px(x, y, '#ffe080'); }
    } else if (kind === 'pompoen') {
      p.line(bx - 6, by - 1, bx + 6, by - 2, gd); p.ellipse(bx - 4, by - 3, 2, 2, g); p.ellipse(bx + 3, by - 4, 3, 2, g); p.px(bx + 2, by - 5, gl);
      if (st >= 3) { const r = st === 3 ? 2 : 5; p.ellipse(bx, by - r, r + 1, r, st === 4 ? '#f08a20' : '#a8c040'); if (st === 4) { p.rect(bx - 1, by - 2 * r, 1, 2 * r - 1, '#d06a10'); p.rect(bx - 3, by - r - 2, 2, 1, '#ffb050'); p.rect(bx, by - 2 * r - 2, 1, 2, '#5a7a2a'); } }
    }
  });
}

export function produceIcon(kind) {
  return makeSprite(12, 12, (p) => {
    if (kind === 'wortel') { p.poly([[2, 3], [7, 3], [5, 11]], '#f08a20'); p.rect(3, 4, 1, 3, '#ffb050'); p.rect(3, 0, 1, 3, '#4aa838'); p.rect(5, 0, 1, 3, '#2e7a28'); }
    else if (kind === 'sla') { p.ellipse(6, 6, 5, 4, '#4aa838'); p.ellipse(6, 5, 3, 3, '#9ae060'); p.px(5, 4, '#d0f8a0'); }
    else if (kind === 'tomaat') { p.ellipse(6, 7, 4, 4, '#e83a2a'); p.rect(4, 5, 2, 1, '#ff8a70'); p.rect(5, 2, 3, 1, '#4aa838'); }
    else if (kind === 'aardbei') { p.poly([[2, 4], [10, 4], [6, 11]], '#e8304a'); p.px(4, 6, '#ffe080'); p.px(7, 7, '#ffe080'); p.rect(4, 2, 4, 2, '#4aa838'); }
    else if (kind === 'pompoen') { p.ellipse(6, 7, 5, 4, '#f08a20'); p.rect(6, 3, 1, 8, '#d06a10'); p.rect(6, 1, 1, 2, '#5a7a2a'); p.rect(3, 5, 2, 1, '#ffb050'); }
  });
}

export class Farm {
  constructor(floor) {
    this.f = floor;
    this.tiles = new Map();
    this.sprites = {};
    for (const k of CROP_KEYS) this.sprites[k] = [0, 1, 2, 3, 4].map((s) => cropSprite(k, s));
  }
  key(tx, ty) { return tx + ',' + ty; }
  // een tegel is beplantbaar als hij helemaal uit gras of aarde bestaat en vrij is
  farmable(tx, ty) {
    const f = this.f;
    for (const [dx, dy] of [[2, 2], [13, 2], [2, 13], [13, 13], [8, 8]]) {
      const x = tx * PPM + dx, y = ty * PPM + dy;
      const m = f.matAt(x, y);
      if (m !== 'grass' && m !== 'soil') return false;
      const gx = Math.floor(x / 2), gy = Math.floor(y / 2);
      if (f.cells[gy * f.gw + gx] !== C.FLOOR) return false;
    }
    return true;
  }
  get(tx, ty) { return this.tiles.get(this.key(tx, ty)); }
  till(tx, ty) {
    if (!this.farmable(tx, ty)) return false;
    const t = this.get(tx, ty);
    if (t) return false;
    this.tiles.set(this.key(tx, ty), { tx, ty, watered: false, crop: null, age: 0, dry: 0 });
    return true;
  }
  water(tx, ty) { const t = this.get(tx, ty); if (!t || t.watered) return false; t.watered = true; return true; }
  plant(tx, ty, kind) { const t = this.get(tx, ty); if (!t || t.crop) return false; t.crop = kind; t.age = 0; return true; }
  stage(t) { const c = CROPS[t.crop]; return t.age >= c.days ? 4 : t.age === 0 ? 0 : Math.min(3, 1 + Math.floor((t.age / c.days) * 3)); }
  ready(tx, ty) { const t = this.get(tx, ty); return !!(t && t.crop && this.stage(t) === 4); }
  harvest(tx, ty) {
    const t = this.get(tx, ty);
    if (!t || !t.crop || this.stage(t) !== 4) return null;
    const kind = t.crop, c = CROPS[kind];
    if (c.regrow) t.age = c.days - c.regrow; else { t.crop = null; t.age = 0; }
    return kind;
  }
  newDay() {
    for (const [k, t] of this.tiles) {
      if (t.crop && t.watered) t.age++;
      if (!t.crop && !t.watered) { t.dry++; if (t.dry > 2) { this.tiles.delete(k); continue; } } else t.dry = 0;
      t.watered = false;
    }
  }
  drawSoil(ctx, cx, cy) {
    for (const t of this.tiles.values()) {
      const x = t.tx * PPM - cx, y = t.ty * PPM - cy;
      if (x < -16 || y < -16 || x > ctx.canvas.width || y > ctx.canvas.height) continue;
      ctx.fillStyle = t.watered ? '#5a3a22' : '#8a5a34'; ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = t.watered ? '#4a2e1a' : '#6e4628';
      for (let r = 3; r < 15; r += 4) ctx.fillRect(x + 2, y + r, 12, 1);
      ctx.fillStyle = t.watered ? '#7a5434' : '#a87448';
      for (let r = 2; r < 15; r += 4) ctx.fillRect(x + 2, y + r, 12, 1);
      ctx.fillStyle = t.watered ? '#3a2414' : '#5e3c22'; ctx.fillRect(x + 1, y + 15, 14, 1); ctx.fillRect(x + 15, y + 1, 1, 15);
      if (t.watered) { ctx.fillStyle = 'rgba(160,200,255,0.35)'; ctx.fillRect(x + 3, y + 3, 2, 1); ctx.fillRect(x + 10, y + 9, 2, 1); }
    }
  }
  actors(cx, cy, vw, vh) {
    const out = [];
    for (const t of this.tiles.values()) {
      if (!t.crop) continue;
      const img = this.sprites[t.crop][this.stage(t)];
      const x = t.tx * PPM + 1, y = t.ty * PPM + 15 - img.height + 2;
      if (x - cx > vw || y - cy > vh || x + 16 < cx || y + 20 < cy) continue;
      out.push({ base: t.ty * PPM + 14, drawFn: (ctx) => ctx.drawImage(img, x - cx, y - cy) });
    }
    return out;
  }
  save() { return [...this.tiles.values()]; }
  load(arr) { this.tiles.clear(); for (const t of arr || []) this.tiles.set(this.key(t.tx, t.ty), t); }
}
