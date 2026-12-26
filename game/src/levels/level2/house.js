// Het huis van binnen: begane grond en zolder als eigen kaarten, los van de tuin.
// De indeling volgt de plattegronden (180° gedraaid: tuinkant onder), maar de kamers zijn ruimer getekend dan in het echt:
// zo houdt elke kamer een eigen achterwand, een vrij looppad en een zichtbare vloer, en valt niets over een andere kamer heen.
import { PPM, canvas, shade as tint } from './pix.js';
import { WALLS, ATTIC } from './rooms.js';
import * as U from './furniture.js';
import { houseplant } from './flora.js';
import { MAT } from './materials.js';

const P = (m) => Math.round(m * PPM);
const FACE = 2.625;             // hoogte van de achterwand in meters (42 px)
const T = 0.5;                  // dikte van de muren
export const GROUND = { w: 18.5, h: 33.5 }, LOFT = { w: 15.5, h: 27.5 };

// vaste plekken binnen (meters, op de kaart van die verdieping)
export const IN = {
  bed: [4.5, 7.45],                                             // hier word je wakker
  stairs: [5.65, 7.15, 22.75], stairsFoot: [6.4, 23.5],          // trap omhoog: x0, x1, y; waar je beneden uitkomt
  well: [4.2, 5.7, 15.55], wellTop: [4.95, 14.7],                // trapgat op zolder; waar je boven uitkomt
  kitchenDoor: [5.5, 7.0], livingDoor: [11.5, 13.2], exitY: 32.3, // tuindeuren
  cooker: [2.9, 28.7], stove: [16.8, 29.1], bath: [4.5, 22.0], rower: [11.2, 7.3],
};

function setup(f) {
  f.zones = []; f.labels = [];
  const wallC = [92, 66, 54], hi = [150, 114, 90], lo = [52, 36, 34];
  const cap = (x0, y0, x1, y1) => f.paintOnly([x0, y0, x1, y1], (x, y) => (x === P(x0) || y === P(y0) ? hi : x === P(x1) - 1 || y === P(y1) - 1 ? lo : wallC));
  // eerst alle muurblokken (cap), daarna de vloeren, zodat gedeelde muren één geheel vormen
  const rooms = [], solid = [];   // solid = dichte muur tussen kamers in
  const room = (name, [x0, y0, x1, y1], mat, group, wall = null, label = name) => {
    const id = f.addRoom({ name }); rooms.push({ id, r: [x0, y0, x1, y1], mat, wall });
    f.zones.push({ r: [x0, y0 - (wall ? FACE : 0), x1, y1], group, id, name: label, a: 1 }); return id;
  };
  const build = () => {
    for (const [x0, y0, x1, y1] of solid) cap(x0, y0, x1, y1);
    for (const { r, wall } of rooms) cap(r[0] - T, r[1] - (wall ? FACE : 0) - T, r[2] + T, r[3] + T);
    for (const { r, wall } of rooms) f.paintOnly([r[0] - T + 1 / PPM, r[1] - (wall ? FACE : 0) - T + 1 / PPM, r[2] + T - 1 / PPM, r[3] + T - 1 / PPM], () => wallC);
    for (const { id, r, mat, wall } of rooms) {
      f.ground(r, mat, id);
      if (wall) f.entities.push({ img: wall, x: P(r[0]), y: P(r[1]) - wall.height, base: P(r[1]) + 0.5, group: 'in', alpha: 1, z: 0 });
      // zachte schaduw langs de achterwand en de zijmuren
      const base = MAT[mat];
      f.paintOnly([r[0], r[1], r[2], r[1] + 0.25], (x, y) => tint(base(x, y), -0.28)); f.paintOnly([r[0], r[1], r[0] + 0.125, r[3]], (x, y) => tint(base(x, y), -0.28));
    }
  };
  // doorgang in een zijmuur of door de achterwand van de kamer eronder
  const pass = (r, id, mat, side = true) => {
    const base = MAT[mat];
    f.ground(r, (x, y) => tint(base(x, y), side ? -0.08 : -0.22), id);
    const [x0, y0, x1, y1] = r, e = 2 / PPM;
    if (side) { f.paintOnly([x0, y0 - e, x1, y0], () => [250, 246, 236]); f.paintOnly([x0, y1, x1, y1 + e], () => [250, 246, 236]); }
    else { f.paintOnly([x0 - e, y0, x0, y0 + T], () => [250, 246, 236]); f.paintOnly([x1, y0, x1 + e, y0 + T], () => [250, 246, 236]); }
  };
  const add = (img, x, y, solid, opts = {}) => f.add(img, x, y, { group: 'in', solid, ...opts });
  // op: midden-onder (x,y); breedte en diepte in meters worden massief
  const put = (img, x, y, w, d, opts) => add(img, x, y, w ? [x - w / 2, y - d, x + w / 2, y] : null, opts);
  const decal = (img, x, y) => f.decals.push({ img, x: P(x), y: P(y) });
  const label = (text, x, y) => f.labels.push({ text, x: x * PPM, y: y * PPM });
  return { solid, room, build, pass, add, put, decal, label };
}
// zonlicht dat door ramen op de vloer valt: schuine banen [x, y, breedte, lengte, schuinte, omhoog] in meters
function sunbeams(f, list) {
  const c = canvas(f.w, f.h), x = c.getContext('2d');
  for (const [bx, by, w, len, sl, up] of list) for (let j = 0; j < P(len); j++) {
    x.fillStyle = `rgba(255,232,168,${0.32 * (1 - (j / P(len)) * 0.7)})`;
    x.fillRect(P(bx) + Math.round(j * sl), P(by) + (up ? -j : j), P(w), 1);
  }
  f.sunCanvas = c;
}

