import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hold } from './model.js';

// Handen en onderarmen. Het handmodel (generic-hand uit WebXR Input Profiles, MIT) heeft losse botjes; de vingers
// sluiten hier één keer om het voorwerp tot ze het raken en liggen daarna vast. De onderarm groeit uit dezelfde huid
// en draait tijdens het spelen in de pols mee (botje 1), zodat hij naar de elleboog blijft wijzen.
// Ruststand rechterhand: vingers naar -y, arm naar +y, handpalm naar -x, duim naar -z. Links is het spiegelbeeld in x.

let src = null;
export async function loadHand() {
  const g = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'weapon/hand.glb');
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (o.isSkinnedMesh) src = o; });
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { smoothstep, lerp } = THREE.MathUtils;
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const PH = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'];
const key = (n) => n.replace(/[^a-z]/g, '');
const turn = (p, axis, a) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(axis, a)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));

let base = null; // samengevoegde huid zonder afgesloten pols, met open rand
function prepare() {
  if (base) return base;
  const g = src.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index, id = new Map(), map = [], pos = [], skin = [];
  for (let i = 0; i < P.count; i++) {
    const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
    if (!id.has(k)) { id.set(k, pos.length); pos.push(V().fromBufferAttribute(P, i)); skin.push([0, 1, 2, 3].map((c) => [J.getComponent(i, c), W.getComponent(i, c)]).filter((q) => q[1] > 0)); }
    map[i] = id.get(k);
  }
  const faces = [], next = new Map();
  for (let i = 0; i < ix.count; i += 3) { const f = [0, 1, 2].map((c) => map[ix.getX(i + c)]); if (new Set(f).size === 3 && f.every((v) => pos[v].y < 0.0585)) faces.push(f); }
  const E = new Set(); for (const f of faces) for (let c = 0; c < 3; c++) E.add(f[c] + '_' + f[(c + 1) % 3]);
  for (const e of E) { const [a, b] = e.split('_').map(Number); if (!E.has(b + '_' + a)) next.set(b, a); }
  // langste gesloten rand = de pols
  let loop = []; const seen = new Set();
  for (const s of next.keys()) { if (seen.has(s)) continue; const l = []; let v = s; while (v !== undefined && !seen.has(v)) { seen.add(v); l.push(v); v = next.get(v); } if (l.length > loop.length) loop = l; }
  const bones = new Map(src.skeleton.bones.map((b) => [key(b.name), V().setFromMatrixPosition(b.matrixWorld)]));
  return (base = { pos, skin, faces, loop, bones, order: src.skeleton.bones.map((b) => key(b.name)) });
}

