import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { Door } from '../../engine/door.js';
import { scan, paint, layer, tex, PropSet } from '../../engine/assets.js';
import { H } from './building.js';
import { furnish } from './furniture.js';
import { rng } from './shapes.js';
import ART from './data/art.json';
import { growInside } from './overgrowth.js';

// Het appartement op de eerste verdieping links, precies naar de plattegrond.
// Omrekening plattegrond -> wereld: x = -8.6 + X, z = 0.34 - D (X en D in meters vanaf
// de linker binnenmuur en de binnenkant van het woonkamerraam). Voorkant = +z, achterkant = -z.

const F = H.F1; // vloer
const C = F + 2.8; // plafond (H = 2.82 m op de tekening)
const DOOR_H = 2.05;
const DH = F + 2.55; // deuropening inclusief bovenlicht
const UP = new THREE.Vector3(0, 1, 0);

// Ruimtes als veelhoeken in (x, z). Volgorde maakt niet uit, de binnenkant wordt zelf bepaald.
export const ROOMS = {
  woon: [[-8.6, 0.34], [-6.2, 0.34], [-5.51, -0.31], [-5.02, -0.31], [-5.02, -4.06], [-6.03, -4.06], [-6.03, -4.42], [-7.95, -4.42], [-8.6, -3.77]],
  eet: [[-8.6, -5.33], [-7.95, -4.71], [-6.03, -4.71], [-6.03, -5.0], [-5.38, -5.0], [-5.38, -8.54], [-8.6, -8.54]],
  keuken: [[-5.24, -6.01], [-3.29, -6.01], [-3.29, -8.54], [-5.24, -8.54]],
  slaap2: [[-3.17, -6.0], [-1.6, -6.0], [-1.6, -6.55], [-0.99, -6.55], [-0.99, -8.54], [-3.17, -8.54]],
  bad: [[-3.75, -8.89], [-0.99, -8.89], [-0.99, -9.97], [-3.75, -9.97]],
  slaap1: [[-4.85, -0.35], [-1.68, -0.35], [-1.68, -2.67], [-4.85, -2.67]],
  entree: [[-4.9, -2.84], [-3.88, -2.84], [-3.88, -4.91], [-2.41, -4.91], [-2.41, -4.26], [-0.99, -4.26], [-0.99, -5.82], [-5.26, -5.82], [-5.26, -4.91], [-4.9, -4.91]],
  toilet: [[-3.71, -3.98], [-2.57, -3.98], [-2.57, -4.75], [-3.71, -4.75]],
  kast: [[-3.71, -2.96], [-2.57, -2.96], [-2.57, -3.81], [-3.71, -3.81]],
  balkon: [[-8.72, -8.89], [-3.88, -8.89], [-3.88, -9.97], [-8.72, -9.97]],
};

// ---------- kleine helpers ----------

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Geruite stof: twee kleuren garen over elkaar geweven
function checkTex(base, stripes) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (const [p, d, col, a] of stripes) { g.fillStyle = col; g.globalAlpha = a; g.fillRect(p * w, 0, d * w, h); g.fillRect(0, p * h, w, d * h); }
    g.globalAlpha = 0.16;
    for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? '#000' : '#fff'; g.fillRect(0, y, w, 1); }
  });
}

// Zwart metaal met gaatjes (lampenkappen)
function perforatedTex() {
  const t = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#14120f'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) { g.beginPath(); g.arc(x * 8 + (y % 2 ? 6 : 2), y * 8 + 4, 2.3, 0, 7); g.fill(); }
  });
  t.repeat.set(3, 1.5);
  return t;
}

function webTex() {
  // stoffig spinrag in de hoek: rafelige draden, dikker en dichter naar de hoek toe
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const R = rng(77), P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI / 2, b = R() * Math.PI / 2, p = P(a, 20 + R() ** 1.5 * 200), q = P(b, 20 + R() ** 1.5 * 200), sag = 6 + R() * 26;
      g.strokeStyle = `rgba(190,184,170,${0.08 + R() * 0.24})`; g.lineWidth = 0.5 + R() * 0.9;
      g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + q[0]) / 2 + sag * 0.4, (p[1] + q[1]) / 2 + sag, ...q); g.stroke();
    }
    for (let i = 0; i < 26; i++) { const p = P(R() * Math.PI / 2, R() ** 2 * 120), r = 6 + R() * 26, q = g.createRadialGradient(...p, 0, ...p, r); q.addColorStop(0, `rgba(170,162,146,${0.05 + R() * 0.12})`); q.addColorStop(1, 'rgba(170,162,146,0)'); g.fillStyle = q; g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
  }, false);
}

// Patchwork-body voor de linker gitaar (zoals op de foto: kleurvlakken)
function patchworkTex() {
  const t = canvasTex(256, 256, (g, w, h) => {
    const cols = ['#d8b020', '#3a8a3a', '#b02a1a', '#1a1a1a', '#e8d8a0', '#2a5a8a'];
    for (let i = 0; i < 14; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(Math.random() * w, Math.random() * h); for (let k = 0; k < 4; k++) g.lineTo(Math.random() * w, Math.random() * h); g.fill(); }
    g.strokeStyle = '#111'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(Math.random() * w, 0); g.lineTo(Math.random() * w, h); g.stroke(); }
  }, true);
  t.repeat.set(2.6, 2.2);
  return t;
}

// Sunburst: amber hart naar donkere rand (uv van de extrusie is in meters)
function sunburstTex() {
  const t = canvasTex(256, 256, (g, w, h) => {
    const q = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.5);
    q.addColorStop(0, '#d88a24'); q.addColorStop(0.5, '#a84a10'); q.addColorStop(0.82, '#3a1206'); q.addColorStop(1, '#120604');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
  }, false);
  t.repeat.set(2.1, 1.9); t.offset.set(0.5, 0.52);
  return t;
}

// ---------- het appartement ----------