export function buildGround(f) {
  const { solid, room, build, pass, add, put, decal, label } = setup(f);
  solid.push([4, 13.5, 6, 20]);
  const hallHole = [[3.0, 4.1]], livHole = [[0.1, 1.2]];
  const rSlaap = room('Slaapkamer', [1, 3.5, 8, 9.5], 'darkwood', 'slaap', WALLS.slaapkamer(7));
  const rGang = room('Gang', [8.5, 3.5, 11.5, 18.125], 'terracotta', 'gang', WALLS.gangNoord(3));
  const rGang2 = room('Gang', [5, 12.25, 8.5, 13.5], 'terracotta', 'gang', WALLS.gang(3.5), '');
  const rWerk = room('Werkkamer', [12, 3.5, 17.5, 9.5], 'oakPale', 'werk', WALLS.werkkamer(5.5));
  const rKamer = room('Logeerkamer', [12, 13, 17.5, 18.125], 'oakPale', 'kamer', WALLS.kamer(5.5));
  const rBij = room('Bijkeuken', [1, 12.25, 4.5, 16.25], 'whiteTile', 'bij', WALLS.bijkeuken(3.5));
  const rWc = room('Toilet', [6, 16.625, 8, 18.375], 'whiteTile', 'wc', WALLS.wc(2));
  const rBad = room('Badkamer', [1, 19.5, 5, 24.5], 'bathWood', 'bad', WALLS.bad(4));
  const rHal = room('Hal', [5.5, 21.25, 9.75, 24.5], 'terracotta', 'gang', WALLS.hal(4.25, hallHole));
  const rWoon = room('Woonkamer', [10.25, 21.25, 17.5, 32], 'oak', 'woon', WALLS.woonkamer(7.25, livHole));
  const rKeuken = room('Keuken', [1, 27.625, 9.75, 32], 'oak', 'woon', WALLS.keuken(8.75));
  build();
  f.ground([8.5, 12.25, 8.75, 13.5], 'terracotta', rGang2);
  pass([8, 5.6, 8.5, 6.9], rSlaap, 'darkwood');
  pass([11.5, 5.6, 12, 6.9], rWerk, 'oakPale');
  pass([11.5, 14.8, 12, 16.1], rKamer, 'oakPale');
  pass([4.5, 12.4, 5, 13.5], rBij, 'whiteTile');
  pass([8, 17, 8.5, 18.1], rWc, 'whiteTile');
  pass([8.5, 18.125, 9.6, 21.25], rHal, 'terracotta', false);          // gang → hal
  pass([10.35, 18.125, 11.45, 21.25], rWoon, 'oak', false);            // gang → woonkamer (mintgroene deur)
  pass([5, 23.2, 5.5, 24.4], rBad, 'terracotta');
  pass([9.75, 22.2, 10.25, 23.6], rWoon, 'oak');                       // schuifdeuren hal → woonkamer
  pass([9.75, 28.7, 10.25, 31.4], rWoon, 'oak');                       // open doorgang naar de keuken
  pass([IN.kitchenDoor[0], 32, IN.kitchenDoor[1], 32.5], rKeuken, 'oakPale', false);
  pass([IN.livingDoor[0], 32, IN.livingDoor[1], 32.5], rWoon, 'oakPale', false);
  label('Tuin', 6.25, 32.75); label('Tuin', 12.35, 32.75); label('Zolder', 6.4, 20.6);

  const props = f.props = { plants: [] };
  const plant = (img, x, y, s = 0.6) => props.plants.push({ e: put(img, x, y, s, 0.35), x, y, floor: 2 });

  // ---------- slaapkamer: bed tussen de ramen, schouw links, krijtkast rechts ----------
  const bedMade = U.bed(2.0, 2.15, {}), bedMessy = U.bed(2.0, 2.15, { messy: true });
  props.bed = { e: put(bedMessy, 4.5, 6.55, 2.05, 2.95), x: 4.5, y: 6.5, made: bedMade, messy: bedMessy };
  put(U.nightstand(), 3.05, 4.2, 0.65, 0.6); put(U.nightstand(), 5.95, 4.2, 0.65, 0.6);
  put(U.fireplace(1.9), 1.45, 7.0, 0.9, 2.3);
  put(U.chalkCabinet(), 7.45, 4.4, 0.85, 0.75);
  put(U.blackCabinet(), 1.85, 9.45, 1.6, 0.7); put(U.velvetChair(), 3.2, 9.4, 0.9, 0.5);
  plant(houseplant('tall', 21, 1.0), 7.3, 9.3);

  // ---------- gang en hal ----------
  put(U.hallBench(), 11.15, 9.6, 0.6, 1.4);
  decal(U.mat(24, 12, '#4c443e'), 9.25, 3.75);
  add(U.stairs(1.5, 2.55), 6.4, 22.8, null, { base: 21.3 }); f.block([5.5, 21.25, 7.3, 22.3]);
  add(U.stairRail(1.2), 7.3, 23.1, [7.15, 21.25, 7.4, 23.1]);

  // ---------- werkkamer: bureau, beeld, vogelkooi, kast en fauteuil ----------
  decal(U.persian(2.6, 1.7, '#8c3a3c', '#2c3454', '#d0a888', 10), 13.5, 6.4);
  put(U.desk(2.2, '#c48c50', '#44587c'), 14.9, 4.75, 2.2, 0.95);
  add(U.officeChair(), 14.9, 5.75, [14.5, 5.3, 15.3, 5.7]);
  put(U.statue(), 12.95, 4.35, 1.0, 0.75);
  put(U.birdcage(), 16.75, 4.35, 1.3, 0.75);
  put(U.shelfSide(2.0, 5), 17.15, 8.6, 0.65, 2.4);
  put(U.wardrobe(), 12.75, 9.4, 1.2, 0.6); put(U.armchair(), 15.6, 9.3, 1.2, 0.7);

  // ---------- logeerkamer ----------
  decal(U.persian(2.0, 1.4, '#8c9a88', '#4c5c5c', '#dcd8c0', 9), 13.4, 15.2);
  put(U.bed(1.0, 1.9, { duvet: '#e8dcc4', line: '#c08c60', frame: '#a87c50' }), 16.7, 16.0, 1.1, 2.9);
  put(U.cabinet(1.3, 0.45, 12, '#b98a58', '#a87848', { drawers: 2 }), 13.1, 13.75, 1.3, 0.7);

  // ---------- bijkeuken en toilet ----------
  props.washer = { e: put(U.washer(false), 1.7, 13.1, 1.1, 0.85), x: 1.7, y: 13.0, idle: U.washer(false), run: [U.washer(true, 0), U.washer(true, 1)] };
  props.basket = { e: put(U.basket(true), 2.95, 13.0, 0.95, 0.7), x: 2.95, y: 12.95, full: U.basket(true), empty: U.basket(false) };
  props.vacuumSpot = { e: put(U.vacuum(), 4.0, 16.0, 0.7, 0.4), x: 4.0, y: 15.9 };
  put(U.toilet(), 6.6, 17.45, 0.8, 0.8);

  // ---------- badkamer: inloopdouche, bad, wastafelmeubel ----------
  add(U.shower(1.5, 1.4), 1.75, 20.9, [1, 19.5, 2.55, 20.9]);
  put(U.bath(1.9), 4.5, 21.9, 1.0, 2.35);
  put(U.vanity(), 1.95, 24.4, 1.8, 0.75);
  decal(U.persian(1.3, 0.8, '#e0b4a0', '#b05c50', '#f0dcc8', 8), 2.5, 21.9);

  // ---------- woonkamer: zithoek bij de boekenwand, eethoek bij de tuindeuren ----------
  decal(U.persian(3.6, 3.0, '#c4908a', '#8c4a50', '#e4c8b8', 5), 12.5, 22.9);
  add(U.barnDoor(1.0), 10.65, 25.6, [10.25, 24.5, 11, 25.6]); add(U.wallLamp(), 16.9, 23.3, null, { base: 26.1 });
  put(U.sofa(2.7), 16.7, 26.0, 1.55, 3.1);
  put(U.organicTable(), 14.5, 24.8, 1.6, 0.7);
  put(U.loungeChair(), 12.3, 24.3, 1.4, 0.7);
  props.stove = { e: put(U.stove(false), 16.8, 29.0, 1.25, 1.0), cold: U.stove(false), lit: U.stove(true) };
  const tx = 13.6, ty = 29.0;
  for (const [dx, dy, dir, c] of [[-1.35, 0.2, 'r', '#c08a80'], [1.35, 0.2, 'l', '#c08a80'], [0, -0.75, 'd', '#c9a79c'], [0, 1.15, 'u', '#6c6e76']]) put(U.diningChair(dir, c), tx + dx, ty + dy, 0.8, 0.45);
  put(U.roundTable(), tx, ty + 0.45, 2.0, 1.0);
  const lamp = f.addOverhead(U.rattanLamp(), tx, ty - 1.45, { group: 'in' }); lamp.zone = [tx - 1.2, ty - 4, tx + 1.2, ty - 0.6];
  plant(houseplant('tall', 11, 0.95), 16.9, 31.7);

  // ---------- keuken: alles langs de muur, vrije vloer ervoor ----------
  add(U.kitchenRun(4.6, 0.75, 12), 3.3, 28.6, [1, 27.6, 5.6, 28.55]);
  add(U.cooker(), 2.9, 28.65, null, { base: 28.61 });
  add(U.counterSide(2.3, 0.7), 1.35, 30.7, [1, 28.4, 1.7, 30.7], { base: 28.62 }); add(U.kitchenRun(0.7, 0.05, 11), 1.35, 31.4, [1, 30.6, 1.7, 31.4]);
  props.sink = { e: add(U.sink(false), 4.6, 28.0, null, { base: 28.62 }), x: 4.6, y: 28.2, clean: U.sink(false), dirty: U.sink(true) };
  put(U.fridge(), 6.2, 28.5, 1.05, 0.9); put(U.dresser(), 7.4, 28.45, 1.1, 0.85);
  props.trash = { e: put(U.trashBin(true), 8.6, 28.4, 0.8, 0.6), x: 8.6, y: 28.35, full: U.trashBin(true), empty: U.trashBin(false) };
  decal(U.mat(40, 14, '#4a4c52'), 2.6, 29.0); decal(U.mat(22, 10, '#8c6a48'), 5.55, 31.2); decal(U.mat(24, 10, '#8c6a48'), 11.6, 31.2);

  sunbeams(f, [[IN.livingDoor[0], 32.4, 1.7, 3.0, 0.3, true], [IN.kitchenDoor[0], 32.4, 1.5, 2.6, 0.3, true], [2.3, 3.6, 0.8, 1.9, 0.4], [6.0, 3.6, 0.8, 1.9, 0.4], [12.6, 3.6, 0.8, 1.9, 0.4]]);
}

