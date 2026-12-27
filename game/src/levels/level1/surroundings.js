import * as THREE from 'three';
import { treeGeometry, carGeometry } from './props.js';
import { LeanField } from '../../engine/lean.js';
import { scan, paint, tex, PropSet } from '../../engine/assets.js';

// De omgeving voor de flat: klinkerstraat, bomenstrook, weg langs het kanaal, vangrail,
// kanaal met damwanden, een witte ophaalbrug met groene torens, woonboten en de bebouwing
// aan de overkant (een hoge toren, donkere appartementen, nieuwe rijtjes en een oud blok).
// Alles is naar de sfeer van de referentiefoto's gemaakt, zonder echte namen of nummers.

export const LAYOUT = {
  walk: 2.6, // stoep 0..walk
  street: [2.75, 8.3], // klinkerstraat
  grass: [8.45, 10.35], // bomenstrook
  road: [10.5, 16.4], // asfaltweg
  path: [16.55, 18.8], // stoep langs het water
  quay: 18.8, // rand van de kade
  far: 38.2, // overkant
  bridgeX: -2.5, bridgeW: 6.5,
  waterY: -1.15,
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const LAMP = [9, 5.2, 2.5]; // kleur en felheid van de buitenlampen

// Verlicht raam van de overburen: gordijnen, lamp boven tafel, wand met kast, onscherp zoals van ver
function litWindowTex() {
  return canvasTex(256, 128, (g) => {
    const q = g.createRadialGradient(150, 34, 4, 150, 50, 150);
    q.addColorStop(0, '#ffe2a8'); q.addColorStop(0.25, '#c88a48'); q.addColorStop(1, '#4a2a14');
    g.fillStyle = q; g.fillRect(0, 0, 256, 128);
    g.filter = 'blur(2px)';
    g.fillStyle = 'rgba(40,22,12,0.75)'; g.fillRect(196, 40, 34, 88); g.fillRect(70, 96, 90, 32); g.fillRect(96, 52, 22, 16);
    g.fillStyle = '#fff0cc'; g.beginPath(); g.ellipse(150, 30, 13, 7, 0, 0, 7); g.fill();
    for (const [a, b] of [[0, 44], [220, 256]]) for (let x = a; x < b; x += 6) { g.fillStyle = `rgba(${150 + (x * 7) % 40},${104 + (x * 5) % 30},60,0.92)`; g.fillRect(x, 0, 6, 128); }
    g.filter = 'none';
    g.fillStyle = '#1a1410'; g.fillRect(124, 0, 7, 128); g.fillRect(0, 0, 256, 5); g.fillRect(0, 123, 256, 5); g.fillRect(0, 0, 5, 128); g.fillRect(251, 0, 5, 128);
  });
}

export function buildSurroundings(level, b, scene, colliders) {
  const { M, env } = level;
  const L = LAYOUT;
  const XL = -190, XR = 110;
  const BX = L.bridgeX, BW = L.bridgeW / 2;

  // ---- extra materialen ----
  const mat = {
    asphalt: scan('asphalt', { envMap: env, surf: { dirt: 0.35, wet: true, moss: 0.45 } }),
    grass: scan('grass', { envMap: env, normalScale: 1.6, surf: { dirt: 0.7, floor: -5 } }),
    line: scan('concrete', { envMap: env, color: 0xffffff, surf: { dirt: 1, floor: -5 } }),
    white: paint(0xe6e4dc, { envMap: env, peel: -0.62 }),
    green: scan('greensteel', { envMap: env, roughness: 0.8 }),
    pile: scan('steelrust', { envMap: env, color: 0x6a5c50, surf: { dirt: 1, floor: -1.2 } }),
    hull: new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.6, metalness: 0.3, envMap: env, envMapIntensity: 0.5 }),
    cabinWhite: paint(0xc8c8c4, { envMap: env }),
    cabinWood: scan('planks', { envMap: env, surf: { dirt: 0.8, floor: 0 } }),
    warmWin: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: litWindowTex(), emissiveIntensity: 0.28, roughness: 0.15, envMap: env }),
    redWhite: new THREE.MeshStandardMaterial({ map: canvasTex(64, 8, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8e4dc' : '#b01818'; g.fillRect(i * 8, 0, 8, 8); } }), roughness: 0.5 }),
    redLamp: new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff1a0a, emissiveIntensity: 2.5 }),
    poleLamp: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc890, emissiveIntensity: 0.9 }) /* het felle licht komt van lampGlow */,
  };
  const facade = (name) => { const m = scan(name, { envMap: env, maps: 'da', emissiveMap: tex(name + '_e'), emissive: 0xffffff, emissiveIntensity: 0.3 }); return m; }; // bijna overal is de stroom weg
  mat.facTower = facade('facTower');
  mat.facDark = facade('facDark');
  mat.facRow = facade('facRow');
  mat.facOld = facade('facOld');
  b.material('asphalt', mat.asphalt, { tile: 3, castShadow: false });
  b.material('grass', mat.grass, { tile: 2, castShadow: false });
  b.material('line', mat.line, { castShadow: false });
  b.material('white', mat.white);
  b.material('green', mat.green);
  b.material('pile', mat.pile, { tile: 1.2, castShadow: false });
  b.material('hull', mat.hull);
  b.material('cabinWhite', mat.cabinWhite);
  b.material('cabinWood', mat.cabinWood, { tile: 1 });
  b.material('warmWin', mat.warmWin, { castShadow: false, keepUV: true });
  b.material('redWhite', mat.redWhite, { tile: 1.6 });
  b.material('redLamp', mat.redLamp, { castShadow: false });
  b.material('poleLamp', mat.poleLamp, { castShadow: false });
  b.material('tire', new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.8 }));
  b.material('facTower', mat.facTower, { tile: 12, castShadow: false });
  b.material('facDark', mat.facDark, { tile: 12, castShadow: false });
  b.material('facRow', mat.facRow, { tile: 9, castShadow: false });
  b.material('facOld', mat.facOld, { tile: 10, castShadow: false });

  const box = (k, x0, y0, z0, x1, y1, z1) => b.box(k, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
  const solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  const add = (k, g) => b.add(k, g);

  // ---- geparkeerde auto's ----
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.25, metalness: 1, envMap: env });
  const carMats = { glass: M.glass, dark: M.roofDark, tire: M.tire, rim: chromeMat, lamp: new THREE.MeshStandardMaterial({ color: 0xaab0b4, roughness: 0.08, metalness: 0.6, envMap: env }), tail: new THREE.MeshStandardMaterial({ color: 0x5a0604, roughness: 0.12, envMap: env }), plate: new THREE.MeshStandardMaterial({ color: 0xc8a018, roughness: 0.5 }) };
  const carGeo = [];
  const rust = scan('steelrust', { envMap: env, color: 0xb08a72, roughness: 1, surf: { dirt: 1, floor: 0.2, moss: 0.45 } }), burnt = new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 0.95 });
  // wreck: uitgebrand, zonder ruiten en banden, door de assen gezakt
  function car(cx, z, kind, colour, dir, { wreck = false, ry = null } = {}) {
    const g = (carGeo[kind] ||= carGeometry(kind));
    const grp = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.09, envMap: env });
    for (const [k, geo] of Object.entries(g)) {
      if (wreck && k === 'glass') { // stoelen en stuur in het lege wrak
        for (const [x, z] of [[0.1, -0.36], [0.1, 0.36], [-0.75, 0]]) for (const [w, h, y, o] of [[0.42, 0.1, 0.88, 0], [0.1, 0.52, 1.08, -0.24]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, x < 0 ? 1.2 : 0.46), burnt); m.position.set(x + o, y, z); grp.add(m); }
      }
      if (wreck && (k === 'glass' || k === 'lamp' || k === 'tail')) continue;
      const m = new THREE.Mesh(geo, wreck ? (k === 'paint' ? rust : k === 'plate' ? carMats.plate : burnt) : k === 'paint' ? paint : carMats[k]); m.castShadow = k !== 'glass'; m.receiveShadow = true; grp.add(m); }
    grp.position.set(cx, wreck ? -0.12 : 0, z);
    if (wreck) { grp.rotation.z = 0.025 * dir; grp.rotation.x = 0.03; }
    if (dir < 0) grp.rotation.y = Math.PI;
    if (ry !== null) { grp.rotation.y = ry; for (const t of [-1.5, -0.5, 0.5, 1.5]) colliders.push({ type: 'circle', x: cx + Math.cos(ry) * t, z: z - Math.sin(ry) * t, r: 0.95 }); scene.add(grp); return; }
    scene.add(grp);
    solid(cx - 2.25, z - 0.92, cx + 2.25, z + 0.92);
  }

  // ---- deze kant: stoep, klinkers, gras met bomen, asfalt, stoep, vangrail ----
  box('sidewalk', XL, 0, 0, XR, 0.12, L.walk);
  box('concrete', XL, 0, L.walk, XR, 0.14, L.street[0]);
  box('street', XL, -0.1, L.street[0], XR, 0, L.street[1]);
  box('concrete', XL, 0, L.street[1], XR, 0.14, L.grass[0]);
  box('grass', XL, 0, L.grass[0], XR, 0.1, L.grass[1]);
  box('concrete', XL, 0, L.grass[1], XR, 0.14, L.road[0]);
  box('asphalt', XL, -0.1, L.road[0], XR, 0, L.road[1]);
  // middenstreep (onderbroken) en kantstrepen
  const mid = (L.road[0] + L.road[1]) / 2;
  for (let x = XL; x < XR; x += 6) if (Math.abs(x - BX) > BW + 2) box('line', x, 0, mid - 0.06, x + 3, 0.006, mid + 0.06);
  box('line', XL, 0, L.road[0] + 0.25, XR, 0.006, L.road[0] + 0.35);
  box('concrete', XL, 0, L.road[1], XR, 0.14, L.path[0]);
  box('street', XL, 0, L.path[0], BX - BW, 0.12, L.quay);
  box('street', BX + BW, 0, L.path[0], XR, 0.12, L.quay);
  // damwand langs de kade, met een donkere deklijst
  box('pile', XL, -2.0, L.quay, BX - BW - 1.5, 0.12, L.quay + 0.2);
  box('pile', BX + BW + 1.5, -2.0, L.quay, XR, 0.12, L.quay + 0.2);
  box('hull', XL, 0.08, L.quay - 0.05, XR, 0.16, L.quay + 0.22);
  // vangrail (dubbele golfplaat op paaltjes), onderbroken bij de brug
  for (const [a, c] of [[XL, BX - BW - 0.3], [BX + BW + 0.3, XR]]) {
    for (let x = a; x < c; x += 2) box('metal', x - 0.06, 0.12, L.quay - 0.4, x + 0.06, 0.85, L.quay - 0.3);
    box('metal', a, 0.55, L.quay - 0.5, c, 0.85, L.quay - 0.42);
    box('metal', a, 0.6, L.quay - 0.42, c, 0.8, L.quay - 0.4);
  }
  // water
  const water = new THREE.PlaneGeometry(XR - XL, 80);
  water.rotateX(-Math.PI / 2);
  water.translate((XL + XR) / 2, L.waterY, L.quay + 40);
  add('water', water);

  // ---- bomen in de grasstrook en langs het water ----
  const trees = [];
  for (let x = -120, i = 0; x < 100; x += 9 + ((i * 37) % 5), i++) {
    if (Math.abs(x - BX) < BW + 3) continue;
    trees.push([x, (L.grass[0] + L.grass[1]) / 2, i]);
  }
  trees.push([-138.5, 9.4, 40], [-129.6, 9.4, 43]); // langs de route, tot aan de bus
  level.nearTrees = trees.filter(([x]) => Math.abs(x) < 30).map(([x, z]) => [x, z]);
  // vier boomvormen, telkens anders gedraaid en geschaald (instanties: goedkoop voor de telefoon)
  const forest = [];
  for (const [x, z, i] of trees) {
    forest.push([x, 0.08, z, i * 1.7, 1.12 + (i % 3) * 0.1, i]);
    colliders.push({ type: 'circle', x, z, r: 0.3 });
  }

  // ---- hoge straatlantaarns langs de weg (grijze paal met klein lampkopje) ----
  for (let x = -120, n = 0; x < 100; x += 22, n++) {
    if (Math.abs(x - BX) < BW + 2) continue;
    const works = n % 3 !== 1 || x === -32; // een deel van de lampen is stuk
    const z = L.road[1] + 0.25;
    add('metal', new THREE.CylinderGeometry(0.06, 0.09, 8, 8).translate(x, 4, z));
    add('metal', new THREE.BoxGeometry(0.12, 0.08, 1.2).translate(x, 7.95, z - 0.55));
    add(works ? 'poleLamp' : 'hull', new THREE.BoxGeometry(0.22, 0.04, 0.45).translate(x, 7.89, z - 1.0));
    if (works) level.lamps.push({ p: [x, 7.87, z - 1.0], color: LAMP, size: 0.42 });
    if (works && x < 75) level.bakeLights.push({ p: [x, 7.8, z - 1.0], d: [0, -1, -0.12], c: [105, 78, 50], angle: 1.25, pen: 0.8, g: 0, direct: true });
    colliders.push({ type: 'circle', x, z, r: 0.12 });
  }

  // ================= Ophaalbrug =================
  {
    const z0 = L.path[0], z1 = L.far + 3.5;
    const zLeaf0 = 25.5, zLeaf1 = 33.5; // beweegbaar deel
    const x0 = BX - BW, x1 = BX + BW;
    // dek: asfalt met stoepjes, stalen liggers eronder
    box('asphalt', x0 + 1.2, -0.02, z0, x1 - 1.2, 0.06, z1);
    box('street', x0, -0.02, z0, x0 + 1.2, 0.14, z1);
    box('street', x1 - 1.2, -0.02, z0, x1, 0.14, z1);
    box('line', BX - 0.06, 0.06, z0 + 1, BX + 0.06, 0.066, z1 - 1);
    for (const x of [x0 + 0.4, BX - 1, BX + 1, x1 - 0.4]) box('hull', x - 0.15, -0.75, L.quay, x + 0.15, -0.02, L.far);
    box('hull', x0, -0.12, zLeaf0 - 0.05, x1, -0.02, zLeaf0 + 0.05);
    box('hull', x0, -0.12, zLeaf1 - 0.05, x1, -0.02, zLeaf1 + 0.05);
    // pijlers in het water met houten remmingwerk
    for (const z of [zLeaf0 - 1.2, zLeaf1 + 1.2]) {
      box('concrete', x0 - 0.4, -2.0, z - 0.9, x1 + 0.4, -0.75, z + 0.9);
      for (let x = x0 - 1.6; x <= x1 + 1.6; x += 0.9) if (x < x0 - 0.5 || x > x1 + 0.5) add('pile', new THREE.CylinderGeometry(0.14, 0.14, 2.4, 14).translate(x, -0.6, z));
      for (const sx of [x0 - 1.7, x1 + 1.7]) box('pile', sx - 0.1, -1.6, zLeaf0 - 6, sx + 0.1, 0.1, zLeaf1 + 6);
    }
    // landhoofden
    box('concrete', x0 - 0.5, -2.0, L.quay - 0.2, x1 + 0.5, 0.0, L.quay + 1.4);
    box('concrete', x0 - 0.5, -2.0, L.far - 1.2, x1 + 0.5, 0.0, L.far + 0.2);
    // leuning: wit, met groene staanders
    for (const sx of [x0 + 0.05, x1 - 0.05]) {
      for (let z = z0 + 0.3; z < z1; z += 1.6) box('green', sx - 0.05, 0.14, z - 0.05, sx + 0.05, 1.15, z + 0.05);
      box('white', sx - 0.05, 1.1, z0, sx + 0.05, 1.18, z1);
      box('white', sx - 0.03, 0.55, z0, sx + 0.03, 0.6, z1);
      for (let z = z0 + 0.15; z < z1; z += 0.14) box('white', sx - 0.012, 0.14, z - 0.012, sx + 0.012, 1.1, z + 0.012);
    }
    // twee groene vakwerktorens bij het beweegbare deel
    const zt = zLeaf0 - 0.6, TH = 7.2;
    for (const sx of [x0 - 0.55, x1 + 0.55]) {
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box('green', sx + dx - 0.06, 0, zt + dz - 0.06, sx + dx + 0.06, TH, zt + dz + 0.06);
      for (let y = 0.6; y < TH; y += 1.0) {
        box('green', sx - 0.3, y, zt - 0.33, sx + 0.3, y + 0.06, zt - 0.27);
        box('green', sx - 0.3, y, zt + 0.27, sx + 0.3, y + 0.06, zt + 0.33);
        const d = new THREE.BoxGeometry(0.05, 1.16, 0.05); d.rotateZ(y % 2 < 1 ? 0.55 : -0.55);
        add('green', d.clone().translate(sx, y + 0.5, zt - 0.3));
        add('green', d.clone().translate(sx, y + 0.5, zt + 0.3));
        const e = new THREE.BoxGeometry(0.05, 1.16, 0.05); e.rotateX(y % 2 < 1 ? 0.55 : -0.55);
        add('green', e.clone().translate(sx - 0.3, y + 0.5, zt));
        add('green', e.clone().translate(sx + 0.3, y + 0.5, zt));
      }
      box('concrete', sx - 0.5, -0.1, zt - 0.5, sx + 0.5, 0.25, zt + 0.5);
      solid(sx - 0.45, zt - 0.45, sx + 0.45, zt + 0.45);
    }
    // witte balans (twee liggers boven de torens, met kruisverbanden) en trekstangen naar het brugdek
    const yb = TH + 0.15, zb0 = zt - 6.0, zb1 = zLeaf1 - 0.2;
    for (const sx of [x0 - 0.55, x1 + 0.55]) {
      box('white', sx - 0.12, yb, zb0, sx + 0.12, yb + 0.45, zb1);
      // driehoekige bok op de toren
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.1, 1.6, 0.1); g.rotateX(s * 0.7); g.translate(sx, yb - 0.55, zt + s * 0.5); add('white', g); }
      // trekstang naar het einde van de klep
      box('white', sx - 0.035, 0.15, zb1 - 0.1, sx + 0.035, yb, zb1 - 0.03);
    }
    for (const z of [zb0 + 0.1, zt, zb1 - 0.15]) box('white', x0 - 0.7, yb + 0.1, z - 0.1, x1 + 0.7, yb + 0.4, z + 0.1);
    // vakwerk tussen de liggers boven het dek
    for (let z = zt + 1.0; z < zb1 - 0.5; z += 2.0) {
      const d = new THREE.BoxGeometry(0.08, 0.08, Math.hypot(2, x1 - x0 + 1.1)); d.rotateY(Math.atan2(x1 - x0 + 1.1, 2) * (z % 4 < 2 ? 1 : -1)); d.translate(BX, yb + 0.25, z + 1.0); add('white', d);
    }
    // contragewicht aan de wal-kant
    box('white', x0 - 0.7, yb - 0.8, zb0, x1 + 0.7, yb + 0.45, zb0 + 1.0);
    // slagbomen (rood-wit), dicht, en verkeerslichten met rood licht
    for (const [px, pz, dir] of [[x1 - 0.6, zt - 2.5, -1], [x0 + 0.6, zLeaf1 + 2.5, 1]]) {
      box('white', px - 0.2, 0, pz - 0.2, px + 0.2, 1.1, pz + 0.2);
      const len = BW * 2 - 1.4;
      box('redWhite', dir < 0 ? px - len : px, 0.95, pz - 0.05, dir < 0 ? px : px + len, 1.05, pz + 0.05);
      add('metal', new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6).translate(px + dir * 0.5, 1.6, pz));
      box('hull', px + dir * 0.5 - 0.15, 2.4, pz - 0.12, px + dir * 0.5 + 0.15, 3.1, pz + 0.12);
      for (const y of [2.6, 2.9]) add('redLamp', new THREE.CircleGeometry(0.08, 12).translate(px + dir * 0.5, y, pz + (dir < 0 ? -0.13 : 0.13)).rotateY(0));
      solid(px - 0.25, pz - 0.25, px + 0.25, pz + 0.25);
    }
    // je kunt de brug op tot aan de slagboom
    solid(x0 - 2, zt - 2.45, x1 + 2, L.far + 40);
    solid(x0 - 2, L.quay, x0 + 0.1, zt);
    solid(x1 - 0.1, L.quay, x1 + 2, zt);
    // rood licht dat de omgeving een beetje kleurt
    level.bakeLights.push({ p: [x1 - 0.1, 2.8, zt - 3.0], c: [0.7, 0.015, 0.005], g: 0, direct: true });
  }

  // ---- kademuur aan de overkant en de grond daar ----
  box('pile', XL, -2.0, L.far - 0.2, BX - BW - 1.5, 0.3, L.far);
  box('pile', BX + BW + 1.5, -2.0, L.far - 0.2, XR, 0.3, L.far);
  box('grass', XL, -0.2, L.far, XR, 0.3, L.far + 4);
  box('asphalt', XL, 0.1, L.far + 4, XR, 0.2, L.far + 10);
  box('sidewalk', XL, 0.1, L.far + 10, XR, 0.3, L.far + 14);
  for (let x = -146; x < 100; x += 11) { if (Math.abs(x - BX) < BW + 3) continue; forest.push([x, 0.3, L.far + 2.2, x, 1.15, x + 60]); }

  // ---- woonboten aan de overkant ----
  const boats = [[-126, 17, 1], [-98, 15, 0], [-73, 18, 2], [-44, 16, 0], [-24, 20, 1], [16, 14, 2], [34, 18, 0], [58, 16, 1]];
  for (const [bx, len, kind] of boats) {
    const z = L.far - 2.6, w = 4.0, y0 = L.waterY - 0.3, y1 = L.waterY + 0.9;
    const s = new THREE.Shape();
    s.moveTo(-len / 2, -w / 2); s.lineTo(len / 2 - 2, -w / 2); s.quadraticCurveTo(len / 2, -w / 2, len / 2 + 0.6, 0); s.quadraticCurveTo(len / 2, w / 2, len / 2 - 2, w / 2); s.lineTo(-len / 2, w / 2); s.lineTo(-len / 2, -w / 2);
    const hg = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
    hg.rotateX(-Math.PI / 2); hg.translate(bx, y0, z);
    add('hull', hg);
    const ck = kind === 1 ? 'cabinWood' : 'cabinWhite';
    const cx0 = bx - len / 2 + 1.2, cx1 = bx + len / 2 - 3.0;
    box(ck, cx0, y1, z - w / 2 + 0.35, cx1, y1 + 2.0, z + w / 2 - 0.35);
    box('roofDark', cx0 - 0.15, y1 + 2.0, z - w / 2 + 0.2, cx1 + 0.15, y1 + 2.12, z + w / 2 - 0.2);
    for (let x = cx0 + 0.6; x < cx1 - 0.8; x += 1.6) {
      const lit = (Math.floor(x * 7 + kind) % 5) === 0;
      box(lit ? 'warmWin' : 'glass', x, y1 + 0.8, z - w / 2 + 0.33, x + 0.9, y1 + 1.6, z - w / 2 + 0.34);
    }
    // loopplank naar de kant
    box('wood', bx - 0.5, y1, z + w / 2 - 0.2, bx + 0.5, y1 + 0.06, L.far + 0.3);
    if (kind === 2) box('cabinWood', cx1 + 0.4, y1, z - 0.6, cx1 + 1.6, y1 + 0.9, z + 0.6);
  }

  // ---- bebouwing aan de overkant ----
  const Z = L.far + 15;
  // hoge toren (lichte baksteen met balkons)
  box('facTower', -58, 0, Z + 4, -43, 44, Z + 18);
  box('roofDark', -58.3, 44, Z + 3.7, -42.7, 44.6, Z + 18.3);
  for (let y = 3; y < 44; y += 3) box('concrete', -57, y - 0.15, Z + 3.2, -44, y, Z + 4);
  // donker appartementenblok van 6 lagen, met balkons
  box('facDark', -42, 0, Z + 1, -16, 19, Z + 14);
  box('roofDark', -42.3, 19, Z + 0.7, -15.7, 19.4, Z + 14.3);
  for (let y = 3.2; y < 19; y += 3.2) for (let x = -41; x < -17; x += 4) { box('concrete', x, y - 0.12, Z + 0.2, x + 3, y, Z + 1); box('metal', x, y, Z + 0.2, x + 3, y + 1.0, Z + 0.25); }
  // nieuwe rijtjeshuizen met platte daken
  for (let x = 14; x < 22; x += 6.2) {
    const h = 9 + ((x * 13) % 3);
    box('facRow', x, 0, Z, x + 6, h, Z + 10);
    box('roofDark', x - 0.1, h, Z - 0.1, x + 6.1, h + 0.25, Z + 10.1);
  }
  // oud portiekblok uit de jaren dertig naast de brug, met donker schilddak
  {
    const x0 = -13, x1 = 11, h = 9.5;
    box('facOld', x0, 0, Z - 2, x1, h, Z + 9);
    const roof = new THREE.BufferGeometry();
    const p = [x0, h, Z - 2.3, x1, h, Z - 2.3, x1 - 4, h + 4.5, Z + 3.5, x0 + 4, h + 4.5, Z + 3.5, x0, h, Z + 9.3, x1, h, Z + 9.3];
    const idx = [0, 2, 1, 0, 3, 2, 0, 4, 3, 1, 2, 5, 3, 4, 5, 3, 5, 2];
    roof.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); roof.setIndex(idx); roof.computeVertexNormals();
    add('roofDark', roof);
  }
  // nog wat verder weg: een paar donkere silhouetten tegen de lucht
  for (const [x, w, h, d] of [[66, 14, 14, 12], [-76, 18, 22, 14], [85, 10, 30, 10]]) box('facDark', x, 0, Z + 10, x + w, h, Z + 10 + d);


  // Hoogbouw met galerijen, liftschacht, balkonschotten en troep op het dak: geen kale doos in de verte
  function highrise(x, w, h, z, d, seed) {
    const R = rng(seed), front = z > 20 ? z : z + d, s = z > 20 ? -1 : 1; // galerijen aan de kant van het water
    box('facTower', x, 0, z, x + w, h, z + d);
    for (let y = 3; y < h - 1; y += 3) {
      box('concrete', x, y - 0.18, front, x + w, y, front + s * 1.35);
      for (let q = x; q < x + w - 0.5; q += 3.4) if (R() > 0.12) box(R() < 0.8 ? 'concrete' : 'cabinWhite', q + 0.06, y, front + s * 1.27, Math.min(x + w, q + 3.34), y + 0.95 + (R() < 0.1 ? 0.7 : 0), front + s * 1.35);
      for (let q = x + 3.4; q < x + w - 1; q += 6.8) box('concrete', q - 0.07, y, front, q + 0.07, y + 2.82, front + s * 1.3);
      for (const e of [x - 0.06, x + w - 0.02]) box('concrete', e, y - 0.14, z, e + 0.08, y + 0.1, z + d); // vloerranden in de kopgevel
    }
    for (const e of [x - 0.12, x + w - 0.2]) for (const q of [z, z + d - 0.4]) box('concrete', e, 0, q, e + 0.32, h, q + 0.4);
    // trappenhuis en lift steken boven het dak uit
    const lx = x + w * (0.25 + R() * 0.4);
    box('facDark', lx, 0, front + s * 0.02, lx + 3.2, h + 3.2, front + s * 1.9); box('roofDark', lx - 0.1, h + 3.2, front - s * 0.2, lx + 3.3, h + 3.45, front + s * 2);
    box('concrete', x - 0.25, h, z - 0.25, x + w + 0.25, h + 0.55, z + d + 0.25); box('roofDark', x, h + 0.5, z, x + w, h + 0.6, z + d);
    for (let i = 0; i < 5; i++) { const q = x + 1 + R() * (w - 4), y = 0.6 + R() * 1.5; box(i % 2 ? 'concrete' : 'roofDark', q, h + 0.5, z + 2 + R() * (d - 6), q + 0.8 + R() * 2, h + 0.5 + y, z + d - 2); }
    for (let i = 0; i < 3; i++) add('metal', new THREE.CylinderGeometry(0.04, 0.06, 5 + R() * 4, 5).translate(lx + 0.5 + i, h + 5.4, front - s));
  }

  // ================= Links: nieuwbouwrij met rode uitkragende balkons =================
  {
    const x0 = -80, x1 = -9.6, zf = -0.3, h = 12.4;
    mat.redBalc = scan('concrete', { envMap: env, color: 0xb04a38, roughness: 0.8 });
    mat.facNew = facade('facNew');
    b.material('redBalc', mat.redBalc);
    b.material('facNew', mat.facNew, { tile: 12.4, castShadow: false });
    box('facNew', x0, 0, zf - 11, x1, h, zf);
    box('roofDark', x0 - 0.1, h, zf - 11.1, x1 + 0.1, h + 0.3, zf + 0.1);
    box('plinth', x0, 0, zf - 0.02, x1, 0.6, zf + 0.04);
    // rode balkons op de bovenste twee lagen, en Franse balkons eronder
    for (let x = x1 - 2.4; x > x0 + 2; x -= 5.0) {
      for (const y of [6.3, 9.4]) {
        box('redBalc', x - 1.4, y - 0.25, zf, x + 1.4, y, zf + 1.4);
        box('redBalc', x - 1.4, y - 0.25, zf, x - 1.35, y + 1.0, zf + 1.4);
        box('redBalc', x + 1.35, y - 0.25, zf, x + 1.4, y + 1.0, zf + 1.4);
        box('metal', x - 1.35, y + 0.95, zf + 1.36, x + 1.35, y + 1.0, zf + 1.4);
        for (let k = -1.3; k <= 1.3; k += 0.12) box('metal', x + k - 0.01, y, zf + 1.37, x + k + 0.01, y + 0.95, zf + 1.39);
      }
      box('metal', x - 0.9, 3.2, zf, x + 0.9, 3.25, zf + 0.15);
      for (let k = -0.85; k <= 0.85; k += 0.12) box('metal', x + k - 0.01, 3.25, zf + 0.12, x + k + 0.01, 4.1, zf + 0.14);
      box('metal', x - 0.9, 4.1, zf + 0.1, x + 0.9, 4.15, zf + 0.16);
      // voordeurtje met lampje
      box('cabinWhite', x + 1.8, 0.1, zf - 0.05, x + 2.6, 2.3, zf + 0.02);
      if (Math.round(x) % 3 === 0) { add('poleLamp', new THREE.BoxGeometry(0.12, 0.2, 0.06).translate(x + 2.2, 2.55, zf + 0.05)); level.lamps.push({ p: [x + 2.2, 2.55, zf + 0.05], color: LAMP, size: 0.24 }); }
    }
    // zwart hekje langs de voortuintjes
    for (let x = x0; x < x1; x += 0.15) box('metal', x - 0.012, 0.12, 0.55, x + 0.012, 0.95, 0.58);
    box('metal', x0, 0.9, 0.54, x1, 0.95, 0.59);
    box('grass', x0, 0.08, zf, x1, 0.14, 0.55);
    // geparkeerde auto's op de klinkerstraat
    [[-15, 1, 0x23262b, 1, true], [-31, 0, 0x4a1512, -1], [-43, 1, 0x8d9092, 1, true], [-55, 0, 0x1c2a38, 1], [-68.5, 1, 0x3b1d1a, -1, true], [-104.5, 0, 0x2a3136, 1, true], [-135.5, 1, 0x5c6468, 1]].forEach(([cx, kind, col, dir, wreck]) => car(cx, L.street[0] + 1.0, kind, col, dir, { wreck }));
    // dwars over de weg blijven staan
    car(5.5, 13.2, 0, 0, 1, { wreck: true, ry: 0.7 });
    car(-16.5, 14.4, 1, 0x59646a, 1, { ry: 2.6 });
    car(-74.5, 13.6, 0, 0, 1, { wreck: true, ry: 2.2 });
    car(-133, 13.9, 0, 0x20313f, 1, { ry: 0.35 });
    car(-49, 12.8, 1, 0, 1, { wreck: true, ry: 1.1 });
    solid(-25.7, L.street[0] + 0.1, -21.3, L.street[0] + 1.95); // auto onder een hoes (model in buildStreetProps)
    // fietsenrek bij de bomenstrook
    for (let k = 0; k < 6; k++) add('metal', new THREE.TorusGeometry(0.35, 0.02, 4, 10, Math.PI).translate(-19 + k * 0.5, 0.12, L.grass[0] - 0.05));
    // hoge torens in de verte: aan het eind van de straat en aan de overkant
    for (const t of [[-178, 18, 44, -34, 16, 1], [-116, 14, 35, 74, 14, 2], [-146, 22, 29, 60, 16, 3], [-198, 14, 24, 1, 17, 5], [-214, 18, 17, 22, 20, 6]]) highrise(...t);
    // overkant langs de route: oud blok met schilddak, galerijflat, rijtje
    const zf2 = L.far + 14.5;
    for (const [a, c, h, k] of [[-186, -152, 10, 'facRow'], [-137, -117, 9.5, 'facOld'], [-81, -62, 9, 'facRow']]) {
      box(k, a, 0, zf2, c, h, zf2 + 10);
      const roof = new THREE.BufferGeometry(), p = [a - 0.3, h, zf2 - 0.4, c + 0.3, h, zf2 - 0.4, c - 4, h + 4.2, zf2 + 5, a + 4, h + 4.2, zf2 + 5, a - 0.3, h, zf2 + 10.4, c + 0.3, h, zf2 + 10.4];
      roof.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); roof.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 1, 2, 5, 3, 4, 5, 3, 5, 2]); roof.computeVertexNormals(); add('roofDark', roof);
      for (let x = a + 3; x < c - 2; x += 5.5) { box('facOld', x, h + 2, zf2 + 4.4, x + 0.7, h + 5.3, zf2 + 5.2); box('concrete', x - 0.05, h + 5.3, zf2 + 4.35, x + 0.75, h + 5.4, zf2 + 5.25); }
    }
    highrise(-112, 27, 15, zf2 + 1, 11, 4);
  }


  // ================= Rechts: einde van de straat =================
  {
    // rood-roestbruine kubusvormige nieuwbouw aan het eind van de straat
    mat.facRust = facade('facRust');
    mat.facRed = facade('facRed');
    b.material('facRust', mat.facRust, { tile: 9, castShadow: false });
    b.material('facRed', mat.facRed, { tile: 16, castShadow: false });
    const blocks = [[50, -10, 59, 0.2, 9.2], [59.6, -8, 66, 1.5, 7.4], [66.6, -9, 76, -0.5, 10.5]];
    for (const [x0, z0, x1, z1, h] of blocks) {
      box('facRust', x0, 0, z0, x1, h, z1);
      box('roofDark', x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.3, z1 + 0.1);
      // ingesneden loggia's: donkere vlakken met witte randen en glazen balustrade
      for (let y = 3.0; y < h - 1; y += 3.0) for (let x = x0 + 0.8; x < x1 - 2.5; x += 4.2) {
        box('roofDark', x, y, z1 - 0.02, x + 2.6, y + 2.3, z1 + 0.02);
        box('white', x - 0.1, y - 0.12, z1, x + 2.7, y, z1 + 0.35);
        box('glass', x, y, z1 + 0.3, x + 2.6, y + 1.0, z1 + 0.33);
      }
    }
    // hoog smal donkerrood blok dat de straat afsluit
    box('facRed', 69, 0, 2.5, 74.5, 15.5, 8.8);
    box('roofDark', 68.9, 15.5, 2.4, 74.6, 15.8, 8.9);
    box('roofDark', 68.4, 10.5, 2.0, 75.0, 13.5, 2.5);
    box('glass', 68.5, 10.8, 2.0, 74.9, 13.2, 2.05);
    // flat loopt door tot de hoek; daar een dichte kopgevel met regenpijp
    box('metal', 44.55, 0, 0.0, 44.7, 9.5, 0.15);
    // bouwhekken dwars over de straat, met knipperlichtjes
    const fence = (xa, za, xb, zb) => {
      const len = Math.hypot(xb - xa, zb - za), ang = Math.atan2(zb - za, xb - xa);
      for (let t = 0; t < len - 0.1; t += 2.0) {
        const cx = xa + Math.cos(ang) * (t + 1), cz = za + Math.sin(ang) * (t + 1);
        for (const y of [0.45, 0.9]) add('redWhite', new THREE.BoxGeometry(1.9, 0.18, 0.04).rotateY(-ang).translate(cx, y, cz));
        for (const s of [-0.9, 0.9]) {
          const px = cx + Math.cos(ang) * s, pz = cz + Math.sin(ang) * s;
          add('metal', new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5).translate(px, 0.5, pz));
          add('tire', new THREE.BoxGeometry(0.5, 0.12, 0.25).rotateY(-ang).translate(px, 0.06, pz));
        }
        if (Math.floor(t / 2) % 2 === 0) add('redLamp', new THREE.SphereGeometry(0.06, 6, 4).translate(cx, 1.08, cz));
      }
      solid(Math.min(xa, xb) - 0.15, Math.min(za, zb) - 0.15, Math.max(xa, xb) + 0.15, Math.max(za, zb) + 0.15);
    };
    fence(51, 2.2, 51, L.street[1]);
    // bouwlamp die de hekken en de gevels aan het eind van de straat aanlicht
    { level.bakeLights.push({ p: [49.5, 4.3, 4.1], c: [40, 24, 11], g: 0, direct: true }); add('poleLamp', new THREE.BoxGeometry(0.3, 0.2, 0.2).translate(49.5, 4.5, 4.5)); level.lamps.push({ p: [49.5, 4.5, 4.5], color: LAMP, size: 0.42 }); add('metal', new THREE.CylinderGeometry(0.04, 0.04, 4.4, 6).translate(49.5, 2.2, 4.7)); }
    fence(54, 1.0, 58, 1.8);
    fence(58.5, 2.0, 62, 4.5);
    // waarschuwingsbord "werk in uitvoering" op de bomenstrook
    {
      const sx = 46.5, sz = L.street[1] + 0.4;
      add('metal', new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6).translate(sx, 1.1, sz));
      const tri = new THREE.CircleGeometry(0.42, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(sx - 0.03, 2.35, sz);
      add('redLamp', tri);
      add('white', new THREE.CircleGeometry(0.3, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(sx - 0.05, 2.33, sz));
      add('roofDark', new THREE.BoxGeometry(0.02, 0.2, 0.08).translate(sx - 0.06, 2.3, sz));
      colliders.push({ type: 'circle', x: sx, z: sz, r: 0.1 });
    }
    // geparkeerde auto's vlak voor de bouwhekken
    car(47.5, L.street[0] + 1.0, 0, 0x1e2f4a, -1);
    car(42.3, L.street[0] + 1.0, 1, 0x35393d, -1);
    car(17.5, L.street[0] + 1.0, 1, 0x5b1a16, -1, { wreck: true });
    // zwart-wit paaltje en rood-wit hek bij de vangrail, vlak rechts van de flat
    {
      const px = 5.5, pz = L.street[1] + 0.6;
      for (let k = 0; k < 6; k++) add(k % 2 ? 'white' : 'roofDark', new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).translate(px, 0.25 + k * 0.3, pz));
      add('roofDark', new THREE.BoxGeometry(0.22, 0.4, 0.18).translate(px, 2.1, pz));
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.1 });
      fence(7.5, L.grass[1] - 0.3, 9.6, L.grass[1] - 0.2);
      // schakelkast (model in buildStreetProps)
      solid(11.0, L.grass[1] - 0.75, 12.0, L.grass[1] - 0.2);
    }
    // laag jaren-zestig blok van vier lagen met doorlopende balkons, aan de overkant
    {
      const x0 = 22, x1 = 72, z0 = L.far + 16, h = 12;
      mat.fac60 = facade('fac60');
      b.material('fac60', mat.fac60, { tile: 12, castShadow: false });
      box('fac60', x0, 0, z0, x1, h, z0 + 11);
      box('roofDark', x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.35, z0 + 11.2);
      for (let y = 3; y < h; y += 3) {
        box('concrete', x0, y - 0.2, z0 - 1.3, x1, y, z0);
        box('white', x0, y, z0 - 1.32, x1, y + 0.9, z0 - 1.25);
        for (let x = x0 + 4; x < x1; x += 4.2) box('concrete', x, y, z0 - 1.3, x + 0.15, y + 2.8, z0);
      }
    }
  }


  // ================= Achterkant: tuinen en de rij huizen die je vanaf het balkon ziet =================
  {
    const zr = -29; // voorgevel van de overburen aan de achterkant (kijkt naar +z)
    box('grass', -90, -0.05, zr + 0.5, 70, 0.02, -8.9);
    // schuttingen tussen de tuinen en schuurtjes achterin
    for (let x = -40; x <= 60; x += 6) {
      box('cabinWood', x - 0.03, 0, -21, x + 0.03, 1.8, -9.2);
      if ((x / 6) % 2 === 0) { box('cabinWood', x + 0.6, 0, -20.6, x + 3.2, 2.2, -18.4); box('roofDark', x + 0.5, 2.2, -20.7, x + 3.3, 2.3, -18.3); }
    }
    box('cabinWood', -40, 0, -21.05, 60, 1.9, -20.95);
    // de overburen hebben ook tuinen tot aan die schutting
    for (let x = -37; x < 60; x += 6) box('cabinWood', x - 0.03, 0, zr, x + 0.03, 1.8, -21);
    // kale bomen in de tuinen
    // een paar buitenlampen bij de overburen werpen wat licht op hun achtergevel en de tuinen
    for (const x of [-22, 2, 26]) level.bakeLights.push({ p: [x, 2.4, zr + 1.0], c: [16, 9.6, 4.6], g: 0, direct: true });
    for (const x of [-22, -6, 9, 23, 41]) forest.push([x, 0, -16 - (x % 3), x, 0.95, x + 50]);
    // rij van drie lagen: rode baksteen, witte kozijnen, betonnen balkonbanden, leien dak met dakkapellen
    mat.facBack = facade('facBack'); mat.facBack.emissiveIntensity = 0.15;
    b.material('facBack', mat.facBack, { tile: 9, castShadow: false });
    b.material('slate', scan('roof', { envMap: env, side: THREE.DoubleSide }), { tile: 1.6 });
    for (let x0 = -40, k = 0; x0 < 60; x0 += 12, k++) {
      const x1 = x0 + 12, h = 9;
      box('facBack', x0, 0, zr - 10, x1, h, zr);
      // betonnen balkonbanden met witte borstwering op de eerste en tweede verdieping
      for (const y of [3.0, 6.0]) {
        box('concrete', x0, y - 0.18, zr, x1, y, zr + 1.2);
        box('white', x0, y, zr + 1.15, x1, y + 0.9, zr + 1.2);
        box('cabinWhite', x0 + 0.05, y, zr + 0.02, x0 + 0.2, y + 2.6, zr + 1.15);
      }
      if (k % 3 === 1) {
        // opgetopt: witte bovenverdieping met grote ramen in plaats van een kap
        box('cabinWhite', x0, h, zr - 9, x1, h + 3, zr - 0.5);
        for (let x = x0 + 1; x < x1 - 1; x += 2.6) box(Math.abs(Math.sin(x * 12.9) * 437.5) % 1 < 0.1 ? 'warmWin' : 'glass', x, h + 0.6, zr - 0.52, x + 1.4, h + 2.4, zr - 0.49);
        box('roofDark', x0 - 0.1, h + 3, zr - 9.1, x1 + 0.1, h + 3.2, zr - 0.4);
      } else {
        // leien schilddak met een paar dakkapellen
        const roof = new THREE.BufferGeometry();
        const p = [x0, h, zr + 0.3, x1, h, zr + 0.3, x1, h + 4, zr - 5, x0, h + 4, zr - 5, x0, h, zr - 10.3, x1, h, zr - 10.3];
        roof.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); roof.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 0, 3, 4, 1, 5, 2]); roof.computeVertexNormals();
        add('slate', roof);
        for (let x = x0 + 1.5; x < x1 - 2; x += 4) {
          box('cabinWhite', x, h + 0.6, zr - 1.4, x + 2.2, h + 2.0, zr - 0.6);
          box('roofDark', x - 0.1, h + 2.0, zr - 1.5, x + 2.3, h + 2.15, zr - 0.5);
          box(Math.abs(Math.sin(x * 7.3) * 437.5) % 1 < 0.16 ? 'warmWin' : 'glass', x + 0.2, h + 0.8, zr - 0.59, x + 2.0, h + 1.8, zr - 0.57);
        }
      }
      // buitenlampje naast de tuindeur
      add('poleLamp', new THREE.BoxGeometry(0.15, 0.22, 0.1).translate(x0 + 6, 2.2, zr + 0.06)); level.lamps.push({ p: [x0 + 6, 2.2, zr + 0.06], color: LAMP, size: 0.26 });
      // schoorsteentje
      box('facOld', x0 + 3, h + 2, zr - 6, x0 + 3.6, h + 5.2, zr - 5.4);
    }
  }

  {
    // vijf soorten bomen; verder weg vallen de dunste takjes weg
    const kinds = [1, 2, 3].map((k) => [0, 1, 2].map((d) => treeGeometry(k * 7919 + 13, 1, d))).concat([4, 5].map((k) => [0, 1, 2].map((d) => treeGeometry(k * 7919 + 13, 0.35, Math.min(d, 1)))));
    const items = [], Y = new THREE.Vector3(0, 1, 0);
    for (const [x, y, z, ry, sc, i] of forest) {
      const close = x < 26 && z > 0 && z < 20, k = Math.abs(Math.round(i));
      items.push({ k: close ? k % 3 : 3 + (k % 2), m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), new THREE.Vector3(sc, sc * (1 + (k % 4) * 0.03), sc)), r: 7, h: 4.5 });
    }
    // omgewaaide boom, half over de weg
    items.push({ k: 1, m: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.46, 0.35, 0, 'YXZ')).scale(new THREE.Vector3(1.1, 1.15, 1.1)).setPosition(9.4, 0.32, 9.2), r: 11, h: 0.5 });
    for (let t = 0; t < 7; t += 0.5) colliders.push({ type: 'circle', x: 9.4 + Math.sin(0.35) * t, z: 9.2 + Math.cos(0.35) * t, r: 0.3 });
    level.trees = new LeanField(scene, { kinds, dist: [11, 26, 95], items, material: M.bark, cast: true });
  }

  // ---- grenzen van het speelveld ----
  solid(XL, L.quay - 0.3, BX - BW - 0.2, 200);
  solid(BX + BW + 0.2, L.quay - 0.3, XR, 200);
}


