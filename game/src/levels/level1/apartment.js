import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { pbr, worldUV } from '../../engine/textures.js';
import { Door } from '../../engine/door.js';
import { H } from './building.js';

// Het appartement op de eerste verdieping links, losjes naar de plattegrond.
// x: -7.65 (zijgevel) .. -1.0 (portiek), z: -0.35 (voorgevel) .. -9.25 (achtergevel), balkon en badkamer steken achter uit.

const F = H.F1; // vloer
const C = F + 2.75; // plafond
const T = 0.12; // binnenmuur
const DOOR_H = 2.05;
const UP = new THREE.Vector3(0, 1, 0);

// Kamers: x0..x1, zf (voor, hoogste z) .. zb (achter)
export const ROOMS = {
  woon: { x0: -7.65, x1: -4.0, zf: -0.35, zb: -5.45 },
  eet: { x0: -7.65, x1: -4.85, zf: -5.57, zb: -9.25 },
  keuken: { x0: -4.73, x1: -3.0, zf: -6.52, zb: -9.25 },
  slaap2: { x0: -2.88, x1: -1.0, zf: -6.52, zb: -9.25 },
  bad: { x0: -2.6, x1: -1.0, zf: -9.37, zb: -10.9 },
  slaap1: { x0: -3.88, x1: -1.0, zf: -0.35, zb: -3.0 },
  entree: { x0: -3.88, x1: -1.0, zf: -3.12, zb: -6.4 },
  toilet: { x0: -2.2, x1: -1.0, zf: -3.12, zb: -4.15 },
  kast: { x0: -2.2, x1: -1.0, zf: -4.27, zb: -4.85 },
};

// ---------- kleine helpers ----------

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function marbleTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a6a62'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(${200 + Math.random() * 40},${190 + Math.random() * 40},${180 + Math.random() * 40},${0.08 + Math.random() * 0.2})`;
      g.lineWidth = 0.5 + Math.random() * 2.5;
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (Math.random() - 0.3) * 40; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,40,40,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
}

function tileTex(color, grout, n = 8) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = Math.random() * 14 - 7;
      g.fillStyle = shade(color, v);
      g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,60,30,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 6 + Math.random() * 40); }
  });
}

function shade(hex, v) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + v)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + v)), b = Math.max(0, Math.min(255, (n & 255) + v));
  return `rgb(${r},${g},${b})`;
}

function sheetTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8b2a4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(90,80,60,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(110,90,50,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 5 + Math.random() * 30, 0, 7); g.fill(); }
  });
}

function rugTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a1c18'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6a4a2a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = '#24302c'; g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#5a3a22'; g.beginPath(); g.arc(w / 2, h / 2, 90 - i * 9, 0, 7); g.globalAlpha = 0.25; g.fill(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, false);
}

function paperTex() {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#cfc6b2'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,40,40,0.35)';
    for (let y = 8; y < h - 6; y += 5) g.fillRect(6, y, 20 + Math.random() * 30, 1.5);
  }, false);
}

// Doek over een meubel: box met hobbelige bovenkant en hangende randen.
function sheetedGeo(w, h, d, seed = 1) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = new THREE.BoxGeometry(w + 0.06, h, d + 0.06, 8, 4, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const top = (y + h / 2) / h;
    y += (rnd() - 0.5) * 0.04 + Math.sin(x * 7 + z * 3) * 0.02 * top;
    const flare = (1 - top) * 0.05;
    x *= 1 + flare * (0.5 + rnd()); z *= 1 + flare * (0.5 + rnd());
    if (top > 0.95) { x *= 0.96; z *= 0.96; y -= Math.abs(x) * 0.05; }
    p.setXYZ(i, x, y, z);
  }
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
}

// ---------- het appartement ----------

