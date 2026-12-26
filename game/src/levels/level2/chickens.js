// Twee kippen met een klein hok en een ren in de border rechts. Ze scharrelen overdag door de tuin.
import { makeSprite, PPM } from './pix.js';
import { fillPoly, tileAt, wood } from './art.js';

export const RUN = [18.7, 31.3, 21.4, 34.9];      // ren (m), in de border rechts
export const GATE = [32.8, 34.0];                  // opening aan de gazonkant (y)
export const COOP = { x: 20.4, y: 32.9 };          // voetpunt van het hok
export const FEEDER = { x: 20.6, y: 34.4 };

function hen(frame, color) {
  return makeSprite(10, 10, (p) => {
    const w = color, wd = color === '#f4f0e6' ? '#c8c0b0' : '#8a4a20';
    if (frame === 2) { // pikken
      p.rect(2, 4, 6, 4, w); p.rect(1, 5, 2, 2, wd); p.rect(7, 6, 2, 3, w); p.px(9, 8, '#f0a020'); p.px(8, 5, '#e02020'); p.px(8, 7, '#111');
    } else {
      p.rect(1, 3, 7, 5, w); p.rect(0, 2, 2, 3, wd); p.rect(2, 4, 4, 2, wd);
      p.rect(6, 0, 3, 4, w); p.px(9, 2, '#f0a020'); p.px(7, 0, '#e02020'); p.px(8, 0, '#e02020'); p.px(7, 1, '#111'); p.px(8, 3, '#e02020');
    }
    const lf = frame === 1 ? 1 : 0;
    p.rect(3, 8, 1, 2 - lf, '#f0a020'); p.rect(6, 8, 1, 1 + lf, '#f0a020');
  });
}
function coopSprite(eggs) {
  return makeSprite(28, 34, (p) => {
    for (const x of [3, 21]) { p.rect(x, 24, 3, 10, '#8a6240'); p.rect(x, 24, 1, 10, '#b08458'); }
    wood(p, 1, 11, 26, 15, '#c79660', { vertical: true, plank: 4 });
    fillPoly(p, [[-1, 13], [14, 0], [29, 13], [29, 16], [14, 4], [-1, 16]], (x, y) => tileAt(x, y + 2, 0.5, 4));
    fillPoly(p, [[3, 13], [14, 4], [25, 13]], (x, y) => (x % 4 === 0 ? [142, 100, 62] : [186, 138, 88]));
    p.rect(9, 15, 10, 11, '#2a1a14'); p.rect(8, 14, 12, 1, '#efe4cc'); p.rect(8, 14, 1, 12, '#efe4cc'); p.rect(19, 14, 1, 12, '#efe4cc');
    p.rect(9, 23, 10, 3, '#d8b860'); p.rect(10, 22, 7, 1, '#f0d888');
    if (eggs) { p.rect(11, 20, 3, 3, '#fff8e8'); p.rect(15, 21, 3, 2, '#f0dcc0'); }
    for (let i = 0; i < 8; i++) { p.rect(12 + i, 26 + i, 5, 1, i % 2 ? '#a87a48' : '#d8a870'); }
  });
}
function feederSprite(full) {
  return makeSprite(12, 6, (p) => { p.rect(0, 1, 12, 5, '#8a8e92'); p.rect(0, 1, 12, 1, '#c0c4c8'); p.rect(1, 2, 10, 2, full ? '#e8c860' : '#4a4c50'); if (full) { p.px(3, 2, '#c8a030'); p.px(7, 3, '#c8a030'); } });
}
function wireH(wM) { const w = Math.round(wM * PPM); return makeSprite(w, 8, (p) => { for (let x = 0; x < w; x += 8) p.rect(x, 0, 1, 8, '#8a6a48'); p.rect(0, 1, w, 1, '#d8dcd8'); for (let x = 0; x < w; x += 2) p.px(x, 3 + (x % 4 ? 1 : 0), '#b8bcb8'); p.rect(0, 6, w, 1, '#d8dcd8'); }, { outline: false }); }
function wireV(hM) { const h = Math.round(hM * PPM); return makeSprite(2, h + 8, (p) => { p.rect(0, 0, 1, h + 8, '#c8ccc8'); for (let y = 0; y < h + 8; y += 8) p.rect(0, y, 2, 2, '#8a6a48'); }, { outline: false }); }

