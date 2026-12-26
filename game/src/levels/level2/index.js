// LEVEL 2 — "Het nieuwe huis". 16-bit pixel-art van bovenaf: tuinieren, kippen en klusjes in huis.
// Begint met verblindend zonlicht dat wegtrekt; je wordt wakker op het gras in de tuin van je nieuwe huis.
import { PPM, canvas, rng } from './pix.js';
import { Floor } from './world.js';
import { buildGarden, makeHouseExterior, HX, HY, HW, HD, WORLD_W, WORLD_H, KITCHEN_DOOR, LIVING_DOOR, KITCHEN_WIN, LIVING_WIN, SPOTS, BEDS } from './garden.js';
import { buildGround, buildAttic, IN, GROUND, LOFT } from './house.js';
import { charSheet, walkCycle, WALK_FRAMES, butterflyFrames, birdFrames, toolIcon, dryingRack } from './sprites.js';
import { Sound } from './sound.js';
import { Farm, CROPS, CROP_KEYS } from './farm.js';
import { ITEMS, RECIPES, DECOR, itemIcon, decorImg, boardSprite, weedSprite, amount } from './items.js';
import { Progress } from './quests.js';
import { Chickens, RUN, COOP, FEEDER } from './chickens.js';
import { Hud } from './hud.js';

const SPEED = 2 * PPM;           // px per seconde
const MIN_PER_SEC = 10 / 7;        // 10 spelminuten per 7 seconden
const SAVE_KEY = 'nieuwe-huis-save-v1';
const TUIN = 0, ZOLDER = 1, HUIS = 2;  // verdiepingen
const LAYOUT = 4;                  // indeling van tuin en huis; oudere opgeslagen spellen verhuizen mee
const STEP_MAT = { grass: 'grass', gravel: 'gravel', oak: 'wood', oakPale: 'wood', pine: 'wood', other: 'wood', terracotta: 'tile', whiteTile: 'tile', greyTile: 'tile', soil: 'grass', border: 'grass', darkwood: 'wood', bathWood: 'wood' };
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function newState() {
  return {
    day: 1, time: 9 * 60, coins: 50, energy: 100, happy: 60, water: 20,
    seeds: { wortel: 6, sla: 6, tomaat: 3, aardbei: 0, pompoen: 0 },
    bag: {}, crate: {}, farm: [], chickens: [true, true], fed: false, eggs: 0, petted: [false, false],
    chores: null, layout: LAYOUT,
    xp: 0, level: 1, quest: { i: 0, n: 0 }, orders: [], today: {}, decor: {}, wood: 0, stove: false,
  };
}

export class Level2 {
  constructor(input) {
    this.input = input;
    this.t = 0; this.floorIdx = TUIN;
    this.phase = 'white'; this.phaseT = 0;
    this.tool = 'hand'; this.seedKind = 'wortel';
    this.busy = 0; this.particles = [];
    this.state = newState();
    this.prog = new Progress(this);
  }
  get maxWater() { return this.state.level >= 3 ? 40 : 20; }

  build() {
    const f0 = new Floor(WORLD_W, WORLD_H, { bg: [64, 120, 52] });
    buildGarden(f0);
    this.chickens = new Chickens(f0);
    const [bx, by] = SPOTS.board; f0.add(boardSprite(), bx, by, { solid: [bx - 0.7, by - 0.3, bx + 0.7, by] });
    this.decor = {};
    for (const [k, d] of Object.entries(DECOR)) this.decor[k] = f0.add(decorImg(k), d.at[0], d.at[1], { base: d.base || d.at[1], alpha: 0 });
    f0.bake();
    const dark = { bg: [24, 18, 24] };
    const f1 = new Floor(LOFT.w, LOFT.h, dark), f2 = new Floor(GROUND.w, GROUND.h, dark);
    buildAttic(f1); f1.bake();
    buildGround(f2); f2.bake();
    this.floors = [f0, f1, f2];
    this.farm = new Farm(f0);
    f0.drawUnder = (ctx, cx, cy) => this.farm.drawSoil(ctx, cx, cy);
    f2.drawUnder = (ctx, cx, cy) => this._drawDust(ctx, cx, cy);
    this.sheet = charSheet();
    this.toolImgs = {}; for (const k of ['hoe', 'can', 'seeds', 'vacuum', 'sponge', 'hand']) this.toolImgs[k] = toolIcon(k);
    this.prodImgs = {}; for (const k of Object.keys(ITEMS)) this.prodImgs[k] = itemIcon(k);
    this.weedImg = weedSprite();
    this.rackImgs = [dryingRack(false), dryingRack(true)];
    this.player = { x: SPOTS.start[0] * PPM, y: SPOTS.start[1] * PPM, dir: 'down', u: 0.25, wx: 0, moving: false, carry: null };
    this.cam = { x: 0, y: 0 };
    const bf = butterflyFrames(), bf2 = butterflyFrames('#f8d860', '#8a5a20');
    this.critters = [];
    for (let i = 0; i < 3; i++) this.critters.push({ kind: 'fly', frames: i % 2 ? bf2 : bf, x: (11 + i * 3) * PPM, y: (27 + i * 3) * PPM, tx: 0, ty: 0, t: Math.random() * 5 });
    const bd = birdFrames();
    for (let i = 0; i < 2; i++) this.critters.push({ kind: 'bird', frames: bd, x: (15 + i * 1.6) * PPM, y: 32.5 * PPM, hop: 0, flee: 0, t: Math.random() * 3, home: [(15 + i * 1.6) * PPM, 32.5 * PPM] });

    this.cv = canvas(10, 10); this.cv.id = 'pix';
    Object.assign(this.cv.style, { position: 'fixed', left: '0', top: '0', zIndex: '2', imageRendering: 'pixelated', touchAction: 'none' });
    this.ctx = this.cv.getContext('2d');
    this.hud = new Hud(this);
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
  }