// Vingers sluiten tot ze iets raken. sdf(punt in handruimte) = afstand tot het voorwerp
function close({ curl, thumb, spread = [0, 0, 0, 0], sdf, fit = [1, 1, 1, 1, 1] }) {
  const B = prepare().bones, D = new Map(), at = (n) => B.get(key(n)), Zc = V(0, 0, 1);
  const gap = (m, a, b, r) => { let d = 9; for (let i = 1; i <= 5; i++) d = Math.min(d, sdf(a.clone().lerp(b, i / 5).applyMatrix4(m)) - r); return d; };
  // draait een kootje dicht tot het (of een kootje verderop) ergens tegenaan komt
  const shut = (m, J, k, axis, sign, a, top, r) => {
    const g = (q) => { const n = m.clone().multiply(turn(J[k], axis, sign * q)); let d = 9; for (let i = k; i < 3; i++) d = Math.min(d, gap(n, J[i], J[i + 1], r[i])); return d; };
    let d = g(a); while (a < top) { const e = g(a + 0.03); if (e < 0.0005 && e < d - 1e-5) return [a, true]; d = e; a += 0.03; } return [a, false];
  };
  FINGERS.forEach((f, i) => {
    const J = [...PH.map((p) => at(`${f}-${p}`)), at(`${f}-tip`)], r = [0.0085, 0.008, 0.0072].map((q) => q * (i === 3 ? 0.88 : 1));
    let m = turn(J[0], V(1, 0, 0), spread[i]);
    for (let k = 0; k < 3; k++) {
      let a = curl[i][k];
      if (sdf && fit[i]) { const [q, hit] = shut(m, J, k, Zc, -1, k ? 0.12 : -0.15, [1.45, 1.75, 1.15][k], r); a = hit ? q : curl[i][k]; }
      m = m.clone().multiply(turn(J[k], Zc, -a)); D.set(key(`${f}-${PH[k]}`), m);
    }
    D.set(key(`${f}-tip`), m);
  });
  const bend = V(0.86, -0.48, 0).normalize(), T = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], J = T.map(at);
  let m = turn(J[0], V(0, 1, 0), thumb[0]).multiply(turn(J[0], bend, thumb[3] || 0)); D.set(key(T[0]), m);
  for (let k = 1; k < 3; k++) {
    let a = thumb[k];
    if (sdf && fit[4]) { const [q, hit] = shut(m, J, k, bend, 1, -0.3, 1.1, [0.0095, 0.0095, 0.009]); a = hit ? q : thumb[k]; }
    m = m.clone().multiply(turn(J[k], bend, a)); D.set(key(T[k]), m);
  }
  D.set(key('thumb-tip'), m);
  return D;
}

