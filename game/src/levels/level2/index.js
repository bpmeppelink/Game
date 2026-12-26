// LEVEL 2 — "Het nieuwe huis". 16-bit pixel-art van bovenaf: tuinieren, kippen en klusjes in huis.
// Begint met verblindend zonlicht dat wegtrekt; je wordt wakker op het gras in de tuin van je nieuwe huis.
import { PPM, canvas, rng } from './pix.js';
import { Floor } from './world.js';
import { buildGarden, makeHouseExterior, HX, HY, HW, HD, WORLD_W, WORLD_H, KITCHEN_DOOR, LIVING_DOOR, KITCHEN_WIN, LIVING_WIN, SPOTS, BEDS } from './garden.js';
import { buildGround, buildAttic } from './house.js';
import { charSheet, butterflyFrames, birdFrames, toolIcon, dryingRack } from './sprites.js';
import { tileAt } from './art.js';
import { Sound } from './sound.js';
import { Farm, CROPS, CROP_KEYS, produceIcon } from './farm.js';
import { Chickens, RUN, COOP, FEEDER } from './chickens.js';
import { Hud } from './hud.js';

const SPEED = 2.1 * PPM;           // px per seconde
const STRIDE = 5;                  // px per loopstand (voeten 'plakken' aan de grond)
const MIN_PER_SEC = 10 / 7;        // 10 spelminuten per 7 seconden
const SAVE_KEY = 'nieuwe-huis-save-v1';
const MAX_WATER = 20;
const LAYOUT = 3;                  // indeling van tuin en huis; oudere opgeslagen spellen verhuizen mee
const STEP_MAT = { grass: 'grass', gravel: 'gravel', oak: 'wood', oakPale: 'wood', pine: 'wood', other: 'wood', terracotta: 'tile', whiteTile: 'tile', greyTile: 'tile', soil: 'grass', border: 'grass', darkwood: 'wood', bathWood: 'wood' };
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const EGG_PRICE = 10, MEAT_PRICE = 40;

function newState() {
  return {
    day: 1, time: 9 * 60, coins: 50, energy: 100, happy: 60, water: MAX_WATER,
    seeds: { wortel: 6, sla: 6, tomaat: 3, aardbei: 0, pompoen: 0 },
    bag: {}, crate: {}, farm: [], chickens: [true, true], fed: false, eggs: 0, petted: [false, false],
    chores: null, layout: LAYOUT,
  };
}

export class Level2 {
  constructor(input) {
    this.input = input;
    this.t = 0; this.floorIdx = 0; this.insideK = 0;
    this.phase = 'white'; this.phaseT = 0;
    this.tool = 'hand'; this.seedKind = 'wortel';
    this.busy = 0; this.particles = [];
    this.state = newState();
  }

