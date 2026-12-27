import * as THREE from 'three';

// Portiekflat uit de jaren 30, losjes gebaseerd op de referentiefoto (geen echt adres).
// Assen: x langs de gevel, z naar de straat (+), y omhoog. Voorgevel op z = 0.

export const H = {
  F1: 2.75, // vloer eerste verdieping
  EAVE: 8.6, // dakgoot
  RIDGE: 12.9,
  DEPTH: 8.9,
  WALL: 0.33,
  sill1: 3.55, head1: 5.25,
  sill2: 6.45, head2: 8.1,
  stairZ0: 1.0, // onderste trede (steekt buiten de gevel uit)
  steps: 15,
};
H.rise = H.F1 / H.steps;
H.tread = 0.25;
H.stairTopZ = H.stairZ0 - H.steps * H.tread; // ≈ -2.9
H.landingZ = -5.6;
H.doorZ0 = -5.2; // voordeur appartement, scharnier aan deze kant
H.doorZ1 = -4.3;
H.BLOCK = 17.9; // breedte van één portiekblok
H.HALF = 8.95;
// uitstekende woonkamer (risaliet) met schuine hoek, zoals op de plattegrond
H.RIS = { x0: -8.95, x1: -5.4, front: 0.64, cx: -6.05, win0: -8.25, win1: -6.2 };
H.doorH = 2.1;

const UP = new THREE.Vector3(0, 1, 0);

// Wand met gaten (ramen/deuren), geëxtrudeerd naar binnen.
function wall(batch, key, x0, x1, y0, y1, holes, depth = H.WALL) {
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
  for (const h of holes) {
    const p = new THREE.Path();
    p.moveTo(h[0], h[2]); p.lineTo(h[0], h[3]); p.lineTo(h[1], h[3]); p.lineTo(h[1], h[2]); p.lineTo(h[0], h[2]);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth);
  batch.add(key, g);
}

// Verticaal prisma met grondvlak (x,z)-punten, van y0 tot y1.
function prism(batch, key, pts, y0, y1) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  batch.add(key, g);
}

// Raam op een lijnstuk a->b (gezien van buiten, links naar rechts). inset = hoe ver het kozijn terugligt.
function windowOnSegment(batch, a, b, y0, y1, { inset = 0.1, mullions = [], transom = true, glass = 'glass', sill = false } = {}) {
  const t = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]);
  const W = t.length();
  t.normalize();
  const n = new THREE.Vector3(-t.z, 0, t.x);
  const m = new THREE.Matrix4().makeBasis(t, UP, n).setPosition(a[0], 0, a[1]);
  const f = 0.07, d = 0.09;
  const zb = -inset - d, zf = -inset;
  const box = (x0, x1, yy0, yy1, z0 = zb, z1 = zf) => {
    const g = new THREE.BoxGeometry(x1 - x0, yy1 - yy0, z1 - z0);
    g.translate((x0 + x1) / 2, (yy0 + yy1) / 2, (z0 + z1) / 2);
    batch.add('frame', g, m);
  };
  box(0, f, y0, y1); box(W - f, W, y0, y1);
  box(0, W, y1 - f, y1); box(0, W, y0, y0 + f);
  for (const k of mullions) box(W * k - f / 2, W * k + f / 2, y0, y1);
  if (transom && y1 - y0 > 1.2) box(0, W, y1 - 0.42, y1 - 0.42 + f * 0.8);
  if (sill) {
    const g = new THREE.BoxGeometry(W + 0.1, 0.06, inset + 0.08);
    g.translate(W / 2, y0 - 0.03, (-inset + 0.08) / 2);
    batch.add('concrete', g, m);
  }
  const gl = new THREE.PlaneGeometry(W, y1 - y0);
  gl.translate(W / 2, (y0 + y1) / 2, zb + 0.03);
  batch.add(glass, gl, m);
}

function flatWindow(batch, x0, x1, y0, y1, opts = {}) {
  windowOnSegment(batch, [x0, 0], [x1, 0], y0, y1, { sill: true, ...opts });
}

