import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { scan, paint, PropSet } from '../../engine/assets.js';
import { H, buildBlock, buildRoof } from './building.js';
import { LAYOUT } from './surroundings.js';
import { Flora, boards, rubble, grass, frame, sprayMaterial, fireBarrel, makeFire } from './overgrowth.js';
import { rng, sheeted } from './shapes.js';

// De weg naar de flat: je begint onder een spoorviaduct en loopt langs het kanaal terug, door een
// verlaten controlepost en langs een gestrande bus. Dit deel staat in een eigen bundel, zodat de
// telefoon het kan overslaan als je er met je rug naartoe staat.

const L = LAYOUT;
export const VIADUCT = { x0: -151, x1: -144, top: 7.0 };
export const ROW = { x0: -137.65, x1: -83.95, blocks: [-128.7, -110.8, -92.9] };
const FIRE = new THREE.Vector3(-116.4, 0, 4.4);

export const START = { x: -147, z: 5.4, yaw: -Math.PI / 2 };

// Terras langs het water: hier zitten drie zombies aan tafel. De trompettist zit verderop onder een lamp.
export const TERRACE = { x: -67, z: 13.7 };
export const TRUMPET = { x: -33.5, z: 14.2 };
// yaw: kijkrichting (0 = naar -z), zoals bij de speler
export const TERRACE_SEATS = [[-0.95, -0.15, 0.1], [0.1, 0.95, 0], [0.95, -0.05, -0.1]].map(([dx, dz, t]) => ({ x: TERRACE.x + dx, z: TERRACE.z + dz, yaw: Math.atan2(dx, dz) + t }));
export const TRUMPET_YAW = 1.1;
const CHAIR_TURN = 0;

// Vorm met golfplaten wanden (container), lengte langs x, vanaf y = 0
function corrugated(len, h, w) {
  const s = new THREE.Shape(), p = 0.28, d = 0.035, a = [];
  for (let x = 0; x < len - 0.01; x += p) a.push([x, 0], [x + p * 0.35, 0], [x + p * 0.5, d], [x + p * 0.85, d]);
  a.push([len, 0]);
  const pts = [...a.map(([x, q]) => [x, -w / 2 + q]), ...a.slice().reverse().map(([x, q]) => [x, w / 2 - q])];
  pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x - len / 2, y));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

// Doorsnede [z, y] uitgetrokken langs x (bus, trein)
function hullX(pts, len) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-len / 2, 0, 0);
}
const roundTop = (w, y0, y1, r) => { const a = [[-w / 2, y0], [w / 2, y0]]; for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2; a.push([w / 2 - r + Math.cos(t) * r, y1 - r + Math.sin(t) * r]); } for (let i = 0; i <= 6; i++) { const t = Math.PI / 2 + i / 6 * Math.PI / 2; a.push([-w / 2 + r + Math.cos(t) * r, y1 - r + Math.sin(t) * r]); } return a; };

function part(b, m) {
  return {
    box: (k, x0, y0, z0, x1, y1, z1) => b.add(k, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m),
    add: (k, g) => b.add(k, g, m),
  };
}

