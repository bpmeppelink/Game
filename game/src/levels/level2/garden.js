// De tuin achter het huis, ingedeeld zoals op de foto's (gezien vanaf de tuin, huis bovenaan):
// links moestuin met kweekkassen op wit split, dan het klinkerpad, het gazon achter een laag muurtje,
// rechts de border met hortensia's en de oude perenboom, onderaan schuur, veranda en lounge onder de pergola.
import { PPM, canvas, hash, makeSprite, rng, vnoise } from './pix.js';
import * as F from './flora.js';
import * as O from './outdoor.js';
import { RAMP } from './art.js';
import { crate, dryingRack } from './sprites.js';

export const HX = 10, HY = 9;                // linksboven van het huis in de wereld (m)
export const HW = 9.0, HD = 14.08;           // maat van het huis (m), gedraaid: tuinkant onder
export const WORLD_W = 32, WORLD_H = 46;
export const KITCHEN_DOOR = [2.89, 4.61], LIVING_DOOR = [5.1, 7.02];
export const KITCHEN_WIN = [1.32, 2.18], LIVING_WIN = [7.51, 8.38];
const P = (m) => Math.round(m * PPM);
const YB = HY + HD;                          // voet van de achtergevel (23,08)

// plekken waar je iets kunt doen (m), gebruikt door index.js
export const SPOTS = {
  start: [15.9, 30.6], barrel: [10.5, 24.2], crate: [17.9, 26.7], rack: [16.1, 26.7], shedDoor: [9.9, 42.2], seedStand: [9.9, 36.9], bins: [14.4, 42.5], board: [14.6, 28.3], pear: [20.3, 27.1], wood: [12.95, 42.4],
  pergola: [15.8, 35.6, 21.4, 41.2], lawn: [14.2, 27.2, 18.2, 34.6],
};
export const BEDS = [[9, 27], [9, 30], [9, 33]];   // bakken van 2 x 2 tegels

// rechterrand van het gazon loopt in een zachte bocht langs de border
const lawnEdge = (y) => 18.55 + Math.sin(y * 0.75) * 0.32 + Math.sin(y * 1.9 + 1) * 0.1;

export function makeHouseExterior(dirty = null) {
  return O.houseExterior(HW, HD, { kitchenDoor: KITCHEN_DOOR, livingDoor: LIVING_DOOR, kitchenWin: KITCHEN_WIN, livingWin: LIVING_WIN }, dirty);
}

