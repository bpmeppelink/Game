import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldUV } from '../engine/textures.js';
import { tex } from '../engine/assets.js';
import { gunMaterial } from './material.js';

// Halfautomatisch hagelgeweer, zelf gemodelleerd naar de foto van Bas Peter: zwarte kast, houten voorhout
// met geruit inzetstuk, pistoolgreep en korte kolf met band. Eigen aanvulling: een zaklampje aan de klem.
// Maten in meters. x = vooruit (0 = voorkant van de kast), y = omhoog (0 = hart van de loop), z = rechts.

const V2 = (x, y) => new THREE.Vector2(x, y);

// Omtrek met afgeronde hoeken. Punten: [x, y, straal]
export function rounded(pts, Kind = THREE.Shape) {
  const s = new Kind(), n = pts.length;
  pts.forEach(([x, y, r = 0], i) => {
    const p = V2(x, y), a = V2(...pts[(i + n - 1) % n]).sub(p), b = V2(...pts[(i + 1) % n]).sub(p);
    const k = Math.min(r, a.length() * 0.49, b.length() * 0.49), A = p.clone().addScaledVector(a.normalize(), k), B = p.clone().addScaledVector(b.normalize(), k);
    if (i) s.lineTo(A.x, A.y); else s.moveTo(A.x, A.y);
    if (k > 0) s.quadraticCurveTo(x, y, B.x, B.y);
  });
  s.closePath();
  return s;
}

// Plaat met ronde randen; platte kanten blijven echt vlak, randen krijgen lichte slijtage (kleur per punt)
export function plate(shape, z0, z1, r, { wear = 1, seg = 4, curve = 8 } = {}) {
  const e = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: seg, curveSegments: curve });
  e.translate(0, 0, z0 + r);
  return finish(e, wear);
}

function finish(e, wear = 1) {
  if (e.index) e = e.toNonIndexed();
  const flat = e.clone(); flat.deleteAttribute('normal'); flat.computeVertexNormals();
  const g = toCreasedNormals(e, 0.62), n = g.attributes.normal, f = flat.attributes.normal, p = g.attributes.position;
  const col = new Float32Array(p.count * 3).fill(1);
  for (let i = 0; i < p.count; i++) {
    const z = Math.abs(f.getZ(i));
    if (z > 0.999) n.setXYZ(i, 0, 0, Math.sign(f.getZ(i)));
    else if (z > 0.5 && z < 0.9 && wear) {
      const w = 0.5 + 0.5 * Math.sin(p.getX(i) * 91 + p.getY(i) * 57) * Math.sin(p.getX(i) * 233 + 1.3);
      col.fill(1 + wear * (0.5 + 4 * w * w), i * 3, i * 3 + 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Omwentelingslichaam langs x: [x, straal]
function turned(pts, seg = 28, y = 0, z = 0) {
  const g = new THREE.LatheGeometry(pts.map(([x, r]) => V2(Math.max(r, 1e-5), x)), seg);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, z);
  return finish(g, 0);
}
const pin = (x, y, z, r, len, seg = 14) => finish(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z), 0);
function pipe(pts, r, seg = 40, sides = 10) {
  return finish(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), seg, r, sides).toNonIndexed(), 0);
}
const box = (x0, x1, y0, y1, z0, z1, r = 0.0015) => plate(rounded([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), z0, z1, r, { seg: 2 });

export function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Gebruikt staal: vlekkerig grijs met fijne krassen. rough = zelfde tekening voor de glans
function steelTexture(rough) {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = rough ? 'rgb(255,150,255)' : '#c4c4c6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y = R() * h, r = 12 + R() * 60, d = R() < 0.5, a = 0.03 + R() * 0.06;
      const gr = g.createRadialGradient(x, y, 0, x, y, r), c = d ? '0,0,0' : '255,255,255';
      gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'; g.fillRect(R() * w, R() * h, 1.4, 1.4); }
    for (let i = 0; i < 70; i++) {
      const x = R() * w, y = R() * h, a = (R() - 0.5) * 0.9, l = 8 + R() * R() * 120;
      g.strokeStyle = rough ? 'rgba(0,70,0,0.5)' : `rgba(255,255,255,${0.15 + R() * 0.4})`; g.lineWidth = 0.5 + R() * 0.9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }, !rough);
}
// Ruitpatroon van het inzetstuk en ribbels van de greep (hoogtekaart)
const checkerBump = () => canvas(64, 64, (g) => {
  const im = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const a = Math.abs(((x + y) / 16) % 1 - 0.5) * 2, b = Math.abs(((x - y + 64) / 16) % 1 - 0.5) * 2, v = 255 * Math.min(1, 1.25 * Math.min(1 - a, 1 - b) + 0.05), o = (y * 64 + x) * 4;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}, false);