// Stadsbus zonder opschrift, half door de assen gezakt. Neus wijst naar +x.
function bus(b, m) {
  const p = part(b, m), len = 11.6, W = 2.5, h = 2.95, y0 = 0.32;
  p.add('buswit', hullX(roundTop(W, y0, 1.12, 0.02), len));
  p.add('busdonker', hullX(roundTop(W - 0.06, 1.1, 2.4, 0.02), len - 0.1));
  p.add('buswit', hullX(roundTop(W, 2.36, h, 0.24), len));
  p.box('busdonker', -len / 2 + 0.1, 0.18, -W / 2 + 0.1, len / 2 - 0.1, y0, W / 2 - 0.1);
  for (const s of [-1, 1]) {
    const z = s * W / 2, q = (k, x0, y, x1, yy, d = 0.012) => p.box(k, x0, y, Math.min(z, z + s * d), x1, yy, Math.max(z, z + s * d));
    // stijlen tussen de ruiten; ruiten liggen iets terug, sommige zijn weg
    for (let i = 0; i <= 7; i++) { const x = -len / 2 + 0.05 + i * (len - 0.2) / 7; q('buswit', x, 1.1, x + 0.1, 2.38, -0.03); }
    for (let i = 0; i < 7; i++) if ((i * 5 + (s > 0 ? 1 : 3)) % 7 > 1) { const x = -len / 2 + 0.15 + i * (len - 0.2) / 7; q('glass', x, 1.12, x + (len - 0.2) / 7 - 0.1, 2.36, -0.02); }
    q('busrood', -len / 2 + 0.02, 0.86, len / 2 - 0.02, 1.0, 0.006);
    for (const x of [-3.4, 3.3]) {
      p.add('tire', new THREE.CylinderGeometry(0.47, 0.47, 0.28, 20).rotateX(Math.PI / 2).translate(x, 0.4, z - s * 0.13));
      p.add('metal', new THREE.CylinderGeometry(0.26, 0.3, 0.05, 16).rotateX(Math.PI / 2).translate(x, 0.4, z + s * 0.02));
      p.add('busdonker', new THREE.TorusGeometry(0.56, 0.05, 6, 16, Math.PI).translate(x, 0.4, z + s * 0.005));
    }
  }
  // deuren aan de stoepkant: één staat open
  for (const [x, open] of [[4.55, true], [0.2, false]]) {
    p.box('busdonker', x - 0.62, 0.34, W / 2 - 0.02, x + 0.62, 2.3, W / 2 + 0.016);
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.58, 1.9, 0.04); if (open) g.rotateY(s * 1.25); p.add('glass', g.translate(x + s * (open ? 0.56 : 0.3), 1.3, W / 2 + (open ? 0.3 : 0.03))); }
  }
  // neus: grote voorruit, donkere bestemmingskast, koplampen, bumper; achterkant met rooster
  p.box('glass', len / 2 - 0.005, 0.98, -W / 2 + 0.12, len / 2 + 0.02, 2.32, W / 2 - 0.12);
  p.box('busdonker', len / 2 - 0.005, 2.38, -0.9, len / 2 + 0.02, 2.7, 0.9);
  p.box('busdonker', len / 2 - 0.02, 0.3, -W / 2 + 0.02, len / 2 + 0.07, 0.55, W / 2 - 0.02);
  for (const s of [-1, 1]) { p.add('metal', new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateZ(Math.PI / 2).translate(len / 2 + 0.02, 0.72, s * 0.92)); p.box('metal', len / 2, 1.75, s * 1.32 - 0.03, len / 2 + 0.28, 1.8, s * 1.32 + 0.03); p.box('busdonker', len / 2 + 0.22, 1.35, s * 1.36 - 0.1, len / 2 + 0.29, 1.78, s * 1.36 + 0.1); p.box('busrood', -len / 2 - 0.012, 0.75, s * 1.02 - 0.09, -len / 2, 1.1, s * 1.02 + 0.09); }
  p.box('glass', -len / 2 - 0.012, 1.35, -0.95, -len / 2, 2.25, 0.95);
  for (let i = 0; i < 6; i++) p.box('busdonker', -len / 2 - 0.02, 0.5 + i * 0.09, -0.7, -len / 2, 0.55 + i * 0.09, 0.7);
}

// Treinstel dat op het viaduct is blijven staan, rijrichting langs z
function train(b, cx, y, z, n) {
  for (let i = 0; i < n; i++) {
    const len = 18, m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(cx, y, z - i * (len + 0.7)), p = part(b, m);
    p.add('trein', hullX(roundTop(2.8, 0.75, 3.5, 0.5), len));
    p.box('busdonker', -len / 2 + 0.4, 0.2, -1.1, len / 2 - 0.4, 0.75, 1.1);
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const x = -len / 2 + 1.1 + k * 2.05; if (k % 4 === 1) p.box('busdonker', x, 0.8, s > 0 ? 1.4 : -1.415, x + 1.3, 2.85, s > 0 ? 1.415 : -1.4); else p.box('glass', x, 1.75, s > 0 ? 1.4 : -1.415, x + 1.6, 2.65, s > 0 ? 1.415 : -1.4); }
  }
}

