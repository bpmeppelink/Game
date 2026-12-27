import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Simpele, procedureel gebouwde objecten. Lage polycount, samengevoegd per materiaal.

function tube(a, b, r, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g.toNonIndexed();
}

function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

// Hollandse fiets (oma-fiets), langs de x-as. Geeft { frame, tires } geometrieën terug.
export function bikeGeometry(variant = 0) {
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const R = 0.34;
  const rear = V(-0.55, R), front = V(0.55, R);
  const bb = V(-0.08, 0.3); // trapas
  const seatTop = V(-0.22, 0.85);
  const headTop = V(0.42, 0.95), headBot = V(0.47, 0.72);
  const frame = [];
  const r = 0.018;
  frame.push(tube(bb, seatTop, r));
  frame.push(tube(bb, headBot, r));
  if (variant === 0) frame.push(tube(seatTop.clone().add(V(0.02, -0.08)), headTop.clone().add(V(0, -0.12)), r)); // herenfiets
  else frame.push(tube(bb.clone().add(V(0.05, 0.08)), headBot.clone().add(V(-0.02, 0.12)), r)); // damesfiets: lage buis
  frame.push(tube(headBot, headTop, r * 1.2));
  // vork
  frame.push(tube(headBot, front.clone().add(V(0, 0, 0.04)), r * 0.8));
  frame.push(tube(headBot, front.clone().add(V(0, 0, -0.04)), r * 0.8));
  // achtervork
  for (const z of [0.05, -0.05]) {
    frame.push(tube(bb.clone().setZ(z), rear.clone().setZ(z), r * 0.7));
    frame.push(tube(seatTop.clone().add(V(0.02, -0.08)).setZ(z), rear.clone().setZ(z), r * 0.7));
  }
  // stuur
  const bar = V(0.36, 1.05);
  frame.push(tube(headTop, bar, r));
  frame.push(tube(bar.clone().setZ(-0.28), bar.clone().setZ(0.28), r));
  // zadel
  const seat = new THREE.SphereGeometry(1, 14, 10).scale(0.14, 0.045, 0.085);
  seat.translate(seatTop.x - 0.02, seatTop.y + 0.08, 0);
  frame.push(seat.toNonIndexed());
  frame.push(tube(seatTop, seatTop.clone().add(V(-0.01, 0.06)), r));
  // bagagedrager
  const rack = new THREE.BoxGeometry(0.42, 0.015, 0.14);
  rack.translate(rear.x + 0.02, 0.8, 0);
  frame.push(rack.toNonIndexed());
  frame.push(tube(V(rear.x, R, 0.06), V(rear.x - 0.1, 0.8, 0.06), 0.008));
  frame.push(tube(V(rear.x, R, -0.06), V(rear.x - 0.1, 0.8, -0.06), 0.008));
  // spatborden (stukje torus)
  for (const c of [rear, front]) {
    const f = new THREE.TorusGeometry(R + 0.03, 0.024, 5, 24, Math.PI * 0.9);
    f.rotateZ(Math.PI * 0.05);
    f.translate(c.x, c.y, 0);
    frame.push(f.toNonIndexed());
  }
  // kettingkast
  const cc = new THREE.BoxGeometry(0.5, 0.12, 0.02);
  cc.translate((bb.x + rear.x) / 2, 0.32, 0.07);
  frame.push(cc.toNonIndexed());

  const tires = [];
  for (const c of [rear, front]) {
    const t = new THREE.TorusGeometry(R, 0.021, 8, 36);
    t.translate(c.x, c.y, 0);
    tires.push(t.toNonIndexed());
    // spaken als dunne ring + naaf (goedkoop)
    const hub = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6);
    hub.rotateX(Math.PI / 2);
    hub.translate(c.x, c.y, 0);
    tires.push(hub.toNonIndexed());
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      tires.push(tube(c, V(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R), 0.0016, 3));
    }
  }
  return { frame: mergeGeometries(frame.map(clean)), tires: mergeGeometries(tires.map(clean)) };
}