  build() {
    const f0 = new Floor(WORLD_W, WORLD_H, { bg: [64, 120, 52] });
    buildGarden(f0);
    buildGround(f0);
    this.chickens = new Chickens(f0);
    f0.bake();
    const f1 = new Floor(WORLD_W, WORLD_H, { bg: [18, 16, 20], cap: (x, y) => { const c = tileAt(y + 900, x + 4, -0.9, 6); return [c[0] * 0.62, c[1] * 0.58, c[2] * 0.7]; } });
    buildAttic(f1);
    f1.bake();
    this.floors = [f0, f1];
    this.farm = new Farm(f0);
    f0.drawUnder = (ctx, cx, cy) => { this.farm.drawSoil(ctx, cx, cy); this._drawDust(ctx, cx, cy); };
    this.sheet = charSheet();
    this.toolImgs = {}; for (const k of ['hoe', 'can', 'seeds', 'vacuum', 'sponge', 'hand']) this.toolImgs[k] = toolIcon(k);
    this.prodImgs = {}; for (const k of CROP_KEYS) this.prodImgs[k] = produceIcon(k);
    this.rackImgs = [dryingRack(false), dryingRack(true)];
    this.player = { x: SPOTS.start[0] * PPM, y: SPOTS.start[1] * PPM, dir: 'down', dist: 0, moving: false, carry: null };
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
    // ongeveer 13 m hoog in beeld (gevel, terras en gazon tegelijk), maar nooit breder dan de wereld
    let scale = Math.max(2, Math.round(H / 215), Math.ceil(W / (WORLD_W * PPM)));
    if (this.indoors) scale = Math.round(scale * 1.4);      // binnen dichterbij, zodat je de inrichting goed ziet
    this.cv.width = Math.ceil(W / scale); this.cv.height = Math.ceil(H / scale);
    this.cv.style.width = `${(this.cv.width * scale) / dpr}px`;
    this.cv.style.height = `${(this.cv.height * scale) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.vw = this.cv.width; this.vh = this.cv.height;
  }

  // fresh = nieuw spel (na level 1); anders verder met een opgeslagen spel als dat er is
  start({ fresh = true } = {}) {
    this.sound = new Sound(); this.sound.resume();
    const saved = !fresh && this._load();
    if (saved) {
      this.phase = 'play'; this.hud.setPlaying(true);
      this._placeInBed();
      this.hud.msg(`Goedemorgen! Dag ${this.state.day}.`, 3);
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
      if (s.layout !== LAYOUT) this._moveIn();
      return true;
    } catch { return false; }
  }
  // opgeslagen spel van voor de nieuwe indeling: gewassen naar vrije plekken in de bakken en het gazon, stof schuift mee met het huis
  _moveIn() {
    const old = this.farm.save(), spots = [];
    for (const [x, y] of BEDS) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) spots.push([x + k, y + j]);
    const [x0, y0, x1, y1] = SPOTS.lawn;
    for (let y = Math.ceil(y0); y < y1; y++) for (let x = Math.ceil(x0); x < x1; x++) if (this.farm.farmable(x, y)) spots.push([x, y]);
    this.farm.load([...old].sort((a, b) => (b.crop ? 1 : 0) - (a.crop ? 1 : 0)).slice(0, spots.length).map((t, i) => ({ ...t, tx: spots[i][0], ty: spots[i][1] })));
    const c = this.state.chores;
    if (c && c.dust) { for (const d of c.dust) { d.x += (HX - 5) * PPM; d.y += (HY - 2) * PPM; } c.dust = c.dust.filter((d) => this._reachable(d.x, d.y)); c.dust0 = c.dust.length; }
    if (c && c.plants) c.plants = c.plants.filter((i) => i < this.floors[0].props.plants.length + this.floors[1].props.plants.length);
    this.state.layout = LAYOUT;
  }
  resetSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } location.href = location.pathname + '?level=2'; }

  // ================= dag / klusjes =================
  _newDayChores(first = false) {
    const s = this.state, d = s.day, r = rng(d * 7919 + 3);
    const dust = [];
    const rooms = [[4.9, 7.7, 8.8, 13.8], [0.9, 11.1, 4.6, 13.2], [6.2, 4.8, 8.8, 7.0], [6.2, 0.6, 8.8, 4.3], [0.4, 0.4, 4.6, 4.4], [5.0, 0.5, 5.9, 5.9], [3.7, 6.0, 5.9, 7.4]];
    let tries = 0;
    while (dust.length < 7 && tries++ < 300) {
      const rm = rooms[Math.floor(r() * rooms.length)];
      const x = (HX + rm[0] + r() * (rm[2] - rm[0])) * PPM, y = (HY + rm[1] + r() * (rm[3] - rm[1])) * PPM;
      if (this._reachable(x, y)) dust.push({ x: Math.round(x), y: Math.round(y), seed: Math.floor(r() * 1000) });
    }
    const n = first ? 4 : 1 + Math.floor(r() * 3);
    const wins = ['kitchen', 'kdoor', 'ldoor', 'living'].sort(() => r() - 0.5).slice(0, n);
    s.chores = {
      dust, dust0: dust.length,
      windows: { kitchen: wins.includes('kitchen'), kdoor: wins.includes('kdoor'), ldoor: wins.includes('ldoor'), living: wins.includes('living') },
      dishes: true, bed: true,
      laundry: (d % 2 === 1) ? 'full' : 'none', washT: 0, rack: false,
      trash: (d % 2 === 1) ? 'full' : 'none',
      plants: (d % 2 === 1) ? [...Array(this.floors[0].props.plants.length + this.floors[1].props.plants.length).keys()] : [],
    };
    s.petted = [false, false];
  }
  // kan de speler hier echt komen? (vlek vullen vanaf het bed, met de maat van het poppetje)
  _reachable(x, y) {
    const f = this.floors[0], w = f.w >> 1;
    if (!this._reach) {
      const seen = this._reach = new Uint8Array(w * (f.h >> 1)), q = [[((HX + 2.6) * PPM) >> 1, ((HY + 3.25) * PPM) >> 1]];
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
    if (s.chickens.some(Boolean)) out.push({ label: 'Kippen voeren', done: s.fed });
    if (s.eggs > 0) out.push({ label: `Eieren rapen (${s.eggs})`, done: false });
    return out;
  }
  _choreDone(text) {
    const s = this.state;
    s.happy = Math.min(100, s.happy + 4);
    s.energy = Math.max(0, s.energy - 2);
    this.sound.sfx('done');
    const left = this.choreList().filter((c) => !c.done).length;
    if (left === 0 && !s.allDoneBonus) { s.allDoneBonus = true; s.happy = Math.min(100, s.happy + 10); this.hud.msg('Alle klusjes gedaan! Je voelt je heerlijk. ♥', 3.5); }
    else this.hud.msg(text, 2);
  }

  _sleep(passedOut = false) {
    if (this._sleeping) return;
    this._sleeping = true;
    this.hud.fade(true); this.sound.sfx('sleep');
    setTimeout(() => {
      const s = this.state;
      let earned = 0;
      for (const [k, n] of Object.entries(s.crate)) earned += n * (k === 'ei' ? EGG_PRICE : k === 'vlees' ? MEAT_PRICE : CROPS[k].price);
      s.crate = {}; s.coins += earned;
      const undone = this.choreList().filter((c) => !c.done).length;
      s.happy = Math.max(0, s.happy - undone * 3);
      const alive = s.chickens.filter(Boolean).length;
      if (s.fed) s.eggs += alive;
      s.fed = false; s.allDoneBonus = false;
      this.farm.newDay();
      s.day += 1; s.time = 6 * 60 + 30;
      s.energy = passedOut ? 60 : 100;
      s.water = MAX_WATER;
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
    }, 1400);
  }
  _placeInBed() {
    this.floorIdx = 0;
    this.player.x = (HX + 2.6) * PPM; this.player.y = (HY + 3.25) * PPM; this.player.dir = 'down';
    this._snapCam();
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
    const s = this.state, c = s.chores, out = [], H = (x, y) => [HX + x, HY + y];
    const add = (floor, [x, y], r, label, fn, tool = 'sponge') => out.push({ floor, x, y, r, label, fn, tool });
    if (!c) return out;
    const p0 = this.floors[0].props, p1 = this.floors[1].props;
    if (c.dishes) add(0, H(p0.sink.x, p0.sink.y), 0.9, 'Afwassen', () => this._work(1.2, 'scrub', 'sponge', () => { c.dishes = false; this._applyVisuals(); this._choreDone('De afwas is gedaan.'); }));
    if (c.trash === 'full') add(0, H(p0.trash.x, p0.trash.y), 0.8, 'Vuilniszak pakken', () => { c.trash = 'carry'; this._applyVisuals(); this.hud.msg('Breng de vuilniszak naar de kliko\'s bij de schuur.', 2.5); });
    if (c.trash === 'carry') add(0, SPOTS.bins, 1.1, 'Vuilnis weggooien', () => { c.trash = 'none'; c.trashDone = true; this._applyVisuals(); this.sound.sfx('hoe'); this._choreDone('Vuilnis staat buiten.'); });
    if (c.bed) add(0, H(p0.bed.x, p0.bed.y), 1.1, 'Bed opmaken', () => this._work(0.9, 'scrub', 'hand', () => { c.bed = false; this._applyVisuals(); this._choreDone('Bed opgemaakt.'); }));
    else add(0, H(p0.bed.x, p0.bed.y), 1.1, 'Slapen', () => this.hud.dialog(s.time < 18 * 60 ? 'Nu al gaan slapen? De dag is nog niet om.' : 'Gaan slapen?', [{ label: 'Slapen', fn: () => this._sleep() }, { label: 'Nog niet' }]));
    if (c.laundry === 'full') add(0, H(p0.basket.x, p0.basket.y), 0.9, 'Was in de machine', () => { c.laundry = 'washing'; c.washT = 40; this.sound.sfx('wash'); this._applyVisuals(); this.hud.msg('De wasmachine draait. Kom straks terug.', 2.5); });
    if (c.laundry === 'wet') add(0, H(p0.washer.x, p0.washer.y), 0.9, 'Was eruit halen', () => { c.laundry = 'carry'; this._applyVisuals(); this.hud.msg('Hang de was op aan het droogrek op het terras.', 2.5); });
    if (c.laundry === 'carry') add(0, SPOTS.rack, 1.1, 'Was ophangen', () => this._work(1.0, 'scrub', 'hand', () => { c.laundry = 'none'; c.rack = true; this._applyVisuals(); this._choreDone('De was hangt te drogen in de zon.'); }));
    const plants = [...p0.plants.map((q, i) => ({ ...q, i })), ...p1.plants.map((q, i) => ({ ...q, i: p0.plants.length + i }))];
    for (const q of plants) if (c.plants.includes(q.i)) add(q.floor, H(q.x, q.y - 0.2), 0.8, 'Plant water geven', () => {
      if (s.water <= 0) { this.sound.sfx('bad'); this.hud.msg('De gieter is leeg. Vul hem bij de regenton.', 2.5); return; }
      s.water--; this._work(0.6, 'water', 'can', () => { c.plants = c.plants.filter((i) => i !== q.i); c.plantsDone = true; this._choreDone('De plant heeft water.'); });
    });
    const wy = HY + HD + 0.45;
    for (const [k, rr] of [['kitchen', KITCHEN_WIN], ['kdoor', KITCHEN_DOOR], ['ldoor', LIVING_DOOR], ['living', LIVING_WIN]]) if (c.windows[k]) add(0, [HX + (rr[0] + rr[1]) / 2, wy], 1.0, 'Raam lappen', () => this._work(1.2, 'scrub', 'sponge', () => { c.windows[k] = false; this._applyVisuals(); this._choreDone('Het raam glimt weer.'); }));
    if (s.water < MAX_WATER) add(0, SPOTS.barrel, 0.9, 'Gieter vullen', () => { s.water = MAX_WATER; this.sound.sfx('water'); this.hud.msg('De gieter is vol.', 1.5); });
    const sellable = Object.values(s.bag).reduce((a, b) => a + b, 0);
    add(0, SPOTS.crate, 1.0, sellable ? `In verkoopkist (${sellable})` : 'Verkoopkist', () => {
      if (!sellable) { this.hud.msg('Leg hier oogst en eieren in.\nMorgenochtend krijg je het geld.', 3); return; }
      for (const [k, n] of Object.entries(s.bag)) s.crate[k] = (s.crate[k] || 0) + n;
      s.bag = {}; this.sound.sfx('coin'); this.hud.msg('In de kist gelegd. Morgenochtend krijg je het geld.', 2.5);
    });
    for (const q of [SPOTS.shedDoor, SPOTS.seedStand]) add(0, q, 1.3, 'Zaadjes kopen', () => this._shop());
    if (s.chickens.some(Boolean) && !s.fed) add(0, [FEEDER.x, FEEDER.y - 0.1], 0.9, 'Kippen voeren', () => this._work(0.8, 'cluck', 'hand', () => { s.fed = true; this._applyVisuals(); this._choreDone('De kippen pikken tevreden het voer op.'); }));
    if (s.eggs > 0) add(0, [COOP.x, COOP.y + 0.15], 1.0, `Eieren rapen (${s.eggs})`, () => { s.bag.ei = (s.bag.ei || 0) + s.eggs; this.hud.msg(`${s.eggs} ${s.eggs === 1 ? 'ei' : 'eieren'} geraapt!`, 2); s.eggs = 0; this.sound.sfx('pop'); s.happy = Math.min(100, s.happy + 3); this._applyVisuals(); });
    return out;
  }

  _shop() {
    const s = this.state;
    const opts = CROP_KEYS.map((k) => ({ label: `${CROPS[k].name} · ${CROPS[k].seed}`, icon: this.prodImgs[k].toDataURL(), disabled: s.coins < CROPS[k].seed, keep: true,
      fn: () => { if (s.coins < CROPS[k].seed) return; s.coins -= CROPS[k].seed; s.seeds[k] = (s.seeds[k] || 0) + 1; this.sound.sfx('coin'); this.seedKind = k; this._shop(); } }));
    opts.push({ label: 'Klaar' });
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
    if (this.floorIdx !== 0) return null;
    const s = this.state;
    const hen = this.chickens.near(fx, fy + 4, 13);
    if (hen) {
      const idx = this.chickens.list.indexOf(hen);
      if (this.tool === 'hoe') return { label: `${hen.name} slachten`, fn: () => this.hud.dialog(`Wil je ${hen.name} echt slachten? Dat maakt je niet gelukkig…`, [{ label: 'Ja, slachten', fn: () => this._slaughter(hen, idx) }, { label: 'Nee!' }]) };
      if (!s.petted[idx]) return { label: `${hen.name} aaien`, fn: () => { s.petted[idx] = true; s.happy = Math.min(100, s.happy + 3); this.sound.sfx('cluck'); this._hearts(hen.x, hen.y - 12); this.hud.msg(`${hen.name} kakelt tevreden.`, 1.8); } };
    }
    const [tx, ty] = this._tile(), t = this.farm.get(tx, ty);
    if (this.farm.ready(tx, ty)) return { label: 'Oogsten', tile: true, fn: () => this._work(0.35, 'pop', 'hand', () => { const k = this.farm.harvest(tx, ty); s.bag[k] = (s.bag[k] || 0) + 1; s.happy = Math.min(100, s.happy + 2); this._pop(tx, ty, k); }) };
    if (this.tool === 'hoe' && !t && !this._inRun(tx, ty) && this.farm.farmable(tx, ty)) return { label: 'Schoffelen', tile: true, fn: () => this._work(0.4, 'hoe', 'hoe', () => { this.farm.till(tx, ty); s.energy = Math.max(0, s.energy - 2); this._dirt(tx, ty); }) };
    if (this.tool === 'can' && t && !t.watered) return { label: s.water > 0 ? 'Water geven' : 'Gieter is leeg', tile: true, fn: () => {
      if (s.water <= 0) { this.sound.sfx('bad'); this.hud.msg('De gieter is leeg. Vul hem bij de regenton naast de keukendeur.', 2.5); return; }
      this._work(0.45, 'water', 'can', () => { this.farm.water(tx, ty); s.water--; s.energy = Math.max(0, s.energy - 1); this._splash(tx, ty); });
    } };
    if (this.tool === 'seeds' && t && !t.crop) return { label: (s.seeds[this.seedKind] || 0) > 0 ? `Zaaien: ${CROPS[this.seedKind].name}` : `Geen zaadjes (${CROPS[this.seedKind].name})`, tile: true, fn: () => {
      if (!(s.seeds[this.seedKind] > 0)) { this.sound.sfx('bad'); this.hud.msg('Op! Koop nieuwe zaadjes in de schuur.', 2.5); return; }
      this._work(0.3, 'plant', 'seeds', () => { this.farm.plant(tx, ty, this.seedKind); s.seeds[this.seedKind]--; });
    } };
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
    const c = this.state.chores; if (!c || this.insideK < 0.05) return;
    ctx.globalAlpha = this.insideK;
    for (const d of c.dust) {
      const x = d.x - cx, y = d.y - cy; if (x < -6 || y < -6 || x > this.vw || y > this.vh) continue;
      ctx.fillStyle = '#8a847a'; ctx.fillRect(x - 3, y - 1, 6, 3); ctx.fillRect(x - 2, y - 2, 4, 5);
      ctx.fillStyle = '#c8c2b6'; ctx.fillRect(x - 2, y - 1, 2, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
      ctx.fillStyle = '#5a544a'; ctx.fillRect(x + (d.seed % 3) - 1, y + 2, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  _applyVisuals() {
    const s = this.state, c = s.chores, f0 = this.floors[0], p = f0.props;
    if (!c) return;
    f0.houseEntity.img = makeHouseExterior(c.windows);
    p.sink.e.img = c.dishes ? p.sink.dirty : p.sink.clean;
    p.bed.e.img = c.bed ? p.bed.messy : p.bed.made;
    p.trash.e.img = c.trash === 'full' ? p.trash.full : p.trash.empty;
    p.basket.e.img = c.laundry === 'full' ? p.basket.full : p.basket.empty;
    f0.rackEntity.img = this.rackImgs[c.rack ? 1 : 0];
    this.chickens.setState(s.fed, s.eggs);
    this.chickens.list.forEach((h, i) => { h.alive = s.chickens[i]; });
    this.player.carry = c.trash === 'carry' ? 'trash' : c.laundry === 'carry' ? 'laundry' : null;
  }

  _getUp() { if (this.phase !== 'awake') return; this.phase = 'getup'; this.phaseT = 0; this.hud.hideMsg(); }

  // ================= update =================
  update(dt) {
    this.t += dt; this.phaseT += dt;
    const p = this.player, inp = this.input.read(), s = this.state;
    if (this.phase === 'white' && this.phaseT > 7.5) { this.phase = 'waking'; this.phaseT = 0; }
    if (this.phase === 'waking' && this.phaseT > 1.2) { this.phase = 'awake'; this.phaseT = 0; this.hud.msg('Je wordt wakker in de zonovergoten tuin\nvan je nieuwe huis.'); }
    if (this.phase === 'awake' && this.phaseT > 4 && !this._hint1) { this._hint1 = true; this.hud.msg('Beweeg om op te staan.'); }
    if (this.phase === 'awake' && (Math.abs(inp.mx) > 0.3 || Math.abs(inp.my) > 0.3) && this.phaseT > 1) this._getUp();
    if (this.phase === 'getup' && this.phaseT > 0.6) {
      this.phase = 'play'; this.phaseT = 0; this.hud.setPlaying(true);
      this.hud.msg('Kijk eens rond. Rechtsboven staan je klusjes.\nMet de A-knop doe je iets, onderin kies je gereedschap.', 6);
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

    p.moving = false;
    if (this.phase === 'play' && !this._switching && this.busy <= 0 && !this._sleeping) {
      let mx = inp.mx, my = -inp.my;
      const len = Math.hypot(mx, my);
      if (len > 0.18) {
        if (len > 1) { mx /= len; my /= len; }
        const sp = SPEED * Math.min(1, len * 1.25) * (s.energy <= 0 ? 0.6 : 1);
        const x0 = p.x, y0 = p.y;
        this._move(mx * sp * dt, 0); this._move(0, my * sp * dt);
        const moved = Math.hypot(p.x - x0, p.y - y0);
        if (Math.abs(mx) > Math.abs(my) * 1.1) p.dir = mx > 0 ? 'right' : 'left'; else if (Math.abs(my) > 0.01) p.dir = my > 0 ? 'down' : 'up';
        if (moved > 0.01) {
          p.moving = true;
          const before = Math.floor(p.dist / STRIDE);
          p.dist += moved;
          const after = Math.floor(p.dist / STRIDE);
          if (after !== before && after % 2 === 0) this.sound.step(STEP_MAT[this.floor.matAt(p.x, p.y)] || 'stone');
        }
      }
      this._triggers();
      const c = s.chores;
      const vac = this.tool === 'vacuum' && this.floorIdx === 0 && this.insideK > 0.5;
      this.sound.vacuum(vac && p.moving);
      if (vac && c) {
        const [fx, fy] = this._front(8);
        const before = c.dust.length;
        c.dust = c.dust.filter((d) => Math.hypot(d.x - fx, d.y - (fy + 4)) > 9);
        if (c.dust.length < before) { this.sound.sfx('dust'); s.energy = Math.max(0, s.energy - 0.5); if (c.dust.length === 0) this._choreDone('Het hele huis is gezogen!'); }
      }
    } else if (this.sound) this.sound.vacuum(false);

    // drempel met speling, zodat het beeld niet heen en weer springt als je in de deuropening staat
    const edge = (HY + HD) * PPM + (this.indoors ? 2 : -5);
    const inHouse = this.floorIdx === 1 || (p.x > HX * PPM && p.x < (HX + HW) * PPM && p.y > HY * PPM && p.y < edge);
    if (inHouse !== !!this.indoors) { this.indoors = inHouse; this.insideK = inHouse ? 1 : 0; this.cut = 1; this.resize(); this._snapCam(); }
    if (this.cut > 0) this.cut = Math.max(0, this.cut - dt * 3.5);
    this.insideK += ((inHouse ? 1 : 0) - this.insideK) * Math.min(1, dt * 6);
    const room = this.floor.rooms[this.floor.roomAt(p.x, p.y)];
    const rname = inHouse && room ? room.name : (this.phase === 'play' ? 'Tuin' : '');
    if (rname !== this._room) { this._room = rname; if (this.phase === 'play' && rname) this.hud.room(rname); }
    this.sound.update(dt, inHouse ? 1 : 0); this.sound.attic = this.floorIdx === 1;

    const hour = s.time / 60;
    this.chickens.update(dt, p, hour >= 20.5 || hour < 6, s.fed);
    if (this.phase === 'play' && this.floorIdx === 0 && !inHouse && Math.random() < dt * 0.06) this.sound.sfx('cluck');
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
    for (const q of this.particles) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; if (!q.img && !q.heart) q.vy += 120 * dt; }
    this.particles = this.particles.filter((q) => q.t > 0);

    const tx = p.x - this.vw / 2, ty = p.y - 16 - this.vh / 2 - this._look();
    const k = Math.min(1, dt * 7);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this._clampCam();
    this.hud.update();
  }

  _snapCam() { const p = this.player; this.cam.x = p.x - this.vw / 2; this.cam.y = p.y - 16 - this.vh / 2 - this._look(); this._clampCam(); }
  // vlak bij het huis kijkt de camera iets omhoog, zodat je de hele gevel met het pannendak ziet
  _look() { const y = this.player.y / PPM - (HY + HD); return this.floorIdx === 0 && y > -0.3 ? 44 * Math.max(0, Math.min(1, (13 - y) / 7)) * (1 - this.insideK) : 0; }
  _clampCam() {
    if (this.floorIdx === 1) {
      const x0 = HX * PPM - 20, x1 = (HX + HW) * PPM + 20, y0 = HY * PPM - 20, y1 = (HY + HD) * PPM + 20;
      this.cam.x = this.vw > x1 - x0 ? (x0 + x1) / 2 - this.vw / 2 : Math.max(x0, Math.min(x1 - this.vw, this.cam.x));
      this.cam.y = this.vh > y1 - y0 ? (y0 + y1) / 2 - this.vh / 2 : Math.max(y0, Math.min(y1 - this.vh, this.cam.y));
      return;
    }
    const f = this.floor;
    this.cam.x = Math.max(0, Math.min(f.w - this.vw, this.cam.x));
    this.cam.y = Math.max(-30, Math.min(f.h - this.vh, this.cam.y));
  }

  _fits(f, x, y) { return f.isWalk(x - 4, y - 3) && f.isWalk(x + 4, y - 3) && f.isWalk(x - 4, y) && f.isWalk(x + 4, y) && f.isWalk(x, y - 3) && f.isWalk(x, y); }
  _move(dx, dy) {
    const p = this.player, f = this.floor;
    const nx = p.x + dx, ny = p.y + dy;
    const ok = (x, y) => this._fits(f, x, y);
    if (ok(nx, ny)) { p.x = nx; p.y = ny; return; }
    if (dx !== 0) for (const sft of [-1, 1, -2, 2, -3, 3]) if (ok(nx, ny + sft)) { p.x = nx; p.y = ny + sft * 0.5; return; }
    if (dy !== 0) for (const sft of [-1, 1, -2, 2, -3, 3]) if (ok(nx + sft, ny)) { p.x = nx + sft * 0.5; p.y = ny; return; }
  }

  _triggers() {
    const p = this.player, lx = p.x / PPM - HX, ly = p.y / PPM - HY;
    if (this.floorIdx === 0 && lx > 3.3 && lx < 4.09 && ly > 7.7 && ly < 8.9 && p.dir === 'up') this._switchFloor(1, 3.7, 6.85, 'up');
    else if (this.floorIdx === 1 && lx > 2.6 && lx < 4.2 && ly > 6.98 && p.dir === 'down') this._switchFloor(0, 3.66, 9.9, 'down');
  }
  _switchFloor(idx, lx, ly, dir) {
    this._switching = true;
    this.hud.fade(true);
    for (let i = 0; i < 5; i++) setTimeout(() => this.sound.step('wood'), i * 110);
    setTimeout(() => {
      this.floorIdx = idx;
      this.player.x = (HX + lx) * PPM; this.player.y = (HY + ly) * PPM; this.player.dir = dir;
      this._snapCam(); this.hud.fade(false); this._room = null;
      setTimeout(() => { this._switching = false; }, 250);
    }, 420);
  }

  // ================= tekenen =================
  render() {
    const ctx = this.ctx, f = this.floor, p = this.player, ph0 = this.phase;
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    ctx.fillStyle = this.floorIdx === 1 ? '#141016' : '#40783a';
    ctx.fillRect(0, 0, this.vw, this.vh);
    for (const e of f.entities) if (e.sway) e.dx = Math.round(Math.sin(this.t * 0.9) * 0.6);
    const under = (z) => p.x > z[0] * PPM && p.x < z[2] * PPM && p.y > z[1] * PPM && p.y < z[3] * PPM;
    const ease = (e, to) => { e.alpha += (to - e.alpha) * 0.15; };
    for (const e of f.overhead) if (e.zone) ease(e, under(e.zone) ? 0.45 : 1);
    if (this.floorIdx === 0) {
      ease(f.shedEntity, under(f.shedEntity.zone) ? 0.4 : 1);
      const lx = p.x / PPM - HX, near = p.y > (HY + HD - 0.4) * PPM && p.y < (HY + HD + 1.3) * PPM && ph0 === 'play';
      [KITCHEN_DOOR, LIVING_DOOR].forEach((d, i) => ease(f.doors[i], near && lx > d[0] - 0.2 && lx < d[1] + 0.2 ? 1 : 0));
    }
    const here = f.roomAt(p.x, p.y);
    for (const e of f.backdrops) e.alpha += ((e.rooms.includes(here) ? 1 : 0) - e.alpha) * 0.2;
    const hr = this.state.time / 60;
    f.sunK = (hr < 7 ? 0 : hr < 9 ? (hr - 7) / 2 : hr < 16 ? 1 : Math.max(0, 1 - (hr - 16) / 3)) * (this.floorIdx === 1 ? 1 : this.insideK);
    const ik = this.insideK;
    const alphaFor = (g) => g === 'roof' ? 1 - ik : g === 'tall' ? 1 - ik : (g === 'in' || g === 'walls' || g === 'backdrop') ? (this.floorIdx === 1 ? 1 : ik) : 1;
    const c = this.state.chores;
    if (c && this.floorIdx === 0) { const w = f.props.washer; w.e.img = c.laundry === 'washing' ? w.run[Math.floor(this.t * 12) % 2] : w.idle; }

    const actors = [];
    const ph = this.phase;
    let img, ox = 9, oy = 31;
    if (ph === 'white' || ph === 'waking') { img = this.sheet.lie; ox = 16; oy = 14; }
    else if (ph === 'awake') { img = this.sheet.lieOpen; ox = 16; oy = 14; }
    else if (ph === 'getup') { const up = this.phaseT >= 0.3; img = up ? this.sheet.downIdle : this.sheet.lieOpen; ox = up ? 9 : 16; oy = up ? 31 : 14 + Math.round(this.phaseT * 20); }
    else if (this.busy > 0) img = this.sheet[p.dir + 'Use'];
    else img = p.moving ? this.sheet[p.dir][Math.floor(p.dist / STRIDE) % 4] : this.sheet[p.dir + 'Idle'];
    const toolImg = this.busy > 0 ? this.toolImgs[this.busyTool || 'hand'] : null;
    const vacOn = this.tool === 'vacuum' && this.insideK > 0.5 && ph === 'play' && this.floorIdx === 0;
    actors.push({ base: p.y, drawFn: (g) => {
      g.fillStyle = 'rgba(20,30,10,0.3)'; g.fillRect(Math.round(p.x - cx - 5), Math.round(p.y - cy - 1), 10, 2); g.fillRect(Math.round(p.x - cx - 4), Math.round(p.y - cy - 2), 8, 4);
      const px = Math.round(p.x - ox - cx), py = Math.round(p.y - oy - cy);
      if (vacOn && p.dir !== 'down') g.drawImage(this.toolImgs.vacuum, px + (p.dir === 'left' ? 9 : p.dir === 'right' ? -9 : 0), py + 17);
      if (toolImg && p.dir === 'up') g.drawImage(toolImg, px, py + 4);
      g.drawImage(img, px, py);
      if (toolImg && p.dir !== 'up') g.drawImage(toolImg, px + DIRV[p.dir][0] * 9, py + 11 + DIRV[p.dir][1] * 5 - (Math.floor(this.busy * 10) % 2));
      if (vacOn && p.dir === 'down') g.drawImage(this.toolImgs.vacuum, px, py + 22);
      if (p.carry === 'trash') { g.fillStyle = '#1a1c20'; g.fillRect(px + 3, py - 9, 10, 9); g.fillStyle = '#2a2c30'; g.fillRect(px + 4, py - 8, 8, 7); g.fillStyle = '#4a4e56'; g.fillRect(px + 5, py - 8, 3, 2); g.fillStyle = '#e8d040'; g.fillRect(px + 7, py - 11, 2, 2); }
      if (p.carry === 'laundry') { g.fillStyle = '#8a6a30'; g.fillRect(px + 1, py - 7, 14, 7); g.fillStyle = '#d8b878'; g.fillRect(px + 2, py - 6, 12, 5); g.fillStyle = '#e86a6a'; g.fillRect(px + 3, py - 9, 4, 3); g.fillStyle = '#6a9ae8'; g.fillRect(px + 8, py - 9, 4, 3); }
    } });
    if (this.floorIdx === 0) {
      actors.push(...this.farm.actors(cx, cy, this.vw, this.vh));
      actors.push(...this.chickens.actors(cx, cy));
      for (const cr of this.critters) {
        if (cr.kind === 'fly') actors.push({ base: cr.y + 20, drawFn: (g) => g.drawImage(cr.frames[Math.floor(cr.t * 10) % 2], Math.round(cr.x - cx), Math.round(cr.y - cy - 8)) });
        else actors.push({ base: cr.y, drawFn: (g) => g.drawImage(cr.frames[cr.flee > 0 ? 1 + (Math.floor(cr.t * 14) % 2) : 0], Math.round(cr.x - cx - 3), Math.round(cr.y - cy - 5 - (cr.hop > 0 ? 1 : 0))) });
      }
    }
    f.draw(ctx, cx, cy, this.vw, this.vh, actors, alphaFor);

    // binnen: de tuin buiten het huis wordt donkerder, zodat de kamers eruit springen
    if (this.floorIdx === 0 && ik > 0.02) {
      const dim = 0.72 * ik, R = (x0, y0, x1, y1, k = 1) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.vw, x1); y1 = Math.min(this.vh, y1); if (x1 > x0 && y1 > y0 && k > 0) { ctx.fillStyle = `rgba(16,14,28,${dim * k})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); } };
      const hx = HX * PPM - cx, hx1 = hx + HW * PPM, wall = HY * PPM - 12 - cy, top = wall - 26, bot = (HY + HD) * PPM - cy, notch = Math.round((HY + 5.04) * PPM) - cy;
      R(0, 0, this.vw, top); R(0, bot, this.vw, this.vh); R(0, top, hx, bot); R(hx1, top, this.vw, bot); R(hx, notch, hx + 8, bot);
      // boven de voorgevel steekt alleen de achterwand van de kamer waar je bent uit
      let nw = null; for (const e of f.backdrops) if (e.y < HY * PPM - 12 && (!nw || e.alpha > nw.alpha)) nw = e;
      const n0 = nw.x - cx, n1 = n0 + nw.img.width; R(hx, top, n0, wall); R(n1, top, hx1, wall); R(n0, top, n1, wall, 1 - nw.alpha);
    }
    // doel-tegel aangeven
    if (ph === 'play' && this.floorIdx === 0 && this.busy <= 0) {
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
      else if (q.heart) { ctx.fillStyle = '#ff5a8a'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 3, y, 2, 2); ctx.fillRect(x, y + 1, 5, 2); ctx.fillRect(x + 1, y + 3, 3, 1); ctx.fillRect(x + 2, y + 4, 1, 1); }
      else { ctx.fillStyle = q.c; ctx.fillRect(x, y, 2, 2); }
    }
    this._light(ctx);
    if (this.cut > 0) { ctx.fillStyle = `rgba(16,12,18,${this.cut})`; ctx.fillRect(0, 0, this.vw, this.vh); }
  }

  _light(ctx) {
    const W = this.vw, H = this.vh, hour = this.state.time / 60;
    let tint = null, a = 0;
    if (hour >= 17 && hour < 19.5) { tint = '255,150,60'; a = (hour - 17) / 2.5 * 0.22; }
    else if (hour >= 19.5 && hour < 21) { const k = (hour - 19.5) / 1.5; tint = `${Math.round(255 - k * 225)},${Math.round(150 - k * 100)},${Math.round(60 + k * 80)}`; a = 0.22 + k * 0.33; }
    else if (hour >= 21 || hour < 5.5) { tint = '30,50,140'; a = 0.55; }
    else if (hour < 7) { const k = (hour - 5.5) / 1.5; tint = '255,170,120'; a = 0.3 * (1 - k); }
    if (this.floorIdx === 0 && hour >= 6 && hour < 18) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,220,150,0.28)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (tint) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(${tint},${a * (1 - this.insideK * 0.5)})`; ctx.fillRect(0, 0, W, H);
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
