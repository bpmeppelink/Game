// Het huis van binnen: begane grond en zolder, volgens de plattegronden (180° gedraaid: tuinkant onder)
// en ingericht zoals op de foto's. Objecten die bij klusjes horen staan in f.props.
import { PPM, canvas } from './pix.js';
import { WALLS, ATTIC } from './rooms.js';
import * as U from './furniture.js';
import { houseplant } from './flora.js';
import { HX, HY, HW, HD, KITCHEN_DOOR, LIVING_DOOR } from './garden.js';

const P = (m) => Math.round(m * PPM);
const L = (r) => [HX + r[0], HY + r[1], HX + r[2], HY + r[3]];
const WHITE = { wall: [232, 228, 218] }, SAGE = { wall: [135, 156, 120] }, MAUVE = { wall: [147, 112, 108] };

// hoge achterwand; alleen zichtbaar als de speler in een van de genoemde kamers is
function addWall(f, img, x, y, rooms) {
  const e = { img, x: P(HX + x), y: P(HY + y) - img.height, base: P(HY + y) + 2.7, group: 'backdrop', alpha: 1, k: 0, rooms, z: 0 };
  f.entities.push(e); (f.backdrops = f.backdrops || []).push(e);
}
function tools(f, group) {
  const add = (img, x, y, solid, opts = {}) => f.add(img, HX + x, HY + y, { group, solid: solid ? L(solid) : null, ...opts });
  // op: midden-onder (x,y); breedte en diepte in meters worden massief
  const put = (img, x, y, w, d, opts) => add(img, x, y, w ? [x - w / 2, y - d, x + w / 2, y] : null, opts);
  const decal = (img, x, y) => f.decals.push({ img, x: P(HX + x), y: P(HY + y) });
  const over = (img, x, y) => f.overhead.push({ img, x: P(HX + x) - (img.width >> 1), y: P(HY + y) - img.height, base: 0, alpha: 1, group });
  return { add, put, decal, over };
}
// zonlicht dat door ramen op de vloer valt: schuine banen [x, y, breedte, lengte, schuinte] in meters
function sunbeams(f, list) {
  const c = canvas(f.w, f.h), x = c.getContext('2d');
  for (const [bx, by, w, len, sl, up] of list) for (let j = 0; j < P(len); j++) {
    const y = P(HY + by) + (up ? -j : j), x0 = P(HX + bx) + Math.round(j * sl), W = P(w);
    x.fillStyle = `rgba(255,232,168,${0.42 * (1 - (j / P(len)) * 0.55)})`;
    for (let i = 0; i < W; i++) if (i % Math.max(5, W >> 1) !== 0 && j % 11 !== 0) x.fillRect(x0 + i, y, 1, 1);
  }
  f.sunCanvas = c;
}