// Huid: vlekkerige kleur met sproeten, vuil en haartjes; reliëf van poriën en fijne kruislijntjes
function skinTextures() {
  const N = 512; let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wrap = (g, x, y, r, f) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) if (x + a > -r && x + a < N + r && y + b > -r && y + b < N + r) f(g, x + a, y + b); };
  const blob = (g, x, y, r, c, a) => wrap(g, x, y, r, (q, u, v) => { const gr = q.createRadialGradient(u, v, 0, u, v, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); q.fillStyle = gr; q.fillRect(u - r, v - r, 2 * r, 2 * r); });
  const map = canvas(N, N, (g) => {
    g.fillStyle = '#b98768'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) blob(g, R() * N, R() * N, 14 + R() * 46, ['168,92,70', '205,160,128', '150,104,78', '190,120,98'][i % 4], 0.1 + R() * 0.12);
    for (let i = 0; i < 90; i++) blob(g, R() * N, R() * N, 1.5 + R() * 3, '96,54,34', 0.3 + R() * 0.3);
    for (let i = 0; i < 60; i++) blob(g, R() * N, R() * N, 6 + R() * 26, '52,42,34', 0.08 + R() * 0.12); // vuil
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(110,62,44,${0.06 + R() * 0.12})`; g.fillRect(R() * N, R() * N, 1.6, 1.6); }
    for (let i = 0; i < 230; i++) { const x = R() * N, y = R() * N, a = 1.57 + (R() - 0.5) * 0.9, l = 14 + R() * 26; g.strokeStyle = `rgba(50,32,22,${0.12 + R() * 0.22})`; g.lineWidth = 0.7; wrap(g, x, y, l, (q, u, v) => { q.beginPath(); q.moveTo(u, v); q.quadraticCurveTo(u + Math.cos(a) * l * 0.5 + 3, v + Math.sin(a) * l * 0.5, u + Math.cos(a) * l, v + Math.sin(a) * l); q.stroke(); }); }
  });
  // cellen (Voronoi) als hoogte: gladde veldjes met groefjes ertussen
  const G = 44, C = Array.from({ length: G * G }, () => [R(), R()]), H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * G, v = y / N * G, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = C[((j + q + G) % G) * G + (i + p + G) % G], d = Math.hypot(i + p + c[0] - u, j + q + c[1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    H[y * N + x] = Math.min(1, (b - a) * 3.2) + 0.25 * Math.sin((x + 2 * y) / N * 6.2832 * 9) * Math.sin((2 * x - y) / N * 6.2832 * 7);
  }
  const normal = canvas(N, N, (g) => {
    const im = g.createImageData(N, N), at = (x, y) => H[((y + N) % N) * N + (x + N) % N];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * 0.8, dy = (at(x, y + 1) - at(x, y - 1)) * 0.8, l = Math.hypot(dx, dy, 1), o = (y * N + x) * 4; im.data[o] = 127.5 + 127.5 * dx / l; im.data[o + 1] = 127.5 + 127.5 * dy / l; im.data[o + 2] = 127.5 + 127.5 / l; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0);
  }, false);
  return { map, normal };
}

// Rood-zwart geblokt flanel: grote ruiten, waar rood en zwart kruisen een schuine keper, wat pluis en vuil
const plaidTexture = () => canvas(256, 256, (g, N) => {
  const im = g.createImageData(N, N); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x < N / 2, b = y < N / 2, tw = ((x + y) >> 1) % 2 === 0, red = a && b ? 1 : a || b ? (tw ? 0.6 : 0.2) : 0, k = 0.78 + 0.3 * R() - 0.1 * (((x >> 1) + (y >> 1)) % 2), o = (y * N + x) * 4;
    im.data[o] = (18 + 142 * red) * k; im.data[o + 1] = (16 + 4 * red) * k; im.data[o + 2] = (17 + 5 * red) * k; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});

// Zelfde huid, hemd en horloge, maar met gewone diepte: voor een hand los van het wapen
export function worldMaterials(M) {
  if (M.world) return M.world;
  const W = {}, copy = (k, ...d) => { const m = M[k]; W[k] = gunMaterial({ color: m.color, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, roughness: m.roughness, vertexColors: m.vertexColors, side: m.side, envMap: m.envMap }, 'SOLID', ...d); };
  copy('skin', 'SKIN'); copy('nail', 'SKIN'); copy('plaid'); copy('resin'); copy('metal');
  Object.defineProperties(W, { make: { value: gunMaterial }, define: { value: 'SOLID' } });
  Object.defineProperty(M, 'world', { value: W });
  return W;
}

export function gunMaterials() {
  const map = steelTexture(false), rm = steelTexture(true), check = checkerBump(), sk = skinTextures();
  const wood = tex('oak_d');
  const M = {
    metal: gunMaterial({ color: 0x5a5c61, map, roughnessMap: rm, roughness: 0.68, metalness: 0.88, vertexColors: true }),
    polymer: gunMaterial({ color: 0x17171a, normalMap: tex('leather_n'), roughness: 0.62, metalness: 0, vertexColors: true }),
    wood: gunMaterial({ color: 0x6b4530, map: wood, normalMap: tex('oak_n'), roughness: 0.34, metalness: 0 }),
    checker: gunMaterial({ color: 0x1a1a1b, bumpMap: check, bumpScale: 2.2, roughness: 0.55, metalness: 0.1 }),
    steel: gunMaterial({ color: 0xb4b6ba, map, roughnessMap: rm, roughness: 0.55, metalness: 0.6 }),
    dark: gunMaterial({ color: 0x050505, roughness: 0.9 }),
    hull: gunMaterial({ color: 0x33472a, normalMap: tex('leather_n'), roughness: 0.45 }),
    brass: gunMaterial({ color: 0xb08a48, roughness: 0.35, metalness: 1 }),
    skin: gunMaterial({ color: 0xffffff, map: sk.map, normalMap: sk.normal, roughness: 0.56, vertexColors: true }, 'SKIN'),
    nail: gunMaterial({ color: 0xc59a86, roughness: 0.32 }, 'SKIN'),
    plaid: gunMaterial({ map: plaidTexture(), roughness: 0.95, side: THREE.DoubleSide }),
    resin: gunMaterial({ color: 0x1a1a1c, roughness: 0.5, vertexColors: true }),
  };
  M.polymer.normalScale.set(0.35, 0.35); M.wood.normalScale.set(0.5, 0.5); M.hull.normalScale.set(0.2, 0.2);
  M.skin.normalScale.set(0.4, 0.4);
  Object.defineProperty(M, 'make', { value: gunMaterial }); // niet mee in de lijst
  return M;
}

const TILE = { metal: 0.3, polymer: 0.09, wood: 0.42, checker: 0.013, steel: 0.12, dark: 1, hull: 0.1, brass: 1 };
function mesh(name, geos, M) {
  const g = mergeGeometries(geos.map((q) => { q = q.index ? q.toNonIndexed() : q; if (!M[name].vertexColors) q.deleteAttribute('color'); return worldUV(q, TILE[name], name === 'wood' ? 'u' : null); }));
  return hold(new THREE.Mesh(g, M[name]));
}
// hoort bij de speler: geen schaduw, niet in spiegelingen, niet in het vooraf berekende licht
export function hold(m) {
  m.frustumCulled = false; m.userData.noMirror = m.userData.noBake = true;
  return m;
}

// Patroon: groene huls met zwarte voet en koperen slaghoedje. Lengte langs x, voet op x = 0.
export function shellModel(M) {
  const g = new THREE.Group();
  g.add(mesh('hull', [turned([[0.014, 0.0098], [0.056, 0.0098], [0.059, 0.0088], [0.0585, 0.004], [0.057, 0]], 18)], M),
    mesh('metal', [turned([[0, 0.004], [0, 0.0108], [0.0015, 0.0112], [0.003, 0.0103], [0.0145, 0.0103], [0.015, 0.0098]], 18)], M),
    mesh('brass', [turned([[-0.0004, 0], [-0.0004, 0.0036], [0.001, 0.004]], 12)], M));
  return g;
}

export const MUZZLE = 0.335, PORT = new THREE.Vector3(-0.065, -0.01, 0.026), GATE = new THREE.Vector3(-0.075, -0.075, 0);

export function shotgunModel(M) {
  const G = { metal: [], polymer: [], wood: [], checker: [], steel: [], dark: [] };
  const magY = -0.034;

  // --- kast: links dicht, rechts een plaat met uitwerpvenster en gleuf voor de spanknop
  const body = [[0, 0.015, 0.003], [-0.165, 0.015, 0.05], [-0.215, 0.006, 0.05], [-0.272, -0.03, 0.02], [-0.272, -0.052, 0.006], [-0.235, -0.066, 0.02], [-0.17, -0.066, 0.01], [-0.06, -0.068, 0.02], [0, -0.058, 0.004]];
  G.metal.push(plate(rounded(body), -0.0205, 0.012, 0.0075));
  const right = rounded(body);
  right.holes.push(rounded([[-0.1, -0.0175, 0.003], [-0.03, -0.0175, 0.003], [-0.03, -0.0035, 0.003], [-0.1, -0.0035, 0.003]], THREE.Path));
  G.metal.push(plate(right, -0.006, 0.0205, 0.0075));
  G.dark.push(box(-0.146, -0.114, -0.0165, -0.0105, 0.02, 0.0207, 0.0002));
  G.dark.push(box(-0.15, -0.02, -0.026, 0.006, 0.0118, 0.0124, 0.0002));
  // pennen, sluitknop, ring voor op de kast
  G.steel.push(pin(-0.035, -0.045, 0.0205, 0.0055, 0.006, 20), pin(-0.035, -0.045, 0.0235, 0.0042, 0.002, 20));
  for (const x of [-0.13, -0.19]) G.steel.push(pin(x, -0.052, 0, 0.0026, 0.0418));
  G.dark.push(pin(-0.183, -0.058, 0, 0.0045, 0.0445)); // veiligheidspal
  G.metal.push(box(-0.004, 0.004, -0.058, 0.0135, -0.0195, 0.0195, 0.003));
  // laadopening onderin
  G.dark.push(box(-0.115, -0.03, -0.0688, -0.06, -0.011, 0.011, 0.0004));
  G.steel.push(box(-0.112, -0.045, -0.0694, -0.066, -0.0095, 0.0095, 0.0006));

  // --- loop, magazijn, klem en vizier
  G.metal.push(turned([[-0.004, 0.0142], [0.012, 0.0142], [0.016, 0.0122], [MUZZLE - 0.02, 0.0112], [MUZZLE - 0.001, 0.0112], [MUZZLE, 0.0102], [MUZZLE, 0.0093], [MUZZLE - 0.05, 0.0093]], 32));
  G.dark.push(turned([[MUZZLE - 0.05, 0.0094], [MUZZLE - 0.049, 0]], 20));
  G.metal.push(turned([[0.19, 0.0128], [0.275, 0.0128]], 28, magY));
  // gekartelde dop van het magazijn
  const cap = [[0.275, 0.012], [0.276, 0.0142]]; for (let i = 0; i < 9; i++) cap.push([0.279 + i * 0.0045, 0.0148], [0.2815 + i * 0.0045, 0.0139]);
  cap.push([0.322, 0.0146], [0.326, 0.0125], [0.327, 0]);
  G.metal.push(turned(cap, 28, magY));
  // klem om loop en magazijn met twee bouten
  const cl = new THREE.Shape(); cl.absarc(0, 0, 0.0148, -0.7, Math.PI + 0.7, false); cl.lineTo(-0.0118, -0.017); cl.lineTo(-0.0125, -0.022); cl.absarc(0, magY, 0.0165, Math.PI - 0.75, Math.PI * 2 + 0.75, false); cl.lineTo(0.0118, -0.017); cl.closePath();
  G.metal.push(plate(cl, 0.225, 0.258, 0.002, { curve: 20 }).rotateY(Math.PI / 2)); // omtrek (z, y), dikte langs x
  for (const x of [0.234, 0.249]) G.steel.push(pin(x, -0.0175, 0, 0.0036, 0.029, 6));
  // korrel met beschermende oren
  G.metal.push(box(0.283, 0.322, 0.0095, 0.0155, -0.0075, 0.0075));
  G.metal.push(plate(rounded([[0.29, 0.014], [0.319, 0.014], [0.314, 0.031, 0.003], [0.3, 0.031, 0.006]]), -0.0075, -0.0045, 0.0008, { seg: 2 }));
  G.metal.push(plate(rounded([[0.29, 0.014], [0.319, 0.014], [0.314, 0.031, 0.003], [0.3, 0.031, 0.006]]), 0.0045, 0.0075, 0.0008, { seg: 2 }));
  G.metal.push(box(0.302, 0.31, 0.014, 0.026, -0.001, 0.001, 0.0003));

  // --- voorhout met geruit inzetstuk
  const fore = rounded([[0.004, -0.007, 0.003], [0.207, -0.0125, 0.004], [0.207, -0.045, 0.012], [0.165, -0.06, 0.03], [0.03, -0.0665, 0.03], [0.004, -0.0625, 0.004]]);
  G.wood.push(plate(fore, -0.0225, 0.0225, 0.009, { seg: 6 }));
  const inset = rounded([[0.026, -0.018, 0.002], [0.192, -0.021, 0.002], [0.192, -0.036, 0.003], [0.158, -0.046, 0.006], [0.026, -0.0505, 0.002]]);
  for (const s of [-1, 1]) G.checker.push(s > 0 ? plate(inset, 0.019, 0.0236, 0.0008, { seg: 2 }) : plate(inset, -0.0236, -0.019, 0.0008, { seg: 2 }));

  // --- trekkerbeugel, trekker, greep
  G.metal.push(pipe([[-0.128, -0.064, 0], [-0.134, -0.079, 0], [-0.147, -0.094, 0], [-0.17, -0.0985, 0], [-0.193, -0.092, 0], [-0.205, -0.075, 0]], 0.0036, 40, 10));
  G.metal.push(pipe([[-0.163, -0.062, 0], [-0.1615, -0.072, 0], [-0.165, -0.081, 0], [-0.1605, -0.0885, 0]], 0.003, 16, 8));
  const grip = rounded([[-0.197, -0.058, 0.006], [-0.2, -0.082, 0.012], [-0.215, -0.108, 0.02], [-0.2235, -0.14, 0.02], [-0.234, -0.196, 0.005], [-0.292, -0.196, 0.008], [-0.286, -0.15, 0.04], [-0.268, -0.095, 0.03], [-0.272, -0.045, 0.02], [-0.24, -0.05, 0.02]]);
  G.polymer.push(plate(grip, -0.0165, 0.0165, 0.011, { seg: 6, wear: 0.4 }));
  const panel = rounded([[-0.224, -0.1, 0.008], [-0.2415, -0.184, 0.005], [-0.279, -0.184, 0.006], [-0.262, -0.1, 0.012]]);
  for (const s of [-1, 1]) G.checker.push(s > 0 ? plate(panel, 0.014, 0.0178, 0.001, { seg: 2 }) : plate(panel, -0.0178, -0.014, 0.001, { seg: 2 }));

  // --- kolf: buis, huis met uitsparing en eindstuk met klittenband
  G.metal.push(turned([[-0.262, 0.0165], [-0.28, 0.0175], [-0.283, 0.0155], [-0.5, 0.0155]], 28, -0.046));
  G.polymer.push(plate(rounded([[-0.315, -0.025, 0.006], [-0.315, -0.069, 0.006], [-0.36, -0.069, 0.01], [-0.4, -0.074, 0.01], [-0.5, -0.074], [-0.5, -0.022]]), -0.0195, 0.0195, 0.008, { wear: 0.4 }));
  G.polymer.push(plate(rounded([[-0.335, -0.077, 0.004], [-0.345, -0.091, 0.006], [-0.42, -0.094, 0.006], [-0.44, -0.072], [-0.36, -0.068]]), -0.007, 0.007, 0.003, { wear: 0.4 }));
  G.polymer.push(plate(rounded([[-0.49, -0.017, 0.008], [-0.49, -0.088, 0.02], [-0.507, -0.22, 0.01], [-0.545, -0.222, 0.012], [-0.552, -0.17, 0.05], [-0.555, -0.015, 0.012]]), -0.021, 0.021, 0.009, { wear: 0.5 }));
  G.dark.push(plate(rounded([[-0.507, -0.0145, 0.002], [-0.511, -0.09], [-0.52, -0.224, 0.004], [-0.541, -0.224, 0.004], [-0.541, -0.0145, 0.002]]), -0.0228, 0.0228, 0.006, { wear: 0 }));

  // --- zaklampje links aan de klem (van daaruit schijnt ook het licht)
  G.metal.push(turned([[0.18, 0], [0.18, 0.0085], [0.184, 0.0098], [0.25, 0.0098], [0.256, 0.0125], [0.284, 0.0135], [0.286, 0.0125], [0.282, 0.0115], [0.278, 0]], 24, magY + 0.004, -0.031));
  G.metal.push(box(0.23, 0.252, -0.04, -0.021, -0.031, -0.012, 0.002));

  const g = new THREE.Group();
  for (const [k, v] of Object.entries(G)) g.add(mesh(k, v, M));

  // grendel in het uitwerpvenster, schuift bij elk schot naar achteren
  const bolt = new THREE.Group();
  bolt.add(mesh('steel', [plate(rounded([[-0.112, -0.021, 0.003], [-0.024, -0.021, 0.003], [-0.024, 0.001, 0.003], [-0.112, 0.001, 0.003]]), 0.008, 0.0178, 0.003), turned([[-0.034, 0.0052], [-0.028, 0.0052], [-0.027, 0]], 16, -0.0165, 0.0225),
    pin(-0.034, -0.0165, 0.026, 0.0036, 0.022), pin(-0.034, -0.0165, 0.0375, 0.0052, 0.007, 18)], M));
  g.add(bolt);
  g.bolt = bolt;
  return g;
}
