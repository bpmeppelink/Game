// Het huis van binnen: begane grond en zolder, precies volgens de plattegronden (180° gedraaid: tuinkant onder).
import { PPM, makeSprite, shade, hex, rng, mix } from './pix.js';
import * as S from './sprites.js';
import { HX, HY, HW, HD, KITCHEN_DOOR, LIVING_DOOR } from './garden.js';
import { C } from './world.js';

const P = (m) => Math.round(m * PPM);
const L = (r) => [HX + r[0], HY + r[1], HX + r[2], HY + r[3]];

// wanden-kleuren uit de foto's
const WHITE = { wall: [238, 236, 230] };
const SAGE = { wall: [160, 178, 140] };
const MAUVE = { wall: [152, 112, 112] };

export function buildGround(f) {
  const R = (name, look, extra = {}) => f.addRoom({ name, ...look, ...extra });
  const rWoon = R('Woonkamer', WHITE), rKeuken = R('Keuken', MAUVE), rHal = R('Hal', WHITE, { wains: true }), rBad = R('Badkamer', WHITE),
    rGang = R('Hal', WHITE, { wains: true }), rWc = R('Toilet', { wall: [150, 150, 150] }), rBij = R('Bijkeuken', WHITE),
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

  const add = (img, x, y, solid, opts = {}) => f.add(img, HX + x, HY + y, { group: 'in', solid: solid ? L(solid) : null, ...opts });
  const decal = (img, x, y) => f.decals.push({ img, x: P(HX + x), y: P(HY + y) });

  // ---------- woonkamer ----------
  decal(S.rug(2.4, 1.7, '#b88a8a', '#7a4a52', 5), 5.6, 8.4);             // oud-roze kleed bij de bank
  decal(S.rug(2.2, 1.6, '#c09a90', '#8a5a5a', 6), 5.9, 11.4);             // kleed onder de eettafel
  // houtkachel in de hoek (zwart, grijze tegels erachter)
  add(stove(), 8.45, 13.85, [8.05, 13.3, 8.85, 13.85]);
  // ronde eettafel met 6 stoelen en rieten hanglamp
  const tx = 6.95, ty = 12.3;
  for (const [dx, dy, dir] of [[-0.75, -0.35, 'r'], [-0.75, 0.35, 'r'], [0.75, -0.35, 'l'], [0.75, 0.35, 'l'], [0, -0.82, 'd'], [0, 0.82, 'u']]) add(diningChair(dir), tx + dx, ty + dy + 0.15, [tx + dx - 0.2, ty + dy - 0.1, tx + dx + 0.2, ty + dy + 0.15]);
  add(roundTable(), tx, ty + 0.55, [tx - 0.55, ty - 0.45, tx + 0.55, ty + 0.55]);
  f.overhead.push(mkOver(pendant(), HX + tx, HY + ty - 0.9));
  // grote planten
  add(bigPlant(11), 8.45, 12.6, [8.25, 12.35, 8.65, 12.6]);
  add(bigPlant(12), 8.45, 8.15, [8.25, 7.9, 8.65, 8.15]);
  // okergele bank tegen de rechterwand, kijkend naar links
  add(sofa(), 8.4, 10.45, [8.0, 8.35, 8.85, 10.45]);
  // salontafeltjes zwart rond
  add(S.smallTable('#202124'), 7.2, 9.6, [7.0, 9.4, 7.4, 9.6]);
  add(S.smallTable('#202124'), 7.55, 9.95, null);
  // lounge-stoel (leer met notenhout) + hocker
  add(loungeChairIn(), 5.65, 10.5, [5.3, 10.0, 6.0, 10.5]);
  // inbouw-boekenkast langs de linkerwand + witte schuifdeuren met glas
  add(bookcase(1.0), 5.08, 8.45, [4.88, 7.6, 5.28, 8.45]);
  add(bookcase(1.1), 5.08, 10.75, [4.88, 9.6, 5.28, 10.75]);
  add(barnDoor(), 4.98, 9.58, null, { base: HY + 9.0 });
  // mintgroene deur naar de gang (open)
  add(doorLeaf('#8cc0a8', 'v'), 5.12, 8.25, null);

  // ---------- keuken (U-vorm, wit met zwart blad, mauve wand) ----------
  const counter = (w, d) => S.block(w, d, 10, counterTop, '#f0eee6');
  add(counter(0.6, 2.6), 1.15, 13.2, [0.85, 10.4, 1.45, 13.2]);           // langs de linkerwand
  add(counter(2.0, 0.6), 1.85, 13.9, [0.85, 13.3, 2.85, 13.9]);           // onder het raam
  add(counter(2.2, 0.6), 1.95, 11.0, [0.85, 10.4, 3.05, 11.0]);           // achterwand met fornuis
  add(rangeCooker(), 2.35, 11.02, null, { base: HY + 11.03 });
  add(sink(), 1.15, 12.0, null, { base: HY + 12.01 });
  add(fridge(), 3.35, 11.05, [3.05, 10.4, 3.65, 11.05]);
  add(S.block(0.8, 0.45, 12, '#5a2c3c', '#6e3a4c'), 4.2, 10.9, [3.8, 10.45, 4.6, 10.9]);  // aubergine kast
  add(trashBin(), 3.0, 13.7, [2.85, 13.45, 3.15, 13.7]);
  add(bigPlant(13, 0.8), 4.4, 13.75, [4.25, 13.5, 4.55, 13.75]);

  // ---------- hal + trap ----------
  add(stairs(), 3.7, 9.4, null, { base: HY + 7.72 });
  add(S.block(0.35, 0.9, 6, '#2a2a2c', '#1c1c1e'), 5.75, 4.6, [5.58, 3.7, 5.91, 4.6]);     // zwart bankje in de lange hal
  add(coatRack(), 5.8, 1.3, null);
  decal(S.rug(0.8, 0.5, '#4a4440', '#2a2624', 7), 5.0, 0.35);                              // deurmat
  add(frontDoorTop(), 5.42, 0.26, null);

  // ---------- badkamer ----------
  add(bath(), 2.85, 9.3, [2.58, 7.72, 3.12, 9.3]);
  add(shower(), 1.28, 8.9, [0.85, 7.7, 1.72, 8.9]);
  add(vanity(), 1.5, 10.28, [0.85, 9.78, 2.15, 10.28]);
  decal(S.rug(0.9, 0.6, '#c89a96', '#9a6a6a', 8), 1.4, 8.95);
  add(towelLadder(), 2.4, 9.0, null);

  // ---------- wc + bijkeuken ----------
  add(toilet(), 2.85, 7.43, [2.6, 6.95, 3.1, 7.43]);
  add(S.block(1.68, 0.55, 10, '#e8e6e0', '#d8d6cf'), 1.58, 7.43, [0.74, 6.88, 2.42, 7.43]);
  add(washer(), 1.05, 7.4, null, { base: HY + 7.44 });
  add(shelfRack(), 2.2, 6.3, [2.05, 5.98, 2.42, 6.3]);

  // ---------- kamer (zitkamertje) ----------
  add(S.block(0.6, 0.75, 14, '#f0eee8', '#e2e0d8'), 6.42, 7.42, [6.1, 6.67, 6.72, 7.42]); // ingebouwde kast
  decal(S.rug(1.4, 1.0, '#a8584a', '#5a3040', 9), 6.9, 5.3);
  add(armchair(), 7.4, 5.9, [7.1, 5.5, 7.7, 5.9]);
  add(S.block(1.5, 0.35, 10, '#f2f0ea', '#e4e2da'), 8.1, 7.42, [7.3, 7.05, 8.85, 7.42]);      // radiatorombouw
  add(wallShelf(), 8.6, 6.6, [8.4, 5.0, 8.85, 6.6]);

  // ---------- werkkamer ----------
  decal(S.rug(1.6, 1.1, '#9a3a3a', '#3a2a4a', 10), 6.8, 1.6);
  add(desk(), 7.6, 1.55, [6.9, 1.0, 8.3, 1.55]);
  add(officeChair(), 7.6, 2.05, null);
  add(statue(), 6.5, 1.1, [6.35, 0.9, 6.65, 1.1]);
  add(birdcageCabinet(), 8.5, 3.9, [8.2, 3.5, 8.85, 3.9]);
  add(S.block(1.4, 0.3, 10, '#f2f0ea', '#e4e2da'), 7.4, 0.55, [6.7, 0.25, 8.1, 0.55]);

  // ---------- slaapkamer ----------
  add(bed(1.6, 2.1, '#b8c8a0', '#d8e0c8'), 2.6, 2.4, [1.8, 0.3, 3.4, 2.4]);
  add(S.block(0.4, 0.35, 8, '#2a2a2c', '#1e1e20'), 1.45, 0.65, [1.25, 0.3, 1.65, 0.65]);
  add(S.block(0.4, 0.35, 8, '#2a2a2c', '#1e1e20'), 3.75, 0.65, [3.55, 0.3, 3.95, 0.65]);
  add(fireplace(), 0.5, 3.05, [0.32, 2.0, 0.66, 3.05]);
  add(velvetChair(), 4.25, 4.3, [4.0, 4.0, 4.5, 4.3]);
  add(S.block(0.9, 0.4, 12, '#2a2a2c', '#1e1e20'), 3.2, 4.85, [2.75, 4.45, 3.65, 4.85]);
  add(wardrobeTops(), 2.73, 5.36, null, { base: HY + 5.37 });
}