function viaduct(b, solid) {
  const { x0, x1, top } = VIADUCT, zA = -46, zB = L.quay + 1.2;
  // gemetselde bogen: straat, weg, en dichte bogen achter de huizen
  const s = new THREE.Shape(); s.moveTo(-zB, -0.2); s.lineTo(-zA, -0.2); s.lineTo(-zA, top); s.lineTo(-zB, top); s.lineTo(-zB, -0.2);
  const arches = [[0.1, 8.5, 3.2], [10.3, 18.7, 3.2]], blind = [[-9.6, -1.4, 3.0], [-19.2, -11, 3.0], [-28.8, -20.6, 3.0], [-38.4, -30.2, 3.0]];
  const arch = (P, [a, c, spring]) => { const r = (c - a) / 2, m = (a + c) / 2, rise = 2.6; P.moveTo(-a, -0.1); P.lineTo(-a, spring); for (let i = 1; i <= 18; i++) { const t = i / 18 * Math.PI; P.lineTo(-(m - Math.cos(t) * r), spring + Math.sin(t) * rise); } P.lineTo(-c, -0.1); P.lineTo(-a, -0.1); return P; };
  for (const a of [...arches, ...blind]) s.holes.push(arch(new THREE.Path(), a));
  b.add('viaduct', new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 8 }).rotateY(Math.PI / 2).translate(x0, 0, 0));
  for (const [a, c] of blind) { b.box('viaduct', x1 - 0.7, 0, a, x1 - 0.5, 6, c); boards(b, 'cabinWood', -((a + c) / 2) - 1.2, -((a + c) / 2) + 1.2, 0.2, 2.6, 0, a, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x1 - 0.5, 0, 0)); }
  // rollaag van stenen rond de bogen, aan beide kanten
  for (const [a, c, spring] of [...arches, ...blind]) {
    const r = (c - a) / 2, m = (a + c) / 2, n = 44;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI, g = new THREE.BoxGeometry(0.1, 0.46, Math.PI * (r + 2.6) / 2 / n - 0.012), nx = Math.cos(t) / r, ny = Math.sin(t) / 2.6, q = Math.hypot(nx, ny);
      g.translate(0, 0.23, 0).rotateX(-Math.atan2(nx, ny)); g.translate(x1 + 0.02, spring + Math.sin(t) * 2.6, m - Math.cos(t) * r * (nx / q === 0 ? 1 : 1)); b.add('steen', g); }
  }
  // natuurstenen band, borstwering en spoorbed; over het water stalen liggers op pijlers
  for (const x of [x0 - 0.12, x1 - 0.3]) { b.box('concrete', x, top - 0.25, zA, x + 0.42, top + 0.05, zB); b.box('viaduct', x + 0.06, top, zA, x + 0.36, top + 0.85, zB); b.box('concrete', x, top + 0.85, zA, x + 0.42, top + 0.97, zB); }
  b.box('concrete', x0, top - 0.02, zA, x1, top + 0.18, zB);
  for (const x of [x0 + 0.2, x1 - 0.6]) { b.box('pile', x, top - 1.3, zB, x + 0.4, top + 0.9, 74); for (let z = zB + 1; z < 74; z += 1.8) b.box('pile', x - 0.06, top - 1.3, z, x + 0.46, top + 0.9, z + 0.08); }
  b.box('hull', x0 + 0.4, top - 0.4, zB, x1 - 0.4, top + 0.1, 74);
  for (const z of [28.5, L.far + 1, 56, 73]) b.box('concrete', x0 + 0.3, -2, z - 0.7, x1 - 0.3, top - 1.3, z + 0.7);
  // bovenleiding
  for (let z = -40; z < 72; z += 16) { b.box('metal', x1 - 0.9, top, z - 0.09, x1 - 0.72, top + 6, z + 0.09); b.box('metal', x0 + 0.9, top + 5.5, z - 0.05, x1 - 0.8, top + 5.62, z + 0.05); b.box('metal', x1 - 3.6, top + 4.9, z - 0.04, x1 - 3.52, top + 5.6, z + 0.04); }
  b.box('kabel', x1 - 3.58, top + 4.88, zA, x1 - 3.55, top + 4.91, 74);
  train(b, (x0 + x1) / 2 + 0.6, top + 0.1, 6, 3);
  // pijlers en dichte delen als botsing
  solid(x0, 8.5, x1, 10.3); solid(x0, 18.7, x1, 20); solid(x0, -46, x1, 0.1);
}

// Kapotte parasol: gescheurd doek met hangende flarden, baleinen en een voet
function parasol(b, x, z, seed, tilt) {
  const R = rng(seed), n = 48, rings = 7, pos = [], idx = [], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, seed, tilt * 0.6)).setPosition(x, 0, z), gone = new Set([Math.floor(R() * 8), Math.floor(R() * 8)]);
  for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, seg = Math.abs(((i / 6) % 1) - 0.5) * 2, edge = 1.75 * (0.93 + 0.07 * seg); for (let k = 0; k <= rings; k++) { const t = k / rings, hang = k === rings ? 0.1 + R() * 0.28 : 0; pos.push(Math.cos(a) * edge * Math.min(1, t * 1.08), 2.72 - t * 0.5 - (1 - seg) * 0.09 * t - hang + 0.02 * Math.sin(a * 5 + t * 9), Math.sin(a) * edge * Math.min(1, t * 1.08)); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < rings; k++) { const s8 = Math.floor(i / 6); if (gone.has(s8) && k > 1 + (i % 6 > 2 ? R() * 3 : R() * 5)) continue; if (R() < 0.03 && k > 1) continue; const q = i * (rings + 1) + k; idx.push(q, q + rings + 1, q + 1, q + 1, q + rings + 1, q + rings + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add('doek', g, m);
  b.add('hull', new THREE.CylinderGeometry(0.024, 0.024, 2.8, 10).translate(0, 1.4, 0), m); b.add('concrete', new THREE.CylinderGeometry(0.28, 0.32, 0.12, 16).translate(0, 0.06, 0), m);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; b.add('hull', new THREE.BoxGeometry(1.72, 0.018, 0.018).rotateZ(-0.29).translate(0.86, 2.44, 0).rotateY(-a), m); b.add('hull', new THREE.BoxGeometry(0.9, 0.014, 0.014).rotateZ(0.42).translate(0.43, 2.2, 0).rotateY(-a), m); }
}