export class Chickens {
  constructor(floor, names = ['Henny', 'Kakel']) {
    this.f = floor;
    this.frames = { wit: [0, 1, 2].map((i) => hen(i, '#f4f0e6')), bruin: [0, 1, 2].map((i) => hen(i, '#b86a30')) };
    this.coopImgs = [coopSprite(false), coopSprite(true)];
    this.feederImgs = [feederSprite(false), feederSprite(true)];
    this.list = names.map((n, i) => ({ name: n, color: i ? 'bruin' : 'wit', x: (19.3 + i * 0.6) * PPM, y: (33.3 + i * 0.8) * PPM, tx: 0, ty: 0, wait: Math.random() * 2, t: Math.random() * 5, flip: false, peck: 0, alive: true, petted: false }));
    // hok, voerbak, gaas
    this.coopE = floor.add(this.coopImgs[0], COOP.x, COOP.y, { solid: [COOP.x - 0.75, COOP.y - 0.6, COOP.x + 0.75, COOP.y] });
    this.feederE = floor.add(this.feederImgs[0], FEEDER.x, FEEDER.y, { solid: [FEEDER.x - 0.35, FEEDER.y - 0.25, FEEDER.x + 0.35, FEEDER.y] });
    const [x0, y0, x1, y1] = RUN;
    floor.add(wireH(x1 - x0), (x0 + x1) / 2, y0 + 0.05, { base: y0 + 0.05 });
    floor.add(wireH(x1 - x0), (x0 + x1) / 2, y1 + 0.05, { base: y1 + 0.05 });
    floor.add(wireV(GATE[0] - y0), x0, GATE[0] + 0.05, { base: GATE[0] });
    floor.add(wireV(y1 - GATE[1]), x0, y1 + 0.05, { base: y1 });
    floor.block([x0, y0 - 0.06, x1, y0 + 0.06]); floor.block([x0, y1 - 0.06, x1 + 0.06, y1 + 0.06]);
    floor.block([x0 - 0.06, y0, x0 + 0.06, GATE[0]]); floor.block([x0 - 0.06, GATE[1], x0 + 0.06, y1]);
  }
  setState(fed, eggs) { this.coopE.img = this.coopImgs[eggs > 0 ? 1 : 0]; this.feederE.img = this.feederImgs[fed ? 1 : 0]; }
  update(dt, player, night, fed) {
    for (const c of this.list) {
      if (!c.alive) continue;
      c.t += dt;
      if (night) { c.x += ((COOP.x + (c.color === 'wit' ? -0.3 : 0.3)) * PPM - c.x) * Math.min(1, dt * 2); c.y += ((COOP.y + 0.25) * PPM - c.y) * Math.min(1, dt * 2); c.hidden = true; continue; }
      c.hidden = false;
      if (c.peck > 0) { c.peck -= dt; continue; }
      const dp = Math.hypot(player.x - c.x, player.y - c.y);
      if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0 && Math.random() < 0.5) c.peck = 0.6 + Math.random(); continue; }
      if (!c.tx || Math.hypot(c.tx - c.x, c.ty - c.y) < 2) {
        // als er voer is blijven ze vaker in de buurt van de voerbak
        const home = fed && Math.random() < 0.4 ? [FEEDER.x, FEEDER.y - 0.3] : [14.4 + Math.random() * 5.5, 27.4 + Math.random() * 7];
        c.tx = home[0] * PPM + (Math.random() - 0.5) * 20; c.ty = home[1] * PPM + (Math.random() - 0.5) * 20;
        c.wait = 0.5 + Math.random() * 2.5; continue;
      }
      let ax = c.tx - c.x, ay = c.ty - c.y; const l = Math.hypot(ax, ay); ax /= l; ay /= l;
      if (dp < 18) { ax = (c.x - player.x) / dp; ay = (c.y - player.y) / dp; } // even opzij
      const sp = 14 * dt;
      const nx = c.x + ax * sp, ny = c.y + ay * sp;
      if (this.f.isWalk(nx, ny) && this.f.isWalk(nx - 3, ny) && this.f.isWalk(nx + 3, ny)) { c.x = nx; c.y = ny; c.flip = ax < 0; }
      else { c.tx = 0; c.wait = 0.3; }
    }
  }
  near(x, y, r = 14) { return this.list.find((c) => c.alive && !c.hidden && Math.hypot(c.x - x, c.y - y) < r); }
  actors(cx, cy) {
    return this.list.filter((c) => c.alive && !c.hidden).map((c) => ({
      base: c.y, drawFn: (ctx) => {
        const fr = this.frames[c.color][c.peck > 0 ? (Math.floor(c.t * 6) % 2 ? 2 : 0) : (c.wait > 0 ? 0 : Math.floor(c.t * 8) % 2)];
        ctx.fillStyle = 'rgba(20,30,10,0.3)'; ctx.fillRect(Math.round(c.x - cx - 4), Math.round(c.y - cy - 1), 8, 2);
        if (c.flip) { ctx.save(); ctx.translate(Math.round(c.x - cx), 0); ctx.scale(-1, 1); ctx.drawImage(fr, -6, Math.round(c.y - cy - 11)); ctx.restore(); }
        else ctx.drawImage(fr, Math.round(c.x - cx - 6), Math.round(c.y - cy - 11));
      },
    }));
  }
}