export function buildGround(f) {
  const R = (name, look, extra = {}) => f.addRoom({ name, ...look, ...extra });
  const rWoon = R('Woonkamer', WHITE), rKeuken = R('Keuken', MAUVE), rHal = R('Hal', WHITE, { wains: true }), rBad = R('Badkamer', WHITE),
    rGang = R('Hal', WHITE, { wains: true }), rWc = R('Toilet', { wall: [133, 133, 133] }), rBij = R('Bijkeuken', WHITE),
    rK74 = R('Kamer', WHITE), rK126 = R('Werkkamer', { wall: [152, 168, 108] }), rSlaap = R('Slaapkamer', SAGE), rTrap = R('Hal', WHITE, { wains: true });

  // hele voetafdruk = muur, daarna de kamers eruit
  f.paintOnly(L([0.47, 5.04, HW, HD]), 'dark'); f.paintOnly(L([0, 0, HW, 5.04]), 'dark');
  f.wall(L([0.47, 5.04, HW, HD])); f.wall(L([0, 0, HW, 5.04]));

  f.ground(L([4.88, 7.59, 8.85, 13.9]), 'oak', rWoon);
  f.ground(L([0.85, 10.4, 4.68, 13.9]), 'oak', rKeuken);
  f.ground(L([4.66, 10.8, 4.9, 13.19]), 'oak', rWoon);            // open doorgang woonkamer-keuken
  f.ground(L([4.09, 7.59, 4.76, 10.28]), 'terracotta', rHal);     // hal bij de trap
  f.ground(L([3.22, 9.38, 4.09, 10.28]), 'terracotta', rHal);
  f.ground(L([3.3, 7.7, 4.09, 9.38]), (x, y) => (y % 6 === 0 ? [200, 196, 188] : [240, 238, 232]), rTrap); // trap
  f.ground(L([0.85, 7.7, 3.12, 10.28]), 'bathWood', rBad);
  f.ground(L([3.6, 5.96, 5.91, 7.43]), 'terracotta', rGang);
  f.ground(L([2.51, 5.96, 3.6, 6.59]), 'terracotta', rGang);
  f.ground(L([2.51, 6.67, 3.52, 7.43]), 'whiteTile', rWc);
  f.ground(L([0.74, 5.96, 2.42, 7.43]), 'whiteTile', rBij);
  f.ground(L([4.92, 0.25, 5.91, 5.96]), 'terracotta', rGang);
  f.ground(L([6.1, 4.79, 8.85, 7.43]), 'oakPale', rK74);
  f.ground(L([6.1, 0.25, 8.85, 4.38]), 'oakPale', rK126);
  f.ground(L([0.32, 0.25, 4.72, 4.87]), 'darkwood', rSlaap);
  const door = (r, room, mat = 'oak') => f.ground(L(r), mat, room);
  door([3.08, 9.5, 3.26, 10.15], rBad, 'terracotta');            // hal → badkamer
  door([4.74, 8.57, 4.9, 9.55], rWoon);                          // schuifdeuren woonkamer → hal
  door([4.14, 7.41, 4.74, 7.61], rHal, 'terracotta');            // hal → gang
  door([5.07, 7.41, 5.91, 7.61], rWoon);                         // woonkamer → gang (mintgroene deur)
  door([2.4, 5.98, 2.53, 6.57], rBij, 'whiteTile');              // gang → bijkeuken
  door([3.5, 6.78, 3.62, 7.32], rWc, 'whiteTile');               // gang → wc
  door([5.89, 5.85, 6.12, 6.45], rK74, 'oakPale');
  door([5.89, 1.61, 6.12, 2.27], rK126, 'oakPale');
  door([4.7, 2.16, 4.94, 2.86], rSlaap, 'darkwood');
  door([KITCHEN_DOOR[0], 13.88, KITCHEN_DOOR[1], HD + 0.02], rKeuken);
  door([LIVING_DOOR[0], 13.88, LIVING_DOOR[1], HD + 0.02], rWoon);
  f.wall(L([4.74, 6.67, 4.88, 7.41]));
  f.wall(L([0.74, 4.93, 4.72, 5.36]));

  // achterwanden
  addWall(f, WALLS.woonkamer(), 4.88, 7.59, [rWoon, rKeuken]);
  addWall(f, WALLS.keuken(), 0.85, 10.4, [rKeuken, rWoon]);
  addWall(f, WALLS.bad(), 0.85, 7.7, [rBad]);
  addWall(f, WALLS.wc(), 2.51, 6.67, [rWc]);
  addWall(f, WALLS.bijkeuken(), 0.74, 5.96, [rBij]);
  addWall(f, WALLS.gangNoord(), 4.92, 0.25, [rGang]);
  addWall(f, WALLS.gang(), 2.51, 5.96, [rGang]);
  addWall(f, WALLS.kamer(), 6.1, 4.79, [rK74]);
  addWall(f, WALLS.werkkamer(), 6.1, 0.25, [rK126]);
  addWall(f, WALLS.slaapkamer(), 0.32, 0.25, [rSlaap]);

  const props = f.props = f.props || {};
  const { add, put, decal, over } = tools(f, 'in');
  props.plants = [];
  const plant = (img, x, y, s = 0.4) => props.plants.push({ e: put(img, x, y, s, 0.25), x, y, floor: 0 });

  // ---------- woonkamer: boekenwand, okergele bank, roze kleed, rotan lamp, houtkachel ----------
  f.block(L([6.25, 7.59, 8.85, 7.8]));
  decal(U.persian(2.3, 2.7, '#c4908a', '#8c4a50', '#e4c8b8', 5), 5.6, 8.25);
  put(U.sofa(2.6), 8.12, 11.35, 1.45, 2.75);
  put(U.pouf(), 7.75, 12.0, 1.0, 0.4);
  put(U.organicTable(), 6.6, 10.0, 1.3, 0.5);
  put(U.loungeChair(), 6.35, 8.75, 1.1, 0.55);
  add(U.barnDoors(1.0), 5.0, 8.5, null, { base: HY + 8.5 });
  add(U.wallLamp(), 8.3, 8.6, null, { base: HY + 11.5 });
  put(U.stove(), 8.27, 13.88, 1.2, 0.75); put(U.basketLogs(), 7.3, 13.7, null);
  const tx = 6.35, ty = 12.6;
  for (const [dx, dy, dir, c] of [[-1.05, 0.05, 'r', '#c08a80'], [1.05, 0.05, 'l', '#c08a80'], [-0.45, -0.72, 'd', '#c9a79c'], [0.45, -0.72, 'd', '#8c8c90'], [-0.45, 0.95, 'u', '#b9796c'], [0.45, 0.95, 'u', '#6c6e76']]) put(U.diningChair(dir, c), tx + dx, ty + dy, 0.5, 0.25);
  put(U.roundTable(), tx, ty + 0.45, 1.6, 0.8);
  over(U.rattanLamp(), tx, ty - 1.15);
  plant(houseplant('tall', 11, 0.9), 5.12, 10.75);
  plant(houseplant('leaf', 12, 0.75, '#6c5a4a'), 8.55, 8.15);

  // ---------- keuken: witte fronten, zwart graniet, crème koelkast, aubergine kast ----------
  put(U.kitchenRun(2.15, 0.6, 12), 1.93, 11.7, 2.15, 1.3, { base: HY + 11.05 });
  add(U.cooker(), 2.35, 11.75, null, { base: HY + 11.06 });
  add(U.counterSide(2.4, 0.6), 1.15, 12.85, [0.85, 10.6, 1.45, 12.9], { base: HY + 11.07 });
  add(U.kitchenRun(1.95, 0.62, 6), 1.83, 13.5, [0.85, 12.7, 2.8, 13.9], { base: HY + 13.0 });
  props.sink = { e: add(U.sink(false), 1.85, 13.08, null, { base: HY + 13.02 }), x: 1.85, y: 12.5, clean: U.sink(false), dirty: U.sink(true) };
  put(U.fridge(), 3.4, 11.15, 0.95, 0.75);
  put(U.dresser(), 4.18, 11.1, 0.95, 0.7);
  decal(U.mat(24, 11, '#4a4c52'), 3.0, 13.15);
  props.trash = { e: put(U.trashBin(true), 3.1, 12.95, 0.55, 0.3), x: 3.05, y: 12.75, full: U.trashBin(true), empty: U.trashBin(false) };
  plant(houseplant('tall', 13, 0.75), 4.5, 13.75);

  // ---------- hal + trap ----------
  add(U.stairs(0.79, 1.68), 3.7, 9.5, null, { base: HY + 7.72 });
  add(U.stairRail(1.6), 4.1, 9.7, null, { base: HY + 9.5 });
  put(U.hallBench(), 5.7, 4.9, 0.45, 1.05);
  decal(U.mat(14, 10, '#4c443e'), 4.98, 0.35);
  props.vacuumSpot = { e: put(U.vacuum(), 4.55, 7.3, null), x: 4.6, y: 7.2 };

  // ---------- badkamer: inloopdouche, bad met koperen kraan, wastafelmeubel ----------
  add(U.shower(1.0, 1.2), 1.36, 8.95, [0.85, 7.7, 1.88, 8.95]);
  put(U.bath(1.75), 2.68, 9.4, 0.85, 1.6);
  put(U.stool(), 2.12, 8.3, 0.4, 0.3);
  put(U.vanity(), 1.72, 10.6, 1.7, 0.62, { base: HY + 10.27 }); f.block(L([0.85, 9.85, 2.55, 10.28]));
  decal(U.persian(1.15, 0.6, '#e0b4a0', '#b05c50', '#f0dcc8', 8), 1.0, 9.1);

  // ---------- wc + bijkeuken ----------
  put(U.toilet(), 2.9, 7.4, 0.65, 0.6);
  props.washer = { e: add(U.washer(false), 1.25, 7.0, [0.75, 6.1, 1.75, 6.95]), x: 1.25, y: 7.1, idle: U.washer(false), run: [U.washer(true, 0), U.washer(true, 1)] };
  props.basket = { e: put(U.basket(true), 2.0, 7.42, 0.75, 0.35), x: 2.0, y: 7.0, full: U.basket(true), empty: U.basket(false) };

  // ---------- kamer ----------
  decal(U.persian(1.6, 1.0, '#8c9a88', '#4c5c5c', '#dcd8c0', 9), 6.75, 5.75);
  put(U.bed(0.9, 1.7, { duvet: '#e8dcc4', line: '#c08c60', frame: '#a87c50' }), 8.35, 7.25, 0.95, 2.1);
  put(U.cabinet(0.9, 0.35, 12, '#b98a58', '#a87848', { drawers: 2 }), 6.65, 5.5, 0.95, 0.4);
  plant(houseplant('leaf', 15, 0.7, '#b87850'), 6.35, 7.35);

  // ---------- werkkamer: groene wand, bureau met blauwe poten, beeld, vogelkooi ----------
  decal(U.persian(2.0, 1.45, '#8c3a3c', '#2c3454', '#d0a888', 10), 6.45, 1.95);
  add(U.officeChair(), 7.6, 1.15, null, { base: HY + 1.1 });
  put(U.desk(1.85, '#c48c50', '#44587c'), 7.65, 1.75, 1.85, 0.8);
  put(U.statue(), 6.45, 0.95, 0.5, 0.35);
  put(U.birdcage(), 8.25, 0.9, 1.1, 0.5);
  put(U.shelfSide(1.7, 5), 8.6, 4.35, 0.55, 1.75);
  put(U.armchair(), 7.75, 4.05, 0.9, 0.5);
  put(U.wardrobe(), 6.65, 4.35, 1.05, 0.5);
  plant(houseplant('leaf', 14, 0.6, '#4a4c54'), 8.6, 2.45);

  // ---------- slaapkamer: saliegroen, schouw, geruit dekbed ----------
  const bedMade = U.bed(2.0, 2.15, {}), bedMessy = U.bed(2.0, 2.15, { messy: true });
  props.bed = { e: put(bedMessy, 2.55, 2.75, 2.05, 2.5), x: 2.6, y: 2.95, made: bedMade, messy: bedMessy };
  put(U.nightstand(), 1.15, 0.95, 0.6, 0.4); put(U.nightstand(), 3.95, 0.95, 0.6, 0.4);
  put(U.fireplace(1.7), 0.76, 3.7, 0.85, 1.6);
  plant(houseplant('tall', 21, 1.05), 4.4, 1.75);
  put(U.chalkCabinet(), 4.32, 3.95, 0.8, 0.45);
  put(U.velvetChair(), 1.3, 4.45, 0.7, 0.3);
  put(U.cabinet(1.0, 0.4, 12, '#2c2c32', '#1f2024', { drawers: 3 }), 3.2, 4.85, 1.0, 0.4);
  add(U.closetTops(3.98, 0.4), 2.73, 5.36, null, { base: HY + 5.37 });

  sunbeams(f, [[LIVING_DOOR[0] + 0.1, 13.9, 1.8, 2.6, 0.35, true], [KITCHEN_DOOR[0] + 0.1, 13.9, 1.5, 1.9, 0.35, true], [6.35, 0.4, 0.8, 1.7, 0.4], [1.2, 0.4, 0.7, 1.6, 0.4], [3.1, 0.4, 0.7, 1.8, 0.4], [5.0, 0.4, 0.7, 1.3, 0.15], [6.5, 9.3, 1.4, 1.1, -0.9], [6.4, 11.2, 1.4, 1.0, -0.9]]);
}