function terras(b, colliders) {
  const { x, z } = TERRACE;
  parasol(b, x - 0.9, z + 1.5, 5, 0.07); parasol(b, x + 3.3, z + 0.9, 8, -0.16); parasol(b, x - 4.2, z + 0.6, 11, 0.12);
  for (const [px, pz] of [[x - 0.9, z + 1.5], [x + 3.3, z + 0.9], [x - 4.2, z + 0.6]]) colliders.push({ type: 'circle', x: px, z: pz, r: 0.3 });
  // tafel waar ze aan zitten, met glazen
  b.box('cabinWood', x - 0.48, 0.72, z - 0.42, x + 0.48, 0.755, z + 0.42); b.box('hull', x - 0.04, 0.03, z - 0.04, x + 0.04, 0.72, z + 0.04);
  for (const r of [0.785, -0.785]) b.add('hull', new THREE.BoxGeometry(0.85, 0.05, 0.08).rotateY(r).translate(x, 0.03, z));
  colliders.push({ type: 'circle', x, z, r: 0.5 });
  for (const [dx, dz] of [[0.12, 0.1], [0.25, -0.12], [-0.22, 0.05]]) { b.add('glassLit', new THREE.CylinderGeometry(0.042, 0.038, 0.15, 14, 1, true).translate(x + dx, 0.83, z + dz)); b.add('drank', new THREE.CylinderGeometry(0.038, 0.035, 0.09, 14).translate(x + dx, 0.802, z + dz)); }
  // heteluchtkachel
  const hx = x + 1.6, hz = z + 1.9, cyl = (k, r0, r1, h, y, open) => b.add(k, new THREE.CylinderGeometry(r0, r1, h, 24, 1, open).translate(hx, y, hz));
  cyl('metal', 0.24, 0.24, 0.8, 0.4); cyl('metal', 0.27, 0.27, 0.05, 0.82); cyl('glassLit', 0.075, 0.075, 1.15, 1.42, true); cyl('metal', 0.06, 0.42, 0.13, 2.08); cyl('metal', 0.1, 0.1, 0.06, 2.0);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add('metal', new THREE.CylinderGeometry(0.004, 0.004, 1.2, 4).translate(hx + Math.cos(a) * 0.17, 1.44, hz + Math.sin(a) * 0.17)); }
  for (let y = 0.95; y < 2; y += 0.13) b.add('metal', new THREE.TorusGeometry(0.17, 0.004, 4, 20).rotateX(Math.PI / 2).translate(hx, y, hz));
  colliders.push({ type: 'circle', x: hx, z: hz, r: 0.28 });
}

function bushokje(b, x, z, colliders) {
  const m = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, 0.1, z), p = part(b, m), w = 3.6, d = 1.35;
  for (const [a, c] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, -d / 2]]) p.box('hull', a - 0.035, 0, c - 0.035, a + 0.035, 2.35, c + 0.035);
  p.box('hull', -w / 2 - 0.15, 2.35, -d / 2 - 0.12, w / 2 + 0.15, 2.45, d / 2 + 0.25);
  p.box('glassLit', -w / 2 + 0.05, 0.25, -d / 2 - 0.006, -0.05, 2.1, -d / 2 + 0.006); // de andere ruit ligt eruit
  p.box('glassLit', -w / 2 - 0.006, 0.25, -d / 2 + 0.05, -w / 2 + 0.006, 2.1, d / 2 - 0.05);
  for (let i = 0; i < 3; i++) p.box('cabinWood', -1.5, 0.47, -0.5 + i * 0.13, 0.9, 0.5, -0.39 + i * 0.13);
  for (const a of [-1.3, 0.7]) p.box('hull', a - 0.03, 0, -0.45, a + 0.03, 0.47, -0.15);
  p.box('hull', w / 2 - 0.05, 0.3, -d / 2, w / 2 + 0.09, 2.15, d / 2); // reclamekast, uit
  p.box('busdonker', w / 2 + 0.085, 0.4, -d / 2 + 0.1, w / 2 + 0.1, 2.05, d / 2 - 0.1);
  colliders.push({ type: 'box', minX: x - w / 2 - 0.1, maxX: x + w / 2, minZ: z + d / 2 - 0.1, maxZ: z + d / 2 + 0.1 }, { type: 'box', minX: x - w / 2 - 0.1, maxX: x - w / 2 + 0.1, minZ: z - d / 2, maxZ: z + d / 2 }, { type: 'box', minX: x + w / 2 - 0.08, maxX: x + w / 2 + 0.08, minZ: z - d / 2, maxZ: z + d / 2 }, { type: 'box', minX: x - 1, maxX: x + 1.6, minZ: z + 0.1, maxZ: z + 0.6 });
}

