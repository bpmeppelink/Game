// LEVEL 2 — "Het nieuwe huis". Pixel-art, van bovenaf, in de geest van een rustige boerderij-game.
// Begint met verblindend zonlicht dat wegtrekt; je wordt wakker op het gras in de tuin van je nieuwe huis.
import { PPM, canvas } from './pix.js';
import { Floor, CELL } from './world.js';
import { buildGarden, HX, HY, HW, HD, WORLD_W, WORLD_H } from './garden.js';
import { buildGround, buildAttic } from './house.js';
import { charSheet, butterflyFrames, birdFrames } from './sprites.js';
import { Sound } from './sound.js';

const SPEED = 2.4 * PPM;   // px per seconde
const STEP_MAT = { grass: 'grass', gravel: 'gravel', oak: 'wood', oakPale: 'wood', pine: 'wood', other: 'wood', terracotta: 'tile', whiteTile: 'tile', greyTile: 'tile' };

export class Level2 {
  constructor(input) {
    this.input = input;
    this.t = 0;
    this.floorIdx = 0;
    this.insideK = 0;
    this.phase = 'white';
    this.phaseT = 0;
    this.fade = 0;            // zwart overgangsscherm (trap)
  }

  build() {
    const f0 = new Floor(WORLD_W, WORLD_H, { bg: [60, 100, 50] });
    buildGarden(f0);
    buildGround(f0);
    f0.bake();
    const f1 = new Floor(WORLD_W, WORLD_H, { bg: [18, 16, 20], cap: (x, y) => { const b = (x + 3) % 22; return b < 4 ? [70, 50, 38] : [214, 208, 196]; } });
    buildAttic(f1);
    f1.bake();
    this.floors = [f0, f1];
    this.sheet = charSheet();
    this.player = { x: (9.2) * PPM, y: (24.2) * PPM, dir: 'down', frame: 0, animT: 0, moving: false, stepT: 0 };
    this.cam = { x: 0, y: 0 };
    // vlinders en vogeltjes
    const bf = butterflyFrames(), bf2 = butterflyFrames('#f2d060', '#8a5a20');
    this.critters = [];
    for (let i = 0; i < 4; i++) this.critters.push({ kind: 'fly', frames: i % 2 ? bf2 : bf, x: (6 + i * 2.5) * PPM, y: (21 + (i % 3) * 3) * PPM, tx: 0, ty: 0, t: Math.random() * 5 });
    const bd = birdFrames();
    for (let i = 0; i < 3; i++) this.critters.push({ kind: 'bird', frames: bd, x: (7 + i * 1.6) * PPM, y: (26 + (i % 2)) * PPM, hop: 0, flee: 0, t: Math.random() * 3, home: [(7 + i * 1.6) * PPM, (26 + (i % 2)) * PPM] });

    // canvas
    this.cv = canvas(10, 10);
    this.cv.id = 'pix';
    Object.assign(this.cv.style, { position: 'fixed', left: '0', top: '0', zIndex: '2', imageRendering: 'pixelated', touchAction: 'none' });
    this.ctx = this.cv.getContext('2d');
    this.ui = document.createElement('div');
    this.ui.id = 'l2ui';
    this.ui.innerHTML = `<div id="l2room"></div><div id="l2msg"></div><div id="l2fade"></div>`;
    const st = document.createElement('style');
    st.textContent = `
      #l2ui { position: fixed; inset: 0; z-index: 12; pointer-events: none; font-family: 'Courier New', monospace; }
      #l2room { position: absolute; left: 3vw; top: 4vh; padding: 0.5vh 1.4vh; background: #f4e8c8; color: #4a3020; border: 3px solid #8a5a30; border-radius: 4px;
        font-weight: bold; font-size: clamp(14px, 4.4vh, 22px); box-shadow: 0 3px 0 #5a3a20; opacity: 0; transition: opacity 0.5s; letter-spacing: 0.04em; }
      #l2room.show { opacity: 1; }
      #l2msg { position: absolute; left: 50%; bottom: 8vh; transform: translateX(-50%); max-width: 76vw; padding: 1.4vh 2.4vh; background: rgba(250,242,220,0.96); color: #3e2a1a;
        border: 3px solid #8a5a30; border-radius: 6px; box-shadow: 0 4px 0 #5a3a20; font-size: clamp(15px, 4.8vh, 24px); line-height: 1.35; text-align: center; opacity: 0; transition: opacity 0.8s; white-space: pre-line; }
      #l2msg.show { opacity: 1; }
      #l2fade { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity 0.35s; }
    `;
    document.head.appendChild(st);
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
  }

