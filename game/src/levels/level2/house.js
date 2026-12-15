// Het huis van binnen: begane grond en zolder, precies volgens de plattegronden (180° gedraaid: tuinkant onder).
// Meubels in 16-bit stijl (16 px = 1 m). Objecten die bij klusjes horen staan in f.props.
import { PPM, makeSprite, shade, rng } from './pix.js';
import * as S from './sprites.js';
import { HX, HY, HW, HD, KITCHEN_DOOR, LIVING_DOOR } from './garden.js';

const P = (m) => Math.round(m * PPM);
const L = (r) => [HX + r[0], HY + r[1], HX + r[2], HY + r[3]];

const WHITE = { wall: [240, 238, 232] };
const SAGE = { wall: [164, 188, 140] };
const MAUVE = { wall: [168, 118, 120] };

export function buildGround(f) {
  const R = (name, look, extra = {}) => f.addRoom({ name, ...look, ...extra });
  const rWoon = R('Woonkamer', WHITE), rKeuken = R('Keuken', MAUVE), rHal = R('Hal', WHITE, { wains: true }), rBad = R('Badkamer', WHITE),
    rGang = R('Hal', WHITE, { wains: true }), rWc = R('Toilet', { wall: [150, 150, 154] }), rBij = R('Bijkeuken', WHITE),
    rK74 = R('Kamer', WHITE), rK126 = R('Werkkamer', SAGE), rSlaap = R('Slaapkamer', SAGE), rTrap = R('Hal', WHITE, { wains: true });

  // hele voetafdruk = muur, daarna de kamers eruit
  f.paintOnly(L([0.47, 5.04, HW, HD]), 'dark'); f.paintOnly(L([0, 0, HW, 5.04]), 'dark');
  f.wall(L([0.47, 5.04, HW, HD])); f.wall(L([0, 0, HW, 5.04]));

  f.ground(L([4.88, 7.59, 8.85, 13.9]), 'oak', rWoon);
  f.ground(L([0.85, 10.4, 4.68, 13.9]), 'oak', rKeuken);
  f.ground(L([4.66, 10.8, 4.9, 13.19]), 'oak', rWoon);            // open doorgang woonkamer-keuken
  f.ground(L([4.09, 7.59, 4.76, 10.28]), 'oakPale', rHal);       // hal bij de trap
  f.ground(L([3.22, 9.38, 4.09, 10.28]), 'oakPale', rHal);       // overloopje boven aan... (bordes)
  f.ground(L([3.3, 7.7, 4.09, 9.38]), (x, y) => (y % 6 === 0 ? [200, 196, 188] : [240, 238, 232]), rTrap); // trap
  f.ground(L([0.85, 7.7, 3.12, 10.28]), 'greyTile', rBad);
  f.ground(L([3.6, 5.96, 5.91, 7.43]), 'terracotta', rGang);
  f.ground(L([2.51, 5.96, 3.6, 6.59]), 'terracotta', rGang);
  f.ground(L([2.51, 6.67, 3.52, 7.43]), 'whiteTile', rWc);
  f.ground(L([0.74, 5.96, 2.42, 7.43]), 'whiteTile', rBij);
  f.ground(L([4.92, 0.25, 5.91, 5.96]), 'terracotta', rGang);
  f.ground(L([6.1, 4.79, 8.85, 7.43]), 'oakPale', rK74);
  f.ground(L([6.1, 0.25, 8.85, 4.38]), 'oakPale', rK126);
  f.ground(L([0.32, 0.25, 4.72, 4.87]), 'pine', rSlaap);
  // deuropeningen
  const door = (r, room, mat = 'oak') => f.ground(L(r), mat, room);
  door([3.08, 9.5, 3.26, 10.15], rBad, 'greyTile');             // hal → badkamer
  door([4.74, 8.57, 4.9, 9.55], rWoon);                          // schuifdeuren woonkamer → hal
  door([4.14, 7.41, 4.74, 7.61], rHal, 'oakPale');               // hal → gang
  door([5.07, 7.41, 5.91, 7.61], rWoon);                         // woonkamer → gang (mintgroene deur)
  door([2.4, 5.98, 2.53, 6.57], rBij, 'whiteTile');              // gang → bijkeuken
  door([3.5, 6.78, 3.62, 7.32], rWc, 'whiteTile');               // gang → wc
  door([5.89, 5.85, 6.12, 6.45], rK74, 'oakPale');
  door([5.89, 1.61, 6.12, 2.27], rK126, 'oakPale');
  door([4.7, 2.16, 4.94, 2.86], rSlaap, 'pine');
  door([KITCHEN_DOOR[0], 13.88, KITCHEN_DOOR[1], HD + 0.02], rKeuken);
  door([LIVING_DOOR[0], 13.88, LIVING_DOOR[1], HD + 0.02], rWoon);
  // pilaar in de gang, kast in kamer, inbouwkasten slaapkamer
  f.wall(L([4.74, 6.67, 4.88, 7.41]));
  f.wall(L([0.74, 4.93, 4.72, 5.36]));

  const props = f.props = f.props || {};
  const add = (img, x, y, solid, opts = {}) => f.add(img, HX + x, HY + y, { group: 'in', solid: solid ? L(solid) : null, ...opts });
  const decal = (img, x, y) => f.decals.push({ img, x: P(HX + x), y: P(HY + y) });

  // ---------- woonkamer ----------
  decal(S.rug(2.4, 1.7, '#c89090', '#8a4a5a', 5), 5.6, 8.4);
  decal(S.rug(2.2, 1.6, '#d0a498', '#9a5a5a', 6), 5.9, 11.4);
  add(stove(), 8.45, 13.85, [8.05, 13.3, 8.85, 13.85]);
  const tx = 6.95, ty = 12.3;
  for (const [dx, dy, dir] of [[-0.75, -0.35, 'r'], [-0.75, 0.35, 'r'], [0.75, -0.35, 'l'], [0.75, 0.35, 'l'], [0, -0.82, 'd'], [0, 0.82, 'u']]) add(diningChair(dir), tx + dx, ty + dy + 0.15, [tx + dx - 0.2, ty + dy - 0.1, tx + dx + 0.2, ty + dy + 0.15]);
  add(roundTable(), tx, ty + 0.55, [tx - 0.55, ty - 0.45, tx + 0.55, ty + 0.55]);
  f.overhead.push(mkOver(pendant(), HX + tx, HY + ty - 0.9));
  props.plants = [];
  props.plants.push({ e: add(bigPlant(11), 8.45, 12.6, [8.25, 12.35, 8.65, 12.6]), x: 8.45, y: 12.6, floor: 0 });
  props.plants.push({ e: add(bigPlant(12), 8.45, 8.15, [8.25, 7.9, 8.65, 8.15]), x: 8.45, y: 8.15, floor: 0 });
  add(sofa(), 8.4, 10.45, [8.0, 8.35, 8.85, 10.45]);
  add(S.smallTable('#202124'), 7.2, 9.6, [7.0, 9.4, 7.4, 9.6]);
  add(S.smallTable('#202124'), 7.55, 9.95, null);
  add(loungeChairIn(), 5.65, 10.5, [5.3, 10.0, 6.0, 10.5]);
  add(bookcase(1.0), 5.08, 8.45, [4.88, 7.6, 5.28, 8.45]);
  add(bookcase(1.1), 5.08, 10.75, [4.88, 9.6, 5.28, 10.75]);
  add(barnDoor(), 4.98, 9.58, null, { base: HY + 9.0 });
  add(block2(0.15, 0.9, 10, '#8cc8b0'), 5.12, 8.4, null);

  // ---------- keuken ----------
  const counter = (w, d) => S.block(w, d, 7, counterTop, kitchenFront);
  add(counter(0.6, 2.6), 1.15, 13.2, [0.85, 10.4, 1.45, 13.2]);
  add(counter(2.0, 0.6), 1.85, 13.9, [0.85, 13.3, 2.85, 13.9]);
  add(counter(2.2, 0.6), 1.95, 11.0, [0.85, 10.4, 3.05, 11.0]);
  add(rangeCooker(), 2.35, 11.02, null, { base: HY + 11.03 });
  props.sink = { e: add(sink(false), 1.15, 12.0, null, { base: HY + 12.01 }), x: 1.15, y: 11.7, clean: sink(false), dirty: sink(true) };
  add(fridge(), 3.35, 11.05, [3.05, 10.4, 3.65, 11.05]);
  add(S.block(0.8, 0.45, 9, '#6a3048', '#7e3c56'), 4.2, 10.9, [3.8, 10.45, 4.6, 10.9]);
  props.trash = { e: add(trashBin(true), 3.0, 13.7, [2.85, 13.45, 3.15, 13.7]), x: 3.0, y: 13.6, full: trashBin(true), empty: trashBin(false) };
  props.plants.push({ e: add(bigPlant(13, 0.8), 4.4, 13.75, [4.25, 13.5, 4.55, 13.75]), x: 4.4, y: 13.75, floor: 0 });

  // ---------- hal + trap ----------
  add(stairs(), 3.7, 9.4, null, { base: HY + 7.72 });
  add(S.block(0.35, 0.9, 5, '#2c2c30', '#1e1e22'), 5.75, 4.6, [5.58, 3.7, 5.91, 4.6]);
  add(coatRack(), 5.8, 1.3, null);
  decal(S.rug(0.8, 0.5, '#5a5048', '#2e2a26', 7), 5.0, 0.35);
  add(frontDoorTop(), 5.42, 0.26, null);
  props.vacuumSpot = { e: add(vacuumSprite(), 4.6, 7.25, null), x: 4.6, y: 7.2 };

  // ---------- badkamer ----------
  add(bath(), 2.85, 9.3, [2.58, 7.72, 3.12, 9.3]);
  add(shower(), 1.28, 8.9, [0.85, 7.7, 1.72, 8.9]);
  add(vanity(), 1.5, 10.28, [0.85, 9.78, 2.15, 10.28]);
  decal(S.rug(0.9, 0.6, '#d8a8a4', '#a87070', 8), 1.4, 8.95);
  add(towelLadder(), 2.4, 9.0, null);

  // ---------- wc + bijkeuken ----------
  add(toilet(), 2.85, 7.43, [2.6, 6.95, 3.1, 7.43]);
  add(S.block(1.68, 0.55, 7, '#eceae4', '#dcdad2'), 1.58, 7.43, [0.74, 6.88, 2.42, 7.43]);
  props.washer = { e: add(washer(false), 1.05, 7.4, null, { base: HY + 7.44 }), x: 1.05, y: 7.0, idle: washer(false), run: [washer(true, 0), washer(true, 1)] };
  props.basket = { e: add(basket(true), 1.9, 6.45, [1.65, 6.15, 2.15, 6.45]), x: 1.9, y: 6.3, full: basket(true), empty: basket(false) };
  add(shelfRack(), 2.2, 6.3, [2.05, 5.98, 2.42, 6.3]);

  // ---------- zitkamertje ----------
  add(S.block(0.6, 0.75, 12, '#f4f2ec', '#e4e2da'), 6.42, 7.42, [6.1, 6.67, 6.72, 7.42]);
  decal(S.rug(1.4, 1.0, '#b8604e', '#5a3044', 9), 6.9, 5.3);
  add(armchair(), 7.4, 5.9, [7.1, 5.5, 7.7, 5.9]);
  add(S.block(1.5, 0.35, 7, '#f4f2ec', '#e4e2da'), 8.1, 7.42, [7.3, 7.05, 8.85, 7.42]);
  add(wallShelf(), 8.6, 6.6, [8.4, 5.0, 8.85, 6.6]);

  // ---------- werkkamer ----------
  decal(S.rug(1.6, 1.1, '#a83e3e', '#3a2a50', 10), 6.8, 1.6);
  add(desk(), 7.6, 1.55, [6.9, 1.0, 8.3, 1.55]);
  add(officeChair(), 7.6, 2.05, null);
  add(statue(), 6.5, 1.1, [6.35, 0.9, 6.65, 1.1]);
  add(birdcageCabinet(), 8.5, 3.9, [8.2, 3.5, 8.85, 3.9]);
  add(S.block(1.4, 0.3, 7, '#f4f2ec', '#e4e2da'), 7.4, 0.55, [6.7, 0.25, 8.1, 0.55]);
  props.plants.push({ e: add(bigPlant(14, 0.7), 6.4, 4.2, [6.25, 3.95, 6.55, 4.2]), x: 6.4, y: 4.2, floor: 0 });

  // ---------- slaapkamer ----------
  props.bed = { e: add(bed(1.6, 2.1, '#b8d0a0', '#e0ead0', 'check', false, true), 2.6, 2.4, [1.8, 0.3, 3.4, 2.4]), x: 2.6, y: 2.7,
    made: bed(1.6, 2.1, '#b8d0a0', '#e0ead0', 'check', false, false), messy: bed(1.6, 2.1, '#b8d0a0', '#e0ead0', 'check', false, true) };
  add(S.block(0.4, 0.35, 6, '#2c2c30', '#1e1e22'), 1.45, 0.65, [1.25, 0.3, 1.65, 0.65]);
  add(S.block(0.4, 0.35, 6, '#2c2c30', '#1e1e22'), 3.75, 0.65, [3.55, 0.3, 3.95, 0.65]);
  add(fireplace(), 0.5, 3.05, [0.32, 2.0, 0.66, 3.05]);
  add(velvetChair(), 4.25, 4.3, [4.0, 4.0, 4.5, 4.3]);
  add(S.block(0.9, 0.4, 9, '#2c2c30', '#1e1e22'), 3.2, 4.85, [2.75, 4.45, 3.65, 4.85]);
  add(wardrobeTops(), 2.73, 5.36, null, { base: HY + 5.37 });
}