// Doorsnede van de onderarm op s meter vanaf de pols: halve dikte (x) en halve breedte (z)
const ARM = [[0, 0.0195, 0.0285], [0.03, 0.0205, 0.0285], [0.07, 0.027, 0.032], [0.12, 0.036, 0.0385], [0.17, 0.042, 0.0435], [0.24, 0.0445, 0.0465], [0.45, 0.046, 0.048]];
function section(s) {
  let i = 0; while (i < ARM.length - 2 && s > ARM[i + 1][0]) i++;
  const a = ARM[i], b = ARM[i + 1], t = smoothstep(s, a[0], b[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Eén keer verfijnen en afronden (Loop). Per punt: plaats (0-2), ruststand (3-5), meedraaien met de arm (6)
function refine(pts, faces) {
  const edge = new Map(), near = pts.map(() => new Set()), rim = pts.map(() => []), out = pts.map((p) => p.slice()), n = pts[0].length;
  const ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  for (const f of faces) for (let c = 0; c < 3; c++) { const a = f[c], b = f[(c + 1) % 3], o = f[(c + 2) % 3], k = ek(a, b); near[a].add(b); near[b].add(a); if (!edge.has(k)) edge.set(k, { a, b, o: [] }); edge.get(k).o.push(o); }
  for (const e of edge.values()) if (e.o.length === 1) { rim[e.a].push(e.b); rim[e.b].push(e.a); }
  pts.forEach((p, i) => {
    if (rim[i].length) { for (let k = 0; k < n; k++) out[i][k] = 0.75 * p[k] + 0.125 * (pts[rim[i][0]][k] + pts[rim[i][1] ?? rim[i][0]][k]); return; }
    const m = near[i].size, be = m === 3 ? 3 / 16 : 3 / (8 * m); for (let k = 0; k < n; k++) { let s = 0; for (const j of near[i]) s += pts[j][k]; out[i][k] = p[k] * (1 - m * be) + s * be; }
  });
  for (const e of edge.values()) { e.i = out.length; const A = pts[e.a], B = pts[e.b]; out.push(A.map((_, k) => (e.o.length === 2 ? 0.375 * (A[k] + B[k]) + 0.125 * (pts[e.o[0]][k] + pts[e.o[1]][k]) : 0.5 * (A[k] + B[k])))); }
  const F = []; for (const [a, b, c] of faces) { const x = edge.get(ek(a, b)).i, y = edge.get(ek(b, c)).i, z = edge.get(ek(c, a)).i; F.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
  return [out, F];
}

// Huidskleur: knokkels en vingertoppen roder, handpalm lichter, vuil in de plooien, aderen op de onderarm
function tint(r, nx, bones, c) {
  let red = 0, dark = 0;
  const back = smoothstep(nx, -0.1, 0.6);
  for (const f of FINGERS) {
    red += 0.6 * Math.exp(-((r.distanceTo(bones.get(key(f + '-tip'))) / 0.012) ** 2));
    for (const p of PH) { const j = bones.get(key(`${f}-${p}`)), d = Math.exp(-(((r.y - j.y) / 0.0045) ** 2) - (((r.z - j.z) / 0.009) ** 2)); red += 0.5 * d * back; dark += 0.35 * d * (0.4 + 0.6 * (1 - back)); }
  }
  red += 0.6 * Math.exp(-((r.distanceTo(bones.get('thumbtip')) / 0.014) ** 2));
  const palm = (1 - back) * smoothstep(-r.y, -0.05, 0.0) * 0.12;
  const vein = r.y > 0.05 ? Math.max(0, 1 - Math.abs(Math.sin(r.z * 105 + Math.sin(r.y * 34) * 1.3 + 0.6)) * 5) * smoothstep(r.y, 0.06, 0.1) * 0.16 : 0;
  const g = 0.94 + 0.05 * Math.sin(r.x * 160 + r.y * 90) * Math.sin(r.z * 130 - r.y * 60);
  c.push((1 + palm - vein) * g * (1 - dark * 0.45), (1 - red * 0.2 + palm - vein * 0.7) * g * (1 - dark * 0.55), (1 - red * 0.24 + palm - vein * 0.35) * g * (1 - dark * 0.6));
}

// Huid van hand en onderarm in één vingerstand. De punten en vlakken zijn bij elke stand dezelfde.
function flesh(p) {
  const { pos, skin, faces, loop, order } = prepare(), D = close(p), I = new THREE.Matrix4(), v = V();
  const C = loop.reduce((a, i) => a.add(pos[i]), V()).divideScalar(loop.length);
  let pts = pos.map((q, i) => {
    const a = V(); let s = 0; for (const [j, w] of skin[i]) { a.addScaledVector(v.copy(q).applyMatrix4(D.get(order[j]) || I), w); s += w; } a.divideScalar(s || 1);
    return [a.x, a.y, a.z, q.x, q.y, q.z, smoothstep(q.y, 0.03, C.y + 0.02)];
  });
  // onderarm: ringen vanaf de pols, vloeiend van de vorm van de hand naar een ovaal
  let F = faces.map((f) => f.slice()), prev = loop; const n = loop.length, S = [0.012, 0.026, 0.045, 0.068, 0.095, 0.125, 0.155, 0.19, 0.23];
  for (const s of S) {
    const [rx, rz] = section(s), mix = smoothstep(s, 0, 0.04), ring = loop.map((i) => {
      const q = pos[i], a = Math.atan2((q.z - C.z) / 0.0285, (q.x - C.x) / 0.0195), flex = 0.0025 * Math.sin(a * 2 + 0.6) * smoothstep(s, 0.05, 0.14);
      const x = lerp(q.x, C.x + Math.cos(a) * (rx + flex), mix), z = lerp(q.z, C.z + Math.sin(a) * (rz + flex), mix), y = lerp(q.y, C.y, mix) + s;
      pts.push([x, y, z, x, y, z, smoothstep(y, 0.03, C.y + 0.02)]); return pts.length - 1;
    });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([prev[i], prev[j], ring[i]], [prev[j], ring[j], ring[i]]); }
    prev = ring;
  }
  [pts, F] = refine(pts, F);
  return { pts, F, C, D };
}
const normals = (pts, F, from) => { const g = new THREE.BufferGeometry(); g.setIndex(F.flat()); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((q) => q.slice(from, from + 3)), 3)); g.computeVertexNormals(); return g.attributes.normal; };

// list: vingerstanden. De eerste is de vorm zelf, de andere zijn vormen om vloeiend naartoe te gaan
function skinned(side, list) {
  const { bones } = prepare(), made = list.map(flesh), { pts, F, C } = made[0], rn = normals(pts, F, 3);
  // textuur volgt de huid in ruststand (rekt niet mee met gebogen vingers); een punt op een naad komt er twee keer in
  const seen = new Map(), use = [], idx = [], uv = [], skinTint = [], col = [], r = V();
  for (const f of F) {
    const nx = Math.abs(rn.getX(f[0]) + rn.getX(f[1]) + rn.getX(f[2])), nz = Math.abs(rn.getZ(f[0]) + rn.getZ(f[1]) + rn.getZ(f[2])), ax = nx >= nz ? 5 : 3;
    for (const v of f) {
      const k = v * 2 + (ax === 3 ? 1 : 0);
      if (!seen.has(k)) { seen.set(k, use.length); use.push(v); const q = pts[v]; uv.push(q[ax] / 0.07 + (ax === 3 ? 0.37 : 0), q[4] / 0.07); }
      idx.push(seen.get(k));
    }
  }
  pts.forEach((q, i) => tint(r.set(q[3], q[4], q[5]), rn.getX(i), bones, skinTint));
  const g = new THREE.BufferGeometry(), si = new Uint16Array(use.length * 4), sw = new Float32Array(use.length * 4);
  use.forEach((v, i) => { col.push(skinTint[v * 3], skinTint[v * 3 + 1], skinTint[v * 3 + 2]); si[i * 4 + 1] = 1; sw[i * 4] = 1 - pts[v][6]; sw[i * 4 + 1] = pts[v][6]; });
  g.setIndex(idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const shapes = made.map((m) => {
    const n = normals(m.pts, F, 0);
    return [new THREE.Float32BufferAttribute(use.flatMap((v) => [m.pts[v][0] * side, m.pts[v][1], m.pts[v][2]]), 3), new THREE.Float32BufferAttribute(use.flatMap((v) => [n.getX(v) * side, n.getY(v), n.getZ(v)]), 3)];
  });
  morph(g, shapes);
  if (side < 0) for (let k = 0; k < idx.length; k += 3) { const b = idx[k + 1]; g.index.setX(k + 1, idx[k + 2]); g.index.setX(k + 2, b); }
  return { g, C, bones, Ds: made.map((m) => m.D) };
}
function morph(g, shapes) {
  g.setAttribute('position', shapes[0][0]); g.setAttribute('normal', shapes[0][1]);
  if (shapes.length > 1) { g.morphAttributes.position = shapes.slice(1).map((q) => q[0]); g.morphAttributes.normal = shapes.slice(1).map((q) => q[1]); }
}

function mirror(g) {
  g.scale(-1, 1, 1);
  const i = g.index; for (let k = 0; k < i.count; k += 3) { const b = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, b); }
  return g;
}

// Nagels: gebogen plaatjes op de bovenkant van de vingertoppen
function nails(D, bones, side) {
  const list = [...FINGERS.map((f, i) => [`${f}-phalanx-distal`, `${f}-tip`, [0.0052, 0.0055, 0.0052, 0.0043][i], 0.0058]), ['thumb-phalanx-distal', 'thumb-tip', 0.0066, 0.0066]], out = [];
  for (const [a, b, w, lift] of list) {
    const A = bones.get(key(a)), B = bones.get(key(b)), Y = B.clone().sub(A).normalize(), up = a.startsWith('thumb') ? V(0.42, 0.5, -0.1).cross(Y).cross(Y).negate() : V(1, 0, 0);
    const X = up.addScaledVector(Y, -up.dot(Y)).normalize(), Z = X.clone().cross(Y), g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, 1.25);
    g.scale(w, 0.0024, w * 1.25); g.applyMatrix4(new THREE.Matrix4().makeBasis(Z, X, Y).setPosition(A.clone().lerp(B, 0.82).addScaledVector(X, lift - 0.0006))); g.applyMatrix4(D.get(key(a)));
    if (side < 0) mirror(g); out.push(g);
  }
  return out;
}