export function buildApartment(level, scene) {
  const env = level.env;
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  const wall = { floor: F, ceil: C };
  const cloth = (name, color, o = {}) => scan(name, { envMap: env, color, side: THREE.DoubleSide, surf: { dirt: 0.55, floor: -9 }, ...o });
  const M = {
    // schil
    plaster: scan('plaster', { envMap: env, color: 0xf0ece2, surf: { leak: true, ...wall, peel: -0.46, low: 0.3, dirt: 0.85, layer: layer('flaking'), layerScale: 0.9 } }),
    plasterDirty: scan('plaster', { envMap: env, color: 0xd8d0c0, surf: { leak: true, ...wall, peel: -0.2, low: 0.3, dirt: 1, layer: layer('ruined'), layerScale: 0.8 } }),
    red: scan('plaster', { envMap: env, color: 0x9a3026, surf: { leak: true, ...wall, peel: -0.44, low: 0.32, dirt: 0.7, layer: layer('ruined'), layerScale: 0.8 } }),
    paintGrey: scan('plaster', { envMap: env, color: 0x8c8c88, roughness: 0.7, surf: { leak: true, ...wall, peel: -0.42, low: 0.3, dirt: 0.8, layer: layer('flaking'), layerScale: 0.9 } }),
    ceiling: scan('plaster', { envMap: env, color: 0xeae6dc, surf: { leak: true, ...wall, peel: -0.34, dirt: 1.1, layer: layer('flaking'), layerScale: 0.8 } }),
    vault: scan('plaster', { envMap: env, color: 0xece8de, side: THREE.DoubleSide, surf: { ...wall, peel: -0.4, dirt: 0.8, layer: layer('flaking') } }),
    ceilingPlain: scan('plaster', { envMap: env, color: 0xdedad0 }),
    floor: scan('laminate', { envMap: env, roughness: 0.8, surf: { leak: true, mirror: true, dirt: 0.8, floor: -9, wood: [0.4, 1, 0.55] } }),
    woodFloor: scan('planks', { envMap: env, color: 0xb08868, surf: { dirt: 0.8, floor: -9 } }),
    tileFloor: scan('concrete', { envMap: env, surf: { moss: 0.5, dirt: 1, floor: -9, wet: true } }),
    kitchenFloor: scan('vinyl', { envMap: env, color: 0xd0d0d0, surf: { leak: true, mirror: true, peel: -0.55, dirt: 0.9, floor: -9, layer: layer('mud'), layerScale: 1.2, layerRough: 1 } }),
    tileWhite: scan('tilewhite', { envMap: env, surf: { dirt: 0.75, floor: F + 0.9 } }),
    tileBeige: scan('tilebeige', { envMap: env, color: 0xf0e8da, surf: { ...wall, dirt: 0.8 } }),
    tileDark: scan('tiledark', { envMap: env, surf: { ...wall, dirt: 0.5 } }),
    trim: paint(0xe2dccc, { envMap: env, ...wall }),
    doorPaint: paint(0xe6e0d0, { envMap: env, ...wall, peel: -0.56 }),
    frame: level.M.frame, brick: level.M.brick, concrete: level.M.concrete,
    hole: new THREE.MeshBasicMaterial({ color: 0x050403 }),
    lath: scan('planks', { envMap: env }),
    rubble: scan('flaking', { envMap: env }),
    // hout
    oak: scan('oak', { envMap: env, surf: { dirt: 0.6, floor: -9, wood: [0.7, 1, 0.3] } }), oakTrim: scan('oak', { envMap: env, color: 0xe8dcc8, surf: { dirt: 0.7, floor: -9, wood: [0.7, 1, 0.3] } }),
    beech: scan('oak', { envMap: env, color: 0xffd9a0, roughness: 0.75, surf: { dirt: 0.6, floor: -9, wood: [0.6, 1, 0.35] } }),
    darkwood: scan('darkwood', { envMap: env, color: 0xfff0e6, surf: { dirt: 0.4, floor: -9, wood: [0.55, 1, 0.6] } }), wornwood: scan('wornwood', { envMap: env, color: 0xfff0e0, surf: { dirt: 0.35, floor: -9, wood: [0.6, 0, 0.5] } }),
    planks: scan('planks', { envMap: env }), blackWood: scan('planks', { envMap: env, color: 0x4a4642 }),
    whiteWood: paint(0xe8e6e0, { envMap: env, peel: -0.4 }), violin: scan('gelakt', { envMap: env, color: 0xe0a070, surf: { dirt: 0.2, floor: -9, wood: [0.4, 0, 0.8] } }), fretboard: scan('darkwood', { envMap: env, color: 0x6a5850 }),
    // stof en leer
    leather: cloth('leather', 0xc8a890, { roughness: 0.95 }), leatherDark: cloth('leather', 0x9a7460),
    linen: cloth('linen', 0xffffff), drape: cloth('linen', 0xefe2c6), sheet: cloth('linen', 0xe4dccc), mattress: cloth('linen', 0xd8ccb0, { surf: { dirt: 1, floor: -9 } }),
    blanket: cloth('corduroy', 0x1f4a78), pillowBlue: cloth('corduroy', 0x3a6684), pillowRust: cloth('corduroy', 0xa04a1c), teal: cloth('corduroy', 0x2c7a80), pillowStripe: null, plaidBlue: null, plaid: null, checkRed: null,
    darkCloth: cloth('linen', 0x1c1c22), fabricGrey: cloth('linen', 0x5c5a56), blind: cloth('linen', 0x8a2624), towel: cloth('terry', 0xb8a48c), shaggy: cloth('terry', 0x5c5c60, { normalScale: 3 }), fringe: cloth('linen', 0x6a6c70), coir: scan('carpet', { envMap: env, color: 0xd8b070, normalScale: 1.6 }),
    // metaal, glas, kunststof
    chrome: std({ color: 0xb4b4b0, roughness: 0.22, metalness: 1 }), steel: scan('concrete', { envMap: env, color: 0xe0e0e0, metalness: 0.9, roughness: 0.42, maps: 'd' }), brass: std({ color: 0xa07c3c, roughness: 0.38, metalness: 1 }), brassFrame: std({ color: 0x9a7a44, roughness: 0.5, metalness: 0.7 }),
    blackMetal: std({ color: 0x16161a, roughness: 0.55, metalness: 0.5 }), blackLacquer: std({ color: 0x0c0b0a, roughness: 0.28 }), blackPlastic: std({ color: 0x141415, roughness: 0.45 }), rubber: std({ color: 0x101010, roughness: 0.85 }), whitePlastic: std({ color: 0xd8d4c8, roughness: 0.4 }), ivoryPlastic: std({ color: 0xd0c09a, roughness: 0.35 }),
    kitchenWhite: paint(0xe8e6de, { envMap: env, peel: -0.85, dirt: 0.7, roughness: 0.32, ...wall }), greyLacquer: paint(0xb4b8bc, { smooth: true, envMap: env, peel: -0.95, dirt: 0.6, roughness: 0.22, ...wall }), enamel: paint(0xeceae4, { smooth: true, envMap: env, peel: -0.9, dirt: 0.75, roughness: 0.2, floor: F }), ceramic: paint(0xeceadf, { smooth: true, envMap: env, peel: -9, dirt: 0.55, roughness: 0.12, floor: F }), radiator: paint(0xdedacc, { envMap: env, peel: -0.5, roughness: 0.4, floor: F }),
    redLacquer: std({ color: 0x7a0e0c, roughness: 0.18 }), mirror: std({ color: 0x9ea6a4, roughness: 0.06, metalness: 1, envMapIntensity: 2.6 }),
    marble: scan('marble', { envMap: env, color: 0xffeee4, roughness: 0.55, surf: { dirt: 0.5, floor: -9 } }), marbleWhite: scan('marble', { envMap: env, color: 0xffffff, roughness: 0.4, maps: 'a', }),
    screen: std({ color: 0x050506, roughness: 0.1 }), ovenGlass: std({ color: 0x060607, roughness: 0.12 }), soot: std({ color: 0x0a0908, roughness: 0.95 }), stoveGlass: std({ color: 0x0c0a08, roughness: 0.08, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    glassFrost: scan('linen', { envMap: env, maps: 'n', map: null, color: 0xb0aea4, roughness: 0.35, normalScale: 2.5, transparent: true, opacity: 0.62, depthWrite: false }),
    glassClear: std({ color: 0x0a0c10, roughness: 0.05, transparent: true, opacity: 0.22, envMapIntensity: 1.4, depthWrite: false }), showerGlass: std({ color: 0x8a9488, roughness: 0.25, transparent: true, opacity: 0.2, depthWrite: false }), jarGlass: std({ color: 0xa8b0a8, roughness: 0.06, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }), milkGlass: std({ color: 0xe0d8c4, roughness: 0.25 }), grimeWater: std({ color: 0x2a2010, roughness: 0.06, transparent: true, opacity: 0.8 }),
    perforated: std({ map: perforatedTex(), alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide }), shade: cloth('linen', 0xd8bc88), shadeLit: cloth('linen', 0xe8b468, { emissive: 0xff9838, emissiveIntensity: 1.6 }),
    underLight: std({ color: 0x000000, emissive: 0xffc070, emissiveIntensity: 5 }), ember: std({ color: 0x1a0c08, emissive: 0xff3a08, emissiveIntensity: 0.12, roughness: 0.9 }),
    // muziek, papier, planten
    sunburst: std({ map: sunburstTex(), roughness: 0.16 }), patchwork: std({ map: patchworkTex(), roughness: 0.2 }), vinylRecord: std({ color: 0x0a0a0b, roughness: 0.3 }),
    canvas: std({ map: tex('art_d'), roughness: 0.85, side: THREE.DoubleSide }), photo: std({ map: tex('art_d'), roughness: 0.14 }), matboard: std({ color: 0xdcd6c6, roughness: 0.95, side: THREE.DoubleSide }),
    ivy: std({ color: 0x3c4a22, roughness: 0.6, side: THREE.DoubleSide }), stem: std({ color: 0x3a3020, roughness: 0.9 }), dryPalm: std({ color: 0x7c6a38, roughness: 0.85, side: THREE.DoubleSide }), dryGrass: std({ color: 0x6e6434, roughness: 0.85, side: THREE.DoubleSide }), dryLeaf: std({ color: 0x5a3c1c, roughness: 0.9, side: THREE.DoubleSide }),
    soil: scan('mud', { envMap: env }), potGrey: scan('concrete', { envMap: env, color: 0xb0b4b4 }), rope: std({ color: 0x8a7a5a, roughness: 1 }), pasta: std({ color: 0xc89a40, roughness: 0.7 }), grain: std({ color: 0x9a7440, roughness: 0.9 }),
    web: std({ map: webTex(), transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide }),
  };
  M.enamel.roughness = 0.2;
  const woven = (map, color = 0xffffff) => { const m = cloth('linen', color); m.map = map; return m; };
  M.plaidBlue = woven(checkTex('#24385a', [[0, 0.3, '#3e5f8c', 0.55], [0.42, 0.06, '#8fa6c0', 0.45], [0.6, 0.22, '#10182c', 0.5], [0.9, 0.025, '#c0c8cc', 0.5]]));
  M.plaid = woven(checkTex('#5a4a40', [[0, 0.5, '#1a1614', 0.6], [0.7, 0.05, '#b8a890', 0.4]]));
  M.checkRed = woven(checkTex('#e0d8c8', [[0, 0.25, '#a01818', 0.6], [0.5, 0.25, '#a01818', 0.6]]));
  M.pillowStripe = woven(checkTex('#8a92a0', [[0.1, 0.14, '#5a647c', 0.6], [0.45, 0.04, '#c8c8c4', 0.6], [0.6, 0.2, '#a08a84', 0.4]]));
  // wit marmer: licht gemaakt met een eigen aderkaart
  M.marbleWhite = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(90,90,96,${0.05 + R() * 0.2})`; g.lineWidth = 0.5 + R() * 2; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (R() - 0.3) * 36; y += (R() - 0.4) * 30; g.lineTo(x, y); } g.stroke(); } }), roughness: 0.25 });

  // Drie bundels: de schil (altijd zichtbaar), de woonkamer (ook van buiten te zien) en de rest
  const tiles = { plaster: 2.2, plasterDirty: 2.2, red: 2.2, paintGrey: 2.2, ceiling: 2.4, vault: 2.2, ceilingPlain: 1.5, floor: 2.1, woodFloor: 1.1, tileFloor: 1.8, kitchenFloor: 1.35, tileWhite: 1.2, tileBeige: 1.2, tileDark: 1.2, brick: 1.28, concrete: 2, rubble: 0.6, lath: 0.8,
    oak: 0.8, oakTrim: 0.8, beech: 0.9, darkwood: 0.7, wornwood: 0.9, planks: 1.2, blackWood: 1.2, violin: 0.5, fretboard: 0.4, trim: 0.9, doorPaint: 0.9, gelakt: 0.7, whiteWood: 0.8, kitchenWhite: 1.2, greyLacquer: 1.2, enamel: 1.2, ceramic: 1.1, radiator: 0.8,
    leather: 0.42, leatherDark: 0.42, linen: 0.35, drape: 0.4, sheet: 0.4, mattress: 0.5, blanket: 0.45, pillowBlue: 0.3, pillowRust: 0.3, teal: 0.3, pillowStripe: 0.3, plaidBlue: 0.34, plaid: 0.22, checkRed: 0.12, darkCloth: 0.35, fabricGrey: 0.35, blind: 0.35, towel: 0.4, shaggy: 0.35, fringe: 0.2, coir: 0.5, shade: 0.3, shadeLit: 0.3, marble: 0.7, marbleWhite: 0.6, soil: 0.5, potGrey: 0.6, steel: 0.9, glassFrost: 0.12 };
  const grains = { floor: 'v', woodFloor: 'v', oak: 'v', oakTrim: 'v', beech: 'v', darkwood: 'v', wornwood: 'u', planks: 'v', blackWood: 'v', violin: 'u', fretboard: 'v', lath: 'v', trim: 'v', doorPaint: 'v', whiteWood: 'v' };
  delete grains.floor; delete grains.woodFloor;
  const keepUV = new Set(['canvas', 'photo', 'web', 'patchwork', 'sunburst', 'perforated']);
  const noShadow = new Set(['web', 'hole', 'underLight', 'shadeLit', 'glassFrost', 'glassClear', 'showerGlass', 'jarGlass', 'slat', 'fringe', 'chrome', 'stem', 'rope', 'fretboard', 'soil', 'canvas', 'photo', 'matboard']);
  M.slat = std({ color: 0xc8c4b4, roughness: 0.45, side: THREE.DoubleSide });
  const mkBatch = (bevel) => {
    const q = new Batch({ bevel });
    for (const [k, mat] of Object.entries(M)) q.material(k, mat, { tile: tiles[k] || 1, grain: grains[k] || null, keepUV: keepUV.has(k), castShadow: !noShadow.has(k), receiveShadow: k !== 'glassClear' && k !== 'hole' });
    return q;
  };
  const b = mkBatch(0.003), batches = { woon: mkBatch(0.004), rest: mkBatch(0.004) };
  const rooms = { woon: { group: new THREE.Group(), props: new PropSet() }, rest: { group: new THREE.Group(), props: new PropSet() } };
  rooms.woon.group.userData.street = true;
  scene.add(rooms.woon.group, rooms.rest.group);

  const colliders = [];
  const solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  const box = (k, x0, y0, z0, x1, y1, z1) => b.box(k, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));

  // Lokaal assenstelsel op een plek in de kamer: lokale +z wijst de kamer in (ry = draaiing om y).
  const at = (x, z, ry = 0, y = F) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const facing = (nx, nz) => Math.atan2(nx, nz);
  const lbox = (k, m, x0, y0, z0, x1, y1, z1) => {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b.add(k, g, m);
  };
  const lgeo = (k, m, g) => b.add(k, g, m);
  const lsolid = (m, x0, z0, x1, z1) => {
    const ps = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(m));
    solid(Math.min(...ps.map((p) => p.x)), Math.min(...ps.map((p) => p.z)), Math.max(...ps.map((p) => p.x)), Math.max(...ps.map((p) => p.z)));
  };

  // ---- Openingen (deuren en ramen) op de hartlijn van de muur ----
  // axis 'z': muur ligt op vaste z (loopt langs x); 'x': muur op vaste x. th = halve muurdikte.
  const OPEN = [
    { id: 'woon', axis: 'x', c: -4.96, th: 0.06, s: [-3.89, -3.16], y: [F, DH] },
    { id: 'slaap1', axis: 'z', c: -2.755, th: 0.085, s: [-4.81, -4.0], y: [F, DH] },
    { id: 'kast', axis: 'x', c: -3.795, th: 0.085, s: [-3.75, -3.2], y: [F, F + 2.05], transom: false },
    { id: 'toilet', axis: 'z', c: -4.83, th: 0.08, s: [-3.53, -2.87], y: [F, F + 2.05], transom: false },
    { id: 'eet', axis: 'x', c: -5.32, th: 0.06, s: [-5.73, -5.0], y: [F, DH] },
    { id: 'keuken', axis: 'z', c: -5.915, th: 0.095, s: [-4.73, -4.12], y: [F, DH] },
    { id: 'slaap2', axis: 'z', c: -5.91, th: 0.09, s: [-3.02, -2.29], y: [F, DH] },
    { id: 'bad', axis: 'z', c: -8.715, th: 0.175, s: [-2.86, -2.04], y: [F, F + 2.1], transom: false },
    { id: 'suite', axis: 'z', c: -4.565, th: 0.145, s: [-7.75, -6.28], y: [F, DH] },
    { id: 'balkon', axis: 'z', c: -8.715, th: 0.175, s: [-8.4, -7.5], y: [F, DH], outside: true },
    { id: 'achterdeur', axis: 'z', c: -8.715, th: 0.175, s: [-4.85, -4.08], y: [F, DH], outside: true },
    { id: 'voordeur', axis: 'x', c: -0.92, th: 0.08, s: [-5.2, -4.3], y: [F, F + 2.1], noFrame: true },
    { id: 'raamWoon', axis: 'z', c: 0.49, th: 0.15, s: [-8.25, -6.2], y: [H.sill1, H.head1], window: true },
    { id: 'raamSlaap', axis: 'z', c: -0.175, th: 0.175, s: [-3.3, -1.9], y: [H.sill1, H.head1], window: true },
    { id: 'raamEet', axis: 'z', c: -8.715, th: 0.175, s: [-7.22, -5.59], y: [F + 0.85, F + 2.4], window: true, outside: true },
    { id: 'raamBad', axis: 'z', c: -10.03, th: 0.07, s: [-2.6, -1.8], y: [F + 1.3, F + 2.2], window: true, outside: true, frost: true },
  ];

  const webs = [];
  // ---- Kamer bouwen uit een veelhoek ----
  function room(poly, { floor = 'floor', wall = 'plaster', keys = {}, wainscot = null, ceil = C, diag = {}, skip = new Set(), trim = true } = {}) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; area += x0 * z1 - x1 * z0; }
    const sgn = area > 0 ? 1 : -1;
    // vloer en plafond
    const fs = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const fg = new THREE.ShapeGeometry(fs); fg.rotateX(-Math.PI / 2); fg.translate(0, F, 0); b.add(floor, fg);
    const cs = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));
    const cg = new THREE.ShapeGeometry(cs); cg.rotateX(Math.PI / 2); cg.translate(0, ceil, 0); b.add('ceiling', cg);
    // spinrag in de bolle bovenhoeken
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], a = poly[(i + poly.length - 1) % poly.length], c = poly[(i + 1) % poly.length];
      const e1 = [a[0] - p[0], a[1] - p[1]], e2 = [c[0] - p[0], c[1] - p[1]];
      const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
      const cross = e2[0] * e1[1] - e2[1] * e1[0];
      if (cross * sgn <= 0 || l1 < 0.6 || l2 < 0.6) continue;
      const s1 = 0.26 + ((i * 7) % 5) * 0.05;
      const q1 = [p[0] + e1[0] / l1 * s1, p[1] + e1[1] / l1 * s1], q2 = [p[0] + e2[0] / l2 * s1, p[1] + e2[1] / l2 * s1];
      webs.push([p, q1, q2, ceil, s1]);
    }
    const edges = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      const d = [dx / len, dz / len];
      const n = sgn > 0 ? [-d[1], d[0]] : [d[1], -d[0]];
      const t = new THREE.Vector3(n[1], 0, -n[0]);
      const tdotd = t.x * d[0] + t.z * d[1];
      const origin = tdotd > 0 ? a : c;
      const toU = (x, z) => (x - origin[0]) * t.x + (z - origin[1]) * t.z;
      const holes = [];
      const horiz = Math.abs(dz) < 1e-4, vert = Math.abs(dx) < 1e-4;
      for (const o of OPEN) {
        if (o.axis === 'z' && horiz && Math.abs(a[1] - o.c) <= o.th + 0.03) {
          const lo = Math.min(a[0], c[0]), hi = Math.max(a[0], c[0]);
          if (o.s[1] > lo + 0.01 && o.s[0] < hi - 0.01) { const u0 = toU(o.s[0], a[1]), u1 = toU(o.s[1], a[1]); holes.push([Math.min(u0, u1), Math.max(u0, u1), o.y[0], o.y[1]]); }
        }
        if (o.axis === 'x' && vert && Math.abs(a[0] - o.c) <= o.th + 0.03) {
          const lo = Math.min(a[1], c[1]), hi = Math.max(a[1], c[1]);
          if (o.s[1] > lo + 0.01 && o.s[0] < hi - 0.01) { const u0 = toU(a[0], o.s[0]), u1 = toU(a[0], o.s[1]); holes.push([Math.min(u0, u1), Math.max(u0, u1), o.y[0], o.y[1]]); }
        }
      }
      for (const h of diag[i] || []) holes.push([h[0], len - h[1], h[2], h[3]]);
      const m = new THREE.Matrix4().makeBasis(t, UP, new THREE.Vector3(n[0], 0, n[1])).setPosition(origin[0], 0, origin[1]);
      const e = { a, c, n, t, len, m, holes, origin };
      edges.push(e);
      if (skip.has(i)) continue;
      const key = keys[i] || wall;
      const shape = new THREE.Shape();
      shape.moveTo(0, F); shape.lineTo(len, F); shape.lineTo(len, ceil); shape.lineTo(0, ceil); shape.lineTo(0, F);
      for (const [u0, u1, y0, y1] of holes) {
        const p = new THREE.Path();
        const yy0 = Math.max(y0, F + 0.002), yy1 = Math.min(y1, ceil - 0.002);
        p.moveTo(u0, yy0); p.lineTo(u0, yy1); p.lineTo(u1, yy1); p.lineTo(u1, yy0); p.lineTo(u0, yy0);
        shape.holes.push(p);
      }
      b.add(key, new THREE.ShapeGeometry(shape), m);
      // stroken langs de muur, onderbroken bij deuren
      const segs = [];
      let u = 0;
      for (const h of holes.filter((h) => h[2] <= F + 0.05).sort((p, q) => p[0] - q[0])) { if (h[0] > u) segs.push([u, h[0]]); u = Math.max(u, h[1]); }
      if (u < len) segs.push([u, len]);
      const strip = (k, y0, y1, depth) => { for (const [u0, u1] of segs) { if (u1 - u0 < 0.02) continue; const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, depth); g.translate((u0 + u1) / 2, (y0 + y1) / 2, depth / 2); b.add(k, g, m); } };
      if (wainscot && !keys[i]) { strip(wainscot, F, F + 1.2, 0.004); strip('trim', F + 1.2, F + 1.225, 0.014); }
      if (trim) { strip('trim', F, F + 0.09, 0.016); strip('trim', F + 0.09, F + 0.1, 0.01); strip('trim', ceil - 0.075, ceil - 0.05, 0.018); strip('trim', ceil - 0.05, ceil - 0.02, 0.038); strip('trim', ceil - 0.02, ceil, 0.06); }
      // botsing achter het muurvlak
      for (const [u0, u1] of segs) {
        if (horiz || vert) {
          const p0 = new THREE.Vector3(u0, 0, -0.12).applyMatrix4(m), p1 = new THREE.Vector3(u1, 0, 0).applyMatrix4(m);
          solid(p0.x, p0.z, p1.x, p1.z);
        } else {
          for (let s = u0 + 0.1; s < u1; s += 0.18) { const p = new THREE.Vector3(s, 0, -0.08).applyMatrix4(m); colliders.push({ type: 'circle', x: p.x, z: p.z, r: 0.11 }); }
        }
      }
    }
    return edges;
  }

  // ---- Kozijnen voor alle openingen ----
  function frames() {
    for (const o of OPEN) {
      if (o.noFrame) continue;
      const along = (s, w0, w1, y0, y1, k) => (o.axis === 'z' ? box(k, s[0], y0, w0, s[1], y1, w1) : box(k, w0, y0, s[0], w1, y1, s[1]));
      const z0 = o.c - o.th, z1 = o.c + o.th;
      const [s0, s1] = o.s, [y0, y1] = o.y;
      const L = 0.02; // dikte van de dagkant
      // dagkanten
      along([s0, s0 + L], z0, z1, y0, y1, 'trim');
      along([s1 - L, s1], z0, z1, y0, y1, 'trim');
      along([s0, s1], z0, z1, y1 - L, y1, 'trim');
      if (o.window) {
        along([s0 - 0.04, s1 + 0.04], z0 - 0.04, z1 + (o.outside ? 0.015 : 0.04), y0 - 0.035, y0 + 0.005, 'trim');
        if (o.outside) {
          // raam in de achtergevel: kozijn en glas aan de buitenkant
          const g = o.axis === 'z' ? o.c - o.th + 0.06 : 0;
          along([s0, s1], g - 0.03, g + 0.03, y0, y0 + 0.07, 'frame');
          along([s0, s1], g - 0.03, g + 0.03, y1 - 0.07, y1, 'frame');
          along([s0, s0 + 0.07], g - 0.03, g + 0.03, y0, y1, 'frame');
          along([s1 - 0.07, s1], g - 0.03, g + 0.03, y0, y1, 'frame');
          if (!o.frost) along([(s0 + s1) / 2 - 0.03, (s0 + s1) / 2 + 0.03], g - 0.03, g + 0.03, y0, y1, 'frame');
          along([s0 + 0.05, s1 - 0.05], g - 0.004, g + 0.004, y0 + 0.05, y1 - 0.05, o.frost ? 'glassFrost' : 'glassClear');
        }
        continue;
      }
      // houten dorpel in de deuropening, met slijtplek in het midden
      along([s0, s1], z0 - 0.012, z1 + 0.012, F - 0.01, F + 0.014, o.outside ? 'concrete' : 'oak');
      // architraaf aan beide kanten
      const fw = 0.07, fd = 0.016;
      for (const [w0, w1] of [[z1, z1 + fd], [z0 - fd, z0]]) {
        along([s0 - fw, s0], w0, w1, y0, y1 + fw, 'trim');
        along([s1, s1 + fw], w0, w1, y0, y1 + fw, 'trim');
        along([s0 - fw, s1 + fw], w0, w1, y1, y1 + fw, 'trim');
      }
      if (o.transom !== false && y1 - (F + DOOR_H) > 0.2) {
        along([s0, s1], z0 + 0.02, z1 - 0.02, F + DOOR_H, F + DOOR_H + 0.06, 'trim');
        along([s0 + 0.02, s1 - 0.02], o.c - 0.005, o.c + 0.005, F + DOOR_H + 0.06, y1 - 0.01, 'glassFrost');
      }
    }
  }

  const R = ROOMS;
  const s2 = Math.SQRT2;

  // ================= Ruimtes =================
  const woon = room(R.woon, { keys: { 3: 'red' }, diag: { 1: [[0.06, 0.06, H.sill1, H.head1]] } });
  const eet = room(R.eet, { keys: { 0: 'red', 1: 'red', 6: 'red' } });
  room(R.keuken, { floor: 'kitchenFloor' });
  room(R.slaap2, {});
  room(R.bad, { floor: 'tileFloor', wall: 'tileBeige', ceil: F + 2.4 });
  room(R.slaap1, {});
  room(R.entree, { wall: 'plaster', wainscot: 'paintGrey' });
  room(R.toilet, { floor: 'woodFloor', ceil: F + 2.53 });
  room(R.kast, { wall: 'plasterDirty', ceil: F + 2.4 });
  frames();
  void woon; void eet;

  // dichte muurmassa's die niet bij een kamer horen (achter de kast, naast de slaapkamer)
  solid(-1.68, -0.35, -0.99, -2.84);
  solid(-2.57, -2.84, -2.41, -4.91);
  solid(-3.88, -2.84, -2.57, -2.96);

  // ================= Achtergevel, balkon en uitbouw =================
  {
    const zi = -8.56, zo = -8.87;
    const s = new THREE.Shape();
    const x0 = -8.95, x1 = -0.8, y0 = F - 0.3, y1 = C + 0.3;
    s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
    for (const o of OPEN.filter((q) => q.axis === 'z' && Math.abs(q.c + 8.715) < 0.01)) {
      const p = new THREE.Path(); p.moveTo(o.s[0], o.y[0]); p.lineTo(o.s[0], o.y[1]); p.lineTo(o.s[1], o.y[1]); p.lineTo(o.s[1], o.y[0]); p.lineTo(o.s[0], o.y[0]); s.holes.push(p);
    }
    // de badkamer zit achter de gevel: daar een groot gat
    const p = new THREE.Path(); p.moveTo(-3.75, F); p.lineTo(-3.75, F + 2.4); p.lineTo(-0.99, F + 2.4); p.lineTo(-0.99, F); p.lineTo(-3.75, F); s.holes.push(p);
    const g = new THREE.ExtrudeGeometry(s, { depth: zi - zo, bevelEnabled: false });
    g.translate(0, 0, zo);
    b.add('brick', g);
    // muur tussen slaapkamer en badkamer (binnen het gat)
    {
      const w = new THREE.Shape();
      w.moveTo(-3.75, F); w.lineTo(-0.99, F); w.lineTo(-0.99, F + 2.4); w.lineTo(-3.75, F + 2.4); w.lineTo(-3.75, F);
      const q = new THREE.Path(); q.moveTo(-2.86, F); q.lineTo(-2.86, F + 2.1); q.lineTo(-2.04, F + 2.1); q.lineTo(-2.04, F); q.lineTo(-2.86, F); w.holes.push(q);
      const wg = new THREE.ExtrudeGeometry(w, { depth: zi - zo - 0.02, bevelEnabled: false });
      wg.translate(0, 0, zo + 0.01);
      b.add('plaster', wg);
    }
    // de rest van de achtergevel, dicht
    box('brick', -0.8, 0, zo, 44.75, H.EAVE, zi);
    box('brick', -8.95, 0, zo, -0.8, F - 0.3, zi);
    box('brick', -8.95, C + 0.3, zo, -0.8, H.EAVE, zi);
    // ramen van de buren (donker), zodat de achtergevel niet kaal is
    for (const ox of [0, 17.9, 35.8]) for (const [wx0, wx1] of [[-7.2, -5.6], [-3.0, -1.8], [1.8, 3.0], [5.6, 7.2]]) for (const [wy0, wy1] of [[0.9, 2.3], [H.sill2 - 0.2, H.head2 - 0.3]]) {
      if (ox === 0 && wx1 < 0 && wy0 > F) continue;
      box('glassClear', ox + wx0, wy0, zo - 0.02, ox + wx1, wy1, zo - 0.01);
      box('frame', ox + wx0 - 0.05, wy0 - 0.05, zo - 0.04, ox + wx1 + 0.05, wy0, zo);
    }
  }
  // balkon: vloer, borstwering, betonnen overkapping, zwarte houten wand van de uitbouw
  box('concrete', -8.95, F - 0.2, -8.89, -3.88, F - 0.01, -10.2);
  {
    const g = new THREE.PlaneGeometry(8.95 - 3.88, 1.08); g.rotateX(-Math.PI / 2); g.translate((-8.72 - 3.88) / 2, F, -9.43); b.add('tileFloor', g);
  }
  box('brick', -8.95, F, -9.97, -3.88, F + 1.0, -10.2);
  box('brick', -8.95, F, -8.89, -8.72, F + 1.0, -10.2);
  box('concrete', -9.0, F + 1.0, -9.94, -3.88, F + 1.08, -10.25);
  box('concrete', -8.95, C + 0.3, -8.89, -3.88, C + 0.5, -10.25);
  box('concrete', -8.95, F - 0.4, -9.97, -3.88, F - 0.2, -10.25);
  for (let x = -8.6; x < -4.0; x += 1.15) box('concrete', x, F - 0.35, -9.4, x + 0.04, F - 0.2, -9.9); // druipranden
  solid(-9, -9.97, -3.88, -10.3); solid(-9, -8.89, -8.72, -10.3);
  // uitbouw badkamer: zwart hout aan de balkonkant, baksteen elders
  box('brick', -3.88, F - 0.3, -8.89, -3.77, F + 2.7, -10.1);
  for (let z = -8.92; z > -10.1; z -= 0.12) box('blackWood', -3.9, F - 0.3, z - 0.105, -3.88, F + 2.7, z);
  box('brick', -3.88, F - 0.3, -9.99, -0.86, F + 1.3, -10.1); // rond het badkamerraam
  box('brick', -3.88, F + 2.2, -9.99, -0.86, F + 2.7, -10.1);
  box('brick', -3.88, F + 1.3, -9.99, -2.6, F + 2.2, -10.1);
  box('brick', -1.8, F + 1.3, -9.99, -0.86, F + 2.2, -10.1);
  box('brick', -0.97, F - 0.3, -8.89, -0.86, F + 2.7, -10.1);
  box('concrete', -3.95, F + 2.7, -8.89, -0.8, F + 2.85, -10.18);
  solid(-3.88, -8.89, -3.75, -10.1);
  furnish({ level, batches, rooms, colliders, M });

  // ================= Verval: papieren, vlekken =================
  {
    const R2 = rng(7);
    const spots = [[-6.4, -2.8, 1.4], [-2.6, -5.35, 0.9], [-6.6, -7.4, 1.2], [-3.9, -1.6, 0.35], [-4.4, -3.6, 0.3]];
    for (let i = 0; i < 30; i++) {
      const g = new THREE.PlaneGeometry(0.21, 0.29);
      g.rotateX(-Math.PI / 2); g.rotateY(R2() * 6.28);
      const [cx, cz, rr] = spots[i % spots.length], r4 = ART.paper, uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, r4[0] + uv.getX(k) * (r4[2] - r4[0]), r4[1] + uv.getY(k) * (r4[3] - r4[1]));
      g.translate(cx + (R2() - 0.5) * rr * 2, F + 0.006 + i * 0.0004, cz + (R2() - 0.5) * rr * 1.4);
      b.add('canvas', g);
    }
  }

  // ================= Jaren van verval =================
  {
    const R3 = rng(99);
    // spinrag: driehoek van de hoek naar beide muren en een stukje omlaag
    for (const [p, q1, q2, ceil, s1] of webs) {
      const g = new THREE.BufferGeometry();
      const yc = ceil - 0.01;
      g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], yc - s1 * 1.2, p[1], q1[0], yc, q1[1], q2[0], yc, q2[1], p[0], yc, p[1], q1[0], yc, q1[1], p[0], yc - s1 * 1.2, p[1]], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 2));
      g.computeVertexNormals();
      b.add('web', g);
    }
    // gat in het plafond van de woonkamer, met naar beneden gevallen stukken
    {
      const hx = -7.4, hz = -1.2;
      const s = new THREE.Shape();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = 0.45 + R3() * 0.3; i ? s.lineTo(hx + Math.cos(a) * rr, hz + Math.sin(a) * rr * 0.8) : s.moveTo(hx + Math.cos(a) * rr, hz + Math.sin(a) * rr * 0.8); }
      const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.translate(0, C - 0.004, 0); b.add('hole', g);
      // latten die uit het gat hangen
      for (let i = 0; i < 5; i++) { const lx = hx - 0.3 + i * 0.15; const lg = new THREE.BoxGeometry(0.03, 0.02, 0.7); lg.rotateX(0.5 + R3() * 0.5); lg.translate(lx, C - 0.2, hz + 0.1); b.add('lath', lg); }
      for (let i = 0; i < 22; i++) { const x = hx + (R3() - 0.5) * 1.6, z = hz + (R3() - 0.5) * 1.4, w = 0.05 + R3() * 0.22; const g2 = new THREE.BoxGeometry(w, 0.02 + R3() * 0.04, w * (0.5 + R3())); g2.rotateY(R3() * 3); g2.rotateX((R3() - 0.5) * 0.4); g2.translate(x, F + 0.02, z); b.add('rubble', g2); }
    }
    // brokken pleisterwerk onder de kale plekken in de muren (de plekken zelf zitten in het materiaal)
    const patches = [[-8.6, -5.75, 1, 0], [-5.02, -2.95, -1, 0], [-4.9, -4.4, 1, 0], [-1.68, -2.5, -1, 0], [-5.38, -8.3, -1, 0], [-4.7, -2.67, 0, 1], [-6.9, -4.71, 0, -1]];
    for (const [x, z, nx, nz] of patches) for (let i = 0; i < 12; i++) {
      const w = 0.015 + R3() ** 2 * 0.11, g2 = new THREE.DodecahedronGeometry(w * 0.6, 0); g2.scale(1, 0.35, 0.8); g2.rotateY(R3() * 3);
      const q = 0.03 + R3() ** 1.6 * 0.45, t = (R3() - 0.5) * 0.9; g2.translate(x + nx * q + nz * t, F + w * 0.18, z + nz * q + nx * t); b.add('rubble', g2);
    }
    // dode bladeren die door de balkondeur naar binnen zijn gewaaid, en overal rommel
    for (let i = 0; i < 60; i++) {
      const g = new THREE.PlaneGeometry(0.06 + R3() * 0.05, 0.09 + R3() * 0.05); g.rotateX(-Math.PI / 2); g.rotateY(R3() * 6);
      const cx = i < 35 ? -7.6 + R3() * 1.8 : -6.8 + (R3() - 0.5) * 3, cz = i < 35 ? -8.3 + R3() * 1.6 : -2 + (R3() - 0.5) * 3;
      g.translate(cx, F + 0.004 + R3() * 0.004, cz); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + (k % 3 === 0 ? 0.018 : 0.002)); g.computeVertexNormals(); b.add('dryLeaf', g);
    }
    // glasscherven onder het raam van de grote slaapkamer en kapotte fles in de keuken
    for (let i = 0; i < 14; i++) { const g = new THREE.CircleGeometry(0.03 + R3() * 0.05, 3); g.rotateX(-Math.PI / 2); g.rotateY(R3() * 6); g.translate(-2.6 + (R3() - 0.5) * 1.2, F + 0.005, -0.6 - R3() * 0.6); b.add('glassClear', g); }
  }

  // ================= Deuren (tik om te openen of te sluiten) =================
  const knob = M.blackMetal;
  const doors = [];
  const mk = (hinge, end, swing, angle, style = 'panel', mat = M.doorPaint, height = DOOR_H, openAngle = 1.55) => {
    const t = [end[0] - hinge[0], end[1] - hinge[1]];
    const sign = Math.sign(swing[0] * -t[1] + swing[1] * t[0]) || 1;
    const d = new Door({ hinge, end, y: F, height, wood: mat, glass: M.glassFrost, knob, style, openSign: sign, openAngle, angle });
    scene.add(d.pivot);
    doors.push(d);
    return d;
  };
  mk([-4.96, -3.86], [-4.96, -3.19], [-1, 0], 0.55); // woonkamer (half open)
  mk([-4.78, -2.755], [-4.03, -2.755], [0, 1], 0); // slaapkamer voor
  mk([-3.795, -3.73], [-3.795, -3.22], [-1, 0], 0, 'panel', M.doorPaint, 2.025); // kast (net onder de bovendorpel)
  mk([-3.5, -4.83], [-2.9, -4.83], [0, -1], 0, 'glassTop', M.doorPaint, 2.025); // toilet
  mk([-5.32, -5.7], [-5.32, -5.03], [-1, 0], 1.3); // eetkamer (open: het huilen komt hierachter vandaan)
  mk([-4.7, -5.915], [-4.15, -5.915], [0, -1], 1.5); // keuken (open)
  mk([-2.32, -5.975], [-2.99, -5.975], [0, -1], 0, 'panel', M.doorPaint, DOOR_H, 2.7); // slaapkamer achter: draait helemaal weg tegen de muur, anders kun je niet langs de kast
  mk([-2.07, -8.715], [-2.83, -8.715], [0, 1], 0, 'glassTop', M.doorPaint, 2.05, 1.57); // badkamer
  mk([-8.37, -8.715], [-7.53, -8.715], [0, 1], 0, 'glass', M.doorPaint, DOOR_H, 1.2); // balkondeur (tot de eetkamerstoel)
  mk([-4.82, -8.715], [-4.11, -8.715], [0, 1], 0, 'glassTop', M.doorPaint, DOOR_H, 1.3); // achterdeur keuken (tot de vuilniszak)
  mk([-7.72, -4.565], [-7.02, -4.565], [0, 1], 0.9, 'glass', M.doorPaint, DOOR_H, 1.32); // suitedeur links (tot de schouw)
  mk([-6.31, -4.565], [-7.01, -4.565], [0, 1], 0.15, 'glass'); // suitedeur rechts

  growInside({ F, C, rooms, b, doors });

  const meshes = b.build(scene);
  for (const k of ['woon', 'rest']) { batches[k].build(rooms[k].group); }

  // ================= Plafondventilator met lamp (draait nog langzaam) =================
  const fan = new THREE.Group(), blades = new THREE.Group();
  {
    const at0 = new THREE.Matrix4();
    const ps = new PropSet(); ps.add('ceiling_fan', at0, { skip: /blades/ }); ps.build(fan, { env });
    const pb = new PropSet(); pb.add('ceiling_fan', at0, { only: /blades/, tint: 0xd8a070 }); pb.build(blades, { env });
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.milkGlass); bowl.position.y = -0.5; bowl.scale.y = 0.7; fan.add(bowl);
    fan.add(blades);
    fan.position.set(-6.85, C, -2.0);
    fan.traverse((o) => { o.userData.noBake = true; });
    blades.userData.live = true; // draait
    rooms.woon.group.add(fan);
  }
  for (const k of ['woon', 'rest']) rooms[k].props.build(rooms[k].group, { env });

  const update = (dt) => {
    blades.rotation.y += dt * 0.9;
  };

  // alles wat binnen spiegelt gebruikt de spiegeling van de woonkamer
  level.wallMirror = M.mirror;
  const materials = new Set([...Object.values(M)].filter((m) => m !== level.M.brick && m !== level.M.concrete && m !== level.M.frame));
  for (const { group } of Object.values(rooms)) group.traverse((o) => { if (o.isMesh) materials.add(o.material); });
  return { colliders, doors, meshes, M, update, materials, rooms: Object.values(rooms).map((r) => r.group) };
}