export function buildGarden(f) {
  const shadows = [], shade = (x, y, rx, ry) => shadows.push([P(x), P(y), rx, ry]);

  // --- ondergrond ---
  f.paintOnly([0, 0, WORLD_W, WORLD_H], 'wild');
  f.paintOnly([0, 0, WORLD_W, 5.2], 'klinker'); f.paintOnly([0, 5.2, WORLD_W, 6.4], 'patio');   // straatje voor het huis
  f.ground([HX + HW, 10.5, 20.5, YB], 'gravel');
  f.ground([8.4, YB, 21.4, 35.2], 'border');
  f.ground([8.4, YB, 21.4, 26.4], 'patio');
  f.ground([8.4, 24.4, 11.9, 35.4], 'gravel');
  f.ground([11.9, 24.4, 12.1, 35.4], 'kerb');
  f.ground([12.1, 25.7, 13.55, 35.6], 'klinker');
  f.ground([8.4, 35.4, 21.4, 41.6], 'patio');
  f.ground([8.0, 41.6, 16.4, 45.4], 'driveway');
  // gazon met rafelige, organische rand
  f.area([13.8, 26.3, 19.4, 35.0], 'grass', (x, y, px, py) => {
    const j = (hash(px >> 1, py >> 1, 7) - 0.5) * 0.2;
    return x > 13.85 && x < Math.min(lawnEdge(y), y > 30.4 ? 18.5 : 99) + j && y > 26.55 + Math.max(0, x - 17.4) ** 2 * 0.35 + j && y < 34.95;
  });
  f.ground([13.55, 26.5, 13.9, 35.0], 'wallTop');
  // bladeren en mos hier en daar
  f.area([8.4, 35.4, 21.4, 41.6], (x, y) => (hash(x, y, 2) < 0.5 ? [116, 140, 72] : [94, 122, 58]), (x, y, px, py) => vnoise(px, py, 9, 91) > 0.82 && hash(px, py, 92) < 0.45);

  // --- moestuinbakken: gemetselde rand, zwarte kweekkassen, klimrek ---
  BEDS.forEach(([x, y], i) => {
    f.ground([x - 0.25, y - 0.25, x + 2.25, y + 2.25], 'wallTop');
    f.ground([x, y, x + 2, y + 2], 'soil');
    f.decals.push({ img: O.bedRim(2.5, 2.5), x: P(x - 0.25), y: P(y - 0.25) });
    if (i < 2) f.add(O.coldFrameLid(2.5), x + 1, y + 0.1, { base: y - 0.1, solid: [x - 0.25, y - 0.4, x + 2.25, y - 0.05] });
    else f.add(O.trellis(2.5, 5), x + 1, y + 0.05, { base: y - 0.1, solid: [x - 0.25, y - 0.3, x + 2.25, y - 0.05] });
  });
  f.add(F.bush(20, 17, RAMP.bright, 6), 8.75, 29.9, { solid: [8.4, 29.4, 8.9, 29.9] });
  f.add(F.bush(14, 15, RAMP.fern, 7), 8.7, 26.6, {});

  // --- erfgrenzen ---
  const block = (r) => f.block(r);
  block([0, 0, 8.4, WORLD_H]); block([21.4, 0, WORLD_W, WORLD_H]); block([0, 0, WORLD_W, 10.6]); block([0, 0, HX, YB]); block([HX, HY, HX + HW, YB]); block([0, 45.2, WORLD_W, WORLD_H]); block([16.5, 41.3, 21.4, WORLD_H]);
  // links: buurhuis met oranje dak, schutting met wingerd
  f.add(O.neighbourHouse(8.6, 13.5), 3.1, 22.9, { base: 21 });
  f.add(O.airco(), 6.6, 22.1, { base: 21.1 });
  f.add(O.fenceSide(12), 8.25, 36.3, { base: 23.6 });
  f.add(O.fenceFront(1.85, 29), 9.05, YB + 0.05, { base: YB - 0.02 });
  for (const [y, s, h] of [[27.6, 3, 52], [31.4, 4, 60], [35.1, 5, 46]]) f.add(F.vine(17, h, s), 8.05, y, { base: 23.8 });
  // rechts: schutting, strook langs het huis
  f.block([20.3, YB - 1.2, 21.5, YB - 1.0]);
  f.add(O.fenceFront(1.3, 29), 20.85, YB - 1.0, { base: YB - 1.05 });
  f.add(F.hedge(18, P(11.5), 12, RAMP.hedge, 15), 21.0, YB - 1.4, { base: 11.5, solid: [20.45, 10.5, 21.6, YB - 1.2] });
  f.add(O.fenceFront(1.7, 26), 19.75, 10.9, { base: 10.8 });
  f.add(O.fenceSide(12, true), 21.55, 36.0, { base: 23.4 });
  for (const [y, s, h] of [[27.6, 13, 48], [32.6, 14, 40]]) f.add(F.vine(15, h, s, RAMP.leaf), 21.7, y, { base: 23.5 });
  // achter: klimophaag, en de haag naast de schuur
  f.add(F.hedge(P(5.0), P(1.1), 15, RAMP.ivy, 13), 19.1, 42.7, { base: 42.65 });

  // --- buren en verte ---
  const far = [[1.6, 29, 26, 22, 71], [5.6, 27.4, 22, 18, 72], [4.6, 33.4, 28, 23, 73], [1.0, 36.6, 24, 20, 74], [5.8, 38.6, 24, 20, 75], [2.4, 43.2, 28, 22, 76], [6.4, 45.8, 22, 18, 77],
    [24.4, 30.2, 25, 21, 81], [28.2, 33, 28, 23, 82], [23.8, 36, 23, 19, 83], [27.0, 39.6, 27, 22, 84], [23.4, 43, 25, 20, 85], [18.6, 45.9, 24, 18, 86], [28.6, 45.6, 26, 21, 87], [31.4, 37.6, 24, 20, 88], [31.6, 29.6, 24, 20, 89], [31.8, 43.6, 24, 20, 90]];
  for (const [x, y, rx, ry, s] of far) { f.add(F.roundTree(rx, ry - 2, [RAMP.leaf, RAMP.hedge, RAMP.bright, RAMP.leaf][s % 4], s), x, y, { base: y }); shade(x + 0.5, y - 0.2, rx, 6); }
  // weiland van de buren: klaverveldjes in rijen en een afrastering van ronde paaltjes
  const klaver = (x0, y0, nx, ny) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f.add(F.clover(), x0 + i * 1.02, y0 + j * 0.98); };
  klaver(2.9, 39.4, 3, 2); klaver(25.2, 27.6, 5, 2); klaver(29.2, 35.2, 2, 3); klaver(1.0, 40.4, 2, 2);
  f.add(F.logFence(6), 3.6, 24.9); f.add(F.logFence(8), 27.4, 41.2);
  for (const [x, y, s] of [[22.9, 33.6, 1], [25.9, 36.4, 2], [16.6, 46, 3], [4.0, 30.2, 4]]) f.add(F.conifer(s), x, y);
  f.add(O.neighbourHouse(8.8, 12.5, 'slate'), 27.6, 24.5, { base: 23 });
  for (let i = 0; i < 7; i++) f.add(F.bush(24 + (i * 7) % 13, 20 + (i * 5) % 9, [RAMP.leaf, RAMP.hedge, RAMP.bright][i % 3], 50 + i), 23.0 + i * 1.35, 25.9 + ((i * 7) % 5) * 0.3);
  for (let i = 0; i < 7; i++) f.add(F.hedge(38, 8, 10, RAMP.hedge, 60 + i), 1.2 + i * 4.6, 8.2, { base: 8.2 });
  for (const [x, s] of [[2.5, 91], [27.8, 92]]) f.add(F.tree({ rx: 30, ry: 25, th: 24, ramp: RAMP.autumn, seed: s }), x, 7.6);

  // --- terras tegen het huis ---
  const S = (x, y, w, d) => [x - w / 2, y - d, x + w / 2, y];
  f.add(F.hydrangea(4, 26, 24), 9.1, 23.95, { solid: S(9.1, 23.95, 1.2, 0.7) });
  f.add(O.rainBarrel(), 10.5, 24.0, { solid: S(10.5, 24.0, 0.8, 0.5) });
  f.add(O.wateringCan(), 11.35, 23.85, { solid: S(11.35, 23.8, 0.6, 0.4) });
  f.add(F.zincPot('empty', 1, 0.9), 12.0, 23.85, { solid: S(12.1, 23.8, 1.0, 0.4) });
  f.add(F.zincPot('empty', 2, 1), 12.55, 23.95, {});
  f.add(O.picnicTable(), 10.0, 26.0, { solid: S(10.0, 26.0, 2.6, 1.2) });
  f.add(F.barrelHosta(), 14.55, 25.75, { solid: S(14.55, 25.7, 1.3, 0.6) });
  f.add(F.zincPot('bush', 5, 1.25), 15.55, 25.1, { solid: S(15.55, 25.05, 0.8, 0.4) });
  f.add(O.wickerChair(), 16.35, 25.15, { solid: S(16.35, 25.1, 0.9, 0.5) });
  f.add(O.sideTable(), 17.1, 25.0, { solid: S(17.1, 24.95, 0.5, 0.3) });
  f.add(O.wickerChair(true), 17.85, 25.15, { solid: S(17.85, 25.1, 0.9, 0.5) });
  f.add(O.whiteBench(), 18.35, 23.8, { solid: S(18.35, 23.75, 1.6, 0.45) });
  f.crateEntity = f.add(crate(), SPOTS.crate[0], SPOTS.crate[1] - 0.45, { solid: S(17.9, 26.25, 1.1, 0.45) });
  f.rackEntity = f.add(dryingRack(false), SPOTS.rack[0], SPOTS.rack[1] - 0.45, { solid: S(16.1, 26.25, 1.5, 0.25) });

  // --- perenboom met klimop eronder ---
  f.decals.push({ img: makeSprite(64, 38, (p) => F.groundIvy(p, 32, 19, 30, 17, 8), { outline: false }), x: P(20.3) - 32, y: P(27.6) - 22 });
  const pear = f.add(F.pearTree(), 20.6, 27.5, { solid: [20.3, 27.05, 21.0, 27.5], group: 'tall' });
  pear.sway = 1; shade(19.9, 27.2, 40, 15);

  // --- border rechts ---
  for (const [x, y, s, w, h] of [[20.4, 29.6, 11, 34, 28], [19.7, 30.6, 12, 30, 25], [20.9, 30.9, 14, 30, 26]]) { f.add(F.hydrangea(s, w, h), x, y, { solid: S(x, y, 1.6, 0.6) }); shade(x + 0.2, y, w / 2, 5); }
  f.add(F.hosta(), 19.3, 29.3, { solid: S(19.3, 29.3, 0.9, 0.3) });
  f.add(F.bush(24, 21, RAMP.bright, 22), 21.0, 28.5, { solid: S(21, 28.5, 1, 0.5) });
  f.add(F.grassTuft(4), 19.2, 30.2); f.add(F.grassTuft(5), 13.8, 29.2); f.add(F.grassTuft(6), 12.2, 31.7);
  f.block([18.95, 26.6, 19.35, 29.0]);

  // --- lage muurtjes rond het gazon ---
  f.block([13.55, 27.6, 13.9, 34.2]); // muurtje langs het pad (boven en onder kun je het gazon op)
  f.add(O.brickEdge(5.1, 2, 3), 16.4, 35.5, { base: 35.0 });
  f.block([14.9, 34.95, 18.7, 35.3]);
  f.add(F.bramblePost(), 13.75, 35.35, { solid: S(13.75, 35.35, 0.5, 0.4) }); shade(14.0, 35.3, 14, 5);
  f.add(F.zincPot('fern', 6, 1.2), 15.2, 35.1, { solid: S(15.3, 35.1, 1, 0.4) });
  f.add(F.zincPot('bush', 8, 1.3), 16.0, 35.15); f.add(F.lavender(3), 16.9, 35.1);

  // --- schuur, veranda, oprit ---
  f.shedEntity = f.add(O.shed(4.6, 3.6), 9.9, 41.75, { solid: [7.6, 38.0, 12.2, 41.75], group: 'shed' });
  f.shedEntity.zone = [8.2, 34.6, 12.4, 38.0];
  shade(12.4, 41.7, 8, 20);
  f.add(O.seedStand(), SPOTS.seedStand[0], SPOTS.seedStand[1] - 0.45, { solid: S(9.9, 36.4, 1.5, 0.4) });
  f.block([8.3, 35.4, 8.6, 41.6]);
  f.add(O.veranda(4.2), 14.35, 38.9, { base: 38.8, solid: [12.2, 37.0, 16.45, 38.85] });
  f.block([12.1, 37.0, 12.4, 41.7]);
  f.add(F.petunias(), 14.1, 40.6, { solid: S(14.1, 40.6, 0.9, 0.4) });
  f.add(F.oliveTree(), 13.05, 40.7, { solid: S(13.05, 40.7, 0.9, 0.5) }); shade(13.4, 40.7, 14, 5);
  f.add(O.woodStore(), 12.95, 42.1, { solid: S(12.95, 42.1, 1.3, 0.9) });
  f.binsEntity = f.add(O.bins(), SPOTS.bins[0], SPOTS.bins[1] - 0.45, { solid: [13.4, 41.3, 15.4, 42.1] });
  f.block([12.3, 41.3, 13.5, 41.8]);
  f.add(F.hydrangea(24, 24, 22), 8.4, 43.3); f.add(F.lavender(9), 8.5, 44.2);
  f.add(F.bush(28, 24, RAMP.leaf, 26), 17.2, 44.5, { base: 44.4 });
  for (let i = 0; i < 4; i++) f.add(F.hedge(P(2.4), 8, 13, RAMP.hedge, 95 + i), 1 + i * 2.3, 46.2, { base: 46 });

  // --- lounge onder de pergola ---
  f.add(O.loungeSofa(2.7), 18.8, 38.05, { solid: S(18.8, 38.0, 2.7, 0.9) });
  f.add(O.loungeSofaSide(2.7), 20.55, 41.2, { solid: [19.8, 38.1, 21.4, 41.2] });
  f.add(O.woodCube(18), 18.1, 39.75, { solid: S(18.1, 39.75, 1.1, 0.55) }); f.add(O.woodCube(17), 18.7, 40.35, { solid: S(18.7, 40.35, 1.0, 0.5) });
  f.add(O.fireBowl(), 17.5, 41.15, { solid: S(17.5, 41.15, 1.3, 0.35) });
  for (const [x, y] of [[16.4, 36.2], [21.2, 36.2], [21.2, 41.3], [16.4, 41.3]]) f.add(O.post(38), x, y, { solid: S(x, y, 0.4, 0.3) });
  const over = (img, x, y) => { const e = f.addOverhead(img, x, y, { group: 'pergola' }); e.zone = SPOTS.pergola; return e; };
  over(O.beamLong(5.1), 16.4, 39.1); over(O.beamLong(5.1), 21.2, 39.1);
  over(O.beam(5.2), 18.8, 34.85); over(O.beam(5.2), 18.8, 39.95);
  over(F.vine(44, 17, 31, RAMP.fern, ['#a48ad8', '#c4b0ee']), 20.1, 34.6); over(F.vine(30, 15, 32, RAMP.ivy, ['#d8c060']), 17.1, 39.6);
  f.add(F.bush(20, 26, RAMP.bright, 36), 21.0, 37.6, { solid: S(21, 37.6, 0.8, 0.5) });

  // --- huis: gevel met dak, en geopende tuindeuren ---
  const he = f.add(makeHouseExterior(), HX + HW / 2, YB, { base: YB + 0.01, group: 'roof' });
  he.x = P(HX) - O.HOUSE_OX - 1; he.y = P(YB) - he.img.height + 1;
  f.houseEntity = he;
  f.doors = [KITCHEN_DOOR, LIVING_DOOR].map((d) => { const e = f.add(O.openDoor(d[1] - d[0]), HX + (d[0] + d[1]) / 2, YB, { base: YB + 0.012, group: 'roof', alpha: 0 }); e.x = P(HX + d[0]); return e; });
  shade(HX + HW + 0.5, HY + HD / 2, 10, P(HD / 2) - 4);

  // --- schaduwen op de grond ---
  const sc = canvas(f.w, f.h), sx = sc.getContext('2d'), r = rng(77);
  for (const [x, y, rx, ry] of shadows) for (let j = -ry; j <= ry; j++) {
    const w = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry + 0.1)) + (r() - 0.5) * 3);
    sx.fillStyle = 'rgb(20,36,44)'; sx.fillRect(x - w, y + j, w * 2, 1);
  }
  sx.fillRect(P(8.4), P(YB), 6, P(18)); sx.fillRect(P(13.9), P(26.8), 3, P(8)); sx.fillRect(P(HX), P(YB), P(HW), 3);
  f.shadowCanvas = canvas(f.w, f.h); const c2 = f.shadowCanvas.getContext('2d'); c2.globalAlpha = 0.3; c2.drawImage(sc, 0, 0);
}