// ---------------- zolder ----------------
export function buildAttic(f) {
  const R = (name, extra = {}) => f.addRoom({ name, wall: [240, 238, 232], ...extra });
  const r196 = R('Zolderkamer'), rOver = R('Overloop'), r10 = R('Kinderkamer'), r155 = R('Sportkamer');
  f.paintOnly(L([0, 0, HW, HD]), 'roofInside');
  f.wall(L([0, 0, HW, HD]));
  f.ground(L([2.5, 8.38, 6.64, 12.94]), 'pine', r196);
  f.ground(L([3.02, 5.38, 5.84, 8.32]), 'pine', rOver);
  f.ground(L([4.76, 1.21, 8.79, 4.09]), 'pine', r10);
  f.ground(L([0.25, 1.21, 4.68, 5.13]), 'pine', r155);
  f.ground(L([4.92, 8.28, 5.78, 8.42]), 'pine', r196);
  f.ground(L([4.92, 4.05, 5.78, 5.4]), 'pine', r10);
  f.ground(L([3.57, 5.08, 4.43, 5.4]), 'pine', r155);
  // trapgat met wit hekwerk
  f.block(L([2.53, 7.09, 4.2, 8.32]));
  // stapje en kasten (knieschotten)
  f.wall(L([2.53, 5.38, 2.96, 7.03]));

  const props = f.props = f.props || {};
  props.plants = [];
  const add = (img, x, y, solid, opts = {}) => f.add(img, HX + x, HY + y, { solid: solid ? L(solid) : null, ...opts });
  const decal = (img, x, y) => f.decals.push({ img, x: P(HX + x), y: P(HY + y) });
  add(stairWell(), 3.36, 8.32, null, { base: HY + 7.1 });
  add(railing(1.7), 3.36, 7.12, null, { base: HY + 7.12 });
  add(railingV(1.2), 4.2, 8.32, null);
  add(warmCabinet(), 5.6, 6.3, [5.4, 5.6, 5.84, 6.3]);
  props.plants.push({ e: add(bigPlant(31, 0.8), 3.25, 5.75, [3.1, 5.5, 3.4, 5.75]), x: 3.25, y: 5.75, floor: 1 });
  props.plants.push({ e: add(bigPlant(32, 0.7), 5.6, 7.9, [5.45, 7.65, 5.75, 7.9]), x: 5.6, y: 7.9, floor: 1 });
  f.overhead.push(mkOver(pendant(true), HX + 4.4, HY + 6.0));
  decal(S.rug(1.3, 0.9, '#e0d8c0', '#a8a088', 11), 3.0, 10.9);
  add(desk('#dcc090', '#2c3a8a'), 3.7, 11.7, [2.9, 11.2, 4.5, 11.7]);
  add(gamingChair(), 3.7, 12.4, null);
  add(S.block(2.0, 2.4, 4, '#c88e5a', '#a87444'), 5.6, 12.9, [4.6, 10.5, 6.6, 12.9]);
  add(bed(1.4, 2.0, '#eef2f4', '#6a90a4', 'tri'), 5.6, 12.85, null, { base: HY + 12.91 });
  add(S.block(1.5, 0.35, 7, '#f2f0ea', '#e0ded6'), 5.55, 10.4, [4.8, 10.05, 6.3, 10.4]);
  add(rower(), 2.2, 3.4, [1.2, 3.1, 3.2, 3.4]);
  add(chairBed(), 3.9, 2.4, [3.4, 1.6, 4.4, 2.4]);
  add(cubeShelf(), 2.4, 1.75, [1.8, 1.21, 3.0, 1.75]);
  decal(S.rug(1.2, 0.8, '#d0dce4', '#7a8a9a', 12), 6.6, 2.6);
  add(bed(0.95, 2.0, '#eef2f4', '#4a7aa4', 'tri', true), 7.4, 3.6, [6.92, 1.6, 7.88, 3.6]);
  add(desk('#eceae4', '#8a8a8a'), 6.3, 1.75, [5.8, 1.21, 6.8, 1.75]);
  add(cubeShelf(true), 8.5, 3.0, [8.2, 1.9, 8.79, 3.0]);
  add(bedstee(), 5.36, 2.87, [4.76, 1.21, 5.97, 2.87]);
  void r196; void rOver; void r10; void r155;
}