export function buildApartment(level, scene) {
  const r = level.engine.renderer.renderer;
  const env = level.env;
  const M = {
    plaster: pbr('plastered_wall_02', r, { color: 0xb8ad9c }),
    plasterDirty: pbr('plastered_wall_02', r, { color: 0x8e8474 }),
    paintGrey: new THREE.MeshStandardMaterial({ color: 0x6a6862, roughness: 0.7 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.95 }),
    floor: pbr('laminate_floor_02', r, { color: 0x9a8a78, roughness: 0.75 }),
    tileFloor: pbr('floor_tiles_02', r, { color: 0x6a6660 }),
    kitchenFloor: new THREE.MeshStandardMaterial({ map: tileTex('#2a2a2c', '#1a1a1a', 6), roughness: 0.5, envMap: env, envMapIntensity: 0.4 }),
    tileWhite: new THREE.MeshStandardMaterial({ map: tileTex('#d8d4ca', '#8a8478', 10), roughness: 0.25, envMap: env, envMapIntensity: 0.6 }),
    tileDark: new THREE.MeshStandardMaterial({ map: tileTex('#4a4c50', '#2a2a2a', 4), roughness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.5 }),
    wood: pbr('fine_grained_wood', r, { color: 0xc08060, roughness: 0.45, roughnessMap: null, aoMap: null }),
    woodDark: pbr('fine_grained_wood', r, { color: 0x6a4434, roughness: 0.5, roughnessMap: null, aoMap: null }),
    doorPaint: new THREE.MeshStandardMaterial({ color: 0xd2ccbe, roughness: 0.45 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xd0ccc2, roughness: 0.35, envMap: env, envMapIntensity: 0.3 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTex(), roughness: 0.2, envMap: env, envMapIntensity: 0.8 }),
    sheet: new THREE.MeshStandardMaterial({ map: sheetTex(), roughness: 1, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.2, metalness: 1, envMap: env }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.6, envMap: env }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.15, envMap: env, envMapIntensity: 0.8 }),
    glassFrost: new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.6, transparent: true, opacity: 0.55, envMap: env }),
    glassClear: new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.05, transparent: true, opacity: 0.25, envMap: env, envMapIntensity: 1.5, depthWrite: false }),
    mattress: new THREE.MeshStandardMaterial({ map: sheetTex(), color: 0xa09070, roughness: 1 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 1 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 }),
    paper: new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 1, side: THREE.DoubleSide }),
    picture: new THREE.MeshStandardMaterial({ color: 0x1c1814, roughness: 0.4, envMap: env, envMapIntensity: 0.5 }),
    brick: level.M.brick,
    concrete: level.M.concrete,
    frame: level.M.frame,
    glassOut: level.M.glass,
  };
  for (const k of ['plaster', 'plasterDirty', 'ceiling', 'paintGrey', 'tileWhite', 'tileDark']) M[k].shadowSide = THREE.DoubleSide;

  const b = new Batch();
  b.material('plaster', M.plaster, { tile: 2.2 });
  b.material('plasterDirty', M.plasterDirty, { tile: 2.2 });
  b.material('paintGrey', M.paintGrey, { tile: 2 });
  b.material('ceiling', M.ceiling, { tile: 2 });
  b.material('floor', M.floor, { tile: 1.6 });
  b.material('tileFloor', M.tileFloor, { tile: 1.2 });
  b.material('kitchenFloor', M.kitchenFloor, { tile: 1.8 });
  b.material('tileWhite', M.tileWhite, { tile: 1.5 });
  b.material('tileDark', M.tileDark, { tile: 1.2 });
  b.material('trim', M.trim);
  b.material('wood', M.wood, { tile: 1 });
  b.material('woodDark', M.woodDark, { tile: 1 });
  b.material('whitePaint', M.whitePaint);
  b.material('marble', M.marble, { tile: 0.8 });
  b.material('sheet', M.sheet, { tile: 1.2 });
  b.material('chrome', M.chrome);
  b.material('blackMetal', M.blackMetal);
  b.material('ceramic', M.ceramic);
  b.material('glassFrost', M.glassFrost, { castShadow: false });
  b.material('glassClear', M.glassClear, { castShadow: false, receiveShadow: false });
  b.material('mattress', M.mattress, { tile: 1.4 });
  b.material('fabric', M.fabric);
  b.material('rug', M.rug, { keepUV: true, castShadow: false });
  b.material('paper', M.paper, { keepUV: true, castShadow: false });
  b.material('picture', M.picture);
  b.material('brick', M.brick, { tile: 1.5 });
  b.material('concrete', M.concrete, { tile: 2 });
  b.material('frame', M.frame);
  b.material('glassOut', M.glassOut, { castShadow: false });

  const colliders = [];
  const box = (k, x0, y0, z0, x1, y1, z1) => b.box(k, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
  const solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });

  // Muurvlak met gaten. side: 'N' (z=zf, kijkt naar -z), 'S' (z=zb, kijkt naar +z), 'W' (x=x0, kijkt +x), 'E' (x=x1, kijkt -x)
  // holes: [a0, a1, y0, y1] in wereldcoördinaten langs de muur (x voor N/S, z voor W/E)
  function wallPlane(key, room, side, holes = [], y0 = F, y1 = C) {
    const { x0, x1, zf, zb } = room;
    let n, origin, toU, len;
    if (side === 'N') { n = new THREE.Vector3(0, 0, -1); origin = [x1, zf]; toU = (a) => x1 - a; len = x1 - x0; }
    else if (side === 'S') { n = new THREE.Vector3(0, 0, 1); origin = [x0, zb]; toU = (a) => a - x0; len = x1 - x0; }
    else if (side === 'W') { n = new THREE.Vector3(1, 0, 0); origin = [x0, zf]; toU = (a) => zf - a; len = zf - zb; }
    else { n = new THREE.Vector3(-1, 0, 0); origin = [x1, zb]; toU = (a) => a - zb; len = zf - zb; }
    const t = new THREE.Vector3().crossVectors(UP, n);
    const shape = new THREE.Shape();
    shape.moveTo(0, y0); shape.lineTo(len, y0); shape.lineTo(len, y1); shape.lineTo(0, y1); shape.lineTo(0, y0);
    const uHoles = holes.map(([a0, a1, hy0, hy1]) => { const u0 = toU(a0), u1 = toU(a1); return [Math.min(u0, u1), Math.max(u0, u1), hy0, hy1]; });
    for (const [u0, u1, hy0, hy1] of uHoles) {
      const p = new THREE.Path();
      const yy0 = Math.max(hy0, y0 + 0.002), yy1 = Math.min(hy1, y1 - 0.002);
      p.moveTo(u0, yy0); p.lineTo(u0, yy1); p.lineTo(u1, yy1); p.lineTo(u1, yy0); p.lineTo(u0, yy0);
      shape.holes.push(p);
    }
    const g = new THREE.ShapeGeometry(shape);
    const m = new THREE.Matrix4().makeBasis(t, UP, n).setPosition(origin[0], 0, origin[1]);
    b.add(key, g, m);
    return { t, n, origin, len, uHoles, m };
  }

  // Strook langs de muur (plint, lambrisering), onderbroken bij deuren
  function strip(key, w, y0, y1, depth) {
    const segs = [];
    let u = 0;
    const doors = w.uHoles.filter((h) => h[2] <= y0 + 0.01).sort((a, c) => a[0] - c[0]);
    for (const h of doors) { if (h[0] > u) segs.push([u, h[0]]); u = Math.max(u, h[1]); }
    if (u < w.len) segs.push([u, w.len]);
    for (const [u0, u1] of segs) {
      const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, depth);
      g.translate((u0 + u1) / 2, (y0 + y1) / 2, depth / 2);
      b.add(key, g, w.m);
    }
  }

  // Kozijn rond een deuropening, over de volle muurdikte, met bovenlicht
  function doorFrame(w, a0, a1, thick = T, transom = true) {
      const toLocal = (a) => (w.n.z !== 0 ? (w.n.z < 0 ? w.origin[0] - a : a - w.origin[0]) : (w.n.x > 0 ? w.origin[1] - a : a - w.origin[1]));
    const ua = Math.min(toLocal(a0), toLocal(a1)), ub = Math.max(toLocal(a0), toLocal(a1));
    const fw = 0.065, depth = thick + 0.05;
    const top = transom ? F + 2.6 : F + DOOR_H + 0.02;
    const bx = (u0_, u1_, y0, y1) => {
      const g = new THREE.BoxGeometry(u1_ - u0_, y1 - y0, depth);
      g.translate((u0_ + u1_) / 2, (y0 + y1) / 2, -thick / 2);
      b.add('trim', g, w.m);
    };
    bx(ua - fw, ua, F, top + fw);
    bx(ub, ub + fw, F, top + fw);
    bx(ua - fw, ub + fw, top, top + fw);
    if (transom) {
      bx(ua, ub, F + DOOR_H + 0.01, F + DOOR_H + 0.07);
      const g = new THREE.PlaneGeometry(ub - ua, top - (F + DOOR_H + 0.07));
      g.translate((ua + ub) / 2, (top + F + DOOR_H + 0.07) / 2, -thick / 2);
      b.add('glassFrost', g, w.m);
    }
  }

  // Kamer: vloer, plafond, vier wanden, plinten, botsingen
  function room(rm, { floor = 'floor', wall = 'plaster', holes = {}, wainscot = null, noFloor = false, collide = true }) {
    const { x0, x1, zf, zb } = rm;
    if (!noFloor) {
      const fg = new THREE.PlaneGeometry(x1 - x0, zf - zb);
      fg.rotateX(-Math.PI / 2); fg.translate((x0 + x1) / 2, F, (zf + zb) / 2);
      b.add(floor, fg);
    }
    const cg = new THREE.PlaneGeometry(x1 - x0, zf - zb);
    cg.rotateX(Math.PI / 2); cg.translate((x0 + x1) / 2, C, (zf + zb) / 2);
    b.add('ceiling', cg);
    const walls = {};
    for (const side of ['N', 'S', 'W', 'E']) {
      const w = wallPlane(wall, rm, side, holes[side] || []);
      walls[side] = w;
      if (wainscot) {
        // tweekleurige muur: grijze onderkant met een smalle lijst erboven
        strip(wainscot, w, F, F + 1.15, 0.004);
        strip('trim', w, F + 1.15, F + 1.18, 0.015);
      }
      strip('trim', w, F, F + 0.1, 0.018); // plint
      strip('trim', w, C - 0.06, C, 0.03); // lijst langs het plafond
      // botsing: dunne doos achter het vlak, met gaten waar deuren zitten
      const doorHoles = w.uHoles.filter((h) => h[2] <= F + 0.05).sort((a, c) => a[0] - c[0]);
      let u = 0;
      const segs = [];
      for (const h of doorHoles) { if (h[0] > u) segs.push([u, h[0]]); u = Math.max(u, h[1]); }
      if (u < w.len) segs.push([u, w.len]);
      if (collide) for (const [ua, ub] of segs) {
        const p0 = new THREE.Vector3(ua, 0, -0.1).applyMatrix4(w.m), p1 = new THREE.Vector3(ub, 0, 0.0).applyMatrix4(w.m);
        solid(p0.x, p0.z, p1.x, p1.z);
      }
    }
    return walls;
  }

  const R = ROOMS;
  const dh = F + 2.6; // hoogte deuropening incl. bovenlicht
  const dHole = (a0, a1) => [a0, a1, F, dh];

  // ---- Woonkamer ----
  const woon = room(R.woon, {
    holes: {
      N: [[-7.1, -4.1, H.sill1, C - 0.08]], // erker
      S: [dHole(-7.0, -5.5)], // suitedeuren
      E: [dHole(-3.4, -4.25)],
    },
  });
  doorFrame(woon.S, -7.0, -5.5, 0.12, false);
  doorFrame(woon.E, -3.4, -4.25);

  // ---- Eetkamer ----
  const eet = room(R.eet, {
    holes: {
      N: [dHole(-7.0, -5.5)],
      S: [[-5.6, -4.95, F, F + 2.25], [-7.3, -5.8, F + 0.85, F + 2.25]],
    },
  });

  // ---- Keuken ----
  const keuken = room(R.keuken, {
    floor: 'kitchenFloor',
    holes: { N: [dHole(-3.8, -3.1)], S: [[-4.25, -3.55, F, F + 2.25]] },
  });
  doorFrame(keuken.N, -3.8, -3.1);

  // ---- Slaapkamer klein ----
  const slaap2 = room(R.slaap2, {
    holes: { N: [dHole(-2.0, -1.25)], S: [dHole(-1.95, -1.25), [-2.75, -2.15, F + 0.95, F + 2.2]] },
  });
  doorFrame(slaap2.N, -2.0, -1.25);
  doorFrame(slaap2.S, -1.95, -1.25);

  // ---- Badkamer (achteruitbouw) ----
  const bad = room(R.bad, {
    floor: 'tileFloor', wall: 'tileWhite',
    holes: { N: [dHole(-1.95, -1.25)], S: [[-2.2, -1.55, F + 1.35, F + 2.2]] },
  });

  // ---- Slaapkamer groot (voor) ----
  const slaap1 = room(R.slaap1, {
    holes: { N: [[-3.0, -1.6, H.sill1, H.head1]], S: [dHole(-3.75, -3.0)] },
  });

  // ---- Entree ----
  const entree = room(R.entree, {
    wall: 'plasterDirty', wainscot: 'paintGrey',
    holes: {
      N: [dHole(-3.75, -3.0)],
      W: [dHole(-3.4, -4.25)],
      E: [[H.doorZ1, H.doorZ0, F, F + 2.12]],
      S: [dHole(-3.8, -3.1), dHole(-2.0, -1.25)],
    },
  });
  doorFrame(entree.N, -3.75, -3.0);
  // blok met toilet en kast (staat in de entree)
  const blk = { x0: -2.32, x1: -1.0, zf: -3.12, zb: -4.97 };
  // buitenkant van het blok: vlakken die naar de entree kijken
  {
    const outerW = { x0: blk.x0, x1: blk.x0, zf: blk.zf, zb: blk.zb };
    const w = wallPlane('plasterDirty', { ...outerW, x1: blk.x0 }, 'E', [[-3.4, -4.05, F, dh], [-4.35, -4.8, F, F + 2.1]]);
    strip('paintGrey', w, F, F + 1.15, 0.004);
    strip('trim', w, F + 1.15, F + 1.18, 0.015);
    strip('trim', w, F, F + 0.1, 0.018);
    doorFrame(w, -3.4, -4.05);
    const s = wallPlane('plasterDirty', { x0: blk.x0, x1: blk.x1, zf: blk.zb, zb: blk.zb }, 'N');
    strip('paintGrey', s, F, F + 1.15, 0.004);
    strip('trim', s, F, F + 0.1, 0.018);
    solid(blk.x0 - 0.02, blk.zf, blk.x1, -3.4); solid(blk.x0 - 0.02, -4.05, blk.x1, -4.35); solid(blk.x0 - 0.02, -4.8, blk.x1, blk.zb - 0.02);
  }
  const toilet = room(R.toilet, { floor: 'tileFloor', wall: 'plaster', holes: { W: [[-3.4, -4.05, F, dh]] } });
  room(R.kast, { wall: 'plasterDirty', holes: { W: [[-4.35, -4.8, F, F + 2.1]] }, collide: false });

  // overgebleven muurmassa tussen kamers (onzichtbaar, maar dicht)
  solid(-4.85, -5.45, -3.88, -6.52);

  // ---- Achtergevel met ramen en deuren naar het balkon ----
  const back = new THREE.Shape();
  const bx0 = -8, bx1 = -0.8, by0 = F - 0.3, by1 = C + 0.4;
  back.moveTo(bx0, by0); back.lineTo(bx1, by0); back.lineTo(bx1, by1); back.lineTo(bx0, by1); back.lineTo(bx0, by0);
  for (const [a0, a1, y0, y1] of [[-5.6, -4.95, F, F + 2.25], [-7.3, -5.8, F + 0.85, F + 2.25], [-4.25, -3.55, F, F + 2.25], [-2.75, -2.15, F + 0.95, F + 2.2], [-2.6, -1.0, F, C]]) {
    const p = new THREE.Path(); p.moveTo(a0, y0); p.lineTo(a0, y1); p.lineTo(a1, y1); p.lineTo(a1, y0); p.lineTo(a0, y0); back.holes.push(p);
  }
  {
    const g = new THREE.ExtrudeGeometry(back, { depth: 0.35, bevelEnabled: false });
    g.translate(0, 0, -9.6);
    b.add('brick', g);
  }
  // balkondeuren en ramen: kozijnen + glas
  const backWin = (a0, a1, y0, y1, isDoor) => {
    const z = -9.42;
    box('frame', a0, y0, z - 0.04, a0 + 0.07, y1, z + 0.04);
    box('frame', a1 - 0.07, y0, z - 0.04, a1, y1, z + 0.04);
    box('frame', a0, y1 - 0.07, z - 0.04, a1, y1, z + 0.04);
    box('frame', a0, y0, z - 0.04, a1, y0 + 0.07, z + 0.04);
    if (isDoor) box('frame', a0, y0 + 1.0, z - 0.04, a1, y0 + 1.07, z + 0.04);
    else box('frame', (a0 + a1) / 2 - 0.03, y0, z - 0.04, (a0 + a1) / 2 + 0.03, y1, z + 0.04);
    const g = new THREE.PlaneGeometry(a1 - a0 - 0.1, y1 - y0 - 0.1);
    g.translate((a0 + a1) / 2, (y0 + y1) / 2, z);
    b.add('glassClear', g);
  };
  backWin(-5.6, -4.95, F, F + 2.25, true);
  backWin(-7.3, -5.8, F + 0.85, F + 2.25, false);
  backWin(-4.25, -3.55, F, F + 2.25, true);
  backWin(-2.75, -2.15, F + 0.95, F + 2.2, false);
  // dichte achtergevel van de rest van de rij
  box('brick', -0.8, 0, -9.6, 40, H.EAVE, -9.25);
  box('brick', -8, 0, -9.6, -0.8, F - 0.3, -9.25);
  box('brick', -8, C + 0.4, -9.6, -0.8, H.EAVE, -9.25);
  // binnenkant van de buitenmuren (achter de pleisterlaag) dicht maken voor de schaduw
  // badkamer-uitbouw (baksteen buitenkant)
  box('brick', -2.72, 0, -9.6, -2.6, C + 0.3, -11.02);
  box('brick', -1.0, 0, -9.6, -0.88, C + 0.3, -11.02);
  {
    const s = new THREE.Shape();
    s.moveTo(-2.72, 0); s.lineTo(-0.88, 0); s.lineTo(-0.88, C + 0.3); s.lineTo(-2.72, C + 0.3); s.lineTo(-2.72, 0);
    const p = new THREE.Path(); p.moveTo(-2.2, F + 1.35); p.lineTo(-2.2, F + 2.2); p.lineTo(-1.55, F + 2.2); p.lineTo(-1.55, F + 1.35); p.lineTo(-2.2, F + 1.35); s.holes.push(p);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
    g.translate(0, 0, -11.02);
    b.add('brick', g);
    box('concrete', -2.8, C + 0.3, -9.6, -0.8, C + 0.45, -11.1);
    backWin2(-2.2, -1.55, F + 1.35, F + 2.2, -10.96);
  }
  function backWin2(a0, a1, y0, y1, z) {
    box('frame', a0, y0, z - 0.03, a1, y0 + 0.06, z + 0.03);
    box('frame', a0, y1 - 0.06, z - 0.03, a1, y1, z + 0.03);
    const g = new THREE.PlaneGeometry(a1 - a0, y1 - y0);
    g.translate((a0 + a1) / 2, (y0 + y1) / 2, z);
    b.add('glassFrost', g);
  }

  // ---- Balkon ----
  box('concrete', -7.75, F - 0.18, -9.6, -2.72, F, -10.85);
  box('brick', -7.75, F, -10.85, -2.72, F + 1.0, -10.65);
  box('brick', -7.75, F, -10.85, -7.55, F + 1.0, -9.6);
  box('concrete', -7.8, F + 1.0, -10.9, -2.72, F + 1.08, -10.6);
  box('concrete', -7.8, C + 0.25, -9.6, -2.72, C + 0.45, -10.9); // balkon erboven
  solid(-8, -10.65, -2.6, -11.2); solid(-8, -9.6, -7.55, -11);
  // vloer van het balkon is bereikbaar
  // tuinstoeltjes
  for (const [x, rot, fallen] of [[-7.0, 0.3, false], [-6.2, -0.4, true]]) {
    const g = new THREE.Group();
    const parts = [new THREE.BoxGeometry(0.42, 0.03, 0.4).translate(0, 0.45, 0), new THREE.BoxGeometry(0.42, 0.45, 0.03).translate(0, 0.7, -0.2)];
    for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) parts.push(new THREE.BoxGeometry(0.03, 0.45, 0.03).translate(lx, 0.225, lz));
    for (const p of parts) { worldUV(p, 1); const m = new THREE.Mesh(p, M.woodDark); m.castShadow = true; g.add(m); }
    g.position.set(x, F, -10.2);
    g.rotation.y = rot;
    if (fallen) { g.rotation.z = Math.PI / 2; g.position.y += 0.2; }
    scene.add(g);
  }

  // ---- Interieur: woonkamer ----
  // schouw (marmer) tegen de suitewand, met haardkachel
  const sx0 = -5.3, sx1 = -4.15, sz = R.woon.zb;
  box('marble', sx0, F, sz, sx0 + 0.18, F + 1.15, sz + 0.28);
  box('marble', sx1 - 0.18, F, sz, sx1, F + 1.15, sz + 0.28);
  box('marble', sx0 - 0.06, F + 1.15, sz, sx1 + 0.06, F + 1.25, sz + 0.34);
  box('blackMetal', sx0 + 0.18, F, sz, sx1 - 0.18, F + 0.85, sz + 0.1);
  box('blackMetal', sx0 + 0.25, F, sz + 0.1, sx1 - 0.25, F + 0.6, sz + 0.4); // kachel
  // spiegel/schilderij boven de schouw
  box('picture', sx0 + 0.05, F + 1.5, sz + 0.01, sx1 - 0.05, F + 2.2, sz + 0.04);
  // inbouwkast naast de deur (wit, met paneeldeurtjes)
  box('whitePaint', -4.5, F, -0.9, -4.0, C - 0.05, -2.5);
  for (const z of [-0.92, -1.72]) box('trim', -4.52, F + 0.1, z - 0.76, -4.5, C - 0.15, z - 0.02);
  solid(-4.5, -0.9, -4.0, -2.5);
  // bank onder een laken, fauteuils, salontafel, omgevallen stoel
  const sheeted = (w, h, d, x, z, rot, seed) => {
    const g = sheetedGeo(w, h, d, seed);
    g.rotateY(rot); g.translate(x, F, z);
    b.add('sheet', g);
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
    solid(x - hw, z - hd, x + hw, z + hd);
  };
  sheeted(2.1, 0.85, 0.9, -7.1, -3.0, Math.PI / 2, 3);
  sheeted(0.85, 0.95, 0.85, -5.0, -1.6, -0.6, 7);
  box('woodDark', -6.2, F, -2.6, -5.4, F + 0.42, -3.6);
  solid(-6.2, -2.6, -5.4, -3.6);
  const rugG = new THREE.PlaneGeometry(2.6, 2.0); rugG.rotateX(-Math.PI / 2); rugG.translate(-5.9, F + 0.005, -3.0);
  b.add('rug', rugG);
  // radiator onder de erker
  for (let i = 0; i < 18; i++) box('whitePaint', -6.5 + i * 0.1, F + 0.15, -0.5, -6.47 + i * 0.1, F + 0.75, -0.42);

  // ---- Eetkamer ----
  // schouw tegen de zijwand
  const wx = R.eet.x0, z0s = -6.45, z1s = -7.55;
  box('marble', wx, F, z0s - 0.18, wx + 0.28, F + 1.15, z0s);
  box('marble', wx, F, z1s, wx + 0.28, F + 1.15, z1s + 0.18);
  box('marble', wx, F + 1.15, z1s - 0.06, wx + 0.34, F + 1.25, z0s + 0.06);
  box('blackMetal', wx, F, z1s + 0.18, wx + 0.1, F + 0.85, z0s - 0.18);
  box('picture', wx, F + 1.45, z1s + 0.1, wx + 0.03, F + 2.15, z0s - 0.1);
  solid(wx, z1s, wx + 0.34, z0s);
  // tafel
  const tx = -6.0, tz = -7.7;
  box('wood', tx - 0.8, F + 0.72, tz - 0.5, tx + 0.8, F + 0.77, tz + 0.5);
  for (const [lx, lz] of [[-0.72, -0.42], [0.72, -0.42], [-0.72, 0.42], [0.72, 0.42]]) box('wood', tx + lx - 0.04, F, tz + lz - 0.04, tx + lx + 0.04, F + 0.72, tz + lz + 0.04);
  solid(tx - 0.8, tz - 0.5, tx + 0.8, tz + 0.5);
  // tafel staat schuin, een kandelaar en papieren erop
  // stoelen: twee rechtop, twee omgevallen
  const chairGeo = () => {
    const parts = [
      new THREE.BoxGeometry(0.44, 0.04, 0.42).translate(0, 0.46, 0),
      new THREE.BoxGeometry(0.44, 0.5, 0.04).translate(0, 0.73, -0.2),
    ];
    for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) parts.push(new THREE.BoxGeometry(0.035, 0.46, 0.035).translate(lx, 0.23, lz));
    for (const [lx] of [[-0.19], [0.19]]) parts.push(new THREE.BoxGeometry(0.035, 0.5, 0.035).translate(lx, 0.73, -0.2));
    return parts;
  };
  const placeChair = (x, z, ry, fallen, key = 'wood') => {
    const m = new THREE.Matrix4();
    const rot = new THREE.Matrix4().makeRotationY(ry);
    const tilt = fallen ? new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, 0.2, 0.48)) : new THREE.Matrix4();
    m.makeTranslation(x, F, z).multiply(rot).multiply(tilt);
    for (const p of chairGeo()) b.add(key, p, m);
    solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
  };
  placeChair(tx - 0.4, tz + 0.75, Math.PI, false);
  placeChair(tx + 0.45, tz - 0.8, 0.1, false);
  placeChair(tx + 1.25, tz + 0.2, -Math.PI / 2 + 0.4, true);
  placeChair(tx + 0.2, tz - 1.4, 0.3, true);
  placeChair(-5.4, -2.0, 2.2, true, 'woodDark'); // ook een in de woonkamer
  // hanglampen met plafondrozet
  for (const [x, z] of [[-5.8, -2.9], [-6.0, -7.7]]) {
    const rose = new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16); rose.translate(x, C - 0.015, z); b.add('trim', rose);
    const cord = new THREE.CylinderGeometry(0.006, 0.006, 0.7, 4); cord.translate(x, C - 0.35, z); b.add('blackMetal', cord);
    const shade = new THREE.CylinderGeometry(0.06, 0.26, 0.2, 14, 1, true); shade.translate(x, C - 0.8, z); b.add('whitePaint', shade);
  }
  // kast tegen de zijwand
  sheeted(1.3, 1.9, 0.55, -5.6, -8.9, 0, 21);

  // ---- Keuken ----
  const kx0 = R.keuken.x0, kx1 = R.keuken.x1;
  const kz0 = -6.7, kz1 = -9.05;
  // aanrecht links (wit kastje + houten blad) en rechts met gasfornuis
  const kzE = -8.6;
  box('whitePaint', kx0, F, kzE, kx0 + 0.6, F + 0.86, kz0);
  box('wood', kx0, F + 0.86, kzE, kx0 + 0.62, F + 0.9, kz0);
  box('whitePaint', kx1 - 0.6, F, kzE, kx1, F + 0.86, kz0 - 0.6);
  box('wood', kx1 - 0.62, F + 0.86, kzE, kx1, F + 0.9, kz0 - 0.6);
  for (let z = kz0; z > kzE + 0.3; z -= 0.6) { box('trim', kx0 + 0.6, F + 0.12, z - 0.58, kx0 + 0.61, F + 0.8, z - 0.02); box('chrome', kx0 + 0.61, F + 0.72, z - 0.35, kx0 + 0.63, F + 0.74, z - 0.25); }
  // bovenkastjes
  box('whitePaint', kx0, F + 1.55, kzE, kx0 + 0.35, F + 2.3, kz0);
  box('whitePaint', kx1 - 0.35, F + 1.55, kzE, kx1, F + 2.3, kz0 - 0.6);
  // tegeltjes achter het aanrecht
  box('tileWhite', kx0, F + 0.9, kzE, kx0 + 0.01, F + 1.55, kz0);
  box('tileWhite', kx1 - 0.01, F + 0.9, kzE, kx1, F + 1.55, kz0 - 0.6);
  // gasfornuis (vier pitten met roosters)
  const gx = kx1 - 0.3, gz = -7.9;
  box('ceramic', gx - 0.3, F, gz - 0.3, gx + 0.3, F + 0.88, gz + 0.3);
  box('blackMetal', gx - 0.28, F + 0.88, gz - 0.28, gx + 0.28, F + 0.9, gz + 0.28);
  for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
    const ring = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10); ring.translate(gx + dx, F + 0.91, gz + dz); b.add('blackMetal', ring);
    box('blackMetal', gx + dx - 0.1, F + 0.93, gz + dz - 0.008, gx + dx + 0.1, F + 0.945, gz + dz + 0.008);
    box('blackMetal', gx + dx - 0.008, F + 0.93, gz + dz - 0.1, gx + dx + 0.008, F + 0.945, gz + dz + 0.1);
  }
  box('blackMetal', gx - 0.3, F + 0.15, gz - 0.25, gx - 0.29, F + 0.7, gz + 0.25); // ovenruit
  for (let i = 0; i < 4; i++) { const k = new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8); k.rotateZ(Math.PI / 2); k.translate(gx - 0.31, F + 0.8, gz - 0.2 + i * 0.13); b.add('blackMetal', k); }
  // spoelbak
  box('chrome', kx0 + 0.12, F + 0.84, -7.2, kx0 + 0.5, F + 0.905, -7.7);
  { const kr = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6); kr.translate(kx0 + 0.08, F + 1.05, -7.45); b.add('chrome', kr); box('chrome', kx0 + 0.08, F + 1.18, -7.46, kx0 + 0.3, F + 1.2, -7.44); }
  solid(kx0, kzE, kx0 + 0.62, kz0); solid(kx1 - 0.62, kzE, kx1, kz0 - 0.6);

  // ---- Slaapkamer groot ----
  // bed met kaal matras (vlekken), nachtkastje, wastafeltje aan de muur, kledingkast
  box('woodDark', -2.65, F, -0.75, -1.05, F + 0.35, -2.72);
  box('mattress', -2.6, F + 0.35, -0.8, -1.1, F + 0.55, -2.68);
  box('woodDark', -2.65, F, -2.72, -1.05, F + 0.95, -2.8);
  solid(-2.65, -0.75, -1.05, -2.8);
  box('ceramic', -3.88, F + 0.75, -1.8, -3.45, F + 0.9, -2.25);
  box('picture', -3.88, F + 1.2, -1.85, -3.86, F + 1.75, -2.2);
  sheeted(1.0, 2.0, 0.6, -3.3, -0.75, 0, 31);
  // ---- Slaapkamer klein ----
  sheeted(0.9, 0.5, 2.0, -2.35, -8.1, 0, 41); // bed onder laken
  box('picture', -1.02, F + 0.05, -6.8, -1.0, F + 2.1, -7.8); // spiegelkast
  for (const [x, z, s] of [[-1.4, -8.5, 0.45], [-1.45, -7.95, 0.35], [-2.55, -6.85, 0.4]]) { box('wood', x - s / 2, F, z - s / 2, x + s / 2, F + s * 0.8, z + s / 2); solid(x - s / 2, z - s / 2, x + s / 2, z + s / 2); } // verhuisdozen

  // ---- Badkamer ----
  // inloopdouche: donkere tegels, glazen wand, regendouche
  box('tileDark', -2.58, F, -10.88, -2.57, C - 0.3, -9.9);
  box('glassClear', -1.95, F, -9.95, -1.94, F + 2.0, -10.9);
  box('chrome', -1.96, F + 2.0, -9.95, -1.93, F + 2.03, -10.9);
  { const p = new THREE.CylinderGeometry(0.01, 0.01, 1.2, 6); p.translate(-2.5, F + 1.5, -10.6); b.add('chrome', p); const h = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 14); h.translate(-2.35, F + 2.1, -10.5); b.add('chrome', h); }
  // wastafelmeubel met spiegel
  box('whitePaint', -1.5, F + 0.35, -10.3, -1.02, F + 0.85, -10.85);
  box('ceramic', -1.52, F + 0.85, -10.28, -1.0, F + 0.92, -10.88);
  box('picture', -1.02, F + 1.2, -10.35, -1.0, F + 1.9, -10.8);
  // cv-ketel aan de muur, met leidingen
  box('ceramic', -1.42, F + 1.75, -9.5, -1.0, F + 2.5, -9.95);
  for (let i = 0; i < 4; i++) { const p = new THREE.CylinderGeometry(0.012, 0.012, 0.8, 6); p.translate(-1.35 + i * 0.08, F + 1.35, -9.72); b.add('chrome', p); }
  solid(-1.5, -10.3, -1.0, -10.9);

  // ---- Toilet met fonteintje ----
  box('ceramic', -1.4, F, -3.55, -1.02, F + 0.42, -3.9);
  box('ceramic', -1.15, F + 0.42, -3.5, -1.02, F + 0.8, -3.95);
  box('ceramic', -2.18, F + 0.8, -3.2, -1.9, F + 0.88, -3.45); // fonteintje
  box('chrome', -2.05, F + 0.88, -3.22, -2.03, F + 1.0, -3.24);

  // ---- Entree: kapstok met een achtergelaten jas, meterkast-deurtje ----
  box('woodDark', -3.87, F + 1.75, -5.6, -3.84, F + 1.85, -6.2);
  {
    const coat = sheetedGeo(0.35, 1.0, 0.18, 51); coat.translate(-3.75, F + 0.8, -5.85);
    const mm = new THREE.Mesh(coat, M.fabric); mm.castShadow = true; scene.add(mm);
  }
  // verspreide papieren en post op de vloer
  for (let i = 0; i < 26; i++) {
    const g = new THREE.PlaneGeometry(0.21, 0.29);
    g.rotateX(-Math.PI / 2); g.rotateY(Math.random() * 6.28);
    const spots = [[-5.5, -3.0, 1.6], [-2.4, -5.6, 0.6], [-6.4, -7.6, 1.4], [-3.4, -2.0, 0.8]];
    const [cx, cz, rr] = spots[i % spots.length];
    g.translate(cx + (Math.random() - 0.5) * rr * 2, F + 0.006 + i * 0.0004, cz + (Math.random() - 0.5) * rr * 1.4);
    b.add('paper', g);
  }
  // schilderijtjes, scheef of op de grond
  box('picture', -7.64, F + 1.4, -1.6, -7.62, F + 2.0, -2.4);
  box('picture', -7.64, F + 1.3, -7.0, -7.62, F + 1.8, -7.5);
  box('picture', -3.2, F, -0.5, -2.6, F + 0.45, -0.46);

  const meshes = b.build(scene);

  // ---- Deuren (tik om te openen of te sluiten) ----
  const knob = M.chrome;
  const doors = [];
  const mk = (hinge, end, swing, angle, style = 'panel', mat = M.doorPaint) => {
    const t = [end[0] - hinge[0], end[1] - hinge[1]];
    const sign = Math.sign(swing[0] * -t[1] + swing[1] * t[0]) || 1;
    const d = new Door({ hinge, end, y: F, height: DOOR_H, wood: mat, glass: M.glassFrost, knob, style, openSign: sign, openAngle: 1.55, angle });
    scene.add(d.pivot);
    doors.push(d);
    return d;
  };
  mk([-4.0, -4.25], [-4.0, -3.4], [1, 0], 0.5); // woonkamer (half open, licht valt in de entree)
  mk([-3.75, -3.0], [-3.0, -3.0], [0, 1], 0); // slaapkamer groot
  mk([-3.8, -6.4], [-3.1, -6.4], [0, -1], 1.2); // keuken (open)
  mk([-2.0, -6.4], [-1.25, -6.4], [0, -1], 0); // slaapkamer klein
  mk([-1.25, -9.25], [-1.95, -9.25], [0, -1], 0, 'glassTop'); // badkamer
  mk([-2.32, -4.05], [-2.32, -3.4], [1, 0], 0, 'glassTop'); // toilet
  mk([-2.32, -4.35], [-2.32, -4.8], [-1, 0], 0); // kast
  const suiteL = mk([-7.0, -5.51], [-6.25, -5.51], [0, -1], 0.9, 'glass');
  const suiteR = mk([-5.5, -5.51], [-6.25, -5.51], [0, -1], 0.2, 'glass');
  void suiteL; void suiteR;

  return { colliders, doors, meshes, M };
}