  mount(container) {
    container.appendChild(this.cv);
    document.body.appendChild(this.ui);
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    // ongeveer 7 meter hoog in beeld, altijd een heel getal vergroting
    const scale = Math.max(2, Math.round(H / 290));
    this.cv.width = Math.ceil(W / scale); this.cv.height = Math.ceil(H / scale);
    this.cv.style.width = `${(this.cv.width * scale) / dpr}px`;
    this.cv.style.height = `${(this.cv.height * scale) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.vw = this.cv.width; this.vh = this.cv.height;
    this._grade = null;
  }

  start(sound) {
    this.sound = sound || new Sound();
    this.sound.resume();
    this.sound.ring(7.5);
    this.sound.startWind();
    this.phase = 'white'; this.phaseT = 0;
    this.input.onTap = () => this.onTap();
    this._snapCam();
  }

  onTap() {
    if (this.phase === 'awake') this._getUp();
  }

  msg(text, sec = 0) {
    const el = document.getElementById('l2msg');
    el.textContent = text; el.classList.add('show');
    clearTimeout(this._msgT);
    if (sec) this._msgT = setTimeout(() => el.classList.remove('show'), sec * 1000);
  }
  hideMsg() { document.getElementById('l2msg').classList.remove('show'); }
  roomLabel(name) {
    const el = document.getElementById('l2room');
    if (!name) { el.classList.remove('show'); return; }
    el.textContent = name; el.classList.add('show');
    clearTimeout(this._roomT); this._roomT = setTimeout(() => el.classList.remove('show'), 2600);
  }

  _getUp() {
    if (this.phase !== 'awake') return;
    this.phase = 'getup'; this.phaseT = 0; this.hideMsg();
  }

  get floor() { return this.floors[this.floorIdx]; }

  update(dt) {
    this.t += dt; this.phaseT += dt;
    const p = this.player, inp = this.input.read();
    // ---- intro ----
    if (this.phase === 'white' && this.phaseT > 7.5) { this.phase = 'waking'; this.phaseT = 0; }
    if (this.phase === 'waking' && this.phaseT > 1.2) { this.phase = 'awake'; this.phaseT = 0; this.msg('Je wordt wakker in de zonovergoten tuin\nvan je nieuwe huis.'); }
    if (this.phase === 'awake' && this.phaseT > 4) { this.msg('Beweeg om op te staan.'); }
    if (this.phase === 'awake' && (Math.abs(inp.mx) > 0.3 || Math.abs(inp.my) > 0.3) && this.phaseT > 1) this._getUp();
    if (this.phase === 'getup' && this.phaseT > 0.6) { this.phase = 'play'; this.phaseT = 0; this.msg('Kijk eens rond. Het huis staat open.', 4); }

    // ---- lopen ----
    p.moving = false;
    if (this.phase === 'play' && !this._switching) {
      let mx = inp.mx, my = -inp.my;
      const len = Math.hypot(mx, my);
      if (len > 0.15) {
        if (len > 1) { mx /= len; my /= len; }
        const sp = SPEED * Math.min(1, len * 1.2);
        this._move(mx * sp * dt, 0); this._move(0, my * sp * dt);
        p.moving = true;
        if (Math.abs(mx) > Math.abs(my)) p.dir = mx > 0 ? 'right' : 'left'; else p.dir = my > 0 ? 'down' : 'up';
        p.animT += dt * (6 + sp / PPM);
        p.frame = Math.floor(p.animT) % 4;
        const prevStep = p.stepT; p.stepT += dt * (6 + sp / PPM) / 2;
        if (Math.floor(p.stepT) !== Math.floor(prevStep)) this.sound && this.sound.step(STEP_MAT[this.floor.matAt(p.x, p.y)] || 'stone');
      } else { p.frame = 0; p.animT = 0; }
      this._triggers();
    }

    // ---- binnen / buiten ----
    const inHouse = this.floorIdx === 1 || (p.x > HX * PPM && p.x < (HX + HW) * PPM && p.y > HY * PPM && p.y < (HY + HD) * PPM - 3);
    this.insideK += ((inHouse ? 1 : 0) - this.insideK) * Math.min(1, dt * 5);
    const room = this.floor.rooms[this.floor.roomAt(p.x, p.y)];
    const rname = inHouse && room ? room.name : (this.phase === 'play' ? 'Tuin' : '');
    if (rname !== this._room) { this._room = rname; if (this.phase === 'play' && rname) this.roomLabel(rname); }
    if (this.sound) { this.sound.update(dt, inHouse ? 1 : 0); this.sound.attic = this.floorIdx === 1; }

    // ---- dieren ----
    for (const c of this.critters) {
      c.t += dt;
      if (c.kind === 'fly') {
        if (!c.tx || Math.hypot(c.tx - c.x, c.ty - c.y) < 4) { c.tx = (5.6 + Math.random() * 10.5) * PPM; c.ty = (17 + Math.random() * 13) * PPM; }
        const a = Math.atan2(c.ty - c.y, c.tx - c.x);
        c.x += Math.cos(a) * 18 * dt + Math.sin(c.t * 7) * 0.4; c.y += Math.sin(a) * 18 * dt + Math.cos(c.t * 9) * 0.5;
      } else {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < 1.6 * PPM && this.phase === 'play' && c.flee <= 0) { c.flee = 4 + Math.random() * 3; c.vx = (c.x - p.x) / d * 90; c.vy = -60 - Math.random() * 30; this.sound && Math.random() < 0.7 && this.sound.chirp(); }
        if (c.flee > 0) { c.flee -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy -= 10 * dt; if (c.flee <= 0) { c.x = c.home[0] + (Math.random() - 0.5) * 60; c.y = c.home[1]; } }
        else if (Math.sin(c.t * 2.3 + c.home[0]) > 0.96) { c.hop = 0.15; c.x += (Math.random() - 0.5) * 6; }
        if (c.hop > 0) c.hop -= dt;
      }
    }

    // ---- camera ----
    const tx = p.x - this.vw / 2, ty = p.y - 28 - this.vh / 2;
    const k = Math.min(1, dt * 6);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this._clampCam();
  }

  _snapCam() { const p = this.player; this.cam.x = p.x - this.vw / 2; this.cam.y = p.y - 28 - this.vh / 2; this._clampCam(); }
  _clampCam() {
    const f = this.floor;
    if (this.floorIdx === 1) { // zolder: houd het huis in beeld
      const x0 = HX * PPM - 40, x1 = (HX + HW) * PPM + 40, y0 = HY * PPM - 40, y1 = (HY + HD) * PPM + 40;
      this.cam.x = this.vw > x1 - x0 ? (x0 + x1) / 2 - this.vw / 2 : Math.max(x0, Math.min(x1 - this.vw, this.cam.x));
      this.cam.y = this.vh > y1 - y0 ? (y0 + y1) / 2 - this.vh / 2 : Math.max(y0, Math.min(y1 - this.vh, this.cam.y));
      return;
    }
    this.cam.x = Math.max(0, Math.min(f.w - this.vw, this.cam.x));
    this.cam.y = Math.max(-60, Math.min(f.h - this.vh, this.cam.y));
  }

  _move(dx, dy) {
    const p = this.player, f = this.floor;
    const nx = p.x + dx, ny = p.y + dy;
    const ok = (x, y) => f.isWalk(x - 7, y - 5) && f.isWalk(x + 7, y - 5) && f.isWalk(x - 7, y) && f.isWalk(x + 7, y) && f.isWalk(x, y - 5) && f.isWalk(x, y);
    if (ok(nx, ny)) { p.x = nx; p.y = ny; return; }
    // langs hoekjes glijden
    if (dx !== 0) for (const s of [-2, 2, -4, 4]) if (ok(nx, ny + s)) { p.x = nx; p.y = ny + s * 0.5; return; }
    if (dy !== 0) for (const s of [-2, 2, -4, 4]) if (ok(nx + s, ny)) { p.x = nx + s * 0.5; p.y = ny; return; }
  }

  _triggers() {
    const p = this.player, lx = p.x / PPM - HX, ly = p.y / PPM - HY;
    if (this.floorIdx === 0 && lx > 3.3 && lx < 4.09 && ly > 7.7 && ly < 8.9 && p.dir === 'up') this._switchFloor(1, 3.7, 6.85, 'up');
    else if (this.floorIdx === 1 && lx > 2.6 && lx < 4.2 && ly > 6.98 && p.dir === 'down') this._switchFloor(0, 3.66, 9.9, 'down');
  }

  _switchFloor(idx, lx, ly, dir) {
    this._switching = true;
    const fade = document.getElementById('l2fade');
    fade.style.opacity = '1';
    for (let i = 0; i < 5; i++) setTimeout(() => this.sound && this.sound.step('wood'), i * 110);
    setTimeout(() => {
      this.floorIdx = idx;
      this.player.x = (HX + lx) * PPM; this.player.y = (HY + ly) * PPM; this.player.dir = dir;
      this._snapCam();
      fade.style.opacity = '0';
      this._room = null;
      setTimeout(() => { this._switching = false; }, 250);
    }, 420);
  }

  // ---------------- tekenen ----------------
  render() {
    const ctx = this.ctx, f = this.floor, p = this.player;
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    ctx.fillStyle = this.floorIdx === 1 ? '#121014' : '#3c6a34';
    ctx.fillRect(0, 0, this.vw, this.vh);
    // zwaaiende perenboom
    for (const e of f.entities) if (e.sway) e.dx = Math.round(Math.sin(this.t * 0.9) * 0.8);
    // dak van veranda en pergola doorzichtig als je eronder staat
    for (const e of f.overhead) {
      if (e.zone) { const z = e.zone, under = p.x > z[0] * PPM && p.x < z[2] * PPM && p.y > z[1] * PPM && p.y < z[3] * PPM; e.alpha += ((under ? 0.18 : 1) - e.alpha) * 0.15; }
      if (e.group === 'pergola') { const under = p.x > 5.3 * PPM && p.x < 10.8 * PPM && p.y > 29.6 * PPM && p.y < 35.2 * PPM; e.alpha += ((under ? 0.55 : 1) - e.alpha) * 0.15; }
    }
    const ik = this.insideK;
    const alphaFor = (g) => g === 'roof' ? 1 - ik : (g === 'in' || g === 'walls') ? (this.floorIdx === 1 ? 1 : ik) : 1;

    const actors = [];
    // speler
    const ph = this.phase;
    let img = this.sheet[p.dir][p.frame], ox = 17, oy = 57;
    if (ph === 'white' || ph === 'waking') { img = this.sheet.lie; ox = 29; oy = 26; }
    else if (ph === 'awake') { img = this.sheet.lieOpen; ox = 29; oy = 26; }
    else if (ph === 'getup') { const up = this.phaseT >= 0.3; img = up ? this.sheet.down[0] : this.sheet.lieOpen; ox = up ? 17 : 29; oy = up ? 57 : 26 + Math.round(this.phaseT * 30); }
    actors.push({ base: p.y, drawFn: (c) => {
      c.globalAlpha = 0.28; c.fillStyle = '#1a2a14';
      c.beginPath(); c.ellipse(Math.round(p.x - cx), Math.round(p.y - cy), 11, 4, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      c.drawImage(img, Math.round(p.x - ox - cx), Math.round(p.y - oy - cy));
    } });
    if (this.floorIdx === 0) for (const cr of this.critters) {
      if (cr.kind === 'fly') actors.push({ base: cr.y + 30, drawFn: (c) => c.drawImage(cr.frames[Math.floor(cr.t * 10) % 2], Math.round(cr.x - cx), Math.round(cr.y - cy - 12)) });
      else actors.push({ base: cr.y, drawFn: (c) => c.drawImage(cr.frames[cr.flee > 0 ? 1 + (Math.floor(cr.t * 14) % 2) : 0], Math.round(cr.x - cx - 4), Math.round(cr.y - cy - 7 - (cr.hop > 0 ? 2 : 0))) });
    }
    f.draw(ctx, cx, cy, this.vw, this.vh, actors, alphaFor);
    this._light(ctx);
  }

  _light(ctx) {
    const W = this.vw, H = this.vh;
    if (this.floorIdx === 0) {
      // warm zomerlicht
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,214,140,0.35)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen';
      if (!this._grade || this._grade.w !== W) {
        const g = ctx.createRadialGradient(W * 0.1, -H * 0.2, 0, W * 0.1, -H * 0.2, W * 0.9);
        g.addColorStop(0, 'rgba(255,236,180,0.35)'); g.addColorStop(1, 'rgba(255,236,180,0)');
        this._grade = { w: W, g };
      }
      ctx.fillStyle = this._grade.g; ctx.fillRect(0, 0, W, H);
      // zachte lichtbundels
      ctx.globalAlpha = 0.05 + Math.sin(this.t * 0.4) * 0.015;
      ctx.fillStyle = '#fff6d8';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 137 + this.t * 3) % (W + 200)) - 100;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 40, 0); ctx.lineTo(x - 60, H); ctx.lineTo(x - 120, H); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,200,140,0.3)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    // ---- intro: verblindend wit dat wegtrekt, en oogleden ----
    const ph = this.phase, t = this.phaseT;
    let white = 0, lid = 0;
    if (ph === 'white') {
      white = t < 2.5 ? 1 : Math.max(0, 1 - (t - 2.5) / 5) ** 1.5;
      // knipperen: ogen gaan even dicht en open terwijl het licht wegtrekt
      const blinks = [[3.2, 0.5], [5.0, 0.35], [6.6, 0.25]];
      for (const [s, d] of blinks) { const u = (t - s) / d; if (u > 0 && u < 1) lid = Math.max(lid, Math.sin(u * Math.PI)); }
      lid = Math.max(lid, t < 2.8 ? 0 : 0);
    } else if (ph === 'waking') { white = 0; }
    if (white > 0) {
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, W * 0.75);
      g.addColorStop(0, `rgba(255,255,250,${white})`); g.addColorStop(1, `rgba(255,248,220,${white * 0.85})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(255,255,252,${Math.min(1, white * 1.1)})`; ctx.fillRect(0, 0, W, H);
    }
    if (lid > 0) {
      const h = Math.round(lid * H * 0.52);
      ctx.fillStyle = '#1a0c08';
      ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
      ctx.fillStyle = 'rgba(120,40,20,0.5)'; ctx.fillRect(0, h, W, 2); ctx.fillRect(0, H - h - 2, W, 2);
    }
  }
}

export { CELL };
