import * as THREE from 'three';
import { treeGeometry } from './props.js';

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

// Gevel met ramen in een raster; een paar ramen branden (lichtkaart apart)
function windowTextures(cols, rows, seed, { lit = 0.12, balcony = false } = {}) {
  const R = rng(seed);
  const pattern = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pattern.push(R() < lit ? 0.4 + R() * 0.6 : 0);
  const W = 256, H = 256, cw = W / cols, ch = H / rows;
  const draw = (emit) => (g) => {
    g.fillStyle = emit ? '#000' : '#9a9a9a'; g.fillRect(0, 0, W, H);
    if (!emit) for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.15})`; g.fillRect(R() * W, R() * H, 3, 1.5); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * cw + cw * 0.2, y = j * ch + ch * 0.18, w = cw * 0.6, h = ch * 0.62;
      const l = pattern[j * cols + i];
      if (emit) {
        if (l > 0) { g.fillStyle = `rgba(255,${150 + l * 60},${70 + l * 40},${l})`; g.fillRect(x, y, w, h); }
      } else {
        g.fillStyle = l > 0 ? '#3a2a1a' : '#101216'; g.fillRect(x, y, w, h);
        g.fillStyle = '#c8c4bc'; g.fillRect(x - 1, y - 1, w + 2, 2); g.fillRect(x - 1, y + h - 1, w + 2, 2); g.fillRect(x + w / 2 - 1, y, 2, h);
        if (balcony) { g.fillStyle = '#2a2a2a'; g.fillRect(i * cw + 2, y + h * 0.62, cw - 4, h * 0.42); }
      }
    }
  };
  return { map: canvasTex(W, H, draw(false)), emissiveMap: canvasTex(W, H, draw(true)) };
}

export function buildSurroundings(level, b, scene, colliders) {
  const { M, env } = level;
  const L = LAYOUT;
  const XL = -160, XR = 110;
  const BX = L.bridgeX, BW = L.bridgeW / 2;

  // ---- extra materialen ----
  const mat = {
    asphalt: new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, w, h); const R = rng(2); for (let i = 0; i < 9000; i++) { const v = 30 + R() * 50; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(R() * w, R() * h, 1.5, 1.5); } }), color: 0x8a8a8a, roughness: 0.35, envMap: env, envMapIntensity: 0.8 }),
    grass: new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2a3018'; g.fillRect(0, 0, w, h); const R = rng(3); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${60 + R() * 60},${70 + R() * 50},${20 + R() * 20},0.5)`; g.fillRect(R() * w, R() * h, 1, 3); } }), roughness: 1 }),
    line: new THREE.MeshStandardMaterial({ color: 0xb8b8b0, roughness: 0.6 }),
    white: new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.4, metalness: 0.2, envMap: env, envMapIntensity: 0.4 }),
    green: new THREE.MeshStandardMaterial({ color: 0x1c3a2c, roughness: 0.5, metalness: 0.4, envMap: env, envMapIntensity: 0.4 }),
    pile: new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1c1a16' : '#2a261e'; g.fillRect(i * 8, 0, 8, h); } }), roughness: 0.8 }),
    hull: new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.6, metalness: 0.3, envMap: env, envMapIntensity: 0.5 }),
    cabinWhite: new THREE.MeshStandardMaterial({ color: 0xb8b8b0, roughness: 0.5 }),
    cabinWood: new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.8 }),
    warmWin: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffa858, emissiveIntensity: 0.9 }),
    redWhite: new THREE.MeshStandardMaterial({ map: canvasTex(64, 8, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8e4dc' : '#b01818'; g.fillRect(i * 8, 0, 8, 8); } }), roughness: 0.5 }),
    redLamp: new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff1a0a, emissiveIntensity: 2.5 }),
    poleLamp: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc890, emissiveIntensity: 1.6 }),
  };
  const facade = (cols, rows, seed, color, opts) => {
    const t = windowTextures(cols, rows, seed, opts);
    return new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.2, color, roughness: 0.85 });
  };
  mat.facTower = facade(4, 4, 11, 0xc8a878, { lit: 0.14, balcony: true });
  mat.facDark = facade(4, 4, 12, 0x4a3a34, { lit: 0.1, balcony: true });
  mat.facRow = facade(4, 3, 13, 0x8a4030, { lit: 0.12 });
  mat.facOld = facade(4, 3, 14, 0x9a4a38, { lit: 0.08 });
  b.material('asphalt', mat.asphalt, { tile: 4, castShadow: false });
  b.material('grass', mat.grass, { tile: 2, castShadow: false });
  b.material('line', mat.line, { castShadow: false });
  b.material('white', mat.white);
  b.material('green', mat.green);
  b.material('pile', mat.pile, { tile: 1.2, castShadow: false });
  b.material('hull', mat.hull);
  b.material('cabinWhite', mat.cabinWhite);
  b.material('cabinWood', mat.cabinWood, { tile: 1 });
  b.material('warmWin', mat.warmWin, { castShadow: false });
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
  for (const [x, z, i] of trees) {
    const t = new THREE.Mesh(treeGeometry(i * 7919 + 13), M.bark);
    t.position.set(x, 0.1, z);
    t.rotation.y = i * 1.7;
    t.scale.setScalar(1.25 + (i % 3) * 0.12);
    scene.add(t);
    colliders.push({ type: 'circle', x, z, r: 0.3 });
  }

  // ---- hoge straatlantaarns langs de weg (grijze paal met klein lampkopje) ----
  for (let x = -120; x < 100; x += 22) {
    if (Math.abs(x - BX) < BW + 2) continue;
    const z = L.road[1] + 0.25;
    add('metal', new THREE.CylinderGeometry(0.06, 0.09, 8, 8).translate(x, 4, z));
    add('metal', new THREE.BoxGeometry(0.12, 0.08, 1.2).translate(x, 7.95, z - 0.55));
    add('poleLamp', new THREE.BoxGeometry(0.22, 0.04, 0.45).translate(x, 7.89, z - 1.0));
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
      for (let x = x0 - 1.6; x <= x1 + 1.6; x += 0.9) if (x < x0 - 0.5 || x > x1 + 0.5) add('pile', new THREE.CylinderGeometry(0.14, 0.14, 2.4, 8).translate(x, -0.6, z));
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
    const red = new THREE.PointLight(0xff2010, 2.5, 9, 2);
    red.position.set(x1 - 0.1, 2.8, zt - 3.0);
    scene.add(red);
    level.bridgeRedLight = red;
  }

  // ---- kademuur aan de overkant en de grond daar ----
  box('pile', XL, -2.0, L.far - 0.2, BX - BW - 1.5, 0.3, L.far);
  box('pile', BX + BW + 1.5, -2.0, L.far - 0.2, XR, 0.3, L.far);
  box('grass', XL, -0.2, L.far, XR, 0.3, L.far + 4);
  box('asphalt', XL, 0.1, L.far + 4, XR, 0.2, L.far + 10);
  box('sidewalk', XL, 0.1, L.far + 10, XR, 0.3, L.far + 14);
  for (let x = -58; x < 100; x += 11) { if (Math.abs(x - BX) < BW + 3) continue; const t = new THREE.Mesh(treeGeometry(x * 31 + 7), M.bark); t.position.set(x, 0.3, L.far + 2.2); t.rotation.y = x; t.scale.setScalar(1.3); scene.add(t); }

  // ---- woonboten aan de overkant ----
  const boats = [[-44, 16, 0], [-24, 20, 1], [16, 14, 2], [34, 18, 0], [58, 16, 1]];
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


  // ================= Links: nieuwbouwrij met rode uitkragende balkons =================
  {
    const x0 = -80, x1 = -9.6, zf = -0.3, h = 12.4;
    mat.redBalc = new THREE.MeshStandardMaterial({ color: 0x9a2a1c, roughness: 0.6 });
    mat.facNew = facade(5, 4, 15, 0x9a4632, { lit: 0.1 });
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
      add('poleLamp', new THREE.BoxGeometry(0.12, 0.2, 0.06).translate(x + 2.2, 2.55, zf + 0.05));
    }
    // zwart hekje langs de voortuintjes
    for (let x = x0; x < x1; x += 0.15) box('metal', x - 0.012, 0.12, 0.55, x + 0.012, 0.95, 0.58);
    box('metal', x0, 0.9, 0.54, x1, 0.95, 0.59);
    box('grass', x0, 0.08, zf, x1, 0.14, 0.55);
    // geparkeerde auto's op de klinkerstraat
    const carCols = [0x1a1c20, 0x3a3e44, 0x5a1a18, 0xb8b8b0, 0x22303a];
    [-15, -23.5, -31, -43, -55].forEach((cx, i) => {
      const key = 'car' + i;
      b.material(key, new THREE.MeshStandardMaterial({ color: carCols[i], roughness: 0.3, metalness: 0.6, envMap: env, envMapIntensity: 0.8 }));
      const z = L.street[0] + 1.0;
      box(key, cx - 2.1, 0.3, z - 0.85, cx + 2.1, 0.95, z + 0.85);
      box(key, cx - 1.1, 0.95, z - 0.75, cx + 1.0, 1.45, z + 0.75);
      box('glass', cx - 1.0, 1.0, z - 0.76, cx + 0.9, 1.4, z + 0.76);
      for (const wx of [-1.35, 1.35]) for (const wz of [-0.78, 0.78]) add('tire', new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12).rotateX(Math.PI / 2).translate(cx + wx, 0.32, z + wz));
      solid(cx - 2.15, z - 0.9, cx + 2.15, z + 0.9);
    });
    // fietsenrek bij de bomenstrook
    for (let k = 0; k < 6; k++) add('metal', new THREE.TorusGeometry(0.35, 0.02, 4, 10, Math.PI).translate(-19 + k * 0.5, 0.12, L.grass[0] - 0.05));
    // hoge torens in de verte, aan het eind van de straat
    for (const [x, w, hh, z, d] of [[-125, 16, 38, -18, 16], [-112, 12, 26, 48, 12], [-140, 20, 22, 44, 18]]) box('facTower', x, 0, z, x + w, hh, z + d);
  }


  // ================= Rechts: einde van de straat =================
  {
    // rood-roestbruine kubusvormige nieuwbouw aan het eind van de straat
    mat.facRust = facade(4, 3, 16, 0x8a3a24, { lit: 0.16, balcony: true });
    mat.facRed = facade(2, 5, 17, 0x6a1c18, { lit: 0.12 });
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
    { const bl = new THREE.PointLight(0xffb070, 18, 24, 1.6); bl.position.set(49.5, 4.5, 4.5); scene.add(bl); add('poleLamp', new THREE.BoxGeometry(0.3, 0.2, 0.2).translate(49.5, 4.5, 4.5)); add('metal', new THREE.CylinderGeometry(0.04, 0.04, 4.4, 6).translate(49.5, 2.2, 4.7)); }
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
    [[47.5, 1], [43.5, 3]].forEach(([cx, ci], i) => {
      const key = 'carR' + i;
      b.material(key, new THREE.MeshStandardMaterial({ color: [0x1a1c20, 0x2a3a5a, 0x22303a, 0x3a3e44][ci], roughness: 0.3, metalness: 0.6, envMap: env, envMapIntensity: 0.8 }));
      const z = L.street[0] + 1.0;
      box(key, cx - 2.1, 0.3, z - 0.85, cx + 2.1, 0.95, z + 0.85);
      box(key, cx - 1.1, 0.95, z - 0.75, cx + 1.0, 1.5, z + 0.75);
      box('glass', cx - 1.0, 1.0, z - 0.76, cx + 0.9, 1.45, z + 0.76);
      for (const wx of [-1.35, 1.35]) for (const wz of [-0.78, 0.78]) add('tire', new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12).rotateX(Math.PI / 2).translate(cx + wx, 0.32, z + wz));
      solid(cx - 2.15, z - 0.9, cx + 2.15, z + 0.9);
    });
    // zwart-wit paaltje en rood-wit hek bij de vangrail, vlak rechts van de flat
    {
      const px = 5.5, pz = L.street[1] + 0.6;
      for (let k = 0; k < 6; k++) add(k % 2 ? 'white' : 'roofDark', new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).translate(px, 0.25 + k * 0.3, pz));
      add('roofDark', new THREE.BoxGeometry(0.22, 0.4, 0.18).translate(px, 2.1, pz));
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.1 });
      fence(7.5, L.grass[1] - 0.3, 9.6, L.grass[1] - 0.2);
      // betonnen kastje met graffiti-vlekken
      box('concrete', 11.2, 0, L.grass[1] - 0.6, 11.9, 1.4, L.grass[1] - 0.1);
    }
    // laag jaren-zestig blok van vier lagen met doorlopende balkons, aan de overkant
    {
      const x0 = 22, x1 = 72, z0 = L.far + 16, h = 12;
      mat.fac60 = facade(6, 4, 18, 0xb8ab94, { lit: 0.14 });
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
    for (const x of [-22, 2, 26]) { const pl = new THREE.PointLight(0xffc890, 14, 16, 1.6); pl.position.set(x, 2.4, zr + 1.0); scene.add(pl); }
    for (const x of [-22, -6, 9, 23, 41]) { const t = new THREE.Mesh(treeGeometry(x * 17 + 3), M.bark); t.position.set(x, 0, -16 - (x % 3)); t.rotation.y = x; scene.add(t); }
    // rij van drie lagen: rode baksteen, witte kozijnen, betonnen balkonbanden, leien dak met dakkapellen
    mat.facBack = facade(6, 3, 19, 0xb85a42, { lit: 0.32 });
    b.material('facBack', mat.facBack, { tile: 9, castShadow: false });
    b.material('slate', new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.7 }));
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
        for (let x = x0 + 1; x < x1 - 1; x += 2.6) box((x * 7) % 5 < 1 ? 'warmWin' : 'glass', x, h + 0.6, zr - 0.52, x + 1.4, h + 2.4, zr - 0.49);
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
          box((x * 3) % 4 < 1 ? 'warmWin' : 'glass', x + 0.2, h + 0.8, zr - 0.59, x + 2.0, h + 1.8, zr - 0.57);
        }
      }
      // buitenlampje naast de tuindeur
      add('poleLamp', new THREE.BoxGeometry(0.15, 0.22, 0.1).translate(x0 + 6, 2.2, zr + 0.06));
      // schoorsteentje
      box('facOld', x0 + 3, h + 2, zr - 6, x0 + 3.6, h + 5.2, zr - 5.4);
    }
  }

  // ---- grenzen van het speelveld ----
  solid(XL, L.quay - 0.3, BX - BW - 0.2, 200);
  solid(BX + BW + 0.2, L.quay - 0.3, XR, 200);
}