// Kale boom: gebogen takken die doorlopend dunner worden, met bast (uv) en fijne twijgen.
// drop: zoveel van de dunste taklagen weglaten (zelfde boom, voor verder weg)
export function treeGeometry(seed = 1, detail = 1, drop = 0) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = [], nor = [], uv = [], idx = [];
  const Y = new THREE.Vector3(0, 1, 0);
  function limb(start, dir, len, r0, r1, depth) {
    const top = detail < 0.5 ? 5 : 6, sides = detail < 0.5 ? (depth > 3 ? 6 : 3) : depth > 4 ? 10 : depth > 3 ? 7 : depth > 2 ? 4 : 3, segs = depth > 3 ? 5 : depth > 1 ? (detail < 0.5 ? 2 : 3) : 1;
    const draw = depth >= drop, n0 = drop ? Math.min(sides, depth > 3 ? 5 : 3) : sides, fat = drop ? 1 + 0.12 * drop : 1; // iets dikker, tegen het flikkeren van dunne lijntjes
    const p = start.clone(), d = dir.clone(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), stops = [];
    ax.crossVectors(Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : Y, d).normalize();
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, r = r0 + (r1 - r0) * t;
      ax.addScaledVector(d, -ax.dot(d)).normalize(); ay.crossVectors(d, ax);
      const flare = depth === top && i === 0 ? 1.55 : 1;
      if (draw) for (let k = 0; k <= n0; k++) {
        const a = (k / n0) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), rr = r * fat * flare * (depth > 4 ? 1 + 0.12 * Math.sin(a * 3 + t * 5) : 1);
        const n = ax.clone().multiplyScalar(c).addScaledVector(ay, q);
        pos.push(p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr); nor.push(n.x, n.y, n.z);
        uv.push((k / n0) * Math.max(1, Math.round(r0 * 9)) * 0.5, t * len * 0.55);
      }
      stops.push([p.clone(), d.clone(), r]);
      p.addScaledVector(d, len / segs);
      // knikje, en bij dunnere takken een neiging naar het licht
      const w = depth >= top ? 0.05 : 0.24;
      d.add(new THREE.Vector3((rnd() - 0.5) * w * 2, (rnd() - 0.35) * w * (depth < 4 ? 1.2 : 0.8), (rnd() - 0.5) * w * 2)).normalize();
    }
    if (draw) for (let i = 0; i < segs; i++) for (let k = 0; k < n0; k++) { const a = base + i * (n0 + 1) + k, b = a + n0 + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    if (depth <= 0) return;
    const end = stops[segs];
    const split = (o, d0, r, l, spread) => {
      const side = new THREE.Vector3(rnd() - 0.5, rnd() * 0.35 - 0.05, rnd() - 0.5).normalize();
      limb(o, d0.clone().addScaledVector(side, spread).normalize(), l, r, r * 0.55, depth - 1);
    };
    const kids = depth === top ? 5 : depth > 3 ? 3 : 2 + (rnd() < 0.55 * detail ? 1 : 0);
    for (let i = 0; i < kids; i++) split(end[0].clone().addScaledVector(end[1], -len / segs * (0.02 + (i ? 0.25 : 0) * rnd())), end[1], end[2] * (0.86 - i * 0.1), len * (depth === top ? 0.62 : 0.6 + rnd() * 0.2), depth === top ? 0.75 + rnd() * 0.4 : 0.45 + rnd() * 0.5);
    // zijtakken halverwege
    if (depth < top && depth > 1) for (let i = 1; i < segs; i++) if (rnd() < 0.24 * detail) split(stops[i][0], stops[i][1], stops[i][2] * 0.55, len * 0.5, 1.0);
  }
  limb(new THREE.Vector3(), Y.clone(), 2.9, 0.2, 0.15, detail < 0.5 ? 5 : 6);
  // dunste twijgen weglaten bij bomen in de verte gebeurt via detail
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Personenauto langs de x-as (neus naar +x), wielen op y = 0. Onderdelen per materiaal.
export function carGeometry(kind = 0) {
  const L = kind === 1 ? 4.0 : 4.4, hw = 0.88, smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hatch = kind === 1;
  // omtrek van opzij: hoogte van motorkap/bagageklep en van het dak
  const belt = (t) => 0.62 + 0.33 * smooth(0, 0.07, t) - 0.03 * t - (hatch ? 0 : 0.0) - 0.27 * smooth(0.9, 1.0, t);
  const roof = (t) => { const a = hatch ? smooth(0.02, 0.13, t) : smooth(0.13, 0.31, t), b = 1 - smooth(0.52, 0.74, t); return belt(t) + 0.53 * Math.min(a, b); };
  const width = (t) => hw * (0.86 + 0.14 * smooth(0, 0.12, t)) * (1 - 0.13 * smooth(0.86, 1, t));
  const loft = (NU, NV, f) => {
    const g = new THREE.PlaneGeometry(1, 1, NU, NV), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y, z] = f(p.getX(i) + 0.5, p.getY(i) + 0.5); p.setXYZ(i, x, y, z); }
    g.computeVertexNormals();
    return g;
  };
  const X = (t) => (t - 0.5) * L;
  // carrosserie: van drempel, over de flank en de motorkap, naar de andere drempel
  const body = loft(48, 28, (t, v) => {
    const s = v * 2 - 1, a = Math.abs(s), w = width(t), top = belt(t), low = 0.24 + 0.1 * (1 - smooth(0, 0.05, t)) + 0.08 * smooth(0.95, 1, t);
    const k = Math.min(1, (1 - a) / 0.55), side = a > 0.45;
    const y = side ? low + (top - 0.05 - low) * Math.pow(k, 0.9) : top - 0.05 + 0.05 * Math.sin((1 - a / 0.45) * Math.PI / 2) ** 0.7;
    const bulge = side ? w * (0.94 + 0.06 * Math.sin(k * Math.PI * 0.75)) : w * 0.975 * Math.pow(a / 0.45, 0.8);
    return [X(t), y, -Math.sign(s) * bulge];
  });
  const nose = [];
  for (const t of [0.0005, 0.9995]) {
    const f = new THREE.PlaneGeometry(1, 1, 10, 6), p = f.attributes.position, e = t > 0.5 ? 1 : -1;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5; p.setXYZ(i, X(t) + e * 0.07 * (1 - u * u) * Math.sin(v * Math.PI), (e > 0 ? 0.42 : 0.34) + v * (belt(t) - 0.03 - (e > 0 ? 0.42 : 0.34)), -e * u * width(t) * 0.955); }
    f.computeVertexNormals(); nose.push(f);
  }
  // glaskoepel
  const cabin = (inset, lift, t0, t1, a0) => loft(26, 16, (tt, v) => {
    const t = t0 + (t1 - t0) * tt, s = (v * 2 - 1) * a0, a = Math.abs(s), h = roof(t) - belt(t), w = width(t) * 0.93;
    const k = Math.min(1, (1 - a) / 0.5), side = a > 0.5;
    const y = belt(t) - 0.05 + (h + 0.05) * (side ? 0.93 * k : 0.93 + 0.07 * Math.cos((a / 0.5) * Math.PI / 2)) + lift;
    const z = side ? w * (1 - 0.2 * k * Math.min(1, h / 0.4)) : w * 0.8 * (a / 0.5);
    return [X(t), y, -Math.sign(s) * (z + inset)];
  });
  const r0 = hatch ? 0.12 : 0.3, r1 = 0.55;
  const paint = [body, ...nose, cabin(0.004, 0.006, r0, r1, 0.6)];
  const glass = [cabin(0, 0, hatch ? 0.02 : 0.13, 0.745, 1)];
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const dark = [], tire = [], rim = [], lamp = [], tail = [], plate = [];
  for (const sz of [-1, 1]) {
    // stijlen tussen de ruiten
    for (const [t, lean] of [[hatch ? 0.2 : 0.3, 0.1], [0.45, 0.0]]) { const g = new THREE.BoxGeometry(0.07, 0.5, 0.02); g.rotateX(-sz * 0.2); g.rotateZ(lean); g.translate(X(t), belt(t) + 0.22, sz * width(t) * 0.845); dark.push(g); }
    dark.push(box(X(0.16), 0.2, sz * (hw - 0.03) - 0.02, X(0.8), 0.32, sz * (hw - 0.03) + 0.02));
    // deurnaden en handgrepen
    for (const t of [0.27, 0.45, 0.635]) dark.push(box(X(t) - 0.004, 0.36, sz * hw * 0.99 - 0.006, X(t) + 0.004, 0.86, sz * hw * 0.99 + 0.006));
    for (const t of [0.31, 0.49]) paint.push(box(X(t), 0.76, sz * hw * 0.995 - 0.02, X(t) + 0.17, 0.79, sz * hw * 0.995 + 0.02));
    paint.push(new THREE.SphereGeometry(0.1, 10, 8).scale(0.7, 0.75, 1.1).translate(X(0.66), 1.0, sz * (hw + 0.06)));
    for (const t of [0.2, 0.81]) {
      const zz = sz * (hw - 0.1);
      dark.push(new THREE.CylinderGeometry(0.37, 0.37, 0.2, 24).rotateX(Math.PI / 2).translate(X(t), 0.33, sz * (hw - 0.095)));
      tire.push(new THREE.TorusGeometry(0.245, 0.075, 8, 28).scale(1, 1, 1.25).translate(X(t), 0.32, zz + sz * 0.03));
      rim.push(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24).rotateX(Math.PI / 2).translate(X(t), 0.32, zz + sz * 0.05));
      for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(0.05, 0.2, 0.03); g.translate(0, 0.11, 0); g.rotateZ((k / 5) * Math.PI * 2); g.translate(X(t), 0.32, zz + sz * 0.085); rim.push(g); }
    }
    lamp.push(new THREE.SphereGeometry(1, 12, 8).scale(0.13, 0.075, 0.2).translate(X(0.968), 0.62, sz * 0.58));
    tail.push(new THREE.SphereGeometry(1, 12, 8).scale(0.06, hatch ? 0.17 : 0.09, 0.17).translate(X(0.018), 0.78, sz * 0.64));
  }
  dark.push(box(X(0.985), 0.33, -0.5, X(1) + 0.075, 0.44, 0.5), box(X(0) - 0.07, 0.3, -0.7, X(0.02), 0.42, 0.7), box(X(0.03), 0.2, -0.75, X(0.97), 0.3, 0.75));
  plate.push(box(X(1) + 0.06, 0.46, -0.26, X(1) + 0.078, 0.57, 0.26), box(X(0) - 0.078, 0.55, -0.26, X(0) - 0.06, 0.66, 0.26));
  const m = (l) => mergeGeometries(l.map(clean));
  return { paint: m(paint), glass: m(glass), dark: m(dark), tire: m(tire), rim: m(rim), lamp: m(lamp), tail: m(tail), plate: m(plate) };
}

// Moderne lantaarnpaal (zoals op de foto): taps toelopende mast met kap bovenin.
export function lanternGeometry() {
  const pole = new THREE.CylinderGeometry(0.05, 0.08, 6, 8);
  pole.translate(0, 3, 0);
  const head = new THREE.BoxGeometry(0.5, 0.1, 0.22);
  head.translate(0.18, 6.0, 0);
  const arm = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6);
  arm.rotateZ(Math.PI / 2);
  arm.translate(0.05, 5.95, 0);
  const lamp = new THREE.PlaneGeometry(0.4, 0.16);
  lamp.rotateX(Math.PI / 2);
  lamp.translate(0.2, 5.945, 0);
  return { pole: mergeGeometries([pole, head, arm].map(clean)), lamp: clean(lamp) };
}