// Opgestroopte mouw van het houthakkershemd: twee omgeslagen banden en daarboven de losse stof
function sleeve() {
  const prof = []; const roll = (s0, s1, r0, r) => { for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); prof.push([lerp(s0, s1, (1 - Math.cos(a)) / 2), r0 + r * Math.sin(a) ** 0.55]); } };
  roll(0.158, 0.2, 0.001, 0.0095); roll(0.192, 0.232, 0.004, 0.0085);
  for (let i = 0; i <= 9; i++) prof.push([0.226 + i * 0.026, 0.007 + 0.004 * smoothstep(i, 0, 3)]);
  const N = 44, pos = [], uv = [], idx = []; let len = 0;
  prof.forEach(([s, r], j) => {
    if (j) len += Math.hypot(s - prof[j - 1][0], r - prof[j - 1][1]);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, [rx, rz] = section(s), band = j < 18, cr = band ? 0.0016 * Math.sin(a * 3 + (j < 9 ? 0 : 2)) + 0.0009 * Math.sin(a * 11 + s * 90) : (0.0035 * Math.sin(a * 2 + s * 55) + 0.0025 * Math.sin(a * 5 - s * 80 + 1)) * smoothstep(s, 0.226, 0.25);
      const q = r + cr, wob = band ? 0.0025 * Math.sin(a + (j < 9 ? 0.5 : 2.4)) : 0;
      pos.push(Math.cos(a) * (rx + q), s + wob, Math.sin(a) * (rz + q)); uv.push(i / N * 5 + (band ? (j < 9 ? 0.21 : 0.55) : 0), len / 0.056 + (band ? 0.013 * Math.sin(a) : 0));
      if (j && i) { const c = j * (N + 1) + i; idx.push(c - N - 2, c - N - 1, c - 1, c - 1, c - N - 1, c); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// side: 1 rechts, -1 links; p: één vingerstand of een lijst. Geeft een groep met .aim(plek van de elleboog in de wereld)
// en .shape(gewichten): hoeveel van elke stand (samen 1)
export function hand(M, side, p, extra) {
  const list = Array.isArray(p) ? p : [p], { g, C, Ds, bones } = skinned(side, list), D = Ds[0], group = new THREE.Group();
  const root = new THREE.Bone(), wrist = new THREE.Bone(); wrist.position.set(C.x * side, C.y, C.z); root.add(wrist); root.updateMatrixWorld(true);
  const mesh = hold(new THREE.SkinnedMesh(g, M.skin)); mesh.add(root); mesh.bind(new THREE.Skeleton([root, wrist]), new THREE.Matrix4());
  const ng = Ds.map((d) => mergeGeometries(nails(d, bones, side))); morph(ng[0], ng.map((q) => [q.attributes.position, q.attributes.normal]));
  const nail = hold(new THREE.Mesh(ng[0], M.nail));
  group.add(mesh, nail);
  const sl = sleeve(); if (side < 0) mirror(sl); wrist.add(hold(new THREE.Mesh(sl, M.plaid)));
  if (extra) wrist.add(extra);
  const up = V(0, 1, 0), d = V();
  group.aim = (elbow) => wrist.quaternion.setFromUnitVectors(up, group.worldToLocal(d.copy(elbow)).sub(wrist.position).normalize());
  group.shape = (w) => { for (const m of [mesh, nail]) for (let i = 1; i < list.length; i++) m.morphTargetInfluences[i - 1] = w[i]; };
  // punt tussen duim en wijsvinger, om iets vast te pakken
  group.pinches = Ds.map((q) => { const it = bones.get('indexfingertip').clone().applyMatrix4(q.get('indexfingertip')), tt = bones.get('thumbtip').clone().applyMatrix4(q.get('thumbtip')); it.add(tt).multiplyScalar(0.5); it.x *= side; return it; });
  return group;
}
export { section };