// main: de bundel van de straat (levert de materialen). Aanroepen vóór main.build().
export function buildRoute(level, main, scene, colliders) {
  const { env } = level, b = new Batch(), solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  for (const [k, p] of main.parts) b.parts.set(k, { ...p, geos: [] });
  // de rij hier is van een andere, bruinere steen dan de flat waar je naartoe gaat
  b.parts.get('brick').material = scan('brick', { envMap: env, color: 0x9a9a78, normalScale: 1.3, surf: { dirt: 0.95, floor: H.F1, moss: 0.35 } });
  b.material('viaduct', scan('plinth', { envMap: env, color: 0xb09a90, normalScale: 1.4, surf: { dirt: 1, floor: 0, moss: 0.75 } }), { tile: 1.3 });
  b.material('buswit', paint(0xb9b6aa, { envMap: env, smooth: true, dirt: 1, roughness: 0.4, peel: -0.72 }));
  b.material('busdonker', new THREE.MeshStandardMaterial({ color: 0x090a0b, roughness: 0.75, envMap: env }));
  b.material('busrood', new THREE.MeshStandardMaterial({ color: 0x5c100c, roughness: 0.5, envMap: env }));
  b.material('trein', paint(0xa8842c, { envMap: env, smooth: true, dirt: 1, roughness: 0.5, peel: -0.6 }));
  b.material('container', scan('steelrust', { envMap: env, color: 0x8a5a48, roughness: 0.9, surf: { dirt: 1, floor: 0, moss: 0.3 } }), { tile: 1.6 });
  b.material('gruis', scan('mud', { envMap: env, color: 0xa89a90, normalScale: 1.6 }), { tile: 1.5 });
  b.material('laken', new THREE.MeshStandardMaterial({ color: 0x8d897c, roughness: 1 }));
  b.material('ga', sprayMaterial(['GA', 'TERUG']), { keepUV: true, castShadow: false });

  // ---- huizenrij ----
  for (const ox of ROW.blocks) {
    buildBlock(b, ox);
    colliders.push({ type: 'box', minX: ox - 1.2, maxX: ox + 1.2, minZ: 0, maxZ: H.stairZ0 + 0.05 });
    solid(ox - 9.25, 0, ox - 5.4, 0.66); solid(ox + 4.4, 0, ox + 7.4, 0.55);
    // trap versperd met planken
    boards(b, 'cabinWood', ox - 0.95, ox + 0.95, 0.9, 2.6, 0.3, ox + 7);
    boards(b, 'cabinWood', ox + 1.4, ox + 3, 0.8, 2.35, 0, ox + 2); boards(b, 'cabinWood', ox - 8.25, ox - 6.1, 0.8, 2.35, 0.64, ox + 3);
    if (ox < -100) boards(b, 'cabinWood', ox - 3.3, ox - 1.9, 3.55, 5.25, 0, ox + 1);
    const q = (k, x, y, w, h, z, r = 0) => b.add(k, new THREE.PlaneGeometry(w, h).rotateZ(r).translate(x, y, z));
    for (const [x, y, s, z] of [[2.0, 4.5, 0.9, -0.152], [-2.9, 7.2, 0.8, -0.152], [-7.4, 4.5, 1, 0.51], [2.6, 7.2, 1, -0.152], [-1.9, 1.7, 0.6, -0.152]]) q('ruitgat', ox + x, y, s, s, z, ox + x * 3 + y);
    q('roet', ox + 2.3, 5.95, 2.1, 1.6, 0.012); q('roet', ox - 2.6, 8, 2.1, 1.6, 0.012);
  }
  buildRoof(b, ROW.x0, ROW.x1);
  // kopgevel rechts, langs de steeg
  b.box('brick', ROW.x1, H.F1, -H.DEPTH, ROW.x1 + 0.3, H.EAVE, 0); b.box('plinth', ROW.x1, 0, -H.DEPTH, ROW.x1 + 0.3, H.F1, 0);
  { const s = new THREE.Shape([[0.9, H.EAVE], [-H.DEPTH - 0.4, H.EAVE], [-H.DEPTH / 2, H.RIDGE]].map(([z, y]) => new THREE.Vector2(-z, y))); b.add('brick', new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).rotateY(Math.PI / 2).translate(ROW.x1, 0, 0)); }
  solid(-144, -46, ROW.x1 + 0.3, 0); solid(ROW.x1, -46, -79, -7.5);
  // steeg: schutting achterin, oude kliko-achtige troep staat in de props
  b.box('cabinWood', ROW.x1 + 0.3, 0, -8, -80, 2.2, -7.9);
  b.box('sidewalk', ROW.x1, 0, -8, -80, 0.115, 0);
  b.box('grass', -144, 0, -9, ROW.x0 - 0.3, 0.13, 0);

  viaduct(b, solid);
  // achter je: ingestort, geen weg terug
  for (const [z, r, h, seed] of [[4.2, 4.4, 2.0, 41], [14.4, 4.6, 1.7, 42]]) {
    // berg gruis met daar bovenop de losse brokken
    const q = new THREE.RingGeometry(0.01, r * 1.2, 36, 12).rotateX(-Math.PI / 2), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getZ(i), d = Math.hypot(x, y) / r; p.setY(i, Math.max(-0.05, h * 0.86 * (1 - d ** 1.3) + 0.13 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7) + 0.06 * Math.sin(x * 9 + y * 7))); }
    q.computeVertexNormals(); b.add('gruis', q.translate(-152.8, 0, z)); rubble(b, -152.8, z, 0, r, h * 0.92, 520, seed);
  }
  // wat je door de bogen heen nog ziet: braakland en een donkere huizenrij
  b.box('grass', -190, -0.1, -60, -144, 0.05, 0); b.box('facOld', -190, 0, -14, -160, 9.6, -3); b.box('roofDark', -190, 9.6, -14.3, -159.8, 10, -2.7); b.box('grass', -144, -0.05, -40, -80, 0.02, -8.9);
  solid(-200, -46, -150.4, 60);

  // looplamp aan een haak in de boog waar je begint, nog net aan
  b.add('kabel', new THREE.CylinderGeometry(0.008, 0.008, 1.5, 5).translate(-144.9, 4.85, 7.6)); b.add('hull', new THREE.CylinderGeometry(0.03, 0.07, 0.1, 12).translate(-144.9, 4.1, 7.6)); b.add('poleLamp', new THREE.SphereGeometry(0.045, 12, 8).translate(-144.9, 4.02, 7.6));
  level.bakeLights.push({ p: [-144.9, 3.95, 7.6], c: [5, 3.3, 1.7], g: 0, direct: true });

  // ---- controlepost ----
  const C = new THREE.Matrix4().makeRotationY(1.32).setPosition(-113.6, 0.02, 13.4);
  b.add('container', corrugated(6.05, 2.5, 2.44), C);
  { const p = part(b, C); for (const x of [-3.02, 3.02]) for (const z of [-1.2, 1.2]) p.box('container', x - 0.08, 0, z - 0.08, x + 0.08, 2.6, z + 0.08); for (const y of [0, 2.48]) for (const z of [-1.2, 1.2]) p.box('container', -3.02, y, z - 0.07, 3.02, y + 0.14, z + 0.07); for (const z of [-0.8, -0.25, 0.25, 0.8]) p.box('metal', -3.1, 0.15, z - 0.02, -3.06, 2.45, z + 0.02); p.add('ga', new THREE.PlaneGeometry(3.4, 2.1).rotateY(-Math.PI / 2).rotateY(Math.PI / 2).translate(0.2, 1.35, 1.262)); }
  for (const t of [-2.6, -1.3, 0, 1.3, 2.6]) colliders.push({ type: 'circle', x: -113.6 + Math.cos(1.32) * t, z: 13.4 - Math.sin(1.32) * t, r: 1.3 });
  fireBarrel(level, b, colliders, FIRE);
  // toegedekte lichamen op een rij op de stoep
  for (let i = 0; i < 4; i++) { b.add('laken', sheeted(0.62, 0.27, 1.85, i + 3, 12).rotateY(0.05 * (i - 1)).translate(-108.9 + i * 0.95, 0.11, 1.72)); solid(-109.25 + i * 0.95, 0.8, -108.55 + i * 0.95, 2.6); }
  // rood-witte hekken, deels omver
  for (const [x, z, ry, fall] of [[-119.5, 1.2, 1.5, 0], [-119.2, 7.4, 1.72, 0], [-118.2, 5.9, 0.6, 1]]) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(fall ? -1.5 : 0, ry, 0, 'YXZ')).setPosition(x, fall ? 0.06 : 0, z), p = part(b, m);
    for (const y of [0.45, 0.9]) p.box('redWhite', -0.95, y - 0.09, -0.02, 0.95, y + 0.09, 0.02);
    for (const s of [-0.9, 0.9]) { p.box('metal', s - 0.025, 0, -0.025, s + 0.025, 1, 0.025); p.box('tire', s - 0.12, 0, -0.25, s + 0.12, 0.1, 0.25); }
    if (!fall) colliders.push({ type: 'circle', x, z, r: 0.35 });
  }

  // ---- bus dwars over de straat ----
  const BR = 1.12, bx = -87.2, bz = 8.1;
  bus(b, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.03, BR, 0.012, 'YXZ')).setPosition(bx, -0.07, bz));
  for (let t = -4.7; t <= 4.7; t += 1.34) colliders.push({ type: 'circle', x: bx + Math.cos(BR) * t, z: bz - Math.sin(BR) * t, r: 1.28 });

  b.material('doek', new THREE.MeshStandardMaterial({ color: 0x4a453a, roughness: 1, side: THREE.DoubleSide }));
  b.material('drank', new THREE.MeshStandardMaterial({ color: 0x240305, roughness: 0.15, envMap: env }), { castShadow: false });
  terras(b, colliders);
  bushokje(b, -48.5, 9.45, colliders);
  rubble(b, -100.6, 1.3, 0.12, 1.3, 0.65, 130, 43); colliders.push({ type: 'circle', x: -100.6, z: 1.3, r: 0.9 });
  rubble(b, -70.5, 0.9, 0.12, 1.1, 0.5, 90, 44); colliders.push({ type: 'circle', x: -70.5, z: 0.9, r: 0.7 });

  const meshes = b.build(scene);
  for (const m of Object.values(meshes)) m.name = 'route:' + m.name;
  return meshes;
}

