// Een verdieping: botsingsrooster, vooraf getekende vloer, muren als "afgezaagde" stroken (Sims-achtig) en objecten.
import { canvas, hex, mix, rgb, shade, hash, PPM } from './pix.js';
import { paint, MAT } from './materials.js';
import { brickAt, PAL } from './art.js';

export const CELL = 2;           // rooster: 2 px = 12,5 cm
export const WALL_H = 12;        // hoogte van afgezaagde binnenmuren in px
export const C = { SOLID: 0, FLOOR: 1, WALL: 2, FURN: 3 };

export class Floor {
  constructor(wM, hM, { bg = [20, 20, 24], cap = null } = {}) {
    this.w = Math.round(wM * PPM); this.h = Math.round(hM * PPM);
    this.gw = Math.ceil(this.w / CELL); this.gh = Math.ceil(this.h / CELL);
    this.cells = new Uint8Array(this.gw * this.gh);
    this.room = new Uint8Array(this.gw * this.gh);
    this.mat = new Uint8Array(this.gw * this.gh);
    this.matNames = ['none'];
    this.decals = [];
    this.rooms = [{ name: '', wall: [150, 70, 50], brick: true }];
    this.img = new ImageData(this.w, this.h);
    this.bg = bg;
    paint(this.img, 0, 0, this.w, this.h, () => bg);
    this.capFn = cap || (() => [70, 52, 48]);
    this.entities = [];
    this.overhead = [];
    this.triggers = [];
    this.lights = [];
  }