// Profiel in het (z,y)-vlak, uitgetrokken over de x-as vanaf x0 met breedte w.
function sideProfile(batch, key, pts, x0, w) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  batch.add(key, g);
}

// Erker: uitbouw met schuine zijkanten. c = midden, w = breedte aan de muur, p = uitsteek.
function bay(batch, c, y0, y1, bands, w = 3.0, p = 0.5, glassFor = () => 'glass') {
  const A = [c - w / 2, 0], B = [c - w / 2 + p, p], C = [c + w / 2 - p, p], D = [c + w / 2, 0];
  const poly = [A, B, C, D, [D[0], -0.05], [A[0], -0.05]];
  let y = y0;
  bands.forEach(([s, h], i) => {
    prism(batch, 'brick', poly, y, s);
    const g = glassFor(i);
    windowOnSegment(batch, A, B, s, h, { inset: 0.02, glass: g, transom: false });
    windowOnSegment(batch, B, C, s, h, { inset: 0.02, glass: g, mullions: [0.5] });
    windowOnSegment(batch, C, D, s, h, { inset: 0.02, glass: g, transom: false });
    // stenen afdekking onder het raam
    prism(batch, 'concrete', [[A[0] - 0.04, 0], [B[0] - 0.03, p + 0.05], [C[0] + 0.03, p + 0.05], [D[0] + 0.04, 0]], s - 0.05, s);
    y = h;
  });
  prism(batch, 'brick', poly, y, y1);
  prism(batch, 'concrete', [[A[0] - 0.05, 0], [B[0] - 0.04, p + 0.06], [C[0] + 0.04, p + 0.06], [D[0] + 0.05, 0]], y1, y1 + 0.08);
}

// Uitstekend deel met een schuine hoek rechts: voorraam + raam in de schuine hoek, per verdieping.
function risalit(batch, X, y0, y1, bands, key, glassFor) {
  const R = H.RIS;
  const A = [X(R.x0), 0], B = [X(R.x0), R.front], Cc = [X(R.cx), R.front], D = [X(R.x1), 0];
  // hol van binnen: daar ligt de woonkamer
  const poly = [A, B, Cc, D, [X(-5.82), 0], [X(-6.19), 0.36], [X(-8.62), 0.36], [X(-8.62), 0]];
  let y = y0;
  bands.forEach(([s, h], i) => {
    prism(batch, key, poly, y, s);
    // pijler links van het voorraam
    prism(batch, key, [A, B, [X(R.win0), R.front], [X(R.win0), 0.36], [X(-8.62), 0.36], [X(-8.62), 0]], s, h);
    const g = glassFor(i);
    windowOnSegment(batch, [X(R.win0), R.front], Cc, s, h, { inset: 0.08, glass: g, mullions: [0.33, 0.66] });
    windowOnSegment(batch, Cc, D, s, h, { inset: 0.08, glass: g, transom: false });
    prism(batch, 'concrete', [[X(R.win0), R.front - 0.1], [X(R.win0), R.front + 0.05], [Cc[0] + 0.02, R.front + 0.05], [D[0] + 0.04, -0.02], [D[0] - 0.08, -0.02]], s - 0.05, s);
    y = h;
  });
  prism(batch, key, poly, y, y1);
}