// ---------------- zolder ----------------
export function buildAttic(f) {
  const R = (name, extra = {}) => f.addRoom({ name, wall: [238, 236, 230], ...extra });
  const r196 = R('Zolderkamer'), rOver = R('Overloop'), r10 = R('Kinderkamer'), r155 = R('Sportkamer');
  // hele zolder = schuin dak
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

  const add = (img, x, y, solid, opts = {}) => f.add(img, HX + x, HY + y, { solid: solid ? L(solid) : null, ...opts });
  const decal = (img, x, y) => f.decals.push({ img, x: P(HX + x), y: P(HY + y) });
  add(stairWell(), 3.36, 8.32, null, { base: HY + 7.1 });
  add(railing(1.7), 3.36, 7.12, null, { base: HY + 7.12 });
  add(railingV(1.2), 4.2, 8.32, null);
  // overloop
  add(warmCabinet(), 5.6, 6.3, [5.4, 5.6, 5.84, 6.3]);
  add(bigPlant(31, 0.8), 3.25, 5.75, [3.1, 5.5, 3.4, 5.75]);
  add(bigPlant(32, 0.7), 5.6, 7.9, [5.45, 7.65, 5.75, 7.9]);
  f.overhead.push(mkOver(pendant(true), HX + 4.4, HY + 6.0));
  // zolderkamer (achter): bureau met gamestoel, bed op een podium
  decal(S.rug(1.3, 0.9, '#d8d0b8', '#a8a088', 11), 3.0, 10.9);
  add(desk('#d4b88a', '#2c3a8a'), 3.7, 11.7, [2.9, 11.2, 4.5, 11.7]);
  add(gamingChair(), 3.7, 12.4, null);
  add(S.block(2.0, 2.4, 6, '#c08a58', '#a87444'), 5.6, 12.9, [4.6, 10.5, 6.6, 12.9]);  // podium
  add(bed(1.4, 2.0, '#e8ecee', '#6a8a9a', 'tri'), 5.6, 12.85, null, { base: HY + 12.91 });
  add(S.block(1.5, 0.35, 10, '#f0eee8', '#e0ded6'), 5.55, 10.4, [4.8, 10.05, 6.3, 10.4]);
  // sportkamer: roeitrainer, stoelbed, vakkenkast
  add(rower(), 2.2, 3.4, [1.2, 3.1, 3.2, 3.4]);
  add(chairBed(), 3.9, 2.4, [3.4, 1.6, 4.4, 2.4]);
  add(cubeShelf(), 2.4, 1.75, [1.8, 1.21, 3.0, 1.75]);
  // kinderkamer: steigerhouten bed, bureau, vakkenkast met bakken, bedstee
  decal(S.rug(1.2, 0.8, '#c8d4dc', '#7a8a9a', 12), 6.6, 2.6);
  add(bed(0.95, 2.0, '#e8ecee', '#4a7a9a', 'tri', true), 7.4, 3.6, [6.92, 1.6, 7.88, 3.6]);
  add(desk('#e8e6e0', '#8a8a8a'), 6.3, 1.75, [5.8, 1.21, 6.8, 1.75]);
  add(cubeShelf(true), 8.5, 3.0, [8.2, 1.9, 8.79, 3.0]);
  add(bedstee(), 5.36, 2.87, [4.76, 1.21, 5.97, 2.87]);
}