  // --- opbouwen (alle maten in meters) ---
  _cells(x0, y0, x1, y1, fn) {
    const a = Math.max(0, Math.round(x0 * PPM / CELL)), b = Math.max(0, Math.round(y0 * PPM / CELL));
    const c = Math.min(this.gw, Math.round(x1 * PPM / CELL)), d = Math.min(this.gh, Math.round(y1 * PPM / CELL));
    for (let y = b; y < d; y++) for (let x = a; x < c; x++) fn(y * this.gw + x);
  }
  addRoom(def) { this.rooms.push(def); return this.rooms.length - 1; }
  ground(r, mat, room = 0) { // vloer + beloopbaar
    paint(this.img, r[0] * PPM, r[1] * PPM, r[2] * PPM, r[3] * PPM, MAT[mat] || mat);
    const name = typeof mat === 'string' ? mat : 'other';
    let mi = this.matNames.indexOf(name); if (mi < 0) { this.matNames.push(name); mi = this.matNames.length - 1; }
    this._cells(...r, (i) => { this.cells[i] = C.FLOOR; this.room[i] = room; this.mat[i] = mi; });
  }
  // organisch gevormd vlak: inside(xm, ym) bepaalt per pixel/cel of het erbij hoort
  area(r, mat, inside, { walk = true, room = 0 } = {}) {
    const fn = MAT[mat] || mat, name = typeof mat === 'string' ? mat : 'other', d = this.img.data;
    let mi = this.matNames.indexOf(name); if (mi < 0) { this.matNames.push(name); mi = this.matNames.length - 1; }
    for (let y = Math.round(r[1] * PPM); y < Math.round(r[3] * PPM); y++) for (let x = Math.round(r[0] * PPM); x < Math.round(r[2] * PPM); x++) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || !inside((x + 0.5) / PPM, (y + 0.5) / PPM, x, y)) continue;
      const c = fn(x, y), i = (y * this.w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
      if (x % CELL === 0 && y % CELL === 0) { const k = (y / CELL) * this.gw + x / CELL; if (walk) this.cells[k] = C.FLOOR; this.room[k] = room; this.mat[k] = mi; }
    }
  }
  matAt(px, py) {
    const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
    if (gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh) return 'none';
    return this.matNames[this.mat[gy * this.gw + gx]];
  }
  paintOnly(r, mat) { paint(this.img, r[0] * PPM, r[1] * PPM, r[2] * PPM, r[3] * PPM, MAT[mat] || mat); }
  set(r, type) { this._cells(...r, (i) => { this.cells[i] = type; }); }
  wall(r) { this.set(r, C.WALL); }
  block(r) { this.set(r, C.FURN); }

  // sprite: bovenkant-links in wereldpixels, base = sorteerlijn (voeten)
  add(img, xM, yM, { base = null, group = null, solid = null, ax = 0.5, oy = 0, alpha = 1, update = null, z = 0 } = {}) {
    // xM,yM = voetpunt van het object (midden onder) in meters
    const x = Math.round(xM * PPM - img.width * ax), y = Math.round(yM * PPM - img.height + oy);
    const e = { img, x, y, base: base != null ? base * PPM : yM * PPM, group, alpha, update, z };
    if (solid) this.block(solid);
    this.entities.push(e);
    return e;
  }
  addOverhead(img, xM, yM, opts = {}) { const e = this.add(img, xM, yM, opts); this.entities.pop(); this.overhead.push(e); return e; }

  isWalk(px, py) {
    const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
    if (gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh) return false;
    return this.cells[gy * this.gw + gx] === C.FLOOR;
  }
  roomAt(px, py) {
    const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
    if (gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh) return 0;
    return this.room[gy * this.gw + gx];
  }

  // --- bakken ---
  bake() {
    const { gw, gh, cells } = this;
    const d = this.img.data, W = this.w;
    const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh) ? C.SOLID : cells[y * gw + x];
    // zachte schaduw op de vloer langs muren (vooral aan de noordkant, de muur werpt schaduw naar beneden)
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const t = cells[gy * gw + gx];
      if (t !== C.FLOOR && t !== C.FURN) continue;
      if (this.room[gy * gw + gx] === 0) continue; // buiten: geen
      let k = 0;
      if (at(gx, gy - 1) === C.WALL) k = 0.3; else if (at(gx, gy - 2) === C.WALL) k = 0.16;
      if (at(gx - 1, gy) === C.WALL || at(gx + 1, gy) === C.WALL) k = Math.max(k, 0.14);
      if (!k) continue;
      for (let y = gy * CELL; y < gy * CELL + CELL && y < this.h; y++) for (let x = gx * CELL; x < gx * CELL + CELL && x < W; x++) {
        const i = (y * W + x) * 4;
        d[i] *= 1 - k; d[i + 1] *= 1 - k; d[i + 2] *= 1 - k * 0.8;
      }
    }
    this.groundCanvas = canvas(this.w, this.h);
    const gctx = this.groundCanvas.getContext('2d');
    gctx.putImageData(this.img, 0, 0);
    for (const dc of this.decals) gctx.drawImage(dc.img, dc.x, dc.y);
    this.img = null;
    this._bakeWalls(at);
  }

  _bakeWalls(at) {
    const { gw, gh } = this;
    this.strips = [];
    const H = WALL_H;
    for (let r0 = 0; r0 < gh; r0 += 2) {
      let has = false, minX = 1e9, maxX = -1;
      for (let gy = r0; gy < r0 + 2 && gy < gh; gy++) for (let gx = 0; gx < gw; gx++) if (at(gx, gy) === C.WALL) { has = true; minX = Math.min(minX, gx); maxX = Math.max(maxX, gx); }
      if (!has) continue;
      const x0 = minX * CELL, w = (maxX - minX + 1) * CELL, top = r0 * CELL - H, hh = 2 * CELL + H;
      const cv = canvas(w, hh), ctx = cv.getContext('2d');
      const img = ctx.createImageData(w, hh), dd = img.data;
      const put = (x, y, c) => { // x,y wereld
        const lx = x - x0, ly = y - top; if (lx < 0 || ly < 0 || lx >= w || ly >= hh) return;
        const i = (ly * w + lx) * 4; dd[i] = c[0]; dd[i + 1] = c[1]; dd[i + 2] = c[2]; dd[i + 3] = 255;
      };
      for (let gy = r0; gy < r0 + 2 && gy < gh; gy++) for (let gx = minX; gx <= maxX; gx++) {
        if (at(gx, gy) !== C.WALL) continue;
        const wx = gx * CELL, wy = gy * CELL;
        // dak/kap van de muur (opgeschoven met de hoogte)
        const edgeN = at(gx, gy - 1) !== C.WALL, edgeW = at(gx - 1, gy) !== C.WALL, edgeE = at(gx + 1, gy) !== C.WALL;
        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
          let c = this.capFn(wx + x, wy + y);
          if ((edgeN && y === 0) || (edgeW && x === 0)) c = shade(c, 0.25);
          if (edgeE && x === CELL - 1) c = shade(c, -0.25);
          put(wx + x, wy + y - H, c);
        }
        // zuidgevel van de muur zichtbaar als eronder geen muur zit
        if (at(gx, gy + 1) !== C.WALL) {
          const below = this.room[Math.min(gh - 1, gy + 1) * gw + gx];
          const room = this.rooms[below] || this.rooms[0];
          for (let y = 0; y < H; y++) for (let x = 0; x < CELL; x++) {
            const X = wx + x, Y = wy + CELL - H + y;
            let c;
            if (room.brick) {
              c = brickAt(X, Y, PAL.yellowBrick, '#dcc596', 1);
            } else {
              c = hex(room.wall);
              if (room.wains && y > H * 0.45) c = (X % 4 === 0) ? shade([238, 236, 230], -0.1) : [238, 236, 230];
              c = shade(c, -0.12 * (y / H) + 0.06);
            }
            if (y === 0) c = shade(c, 0.2);
            if (y >= H - 2) c = room.brick ? [104, 74, 58] : shade(room.skirt || [240, 238, 232], -0.15 * (y - H + 3));
            if (edgeW && x === 0) c = shade(c, 0.12);
            if (edgeE && x === CELL - 1) c = shade(c, -0.18);
            put(X, Y, c);
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      this.strips.push({ img: cv, x: x0, y: top, base: (r0 + 2) * CELL - 0.5, group: 'walls', alpha: 1 });
    }
  }

  // Tekent een zichtbaar venster (cx,cy = linksboven, vw,vh) in wereldpixels
  draw(ctx, cx, cy, vw, vh, actors, alphaFor) {
    ctx.drawImage(this.groundCanvas, cx, cy, vw, vh, 0, 0, vw, vh);
    if (this.shadowCanvas) ctx.drawImage(this.shadowCanvas, cx, cy, vw, vh, 0, 0, vw, vh);
    if (this.drawUnder) this.drawUnder(ctx, cx, cy, vw, vh);
    if (this.sunCanvas && this.sunK > 0.02) { ctx.globalAlpha = this.sunK; ctx.drawImage(this.sunCanvas, cx, cy, vw, vh, 0, 0, vw, vh); ctx.globalAlpha = 1; }
    const list = [];
    const inView = (e) => e.x < cx + vw && e.x + e.img.width > cx && e.y < cy + vh && e.y + e.img.height > cy;
    for (const e of this.entities) if (inView(e)) list.push(e);
    for (const e of this.strips) if (inView(e)) list.push(e);
    for (const a of actors) list.push(a);
    list.sort((a, b) => (a.base - b.base) || (a.z - b.z || 0));
    for (const e of list) {
      if (e.drawFn) { e.drawFn(ctx, cx, cy); continue; }
      const al = (alphaFor ? alphaFor(e.group) : 1) * e.alpha;
      if (al <= 0.01) continue;
      ctx.globalAlpha = al;
      ctx.drawImage(e.img, Math.round(e.x + (e.dx || 0) - cx), Math.round(e.y + (e.dy || 0) - cy));
    }
    ctx.globalAlpha = 1;
    for (const e of this.overhead) {
      if (!inView(e)) continue;
      const al = (alphaFor ? alphaFor(e.group) : 1) * e.alpha;
      if (al <= 0.01) continue;
      ctx.globalAlpha = al;
      ctx.drawImage(e.img, Math.round(e.x + (e.dx || 0) - cx), Math.round(e.y + (e.dy || 0) - cy));
    }
    ctx.globalAlpha = 1;
  }
}

export { rgb };
