import { moulding } from '../../engine/door.js';
import * as THREE from 'three';
import { PropSet } from '../../engine/assets.js';
import { bevelBox } from '../../engine/batch.js';
import { H } from './building.js';
import { rng, cushion, sheeted, curtain, outline, slab, tube, lathe, vines, palm } from './shapes.js';
import ART from './data/art.json';

// De inrichting, per kamer nagebouwd naar de foto's van de woning en daarna jaren leeggestaan:
// alles staat er nog, maar onder het stof, met dode planten en rommel op de vloer.

const F = H.F1, C = F + 2.8, PI = Math.PI, s2 = Math.SQRT2;

export function furnish({ level, batches, rooms, colliders, M }) {
  let b = batches.woon, ps = rooms.woon.props;
  const enter = (zone) => { b = batches[zone]; ps = rooms[zone].props; };

  // ---------- hulpjes ----------
  const solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  const round = (x, z, r) => colliders.push({ type: 'circle', x, z, r }); // draaistoelen: rond, zodat je er schuin langs kunt
  const at = (x, z, ry = 0, y = F) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const facing = (nx, nz) => Math.atan2(nx, nz);
  const mv = (m, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));
  const lbox = (k, m, x0, y0, z0, x1, y1, z1, bev = 0.004) => {
    const g = bevelBox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), bev);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b.add(k, g, m);
  };
  const W0 = new THREE.Matrix4();
  const box = (k, x0, y0, z0, x1, y1, z1, bev) => lbox(k, W0, x0, y0, z0, x1, y1, z1, bev);
  const geo = (k, m, g) => b.add(k, g, m);
  const cyl = (k, m, r0, r1, h, x, y, z, seg = 20, open = false) => geo(k, m, new THREE.CylinderGeometry(r0, r1, h, seg, 1, open).translate(x, y, z));
  const lsolid = (m, x0, z0, x1, z1) => {
    const p = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(m));
    solid(Math.min(...p.map((q) => q.x)), Math.min(...p.map((q) => q.z)), Math.max(...p.map((q) => q.x)), Math.max(...p.map((q) => q.z)));
  };
  const world = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray();
  // stukje uit de fotoplaat
  const rectUV = (g, name) => { const r = ART[name], uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); return g; };
  // foto in een lijst (met glas en passe-partout) of een doek op spieraam
  const pic = (name, m, x, y, w, h, { frame = 'blackLacquer', fw = 0.018, mat = 0, depth = 0.022, tilt = 0, canvas = false } = {}) => {
    const q = mv(m, x, y, 0, 0, 0, tilt);
    if (canvas) { lbox('linen', q, -w / 2, -h / 2, 0.004, w / 2, h / 2, 0.034, 0.003); geo('canvas', q, rectUV(new THREE.PlaneGeometry(w - 0.006, h - 0.006), name).translate(0, 0, 0.0348)); return; }
    lbox(frame, q, -w / 2, h / 2 - fw, 0, w / 2, h / 2, depth); lbox(frame, q, -w / 2, -h / 2, 0, w / 2, -h / 2 + fw, depth);
    lbox(frame, q, -w / 2, -h / 2 + fw, 0, -w / 2 + fw, h / 2 - fw, depth); lbox(frame, q, w / 2 - fw, -h / 2 + fw, 0, w / 2, h / 2 - fw, depth);
    if (mat) geo('matboard', q, new THREE.PlaneGeometry(w - fw * 1.6, h - fw * 1.6).translate(0, 0, 0.008));
    geo('photo', q, rectUV(new THREE.PlaneGeometry(w - fw * 2 - mat * 2 + 0.004, h - fw * 2 - mat * 2 + 0.004), name).translate(0, 0, 0.0095));
  };
  // ribbenradiator: +z de kamer in
  const radiator = (m, w, h, y0 = 0.12) => {
    lbox('radiator', m, -w / 2, y0, 0.05, w / 2, y0 + h, 0.062, 0.003);
    const n = Math.round(w / 0.05);
    for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; lbox('radiator', m, x - 0.016, y0 + 0.02, 0.06, x + 0.016, y0 + h - 0.02, 0.082, 0.007); }
    for (const y of [y0, y0 + h - 0.03]) lbox('radiator', m, -w / 2, y, 0.045, w / 2, y + 0.03, 0.086, 0.008);
    geo('radiator', m, tube([[-w / 2 + 0.02, y0 + 0.02, 0.066], [-w / 2 - 0.05, y0 + 0.02, 0.066], [-w / 2 - 0.05, 0, 0.066]], 0.008, 10, 8));
    cyl('blackPlastic', m, 0.018, 0.018, 0.05, -w / 2 - 0.05, y0 + 0.07, 0.066, 12);
  };
  const vineSet = (m, o) => { const v = vines(o); geo('ivy', m, v.leaves); geo('stem', m, v.stems); };
  const pot = (k, m, r, h, x, y, z) => { geo(k, m, lathe([[0, 0], [r * 0.72, 0], [r * 0.78, h * 0.1], [r * 0.98, h * 0.86], [r * 1.06, h * 0.87], [r * 1.06, h], [r * 0.95, h], [r * 0.92, h * 0.88], [0, h * 0.86]], 24).translate(x, y, z)); geo('soil', m, new THREE.CircleGeometry(r * 0.93, 18).rotateX(-PI / 2).translate(x, y + h * 0.88, z)); };
  const bow = (m, x, y, z, w = 0.12, vert = false) => { const g = tube([[-w / 2, 0, 0], [-w * 0.42, 0, 0.02], [0, 0, 0.032], [w * 0.42, 0, 0.02], [w / 2, 0, 0]], 0.0055, 16, 8, 0.4); if (vert) g.rotateZ(PI / 2); geo('chrome', m, g.translate(x, y, z)); };
  const lever = (m, x, y, z, dir = 1) => { lbox('blackMetal', m, x - 0.016, y - 0.07, z, x + 0.016, y + 0.05, z + 0.006); geo('blackMetal', m, tube([[x, y, z], [x, y, z + 0.045], [x + dir * 0.02, y, z + 0.05], [x + dir * 0.11, y - 0.006, z + 0.048]], 0.007, 14, 8)); };
  // geverfde paneeldeur zoals in het hele huis: liggende panelen
  const panelFront = (m, w, h, n, y0 = 0, handle = 1) => {
    lbox('doorPaint', m, -w / 2, y0, 0, w / 2, y0 + h, 0.02);
    const s = 0.085, gap = 0.05, ph = (h - 2 * s - gap * (n - 1)) / n;
    lbox('doorPaint', m, -w / 2, y0, 0.018, -w / 2 + s, y0 + h, 0.034); lbox('doorPaint', m, w / 2 - s, y0, 0.018, w / 2, y0 + h, 0.034);
    lbox('doorPaint', m, -w / 2 + s, y0, 0.018, w / 2 - s, y0 + s, 0.034); lbox('doorPaint', m, -w / 2 + s, y0 + h - s, 0.018, w / 2 - s, y0 + h, 0.034);
    for (let i = 1; i < n; i++) { const y = y0 + s + i * (ph + gap) - gap; lbox('doorPaint', m, -w / 2 + s, y, 0.018, w / 2 - s, y + gap, 0.034); }
    for (let i = 0; i < n; i++) { const y = y0 + s + i * (ph + gap); geo('doorPaint', m, moulding(-w / 2 + s, y, w / 2 - s, y + ph, 0.034, 0.021, 0.017).rotateY(-PI / 2)); }
    if (handle) { geo('chrome', m, new THREE.SphereGeometry(0.014, 14, 10).translate(handle * (w / 2 - 0.04), y0 + h * 0.5, 0.05)); }
  };

  // ================= Woonkamer =================
  enter('woon');
  // rode rolgordijnen, het ene verder neergelaten dan het andere, en crème gordijnen aan de zijkanten
  box('blind', -8.2, H.head1 - 0.42, 0.292, -7.24, H.head1 - 0.03, 0.295, 0); box('blind', -7.2, H.head1 - 0.78, 0.292, -6.25, H.head1 - 0.03, 0.295, 0);
  box('darkwood', -8.2, H.head1 - 0.435, 0.288, -7.24, H.head1 - 0.415, 0.299); box('darkwood', -7.2, H.head1 - 0.795, 0.288, -6.25, H.head1 - 0.775, 0.299);
  geo('chrome', W0, new THREE.CylinderGeometry(0.018, 0.018, 1.98, 12).rotateZ(PI / 2).translate(-7.22, H.head1 - 0.03, 0.29));
  { const m = at(-5.855, 0.015, facing(-1 / s2, -1 / s2)); lbox('blind', m, -0.4, H.head1 - F - 0.55, 0.05, 0.4, H.head1 - F - 0.03, 0.053, 0); lbox('darkwood', m, -0.4, H.head1 - F - 0.565, 0.046, 0.4, H.head1 - F - 0.545, 0.057); }
  geo('chrome', W0, tube([[-8.56, C - 0.14, 0.2], [-6.35, C - 0.14, 0.2], [-5.66, C - 0.14, -0.4], [-5.1, C - 0.14, -0.42]], 0.011, 30, 8, 0.02));
  geo('drape', at(-8.36, 0.2, PI, C - 0.15), curtain(0.42, 2.58, { folds: 6, amp: 0.04, seed: 5 }));
  geo('drape', at(-5.28, -0.42, 0, C - 0.15), curtain(0.42, 2.6, { folds: 6, amp: 0.045, seed: 8 }));
  radiator(at(-7.25, 0.33, PI), 1.7, 0.58);

  // oostwand (rood): lang donker dressoir, platenspeler, middenspeaker, tv aan de muur
  {
    const m = at(-5.02, -1.75, facing(-1, 0));
    lbox('darkwood', m, -1.02, 0.12, 0, 1.02, 0.6, 0.45); lbox('darkwood', m, -1.06, 0.6, -0.0, 1.06, 0.64, 0.48, 0.006);
    for (const x of [-1.0, -0.34, 0.34, 1.0]) lbox('darkwood', m, x - 0.035, 0, 0.42, x + 0.035, 0.6, 0.465, 0.005);
    for (const [x0, x1, z] of [[-0.965, -0.375, 0.452], [-0.305, 0.305, 0.458], [0.375, 0.965, 0.452]]) {
      lbox('darkwood', m, x0, 0.16, z - 0.02, x1, 0.56, z);
      for (const y of [0.16, 0.51]) lbox('darkwood', m, x0, y, z, x1, y + 0.05, z + 0.012, 0.003);
      lbox('darkwood', m, x0, 0.21, z, x0 + 0.05, 0.51, z + 0.012, 0.003); lbox('darkwood', m, x1 - 0.05, 0.21, z, x1, 0.51, z + 0.012, 0.003);
      geo('blackMetal', m, new THREE.TorusGeometry(0.018, 0.004, 6, 16).translate((x0 + x1) / 2 + 0.2, 0.37, z + 0.014));
    }
    lbox('darkwood', m, -1.02, 0.1, 0.03, 1.02, 0.16, 0.44);
    // tv
    lbox('blackPlastic', m, -0.62, 1.02, 0.05, 0.62, 1.74, 0.085, 0.006); geo('screen', m, new THREE.PlaneGeometry(1.215, 0.69).translate(0, 1.383, 0.0862)); lbox('blackMetal', m, -0.15, 1.25, 0, 0.15, 1.5, 0.05);
    // middenspeaker, luidspreker
    lbox('blackPlastic', m, -0.26, 0.64, 0.12, 0.26, 0.8, 0.36, 0.008); for (const x of [-0.17, 0.17]) { geo('rubber', m, new THREE.TorusGeometry(0.055, 0.008, 8, 24).translate(x, 0.72, 0.362)); geo('blackMetal', m, new THREE.SphereGeometry(0.05, 16, 10).scale(1, 1, 0.3).translate(x, 0.72, 0.352)); }
    lbox('blackPlastic', m, -0.92, 0.64, 0.08, -0.66, 0.93, 0.36, 0.006); geo('rubber', m, new THREE.TorusGeometry(0.085, 0.01, 8, 28).translate(-0.79, 0.76, 0.362)); geo('blackMetal', m, new THREE.SphereGeometry(0.078, 18, 12).scale(1, 1, 0.3).translate(-0.79, 0.76, 0.35));
    // platenspeler met open stofkap
    lbox('blackPlastic', m, 0.45, 0.65, 0.05, 0.9, 0.73, 0.42, 0.006); cyl('chrome', m, 0.15, 0.15, 0.012, 0.64, 0.742, 0.23, 40); cyl('vinylRecord', m, 0.147, 0.147, 0.004, 0.64, 0.75, 0.23, 40);
    geo('canvas', m, rectUV(new THREE.CircleGeometry(0.05, 24), 'paper').rotateX(-PI / 2).translate(0.64, 0.7525, 0.23));
    geo('chrome', m, tube([[0.84, 0.77, 0.12], [0.83, 0.775, 0.28], [0.76, 0.762, 0.34]], 0.004, 12, 6)); cyl('chrome', m, 0.02, 0.022, 0.03, 0.84, 0.75, 0.12, 14);
    { const k = mv(m, 0.675, 0.735, 0.06, 0, -1.15); lbox('glassClear', k, -0.22, 0, 0, 0.22, 0.02, 0.37); }
    lsolid(m, -1.4, 0, 1.08, 0.49);
    pic('mountain', m, 0.05, 2.18, 1.35, 0.68, { fw: 0.03 });
    // platen tegen het dressoir
    for (let i = 0; i < 6; i++) { const k = mv(m, 0.78 - i * 0.012, 0.0, 0.52 + i * 0.012, 0, -0.16); lbox('matboard', k, -0.157, 0, 0, 0.157, 0.315, 0.004, 0); if (i === 5) geo('canvas', k, rectUV(new THREE.PlaneGeometry(0.312, 0.312), 'sleeve').translate(0, 0.157, 0.0045)); }
    // stopcontact, lantaarntje
    lbox('whitePlastic', m, -1.28, 1.05, 0, -1.2, 1.13, 0.012);
  }
  // draaifauteuils: cognac bij de deur, oker bij het raam
  { const m = at(-6.0, -3.0, facing(-0.75, 0.65)); ps.add('mid_century_lounge_chair', m); round(-6.0, -3.0, 0.25); geo('pillowRust', mv(m, 0, 0.5, 0.02, 0, -1.25), cushion(0.42, 0.13, 0.42, { r: 0.05, puff: 0.05, seed: 4 })); }
  { const m = at(-5.98, -0.78, facing(-0.7, -0.7)); ps.add('mid_century_lounge_chair', m, { tint: 0xffd080 }); round(-5.98, -0.78, 0.25); }

  // witte inbouwkast naast de suitewand, klimop erop, koffers en rode trommels bovenop
  {
    const m = at(-5.525, -4.06, 0);
    lbox('doorPaint', m, -0.5, 0, 0, 0.5, 2.32, 0.02); lbox('trim', m, -0.52, 2.3, 0, 0.52, 2.36, 0.05);
    for (const x of [-0.25, 0.25]) { panelFront(mv(m, x, 0, 0.018), 0.47, 1.1, 2, 0.1, x < 0 ? 1 : -1); panelFront(mv(m, x, 0, 0.018), 0.47, 1.0, 2, 1.25, 0); }
    ps.add('vintage_suitcase', mv(m, 0.2, 2.36, -0.14, 0.05, 0, 0, 0.75), { only: /_01_/, center: true });
    const drum = (x, y, r, h) => { cyl('redLacquer', m, r, r, h, x, y + h / 2, -0.02, 28); for (const q of [0.006, h - 0.006]) geo('chrome', m, new THREE.TorusGeometry(r + 0.003, 0.006, 8, 32).rotateX(PI / 2).translate(x, y + q, -0.02)); cyl('matboard', m, r - 0.004, r - 0.004, 0.002, x, y + h + 0.001, -0.02, 28); };
    drum(-0.16, 2.36, 0.09, 0.13); drum(-0.36, 2.36, 0.075, 0.13);
    vineSet(mv(m, -0.33, 2.38, 0.05), { n: 11, len: 1.5, w: 0.42, seed: 12, size: 0.062, wall: 0.06 });
  }
  // westwand: cognac leren bank met diepe zitkussens, hocker, blauwe kussens, drie stadsdoeken
  {
    const m = at(-8.6, -1.6, facing(1, 0)), D = 0.95;
    lbox('leather', m, -1.02, 0.12, 0.06, 1.02, 0.3, D - 0.03, 0.02);
    for (const x of [-0.96, 0.96]) for (const z of [0.14, D - 0.12]) lbox('blackMetal', m, x - 0.03, 0, z - 0.03, x + 0.03, 0.13, z + 0.03);
    for (const x of [-1, 1]) geo('leather', mv(m, x * 1.06, 0.12, D / 2 + 0.01), cushion(0.2, 0.5, D - 0.04, { r: 0.06, puff: 0.012, seed: 3 + x, seg: 10 }));
    geo('leather', mv(m, 0, 0.14, 0.14), cushion(2.0, 0.62, 0.2, { r: 0.07, puff: 0.015, seed: 9, seg: 14 }));
    for (const x of [-0.485, 0.485]) {
      geo('leather', mv(m, x, 0.27, 0.58, 0, 0.02), cushion(0.95, 0.19, 0.74, { r: 0.06, puff: 0.022, seed: 21 + x * 8, wrinkle: 0.006, seg: 16 }));
      geo('leather', mv(m, x, 0.44, 0.32, 0, -0.2), cushion(0.93, 0.44, 0.2, { r: 0.075, puff: 0.02, seed: 31 + x * 8, wrinkle: 0.006, seg: 16 }));
    }
    geo('pillowBlue', mv(m, -0.72, 0.47, 0.52, 0.25, -0.42), cushion(0.42, 0.4, 0.14, { r: 0.055, puff: 0.02, seed: 6 }));
    geo('pillowBlue', mv(m, 0.78, 0.47, 0.5, -0.4, -0.35), cushion(0.4, 0.38, 0.13, { r: 0.055, puff: 0.02, seed: 7 }));
    lsolid(m, -1.17, 0, 1.17, D);
    { const h = mv(m, 0.92, 0, 1.38, 0.08); lbox('blackMetal', h, -0.28, 0, -0.24, 0.28, 0.1, 0.24); geo('leather', mv(h, 0, 0.1, 0), cushion(0.66, 0.2, 0.58, { r: 0.04, puff: 0.004, seed: 14 })); geo('leather', mv(h, 0, 0.27, 0), cushion(0.67, 0.15, 0.59, { r: 0.05, puff: 0.02, seed: 15, seg: 14, wrinkle: 0.006 })); lsolid(m, 0.58, 1.08, 1.27, 1.68); }
    pic('city1', m, -0.62, 1.62, 0.4, 0.5, { canvas: true }); pic('city2', m, -0.12, 1.62, 0.36, 0.5, { canvas: true, tilt: -0.05 }); pic('city3', m, 0.42, 1.62, 0.4, 0.5, { canvas: true });
    // booglamp met geperforeerde zwarte kap in de hoek
    const l = mv(m, -1.45, 0, 0.4); cyl('blackMetal', l, 0.14, 0.15, 0.025, 0, 0.013, 0, 28); cyl('blackMetal', l, 0.011, 0.011, 1.35, 0, 0.69, 0, 10); geo('perforated', l, new THREE.CylinderGeometry(0.19, 0.19, 0.24, 36, 1, true).translate(0, 1.45, 0)); geo('blackMetal', l, new THREE.TorusGeometry(0.19, 0.004, 6, 36).rotateX(PI / 2).translate(0, 1.57, 0)); geo('blackMetal', l, new THREE.TorusGeometry(0.19, 0.004, 6, 36).rotateX(PI / 2).translate(0, 1.33, 0)); geo('milkGlass', l, new THREE.SphereGeometry(0.05, 16, 12).translate(0, 1.45, 0));
    lsolid(l, -0.14, -0.14, 0.14, 0.14);
  }
  // marmeren schouw. variant 'kachel' (woonkamer) of 'plaat' (eetkamer)
  const schouw = (m) => {
    lbox('marble', m, -0.46, 0.06, 0, -0.29, 1.06, 0.24, 0.006); lbox('marble', m, 0.29, 0.06, 0, 0.46, 1.06, 0.24, 0.006); lbox('marble', m, -0.29, 0.86, 0, 0.29, 1.06, 0.22, 0.006);
    lbox('marble', m, -0.48, 0, 0, -0.27, 0.07, 0.265, 0.006); lbox('marble', m, 0.27, 0, 0, 0.48, 0.07, 0.265, 0.006);
    lbox('marble', m, -0.53, 1.06, -0.05, 0.53, 1.095, 0.32, 0.008); lbox('marble', m, -0.5, 1.03, 0, 0.5, 1.06, 0.28, 0.006);
    for (const x of [-0.375, 0.375]) lbox('marble', m, x - 0.055, 0.16, 0.24, x + 0.055, 0.96, 0.252, 0.005);
  };
  {
    const m = at(-8.275, -4.095, facing(1 / s2, 1 / s2));
    schouw(m); lbox('soot', m, -0.29, 0, 0, 0.29, 0.86, 0.02);
    // zwarte halfronde gaskachel met ruitje en messing biezen
    const arc = (r0, r1, y0, y1, k, a = 1.25) => geo(k, m, new THREE.CylinderGeometry(r0, r1, y1 - y0, 40, 1, true, -a, a * 2).translate(0, (y0 + y1) / 2, 0.12));
    arc(0.36, 0.36, 0.05, 0.24, 'blackMetal'); arc(0.36, 0.36, 0.62, 0.78, 'blackMetal'); arc(0.375, 0.375, 0.24, 0.255, 'brass'); arc(0.375, 0.375, 0.605, 0.62, 'brass');
    arc(0.355, 0.355, 0.255, 0.605, 'stoveGlass'); arc(0.3, 0.3, 0.06, 0.6, 'soot');
    for (const [y, r] of [[0.05, 0.38], [0.79, 0.39]]) geo('blackMetal', m, new THREE.CylinderGeometry(r, r, 0.022, 40, 1, false, -PI / 2, PI).translate(0, y, 0.1));
    for (let i = 0; i < 9; i++) { const g = new THREE.CylinderGeometry(0.02 + (i % 3) * 0.006, 0.025, 0.2, 8); g.rotateZ(PI / 2 + (i % 3 - 1) * 0.4); g.rotateY(i); g.translate(-0.12 + (i % 5) * 0.06, 0.28 + (i % 3) * 0.03, 0.3); geo('ember', m, g); }
    // op de mantel: lampje met opengewerkte kap, dode grasplant
    cyl('brass', m, 0.05, 0.055, 0.02, -0.34, 1.105, 0.13, 20); cyl('brass', m, 0.008, 0.008, 0.08, -0.34, 1.15, 0.13, 8); geo('perforated', m, new THREE.CylinderGeometry(0.075, 0.075, 0.16, 28, 1, true).translate(-0.34, 1.26, 0.13));
    pot('blackMetal', m, 0.1, 0.15, 0.12, 1.095, 0.14); geo('dryGrass', mv(m, 0.12, 1.22, 0.14), palm({ fronds: 26, h: 0.42, seed: 5, droop: 1.5 }));
    pic('photo0', mv(m, 0, 0, 0), 0, 1.72, 0.56, 0.42, { mat: 0.04 });
    lsolid(m, -0.5, 0, 0.5, 0.5);
  }
  // rond verschoten kleed en witte salontafel met spijlen
  {
    geo('canvas', W0, rectUV(new THREE.CircleGeometry(1.05, 56), 'rug').rotateX(-PI / 2).translate(-6.85, F + 0.007, -1.75));
    geo('fringe', W0, new THREE.TorusGeometry(1.05, 0.006, 6, 72).rotateX(PI / 2).translate(-6.85, F + 0.004, -1.75));
    const m = at(-6.88, -1.75, 0.05), hx = 0.36, hz = 0.5;
    lbox('whiteWood', m, -hx - 0.05, 0.42, -hz - 0.05, hx + 0.05, 0.46, hz + 0.05, 0.007); lbox('whiteWood', m, -hx, 0.36, -hz, hx, 0.42, hz); lbox('whiteWood', m, -hx, 0.04, -hz, hx, 0.075, hz); lbox('whiteWood', m, -hx + 0.02, 0.2, -hz + 0.02, hx - 0.02, 0.22, hz - 0.02);
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) lbox('whiteWood', m, x - 0.03, 0, z - 0.03, x + 0.03, 0.42, z + 0.03);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) lbox('whiteWood', m, s * hx - 0.008, 0.07, -0.42 + i * 0.14 - 0.02, s * hx + 0.008, 0.37, -0.42 + i * 0.14 + 0.02);
    lbox('whiteWood', m, -0.012, 0.07, -hz + 0.02, 0.012, 0.37, hz - 0.02);
    lsolid(m, -0.42, -0.56, 0.42, 0.56);
    ps.add('potted_plant_04', mv(m, 0.12, 0.46, -0.2, 0.4, 0, 0, 0.8)); ps.add('tea_set_01', mv(m, -0.1, 0.46, 0.12, 1), { only: /cup_small_01/, center: true });
    ps.add('mantel_clock_01', mv(m, -0.12, 0.46, -0.32, 2.6, 0, 0, 0.7));
    geo('canvas', mv(m, 0.05, 0.4615, 0.33, 0.5), rectUV(new THREE.PlaneGeometry(0.24, 0.3), 'paper').rotateX(-PI / 2));
  }
  // elektrische gitaar (sunburst) op standaard naast het dressoir; vorm verderop
  // dode kamerplanten bij het raam
  { const m = at(-8.3, -0.02); pot('potGrey', m, 0.17, 0.3, 0, 0, 0); geo('dryPalm', mv(m, 0, 0.26, 0), palm({ fronds: 15, h: 1.05, seed: 3, droop: 1.35 })); lsolid(m, -0.18, -0.18, 0.18, 0.18); }
  ps.add('potted_plant_02', mv(at(-6.45, 0.17), 0, H.sill1 - F - 0.02, 0, 0.8, 0, 0, 0.42), { tint: 0xb8a878 });
  ps.add('potted_plant_04', mv(at(-7.0, 0.42), 0, H.sill1 - F + 0.01, 0)); ps.add('potted_plant_04', mv(at(-7.75, 0.42), 0, H.sill1 - F + 0.01, 0, 1.4, 0, 0, 1.2));
  { const m = at(-7.3, 0.2, 0, C); geo('rope', m, tube([[0, 0, 0], [0.01, -0.35, 0], [0, -0.62, 0]], 0.003, 8, 5)); for (let i = 0; i < 3; i++) { const a = i * 2.1; geo('rope', m, tube([[0, -0.62, 0], [Math.cos(a) * 0.12, -0.92, Math.sin(a) * 0.12]], 0.002, 2, 4)); } pot('potGrey', m, 0.12, 0.13, 0, -1.02, 0); vineSet(mv(m, 0, -0.93, 0), { n: 9, len: 0.55, w: 0.2, seed: 31, size: 0.04, out: 0.09, wall: -0.1 }); vineSet(mv(m, 0, -0.93, 0, PI), { n: 7, len: 0.5, w: 0.2, seed: 33, size: 0.04, out: 0.09, wall: -0.1 }); }

  // ================= Gitaren (ook in de eetkamer) =================
  const SHAPES = {
    strat: [[0, -0.235], [0.13, -0.225], [0.17, -0.13], [0.135, 0.0], [0.15, 0.1], [0.165, 0.18], [0.12, 0.2], [0.075, 0.13], [0.03, 0.095], [-0.03, 0.1], [-0.07, 0.15], [-0.11, 0.235], [-0.165, 0.22], [-0.15, 0.1], [-0.13, 0.01], [-0.165, -0.12], [-0.13, -0.22]],
    sg: [[0, -0.22], [0.13, -0.2], [0.17, -0.11], [0.145, 0.0], [0.15, 0.1], [0.165, 0.2], [0.11, 0.17], [0.07, 0.09], [0, 0.075], [-0.07, 0.09], [-0.11, 0.17], [-0.165, 0.2], [-0.15, 0.1], [-0.145, 0.0], [-0.17, -0.11], [-0.13, -0.2]],
    lp: [[0, -0.24], [0.13, -0.225], [0.175, -0.12], [0.135, 0.01], [0.13, 0.09], [0.15, 0.15], [0.11, 0.18], [0.07, 0.11], [0, 0.17], [-0.09, 0.185], [-0.135, 0.12], [-0.125, 0.02], [-0.175, -0.12], [-0.13, -0.225]],
  };
  const guitar = (mm, kind, body, neck, guard) => {
    const strat = kind === 'strat';
    geo(body, mm, slab(outline(SHAPES[kind]), 0.03, 0.008));
    if (guard) geo(guard, mm, new THREE.ShapeGeometry(outline([[0.11, -0.12], [0.1, 0.07], [0.04, 0.085], [-0.05, 0.08], [-0.1, 0.12], [-0.09, 0.0], [-0.03, -0.08], [0.05, -0.16]])).translate(0, 0, 0.0385));
    for (const y of strat ? [-0.1, -0.035, 0.03] : [-0.055, 0.045]) lbox(strat ? 'whitePlastic' : 'chrome', mm, -0.042, y - (strat ? 0.01 : 0.02), 0.038, 0.042, y + (strat ? 0.01 : 0.02), 0.048, 0.003);
    lbox('chrome', mm, -0.045, -0.155, 0.038, 0.045, -0.138, 0.052, 0.003);
    for (let k = 0; k < 3; k++) cyl('blackPlastic', mv(mm, 0.085 + k * 0.012, -0.1 - k * 0.035, 0.045, 0, PI / 2), 0.011, 0.012, 0.014, 0, 0, 0, 14);
    geo(neck, mm, new THREE.CylinderGeometry(0.021, 0.027, 0.52, 14, 1, false, PI / 2, PI).scale(1, 1, 0.75).translate(0, 0.35, 0.036)); lbox('fretboard', mm, -0.026, 0.06, 0.036, 0.026, 0.61, 0.043, 0.002);
    for (let k = 0; k < 14; k++) { const y = 0.61 - 0.62 * (1 - 2 ** (-(k + 1) / 12)); if (y > 0.08) lbox('chrome', mm, -0.025, y, 0.043, 0.025, y + 0.0016, 0.0442, 0); if ([2, 4, 6, 8, 11].includes(k)) geo('whitePlastic', mm, new THREE.CircleGeometry(0.0045, 10).translate(0, y + 0.012, 0.0436)); }
    const hd = strat ? outline([[-0.02, 0], [0.02, 0], [0.03, 0.04], [0.036, 0.15], [0.02, 0.18], [-0.01, 0.16], [-0.022, 0.1], [-0.024, 0.04]]) : outline([[-0.022, 0], [0.022, 0], [0.038, 0.05], [0.036, 0.15], [0.012, 0.16], [0, 0.15], [-0.012, 0.16], [-0.036, 0.15], [-0.038, 0.05]]);
    geo(strat ? neck : 'blackLacquer', mv(mm, 0, 0.605, 0.02, 0, -0.12), slab(hd, 0.012, 0.002));
    for (let k = 0; k < 6; k++) { const L = strat || k > 2, y = 0.635 + (strat ? k * 0.024 : (k % 3) * 0.038), x = strat ? -0.034 : L ? -0.05 : 0.05; geo('chrome', mm, new THREE.SphereGeometry(0.008, 10, 8).scale(1, 0.7, 0.5).translate(x, y, 0.02)); cyl('chrome', mv(mm, x * 0.4, y, 0.032, 0, PI / 2), 0.0035, 0.0035, 0.016, 0, 0, 0, 8); }
    for (let k = 0; k < 6; k++) lbox('chrome', mm, -0.019 + k * 0.0075, -0.14, 0.05, -0.0183 + k * 0.0075, 0.62, 0.0507, 0);
  };
  { const m = at(-5.2, -0.5, facing(-1, -0.3)); guitar(mv(m, 0, 0.33, 0.08, 0, -0.14), 'lp', 'sunburst', 'darkwood', 'blackPlastic'); for (const s of [-1, 1]) geo('blackMetal', m, tube([[s * 0.16, 0.01, 0.24], [s * 0.05, 0.12, 0.08], [0, 0.45, -0.02]], 0.007, 12, 6)); }

  // ================= Eetkamer =================
  enter('rest');
  {
    const m = at(-8.6, -7.05, facing(1, 0));
    // fotowand: veertien lijstjes, een paar scheef gezakt
    const G = [['photo1', 0.62, 2.12, 0.52, 0.3, 'whiteWood'], ['photo2', 0.98, 1.83, 0.26, 0.2, 'brassFrame'], ['photo3', 0.98, 1.56, 0.3, 0.23, 'whiteWood'], ['photo5', 0.56, 1.76, 0.25, 0.3, 'whiteWood'], ['photo4', 0.58, 1.4, 0.26, 0.21, 'blackLacquer'], ['photo6', 0.2, 1.9, 0.27, 0.22, 'brassFrame'], ['photo8', 0.16, 1.58, 0.36, 0.28, 'whiteWood'], ['photo7', 0.2, 1.3, 0.27, 0.2, 'oak'],
      ['photo10', -0.2, 1.93, 0.26, 0.21, 'whiteWood'], ['photo11', -0.22, 1.64, 0.25, 0.2, 'brassFrame'], ['photo12', -0.2, 1.34, 0.28, 0.22, 'blackLacquer'], ['photo13', -0.55, 1.86, 0.24, 0.2, 'whiteWood'], ['photo9', -0.56, 1.55, 0.26, 0.21, 'whiteWood']];
    G.forEach(([n, x, y, w, h, fr], i) => pic(n, m, x, y, w, h, { frame: fr, mat: i % 3 ? 0.022 : 0, fw: 0.014, tilt: [0, 0.02, -0.03, 0, 0.12, 0, -0.015, 0.03, 0, -0.22, 0.02, 0, 0.05][i] }));
    { const g = mv(m, -0.15, 0.02, 0.2, 0.5, -1.35); pic('photo0', g, 0, 0.12, 0.3, 0.24, { frame: 'whiteWood', mat: 0.02 }); }
  }
  {
    const m = at(-8.275, -5.02, facing(1 / s2, -1 / s2));
    schouw(m); lbox('doorPaint', m, -0.29, 0, 0.02, 0.29, 0.86, 0.1); geo('trim', m, new THREE.TorusGeometry(0.052, 0.008, 8, 28).translate(0, 0.7, 0.104)); cyl('trim', mv(m, 0, 0.7, 0.1, 0, PI / 2), 0.045, 0.045, 0.008, 0, 0, 0, 24);
    pic('portrait', m, 0, 1.75, 0.5, 0.66, { frame: 'brassFrame', fw: 0.016, mat: 0.02, tilt: 0.03 });
    pot('ceramic', m, 0.1, 0.17, -0.33, 1.095, 0.14); geo('dryPalm', mv(m, -0.33, 1.24, 0.14), palm({ fronds: 9, h: 0.46, seed: 17, droop: 1.7 }));
    // houten vogel op een staafje
    cyl('darkwood', m, 0.045, 0.05, 0.015, 0.04, 1.103, 0.13, 20); cyl('brass', m, 0.003, 0.003, 0.2, 0.04, 1.2, 0.13, 6); geo('darkwood', m, new THREE.SphereGeometry(0.05, 18, 12).scale(2.4, 0.55, 0.6).rotateZ(0.12).translate(0.04, 1.31, 0.13)); for (const s of [-1, 1]) geo('darkwood', mv(m, 0.04, 1.32, 0.13, 0, s * 0.5), slab(outline([[-0.03, 0], [0.04, 0], [0.0, 0.12], [-0.06, 0.16]]), 0.004, 0.002));
    cyl('brass', m, 0.04, 0.045, 0.02, 0.36, 1.105, 0.14, 20); cyl('brass', m, 0.006, 0.006, 0.09, 0.36, 1.15, 0.14, 8); geo('shade', m, new THREE.CylinderGeometry(0.05, 0.075, 0.12, 28, 1, true).translate(0.36, 1.25, 0.14));
    lsolid(m, -0.5, 0, 0.5, 0.4);
  }
  // stevige houten eettafel op een grijs hoogpolig kleed, met bruinleren buisstoelen
  {
    const tx = -7.78, tz = -6.85, hl = 0.8, hw = 0.45, m = at(tx, tz);
    geo('shaggy', mv(m, 0.2, 0, 0), sheeted(2.5, 0.022, 1.95, 3, 30));
    lbox('wornwood', m, -hl, 0.73, -hw, hl, 0.78, hw, 0.007);
    for (const x of [-hl + 0.05, hl - 0.05]) for (const z of [-hw + 0.05, hw - 0.05]) lbox('wornwood', m, x - 0.05, 0, z - 0.05, x + 0.05, 0.73, z + 0.05, 0.006);
    for (const z of [-hw + 0.05, hw - 0.05]) lbox('wornwood', m, -hl + 0.1, 0.62, z - 0.02, hl - 0.1, 0.73, z + 0.02); for (const x of [-hl + 0.05, hl - 0.05]) { lbox('wornwood', m, x - 0.02, 0.62, -hw + 0.1, x + 0.02, 0.73, hw - 0.1); lbox('wornwood', m, x - 0.025, 0.12, -hw + 0.1, x + 0.025, 0.2, hw - 0.1); }
    lbox('wornwood', m, -hl + 0.07, 0.13, -0.03, hl - 0.07, 0.19, 0.03);
    solid(tx - hl, tz - hw + 0.05, tx + hl, tz + hw);
    const chair = (q) => {
      for (const s of [-1, 1]) geo('chrome', q, tube([[s * 0.21, 0.88, -0.27], [s * 0.21, 0.62, -0.215], [s * 0.21, 0.46, -0.19], [s * 0.21, 0.435, -0.1], [s * 0.21, 0.435, 0.17], [s * 0.21, 0.4, 0.225], [s * 0.21, 0.05, 0.225], [s * 0.21, 0.013, 0.18], [s * 0.21, 0.013, -0.24]], 0.0115, 44, 10, 0.12));
      geo('chrome', q, new THREE.CylinderGeometry(0.0115, 0.0115, 0.42, 10).rotateZ(PI / 2).translate(0, 0.013, -0.24));
      geo('leatherDark', mv(q, 0, 0.435, 0.0), cushion(0.44, 0.055, 0.42, { r: 0.022, puff: 0.008, seed: 2 })); geo('leatherDark', mv(q, 0, 0.6, -0.225, 0, -0.17), cushion(0.45, 0.27, 0.035, { r: 0.016, puff: 0.004, seed: 3 }));
    };
    for (const [x, z, ry] of [[-8.08, -6.22, PI + 0.1], [-7.38, -6.17, PI - 0.18], [-8.36, -7.56, PI / 2 + 0.2]]) { const q = at(x, z, ry); chair(q); lsolid(q, -0.24, -0.24, 0.24, 0.24); }
    chair(at(-8.2, -8.05, -0.9).multiply(new THREE.Matrix4().makeTranslation(0, 0.235, 0)).multiply(new THREE.Matrix4().makeRotationX(PI / 2)));
    // oude houten radio met stoffen front, rode vaas met verdorde bloemen, post en borden
    { const r = mv(m, -0.56, 0.78, 0.02, PI / 2); lbox('wornwood', r, -0.25, 0, -0.1, 0.25, 0.19, 0.09, 0.02); lbox('fabricGrey', r, -0.23, 0.02, 0.085, 0.08, 0.17, 0.095); lbox('brass', r, 0.095, 0.1, 0.088, 0.23, 0.165, 0.095); for (const x of [0.12, 0.2]) cyl('ivoryPlastic', mv(r, x, 0.05, 0.1, 0, PI / 2), 0.02, 0.022, 0.02, 0, 0, 0, 20); }
    { const v = mv(m, 0.14, 0.78, 0.06); geo('redLacquer', v, lathe([[0, 0], [0.042, 0], [0.045, 0.01], [0.065, 0.2], [0.07, 0.24], [0.064, 0.24], [0.055, 0.19]], 28)); const R = rng(8); for (let i = 0; i < 13; i++) { const a = R() * 6.3, l = 0.1 + R() * 0.12, x = Math.cos(a) * l * 0.7, z = Math.sin(a) * l * 0.7, y = 0.3 + R() * 0.13; geo('stem', v, tube([[0, 0.1, 0], [x * 0.5, y * 0.75, z * 0.5], [x, y, z]], 0.0018, 8, 4, 0.5)); const f = new THREE.IcosahedronGeometry(0.022 + R() * 0.012, 1); const p = f.attributes.position; for (let k = 0; k < p.count; k++) { const q = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(k) * 300 + p.getY(k) * 230)); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q * 0.7, p.getZ(k) * q); } f.computeVertexNormals(); geo(['pillowRust', 'dryLeaf', 'drape'][i % 3], v, f.translate(x, y, z)); } }
    geo('canvas', mv(m, 0.45, 0.7815, -0.2, 0.4), rectUV(new THREE.PlaneGeometry(0.3, 0.4), 'paper').rotateX(-PI / 2));
    ps.add('tea_set_01', mv(m, 0.5, 0.78, 0.2, 0.7), { only: /plate_large_circular/, center: true }); ps.add('wine_bottles_01', mv(m, -0.2, 0.78, -0.22), { only: /Circle(_\d)? /, center: true });
    // emaillen hanglamp met draadkorf onder een stucrozet
    const l = at(tx + 0.3, tz, 0, C); geo('ceilingPlain', l, lathe([[0, -0.03], [0.05, -0.034], [0.09, -0.022], [0.13, -0.03], [0.2, -0.016], [0.24, -0.02], [0.27, 0]], 48));
    geo('brass', l, tube([[0, 0, 0], [0.015, -0.2, 0.01], [0, -0.42, 0]], 0.006, 12, 6)); geo('blackPlastic', l, tube([[0, 0, 0.01], [-0.03, -0.18, 0], [0.02, -0.3, 0.02], [0, -0.42, 0]], 0.0035, 14, 5, 0.5));
    geo('enamel', l, lathe([[0.03, -0.42], [0.05, -0.47], [0.06, -0.56], [0.12, -0.6], [0.24, -0.68], [0.27, -0.73], [0.26, -0.73], [0.23, -0.685], [0.11, -0.61], [0.04, -0.57]], 40));
    geo('milkGlass', l, new THREE.SphereGeometry(0.21, 28, 12, 0, PI * 2, PI / 2, PI / 2).scale(1, 0.5, 1).translate(0, -0.71, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI; geo('brass', l, tube([[Math.cos(a) * 0.255, -0.73, Math.sin(a) * 0.255], [Math.cos(a) * 0.17, -0.82, Math.sin(a) * 0.17], [0, -0.845, 0], [-Math.cos(a) * 0.17, -0.82, -Math.sin(a) * 0.17], [-Math.cos(a) * 0.255, -0.73, -Math.sin(a) * 0.255]], 0.0025, 24, 5, 0.5)); }
    for (const [r, y] of [[0.09, -0.838], [0.17, -0.82]]) geo('brass', l, new THREE.TorusGeometry(r, 0.0025, 5, 40).rotateX(PI / 2).translate(0, y, 0));
  }
  radiator(at(-6.4, -8.54), 1.4, 0.5);
  geo('drape', at(-7.36, -8.47, 0, C - 0.12), curtain(0.3, 2.6, { folds: 5, amp: 0.035, seed: 15 })); geo('drape', at(-5.5, -8.45, 0, C - 0.12), curtain(0.3, 2.6, { folds: 5, amp: 0.035, seed: 16 }));
  geo('chrome', W0, new THREE.CylinderGeometry(0.01, 0.01, 3.1, 8).rotateZ(PI / 2).translate(-6.98, C - 0.11, -8.45));
  // smalle boekenkast bij de deur
  {
    const m = at(-5.38, -6.2, facing(-1, 0)), hw = 0.4;
    for (const x of [-hw, hw - 0.022]) lbox('oak', m, x, 0, 0, x + 0.022, 2, 0.32); lbox('oak', m, -hw, 0, 0, hw, 2, 0.01);
    for (let i = 0; i < 6; i++) lbox('oak', m, -hw + 0.022, 0.06 + i * 0.385, 0.01, hw - 0.022, 0.08 + i * 0.385, 0.32);
    for (const [i, x0, x1, t] of [[1, -0.37, 0.2, 0], [2, -0.1, 0.36, 0], [3, -0.37, 0.05, 0], [3, 0.12, 0.34, 0.14], [4, -0.3, 0.35, 0]]) { const y = 0.08 + i * 0.385, k = mv(m, (x0 + x1) / 2, y, 0.2, 0, 0, t); const g = new THREE.BoxGeometry(x1 - x0, 0.27, 0.17).translate(0, 0.135, 0); const uv = g.attributes.uv, r = ART.books, w = (x1 - x0) / 0.8, o = (i * 0.17) % (1 - w); for (let q = 0; q < uv.count; q++) { const f = Math.floor(q / 4); uv.setXY(q, r[0] + (f < 2 ? 0.02 : o + uv.getX(q) * w) * (r[2] - r[0]), r[1] + (f === 2 ? 0.3 : 0.04 + uv.getY(q) * 0.9) * (r[3] - r[1])); } geo('canvas', k, g); }
    ps.add('book_encyclopedia_set_01', mv(m, -0.2, 0.085, 0.16), { skip: /paper/ }); ps.add('ceramic_vase_01', mv(m, -0.25, 0.85, 0.16, 0, 0, 0, 0.6)); ps.add('alarm_clock_01', mv(m, 0.24, 1.62 - 0.385, 0.18, 0.2)); ps.add('boombox', mv(m, 0, 2.0, 0.15, 0.1, 0, 0, 0.8));
    lsolid(m, -hw, 0, hw, 0.34);
    for (let i = 0; i < 5; i++) { const k = at(-5.8 + i * 0.05, -5.95 - i * 0.13, i * 1.3); lbox(['pillowRust', 'fabricGrey', 'darkCloth'][i % 3], k, -0.08, 0, -0.11, 0.08, 0.028, 0.11, 0.003); lbox('matboard', k, -0.076, 0.004, -0.106, 0.084, 0.024, 0.106, 0); }
  }
  // drie elektrische gitaren aan de wand met een wandlampje
  {
    const m = at(-5.38, -7.55, facing(-1, 0)), hang = (x, y, t, ...a) => { guitar(mv(m, x, y, 0.035, 0, 0, t), ...a); lbox('blackMetal', m, x - 0.03, y + 0.6, 0, x + 0.03, y + 0.66, 0.012); for (const s of [-1, 1]) geo('rubber', m, tube([[x + s * 0.012, y + 0.63, 0.01], [x + s * 0.034, y + 0.625, 0.05], [x + s * 0.034, y + 0.64, 0.085]], 0.007, 8, 8)); };
    hang(-0.6, 1.1, 0.03, 'strat', 'patchwork', 'oak', 'whitePlastic'); hang(-0.04, 1.07, -0.02, 'sg', 'ivoryPlastic', 'darkwood', null); hang(0.5, 1.08, 0.05, 'lp', 'sunburst', 'darkwood', null);
    lsolid(m, -0.85, 0, 0.8, 0.1);
    lbox('brass', m, -1.03, 1.02, 0, -0.95, 1.16, 0.012, 0.004); geo('brass', m, tube([[-0.99, 1.06, 0.01], [-0.99, 1.04, 0.09], [-0.99, 1.1, 0.1]], 0.005, 12, 8)); geo('shadeLit', m, new THREE.CylinderGeometry(0.05, 0.08, 0.13, 28, 1, true).translate(-0.99, 1.18, 0.1));
    level.bakeLights.push({ p: world(m, -0.99, 1.17, 0.1), c: [1.5, 0.78, 0.28], g: 0, direct: true });
  }
  // resonatorgitaar tegen de rode muur
  {
    const m = mv(at(-8.44, -5.98, facing(1, 0)), 0, 0.27, 0.1, 0, -0.2);
    geo('wornwood', m, slab(outline([[0, -0.25], [0.15, -0.22], [0.195, -0.1], [0.15, 0.03], [0.125, 0.09], [0.145, 0.19], [0.08, 0.245], [0, 0.25], [-0.08, 0.245], [-0.145, 0.19], [-0.125, 0.09], [-0.15, 0.03], [-0.195, -0.1], [-0.15, -0.22]]), 0.07, 0.008));
    geo('chrome', m, lathe([[0, 0.012], [0.03, 0.014], [0.05, 0.006], [0.09, 0.012], [0.12, 0.008], [0.128, 0]], 40).rotateX(PI / 2).translate(0, -0.08, 0.079)); for (let i = 0; i < 12; i++) geo('soot', m, new THREE.CircleGeometry(0.009, 10).translate(Math.cos(i * 0.5236) * 0.075, -0.08 + Math.sin(i * 0.5236) * 0.075, 0.0925));
    for (const s of [-1, 1]) geo('soot', m, new THREE.CircleGeometry(0.025, 18).translate(s * 0.075, 0.15, 0.0795));
    geo('darkwood', m, new THREE.BoxGeometry(0.05, 0.5, 0.025).translate(0, 0.45, 0.075)); lbox('fretboard', m, -0.026, 0.12, 0.086, 0.026, 0.7, 0.092); lbox('darkwood', m, -0.035, 0.7, 0.065, 0.035, 0.86, 0.08);
    for (let k = 0; k < 6; k++) { lbox('chrome', m, -0.019 + k * 0.0075, -0.12, 0.095, -0.0183 + k * 0.0075, 0.72, 0.0957, 0); cyl('chrome', mv(m, (k < 3 ? -1 : 1) * 0.045, 0.74 + (k % 3) * 0.04, 0.072, 0, 0, PI / 2), 0.004, 0.004, 0.022, 0, 0, 0, 8); }
    solid(-8.6, -6.2, -8.2, -5.7);
  }
  { const m = at(-5.7, -8.2); ps.add('potted_plant_02', mv(m, 0, 0, 0, 0.6, 0, 0, 1.1), { tint: 0xa89868 }); lsolid(m, -0.25, -0.25, 0.25, 0.25); }
  { const m = at(-5.705, -5.0, PI); panelFront(m, 0.6, 2.25, 4, 0.02, 1); }
  vineSet(at(-6.15, -4.75, PI, F + 2.62), { n: 6, len: 1.6, w: 0.25, seed: 44, size: 0.05, wall: 0.04 });

  // ================= Keuken =================
  {
    const front = (m, x0, y0, x1, y1, z, hx, hy) => { lbox('kitchenWhite', m, x0 + 0.002, y0, z, x1 - 0.002, y1, z + 0.018, 0.005); if (hx !== undefined) bow(m, hx, hy, z + 0.018); };
    // rechts (oost): fornuis, spoelkastje, koelkast. m: x langs de muur (van z=-6 naar achter), +z de keuken in
    const m = at(-3.29, -6.01, facing(-1, 0)); // lokale +x = wereld +z
    const X = (z) => z + 6.01; // wereld-z naar lokale x
    const D = 0.6, a = X(-6.62), e = X(-7.93), yT = 0.9;
    lbox('kitchenWhite', m, a, 0.1, 0, e, 0.7, D - 0.02); lbox('kitchenWhite', m, a, 0.7, D - 0.05, e, 0.86, D - 0.02); lbox('blackPlastic', m, a, 0, 0, e, 0.1, D - 0.06);
    for (let i = 0; i < 3; i++) { const x0 = a + ((e - a) * i) / 3, x1 = a + ((e - a) * (i + 1)) / 3, l = Math.min(x0, x1), r = Math.max(x0, x1); front(m, l, 0.7, r, 0.855, D - 0.02, (l + r) / 2, 0.775); front(m, l, 0.12, r, 0.695, D - 0.02, i % 2 ? l + 0.09 : r - 0.09, 0.62); }
    // blad met ronde voorkant
    { const s = new THREE.Shape([[e, 0], [0, 0], [0, -D - 0.01], [e, -D - 0.01]].map(([x, y]) => new THREE.Vector2(x, y))), h = new THREE.Path(); h.absarc(X(-7.3), -0.32, 0.185, 0, PI * 2, true); s.holes.push(h);
      geo('beech', m, new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.007, bevelSegments: 3, curveSegments: 24 }).rotateX(-PI / 2).scale(1, 1, 1).translate(0, 0.869, 0)); }
    // witte oven met rvs kookplaat en gietijzeren pannendragers
    { const g = mv(m, X(-6.32), 0, 0); lbox('enamel', g, -0.3, 0.02, 0.02, 0.3, 0.86, D, 0.006); lbox('ovenGlass', g, -0.24, 0.28, D, 0.24, 0.62, D + 0.012, 0.006); lbox('enamel', g, -0.29, 0.06, D, 0.29, 0.2, D + 0.012); geo('whitePlastic', g, tube([[-0.24, 0.67, D], [-0.23, 0.67, D + 0.045], [0.23, 0.67, D + 0.045], [0.24, 0.67, D]], 0.009, 24, 8, 0.05));
      for (let i = 0; i < 6; i++) { cyl('whitePlastic', mv(g, -0.22 + i * 0.088, 0.785, D + 0.012, 0, PI / 2), 0.02, 0.024, 0.026, 0, 0, 0, 20); lbox('blackPlastic', g, -0.222 + i * 0.088, 0.79, D + 0.025, -0.218 + i * 0.088, 0.803, D + 0.0265, 0); }
      lbox('steel', g, -0.29, 0.9, 0.05, 0.29, 0.912, D - 0.03, 0.004);
      for (const x of [-0.14, 0.14]) for (const z of [0.18, 0.43]) { cyl('blackMetal', g, 0.042, 0.05, 0.016, x, 0.922, z, 24); cyl('steel', g, 0.028, 0.028, 0.006, x, 0.932, z, 20); for (let q = 0; q < 4; q++) { const t = mv(g, x, 0.945, z, q * PI / 2); lbox('blackMetal', t, 0.03, -0.005, -0.005, 0.125, 0.006, 0.005, 0.002); } geo('blackMetal', g, new THREE.TorusGeometry(0.12, 0.005, 6, 4).rotateX(PI / 2).rotateY(PI / 4).translate(x, 0.94, z)); }
      ps.add('pot_enamel_01', mv(g, 0.14, 0.952, 0.2, 0.7)); ps.add('brass_pan_01', mv(g, -0.14, 0.952, 0.43, 2.4)); }
    // ronde spoelbak en crème zwanenhalskraan
    { const s = mv(m, X(-7.3), 0.9, 0.32); geo('steel', s, lathe([[0.2, 0.004], [0.185, 0.006], [0.178, -0.01], [0.165, -0.13], [0.12, -0.15], [0.02, -0.155], [0, -0.15]], 40)); geo('steel', s, new THREE.RingGeometry(0.178, 0.215, 40).rotateX(-PI / 2).translate(0, 0.0045, 0)); geo('ivoryPlastic', s, tube([[0.2, 0, -0.18], [0.2, 0.26, -0.18], [0.17, 0.32, -0.15], [0.08, 0.33, -0.06], [0.05, 0.31, -0.02], [0.045, 0.25, 0]], 0.011, 34, 10, 0.3)); cyl('ivoryPlastic', s, 0.022, 0.025, 0.05, 0.2, 0.025, -0.18, 20); lbox('ivoryPlastic', s, 0.19, 0.055, -0.19, 0.21, 0.065, -0.1); ps.add('tea_set_01', mv(s, -0.02, -0.1, 0, 0.5, 0.35), { only: /plate_large_circular/, center: true }); ps.add('tea_set_01', mv(s, 0.04, -0.085, 0.03, 1.5, -0.25), { only: /plate_large_circular/, center: true }); }
    // koelkast
    lbox('enamel', m, X(-8.53), 0, 0.02, X(-7.95), 1.85, D, 0.02); lbox('blackPlastic', m, X(-8.53), 1.2, D - 0.03, X(-7.95), 1.208, D + 0.001, 0); bow(m, X(-8.03), 0.95, D, 0.22, true); bow(m, X(-8.03), 1.4, D, 0.16, true);
    // bovenkastjes, afzuigkap, lichtbak met warm licht
    lbox('kitchenWhite', m, 0.01, 1.52, 0, e, 2.34, 0.33); { const n = 4; for (let i = 0; i < n; i++) { const w = (e - 0.01) / n, x0 = 0.01 + i * w, lo = Math.min(x0, x0 + w), hi = Math.max(x0, x0 + w); front(m, lo, i === 0 ? 1.72 : 1.53, hi, 2.33, 0.33, (lo + hi) / 2 + 0.1, i === 0 ? 1.8 : 1.62); } }
    lbox('steel', m, Math.min(0.02, X(-6.6)), 1.5, 0.02, Math.max(0.02, X(-6.6)), 1.6, 0.46, 0.006);
    lbox('oakTrim', m, 0.01, 1.475, 0.3, e, 1.52, 0.33);
    geo('tileWhite', m, new THREE.PlaneGeometry(Math.abs(e), 0.6).translate(e / 2, 1.2, 0.004));
    lbox('underLight', m, X(-7.75), 1.505, 0.12, X(-7.0), 1.515, 0.17, 0); level.bakeLights.push({ p: world(m, X(-7.35), 1.47, 0.16), c: [1.5, 0.95, 0.42], g: 0, direct: true });
    // rail met keukengerei
    { const x0 = X(-6.75), x1 = X(-7.15); geo('chrome', m, tube([[x0, 1.38, 0.045], [x1, 1.38, 0.045]], 0.006, 2, 8)); for (let i = 0; i < 6; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / 6, L = 0.2 + (i % 3) * 0.02, k = i % 2 ? 'blackPlastic' : 'steel'; geo('blackPlastic', m, tube([[x, 1.375, 0.05], [x, 1.375 - L * 0.7, 0.055]], 0.006, 4, 8)); if (i % 3 === 0) geo(k, m, new THREE.SphereGeometry(0.036, 16, 8, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).translate(x, 1.375 - L - 0.01, 0.05)); else geo(k, mv(m, x, 1.375 - L - 0.03, 0.055), slab(outline([[-0.012, 0.05], [0.012, 0.05], [0.032, 0.0], [0.03, -0.05], [-0.03, -0.05], [-0.032, 0.0]]), 0.002, 0.001)); } }
    ps.add('all_purpose_cleaner', mv(m, X(-7.62), 0.9, 0.12, 0.4, 0, 0, 0.75)); ps.add('wine_bottles_01', mv(m, X(-6.62), 0.9, 0.08, 0, 0, 0, 0.9), { only: /Circle005/, center: true });
    solid(-3.92, -6.01, -3.29, -8.54);

    // links (west): smal aanrecht met koffiemachine en voorraadpotten
    const n = at(-5.24, -6.6, facing(1, 0)), wl = 1.4;
    lbox('beech', n, 0, 0.862, 0, wl, 0.9, 0.42, 0.012); lbox('kitchenWhite', n, 0, 0.0, 0, 0.62, 0.86, 0.36); front(n, 0, 0.1, 0.31, 0.855, 0.36, 0.23, 0.78); front(n, 0.31, 0.1, 0.62, 0.855, 0.36, 0.39, 0.78); lbox('kitchenWhite', n, wl - 0.02, 0, 0, wl, 0.86, 0.4);
    radiator(mv(n, 1.02, 0, 0), 0.62, 0.6);
    lbox('kitchenWhite', n, 0, 1.52, 0, wl, 2.34, 0.31); for (let i = 0; i < 4; i++) if (i !== 1) front(n, i * wl / 4, 1.53, (i + 1) * wl / 4, 2.33, 0.31, (i + (i % 2 ? 0.28 : 0.72)) * wl / 4, 1.62);
    { const o = mv(n, wl / 4, 0, 0.32, -1.1); lbox('kitchenWhite', o, 0, 1.53, 0, wl / 4 - 0.004, 2.33, 0.018); bow(o, 0.26, 1.62, 0.018); } lbox('soot', n, wl / 4 + 0.01, 1.54, 0.3, wl / 2 - 0.01, 2.32, 0.311, 0);
    geo('tileWhite', n, new THREE.PlaneGeometry(wl, 0.62).translate(wl / 2, 1.21, 0.004));
    { const c = mv(n, 0.22, 0.9, 0.2, 0.15); lbox('blackPlastic', c, -0.14, 0, -0.17, 0.14, 0.05, 0.2, 0.012); lbox('blackPlastic', c, -0.14, 0.05, -0.17, 0.14, 0.36, 0.0, 0.02); lbox('blackPlastic', c, -0.14, 0.24, -0.02, 0.14, 0.36, 0.16, 0.02); lbox('steel', c, -0.1, 0.275, 0.158, 0.1, 0.345, 0.164, 0.003); cyl('steel', c, 0.02, 0.024, 0.06, 0, 0.215, 0.08, 20); lbox('steel', c, -0.12, 0.05, 0.0, 0.12, 0.056, 0.19, 0.002); cyl('blackPlastic', mv(c, 0.07, 0.31, 0.166, 0, PI / 2), 0.018, 0.018, 0.012, 0, 0, 0, 18); }
    for (const [x, z, r, h, k, f] of [[0.6, 0.14, 0.055, 0.24, 'pasta', 0.8], [0.74, 0.1, 0.06, 0.18, 'grain', 0.55], [0.72, 0.24, 0.05, 0.13, 'pasta', 0.5], [0.9, 0.13, 0.06, 0.2, 'grain', 0.3]]) { const j = mv(n, x, 0.9, z); cyl(k, j, r * 0.9, r * 0.9, h * f, 0, h * f / 2 + 0.004, 0, 18); geo('jarGlass', j, lathe([[0, 0], [r, 0], [r * 1.02, h * 0.8], [r * 0.8, h * 0.92], [r * 0.8, h]], 28)); geo('jarGlass', j, new THREE.SphereGeometry(r * 0.84, 20, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.3, 1).translate(0, h, 0)); geo('steel', j, new THREE.TorusGeometry(r * 0.84, 0.003, 6, 28).rotateX(PI / 2).translate(0, h, 0)); }
    ps.add('vintage_electric_kettle', mv(n, 1.18, 0.9, 0.2, 0.5, 0, 0, 0.85)); ps.add('russian_food_cans_01', mv(n, 1.02, 0.9, 0.3, -0.3)); ps.add('wooden_cutting_board', mv(n, 1.3, 0.92, 0.04, 0, PI / 2 - 0.12, 0, 0.8));
    geo('checkRed', mv(n, 0.02, 1.5, 0.36, 0.1), curtain(0.2, 0.55, { folds: 3, amp: 0.02, seed: 3 }));
    solid(-5.24, -6.6, -4.79, -8.0);
    // rvs pedaalemmer, radiator en mat bij de achterdeur
    { const p = at(-5.06, -6.32); cyl('steel', p, 0.14, 0.14, 0.62, 0, 0.33, 0, 32); cyl('blackPlastic', p, 0.145, 0.145, 0.03, 0, 0.015, 0, 32); geo('blackPlastic', p, new THREE.SphereGeometry(0.143, 28, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.25, 1).translate(0, 0.64, 0)); lsolid(p, -0.15, -0.15, 0.15, 0.15); }
    geo('coir', at(-4.46, -8.25), sheeted(0.62, 0.014, 0.4, 5, 10));
    ps.add('plastic_broom', mv(at(-3.95, -8.47), 0, 0, 0, PI, 0.12)); ps.add('dustpan', at(-3.98, -8.2, 0.4, F + 0.0)); ps.add('trashbag', at(-4.98, -8.25, 1.2, F)); solid(-5.24, -8.02, -4.88, -8.5);
    const R = rng(3); for (let i = 0; i < 9; i++) { const g = new THREE.CircleGeometry(0.03 + R() * 0.045, 3 + (i % 2)); g.rotateX(-PI / 2 + (R() - 0.5) * 0.3); g.rotateY(R() * 6); g.translate(-4.5 + (R() - 0.5) * 0.5, F + 0.008, -7.2 + (R() - 0.5) * 0.4); geo('ceramic', W0, g); }
    ps.add('street_rat', mv(at(-4.72, -8.12, 2.2), 0, 0, 0, 0, 0, 0, 1.4));
  }

  // ================= Slaapkamer 5,4 m² =================
  {
    const m = at(-3.17, -7.25, facing(1, 0));
    lbox('kitchenWhite', m, -0.75, 0, 0, 0.75, 2.3, 0.58);
    for (const [x0, x1, z] of [[-0.73, 0.02, 0.585], [-0.02, 0.73, 0.61]]) { lbox('mirror', m, x0 + 0.015, 0.05, z, x1 - 0.015, 2.24, z + 0.004, 0); for (const x of [x0, x1 - 0.015]) lbox('steel', m, x, 0.04, z - 0.005, x + 0.015, 2.25, z + 0.01, 0.002); for (const y of [0.04, 0.75, 1.5, 2.24]) lbox('whitePlastic', m, x0, y, z - 0.002, x1, y + 0.012, z + 0.008, 0.002); }
    lsolid(m, -0.75, 0, 0.75, 0.63);
    panelFront(at(-1.295, -6.55, PI), 0.6, 2.25, 4, 0.02, -1);
    radiator(at(-1.55, -8.54), 0.95, 0.62); for (const [x, s] of [[-1.85, 3], [-1.35, 4]]) { geo('towel', at(x, -8.43, 0, F + 0.84), curtain(0.26, 0.6, { folds: 2.5 | 0, amp: 0.03, seed: s })); bow(at(x, -8.45, 0, F), 0, 0.85, 0, 0.05, true); }
    geo('towel', at(-1.75, -7.6, 0.1), sheeted(0.95, 0.025, 0.62, 8));
    // matras met verkreukeld laken en kussen
    geo('mattress', at(-1.62, -7.35, 0.04), cushion(0.9, 0.17, 1.35, { r: 0.05, puff: 0.012, seed: 5, seg: 14 })); geo('sheet', at(-1.55, -7.1, 0.3, F + 0.135), sheeted(0.82, 0.05, 0.75, 9)); geo('pillowStripe', at(-1.62, -7.85, 0.2, F + 0.16), cushion(0.6, 0.13, 0.36, { r: 0.05, puff: 0.03, seed: 8 }));
    solid(-1.98, -6.72, -1.12, -8.05);
    { const t = at(-1.45, -6.28, 0.3); for (const x of [-0.19, 0.19]) { for (const s of [-1, 1]) lbox('oak', mv(t, x, 0, s * 0.13, 0, s * 0.12), -0.015, 0, -0.02, 0.015, 0.47, 0.02); } lbox('oak', t, -0.21, 0.46, -0.13, 0.21, 0.485, 0.13, 0.006); lbox('oak', t, -0.18, 0.22, 0.06, 0.18, 0.24, 0.24, 0.005); lsolid(t, -0.22, -0.2, 0.22, 0.22); }
    ps.add('cardboard_box_01', at(-1.3, -6.85, 0.3)); 
  }

  // ================= Badkamer =================
  {
    // wasmachine met droger erop
    for (const y of [0, 0.86]) {
      const m = at(-3.75, -9.66, facing(1, 0), F + y); lbox('enamel', m, -0.3, 0.01, 0, 0.3, 0.845, 0.58, 0.012);
      geo('blackPlastic', m, new THREE.TorusGeometry(0.165, 0.028, 12, 40).translate(0, 0.42, 0.585)); geo('ovenGlass', m, new THREE.SphereGeometry(0.15, 28, 14).scale(1, 1, 0.28).translate(0, 0.42, 0.58)); lbox('whitePlastic', m, -0.28, 0.73, 0.578, 0.28, 0.83, 0.586, 0.003); cyl('chrome', mv(m, 0.02, 0.78, 0.59, 0, PI / 2), 0.026, 0.03, 0.02, 0, 0, 0, 24); lbox('ovenGlass', m, 0.09, 0.755, 0.585, 0.24, 0.805, 0.588, 0);
    }
    solid(-3.75, -9.36, -3.15, -9.97);
    // zwevend badmeubel met twee lades, spiegelkast
    { const m = at(-3.38, -8.89, PI); for (const y of [0.34, 0.6]) lbox('greyLacquer', m, -0.35, y, 0.02, 0.35, y + 0.25, 0.46, 0.004); geo('ceramic', m, slab(outline([[-0.36, 0], [0.36, 0], [0.365, 0.24], [0.36, 0.47], [0, 0.475], [-0.36, 0.47], [-0.365, 0.24]]), 0.03, 0.006).rotateX(PI / 2).translate(0, 0.9, 0)); geo('soot', m, new THREE.CircleGeometry(0.02, 16).rotateX(-PI / 2).translate(0, 0.9075, 0.26)); geo('chrome', m, tube([[0, 0.9, 0.08], [0, 1.03, 0.08], [0, 1.05, 0.1], [0, 1.045, 0.2]], 0.012, 20, 10)); lbox('kitchenWhite', m, -0.33, 1.25, 0, 0.33, 1.92, 0.13); lbox('mirror', m, -0.325, 1.255, 0.13, -0.002, 1.915, 0.134, 0); lbox('mirror', m, 0.002, 1.255, 0.13, 0.325, 1.915, 0.134, 0); lbox('whitePlastic', m, 0.2, 0.9, 0.1, 0.24, 1.02, 0.14); geo('towel', mv(m, -0.37, 0.86, 0.22, PI / 2), curtain(0.24, 0.6, { folds: 2, amp: 0.02, seed: 2 })); solid(-3.75, -8.89, -2.98, -9.36); }
    // inloopdouche: donkere tegels, regendouche, glazen wand met schuifrail
    box('tileDark', -1.75, F, -9.96, -0.995, F + 2.4, -9.952, 0); box('tileDark', -1.003, F, -8.89, -0.992, F + 2.4, -9.96, 0); box('tileDark', -1.75, F + 0.001, -8.9, -1.0, F + 0.01, -9.96, 0);
    box('showerGlass', -1.758, F + 0.03, -9.0, -1.75, F + 2.05, -9.65, 0); box('steel', -1.772, F + 2.05, -8.92, -1.738, F + 2.085, -9.95); box('steel', -1.77, F, -8.92, -1.74, F + 0.03, -9.95); for (const z of [-8.99, -9.65]) box('steel', -1.765, F + 0.03, z - 0.012, -1.743, F + 2.05, z);
    { const m = at(-1.3, -9.952, 0); geo('chrome', m, tube([[0.05, 0.95, 0.05], [0.05, 2.12, 0.05], [0.04, 2.2, 0.1], [0, 2.2, 0.36], [0, 2.16, 0.38]], 0.011, 40, 10, 0.1)); geo('chrome', m, lathe([[0, 0.03], [0.02, 0.028], [0.13, 0.008], [0.132, 0], [0, 0]], 36).translate(0, 2.13, 0.38)); lbox('chrome', m, -0.1, 0.93, 0.03, 0.2, 0.97, 0.075, 0.016); geo('chrome', m, tube([[0.14, 0.95, 0.06], [0.2, 0.55, 0.09], [0.1, 0.42, 0.1], [0.02, 0.8, 0.08], [0.06, 1.55, 0.08]], 0.006, 50, 8, 0.6)); geo('whitePlastic', mv(m, 0.06, 1.6, 0.11, 0, 0.5), lathe([[0, 0], [0.055, 0], [0.06, 0.012], [0.02, 0.03], [0, 0.03]], 26).rotateX(PI / 2)); lbox('whitePlastic', m, 0.2, 1.05, 0.02, 0.29, 1.07, 0.16); ps.add('bleach_bottle', mv(m, 0.25, 1.07, 0.08, 0, 0, 0, 0.7)); geo('steel', m, new THREE.CircleGeometry(0.05, 20).rotateX(-PI / 2).translate(-0.05, 0.0115, 0.5)); }
    solid(-1.76, -9.0, -1.74, -9.65);
    geo('towel', at(-2.55, -9.45, 0.5), sheeted(0.55, 0.05, 0.42, 77, 16)); geo('towel', at(-2.5, -9.4, 1.4, F + 0.03), sheeted(0.3, 0.06, 0.25, 71, 12));
    ps.add('rubber_duck_toy', at(-2.05, -9.8, 0.4, F).multiply(new THREE.Matrix4().makeScale(0.45, 0.45, 0.45))); ps.add('wicker_basket_01', at(-2.35, -9.78, 0.1));
  }

  // toiletpot: gedraaide kom, zitting, deksel. +z = voorkant
  const toilet = (m) => {
    geo('ceramic', m, lathe([[0, 0], [0.115, 0], [0.12, 0.02], [0.095, 0.1], [0.1, 0.2], [0.16, 0.32], [0.185, 0.385], [0.17, 0.395], [0.15, 0.385], [0.1, 0.26], [0, 0.22]], 36).scale(1, 1, 1.28).translate(0, 0, 0.36)); lbox('ceramic', m, -0.13, 0, 0.02, 0.13, 0.39, 0.25, 0.03);
    geo('whitePlastic', m, slab(outline([[0, -0.02], [0.13, 0], [0.185, 0.16], [0.17, 0.33], [0, 0.45], [-0.17, 0.33], [-0.185, 0.16], [-0.13, 0]]), 0.018, 0.008).rotateX(PI / 2).translate(0, 0.43, 0.17));
    lbox('ceramic', m, -0.19, 0.42, 0, 0.19, 0.78, 0.17, 0.025); lbox('ceramic', m, -0.2, 0.775, -0.0, 0.2, 0.81, 0.18, 0.012); cyl('chrome', m, 0.02, 0.02, 0.012, 0, 0.815, 0.09, 18);
  };

  // ================= Toilet =================
  {
    // gewelfd plafond onder de trap
    { const pos = [], n = 14; for (let i = 0; i < n; i++) { const p = (t) => { const a = (t * PI) / 2; return [-2.57 - 0.95 * (1 - Math.cos(a)), F + 1.65 + 0.88 * Math.sin(a)]; }; const [x0, y0] = p(i / n), [x1, y1] = p((i + 1) / n); pos.push(x0, y0, -3.98, x1, y1, -3.98, x1, y1, -4.75, x0, y0, -3.98, x1, y1, -4.75, x0, y0, -4.75); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); geo('vault', W0, q); }
    toilet(at(-2.58, -4.36, facing(-1, 0))); solid(-3.1, -4.17, -2.57, -4.54);
    { const m = at(-3.4, -3.98, PI); geo('ceramic', m, slab(outline([[-0.18, 0], [0.18, 0], [0.19, 0.1], [0.12, 0.2], [0, 0.215], [-0.12, 0.2], [-0.19, 0.1]]), 0.1, 0.012).rotateX(PI / 2).translate(0, 0.86, 0)); geo('ceramic', m, new THREE.SphereGeometry(0.13, 24, 12).scale(1, 0.5, 0.6).translate(0, 0.77, 0.1)); lbox('ceramic', m, -0.18, 0.84, 0, 0.18, 0.95, 0.02, 0.006); geo('chrome', m, tube([[0.1, 1.05, 0], [0.1, 1.05, 0.06], [0.1, 1.04, 0.1], [0.1, 1.0, 0.1]], 0.008, 14, 8)); geo('ivoryPlastic', m, tube([[0, 0.72, 0.1], [0, 0.6, 0.1], [0.02, 0.5, 0.09], [0, 0.56, 0.05], [0, 0.6, 0.0]], 0.016, 30, 10, 0.4)); geo('towel', mv(m, -0.24, 0.98, 0.03), curtain(0.12, 0.42, { folds: 2, amp: 0.015, seed: 6 })); for (let i = 0; i < 3; i++) geo('matboard', m, lathe([[0.02, 0], [0.055, 0], [0.055, 0.1], [0.02, 0.1], [0.02, 0]], 24).translate(-0.2, 0.02 + i * 0.102, 0.08)); }
    vineSet(at(-3.69, -4.5, facing(1, 0), F + 1.75), { n: 7, len: 0.7, w: 0.16, seed: 51, size: 0.026, wall: 0.03 }); lbox('oak', at(-3.71, -4.5, facing(1, 0)), -0.14, 1.7, 0, 0.14, 1.72, 0.13);
    ps.add('plunger', at(-2.66, -4.05));
  }

  // ================= Meterkast =================
  { const m = at(-2.57, -3.4, facing(-1, 0)); lbox('planks', m, -0.4, 0.9, 0, 0.4, 2.1, 0.02); ps.add('power_box_01', mv(m, -0.05, 1.65, 0.07)); for (let i = 0; i < 6; i++) geo('blackPlastic', m, tube([[-0.2 + i * 0.05, 1.9, 0.05], [-0.22 + i * 0.05, 2.1, 0.04], [-0.2 + i * 0.045, 2.4, 0.03]], 0.005, 8, 6)); lbox('ivoryPlastic', m, 0.1, 1.05, 0.02, 0.3, 1.3, 0.12, 0.01); }
  box('oak', -3.71, F + 1.6, -2.97, -3.4, F + 1.625, -3.8); ps.add('bleach_bottle', at(-3.55, -3.5, 0, F + 1.625)); ps.add('all_purpose_cleaner', at(-3.55, -3.25, 1, F + 1.625)); 

  // ================= Entree =================
  {
    // kapstok met hoedenplank en jassen
    const m = at(-3.55, -5.82, 0);
    lbox('darkwood', m, -0.42, 1.68, 0, 0.42, 1.78, 0.02); lbox('darkwood', m, -0.42, 1.84, 0, 0.42, 1.86, 0.22); for (const x of [-0.4, 0.4]) geo('blackMetal', m, tube([[x, 1.7, 0.01], [x, 1.76, 0.12], [x, 1.84, 0.2]], 0.005, 8, 6)); for (let i = 0; i < 5; i++) geo('brass', m, tube([[-0.34 + i * 0.17, 1.73, 0.02], [-0.34 + i * 0.17, 1.72, 0.07], [-0.34 + i * 0.17, 1.76, 0.085]], 0.005, 8, 8));
    const coat = (x, k, w, h, s) => { const g = curtain(w, h, { folds: 4, amp: 0.03, seed: s, gather: 0.15 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / h; const u = p.getX(i) / (w / 2); p.setX(i, p.getX(i) * (0.35 + 0.65 * Math.min(1, t * 5 + 0.1))); p.setZ(i, p.getZ(i) + (1 - u * u) * 0.09 * Math.min(1, t * 6) + 0.02); } g.computeVertexNormals(); geo(k, mv(m, x, 1.72, 0.02), g); for (const q of [-1, 1]) geo(k, m, new THREE.CapsuleGeometry(0.04, h * 0.45, 4, 12).scale(1, 1, 0.8).rotateZ(q * 0.07).translate(x + q * w * 0.46, 1.72 - h * 0.42, 0.06)); };
    coat(-0.26, 'darkCloth', 0.34, 1.0, 5); coat(0.08, 'fabricGrey', 0.32, 0.85, 7); coat(0.32, 'plaid', 0.28, 0.8, 9);
    solid(-4.0, -5.82, -3.1, -5.74);
    // ingelijste zwart-witfoto's
    const a = at(-4.9, -4.35, facing(1, 0)); pic('photo5', a, -0.12, 1.66, 0.36, 0.48, { mat: 0.06 }); pic('photo7', a, 0.36, 1.66, 0.32, 0.4, { mat: 0.05, tilt: 0.06 });
    const c = at(-1.6, -5.82, 0); ['photo9', 'photo12', 'photo0'].forEach((n, i) => pic(n, c, -0.45 + i * 0.46, 1.62, 0.34, 0.42, { mat: 0.05, tilt: [0, -0.04, 0.02][i] }));
    // drie smalle stadsdoekjes onder elkaar, luikje in de lambrisering
    ['tall0', 'tall1', 'tall2'].forEach((n, i) => pic(n, at(-3.35, -4.91, PI), 0.42, 2.06 - i * 0.32, 0.2, 0.27, { canvas: true }));
    { const h = at(-4.9, -3.35, facing(1, 0)); lbox('trim', h, -0.2, 0.42, 0, 0.2, 1.0, 0.02); lbox('paintGrey', h, -0.165, 0.455, 0.018, 0.165, 0.965, 0.03); geo('brass', h, new THREE.SphereGeometry(0.012, 12, 8).translate(0.13, 0.72, 0.04)); }
    // viool aan de muur
    { const v = at(-3.88, -4.5, facing(-1, 0), F + 1.62); const B = outline([[0, -0.175], [0.07, -0.165], [0.103, -0.11], [0.09, -0.05], [0.058, -0.02], [0.056, 0.03], [0.078, 0.06], [0.082, 0.11], [0.05, 0.165], [0, 0.178], [-0.05, 0.165], [-0.082, 0.11], [-0.078, 0.06], [-0.056, 0.03], [-0.058, -0.02], [-0.09, -0.05], [-0.103, -0.11], [-0.07, -0.165]]);
      geo('violin', v, slab(B, 0.032, 0.006).translate(0, 0, 0.02)); lbox('fretboard', v, -0.014, -0.01, 0.062, 0.014, 0.29, 0.07, 0.003); geo('violin', v, new THREE.CylinderGeometry(0.012, 0.014, 0.15, 12).translate(0, 0.24, 0.05)); geo('violin', v, new THREE.TorusGeometry(0.013, 0.008, 10, 20).rotateY(PI / 2).translate(0, 0.35, 0.045)); lbox('fretboard', v, -0.011, -0.16, 0.06, 0.011, -0.055, 0.068, 0.004); lbox('oak', v, -0.02, -0.035, 0.058, 0.02, -0.032, 0.085, 0); for (const s of [-1, 1]) { geo('soot', v, tube([[s * 0.048, -0.065, 0.0595], [s * 0.04, -0.03, 0.0595], [s * 0.034, 0.005, 0.0595]], 0.0024, 10, 5)); for (const y of [0.3, 0.325]) cyl('fretboard', mv(v, s * 0.022, y, 0.045, 0, 0, PI / 2), 0.004, 0.006, 0.02, 0, 0, 0, 8); } for (let k = 0; k < 4; k++) lbox('chrome', v, -0.0085 + k * 0.0056, -0.06, 0.0745, -0.008 + k * 0.0056, 0.3, 0.075, 0); }
    // schelpvormige wandlamp en ronde plafonnière
    for (const l of [at(-2.41, -4.6, facing(1, 0)), at(-4.9, -3.05, facing(1, 0))]) { // open schelp van melkglas met ribbels, op een messing plaatje
      const g = new THREE.SphereGeometry(1, 56, 14, 0, PI, PI / 2, PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = -p.getY(i), k = 1 + 0.045 * Math.cos(a * 18) * (1 - y * 0.6); p.setXYZ(i, p.getX(i) * 0.15 * k, 2.0 - y * 0.135, p.getZ(i) * 0.105 * k + 0.004); }
      g.computeVertexNormals(); geo('milkGlass', l, g); geo('soot', l, new THREE.CircleGeometry(1, 28, 0, PI).rotateX(PI / 2).scale(0.142, 1, -0.099).rotateZ(PI).translate(0, 1.985, 0.004));
    }
    geo('milkGlass', at(-3.0, -5.36, 0, C), new THREE.SphereGeometry(0.15, 32, 12, 0, PI * 2, PI / 2, PI / 2).scale(1, 0.55, 1)); geo('ceramic', at(-3.0, -5.36, 0, C - 0.012), new THREE.CylinderGeometry(0.165, 0.165, 0.024, 36));
    geo('coir', at(-1.5, -4.78), sheeted(1.0, 0.014, 0.8, 9, 14));
    // verwarmingsbuizen onder het plafond
    for (const y of [0.09, 0.15]) geo('radiator', W0, tube([[-5.2, C - y, -5.76], [-1.05, C - y, -5.76]], 0.011, 2, 8));
    const R = rng(12); for (let i = 0; i < 7; i++) geo(i % 2 ? 'canvas' : 'matboard', at(-1.5 + (R() - 0.5) * 0.7, -4.8 + (R() - 0.5) * 0.6, R() * 6, F + 0.017 + i * 0.001), rectUV(new THREE.PlaneGeometry(i % 2 ? 0.2 : 0.11, i % 2 ? 0.28 : 0.22), 'paper').rotateX(-PI / 2));
    ps.add('rubber_boots', at(-2.75, -5.68, 0.1), { only: /dirt/, center: true });
    for (const [x, z, r] of [[-4.68, -4.62, 0.5], [-4.7, -4.15, 2.2]]) { ps.add('trashbag', at(x, z, r).multiply(new THREE.Matrix4().makeScale(0.75, 0.85, 0.75))); colliders.push({ type: 'circle', x, z, r: 0.17 }); }
    ps.add('cardboard_box_01', at(-1.22, -5.6, 0.1).multiply(new THREE.Matrix4().makeScale(0.8, 0.8, 0.8))); colliders.push({ type: 'circle', x: -1.2, z: -5.62, r: 0.17 });
  }

  // ================= Slaapkamer 7,0 m² =================
  {
    // hoofdeinde tegen de deurwand, voeteneind naar het raam (zoals op de foto's)
    const m = at(-2.53, -2.67, 0), E = (z) => at(-1.68, z, facing(-1, 0));
    lbox('darkwood', m, -0.82, 0.1, 0.02, 0.82, 0.3, 2.04, 0.006); for (const x of [-0.76, 0.76]) for (const z of [0.1, 1.95]) lbox('darkwood', m, x - 0.04, 0, z - 0.04, x + 0.04, 0.12, z + 0.04);
    geo('mattress', mv(m, 0, 0.28, 1.03), cushion(1.6, 0.24, 1.98, { r: 0.06, puff: 0.01, seed: 2, seg: 14 })); geo('blanket', mv(m, 0, 0.18, 1.32), sheeted(1.68, 0.38, 1.5, 4, 34));
    for (const x of [-0.4, 0.4]) geo('pillowStripe', mv(m, x, 0.5, 0.3, x * 0.2, 0.18), cushion(0.68, 0.16, 0.42, { r: 0.065, puff: 0.035, seed: 3 + x, wrinkle: 0.007, seg: 14 }));
    lsolid(m, -0.82, 0, 0.82, 2.08);
    pic('balloon', m, 0.0, 1.75, 1.3, 1.02, { canvas: true });
    pic('map', E(-1.75), 0, 1.6, 0.74, 0.5, { mat: 0.05 });
    { const s = E(-2.1); lbox('kitchenWhite', s, -0.4, 1.0, 0, 0.4, 1.045, 0.22); geo('milkGlass', s, new THREE.SphereGeometry(0.075, 24, 16).translate(-0.28, 1.12, 0.11)); ps.add('alarm_clock_01', mv(s, 0.02, 1.045, 0.1)); }
    // tv op een arm in de hoek
    { const t = mv(E(-0.98), 0, 1.5, 0.22, -0.45); lbox('blackPlastic', t, -0.32, -0.2, 0, 0.32, 0.2, 0.035, 0.005); geo('screen', t, new THREE.PlaneGeometry(0.61, 0.37).translate(0, 0.005, 0.0355)); geo('blackMetal', E(-0.98), tube([[-0.1, 1.5, 0], [-0.16, 1.5, 0.12], [0, 1.5, 0.22]], 0.014, 14, 8)); }
    // wastafel met marmeren spatplaat, planchet, facetspiegel
    { const w = at(-4.85, -1.575, facing(1, 0)); geo('ceramic', w, slab(outline([[-0.28, 0], [0.28, 0], [0.29, 0.2], [0.24, 0.38], [0, 0.43], [-0.24, 0.38], [-0.29, 0.2]]), 0.11, 0.016).rotateX(PI / 2).translate(0, 0.86, 0)); geo('ceramic', w, new THREE.SphereGeometry(0.21, 28, 14).scale(1, 0.5, 0.72).translate(0, 0.78, 0.2)); geo('grimeWater', w, new THREE.CircleGeometry(0.17, 28).rotateX(-PI / 2).scale(1.2, 1, 0.75).translate(0, 0.8765, 0.23)); lbox('ceramic', w, -0.28, 0.85, 0, 0.28, 0.93, 0.05, 0.01); geo('chrome', w, tube([[0, 0.92, 0.05], [0, 1.03, 0.06], [0, 1.06, 0.12], [0, 1.0, 0.18]], 0.009, 24, 10, 0.4)); for (const x of [-0.06, 0.06]) cyl('chrome', w, 0.014, 0.018, 0.035, x, 0.95, 0.05, 14); geo('ivoryPlastic', w, tube([[0, 0.72, 0.18], [0, 0.55, 0.18], [0, 0.46, 0.12], [0, 0.55, 0.06], [0, 0.55, 0]], 0.019, 30, 10, 0.4)); lbox('marbleWhite', w, -0.27, 0.93, 0, 0.27, 1.3, 0.015); lbox('marbleWhite', w, -0.27, 1.3, 0, 0.27, 1.32, 0.13, 0.005); for (const x of [-0.2, 0.2]) geo('brass', w, tube([[x, 1.2, 0.015], [x, 1.23, 0.08], [x, 1.3, 0.11]], 0.006, 10, 6)); lbox('mirror', w, -0.24, 1.4, 0, 0.24, 2.0, 0.006, 0); cyl('jarGlass', w, 0.03, 0.027, 0.1, 0.1, 1.37, 0.07, 20, true); ps.add('bleach_bottle', mv(w, -0.15, 1.32, 0.07, 0, 0, 0, 0.5)); lsolid(w, -0.3, 0, 0.3, 0.42); }
    pic('photo13', at(-4.54, -0.99, PI), 0, 1.62, 0.34, 0.46, { mat: 0.05 });
    // inbouwkast linksvoor met paneeldeur, zwarte badjas aan de haak
    box('doorPaint', -4.85, F, -0.35, -4.26, C - 0.12, -0.99); panelFront(at(-4.26, -0.67, facing(1, 0)), 0.58, 2.05, 5, 0.08, 1); solid(-4.85, -0.35, -4.24, -0.99); box('trim', -4.85, C - 0.14, -0.35, -4.2, C - 0.08, -1.03);
    { const q = at(-3.92, -0.36, PI); lbox('brass', q, -0.1, 1.74, 0, 0.1, 1.78, 0.015); const g = curtain(0.34, 1.15, { folds: 5, amp: 0.035, seed: 41, gather: 0.35 }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / 1.15; p.setX(i, p.getX(i) * (0.2 + 0.8 * Math.min(1, t * 4))); p.setZ(i, p.getZ(i) + 0.06); } g.computeVertexNormals(); geo('darkCloth', mv(q, 0, 1.74, 0), g); }
    // jaloezie, half omhoog en scheef, en blauwgeruite gordijnen
    { const j = mv(at(-2.6, -0.385, PI), 0, H.head1 - F - 0.03, 0, 0, 0, 0.012); lbox('kitchenWhite', j, -0.7, -0.02, -0.02, 0.7, 0.03, 0.02); for (let i = 0; i < 24; i++) geo('slat', mv(j, 0, -0.04 - i * 0.031, 0, 0, i > 20 ? 0.1 : 0.45, i === 15 ? 0.03 : 0), new THREE.PlaneGeometry(1.36, 0.026).rotateX(-PI / 2)); for (const x of [-0.45, 0.45]) geo('matboard', j, tube([[x, 0, 0], [x, -0.78, 0]], 0.0012, 2, 4)); lbox('kitchenWhite', j, -0.69, -0.795, -0.012, 0.69, -0.775, 0.012); }
    geo('plaidBlue', at(-3.47, -0.47, 0, H.head1 + 0.12), curtain(0.45, H.head1 + 0.12 - F - 0.04, { folds: 6, amp: 0.045, seed: 21 })); geo('plaidBlue', at(-1.87, -0.47, 0, H.head1 + 0.12), curtain(0.32, H.head1 + 0.12 - F - 0.04, { folds: 5, amp: 0.045, seed: 23 }));
    geo('chrome', W0, new THREE.CylinderGeometry(0.011, 0.011, 2.1, 10).rotateZ(PI / 2).translate(-2.7, H.head1 + 0.13, -0.47));
    for (const [x, s, k] of [[-3.0, 0.9, 'potted_plant_04'], [-2.35, 1.1, 'potted_plant_04'], [-2.05, 0.35, 'potted_plant_02']]) ps.add(k, mv(at(x, -0.24), 0, H.sill1 - F + 0.012, 0, x * 3, 0, 0, s), { tint: 0xc8b890 });
    radiator(at(-2.65, -0.35, PI), 1.2, 0.5);
  }

  // ================= Kleine dingen in elk vertrek =================
  {
    // stopcontact en schakelaar in een oude witte lijst; 'los' = uit de muur getrokken aan zijn draden
    const plate = (m, x, y, kind = 'stop', los = 0) => {
      const q = los ? mv(m, x + 0.012, y - 0.05, 0.03, 0.35, 0.5, 0.35) : mv(m, x, y, 0, 0, 0, 0.015);
      if (los) { lbox('soot', m, x - 0.03, y - 0.03, 0.0005, x + 0.03, y + 0.03, 0.002, 0); for (const [k, s] of [['redLacquer', -1], ['blanket', 0], ['blackPlastic', 1]]) geo(k, m, tube([[x + s * 0.012, y + 0.01, 0], [x + s * 0.02, y - 0.004, 0.03], [x + 0.012 + s * 0.008, y - 0.045, 0.032]], 0.0018, 10, 5)); }
      lbox('ivoryPlastic', q, -0.04, -0.04, 0, 0.04, 0.04, 0.009, 0.004);
      if (kind === 'stop') { geo('ivoryPlastic', q, new THREE.TorusGeometry(0.0215, 0.0022, 8, 28).translate(0, 0, 0.009)); geo('blackPlastic', q, new THREE.CircleGeometry(0.0205, 28).translate(0, 0, 0.0092)); geo('ivoryPlastic', q, new THREE.CircleGeometry(0.0185, 28).translate(0, 0, 0.0096)); for (const s of [-1, 1]) geo('soot', q, new THREE.CircleGeometry(0.0028, 10).translate(s * 0.0095, 0, 0.0099)); }
      else { lbox('ivoryPlastic', mv(q, 0, 0, 0.009, 0, 0.07), -0.026, -0.026, -0.002, 0.026, 0.026, 0.005, 0.002); }
      geo('steel', q, new THREE.CircleGeometry(0.0024, 8).translate(0, kind === 'stop' ? 0 : -0.034, 0.0101));
    };
    enter('woon');
    const ow = facing(-1, 0), ww = facing(1, 0);
    plate(at(-5.02, -3.95, ow), 0, 1.08, 'knop'); plate(at(-8.6, -0.5, ww), 0, 0.3); plate(at(-8.6, -0.41, ww), 0, 0.3, 'stop', 1);
    // snoeren: tv en schemerlamp, slordig langs de plint
    geo('blackPlastic', W0, tube([[-5.035, F + 1.05, -1.6], [-5.035, F + 0.8, -1.63], [-5.04, F + 0.6, -1.7]], 0.004, 12, 6));
    enter('rest');
    plate(at(-5.6, -5.0, PI), 0, 1.08, 'knop'); plate(at(-8.6, -7.9, ww), 0, 0.32); plate(at(-5.38, -7.6, ow), 0, 0.32, 'stop', 1);
    plate(at(-3.6, -2.67), 0, 1.08, 'knop'); plate(at(-1.68, -2.35, ow), 0, 0.55); plate(at(-3.88, -4.75, ow), 0, 1.1, 'knop'); plate(at(-1.12, -4.26, PI), 0, 1.1, 'knop', 1); plate(at(-2.1, -5.82), 0, 0.3);
    plate(at(-3.17, -6.1, ww), 0, 1.08, 'knop'); plate(at(-0.99, -7.9, ow), 0, 0.32);
    // thermostaat en deurbel in de gang
    { const t = at(-4.9, -4.72, ww); geo('ivoryPlastic', t, new THREE.CylinderGeometry(0.04, 0.043, 0.022, 32).rotateX(PI / 2).translate(0, 1.22, 0.011)); geo('brass', t, new THREE.CylinderGeometry(0.026, 0.026, 0.004, 28).rotateX(PI / 2).translate(0, 1.22, 0.024)); lbox('soot', mv(t, 0, 1.22, 0.0265, 0, 0, 0.6), -0.0012, 0, 0, 0.0012, 0.022, 0.0006, 0); }
    { const d = at(-1.35, -4.26, PI); lbox('ivoryPlastic', d, -0.06, 2.0, 0, 0.06, 2.15, 0.04, 0.01); for (let i = 0; i < 6; i++) lbox('soot', d, -0.035, 2.03 + i * 0.012, 0.0402, 0.035, 2.034 + i * 0.012, 0.0408, 0); geo('ivoryPlastic', d, tube([[0.02, 2.15, 0.008], [0.022, 2.4, 0.006], [0.02, C - F - 0.02, 0.006]], 0.003, 8, 5)); }
    // snoer en trekkoordje van de wandlampen
    for (const l of [at(-2.41, -4.6, ww), at(-4.9, -3.05, ww)]) { geo('brass', l, new THREE.SphereGeometry(0.045, 24, 12).scale(1, 1.3, 0.35).translate(0, 1.86, 0)); geo('brass', l, new THREE.SphereGeometry(0.012, 12, 8).translate(0, 1.858, 0.022)); geo('blackPlastic', l, tube([[0.02, 1.84, 0.012], [0.026, 1.6, 0.006], [0.022, 1.2, 0.005], [0.03, 0.1, 0.006]], 0.0022, 20, 6)); geo('matboard', l, tube([[-0.02, 1.85, 0.012], [-0.021, 1.68, 0.014]], 0.0012, 4, 4)); geo('brass', l, new THREE.SphereGeometry(0.007, 10, 8).translate(-0.021, 1.675, 0.014)); }
    // verwarmingsbuizen langs het plafond van de voorslaapkamer
    for (const y of [0.08, 0.14]) geo('radiator', W0, tube([[-4.2, C - y, -0.4], [-1.74, C - y, -0.4], [-1.73, C - y, -0.46], [-1.73, C - y, -2.6]], 0.011, 26, 8, 0.05));
    for (const [x, z] of [[-3.6, -0.4], [-2.2, -0.4]]) lbox('radiator', at(x, z, PI, C), -0.012, -0.17, -0.05, 0.012, -0.05, 0.016, 0.002);
    // verfschilfers en kalkbrokjes langs de plinten
    const R = rng(77), rect = (zone, x0, z0, x1, z1, n) => { enter(zone); const w = [Math.abs(x1 - x0), Math.abs(z1 - z0)]; for (let i = 0; i < n; i++) {
      const t = R(), near = R() ** 2.2 * 0.4, side = R() * 2 * (w[0] + w[1]) | 0; let x, z;
      const along = R() * (w[0] + w[1]);
      if (along < w[0]) { x = x0 + along; z = side % 2 ? z0 + near : z1 - near; } else { z = z0 + along - w[0]; x = side % 2 ? x0 + near : x1 - near; }
      const s = 0.008 + R() ** 3 * 0.05, k = R(); const m = at(x, z, R() * 6.28, F + 0.003);
      if (k < 0.72) { const a = [0, 1, 2, 3, 4].map((j) => { const q = (j / 5) * 6.28 + R() * 0.7, r = s * (0.5 + R() * 0.6); return [Math.cos(q) * r, Math.sin(q) * r]; }); const sh = new THREE.Shape(a.map((p) => new THREE.Vector2(...p))); const g = new THREE.ShapeGeometry(sh).rotateX(-PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, Math.abs(p.getX(j)) * 0.3 * t); g.computeVertexNormals(); geo(k < 0.5 ? 'matboard' : 'trim', m, g); }
      else geo('rubble', m, new THREE.DodecahedronGeometry(s * 0.45, 0).scale(1, 0.6, 0.8).translate(0, s * 0.2, 0));
    } };
    rect('woon', -8.55, -4.3, -5.08, 0.1, 90); rect('rest', -8.55, -8.5, -5.43, -5.1, 90); rect('rest', -4.8, -2.62, -1.73, -0.4, 60); rect('rest', -3.8, -5.78, -1.05, -4.95, 50); rect('rest', -4.85, -4.9, -3.92, -2.9, 40); rect('rest', -3.1, -8.5, -1.05, -6.05, 40); rect('rest', -5.2, -8.5, -3.35, -6.05, 30);
    enter('rest');
  }

  // ================= Balkon =================
  {
    // donkere houten klapstoelen met petrol kussens
    const C1 = [[-7.0, -9.33, 0.25], [-6.05, -9.3, -0.2]];
    for (const [x, z, ry] of C1) { const m = at(x, z, ry + PI); ps.add('outdoor_table_chair_set_01', m, { only: /chair_01/, center: true }); geo('teal', mv(m, 0, 0.455, 0.02, 0, 0), cushion(0.4, 0.05, 0.38, { r: 0.02, puff: 0.01, seed: 5 })); lsolid(m, -0.25, -0.25, 0.25, 0.25); }
    // hoog smal zwart lattenkistje tegen de borstwering
    const k = at(-5.0, -9.8, 0); for (let i = 0; i < 6; i++) lbox('blackWood', k, -0.4, 0.86, -0.13 + i * 0.045, 0.4, 0.885, -0.095 + i * 0.045); for (const x of [-0.38, 0.38]) for (const z of [-0.12, 0.12]) lbox('blackWood', k, x - 0.02, 0, z - 0.02, x + 0.02, 0.86, z + 0.02); for (let i = 0; i < 8; i++) lbox('blackWood', k, -0.4, 0.08 + i * 0.1, 0.13, 0.4, 0.14 + i * 0.1, 0.145); lsolid(k, -0.42, -0.15, 0.42, 0.16);
    ps.add('planter_pot_clay', at(-8.45, -9.72, 0.5)); ps.add('weed_plant_02', at(-8.45, -9.72, 1, F + 0.18), { only: /_a_/, center: true }); ps.add('plastic_crate_02', at(-4.2, -9.25, 0.2)); ps.add('dry_branches_medium_01', at(-7.9, -9.7, 1.1), { only: /_c/, center: true });
  }
  return { guitar };
}