function mkOver(img, xM, yM) { return { img, x: P(xM) - (img.width >> 1), y: P(yM) - img.height, base: 0, alpha: 1, group: 'in' }; }

// ---------------- meubels ----------------
const counterTop = (p, x, y, w, h) => { p.rect(x, y, w, h, '#2a2a2e'); for (let i = 0; i < w * h / 12; i++) p.px(x + ((i * 37) % w), y + ((i * 17) % h), '#3a3a40'); p.rect(x, y, w, 1, '#4a4a52'); };

function stove() {
  return makeSprite(26, 34, (p) => {
    p.rect(0, 0, 26, 22, '#8a8a86'); for (let x = 0; x < 26; x += 6) for (let y = 0; y < 22; y += 6) p.rect(x, y, 5, 5, (x + y) % 12 ? '#9a9894' : '#7e7c78');
    p.box(5, 10, 16, 20, '#1e1e20'); p.rect(8, 16, 10, 8, '#3a2a20'); p.rect(9, 20, 8, 3, '#d86a2a'); p.rect(11, 21, 4, 1, '#f8c060');
    p.rect(11, 0, 4, 11, '#1a1a1c');
  });
}
function roundTable() {
  return makeSprite(38, 38, (p) => {
    p.rect(17, 22, 4, 14, '#5a4030'); p.rect(10, 34, 18, 3, '#4a3428');
    p.ellipse(19, 14, 18, 13, '#3a3a3e'); p.ellipse(19, 13, 17, 12, '#cfcfcb'); p.ellipse(17, 11, 10, 6, '#e2e2de');
    p.ellipse(19, 13, 4, 3, '#4a8a4a'); p.px(18, 11, '#e85a8a'); p.px(20, 12, '#f8d040'); p.px(17, 13, '#f0f0f0');
  });
}
function diningChair(dir) {
  return makeSprite(16, 20, (p) => {
    const seat = '#c88a6a', leg = '#5a3a2a';
    p.rect(2, 12, 2, 8, leg); p.rect(12, 12, 2, 8, leg);
    p.box(1, 6, 14, 9, seat);
    if (dir === 'd') p.box(1, 0, 14, 6, shade(seat, -0.1));
    if (dir === 'u') p.box(1, 13, 14, 5, shade(seat, -0.15));
    if (dir === 'r') p.box(0, 0, 4, 15, shade(seat, -0.1));
    if (dir === 'l') p.box(12, 0, 4, 15, shade(seat, -0.1));
  });
}
function pendant(globe = false) {
  return makeSprite(30, 40, (p) => {
    p.rect(14, 0, 1, 18, 'rgba(40,40,40,0.6)');
    if (globe) { p.ellipse(15, 26, 9, 8, '#d8b888'); for (let y = 19; y < 34; y += 3) p.rect(7, y, 16, 1, '#b8945c'); return; }
    p.ellipse(15, 28, 14, 10, '#c8a06a');
    for (let a = 0; a < 14; a++) p.line(15, 18, 15 + Math.cos(a / 14 * Math.PI * 2) * 13, 28 + Math.sin(a / 14 * Math.PI * 2) * 9, '#a88050');
    p.ellipse(15, 28, 5, 3, '#fff2c8');
  });
}
function bigPlant(seed, s = 1) {
  const w = Math.round(30 * s), h = Math.round(44 * s);
  return makeSprite(w, h, (p) => {
    p.box(w / 2 - 6, h - 12, 12, 12, '#3a3a3a');
    const r = rng(seed);
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6, l = (12 + r() * 12) * s; const x = w / 2 + Math.cos(a) * l * 0.8, y = h - 12 + Math.sin(a) * l; p.line(w / 2, h - 12, x, y, '#3a6a2a'); p.ellipse(x, y, 5 * s, 4 * s, i % 2 ? '#3f8a3c' : '#2e6e30'); p.ellipse(x - 1, y - 1, 2 * s, 1, '#7ab86a'); }
  });
}
function sofa() {
  return makeSprite(30, 76, (p) => {
    const c = '#c89a30';
    p.box(0, 0, 30, 76, shade(c, -0.15));
    p.box(10, 6, 18, 64, c);
    p.box(0, 0, 30, 8, shade(c, -0.1)); p.box(0, 66, 30, 10, shade(c, -0.2));
    p.box(18, 10, 10, 14, '#c8b8a8'); p.box(17, 40, 10, 12, '#5a7a6a'); p.box(18, 24, 10, 12, '#d8a0a0');
  });
}
function loungeChairIn() {
  return makeSprite(26, 30, (p) => {
    p.box(2, 0, 22, 14, '#6a4028'); p.box(4, 2, 18, 10, '#1e1e22');
    p.box(2, 12, 22, 12, '#7a4a2c'); p.box(4, 13, 18, 9, '#2a2a2e');
    p.rect(12, 24, 2, 6, '#333'); p.rect(6, 28, 14, 2, '#3a3a3a');
  });
}
function bookcase(lenM) {
  const h = P(lenM);
  return makeSprite(14, h + 16, (p) => {
    p.rect(0, 0, 14, h + 16, '#f0eee8'); p.rect(0, 0, 14, 1, '#ffffff');
    const r = rng(h);
    const cols = ['#b83a3a', '#3a6aa8', '#e8c040', '#3a8a5a', '#8a4aa0', '#e88a3a', '#2a2a2a', '#d8d0c0'];
    for (let y = 2; y < h + 12; y += 4) for (let x = 2; x < 12;) { const bw = 1 + Math.floor(r() * 2); p.rect(x, y, bw, 3, cols[Math.floor(r() * cols.length)]); x += bw; }
    p.rect(13, 0, 1, h + 16, '#c8c6be');
  });
}
function barnDoor() {
  return makeSprite(10, 46, (p) => {
    p.rect(0, 0, 10, 3, '#1e1e1e');
    p.rect(1, 3, 8, 43, '#e4dccc'); p.rect(2, 6, 6, 16, '#a8c0c8'); p.rect(2, 26, 6, 16, '#a8c0c8');
    for (let y = 4; y < 46; y += 5) p.px(1 + (y % 3), y, '#b8a888');
  });
}
function doorLeaf(color, o) {
  return makeSprite(o === 'v' ? 6 : 28, o === 'v' ? 28 : 6, (p) => { p.box(0, 0, o === 'v' ? 6 : 28, o === 'v' ? 28 : 6, color); });
}
function rangeCooker() {
  return makeSprite(30, 24, (p) => {
    p.box(0, 0, 30, 14, '#1e1e22'); for (const [x, y] of [[6, 4], [15, 4], [24, 4], [6, 10], [24, 10]]) p.ellipse(x, y, 3, 2, '#3a3a40');
    p.box(0, 14, 30, 10, '#2a2a30'); p.rect(4, 16, 22, 6, '#3c3c44'); p.rect(2, 14, 26, 1, '#9a9a9a');
    for (let x = 4; x < 28; x += 5) p.px(x, 15, '#c8c8c8');
  });
}
function sink() { return makeSprite(18, 24, (p) => { p.box(2, 2, 14, 18, '#bfc4c8'); p.rect(4, 4, 10, 14, '#8a9096'); p.rect(0, 9, 4, 2, '#c0a060'); p.rect(0, 8, 2, 4, '#c0a060'); }); }
function fridge() {
  return makeSprite(20, 44, (p) => {
    p.box(0, 0, 20, 20, '#f0e8d4'); p.box(0, 18, 20, 26, '#ece2c8');
    p.rect(0, 30, 20, 1, '#c8bea4'); p.rect(15, 21, 2, 7, '#c0c0c0'); p.rect(15, 33, 2, 9, '#c0c0c0');
    p.rect(3, 2, 14, 2, '#ffffff');
  });
}
function trashBin() { return makeSprite(12, 18, (p) => { p.box(0, 4, 12, 14, '#2a2a2e'); p.ellipse(6, 4, 6, 3, '#3a3a40'); }); }
function stairs() {
  const w = P(0.79), h = P(1.68);
  return makeSprite(w + 4, h, (p) => {
    for (let i = 0; i < 9; i++) { const y = i * h / 9; p.rect(0, y, w, h / 9, i % 2 ? '#f2f0ea' : '#e6e4de'); p.rect(0, y, w, 1, '#c8c6be'); }
    p.rect(w, 0, 4, h, '#f6f4ee'); p.rect(w, 0, 1, h, '#c8c6be');
    p.rect(0, 0, w, h * 0.35, 'rgba(0,0,0,0.25)');
  });
}
function coatRack() { return makeSprite(8, 30, (p) => { p.rect(2, 0, 4, 30, '#c8a46a'); for (let y = 4; y < 28; y += 6) p.rect(0, y, 3, 3, '#3a3a3a'); p.rect(0, 8, 5, 10, '#6a7a8a'); p.rect(1, 18, 5, 8, '#a85a3a'); }); }
function frontDoorTop() { return makeSprite(28, 8, (p) => { p.rect(0, 0, 28, 8, '#2a4a40'); p.rect(2, 2, 24, 3, '#3c6a5a'); p.rect(22, 3, 3, 2, '#c0c0c0'); }); }
function bath() { return makeSprite(18, 52, (p) => { p.box(0, 0, 18, 52, '#f6f6f4'); p.rect(3, 3, 12, 44, '#d8e4ea'); p.ellipse(9, 30, 5, 12, '#e6eef2'); p.rect(7, 5, 4, 2, '#c0a060'); }); }
function shower() {
  return makeSprite(28, 44, (p) => {
    p.rect(0, 0, 28, 38, '#8a8a8a'); for (let y = 2; y < 38; y += 8) p.rect(0, y, 28, 1, '#7a7a7a');
    p.rect(0, 0, 28, 44, 'rgba(200,220,230,0.35)');
    p.rect(0, 0, 28, 1, '#111'); p.rect(0, 0, 1, 44, '#111'); p.rect(27, 0, 1, 44, '#111'); p.rect(0, 43, 28, 1, '#111'); p.rect(0, 37, 28, 1, '#111');
    p.ellipse(14, 10, 4, 3, '#b89050');
  });
}
function vanity() {
  return makeSprite(42, 28, (p) => {
    p.box(0, 0, 42, 18, '#6e7072'); p.rect(5, 3, 12, 10, '#2a2a2c'); p.rect(25, 3, 12, 10, '#2a2a2c');
    p.box(0, 16, 42, 12, '#6a4028'); p.rect(20, 18, 1, 9, '#4a2a18');
    p.rect(10, 0, 2, 4, '#c0a060'); p.rect(30, 0, 2, 4, '#c0a060');
  });
}
function towelLadder() { return makeSprite(10, 30, (p) => { p.rect(0, 0, 1, 30, '#1e1e1e'); p.rect(9, 0, 1, 30, '#1e1e1e'); for (let y = 4; y < 30; y += 6) p.rect(0, y, 10, 1, '#1e1e1e'); p.rect(1, 5, 8, 8, '#d8a090'); }); }
function toilet() { return makeSprite(14, 18, (p) => { p.box(1, 0, 12, 6, '#f4f4f2'); p.ellipse(7, 11, 6, 6, '#f4f4f2'); p.ellipse(7, 11, 4, 4, '#d8e0e4'); }); }
function washer() { return makeSprite(18, 26, (p) => { p.box(0, 0, 18, 26, '#f2f2f0'); p.ellipse(9, 16, 6, 6, '#3a3e44'); p.ellipse(9, 16, 4, 4, '#7a8a98'); p.rect(2, 2, 6, 2, '#3a3a3a'); }); }
function shelfRack() { return makeSprite(14, 36, (p) => { p.rect(0, 0, 14, 36, '#d8d4cc'); for (let y = 2; y < 36; y += 8) { p.rect(0, y, 14, 1, '#8a8680'); p.rect(2, y + 2, 4, 5, '#c84a3a'); p.rect(8, y + 3, 4, 4, '#4a8ac8'); } }); }
function armchair() {
  return makeSprite(22, 26, (p) => {
    p.box(0, 6, 22, 18, '#7a5a3a'); p.box(2, 0, 18, 10, '#8a6a4a');
    p.foliage(11, 13, 9, 8, '#f2ece0', 5);
  });
}
function wallShelf() { return makeSprite(14, 56, (p) => { p.rect(0, 0, 14, 56, '#f2f0ea'); for (let y = 6; y < 54; y += 10) { p.rect(0, y, 14, 1, '#c8c6be'); p.rect(3, y - 5, 3, 5, '#7a5a3a'); p.rect(8, y - 3, 4, 3, '#b8a888'); } }); }
function desk(top = '#c89a5a', leg = '#2c3a6a') {
  return makeSprite(46, 30, (p) => {
    p.rect(2, 16, 3, 14, leg); p.rect(41, 16, 3, 14, leg);
    p.box(0, 0, 46, 18, top);
    p.box(14, 1, 16, 6, '#1e1e22'); p.rect(16, 2, 12, 4, '#3a5a8a'); p.rect(20, 9, 8, 3, '#d8d8d8');
    p.rect(36, 3, 6, 5, '#2a2a2a');
  });
}
function officeChair() { return makeSprite(16, 20, (p) => { p.box(2, 0, 12, 10, '#2a2a2e'); p.box(3, 8, 10, 6, '#3a3a40'); p.rect(7, 14, 2, 4, '#555'); p.rect(2, 18, 12, 2, '#333'); }); }
function gamingChair() { return makeSprite(18, 24, (p) => { p.box(2, 0, 14, 14, '#3a3c42'); p.rect(4, 2, 10, 2, '#5a5c62'); p.box(3, 12, 12, 6, '#2a2c32'); p.rect(8, 18, 2, 4, '#555'); p.rect(2, 22, 14, 2, '#333'); }); }
function statue() { return makeSprite(10, 22, (p) => { p.box(1, 16, 8, 6, '#6a9a5a'); p.rect(3, 4, 4, 12, '#a86a3a'); p.ellipse(5, 3, 2, 2, '#e0b890'); p.rect(2, 6, 1, 6, '#e0b890'); p.rect(7, 6, 1, 5, '#e0b890'); }); }
function birdcageCabinet() {
  return makeSprite(22, 40, (p) => {
    p.box(0, 16, 22, 24, '#2a2a2e'); p.rect(2, 26, 18, 1, '#1a1a1e');
    p.rect(4, 2, 14, 16, 'rgba(0,0,0,0)'); for (let x = 4; x < 19; x += 2) p.rect(x, 3, 1, 14, '#c8c4b8'); p.ellipse(11, 3, 7, 3, '#c8c4b8'); p.rect(4, 16, 15, 1, '#c8c4b8');
    p.foliage(18, 12, 6, 6, '#3f7a34', 9);
  });
}
function bed(wM, lM, duvet, pattern, style = 'check', scaffold = false) {
  const w = P(wM), l = P(lM);
  return makeSprite(w, l + 8, (p) => {
    p.box(0, 0, w, l + 8, scaffold ? '#b8a68a' : '#c8c0b0');
    p.box(2, 0, w - 4, 8, scaffold ? '#a8967a' : '#bcb4a4'); // hoofdeind
    p.rect(3, 8, w - 6, l - 6, '#f4f4f0');
    p.ellipse(w * 0.3, 14, w * 0.17, 4, '#ffffff'); p.ellipse(w * 0.7, 14, w * 0.17, 4, '#ffffff');
    const y0 = 22;
    for (let y = y0; y < l + 2; y++) for (let x = 3; x < w - 3; x++) {
      let c;
      if (style === 'tri') c = ((x + (y % 12)) % 12 < 6) !== ((y % 12) < 6) ? duvet : pattern;
      else c = ((Math.floor(x / 5) + Math.floor(y / 5)) % 2) ? duvet : pattern;
      if (y === y0) c = shade(c, 0.2);
      p.px(x, y, c);
    }
    p.rect(3, l + 2, w - 6, 4, shade(duvet, -0.25));
  });
}
function fireplace() { return makeSprite(12, 36, (p) => { p.box(0, 0, 12, 36, '#f2f0ea'); p.rect(4, 8, 6, 20, '#1e1e20'); p.rect(5, 18, 4, 6, '#3a2a20'); p.rect(0, 0, 12, 3, '#ffffff'); }); }
function velvetChair() { return makeSprite(16, 20, (p) => { p.box(1, 0, 14, 8, '#1e5a44'); p.box(1, 7, 14, 9, '#2a6e54'); p.rect(3, 16, 2, 4, '#222'); p.rect(11, 16, 2, 4, '#222'); }); }
function wardrobeTops() { const w = P(3.98); return makeSprite(w, 14, (p) => { p.box(0, 0, w, 14, '#f4f2ec'); for (let x = 0; x < w; x += P(0.5)) p.rect(x, 0, 1, 14, '#d8d6ce'); }); }
// zolder
function stairWell() {
  const w = P(1.67), h = P(1.2);
  return makeSprite(w, h, (p) => {
    p.rect(0, 0, w, h, '#2a2420');
    for (let i = 0; i < 6; i++) { const y = h - (i + 1) * h / 7; p.rect(P(0.77), y, P(0.79), h / 7, shade('#f0eee8', -i * 0.1)); }
  });
}
function railing(lenM) { const w = P(lenM); return makeSprite(w, 14, (p) => { p.rect(0, 0, w, 3, '#f6f4ee'); p.rect(0, 2, w, 1, '#c8c6be'); for (let x = 1; x < w; x += 5) p.rect(x, 3, 2, 11, '#f0eee8'); p.rect(0, 12, w, 2, '#e0ded6'); }); }
function railingV(lenM) { const h = P(lenM); return makeSprite(5, h + 12, (p) => { p.rect(0, 0, 5, h + 12, '#f0eee8'); p.rect(0, 0, 1, h + 12, '#ffffff'); p.rect(4, 0, 1, h + 12, '#c8c6be'); }); }
function warmCabinet() {
  return makeSprite(14, 40, (p) => {
    p.box(0, 0, 14, 40, '#e8c020'); p.rect(2, 2, 10, 4, '#c82020'); p.rect(3, 3, 8, 2, '#ffffff');
    for (let y = 8; y < 38; y += 4) { p.rect(2, y, 8, 3, '#d8d8d0'); p.rect(11, y, 2, 2, '#4a4a4a'); }
  });
}
function rower() { return makeSprite(64, 18, (p) => { p.rect(4, 8, 58, 3, '#1e1e20'); p.box(0, 4, 14, 12, '#2a2a2e'); p.ellipse(7, 10, 5, 5, '#3a3a40'); p.box(36, 5, 10, 7, '#2a2a2e'); p.rect(14, 2, 2, 12, '#1e1e20'); }); }
function chairBed() { return makeSprite(32, 30, (p) => { p.box(0, 0, 32, 30, '#f4f4f0'); p.box(2, 0, 28, 8, '#e8e8e4'); p.box(9, 10, 14, 9, '#2a6a5a'); }); }
function cubeShelf(bins = false) {
  return makeSprite(38, 30, (p) => {
    p.box(0, 0, 38, 30, bins ? '#f2f2ee' : '#8a8a86');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = 2 + i * 12, y = 8 + j * 10;
      p.rect(x, y, 10, 8, bins ? '#4a5a6a' : '#3a3a38');
      if (!bins && (i + j) % 2) p.rect(x + 2, y + 2, 6, 6, '#c8944a');
    }
  });
}
function bedstee() {
  return makeSprite(P(1.21), P(1.66) + 14, (p, w, h) => {
    p.box(0, 0, w, h, '#f4f2ec');
    p.rect(4, 6, w - 8, h - 14, '#2a5a6a');
    for (let y = 6; y < h - 8; y += 5) p.rect(4, y, w - 8, 1, '#3a7a8a');
    p.box(w - 10, 4, 8, h - 8, '#f8f6f0'); p.rect(w - 6, h / 2, 2, 3, '#555');
  });
}

export const _unused = { hex, mix, C };
