import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Patronen om op te rapen. Op straat en in huis: opengescheurde doosjes met drie patronen. Je raapt ze op door erlangs te lopen.
// Op de eettafel liggen er drie los.
// Samen met de 3 in het wapen zijn dat 42 patronen: zes zombies kosten er minstens 24, de rest is voor missers.
// Vóór elke zombie liggen er twee, ver genoeg weg om ze te pakken voordat hij je ziet; ook voor die in huis.
const PACKS = [[-137, 6.9, 1.9], [-130, 5.4, 0.5], [-98, 6.8, -0.4], [-90, 4, 2.2], [-64, 7.2, 0.9], [-57.8, 4.5, -0.7], [-42, 7, 2.6], [-36, 4.2, 1.2], [-5.5, 6.6, 0.2], [2.6, 4.6, -1.1]]; // [x, z, draai]
// in huis: vóór de deur van de woonkamer, op de eettafel (y = hoogte van het blad) en in de keuken
const INSIDE = [{ x: -4.3, z: -3.35, yaw: 0.8 }, { x: -7.72, z: -6.56, yaw: 0.3, y: 0.78, loose: true, reach: 1.5 }, { x: -4.3, z: -7.6, yaw: -0.5 }];
const COUNT = 3, REACH = 1.05, SEE = 26;

function packGeometry(loose) {
  const parts = [], add = (g, color) => {
    g = g.toNonIndexed(); g.deleteAttribute('uv'); const c = new THREE.Color(color).multiplyScalar(0.5), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  const box = (w, h, d, x, y, z, color, rx = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)), color);
  const shell = (x, y, z, rx, ry) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
    add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.062, 14).translate(0, 0.012, 0).applyMatrix4(m), 0x3f6a2c);
    add(new THREE.CylinderGeometry(0.0135, 0.0142, 0.02, 14).translate(0, -0.028, 0).applyMatrix4(m), 0xd0a24a);
  };
  if (loose) { shell(-0.03, 0.038, 0, 0, 0); shell(0.03, 0.0142, 0.035, Math.PI / 2, 1.1); shell(0.045, 0.0142, -0.04, Math.PI / 2, -0.5); return mergeGeometries(parts); }
  const W = 0.17, D = 0.12, T = 0.003, HH = 0.07, red = 0xa02a18, inside = 0x8a7350;
  box(W, T, D, 0, T / 2, 0, inside);
  box(W, HH, T, 0, HH / 2, D / 2, red); box(W, HH, T, 0, HH / 2, -D / 2, red);
  box(T, HH, D, W / 2, HH / 2, 0, red); box(T, HH, D, -W / 2, HH / 2, 0, red);
  box(W * 1.005, 0.022, D * 1.005 + T, 0, 0.034, 0, 0xc9b98c); // lichte band om het doosje
  box(W, T, 0.055, 0, HH + 0.012, -D / 2 - 0.022, inside, 0.5); box(0.05, T, D, W / 2 + 0.022, HH + 0.006, 0, inside, 0, 0.35); // flappen
  shell(-0.045, 0.062, 0.01, 0.16, 0.4); shell(0.02, 0.06, -0.015, 0.2, 2.4); shell(0.03, 0.0145, 0.105, Math.PI / 2, 1.1);
  return mergeGeometries(parts);
}

function glintTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,210,1)'); r.addColorStop(0.12, 'rgba(255,210,140,0.55)'); r.addColorStop(0.4, 'rgba(255,180,90,0.12)'); r.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  // vier dunne stralen: een glinstering in plaats van een lampje
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[32, 1.6], [1.6, 32]]) { const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, 'rgba(255,240,205,0.95)'); s.addColorStop(1, 'rgba(255,200,120,0)'); g.setTransform(w, 0, 0, h, 32, 32); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Shells {
  constructor(level) {
    this.level = level; this.time = 0;
    const { scene, player } = level.engine, box = packGeometry(false), loose = packGeometry(true);
    const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMap: level.env || null });
    const street = material(), home = material(); level.apt.materials.add(home); // in huis hoort het licht van de kamer erbij
    const map = glintTexture();
    this.packs = [...PACKS.map(([x, z, yaw]) => ({ x, z, yaw })), ...INSIDE.map((q) => ({ ...q, indoor: true }))].map(({ x, z, yaw, y = 0, loose: l = false, indoor = false, reach = REACH }) => {
      const g = new THREE.Group(), m = new THREE.Mesh(l ? loose : box, indoor ? home : street); m.receiveShadow = true;
      // een klein lichtje dat af en toe opglimt, zodat je het in het donker kunt vinden
      const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      glint.position.set(0, l ? 0.07 : 0.11, 0); g.add(m, glint); g.position.set(x, player.groundAt(x, z) + y, z); g.rotation.y = yaw;
      for (const o of [m, glint]) o.userData.noHit = o.userData.noBake = o.userData.live = true;
      scene.add(g); return { g, glint, x, z, indoor, reach, taken: false };
    });
  }

  update(dt) {
    this.time += dt; const { player } = this.level.engine, p = player.pos, up = player._y > 1;
    this.packs.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z); q.g.visible = !q.taken && d < SEE && q.indoor === up;
      if (!q.g.visible) return;
      const k = Math.max(0, Math.sin(this.time * 2.6 + i * 2)) ** 5;
      q.glint.material.opacity = (0.28 + 0.72 * k) * Math.min(1, d / 1.6); q.glint.material.rotation = this.time * 0.25 + i;
      q.glint.scale.setScalar(0.26 + 0.24 * k + d * 0.018);
      if (d < q.reach && !player.frozen) { q.taken = true; q.g.visible = false; this.level.weapon.give(COUNT); }
    });
  }
}