function mkOver(img, xM, yM) { return { img, x: P(xM) - (img.width >> 1), y: P(yM) - img.height, base: 0, alpha: 1, group: 'in' }; }
function block2(wM, dM, h, c) { return S.block(wM, dM, h, c, shade(c, -0.2)); }

// ---------------- meubels (16 px = 1 m) ----------------
const counterTop = (p, x, y, w, h) => { p.rect(x, y, w, h, '#2c2c32'); p.rect(x, y, w, 1, '#56565e'); for (let i = 0; i < w * h / 10; i++) p.px(x + ((i * 37) % w), y + ((i * 17) % h), '#3c3c44'); };
const kitchenFront = (p, x, y, w, h) => { p.rect(x, y, w, h, '#f4f2ea'); for (let xx = x + 1; xx < x + w; xx += 6) p.rect(xx, y + 1, 1, h - 2, '#d8d6ce'); p.rect(x, y + h - 1, w, 1, '#c8c6be'); };

function stove() {
  return makeSprite(13, 17, (p) => {
    p.rect(0, 0, 13, 11, '#8e8c88'); for (let x = 0; x < 13; x += 3) for (let y = 0; y < 11; y += 3) p.rect(x, y, 2, 2, (x + y) % 6 ? '#a09e9a' : '#7e7c78');
    p.rect(2, 5, 9, 11, '#1e1e22'); p.rect(2, 5, 9, 1, '#3c3c44'); p.rect(4, 8, 5, 4, '#3a2a20'); p.rect(4, 10, 5, 2, '#e8702a'); p.rect(5, 11, 3, 1, '#f8d060');
    p.rect(5, 0, 3, 6, '#18181c');
  });
}
function roundTable() {
  return makeSprite(19, 19, (p) => {
    p.rect(8, 11, 3, 7, '#5a4030'); p.rect(4, 17, 11, 2, '#4a3428');
    p.ellipse(9, 7, 9, 6, '#b4b4b0'); p.ellipse(9, 6, 9, 6, '#dcdcd8'); p.ellipse(7, 5, 5, 3, '#ececea');
    p.ellipse(9, 6, 2, 2, '#4a9a4a'); p.px(8, 5, '#f05a8a'); p.px(10, 6, '#f8d040');
  });
}
function diningChair(dir) {
  return makeSprite(8, 10, (p) => {
    const seat = '#d08a68', leg = '#5a3a2a';
    p.rect(1, 6, 1, 4, leg); p.rect(6, 6, 1, 4, leg);
    p.rect(0, 3, 8, 4, seat); p.rect(0, 3, 8, 1, shade(seat, 0.3));
    if (dir === 'd') p.rect(0, 0, 8, 3, shade(seat, -0.15));
    if (dir === 'u') p.rect(0, 6, 8, 2, shade(seat, -0.2));
    if (dir === 'r') p.rect(0, 0, 2, 7, shade(seat, -0.15));
    if (dir === 'l') p.rect(6, 0, 2, 7, shade(seat, -0.15));
  });
}
function pendant(globe = false) {
  return makeSprite(15, 20, (p) => {
    p.rect(7, 0, 1, 9, 'rgba(40,40,40,0.7)');
    if (globe) { p.ellipse(7, 13, 5, 4, '#dcbc8c'); p.rect(3, 11, 9, 1, '#b8945c'); p.rect(3, 14, 9, 1, '#b8945c'); return; }
    p.ellipse(7, 14, 7, 5, '#d0a870'); for (let a = 0; a < 8; a++) p.line(7, 9, 7 + Math.cos(a / 8 * Math.PI * 2) * 6, 14 + Math.sin(a / 8 * Math.PI * 2) * 4, '#a88050');
    p.ellipse(7, 14, 2, 1, '#fff4c8');
  }, { outline: false });
}
function bigPlant(seed, s = 1) {
  const w = Math.round(15 * s), h = Math.round(22 * s);
  return makeSprite(w, h, (p) => {
    p.rect(w / 2 - 3, h - 6, 7, 6, '#3c3c40'); p.rect(w / 2 - 3, h - 6, 7, 1, '#5c5c62');
    const r = rng(seed);
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6, l = (6 + r() * 6) * s; const x = w / 2 + Math.cos(a) * l * 0.8, y = h - 6 + Math.sin(a) * l; p.line(w / 2, h - 6, x, y, '#3a7a2a'); p.ellipse(x, y, 3 * s, 2 * s, i % 2 ? '#3f9a3c' : '#2e7e30'); p.px(x - 1, y - 1, '#8ad070'); }
  });
}
function sofa() {
  return makeSprite(15, 38, (p) => {
    const c = '#d8a030';
    p.rect(0, 0, 15, 38, shade(c, -0.2));
    p.rect(5, 3, 9, 32, c); p.rect(5, 3, 9, 1, shade(c, 0.3));
    p.rect(0, 0, 15, 4, shade(c, -0.1)); p.rect(0, 33, 15, 5, shade(c, -0.28));
    p.rect(9, 5, 5, 7, '#d8c8b8'); p.rect(8, 20, 5, 6, '#5a8a6a'); p.rect(9, 12, 5, 6, '#e8a8a8');
  });
}
function loungeChairIn() {
  return makeSprite(13, 15, (p) => {
    p.rect(1, 0, 11, 7, '#7a4a2c'); p.rect(2, 1, 9, 5, '#202024');
    p.rect(1, 6, 11, 6, '#8a5432'); p.rect(2, 7, 9, 4, '#2c2c32');
    p.rect(6, 12, 1, 3, '#333'); p.rect(3, 14, 7, 1, '#3a3a3a');
  });
}
function bookcase(lenM) {
  const h = P(lenM);
  return makeSprite(7, h + 8, (p) => {
    p.rect(0, 0, 7, h + 8, '#f2f0ea');
    const r = rng(h);
    const cols = ['#c83a3a', '#3a6ac0', '#f0c840', '#3a9a5a', '#9a4ab0', '#f08a3a', '#2a2a2a', '#e8e0d0'];
    for (let y = 1; y < h + 6; y += 3) { for (let x = 1; x < 6; x++) p.rect(x, y, 1, 2, cols[Math.floor(r() * cols.length)]); p.rect(0, y + 2, 7, 1, '#d8d6ce'); }
  });
}
function barnDoor() {
  return makeSprite(5, 23, (p) => {
    p.rect(0, 0, 5, 2, '#1e1e1e');
    p.rect(0, 2, 5, 21, '#e8dfcc'); p.rect(1, 4, 3, 7, '#a8c8d4'); p.rect(1, 13, 3, 8, '#a8c8d4');
    p.px(1, 6, '#b8a888'); p.px(3, 16, '#b8a888');
  });
}
function rangeCooker() {
  return makeSprite(15, 12, (p) => {
    p.rect(0, 0, 15, 7, '#1e1e22'); for (const [x, y] of [[3, 2], [8, 2], [12, 2], [3, 5], [12, 5]]) p.rect(x - 1, y - 1, 3, 2, '#3e3e46');
    p.rect(0, 7, 15, 5, '#2c2c32'); p.rect(2, 8, 11, 3, '#44444c'); p.rect(1, 7, 13, 1, '#a8a8a8');
  });
}
function sink(dirty) {
  return makeSprite(9, 12, (p) => {
    p.rect(1, 1, 7, 9, '#c4cacc'); p.rect(2, 2, 5, 7, '#8a9298'); p.rect(0, 4, 2, 1, '#c8a860'); p.rect(0, 3, 1, 3, '#c8a860');
    if (dirty) { p.rect(2, 2, 5, 2, '#f4f4f0'); p.rect(2, 4, 5, 2, '#e8e8e0'); p.rect(3, 6, 4, 2, '#d0d4ec'); p.px(4, 3, '#c86a4a'); p.px(5, 5, '#c8a040'); }
  });
}
function fridge() {
  return makeSprite(10, 22, (p) => {
    p.rect(0, 0, 10, 10, '#f4ecd6'); p.rect(0, 9, 10, 13, '#ece2c6');
    p.rect(0, 15, 10, 1, '#c8bea4'); p.rect(7, 10, 1, 4, '#c0c0c0'); p.rect(7, 16, 1, 4, '#c0c0c0');
    p.rect(1, 1, 8, 1, '#ffffff');
  });
}
function trashBin(full) {
  return makeSprite(6, 9, (p) => { p.rect(0, 2, 6, 7, '#2c2c32'); p.rect(0, 2, 1, 7, '#4a4a52'); p.ellipse(3, 2, 3, 1, '#3c3c44'); if (full) { p.rect(1, 0, 4, 2, '#4a4a3a'); p.px(2, 0, '#e8e8d0'); } });
}
function stairs() {
  const w = P(0.79), h = P(1.68);
  return makeSprite(w + 2, h, (p) => {
    for (let i = 0; i < 8; i++) { const y = Math.round(i * h / 8); p.rect(0, y, w, Math.ceil(h / 8), i % 2 ? '#f4f2ec' : '#e6e4de'); p.rect(0, y, w, 1, '#c4c2ba'); }
    p.rect(w, 0, 2, h, '#f8f6f0');
    p.rect(0, 0, w, Math.round(h * 0.3), 'rgba(0,0,0,0.25)');
  });
}
function coatRack() { return makeSprite(4, 15, (p) => { p.rect(1, 0, 2, 15, '#c8a46a'); p.rect(0, 4, 4, 5, '#6a7a9a'); p.rect(0, 9, 4, 4, '#b85a3a'); }); }
function frontDoorTop() { return makeSprite(14, 4, (p) => { p.rect(0, 0, 14, 4, '#2a4a40'); p.rect(1, 1, 12, 1, '#3c6a5a'); p.rect(11, 2, 2, 1, '#c0c0c0'); }); }
function vacuumSprite() { return makeSprite(8, 9, (p) => { p.rect(0, 4, 8, 5, '#d04a4a'); p.rect(0, 4, 8, 1, '#f08a8a'); p.rect(5, 0, 1, 5, '#555'); p.rect(4, 0, 3, 1, '#333'); }); }
function bath() { return makeSprite(9, 26, (p) => { p.rect(0, 0, 9, 26, '#f8f8f6'); p.rect(1, 1, 7, 22, '#d0e4ee'); p.rect(2, 8, 5, 12, '#e4f0f6'); p.rect(3, 2, 2, 1, '#c8a860'); p.rect(0, 25, 9, 1, '#d8d8d4'); }); }
function shower() {
  return makeSprite(14, 22, (p) => {
    p.rect(0, 0, 14, 19, '#8e8e92'); for (let y = 2; y < 19; y += 4) p.rect(0, y, 14, 1, '#7a7a7e');
    p.rect(0, 0, 14, 22, 'rgba(200,225,235,0.35)');
    p.rect(0, 18, 14, 1, '#111'); p.rect(0, 0, 1, 22, '#111'); p.rect(13, 0, 1, 22, '#111');
    p.ellipse(7, 5, 2, 1, '#c8a050');
  });
}
function vanity() {
  return makeSprite(21, 14, (p) => {
    p.rect(0, 0, 21, 9, '#76787a'); p.rect(0, 0, 21, 1, '#9a9c9e'); p.rect(2, 2, 6, 5, '#2a2a2c'); p.rect(12, 2, 6, 5, '#2a2a2c');
    p.rect(0, 8, 21, 6, '#7a4a2c'); p.rect(10, 9, 1, 4, '#4a2a18');
    p.rect(5, 0, 1, 2, '#c8a860'); p.rect(15, 0, 1, 2, '#c8a860');
  });
}
function towelLadder() { return makeSprite(5, 15, (p) => { p.rect(0, 0, 1, 15, '#1e1e1e'); p.rect(4, 0, 1, 15, '#1e1e1e'); for (let y = 2; y < 15; y += 3) p.rect(0, y, 5, 1, '#1e1e1e'); p.rect(1, 3, 3, 4, '#e8a090'); }, { outline: false }); }
function toilet() { return makeSprite(7, 9, (p) => { p.rect(1, 0, 5, 3, '#f8f8f6'); p.ellipse(3, 6, 3, 3, '#f8f8f6'); p.ellipse(3, 6, 2, 2, '#d8e4ea'); }); }
function washer(running, f = 0) {
  return makeSprite(9, 13, (p) => {
    const dx = running ? (f ? 1 : 0) : 0;
    p.rect(dx, 0, 9, 13, '#f4f4f2'); p.rect(dx, 0, 9, 1, '#ffffff'); p.ellipse(4 + dx, 8, 3, 3, '#3c4048'); p.ellipse(4 + dx, 8, 2, 2, running ? (f ? '#6a9ad8' : '#8ab8e8') : '#7a8a98');
    p.rect(1 + dx, 1, 3, 1, '#3a3a3a'); if (running) p.px(7 + dx, 1, '#40d040');
  });
}
function basket(full) {
  return makeSprite(9, 8, (p) => {
    p.rect(0, 2, 9, 6, '#d8b878'); for (let x = 1; x < 9; x += 2) p.rect(x, 3, 1, 4, '#b8984e');
    if (full) { p.rect(1, 0, 3, 3, '#e86a6a'); p.rect(4, 0, 3, 3, '#6a9ae8'); p.rect(6, 1, 2, 2, '#f4f4ee'); }
  });
}
function shelfRack() { return makeSprite(7, 18, (p) => { p.rect(0, 0, 7, 18, '#dcd8d0'); for (let y = 1; y < 18; y += 4) { p.rect(0, y, 7, 1, '#8a8680'); p.rect(1, y + 1, 2, 2, '#d04a3a'); p.rect(4, y + 1, 2, 2, '#4a8ad0'); } }); }
function armchair() { return makeSprite(11, 13, (p) => { p.rect(0, 3, 11, 9, '#7a5a3a'); p.rect(1, 0, 9, 5, '#8a6a4a'); p.foliage(5, 7, 4, 4, '#f4eee2', 5); }); }
function wallShelf() { return makeSprite(7, 28, (p) => { p.rect(0, 0, 7, 28, '#f4f2ec'); for (let y = 3; y < 27; y += 5) { p.rect(0, y, 7, 1, '#c8c6be'); p.rect(1, y - 2, 2, 2, '#8a5a3a'); p.rect(4, y - 2, 2, 2, '#b8a888'); } }); }
function desk(top = '#d0a060', leg = '#2c3a7a') {
  return makeSprite(23, 15, (p) => {
    p.rect(1, 8, 2, 7, leg); p.rect(20, 8, 2, 7, leg);
    p.rect(0, 0, 23, 9, top); p.rect(0, 0, 23, 1, shade(top, 0.3)); p.rect(0, 8, 23, 1, shade(top, -0.3));
    p.rect(7, 1, 8, 3, '#1e1e22'); p.rect(8, 1, 6, 2, '#4a6aa8'); p.rect(10, 5, 4, 1, '#e0e0e0');
  });
}
function officeChair() { return makeSprite(8, 10, (p) => { p.rect(1, 0, 6, 5, '#2c2c32'); p.rect(1, 4, 6, 3, '#3c3c44'); p.rect(3, 7, 1, 2, '#555'); p.rect(1, 9, 6, 1, '#333'); }); }
function gamingChair() { return makeSprite(9, 12, (p) => { p.rect(1, 0, 7, 7, '#3c3e46'); p.rect(2, 1, 5, 1, '#5e606a'); p.rect(1, 6, 7, 3, '#2c2e36'); p.rect(4, 9, 1, 2, '#555'); p.rect(1, 11, 7, 1, '#333'); }); }
function statue() { return makeSprite(5, 11, (p) => { p.rect(0, 8, 5, 3, '#6aa05a'); p.rect(1, 2, 3, 6, '#b06a3a'); p.rect(2, 0, 1, 2, '#e8b890'); }); }
function birdcageCabinet() {
  return makeSprite(11, 20, (p) => {
    p.rect(0, 8, 11, 12, '#2c2c32'); p.rect(0, 8, 11, 1, '#4a4a52'); p.rect(1, 13, 9, 1, '#1a1a1e');
    for (let x = 2; x < 10; x += 2) p.rect(x, 1, 1, 7, '#d0ccc0'); p.rect(2, 0, 7, 1, '#d0ccc0');
  });
}
function bed(wM, lM, duvet, pattern, style = 'check', scaffold = false, messy = false) {
  const w = P(wM), l = P(lM);
  return makeSprite(w, l + 4, (p) => {
    const frame = scaffold ? '#c4b294' : '#cac2b2';
    p.rect(0, 0, w, l + 4, frame); p.rect(1, 0, w - 2, 4, shade(frame, -0.12));
    p.rect(2, 4, w - 4, l - 3, '#f8f8f4');
    p.ellipse(w * 0.3, 7, Math.max(2, w * 0.16), 2, '#ffffff'); p.ellipse(w * 0.7, 7, Math.max(2, w * 0.16), 2, '#ffffff');
    const y0 = messy ? 14 : 11;
    for (let y = y0; y < l + 1; y++) for (let x = 2; x < w - 2; x++) {
      let c = style === 'tri' ? ((((x + (y % 6)) % 6) < 3) !== ((y % 6) < 3) ? duvet : pattern) : (((x >> 2) + (y >> 2)) % 2 ? duvet : pattern);
      if (y === y0) c = shade(c, 0.25);
      if (messy && ((x * 7 + y * 3) % 11 < 2)) c = shade(c, -0.25);
      p.px(x, y, c);
    }
    if (messy) { p.rect(3, 12, w - 8, 3, shade(duvet, -0.15)); p.rect(w - 6, l - 2, 5, 4, shade(duvet, -0.1)); }
    p.rect(2, l + 1, w - 4, 2, shade(duvet, -0.3));
  });
}
function fireplace() { return makeSprite(6, 18, (p) => { p.rect(0, 0, 6, 18, '#f4f2ec'); p.rect(2, 4, 3, 10, '#1e1e22'); p.rect(2, 9, 3, 3, '#3a2a20'); p.rect(0, 0, 6, 1, '#ffffff'); }); }
function velvetChair() { return makeSprite(8, 10, (p) => { p.rect(0, 0, 8, 4, '#1e6a4e'); p.rect(0, 3, 8, 5, '#2a805e'); p.rect(1, 8, 1, 2, '#222'); p.rect(6, 8, 1, 2, '#222'); }); }
function wardrobeTops() { const w = P(3.98); return makeSprite(w, 8, (p) => { p.rect(0, 0, w, 8, '#f6f4ee'); p.rect(0, 0, w, 1, '#ffffff'); for (let x = 0; x < w; x += 8) p.rect(x, 0, 1, 8, '#d8d6ce'); }); }
function stairWell() {
  const w = P(1.67), h = P(1.2);
  return makeSprite(w, h, (p) => {
    p.rect(0, 0, w, h, '#2a2420');
    for (let i = 0; i < 6; i++) { const y = Math.round(h - (i + 1) * h / 7); p.rect(P(0.77), y, P(0.79), Math.ceil(h / 7), shade('#f0eee8', -i * 0.1)); }
  });
}
function railing(lenM) { const w = P(lenM); return makeSprite(w, 8, (p) => { p.rect(0, 0, w, 2, '#f8f6f0'); for (let x = 1; x < w; x += 3) p.rect(x, 2, 1, 6, '#f0eee8'); p.rect(0, 7, w, 1, '#e0ded6'); }); }
function railingV(lenM) { const h = P(lenM); return makeSprite(3, h + 6, (p) => { p.rect(0, 0, 3, h + 6, '#f0eee8'); p.rect(0, 0, 1, h + 6, '#ffffff'); }); }
function warmCabinet() {
  return makeSprite(7, 20, (p) => {
    p.rect(0, 0, 7, 20, '#f0c820'); p.rect(0, 0, 7, 1, '#fff060'); p.rect(1, 1, 5, 2, '#d02020');
    for (let y = 4; y < 19; y += 2) { p.rect(1, y, 4, 1, '#e0e0d8'); p.px(5, y, '#4a4a4a'); }
  });
}
function rower() { return makeSprite(32, 9, (p) => { p.rect(2, 4, 29, 2, '#1e1e22'); p.rect(0, 2, 7, 6, '#2c2c32'); p.ellipse(3, 5, 2, 2, '#3c3c44'); p.rect(18, 2, 5, 4, '#2c2c32'); p.rect(7, 1, 1, 6, '#1e1e22'); }); }
function chairBed() { return makeSprite(16, 15, (p) => { p.rect(0, 0, 16, 15, '#f6f6f2'); p.rect(1, 0, 14, 4, '#e8e8e4'); p.rect(4, 5, 7, 4, '#2a7a5a'); }); }
function cubeShelf(bins = false) {
  return makeSprite(19, 15, (p) => {
    p.rect(0, 0, 19, 15, bins ? '#f4f4f0' : '#8e8e8a');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 1 + i * 6, y = 4 + j * 5; p.rect(x, y, 5, 4, bins ? '#4a5a6e' : '#3a3a38'); if (!bins && (i + j) % 2) p.rect(x + 1, y + 1, 3, 3, '#d0944a'); }
  });
}
function bedstee() {
  return makeSprite(P(1.21), P(1.66) + 7, (p, w, h) => {
    p.rect(0, 0, w, h, '#f6f4ee');
    p.rect(2, 3, w - 4, h - 7, '#2a6a7a');
    for (let y = 3; y < h - 4; y += 3) p.rect(2, y, w - 4, 1, '#3a8a9a');
    p.rect(w - 5, 2, 4, h - 4, '#faf8f2'); p.rect(w - 3, h >> 1, 1, 2, '#555');
  });
}