// Gescande spullen op straat en in het portiek: auto onder een hoes, schakelkast, vuilnis, onkruid
// tussen de tegels, takken onder de bomen, putdeksels.
export function buildStreetProps(level, parent, colliders) {
  const L = LAYOUT, ps = new PropSet();
  const at = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
  const solid = (x, z, r) => colliders.push({ type: 'circle', x, z, r });
  const P = Math.PI;
  ps.add('covered_car', at(-23.5, 0, L.street[0] + 1.0, P / 2));
  ps.add('covered_car', at(27.5, 0, L.street[0] + 1.0, -P / 2)); colliders.push({ type: 'box', minX: 25.2, maxX: 29.8, minZ: L.street[0] + 0.05, maxZ: L.street[0] + 1.95 });
  ps.add('utility_box_02', at(11.5, 0.1, L.grass[1] - 0.45, P));
  ps.add('metal_trash_can', at(3.35, 0.12, 0.45, 0.4), { center: true, only: /can_rust$|can_rust |handle/, }); solid(3.35, 0.45, 0.3);
  // vuilniszakken bij de lantaarn en tegen de gevel
  for (const [x, z, r, s] of [[-5.75, 2.15, 0.3, 1], [-5.3, 2.3, 2.1, 0.85], [4.15, 0.5, 1.2, 1.05], [9.4, 0.45, 2.6, 0.95], [9.9, 0.6, 0.6, 0.8]]) { ps.add('trashbag', at(x, 0.12, z, r, s)); solid(x, z, 0.25); }
  ps.add('plastic_crate_02', at(9.0, 0.12, 0.95, 0.5));
  ps.add('old_tyre', at(-9.35, 0.42, 1.0, 0.2));
  for (const x of [-9.2, 6.8, 18]) ps.add('water_manhole_cover', at(x, -0.045, 6.4, x));
  // onkruid langs de plint, tussen stoep en stoeprand en bij de bomen
  const W = ['a', 'b', 'c', 'd', 'e'], N = ['medium_a', 'medium_b', 'small_a', 'small_b', 'tall_a', 'tall_b'];
  let k = 5; const R = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const x = -9 + R() * 30; if (Math.abs(x) < 1.4) continue;
    const front = x < -5.4 ? 0.7 : 0.05, line = i % 3;
    const z = line === 0 ? front + 0.05 : line === 1 ? L.walk - 0.03 : L.street[1] + 0.06;
    ps.add('weed_plant_02', at(x, line === 0 ? 0.12 : 0.13, z, R() * 6, 0.8 + R()), { center: true, only: new RegExp(`02_${W[i % 5]}_`) });
  }
  for (let i = 0; i < 8; i++) { const x = -20 + R() * 40; if (Math.abs(x + 2.5) < 4) continue; ps.add('nettle_plant', at(x, 0.08, L.grass[0] + 0.15 + R() * 1.6, R() * 6, 1.4 + R() * 1.6), { center: true, only: new RegExp(`plant_${N[i % 6]}_`) }); }
  for (let i = 0; i < 9; i++) ps.add('dry_branches_medium_01', at(-18 + i * 4.3 + R(), 0.1, L.grass[0] + 0.4 + R() * 1.1, R() * 6, 0.6 + R() * 0.5), { center: true, only: new RegExp(`01_${'abc'[i % 3]}`) });
  for (const [x, z] of [[14.6, 9.4]]) ps.add('shrub_04', at(x, 0.08, z, x, 3.2), { center: true });
  for (const [x, z, s] of [[-3.0, 0.3, 0.9], [1.5, 0.55, 0.8], [7.7, 0.6, 1.1], [-9.4, 0.5, 1]]) ps.add('fern_02', at(x, 0.11, z, x * 3, s), { center: true, only: new RegExp(`02_${'abcd'[Math.floor(R() * 4)]}\\b`) });
  ps.add('dead_tree_trunk_02', at(-13.5, -0.05, 9.4, 0.2, 0.7)); for (const d of [-1, 0, 1]) solid(-13.5 + d, 9.4, 0.5);
  ps.add('concrete_road_barrier_02', at(12.5, 0, 12.2, 0.5)); solid(12.5, 12.2, 0.7);
  ps.add('concrete_road_barrier_02', at(51.8, 0, 4.2, P / 2));
  for (const m of ps.build(parent, { env: level.env })) level.outdoorProps = (level.outdoorProps || []).concat(m);
}