// Eén portiekblok van 16 m breed, midden op ox.
export function buildBlock(batch, ox, { lit = false } = {}) {
  const X = (x) => ox + x;
  const { F1, EAVE, sill1, head1, sill2, head2 } = H;
  const bandsUpper = [[sill1, head1], [sill2, head2]];

  const R = H.RIS, HB = H.HALF;
  // Plint (donkere steen), links en rechts van de trap
  wall(batch, 'plinth', X(R.x1), X(-0.8), 0, F1, [
    [X(-4.6), X(-3.7), 0.05, 2.3],
    [X(-2.3), X(-1.4), 1.2, 2.2],
  ]);
  wall(batch, 'plinth', X(0.8), X(HB), 0, F1, [
    [X(1.4), X(3.0), 0.8, 2.35],
    [X(3.3), X(4.15), 0.05, 2.3],
    [X(4.4), X(7.4), 0.3, 2.6],
  ]);
  // Bovenbouw (rode baksteen)
  wall(batch, 'brick', X(R.x1), X(-0.8), F1, EAVE, [
    [X(-3.3), X(-1.9), sill1, head1],
    [X(-3.3), X(-1.9), sill2, head2],
  ]);
  wall(batch, 'brick', X(0.8), X(HB), F1, EAVE, [
    [X(1.6), X(3.0), sill1, head1],
    [X(1.6), X(3.0), sill2, head2],
    [X(4.4), X(7.4), 2.9, 8.4],
  ]);
  wall(batch, 'brick', X(-0.8), X(0.8), 5.0, EAVE, [[X(-0.5), X(0.5), 5.6, 8.2]]);

  // Lichte band tussen plint en bovenbouw
  batch.box('concrete', X(R.x1), F1, -0.02, X(-0.8), F1 + 0.16, 0.05);
  batch.box('concrete', X(0.8), F1, -0.02, X(HB), F1 + 0.16, 0.05);

  // Ramen
  flatWindow(batch, X(-2.3), X(-1.4), 1.2, 2.2, { transom: false });
  flatWindow(batch, X(1.4), X(3.0), 0.8, 2.35, { mullions: [0.5] });
  flatWindow(batch, X(-3.3), X(-1.9), sill1, head1, { mullions: [0.5], glass: ox === 0 ? 'glass' : 'glassCurtain' });
  flatWindow(batch, X(-3.3), X(-1.9), sill2, head2, { mullions: [0.5] });
  flatWindow(batch, X(1.6), X(3.0), sill1, head1, { mullions: [0.5], glass: 'glassCurtain' });
  flatWindow(batch, X(1.6), X(3.0), sill2, head2, { mullions: [0.5] });
  windowOnSegment(batch, [X(-0.5), 0], [X(0.5), 0], 5.6, 8.2, { mullions: [0.5], inset: 0.12 }); // trappenhuis

  // Uitstekende woonkamer links (alle verdiepingen) en erker rechts
  risalit(batch, X, 0, F1, [[0.8, 2.35]], 'plinth', () => 'glassCurtain');
  batch.box('concrete', X(R.x0) - 0.02, F1, -0.02, X(R.cx), F1 + 0.16, R.front + 0.05);
  risalit(batch, X, F1 + 0.16, EAVE - 0.05, bandsUpper, 'brick', (i) => (lit && i === 0 ? 'glassLit' : i === 1 ? 'glassCurtain' : 'glass'));
  bay(batch, X(5.9), 0.12, EAVE - 0.2, [[0.75, 2.35], ...bandsUpper], 3.0, 0.5, (i) => (i === 1 ? 'glassCurtain' : 'glass'));

  // Voordeuren beneden (hout) met bovenlicht
  for (const [a, b] of [[-4.6, -3.7], [3.3, 4.15]]) {
    batch.box('wood', X(a), 0.05, -0.2, X(b), 2.05, -0.14);
    batch.box('frame', X(a), 2.05, -0.2, X(b), 2.1, -0.12);
    windowOnSegment(batch, [X(a), 0], [X(b), 0], 2.1, 2.3, { inset: 0.12, transom: false });
  }

  // Portiek met trap
  const { rise, tread, stairZ0, steps, landingZ } = H;
  for (let i = 0; i < steps; i++) {
    batch.box('granite', X(-0.8), 0, stairZ0 - (i + 1) * tread, X(0.8), (i + 1) * rise, stairZ0 - i * tread);
    batch.box('granite', X(-0.8), (i + 1) * rise - 0.012, stairZ0 - i * tread - 0.02, X(0.8), (i + 1) * rise + 0.004, stairZ0 - i * tread + 0.02); // neus van de trede
  }
  batch.box('concrete', X(-0.8), 0, landingZ, X(0.8), F1, H.stairTopZ);
  // wangen van de trap (buiten) en zijmuren (binnen)
  // schuin oplopende bakstenen wangen met betonnen afdekking, zoals op de foto
  const yTop = 0.55 + (stairZ0 / tread) * rise;
  for (const [x0, w] of [[-1.1, 0.3], [0.8, 0.3]]) {
    sideProfile(batch, 'plinth', [[stairZ0, 0], [0, 0], [0, yTop], [stairZ0, 0.55]], X(x0), w);
    sideProfile(batch, 'concrete', [[stairZ0 + 0.03, 0.55], [-0.02, yTop], [-0.02, yTop + 0.07], [stairZ0 + 0.03, 0.62]], X(x0 - 0.03), w + 0.06);
  }
  batch.box('plinth', X(-1.0), 0, landingZ - 0.2, X(-0.8), F1, 0);
  batch.box('plinth', X(0.8), 0, landingZ - 0.2, X(1.0), F1, 0);
  if (lit) {
    // opening voor de voordeur van het appartement (scharnierende deur wordt los gebouwd)
    // het metselwerk stopt 3 cm achter het kozijn: in hetzelfde vlak flikkeren steen en hout door elkaar
    batch.box('brick', X(-1.0), F1, landingZ - 0.2, X(-0.8), 5.0, H.doorZ0 - 0.03);
    batch.box('brick', X(-1.0), F1, H.doorZ1 + 0.03, X(-0.8), 5.0, 0);
    batch.box('brick', X(-1.0), F1 + H.doorH + 0.05, H.doorZ0 - 0.03, X(-0.8), 5.0, H.doorZ1 + 0.03);
    // kozijn, sluit aan op de witte lijst aan de overloopkant
    batch.box('frame', X(-1.0), F1, H.doorZ0 - 0.06, X(-0.795), F1 + H.doorH + 0.05, H.doorZ0);
    batch.box('frame', X(-1.0), F1, H.doorZ1, X(-0.795), F1 + H.doorH + 0.05, H.doorZ1 + 0.06);
    batch.box('frame', X(-1.0), F1 + H.doorH, H.doorZ0 - 0.06, X(-0.795), F1 + H.doorH + 0.07, H.doorZ1 + 0.06);
  } else {
    batch.box('brick', X(-1.0), F1, landingZ - 0.2, X(-0.8), 5.0, 0);
  }
  batch.box('brick', X(0.8), F1, landingZ - 0.2, X(1.0), 5.0, 0);
  batch.box('brick', X(-0.8), 0, landingZ - 0.25, X(0.8), 5.0, landingZ);
  // plafond van de portiek
  batch.box('concrete', X(-1.0), 5.0, landingZ, X(1.0), 5.25, 0);
  // bakstenen pijlers naast de ingang en een betonnen kader erover (zoals op de foto)
  for (const [a, c] of [[-1.15, -0.8], [0.8, 1.15]]) batch.box('plinth', X(a), 0, 0, X(c), F1, 0.3);
  batch.box('concrete', X(-1.3), F1 - 0.05, -0.05, X(1.3), F1 + 0.32, 0.42);
  for (const [a, c] of [[-1.3, -1.12], [1.12, 1.3]]) batch.box('concrete', X(a), F1 - 0.5, 0, X(c), F1, 0.42);
  // dichte gevel boven het kader met het hoge trappenhuisraam
  wall(batch, 'brick', X(-0.8), X(0.8), F1 + 0.32, 5.0, [[X(-0.5), X(0.5), F1 + 0.5, 4.95]], 0.25);
  windowOnSegment(batch, [X(-0.5), 0], [X(0.5), 0], F1 + 0.5, 4.95, { mullions: [0.5], inset: 0.1 });
  // ventilatieroostertje
  batch.box('frame', X(1.5), F1 + 0.6, 0, X(1.85), F1 + 0.8, 0.03);
  // leuningen
  for (const sx of [-0.74, 0.74]) {
    const a = new THREE.Vector3(X(sx), 0.85, stairZ0 - 0.3);
    const b = new THREE.Vector3(X(sx), F1 + 0.95, H.stairTopZ);
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(0.035, 0.035, len, 8);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
    g.translate(a.x, a.y, a.z);
    batch.add('wood', g);
  }
  // deuren op de overloop: links (het appartement), rechts, en achter (trappenhuis)
  if (!lit) batch.box('wood', X(-0.84), F1, H.doorZ0, X(-0.8), F1 + 2.1, H.doorZ1);
  if (!lit) batch.box('wood', X(0.8), F1, H.doorZ0, X(0.84), F1 + 2.1, H.doorZ1);
  if (!lit) batch.box('wood', X(-0.45), F1, landingZ - 0.02, X(0.45), F1 + 2.1, landingZ + 0.03);

  // Regenpijpen
  for (const px of [-5.25, -1.15, 1.15, 8.8]) {
    const g = new THREE.CylinderGeometry(0.045, 0.045, EAVE, 6);
    g.translate(X(px), EAVE / 2, 0.08);
    batch.add('metal', g);
  }
}