// ---------------- zolder ----------------
export function buildAttic(f) {
  const { room, build, pass, add, put, decal, label } = setup(f);
  const rKind = room('Kinderkamer', [1, 3.5, 7.5, 9], 'pine', 'kind', ATTIC.kind(6.5));
  const rSport = room('Sportkamer', [8, 3.5, 14.5, 9], 'pine', 'sport', ATTIC.sport(6.5));
  const rOver = room('Overloop', [4, 12.125, 11.5, 17], 'pine', 'over', ATTIC.overloop(7.5, [[1.5, 2.7], [5.0, 6.2]]));
  const rSlaap = room('Zolderkamer', [4, 20.125, 11.5, 26], 'pine', 'zolder', ATTIC.slaap(7.5, [[5.2, 6.4]]));
  build();
  pass([5.5, 9, 6.7, 12.125], rKind, 'pine', false);
  pass([9.0, 9, 10.2, 12.125], rSport, 'pine', false);
  pass([9.2, 17, 10.4, 20.125], rSlaap, 'pine', false);
  label('Beneden', 4.95, 16.5);

  const props = f.props = { plants: [] };
  const plant = (img, x, y, s = 0.6) => props.plants.push({ e: put(img, x, y, s, 0.35), x, y, floor: 1 });

  // overloop: trapgat met wit hek, gele snackautomaat
  decal(U.stairWell(1.7, 1.75), 4.1, 15.25); f.block([4, 16.2, 5.9, 17]);
  add(U.railingSide(1.1), 5.95, 17, [5.8, 15.1, 6.1, 17]);
  put(U.snackWall(), 11.0, 12.85, 0.9, 0.75);
  plant(houseplant('strel', 31, 0.95, '#c8b498'), 7.85, 12.9);
  plant(houseplant('leaf', 32, 0.8, '#b8946c'), 7.0, 16.8);

  // zolderkamer: bureau onder het boogvenster, bed rechts
  put(U.desk(2.2, '#dcb684', '#34508c'), 6.4, 21.3, 2.2, 0.95); add(U.officeChair('#4c505a'), 6.4, 22.3, [6.0, 21.85, 6.8, 22.25]);
  put(U.bed(1.6, 2.0, { style: 'tri', frame: '#dcd8ce' }), 10.5, 25.7, 1.7, 2.9);
  put(U.lowShelf(1.7), 5.1, 25.9, 1.75, 0.7);
  decal(U.persian(2.4, 1.6, '#7c98a0', '#3c5468', '#d8dcd0', 11), 6.3, 23.0);

  // kinderkamer: steigerhouten bed, vakkenkast, bureau met turquoise stoel
  put(U.bed(1.05, 2.0, { style: 'feather', frame: '#b89c78' }), 1.7, 6.4, 1.2, 2.85);
  put(U.cubes('kid'), 3.6, 4.2, 1.95, 0.75);
  put(U.kidDesk(), 6.4, 4.45, 1.75, 0.95); add(U.velvetChair('#1f9484'), 6.4, 5.4, [5.95, 4.95, 6.85, 5.35]);
  decal(U.persian(2.2, 1.6, '#b8c4c0', '#6c8894', '#ece8dc', 12), 3.0, 6.3);

  // sportkamer: bedstee, kast, slaapstoel, roeitrainer
  add(U.bedstee(1.2, 1.66), 8.7, 5.4, [8, 3.5, 9.4, 5.35]);
  put(U.cubes('office'), 12.6, 4.15, 1.95, 0.7);
  put(U.chairBed(), 13.6, 6.9, 1.6, 1.2);
  put(U.rower(), 11.2, 7.3, 2.75, 0.7);

  sunbeams(f, [[10.9, 3.6, 0.8, 1.9, 0.3], [3.9, 3.6, 0.8, 1.9, 0.3], [6.0, 20.2, 0.9, 1.8, 0.3]]);
}