// Kleine spullen en begroeiing; alleen zichtbaar als je in de buurt bent (zie Level1._outdoor)
export function growRoute(level, parent, colliders) {
  const ps = new PropSet(), P = Math.PI, R = rng(61), g = [];
  const at = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
  const solid = (x, z, r) => colliders.push({ type: 'circle', x, z, r });
  for (const [x, z, ry] of [[-121.5, 5.2, 1.75], [-121, 12.6, 1.4], [-121.6, 15.3, 1.7], [-106.5, 8.6, 0.3], [-106.2, 14.9, 1.5]]) { ps.add('concrete_road_barrier_02', at(x, z > 8.4 && z < 10.4 ? 0.08 : 0, z, ry)); for (const t of [-0.6, 0, 0.6]) solid(x + Math.cos(ry) * t, z - Math.sin(ry) * t, 0.4); }
  ps.add('covered_car', at(-129.5, 0, L.street[0] + 1.0, P / 2)); colliders.push({ type: 'box', minX: -131.8, maxX: -127.2, minZ: 2.8, maxZ: 4.7 });
  for (const [x, z, r, s] of [[-114.6, 2.2, 0.4, 1], [-114.0, 2.0, 2, 0.85], [-82.6, -5.4, 1, 1], [-81.9, -6.2, 2.4, 1.1], [-81.1, -5.6, 0.2, 0.9], [-60.2, 10.4, 0.7, 0.9], [-136, 1.0, 1.4, 1]]) { ps.add('trashbag', at(x, 0.12, z, r, s)); solid(x, z, 0.25); }
  ps.add('metal_trash_can', at(-83.1, 0.12, -1.2, 0.8), { center: true, only: /can_rust$|can_rust |handle/ }); solid(-83.1, -1.2, 0.3);
  ps.add('plastic_crate_02', at(-115.3, 0, 5.3, 0.6)); ps.add('plastic_crate_02', at(-81, 0.12, -3.2, 1.2));
  // terrasstoelen: rond de tafel, en verderop een omgevallen setje; één stoel voor de trompettist
  const chair = (x, z, ry, k = 1, tip = 0) => { ps.add('outdoor_table_chair_set_01', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, ry, 0, 'YXZ')).setPosition(x, tip ? 0.35 : 0, z), { center: true, only: new RegExp(`chair_0${k}`), tint: 0x6a625c }); };
  const { x: tx, z: tz } = TERRACE;
  for (const s of TERRACE_SEATS) { chair(s.x, s.z, s.yaw + CHAIR_TURN); solid(s.x, s.z, 0.25); }
  chair(TRUMPET.x, TRUMPET.z, TRUMPET_YAW + CHAIR_TURN); solid(TRUMPET.x, TRUMPET.z, 0.3);
  chair(tx + 3.0, tz - 0.9, 0.8, 2, 1.5); chair(tx - 3.4, tz - 0.5, 2.2, 2); chair(tx + 4.5, tz + 0.7, 4.2, 1); solid(tx - 3.4, tz - 0.5, 0.35); solid(tx + 4.5, tz + 0.7, 0.35); solid(tx + 3, tz - 0.9, 0.4);
  ps.add('outdoor_table_chair_set_01', at(tx - 4.2, 0, tz - 0.4, 0.4), { center: true, only: /table_chair_set_01_table/ }); solid(tx - 4.2, tz - 0.4, 0.45);
  for (const [x, z] of [[-95.5, 7.2], [-116.5, 1.6]]) ps.add('old_tyre', at(x, 0.02, z, x));
  for (const x of [-138, -104, -73, -50]) ps.add('water_manhole_cover', at(x, -0.045, 6.4, x));
  ps.add('dead_tree_trunk_02', at(-141, -0.05, 9.4, 0.3, 0.75)); for (const d of [-1, 0, 1]) solid(-141 + d, 9.4, 0.5);
  for (let x = -142; x < -26; x += 5.4) ps.add('dry_branches_medium_01', at(x + R() * 2, 0.1, L.grass[0] + 0.4 + R() * 1.1, R() * 6, 0.6 + R() * 0.5), { center: true, only: new RegExp(`01_${'abc'[Math.floor(R() * 3)]}`) });
  for (const [x, z, s] of [[-134.6, 9.4, 3], [-102.5, 9.4, 3.2]]) ps.add('shrub_04', at(x, 0.08, z, x, s), { center: true });
  for (const [x, z, s] of [[-138.4, -0.7, 1.2], [-141.5, -1.5, 1.3], [-143.4, 0.5, 1], [-105.3, 0.5, 1], [-83.4, 0.4, 1]]) ps.add('fern_02', at(x, 0.11, z, x * 3, s), { center: true, only: new RegExp(`02_${'abcd'[Math.floor(R() * 4)]}\\b`) });
  for (let i = 0; i < 12; i++) ps.add('nettle_plant', at(-143 + R() * 100, 0.08, L.grass[0] + 0.15 + R() * 1.6, R() * 6, 1.4 + R() * 1.6), { center: true, only: new RegExp(`plant_(medium_a|small_b|tall_a)_`.replace('(medium_a|small_b|tall_a)', ['medium_a', 'small_b', 'tall_a'][i % 3])) });
  ps.build(parent, { env: level.env });

  const f = new Flora(14), up = [0, 1, 0], big = { size: 1.05, steps: 0.42 };
  for (const ox of ROW.blocks) {
    const skip = (x, y) => y > 8.3 || (Math.abs(x - ox) < 0.9 && y < 5);
    f.climb(frame([0, 0.12, 0.02], [1, 0, 0], up), [[ox - 4.9, 0], [ox + 3.5, 0], [ox + 8, 0], [ox + 8.7, 0]], { up: 8, width: 1.6, ...big, skip });
    f.climb(frame([0, 0.12, 0.66], [1, 0, 0], up), [[ox - 8.4, 0]], { up: 7, width: 0.8, ...big });
  }
  f.climb(frame([ROW.x1 + 0.32, 0.12, 0], [0, 0, -1], up), [[0.6, 0], [2.2, 0], [4.5, 0]], { up: 7, width: 1.2, ...big });
  // viaduct: slierten boven de bogen en klimop tegen de pijlers
  f.hang(frame([VIADUCT.x1 + 0.12, 7.1, 0], [0, 0, -1], up), -18.5, 0, { len: 2.3, step: 0.55 });
  f.climb(frame([VIADUCT.x1 + 0.03, 0, 0], [0, 0, -1], up), [[-9.4, 0], [-8.8, 0], [-10, 0], [0.6, 0], [1.6, 0]], { up: 6.5, width: 0.7, ...big });
  f.hang(frame([0, 8.7, 1.06], [1, 0, 0], up), ROW.x0, ROW.x1, { len: 2, step: 1.2 });
  // nieuwbouwrij: verder begroeid
  f.climb(frame([0, 0.12, -0.26], [1, 0, 0], up), [[-78.6, 0], [-71, 0], [-63, 0], [-54.5, 0], [-46, 0], [-39, 0]], { up: 8, width: 1.8, ...big });
  // bus en container krijgen een laagje blad
  for (const [x, z, r] of [[-140, 0, 0.8], [-137.9, 0.4, 0.7], [-119.4, 0.5, 0.7], [-101.8, 0.4, 0.7], [-84.2, 0.4, 0.6], [-110.9, 9.5, 0.7], [-92.7, 9.6, 0.8], [-70, 9.6, 0.7], [-56, 9.5, 0.6], [-44, 9.6, 0.8]]) f.bush(x, 0.1, z, r);
  for (let x = -142; x < -30; x += 3.4) f.litter(x, 9.4, 0.1, 0.9, 2, 0.95).litter(x + 1, x % 2 ? 8.0 : 3.1, 0, 1.4, 2, 0.75);
  f.litter(-141, 5, 0, 3, 12, 0.8).litter(-113, 6, 0, 3, 8, 0.8).litter(-82, -4, 0.12, 1.2, 8, 0.7).litter(-93, 4, 0, 2.5, 7, 0.8);
  f.build(parent, 'klimop route');

  for (let i = 0; i < 620; i++) g.push([-143.5 + R() * 120, 0.09, 8.5 + R() * 1.8, 0.7 + R() * 1.1]);
  for (let i = 0; i < 170; i++) { const x = -143 + R() * 118, s = i % 3; g.push([x, s === 0 ? 0.115 : -0.004, s === 0 ? 2.57 + R() * 0.05 : s === 1 ? 2.79 + R() * 0.08 : 8.25 - R() * 0.1, 0.4 + R() * 0.6]); }
  for (let i = 0; i < 60; i++) g.push([-143.8 + R() * 5.6, 0.12, -R() * 5, 0.8 + R()]);
  grass(parent, g.filter(([x, , z]) => Math.hypot(x + 48.5, (z - 9.45) * 1.6) > 1.9), 19);
  return makeFire(parent, FIRE);
}