  mount(container) { container.appendChild(this.cv); this.hud.mount(); this.resize(); }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    // ongeveer 13 m hoog in beeld (gevel, terras en gazon tegelijk), maar nooit breder dan de wereld; binnen een stap dichterbij
    this.S = Math.max(2, Math.round(H / 215), Math.ceil(W / ((WORLD_W - 1) * PPM))) + (this.indoors ? 1 : 0);
    // het canvas heeft de volle schermresolutie: de tekening blijft pixel-art, maar schuiven gaat per schermpixel en dus vloeiend
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.cv.style.width = `${W / dpr}px`; this.cv.style.height = `${H / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.vw = Math.ceil(W / this.S) + 1; this.vh = Math.ceil(H / this.S) + 1;
  }

  // fresh = nieuw spel (na level 1); anders verder met een opgeslagen spel als dat er is
  start({ fresh = true } = {}) {
    this.sound = new Sound(); this.sound.resume();
    const saved = !fresh && this._load();
    if (saved) {
      this.phase = 'play'; this.hud.setPlaying(true);
      this._placeInBed();
      this.hud.msg(`Goedemorgen! Dag ${this.state.day}.`, 3);
      if (this.prog.quest) this.hud.say(`${this.prog.quest.who}: ${this.prog.quest.text}`);
    } else {
      this.state = newState();
      this._newDayChores(true);
      this.sound.ring(7.5);
      this.phase = 'white'; this.phaseT = 0;
    }
    this.sound.startWind();
    this.input.onTap = () => { if (this.phase === 'awake') this._getUp(); };
    this._applyVisuals();
    this._snapCam();
  }

  get floor() { return this.floors[this.floorIdx]; }

  // ================= opslaan =================
  _save() {
    const s = this.state; s.farm = this.farm.save();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* geen opslag */ }
  }
  _load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
      const s = JSON.parse(raw); if (!s || !s.day) return false;
      this.state = Object.assign(newState(), s);
      this.farm.load(s.farm);
      if (s.layout !== LAYOUT) this._moveIn(s.layout);
      if (this.state.chores && !this.state.chores.weeds) this.state.chores.weeds = this._makeWeeds(4, this.state.day);
      if (!this.state.orders.length) this.prog.fillBoard(rng(this.state.day * 313 + 7));
      return true;
    } catch { return false; }
  }
  // opgeslagen spel van voor de nieuwe indeling: gewassen naar vrije plekken in de bakken en het gazon, stof opnieuw verdeeld
  _moveIn(from) {
    const old = this.farm.save(), spots = [];
    for (const [x, y] of BEDS) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) spots.push([x + k, y + j]);
    const [x0, y0, x1, y1] = SPOTS.lawn;
    for (let y = Math.ceil(y0); y < y1; y++) for (let x = Math.ceil(x0); x < x1; x++) if (this.farm.farmable(x, y)) spots.push([x, y]);
    if (from !== 3) this.farm.load([...old].sort((a, b) => (b.crop ? 1 : 0) - (a.crop ? 1 : 0)).slice(0, spots.length).map((t, i) => ({ ...t, tx: spots[i][0], ty: spots[i][1] })));
    const c = this.state.chores;
    if (c && c.dust) { c.dust = this._makeDust(c.dust.length, this.state.day); c.dust0 = c.dust.length; } // zelfde hoeveelheid stof, nieuwe plekken
    if (c && c.plants) c.plants = c.plants.filter((i) => i < this.floors[HUIS].props.plants.length + this.floors[ZOLDER].props.plants.length);
    this.state.layout = LAYOUT;
  }
  resetSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } location.href = location.pathname + '?level=2'; }

  // ================= dag / klusjes =================
  _makeDust(n, day) { // stofplekken op vrije vloer, verdeeld over de kamers
    const r = rng(day * 911 + 5), f = this.floors[HUIS], dust = [];
    for (let tries = 0; dust.length < n && tries < 400; tries++) {
      const z = f.zones[Math.floor(r() * f.zones.length)].r;
      const x = Math.round((z[0] + r() * (z[2] - z[0])) * PPM), y = Math.round((z[1] + r() * (z[3] - z[1])) * PPM);
      if (this._reachable(x, y) && !dust.some((q) => Math.hypot(q.x - x, q.y - y) < 40)) dust.push({ x, y, seed: Math.floor(r() * 1000) });
    }
    return dust;
  }
  _makeWeeds(n, day) { // onkruid op vrije plekken van het gazon en het pad
    const r = rng(day * 577 + 9), f = this.floors[TUIN], out = [];
    for (let tries = 0; out.length < n && tries < 200; tries++) {
      const x = Math.round((11.6 + r() * 6.4) * PPM), y = Math.round((27.4 + r() * 7) * PPM);
      if (!this._fits(f, x, y) || this.farm.get(Math.floor(x / PPM), Math.floor((y - 2) / PPM)) || out.some((q) => Math.hypot(q[0] - x, q[1] - y) < 26)) continue;
      out.push([x, y]);
    }
    return out;
  }
  _newDayChores(first = false) {
    const s = this.state, d = s.day, r = rng(d * 7919 + 3);
    const dust = this._makeDust(7, d);
    const n = first ? 4 : 1 + Math.floor(r() * 3);
    const wins = ['kitchen', 'kdoor', 'ldoor', 'living'].sort(() => r() - 0.5).slice(0, n);
    s.chores = {
      dust, dust0: dust.length,
      windows: { kitchen: wins.includes('kitchen'), kdoor: wins.includes('kdoor'), ldoor: wins.includes('ldoor'), living: wins.includes('living') },
      dishes: true, bed: true, weeds: this._makeWeeds(4, d), pears: true, bath: true, row: true,
      laundry: (d % 2 === 1) ? 'full' : 'none', washT: 0, rack: false,
      trash: (d % 2 === 1) ? 'full' : 'none',
      plants: (d % 2 === 1) ? [...Array(this.floors[HUIS].props.plants.length + this.floors[ZOLDER].props.plants.length).keys()] : [],
    };
    s.petted = [false, false]; s.today = {}; s.stove = false;
    this.prog.fillBoard(rng(d * 313 + 7));
  }
  // kan de speler hier echt komen? (vlek vullen vanaf het bed, met de maat van het poppetje)
  _reachable(x, y) {
    const f = this.floors[HUIS], w = f.w >> 1;
    if (!this._reach) {
      const seen = this._reach = new Uint8Array(w * (f.h >> 1)), q = [[(IN.bed[0] * PPM) >> 1, (IN.bed[1] * PPM) >> 1]];
      while (q.length) {
        const [a, b] = q.pop(), k = b * w + a;
        if (seen[k] || !this._fits(f, a * 2, b * 2)) continue;
        seen[k] = 1; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
      }
    }
    return this._reach[(y >> 1) * w + (x >> 1)] === 1;
  }
  choreList() {
    const c = this.state.chores, s = this.state; if (!c) return [];
    const out = [];
    out.push({ label: `Stofzuigen (${c.dust0 - c.dust.length}/${c.dust0})`, done: c.dust.length === 0 });
    const nw = Object.values(c.windows).filter(Boolean).length;
    out.push({ label: nw ? `Ramen lappen (nog ${nw}, buiten)` : 'Ramen lappen', done: nw === 0 });
    out.push({ label: 'Afwassen', done: !c.dishes });
    out.push({ label: 'Bed opmaken', done: !c.bed });
    if (c.laundry !== 'none' || c.rack) out.push({ label: c.laundry === 'washing' ? 'Was draait…' : c.laundry === 'wet' ? 'Was uit de machine halen' : c.laundry === 'carry' ? 'Was ophangen (droogrek op het terras)' : 'Was draaien (wasmand in de bijkeuken)', done: c.rack && c.laundry === 'none' });
    if (c.trash !== 'none' || c.trashDone) out.push({ label: c.trash === 'carry' ? 'Vuilniszak naar de kliko' : 'Vuilnis buiten zetten', done: c.trash === 'none' });
    if (c.plants.length || c.plantsDone) out.push({ label: `Planten water geven${c.plants.length ? ` (nog ${c.plants.length})` : ''}`, done: c.plants.length === 0 });
    if (c.weeds) out.push({ label: `Onkruid wieden${c.weeds.length ? ` (nog ${c.weeds.length})` : ''}`, done: c.weeds.length === 0 });
    if (s.chickens.some(Boolean)) out.push({ label: 'Kippen voeren', done: s.fed });
    if (s.eggs > 0) out.push({ label: `Eieren rapen (${s.eggs})`, done: false });
    return out;
  }
  // klusje klaar: geluk, ervaring en een tel voor de opdrachten (ev)
  _choreDone(text, ev = null) {
    const s = this.state;
    s.happy = Math.min(100, s.happy + 4);
    s.energy = Math.max(0, s.energy - 2);
    this.sound.sfx('done'); this._gain(6);
    const left = this.choreList().filter((c) => !c.done).length;
    if (left === 0 && !s.allDoneBonus) { s.allDoneBonus = true; s.happy = Math.min(100, s.happy + 10); s.coins += 25; this.hud.say('Alle klusjes gedaan! Je voelt je heerlijk. ♥\nJe krijgt 25 munten.'); this._gain(20); this.prog.ev('alldone'); }
    else this.hud.msg(text, 2);
    if (ev) this.prog.ev(ev);
  }

  // ervaring verdienen, met een klein '+5' dat boven je hoofd opstijgt
  _gain(xp) { const p = this.player; this.particles.push({ x: p.x, y: p.y - 36, vx: 0, vy: -14, t: 1.1, text: `+${xp}` }); this.prog.xp(xp); }
  _confetti() { const p = this.player, c = ['#f85878', '#f8d040', '#58c048', '#48a8e8', '#ffffff']; for (let i = 0; i < 26; i++) this.particles.push({ x: p.x + (Math.random() - 0.5) * 20, y: p.y - 34, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 50, t: 1 + Math.random() * 0.5, c: c[i % 5] }); }

  _sleep(passedOut = false) {
    if (this._sleeping) return;
    this._sleeping = true;
    this.hud.fade(true); this.sound.sfx('sleep');
    setTimeout(() => {
      const s = this.state;
      let earned = 0;
      for (const [k, n] of Object.entries(s.crate)) earned += n * ITEMS[k].price;
      s.crate = {}; s.coins += earned;
      const undone = this.choreList().filter((c) => !c.done).length;
      s.happy = Math.max(0, s.happy - undone * 3);
      const alive = s.chickens.filter(Boolean).length;
      if (s.fed) s.eggs += alive;
      s.fed = false; s.allDoneBonus = false;
      s.happy = Math.min(100, s.happy + 2 * Object.keys(s.decor).length);
      this.farm.newDay();
      s.day += 1; s.time = 6 * 60 + 30;
      s.energy = passedOut ? 60 : 100;
      s.water = this.maxWater;
      this._newDayChores();
      this._placeInBed();
      this._applyVisuals();
      this._save();
      this.hud.fade(false);
      const lines = [passedOut ? 'Je viel om van de slaap…' : 'Goedemorgen!', `Dag ${s.day}.`];
      if (earned) { lines.push(`De verkoopkist bracht ${earned} munten op.`); setTimeout(() => this.sound.sfx('coin'), 500); }
      if (s.eggs) lines.push('De kippen hebben eieren gelegd.');
      this.hud.msg(lines.join('\n'), 4.5);
      this._sleeping = false;
      if (!passedOut) this.prog.ev('sleep');
      this._save();
    }, 1400);
  }
  _placeInBed() {
    this.floorIdx = HUIS;
    this.player.x = IN.bed[0] * PPM; this.player.y = IN.bed[1] * PPM; this.player.dir = 'down';
    this._enterFloor();
  }

  // ================= gereedschap / actie =================
  selectTool(id, fromHud) {
    if (id === 'seeds' && this.tool === 'seeds' && fromHud) {
      const owned = CROP_KEYS.filter((k) => this.state.seeds[k] > 0);
      const list = owned.length ? owned : CROP_KEYS;
      this.seedKind = list[(list.indexOf(this.seedKind) + 1) % list.length];
      this.hud.msg(`Zaadjes: ${CROPS[this.seedKind].name} (${this.state.seeds[this.seedKind] || 0})`, 1.5);
      return;
    }
    this.tool = id;
    if (id === 'seeds' && !(this.state.seeds[this.seedKind] > 0)) { const k = CROP_KEYS.find((q) => this.state.seeds[q] > 0); if (k) this.seedKind = k; }
    const names = { hand: 'Hand: oogsten, kippen aaien, dingen pakken', hoe: 'Schoffel: maak een stukje gras of aarde klaar om te zaaien', can: 'Gieter: water geven (vullen bij de regenton)', seeds: `Zaadjes: ${CROPS[this.seedKind].name}\n(tik nog eens om te wisselen)`, vacuum: 'Stofzuiger: loop over het stof in huis' };
    this.hud.msg(names[id], 2);
  }

  _front(dist = 11) { const p = this.player, v = DIRV[p.dir]; return [p.x + v[0] * dist, p.y - 4 + v[1] * dist]; }
  _tile() { const [x, y] = this._front(12); return [Math.floor(x / PPM), Math.floor(y / PPM)]; }
  _inRun(tx, ty) { return tx + 1 > RUN[0] && tx < RUN[2] && ty + 1 > RUN[1] && ty < RUN[3]; }

  // dingen waar je iets mee kunt (wereld-meters)
  _interactables() {
    const s = this.state, c = s.chores, out = [];
    const add = (floor, [x, y], r, label, fn, tool = 'sponge') => out.push({ floor, x, y, r, label, fn, tool });
    if (!c) return out;
    const p0 = this.floors[HUIS].props, p1 = this.floors[ZOLDER].props;
    if (c.dishes) add(HUIS, [p0.sink.x, p0.sink.y], 0.9, 'Afwassen', () => this._work(1.2, 'scrub', 'sponge', () => { c.dishes = false; this._applyVisuals(); this._choreDone('De afwas is gedaan.', 'dishes'); }));
    if (c.trash === 'full') add(HUIS, [p0.trash.x, p0.trash.y], 0.8, 'Vuilniszak pakken', () => { c.trash = 'carry'; this._applyVisuals(); this.hud.msg('Breng de vuilniszak naar de kliko\'s bij de schuur.', 2.5); });
    if (c.trash === 'carry') add(0, SPOTS.bins, 1.1, 'Vuilnis weggooien', () => { c.trash = 'none'; c.trashDone = true; this._applyVisuals(); this.sound.sfx('hoe'); this._choreDone('Vuilnis staat buiten.', 'trash'); });
    if (c.bed) add(HUIS, [p0.bed.x, p0.bed.y], 1.1, 'Bed opmaken', () => this._work(0.9, 'scrub', 'hand', () => { c.bed = false; this._applyVisuals(); this._choreDone('Bed opgemaakt.', 'bed'); }));
    else add(HUIS, [p0.bed.x, p0.bed.y], 1.1, 'Slapen', () => this.hud.dialog(s.time < 18 * 60 ? 'Nu al gaan slapen? De dag is nog niet om.' : 'Gaan slapen?', [{ label: 'Slapen', fn: () => this._sleep() }, { label: 'Nog niet' }]));
    if (c.laundry === 'full') add(HUIS, [p0.basket.x, p0.basket.y], 0.9, 'Was in de machine', () => { c.laundry = 'washing'; c.washT = 40; this.sound.sfx('wash'); this._applyVisuals(); this.hud.msg('De wasmachine draait. Kom straks terug.', 2.5); });
    if (c.laundry === 'wet') add(HUIS, [p0.washer.x, p0.washer.y], 0.9, 'Was eruit halen', () => { c.laundry = 'carry'; this._applyVisuals(); this.hud.msg('Hang de was op aan het droogrek op het terras.', 2.5); });
    if (c.laundry === 'carry') add(0, SPOTS.rack, 1.1, 'Was ophangen', () => this._work(1.0, 'scrub', 'hand', () => { c.laundry = 'none'; c.rack = true; this._applyVisuals(); this._choreDone('De was hangt te drogen in de zon.', 'laundry'); }));
    const plants = [...p0.plants.map((q, i) => ({ ...q, i })), ...p1.plants.map((q, i) => ({ ...q, i: p0.plants.length + i }))];
    for (const q of plants) if (c.plants.includes(q.i)) add(q.floor, [q.x, q.y - 0.2], 0.8, 'Plant water geven', () => {
      if (s.water <= 0) { this.sound.sfx('bad'); this.hud.msg('De gieter is leeg. Vul hem bij de regenton.', 2.5); return; }
      s.water--; this._work(0.6, 'water', 'can', () => { c.plants = c.plants.filter((i) => i !== q.i); c.plantsDone = true; this._choreDone('De plant heeft water.', 'plant2'); });
    });
    const wy = HY + HD + 0.45;
    for (const [k, rr] of [['kitchen', KITCHEN_WIN], ['kdoor', KITCHEN_DOOR], ['ldoor', LIVING_DOOR], ['living', LIVING_WIN]]) if (c.windows[k]) add(0, [HX + (rr[0] + rr[1]) / 2, wy], 1.0, 'Raam lappen', () => this._work(1.2, 'scrub', 'sponge', () => { c.windows[k] = false; this._applyVisuals(); this._choreDone('Het raam glimt weer.', 'window'); }));
    if (s.water < this.maxWater) add(0, SPOTS.barrel, 0.9, 'Gieter vullen', () => { s.water = this.maxWater; this.sound.sfx('water'); this.hud.msg('De gieter is vol.', 1.5); });
    const sellable = Object.values(s.bag).reduce((a, b) => a + b, 0);
    add(0, SPOTS.crate, 1.0, sellable ? `Verkoopkist (${sellable})` : 'Verkoopkist', () => this._sell());
    add(0, SPOTS.board, 1.1, 'Prikbord', () => this.prog.openBoard());
    if (c.pears) add(0, SPOTS.pear, 1.1, 'Peren plukken', () => this._work(0.8, 'pop', 'hand', () => { c.pears = false; s.bag.peer = (s.bag.peer || 0) + 3; this.hud.msg('Drie rijpe peren geplukt!', 2); this._gain(3); this.prog.ev('pear'); }));
    for (const w of c.weeds || []) add(0, [w[0] / PPM, w[1] / PPM - 0.2], 0.65, 'Onkruid wieden', () => this._work(0.4, 'hoe', 'hand', () => {
      c.weeds = c.weeds.filter((q) => q !== w); for (let k = 0; k < 6; k++) this.particles.push({ x: w[0], y: w[1] - 3, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, t: 0.5, c: k % 2 ? '#7a9a28' : '#8a5a34' });
      s.energy = Math.max(0, s.energy - 1); this.prog.ev('weed'); if (c.weeds.length) this._gain(2); else this._choreDone('Geen onkruid meer te zien.');
    }));
    if (s.wood < 3) add(0, SPOTS.wood, 1.2, 'Hout pakken', () => { s.wood = 3; this.sound.sfx('hoe'); this.hud.msg('Drie blokken hout voor de kachel.', 2); });
    if (!s.stove) add(HUIS, IN.stove, 1.2, 'Kachel aansteken', () => {
      if (!s.wood) { this.sound.sfx('bad'); this.hud.msg('Je hebt geen hout. Haal het uit het houthok bij de kliko\'s.', 3); return; }
      this._work(1.0, 'dust', 'hand', () => { s.wood--; s.stove = true; s.happy = Math.min(100, s.happy + 5); this._applyVisuals(); this.hud.msg('Het vuur knettert. Wat gezellig!', 2); this._gain(5); this.prog.ev('stove'); });
    });
    if (c.bath !== false) add(HUIS, IN.bath, 1.2, 'In bad gaan', () => this._work(2.0, 'water', 'sponge', () => { c.bath = false; s.energy = Math.min(100, s.energy + 30); s.happy = Math.min(100, s.happy + 4); this.sound.sfx('done'); this.hud.msg('Heerlijk! Je hebt weer energie.', 2); this._gain(3); this.prog.ev('bath'); }));
    if (c.row !== false) add(ZOLDER, IN.rower, 1.4, 'Roeien', () => {
      if (s.energy < 15) { this.sound.sfx('bad'); this.hud.msg('Daar ben je nu te moe voor.', 2); return; }
      this._work(2.0, 'scrub', 'hand', () => { c.row = false; s.energy -= 10; s.happy = Math.min(100, s.happy + 6); this.hud.msg('Lekker gesport!', 2); this._gain(8); this.prog.ev('row'); });
    });
    add(HUIS, IN.cooker, 1.0, 'Koken', () => this._kitchen());
    for (const q of [SPOTS.shedDoor, SPOTS.seedStand]) add(0, q, 1.3, 'Winkel', () => this._store());
    if (s.chickens.some(Boolean) && !s.fed) add(0, [FEEDER.x, FEEDER.y - 0.1], 0.9, 'Kippen voeren', () => this._work(0.8, 'cluck', 'hand', () => { s.fed = true; this._applyVisuals(); this._choreDone('De kippen pikken tevreden het voer op.', 'feed'); }));
    if (s.eggs > 0) add(0, [COOP.x, COOP.y + 0.15], 1.0, `Eieren rapen (${s.eggs})`, () => { s.bag.ei = (s.bag.ei || 0) + s.eggs; this.hud.msg(`${s.eggs} ${s.eggs === 1 ? 'ei' : 'eieren'} geraapt!`, 2); const n = s.eggs; s.eggs = 0; this.sound.sfx('pop'); s.happy = Math.min(100, s.happy + 3); this._applyVisuals(); this._gain(2 * n); this.prog.ev('egg', n); });
    return out;
  }

  _store() {
    this.hud.dialog(`Welkom in het winkeltje van de schuur! Je hebt ${this.state.coins} munten.`, [{ label: 'Zaadjes', fn: () => this._shop() }, { label: 'Voor de tuin', fn: () => this._decorShop() }, { label: 'Klaar' }]);
  }
  _decorShop() {
    const s = this.state;
    const opts = Object.entries(DECOR).map(([k, d]) => ({ label: s.decor[k] ? `${d.name} ✔` : `${d.name} · ${d.price}`, icon: decorImg(k).toDataURL(), disabled: s.decor[k] || s.coins < d.price, keep: true,
      fn: () => { if (s.decor[k] || s.coins < d.price) return; s.coins -= d.price; s.decor[k] = true; this.sound.sfx('coin'); this._applyVisuals(); this.hud.closeDialog(); this.hud.say(`${d.name} gekocht! Kijk maar eens in je tuin. Je wordt er elke dag een beetje gelukkiger van.`); this._gain(10); this.prog.ev('decor'); } }));
    this.hud.dialog(`Iets moois voor de tuin? Je hebt ${s.coins} munten.`, [...opts, { label: 'Terug', fn: () => this._store() }]);
  }
  _sell() {
    const s = this.state, keys = Object.keys(s.bag).filter((k) => s.bag[k] > 0);
    if (!keys.length) { this.hud.msg('Leg hier oogst, eieren en gerechten in.\nMorgenochtend krijg je het geld.', 3); return; }
    const put = (k, n) => { s.bag[k] -= n; if (!s.bag[k]) delete s.bag[k]; s.crate[k] = (s.crate[k] || 0) + n; this.sound.sfx('coin'); this.prog.ev('sell', n); };
    const total = Object.entries(s.crate).reduce((a, [k, n]) => a + n * ITEMS[k].price, 0);
    this.hud.dialog(`Wat wil je verkopen? In de kist zit nu voor ${total} munten. Morgenochtend krijg je het geld.`, [
      ...keys.map((k) => ({ label: `${ITEMS[k].name} ${s.bag[k]}× · ${ITEMS[k].price}`, icon: this.hud.produce[k], keep: true, fn: () => { put(k, 1); if (Object.keys(s.bag).length) this._sell(); else this.hud.closeDialog(); } })),
      { label: 'Alles', fn: () => { for (const k of keys) if (s.bag[k]) put(k, s.bag[k]); } }, { label: 'Klaar' }]);
  }
  // ---------- koken ----------
  _kitchen() {
    const s = this.state;
    const can = (q) => Object.entries(q.need).every(([k, n]) => (s.bag[k] || 0) >= n);
    const known = Object.entries(RECIPES).filter(([k, q]) => q.level <= s.level && (k !== 'stoofpot' || s.bag.vlees));
    this.hud.dialog('Wat ga je koken?', [...known.map(([k, q]) => ({ label: `${q.name}: ${Object.entries(q.need).map(([i, n]) => amount(n, i)).join(', ')}`, icon: this.hud.produce[k], disabled: !can(q), fn: () => this._cook(k) })), { label: 'Terug' }]);
  }
  _cook(k) {
    const s = this.state, q = RECIPES[k];
    this.sound.sfx('sizzle');
    this.hud.timing(`${q.name}: tik als het streepje in het groene vlak staat!`, (score) => {
      for (const [i, n] of Object.entries(q.need)) { s.bag[i] -= n; if (!s.bag[i]) delete s.bag[i]; }
      const n = score === 2 ? 2 : 1;
      s.bag[k] = (s.bag[k] || 0) + n; s.chores.dishes = true; this._applyVisuals();
      this.sound.sfx(score ? 'done' : 'bad'); this._pop(Math.floor(this.player.x / PPM), Math.floor(this.player.y / PPM) - 1, k);
      const txt = ['Oei, een beetje aangebrand, maar nog te eten.', 'Dat ruikt heerlijk!', 'Perfect gekookt! Het is genoeg voor twee porties.'][score];
      this.hud.dialog(`${txt}\nWat doe je met ${n === 2 ? 'de porties' : 'het gerecht'}?`, [{ label: 'Eentje opeten', fn: () => { this._eat(k); done(); } }, { label: 'Bewaren', fn: () => done() }]);
      const done = () => { this._gain(score === 2 ? 14 : 8); this.prog.ev('cook', 1, k); };
    });
  }
  _eat(k) {
    const s = this.state, q = RECIPES[k]; if (!s.bag[k]) return;
    s.bag[k]--; if (!s.bag[k]) delete s.bag[k];
    s.energy = Math.min(100, s.energy + q.energy); s.happy = Math.min(100, s.happy + q.happy);
    this.sound.sfx('eat'); this._hearts(this.player.x, this.player.y - 34); this.hud.msg(`Smullen! ${q.name} geeft je ${q.energy} energie.`, 2); this.prog.ev('eat');
  }

  _shop() {
    const s = this.state;
    const opts = CROP_KEYS.map((k) => ({ label: `${CROPS[k].name} · ${CROPS[k].seed}`, icon: this.prodImgs[k].toDataURL(), disabled: s.coins < CROPS[k].seed, keep: true,
      fn: () => { if (s.coins < CROPS[k].seed) return; s.coins -= CROPS[k].seed; s.seeds[k] = (s.seeds[k] || 0) + 1; this.sound.sfx('coin'); this.seedKind = k; this._shop(); } }));
    opts.push({ label: 'Terug', fn: () => this._store() });
    const have = CROP_KEYS.filter((k) => s.seeds[k]).map((k) => `${CROPS[k].name} ${s.seeds[k]}`).join(', ') || 'geen';
    this.hud.dialog(`Zaadjes kopen (munten per zakje). Je hebt ${s.coins} munten.\nIn je zak: ${have}`, opts);
  }

  // wat doet de A-knop nu?
  currentAction() {
    if (this.phase !== 'play' || this.busy > 0 || this._switching || this._sleeping) return null;
    const [fx, fy] = this._front(10);
    let best = null, bd = 1e9;
    for (const it of this._interactables()) {
      if (it.floor !== this.floorIdx) continue;
      const d = Math.hypot(it.x * PPM - fx, it.y * PPM - fy) / PPM;
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    if (best) return best;
    if (this.floorIdx !== TUIN) return null;
    const s = this.state;
    const [tx, ty] = this._tile(), t = this.farm.get(tx, ty);
    if (this.farm.ready(tx, ty)) return { label: 'Oogsten', tile: true, fn: () => this._work(0.35, 'pop', 'hand', () => { const k = this.farm.harvest(tx, ty); s.bag[k] = (s.bag[k] || 0) + 1; s.happy = Math.min(100, s.happy + 2); this._pop(tx, ty, k); this._gain(4); this.prog.ev('harvest', 1, k); }) };
    if (this.tool === 'hoe' && !t && !this._inRun(tx, ty) && this.farm.farmable(tx, ty)) return { label: 'Schoffelen', tile: true, fn: () => this._work(0.4, 'hoe', 'hoe', () => { this.farm.till(tx, ty); if (s.level < 6) s.energy = Math.max(0, s.energy - 2); this._dirt(tx, ty); this._gain(1); this.prog.ev('hoe'); }) };
    if (this.tool === 'can' && t && !t.watered) return { label: s.water > 0 ? 'Water geven' : 'Gieter is leeg', tile: true, fn: () => {
      if (s.water <= 0) { this.sound.sfx('bad'); this.hud.msg('De gieter is leeg. Vul hem bij de regenton naast de keukendeur.', 2.5); return; }
      this._work(0.45, 'water', 'can', () => { this.farm.water(tx, ty); s.water--; s.energy = Math.max(0, s.energy - 1); this._splash(tx, ty); this._gain(1); this.prog.ev('water'); });
    } };
    if (this.tool === 'seeds' && t && !t.crop) return { label: (s.seeds[this.seedKind] || 0) > 0 ? `Zaaien: ${CROPS[this.seedKind].name}` : `Geen zaadjes (${CROPS[this.seedKind].name})`, tile: true, fn: () => {
      if (!(s.seeds[this.seedKind] > 0)) { this.sound.sfx('bad'); this.hud.msg('Op! Koop nieuwe zaadjes in de schuur.', 2.5); return; }
      this._work(0.3, 'plant', 'seeds', () => { this.farm.plant(tx, ty, this.seedKind); s.seeds[this.seedKind]--; this._gain(1); this.prog.ev('plant'); });
    } };
    // pas daarna de kippen, zodat een kip die in de weg loopt het tuinieren niet stopt
    const hen = this.chickens.near(fx, fy + 4, 13);
    if (hen) {
      const idx = this.chickens.list.indexOf(hen);
      if (this.tool === 'hoe') return { label: `${hen.name} slachten`, fn: () => this.hud.dialog(`Wil je ${hen.name} echt slachten? Dat maakt je niet gelukkig…`, [{ label: 'Ja, slachten', fn: () => this._slaughter(hen, idx) }, { label: 'Nee!' }]) };
      if (!s.petted[idx]) return { label: `${hen.name} aaien`, fn: () => { s.petted[idx] = true; s.happy = Math.min(100, s.happy + 3); this.sound.sfx('cluck'); this._hearts(hen.x, hen.y - 12); this.hud.msg(`${hen.name} kakelt tevreden.`, 1.8); this._gain(2); this.prog.ev('pet'); } };
    }
    return null;
  }
  action() {
    if (this.phase === 'awake') { this._getUp(); return; }
    const a = this.currentAction(); if (!a) return;
    if (this.state.energy <= 0 && /Schoffel|Water geven|Afwas|lappen|opmaken|ophangen/.test(a.label)) { this.sound.sfx('bad'); this.hud.msg('Je bent te moe. Ga eerst slapen.', 2.5); return; }
    a.fn();
  }
  _work(sec, snd, tool, done) { this.busy = sec; this.busyTool = tool; this.sound.sfx(snd); this._busyDone = done; }
  _slaughter(hen, idx) {
    hen.alive = false; this.state.chickens[idx] = false;
    this.state.bag.vlees = (this.state.bag.vlees || 0) + 1;
    this.state.happy = Math.max(0, this.state.happy - 30);
    this.sound.sfx('bad');
    for (let i = 0; i < 14; i++) this.particles.push({ x: hen.x, y: hen.y - 6, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, t: 1.2, c: hen.color === 'wit' ? '#f4f0e6' : '#b86a30' });
    this.hud.msg(`${hen.name} is er niet meer. Je voelt je er rot over.`, 3.5);
  }

  _dirt(tx, ty) { for (let i = 0; i < 6; i++) this.particles.push({ x: tx * PPM + 8, y: ty * PPM + 8, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, t: 0.5, c: '#8a5a34' }); }
  _splash(tx, ty) { for (let i = 0; i < 8; i++) this.particles.push({ x: tx * PPM + 4 + Math.random() * 8, y: ty * PPM + 2, vx: (Math.random() - 0.5) * 10, vy: 30 + Math.random() * 20, t: 0.4, c: '#8ac8ff' }); }
  _pop(tx, ty, k) { this.particles.push({ x: tx * PPM + 2, y: ty * PPM - 4, vx: 0, vy: -24, t: 0.8, img: this.prodImgs[k] }); }
  _hearts(x, y) { for (let i = 0; i < 3; i++) this.particles.push({ x: x + (i - 1) * 5, y, vx: (i - 1) * 6, vy: -18, t: 1.0, heart: true }); }

  _drawDust(ctx, cx, cy) {
    const c = this.state.chores; if (!c) return;
    for (const d of c.dust) {
      const x = d.x - cx, y = d.y - cy; if (x < -6 || y < -6 || x > this.vw || y > this.vh) continue;
      ctx.fillStyle = '#8a847a'; ctx.fillRect(x - 3, y - 1, 6, 3); ctx.fillRect(x - 2, y - 2, 4, 5);
      ctx.fillStyle = '#c8c2b6'; ctx.fillRect(x - 2, y - 1, 2, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
      ctx.fillStyle = '#5a544a'; ctx.fillRect(x + (d.seed % 3) - 1, y + 2, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  _applyVisuals() {
    const s = this.state, c = s.chores, f0 = this.floors[TUIN], p = this.floors[HUIS].props;
    if (!c) return;
    f0.houseEntity.img = makeHouseExterior(c.windows);
    p.sink.e.img = c.dishes ? p.sink.dirty : p.sink.clean;
    p.bed.e.img = c.bed ? p.bed.messy : p.bed.made;
    p.trash.e.img = c.trash === 'full' ? p.trash.full : p.trash.empty;
    p.basket.e.img = c.laundry === 'full' ? p.basket.full : p.basket.empty;
    f0.rackEntity.img = this.rackImgs[c.rack ? 1 : 0];
    this.chickens.setState(s.fed, s.eggs);
    this.chickens.list.forEach((h, i) => { h.alive = s.chickens[i]; });
    for (const k of Object.keys(DECOR)) this.decor[k].alpha = s.decor[k] ? 1 : 0;
    p.stove.e.img = s.stove ? p.stove.lit : p.stove.cold;
    this.player.carry = c.trash === 'carry' ? 'trash' : c.laundry === 'carry' ? 'laundry' : null;
  }

  _getUp() { if (this.phase !== 'awake') return; this.phase = 'getup'; this.phaseT = 0; this.hud.hideMsg(); }

  // ================= update =================
  update(dt) {
    this.t += dt; this.phaseT += dt;
    const p = this.player, inp = this.input.read(), s = this.state;
    if (this.phase === 'white' && this.phaseT > 7.5) { this.phase = 'waking'; this.phaseT = 0; }
    if (this.phase === 'waking' && this.phaseT > 1.2) { this.phase = 'awake'; this.phaseT = 0; this.hud.msg('Je wordt wakker in de zonovergoten tuin van je nieuwe huis.'); }
    if (this.phase === 'awake' && this.phaseT > 4 && !this._hint1) { this._hint1 = true; this.hud.msg('Beweeg om op te staan.'); }
    if (this.phase === 'awake' && (Math.abs(inp.mx) > 0.3 || Math.abs(inp.my) > 0.3) && this.phaseT > 1) this._getUp();
    if (this.phase === 'getup' && this.phaseT > 0.6) {
      this.phase = 'play'; this.phaseT = 0; this.hud.setPlaying(true);
      this.hud.msg('Kijk eens rond. Rechtsboven staan je opdrachten.\nMet de A-knop doe je iets, onderin kies je gereedschap.', 5);
      this.prog.announce();
    }

    if (this.phase === 'play' && !this._sleeping && !this.hud._dlgOpen) {
      const before = s.time;
      s.time += dt * MIN_PER_SEC;
      if (Math.floor(before / 60) !== Math.floor(s.time / 60)) s.happy = Math.max(0, s.happy - 0.5);
      if (s.time >= 26 * 60) this._sleep(true);
      else if (before < 24 * 60 && s.time >= 24 * 60) this.hud.msg('Het is middernacht. Je wordt moe… ga naar bed.', 3);
      const c = s.chores;
      if (c && c.laundry === 'washing') { c.washT -= dt; if (c.washT <= 0) { c.laundry = 'wet'; this.hud.msg('De was is klaar.', 2); this.sound.sfx('done'); } }
    }

    if (this.busy > 0) { this.busy -= dt; if (this.busy <= 0 && this._busyDone) { const fn = this._busyDone; this._busyDone = null; fn(); } }

    p.moving = false; this._pushing = false;
    if (this.phase === 'play' && !this._switching && this.busy <= 0 && !this._sleeping) {
      let mx = inp.mx, my = -inp.my;
      const len = Math.hypot(mx, my);
      if (len > 0.18) {
        this._pushing = true;
        // acht looprichtingen, zoals op de SNES: een voetstap past dan altijd precies bij de beweging
        const a = Math.atan2(my, mx), oct = Math.PI / 4;
        let d8 = Math.round(a / oct);
        if (this._d8 != null) { let df = a - this._d8 * oct; df -= Math.round(df / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(df) < 0.52) d8 = this._d8; } // niet heen en weer springen op de grens
        this._d8 = d8; mx = Math.round(Math.cos(d8 * oct) * 1.4) * (d8 % 2 ? Math.SQRT1_2 : 1); my = Math.round(Math.sin(d8 * oct) * 1.4) * (d8 % 2 ? Math.SQRT1_2 : 1);
        const sp = SPEED * Math.min(1, len * 1.25) * (s.energy <= 0 ? 0.6 : 1) * (s.level >= 4 ? 1.15 : 1);
        const x0 = p.x, y0 = p.y;
        this._move(mx * sp * dt, 0); const x1 = p.x; this._move(0, my * sp * dt);
        const vx = mx ? x1 - x0 : 0, vy = my ? p.y - y0 : 0, moved = Math.hypot(vx, vy);
        // kijk in de richting waarin je echt beweegt; schuin blijft de huidige kijkrichting staan als die past
        const bx = mx && (Math.abs(vx) > 0.01 || !my), by = my && (Math.abs(vy) > 0.01 || !mx), hor = mx > 0 ? 'right' : 'left', ver = my > 0 ? 'down' : 'up';
        if (bx && by) { if (p.dir !== hor && p.dir !== ver) p.dir = hor; } else if (bx) p.dir = hor; else if (by) p.dir = ver;
        if (moved > 0.01) {
          p.moving = true;
          if (!p.walking) p.u = 0.8;             // begin met een been dat naar voren komt
          p.wx = vx / moved;
          const half = Math.floor(p.u * 2);
          p.u += moved / walkCycle(p.wx);
          if (Math.floor(p.u * 2) !== half) this.sound.step(STEP_MAT[this.floor.matAt(p.x, p.y)] || 'stone'); // geluid zodra een voet neerkomt
        }
      } else this._d8 = null;
      this._triggers();
      const c = s.chores;
      const vac = this.tool === 'vacuum' && this.floorIdx === HUIS;
      this.sound.vacuum(vac && p.moving);
      if (vac && c) {
        const [fx, fy] = this._front(8);
        const before = c.dust.length;
        c.dust = c.dust.filter((d) => Math.hypot(d.x - fx, d.y - (fy + 4)) > 9);
        if (c.dust.length < before) { this._gain(1); this.prog.ev('dust', before - c.dust.length); this.sound.sfx('dust'); s.energy = Math.max(0, s.energy - 0.5); if (c.dust.length === 0) this._choreDone('Het hele huis is gezogen!', 'vacuumed'); }
      }
    } else if (this.sound) this.sound.vacuum(false);

    p.walking = p.moving;
    const inHouse = this.floorIdx !== TUIN;
    const room = this.floor.rooms[this.floor.roomAt(p.x, p.y)];
    const rname = inHouse && room ? room.name : (this.phase === 'play' ? 'Tuin' : '');
    if (this._markT > 0) this._markT -= dt;
    if (rname !== this._room) { this._room = rname; this._markT = 2.5; if (this.phase === 'play' && rname) this.hud.room(rname); }
    this.sound.update(dt, inHouse ? 1 : 0); this.sound.attic = this.floorIdx === ZOLDER;

    const hour = s.time / 60;
    this.chickens.update(dt, p, hour >= 20.5 || hour < 6, s.fed);
    if (this.phase === 'play' && !inHouse && Math.random() < dt * 0.06) this.sound.sfx('cluck');
    for (const cr of this.critters) {
      cr.t += dt;
      if (cr.kind === 'fly') {
        if (!cr.tx || Math.hypot(cr.tx - cr.x, cr.ty - cr.y) < 3) { cr.tx = (9 + Math.random() * 12) * PPM; cr.ty = (25 + Math.random() * 13) * PPM; }
        const a = Math.atan2(cr.ty - cr.y, cr.tx - cr.x);
        cr.x += Math.cos(a) * 9 * dt + Math.sin(cr.t * 7) * 0.2; cr.y += Math.sin(a) * 9 * dt + Math.cos(cr.t * 9) * 0.25;
      } else {
        const d = Math.hypot(p.x - cr.x, p.y - cr.y);
        if (d < 1.6 * PPM && this.phase === 'play' && cr.flee <= 0) { cr.flee = 4 + Math.random() * 3; cr.vx = (cr.x - p.x) / d * 45; cr.vy = -30 - Math.random() * 15; }
        if (cr.flee > 0) { cr.flee -= dt; cr.x += cr.vx * dt; cr.y += cr.vy * dt; if (cr.flee <= 0) { cr.x = cr.home[0] + (Math.random() - 0.5) * 30; cr.y = cr.home[1]; } }
        else if (Math.sin(cr.t * 2.3 + cr.home[0]) > 0.96) { cr.hop = 0.15; cr.x += (Math.random() - 0.5) * 3; }
        if (cr.hop > 0) cr.hop -= dt;
      }
    }
    for (const q of this.particles) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; if (!q.img && !q.heart && !q.text) q.vy += 120 * dt; }
    this.particles = this.particles.filter((q) => q.t > 0);

    // tijdens het wakker worden ligt het poppetje wat hoger in beeld, boven het tekstvenster
    this._low = this.phase === 'play' ? Math.max(0, (this._low || 0) - dt * 1.2) : 1;
    this._snapCam();
    this.hud.update();
  }

  // De camera zit vast aan de speler: geen naloop, dus het poppetje trilt niet ten opzichte van het beeld.
  _snapCam() { const p = this.player; this.cam.x = p.x - this.vw / 2; this.cam.y = p.y - 16 - this.vh / 2 - this._look() + 34 * (this._low || 0); this._clampCam(); }
  // vlak bij het huis kijkt de camera iets omhoog, zodat je de hele gevel met het pannendak ziet
  _look() {
    if (this.floorIdx !== TUIN) return 0;
    const k = Math.max(0, Math.min(1, (13 - (this.player.y / PPM - (HY + HD))) / 9));
    return 44 * k * k * (3 - 2 * k);
  }
  _clampCam() {
    const f = this.floor, fit = (v, view, size, pad) => (view > size + pad * 2 ? (size - view) / 2 : Math.max(-pad, Math.min(size + pad - view, v)));
    this.cam.x = fit(this.cam.x, this.vw, f.w, 0);
    this.cam.y = this.floorIdx === TUIN ? Math.max(-30, Math.min(f.h - this.vh, this.cam.y)) : Math.max(-24, Math.min(f.h + 62 - this.vh, this.cam.y)); // onderaan ruimte voor de gereedschapsbalk
  }
  _enterFloor() {
    const inn = this.floorIdx !== TUIN;
    if (inn !== !!this.indoors) { this.indoors = inn; this.resize(); }
    this._zone = null; this._snapCam();
  }

  _fits(f, x, y) { return f.isWalk(x - 4, y - 3) && f.isWalk(x + 4, y - 3) && f.isWalk(x - 4, y) && f.isWalk(x + 4, y) && f.isWalk(x, y - 3) && f.isWalk(x, y); }
  _move(dx, dy) {
    const p = this.player, f = this.floor;
    const nx = p.x + dx, ny = p.y + dy;
    const ok = (x, y) => this._fits(f, x, y);
    if (ok(nx, ny)) { p.x = nx; p.y = ny; return; }
    // om hoekjes heen glijden, nooit sneller dan de loopsnelheid (anders schokt het beeld)
    const st = Math.min(0.5, Math.abs(dx + dy));
    for (const n of [1, 2, 3]) for (const sg of [-1, 1]) {
      const gx = dy !== 0 ? sg : 0, gy = dx !== 0 ? sg : 0;
      if (ok(nx + gx * n, ny + gy * n) && ok(p.x + gx * st, p.y + gy * st)) { p.x += gx * st; p.y += gy * st; return; }
    }
  }

  _triggers() {
    const p = this.player, x = p.x / PPM, y = p.y / PPM, within = (a, b) => x > a && x < b;
    if (!this._pushing) return;
    if (this.floorIdx === TUIN && p.dir === 'up' && y < HY + HD + 0.35) {
      if (within(HX + KITCHEN_DOOR[0], HX + KITCHEN_DOOR[1])) this._goTo(HUIS, (IN.kitchenDoor[0] + IN.kitchenDoor[1]) / 2, 31.7, 'up');
      else if (within(HX + LIVING_DOOR[0], HX + LIVING_DOOR[1])) this._goTo(HUIS, (IN.livingDoor[0] + IN.livingDoor[1]) / 2, 31.7, 'up');
    } else if (this.floorIdx === HUIS && p.dir === 'down' && y > IN.exitY) {
      const d = x < 9 ? KITCHEN_DOOR : LIVING_DOOR;
      this._goTo(TUIN, HX + (d[0] + d[1]) / 2, HY + HD + 0.75, 'down');
    } else if (this.floorIdx === HUIS && p.dir === 'up' && within(IN.stairs[0], IN.stairs[1]) && y < IN.stairs[2]) this._goTo(ZOLDER, ...IN.wellTop, 'up', true);
    else if (this.floorIdx === ZOLDER && p.dir === 'down' && within(IN.well[0], IN.well[1]) && y > IN.well[2]) this._goTo(HUIS, ...IN.stairsFoot, 'down', true);
  }
  _goTo(idx, x, y, dir, stairs = false) {
    this._switching = true;
    this.hud.fade(true);
    for (let i = 0; i < (stairs ? 5 : 2); i++) setTimeout(() => this.sound.step('wood'), i * 110);
    setTimeout(() => {
      this.floorIdx = idx;
      this.player.x = x * PPM; this.player.y = y * PPM; this.player.dir = dir;
      this._room = null; this._enterFloor(); this.hud.fade(false);
      setTimeout(() => { this._switching = false; }, 200);
    }, 420);
  }

  // ================= tekenen =================
  render() {
    const ctx = this.ctx, f = this.floor, p = this.player, ph0 = this.phase;
    const S = this.S, cx = Math.floor(this.cam.x), cy = Math.floor(this.cam.y), garden = this.floorIdx === TUIN;
    // hele wereldpixels in de tekening, de rest van de camerastand als verschuiving in schermpixels
    const offX = -Math.round((this.cam.x - cx) * S), offY = -Math.round((this.cam.y - cy) * S);
    ctx.setTransform(S, 0, 0, S, offX, offY);
    // het poppetje staat op een vaste schermpixel zolang de camera meebeweegt (0,01 vangt afrondingsruis op)
    const sx = (v) => (Math.round((v - this.cam.x) * S + 0.01) - offX) / S, sy = (v) => (Math.round((v - this.cam.y) * S + 0.01) - offY) / S;
    ctx.fillStyle = garden ? '#40783a' : '#181218';
    ctx.fillRect(0, 0, this.vw, this.vh);
    for (const e of f.entities) if (e.sway) e.dx = Math.round(Math.sin(this.t * 0.9) * 0.6);
    const under = (z) => p.x > z[0] * PPM && p.x < z[2] * PPM && p.y > z[1] * PPM && p.y < z[3] * PPM;
    const ease = (e, to) => { e.alpha += (to - e.alpha) * 0.15; };
    for (const e of f.overhead) if (e.zone) ease(e, under(e.zone) ? 0.45 : 1);
    if (garden) {
      ease(f.shedEntity, under(f.shedEntity.zone) ? 0.4 : 1);
      const lx = p.x / PPM - HX, near = p.y < (HY + HD + 1.3) * PPM && ph0 === 'play';
      [KITCHEN_DOOR, LIVING_DOOR].forEach((d, i) => ease(f.doors[i], near && lx > d[0] - 0.2 && lx < d[1] + 0.2 ? 1 : 0));
    }
    const hr = this.state.time / 60;
    f.sunK = garden || hr < 7 ? 0 : hr < 9 ? (hr - 7) / 2 : hr < 16 ? 1 : Math.max(0, 1 - (hr - 16) / 3);
    const c = this.state.chores;
    if (c && this.floorIdx === HUIS) { const w = f.props.washer; w.e.img = c.laundry === 'washing' ? w.run[Math.floor(this.t * 12) % 2] : w.idle; }

    const actors = [];
    const ph = this.phase;
    let img, ox = 9, oy = 31;
    if (ph === 'white' || ph === 'waking') { img = this.sheet.lie; ox = 16; oy = 14; }
    else if (ph === 'awake') { img = this.sheet.lieOpen; ox = 16; oy = 14; }
    else if (ph === 'getup') { const up = this.phaseT >= 0.3; img = up ? this.sheet.downIdle : this.sheet.lieOpen; ox = up ? 9 : 16; oy = up ? 31 : 14 + Math.round(this.phaseT * 20); }
    else if (this.busy > 0) img = this.sheet[p.dir + 'Use'];
    else if (p.moving) img = this.sheet[p.dir][Math.floor((p.u - Math.floor(p.u)) * WALK_FRAMES)];
    else img = this.sheet[p.dir + (this.t % 3.7 < 0.13 ? 'Blink' : 'Idle')];
    const toolImg = this.busy > 0 ? this.toolImgs[this.busyTool || 'hand'] : null;
    const vacOn = this.tool === 'vacuum' && ph === 'play' && this.floorIdx === HUIS;
    actors.push({ base: p.y, drawFn: (g) => {
      if (!garden) for (const [w, h] of [[26, 8], [20, 12]]) { g.fillStyle = 'rgba(255,240,190,0.16)'; g.fillRect(sx(p.x - w / 2), sy(p.y - h / 2 - 1), w, h); }
      g.fillStyle = 'rgba(20,30,10,0.3)'; g.fillRect(sx(p.x - 5), sy(p.y - 1), 10, 2); g.fillRect(sx(p.x - 4), sy(p.y - 2), 8, 4);
      const px = sx(p.x - ox), py = sy(p.y - oy);
      if (!garden && ph === 'play' && this._markT > 0) { // pijltje boven je hoofd als je een kamer binnenkomt
        const ay = py - 9 + Math.round(Math.sin(this.t * 7) * 1.5);
        g.fillStyle = '#3c2014'; g.fillRect(px + 3, ay - 1, 11, 4); g.fillRect(px + 5, ay + 3, 7, 2); g.fillRect(px + 7, ay + 5, 3, 2);
        g.fillStyle = '#ffd840'; g.fillRect(px + 4, ay, 9, 2); g.fillRect(px + 6, ay + 2, 5, 2); g.fillRect(px + 8, ay + 4, 1, 2);
      }
      if (vacOn && p.dir !== 'down') g.drawImage(this.toolImgs.vacuum, px + (p.dir === 'left' ? 9 : p.dir === 'right' ? -9 : 0), py + 17);
      if (toolImg && p.dir === 'up') g.drawImage(toolImg, px, py + 4);
      g.drawImage(img, px, py);
      if (toolImg && p.dir !== 'up') g.drawImage(toolImg, px + DIRV[p.dir][0] * 9, py + 11 + DIRV[p.dir][1] * 5 - (Math.floor(this.busy * 10) % 2));
      if (vacOn && p.dir === 'down') g.drawImage(this.toolImgs.vacuum, px, py + 22);
      if (p.carry === 'trash') { g.fillStyle = '#1a1c20'; g.fillRect(px + 3, py - 9, 10, 9); g.fillStyle = '#2a2c30'; g.fillRect(px + 4, py - 8, 8, 7); g.fillStyle = '#4a4e56'; g.fillRect(px + 5, py - 8, 3, 2); g.fillStyle = '#e8d040'; g.fillRect(px + 7, py - 11, 2, 2); }
      if (p.carry === 'laundry') { g.fillStyle = '#8a6a30'; g.fillRect(px + 1, py - 7, 14, 7); g.fillStyle = '#d8b878'; g.fillRect(px + 2, py - 6, 12, 5); g.fillStyle = '#e86a6a'; g.fillRect(px + 3, py - 9, 4, 3); g.fillStyle = '#6a9ae8'; g.fillRect(px + 8, py - 9, 4, 3); }
    } });
    if (garden) {
      actors.push(...this.farm.actors(cx, cy, this.vw, this.vh));
      actors.push(...this.chickens.actors(cx, cy));
      for (const [wx, wy] of (c && c.weeds) || []) actors.push({ base: wy, drawFn: (g) => g.drawImage(this.weedImg, wx - 6 - cx, wy - 10 - cy) });
      for (const cr of this.critters) {
        if (cr.kind === 'fly') actors.push({ base: cr.y + 20, drawFn: (g) => g.drawImage(cr.frames[Math.floor(cr.t * 10) % 2], Math.round(cr.x - cx), Math.round(cr.y - cy - 8)) });
        else actors.push({ base: cr.y, drawFn: (g) => g.drawImage(cr.frames[cr.flee > 0 ? 1 + (Math.floor(cr.t * 14) % 2) : 0], Math.round(cr.x - cx - 3), Math.round(cr.y - cy - 5 - (cr.hop > 0 ? 1 : 0))) });
      }
    }
    f.draw(ctx, cx, cy, this.vw, this.vh, actors);
    if (!garden) this._zones(ctx, cx, cy);
    if (ph === 'play') this._target(ctx, cx, cy);
    // doel-tegel aangeven
    if (ph === 'play' && garden && this.busy <= 0) {
      const a = this.currentAction();
      if (a && a.tile) {
        const [tx, ty] = this._tile();
        ctx.strokeStyle = Math.floor(this.t * 3) % 2 ? '#ffffff' : '#ffe060'; ctx.lineWidth = 1;
        ctx.strokeRect(tx * PPM - cx + 0.5, ty * PPM - cy + 0.5, 15, 15);
      }
    }
    for (const q of this.particles) {
      const x = Math.round(q.x - cx), y = Math.round(q.y - cy);
      if (q.img) { ctx.globalAlpha = Math.min(1, q.t * 2); ctx.drawImage(q.img, x, y); ctx.globalAlpha = 1; }
      else if (q.text) { ctx.font = '10px "Jersey 15", monospace'; ctx.textAlign = 'center'; ctx.globalAlpha = Math.min(1, q.t * 2); ctx.fillStyle = '#100c18'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillText(q.text, x + a, y + b); ctx.fillStyle = '#ffe860'; ctx.fillText(q.text, x, y); ctx.globalAlpha = 1; }
      else if (q.heart) { ctx.fillStyle = '#ff5a8a'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 3, y, 2, 2); ctx.fillRect(x, y + 1, 5, 2); ctx.fillRect(x + 1, y + 3, 3, 1); ctx.fillRect(x + 2, y + 4, 1, 1); }
      else { ctx.fillStyle = q.c; ctx.fillRect(x, y, 2, 2); }
    }
    this._light(ctx);
  }

  // wippend pijltje boven de plek van je opdracht; op een andere verdieping wijst het naar de deur of de trap
  _target(ctx, cx, cy) {
    const q = this.prog.quest; let at = null, ready = false;
    if (this._sleeping || this._switching) return;
    if (q && q.find) {
      const it = this._interactables().filter((i) => q.find.test(i.label)), here = it.find((i) => i.floor === this.floorIdx);
      if (here) at = [here.x, here.y];
      else if (it.length) at = this.floorIdx === TUIN ? [HX + (KITCHEN_DOOR[0] + KITCHEN_DOOR[1]) / 2, HY + HD + 0.6] : this.floorIdx === ZOLDER ? [4.95, 16.4] : it[0].floor === ZOLDER ? [6.4, 22.6] : [(IN.kitchenDoor[0] + IN.kitchenDoor[1]) / 2, 32.4];
    }
    const arrow = (x, y, col) => {
      const ax = Math.round(x * PPM - cx), ay = Math.round(y * PPM - cy + Math.sin(this.t * 6) * 2);
      ctx.fillStyle = '#100c18'; ctx.fillRect(ax - 5, ay - 9, 11, 6); ctx.fillRect(ax - 4, ay - 3, 9, 2); ctx.fillRect(ax - 3, ay - 1, 7, 2); ctx.fillRect(ax - 2, ay + 1, 5, 2);
      ctx.fillStyle = col; ctx.fillRect(ax - 4, ay - 8, 9, 4); ctx.fillRect(ax - 3, ay - 4, 7, 2); ctx.fillRect(ax - 2, ay - 2, 5, 2); ctx.fillRect(ax - 1, ay, 3, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(ax - 4, ay - 8, 9, 1);
    };
    if (at) arrow(at[0], at[1] - 1.7, '#ffd840');
    ready = this.floorIdx === TUIN && this.state.orders.some((o) => this.prog.ready(o));
    if (ready && !(q && q.find && q.find.test('Prikbord'))) arrow(SPOTS.board[0], SPOTS.board[1] - 2.1, '#68e070');
  }

  // kamers waar je niet bent zijn donkerder en dragen hun naam; trap en tuindeuren hebben een bordje
  _zones(ctx, cx, cy) {
    const f = this.floor, p = this.player, id = f.roomAt(p.x, p.y), z0 = f.zones.find((z) => z.id === id);
    if (z0 && z0.group !== this._zone) { if (!this._zone) for (const z of f.zones) z.a = z.group === z0.group ? 0 : 1; this._zone = z0.group; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '10px "Jersey 15", monospace';
    for (const z of f.zones) {
      z.a += ((z.group === this._zone ? 0 : 1) - z.a) * 0.14;
      if (z.a < 0.02) continue;
      const x = z.r[0] * PPM - cx, y = z.r[1] * PPM - cy, w = (z.r[2] - z.r[0]) * PPM, h = (z.r[3] - z.r[1]) * PPM;
      ctx.fillStyle = `rgba(22,14,30,${0.68 * z.a})`; ctx.fillRect(x, y, w, h);
      if (z.name) this._plate(ctx, z.name, x + w / 2, y + 42 + (h - 42) / 2, z.a);
    }
    for (const l of f.labels) this._plate(ctx, l.text, l.x - cx, l.y - cy, 1, true);
  }
  _plate(ctx, text, x, y, a, exit = false) {
    const w = 2 * Math.ceil(ctx.measureText(text).width / 2) + 6; x = Math.round(x); y = Math.round(y);
    ctx.globalAlpha = a * 0.92;
    ctx.fillStyle = '#1a1008'; ctx.fillRect(x - w / 2 - 2, y - 7, w + 4, 14);
    ctx.fillStyle = exit ? '#f8d868' : '#8890b8'; ctx.fillRect(x - w / 2 - 1, y - 6, w + 2, 12);
    ctx.fillStyle = '#141848'; ctx.fillRect(x - w / 2, y - 5, w, 10);
    ctx.fillStyle = exit ? '#ffe890' : '#ffffff'; ctx.fillText(text, x, y + 0.5);
    ctx.globalAlpha = 1;
  }

  _light(ctx) {
    const W = this.vw, H = this.vh, hour = this.state.time / 60;
    let tint = null, a = 0;
    if (hour >= 17 && hour < 19.5) { tint = '255,150,60'; a = (hour - 17) / 2.5 * 0.22; }
    else if (hour >= 19.5 && hour < 21) { const k = (hour - 19.5) / 1.5; tint = `${Math.round(255 - k * 225)},${Math.round(150 - k * 100)},${Math.round(60 + k * 80)}`; a = 0.22 + k * 0.33; }
    else if (hour >= 21 || hour < 5.5) { tint = '30,50,140'; a = 0.55; }
    else if (hour < 7) { const k = (hour - 5.5) / 1.5; tint = '255,170,120'; a = 0.3 * (1 - k); }
    if (this.floorIdx === TUIN && hour >= 6 && hour < 18) { ctx.fillStyle = 'rgba(255,226,130,0.07)'; ctx.fillRect(0, 0, W, H); }
    if (tint) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(${tint},${this.floorIdx === TUIN ? a : a * 0.5})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.floorIdx === TUIN && this.state.decor.lampionnen && (hour >= 18.5 || hour < 6)) { // lampionnen geven 's avonds licht
      ctx.globalCompositeOperation = 'screen';
      for (const [dx, dy, col] of [[-1.05, -0.95, '255,110,90'], [-0.15, -0.55, '255,200,80'], [0.7, -1.05, '110,200,255']]) for (const rr of [22, 14, 8]) { ctx.fillStyle = `rgba(${col},0.16)`; ctx.beginPath(); ctx.arc((DECOR.lampionnen.at[0] + dx) * PPM - this.cam.x, (DECOR.lampionnen.at[1] + dy) * PPM - this.cam.y, rr, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    }
    const ph = this.phase, t = this.phaseT;
    let white = 0, lid = 0;
    if (ph === 'white') {
      white = t < 2.5 ? 1 : Math.max(0, 1 - (t - 2.5) / 5) ** 1.5;
      for (const [st, d] of [[3.2, 0.5], [5.0, 0.35], [6.6, 0.25]]) { const u = (t - st) / d; if (u > 0 && u < 1) lid = Math.max(lid, Math.sin(u * Math.PI)); }
    }
    if (white > 0) {
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, W * 0.75);
      g.addColorStop(0, `rgba(255,255,250,${white})`); g.addColorStop(1, `rgba(255,248,220,${white * 0.85})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(255,255,252,${Math.min(1, white * 1.1)})`; ctx.fillRect(0, 0, W, H);
    }
    if (lid > 0) { const h = Math.round(lid * H * 0.52); ctx.fillStyle = '#1a0c08'; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); }
  }
}