// ---------------- zolder ----------------
export function buildAttic(f) {
  const R = (name, wall = [232, 226, 214]) => f.addRoom({ name, wall });
  const rSlaap = R('Zolderkamer'), rOver = R('Overloop'), rSport = R('Sportkamer'), rKind = R('Kinderkamer', [201, 190, 174]);
  f.paintOnly([0, 0, 100, 100], 'roofInside');
  f.wall(L([0, 0, HW, HD]));
  f.ground(L([2.5, 8.38, 6.64, 12.94]), 'pine', rSlaap);
  f.ground(L([3.02, 5.38, 5.84, 8.32]), 'pine', rOver);
  f.ground(L([4.76, 1.21, 8.79, 4.09]), 'pine', rSport);
  f.ground(L([0.25, 1.21, 4.68, 5.13]), 'pine', rKind);
  f.ground(L([4.92, 8.28, 5.78, 8.42]), 'pine', rSlaap);
  f.ground(L([4.92, 4.05, 5.78, 5.4]), 'pine', rSport);
  f.ground(L([3.57, 5.08, 4.43, 5.4]), 'pine', rKind);
  f.ground(L([2.53, 7.09, 4.2, 8.32]), 'dark', rOver); f.block(L([2.53, 7.09, 4.2, 8.32]));       // trapgat
  f.wall(L([2.53, 5.38, 2.96, 7.03]));       // kasten achter het knieschot

  addWall(f, ATTIC.slaap(), 2.5, 8.38, [rSlaap]);
  addWall(f, ATTIC.overloop(), 3.02, 5.38, [rOver]);
  addWall(f, ATTIC.sport(), 5.92, 1.21, [rSport]);
  addWall(f, ATTIC.kind(), 0.25, 1.21, [rKind]);

  const props = f.props = f.props || {};
  const { add, put, decal, over } = tools(f, 'in');
  props.plants = [];
  const plant = (img, x, y, s = 0.4) => props.plants.push({ e: put(img, x, y, s, 0.25), x, y, floor: 1 });

  // overloop met wit hek, trapgat en de gele snackautomaat
  add(U.stairWell(1.67, 1.2), 3.36, 8.3, null, { base: HY + 7.0 });
  add(U.railing(1.0), 3.05, 7.2, null, { base: HY + 7.12 });
  add(U.railingSide(1.2), 4.24, 9.0, null, { base: HY + 8.32 });
  put(U.snackWall(), 5.42, 6.75, 0.8, 0.45);
  plant(houseplant('strel', 31, 0.9, '#c8b498'), 3.28, 6.05); plant(houseplant('leaf', 32, 0.7, '#b8946c'), 5.55, 8.0);
  over(U.globeLamp(), 4.7, 6.2);

  // zolderkamer: bureau onder het boogvenster, bed op een verhoging
  add(U.officeChair('#4c505a'), 3.6, 9.75, null, { base: HY + 9.62 });
  put(U.desk(2.0, '#dcb684', '#34508c'), 3.65, 10.35, 2.0, 0.7);
  decal(U.podium(2.1, 2.75), 4.5, 10.15);
  f.block(L([4.55, 10.3, 6.64, 12.94]));
  add(U.bed(1.6, 2.0, { style: 'tri', frame: '#dcd8ce', headboard: false }), 5.7, 12.85, null, { base: HY + 12.91 });
  put(U.lowShelf(1.7), 5.72, 10.2, null, { base: HY + 10.2 }); f.block(L([4.8, 9.85, 6.64, 10.3]));
  decal(U.persian(1.5, 1.1, '#7c98a0', '#3c5468', '#d8dcd0', 11), 2.8, 11.2);

  // kinderkamer: steigerhouten bed, witte vakkenkast met blauwe bakken, turquoise stoel
  put(U.bed(1.05, 2.0, { style: 'feather', frame: '#b89c78' }), 0.95, 4.1, 1.15, 2.4);
  put(U.cubes('kid'), 2.55, 1.95, 1.85, 0.6);
  put(U.kidDesk(), 3.85, 2.35, 1.6, 0.75); add(U.velvetChair('#1f9484'), 3.8, 3.05, [3.4, 2.75, 4.2, 3.05]);
  decal(U.persian(1.5, 1.1, '#b8c4c0', '#6c8894', '#ece8dc', 12), 1.9, 3.2);

  // sportkamer: bedstee, roeitrainer, witte slaapstoel, kast met oranje mappen
  add(U.bedstee(1.2, 1.66), 5.36, 3.0, [4.76, 1.21, 5.97, 2.95]);
  put(U.cubes('office'), 7.05, 1.85, 1.85, 0.55);
  put(U.chairBed(), 8.15, 2.95, 1.35, 0.9);
  put(U.rower(), 7.35, 3.95, 2.6, 0.5);

  sunbeams(f, [[6.7, 1.9, 0.8, 1.6, 0.3], [2.1, 1.9, 0.8, 1.7, 0.3], [4.4, 5.9, 0.7, 1.3, 0.3], [3.4, 11.0, 0.9, 1.5, -0.3]]);
}