// Dak met dakramen over de hele rij, met een schild (schuin vlak) aan de linkerkant.
export function buildRoof(batch, x0, x1) {
  const { EAVE, RIDGE, DEPTH } = H;
  const zf = 0.9, zr = -DEPTH / 2, zb = -DEPTH - 0.4;
  const hip = zf - zr; // schild even diep als de helling
  const slope = Math.hypot(RIDGE - EAVE, zf - zr);
  const T = 1.4; // meters per textuurherhaling
  const pos = [], uv = [];
  const tri = (p, q) => { pos.push(...p); uv.push(...q); };
  // voorkant: trapezium
  const v = [
    [x0, EAVE, zf], [x1, EAVE, zf], [x1, RIDGE, zr], [x0 + hip, RIDGE, zr],
  ];
  const vu = [[x0 / T, 0], [x1 / T, 0], [x1 / T, slope / T], [(x0 + hip) / T, slope / T]];
  [[0, 1, 2], [0, 2, 3]].forEach((f) => f.forEach((i) => tri(v[i], vu[i])));
  // schild links (driehoek, kijkt naar -x)
  const hv = [[x0, EAVE, zb], [x0, EAVE, zf], [x0 + hip, RIDGE, zr]];
  const hu = [[zb / T, 0], [zf / T, 0], [zr / T, slope / T]];
  [0, 1, 2].forEach((i) => tri(hv[i], hu[i]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  batch.add('roof', g);

  // nok, goot en boeiboord
  batch.box('roofDark', x0 + hip, RIDGE - 0.05, zr - 0.12, x1, RIDGE + 0.1, zr + 0.12);
  batch.box('fascia', x0 - 0.02, EAVE - 0.08, zf - 0.1, x1, EAVE + 0.2, zf + 0.04);
  batch.box('fascia', x0, EAVE - 0.08, 0, x1, EAVE - 0.02, zf);
  batch.box('fascia', x0 - 0.1, EAVE - 0.08, zb, x0 + 0.02, EAVE + 0.2, zf + 0.04);
  batch.box('metal', x0, EAVE + 0.12, zf + 0.04, x1, EAVE + 0.26, zf + 0.16);

  // dakramen
  const ang = Math.atan2(RIDGE - EAVE, zf - zr);
  for (let x = x0 + 2.6; x < x1 - 1; x += 3.6) {
    const k = 0.5;
    const y = EAVE + (RIDGE - EAVE) * k, z = zf + (zr - zf) * k;
    const m = new THREE.Matrix4().makeRotationX(-ang).setPosition(x, y, z);
    const fr = new THREE.BoxGeometry(0.8, 0.1, 1.05);
    fr.translate(0, 0.05, 0);
    batch.add('fascia', fr, m);
    const gl = new THREE.PlaneGeometry(0.66, 0.9);
    gl.rotateX(-Math.PI / 2);
    gl.translate(0, 0.105, 0);
    batch.add('glass', gl, m);
  }

  // zijgevel links
  batch.box('brick', x0 - 0.3, H.F1, -DEPTH, x0, EAVE, 0);
  batch.box('plinth', x0 - 0.3, 0, -DEPTH, x0, H.F1, 0);
}
