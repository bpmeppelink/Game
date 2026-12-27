import * as THREE from 'three';
import { settings } from './settings.js';

const EYE = 1.65;
const RADIUS = 0.24; // smal genoeg voor de smalle deuren op de plattegrond
const SPEED = 1.5, RUN = 2.1; // m/s: rustig lopen, en met de loopknop helemaal tot de rand
const STRIDE = 0.72, RUN_STRIDE = 0.86; // meters per stap
const LOOK_SENS = 0.0042; // rad per px

// Lichtbeeld van een echte zaklamp: felle kern, ringen van de reflector en een zachte rand
function beamTexture() {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * 2 - 1, y = (j + 0.5) / N * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x);
    let v = 0.72 * Math.exp(-r * r * 9) + 0.26 * (1 - Math.min(1, r)) ** 1.5;
    v *= 1 + 0.05 * Math.sin(r * 30 + 0.5 * Math.sin(a * 2)) * Math.min(1, r * 3);
    v += 0.018 * Math.exp(-(((r - 0.6 - 0.02 * Math.sin(a * 3)) / 0.07) ** 2));
    v *= 1 + 0.05 * Math.sin(a * 5 + r * 4);
    v = Math.max(0, Math.min(1, v));
    const o = (j * N + i) * 4; d[o] = 255 * v; d[o + 1] = 255 * v * (1 - 0.05 * r); d[o + 2] = 255 * v * (1 - 0.14 * r); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.colliders = [];
    this.doors = []; // draaiende deurbladen (DoorLeaf)
    this.groundAt = () => 0;
    this.onStep = null; // (x, z) => void
    this._stepDist = 0;
    this._bob = 0;
    this.run = 0; // 0 = lopen, 1 = hard lopen
    this._y = 0;
    this.frozen = false;
    this.kick = 0; // terugslag van het wapen: blik even omhoog
    this._turn = null; // automatisch draaien naar een richting
    camera.rotation.order = 'YXZ';

    // Zaklampje: smalle, gelige bundel met schaduw. Hangt iets rechtsonder, zoals in een hand.
    const fl = new THREE.SpotLight(0xffe6c4, 26, 30, 0.5, 0.35, 2);
    fl.map = beamTexture();
    fl.castShadow = true;
    fl.shadow.mapSize.set(1024, 1024);
    fl.shadow.camera.near = 0.2;
    fl.shadow.camera.far = 18;
    fl.shadow.bias = -0.0008;
    fl.shadow.normalBias = 0.03;
    fl.position.set(0.18, -0.22, 0.05);
    camera.add(fl);
    fl.target.position.set(0.0, -0.05, -5);
    camera.add(fl.target);
    this.flashlight = fl;
    this.flashBase = 62;
    this._sway = new THREE.Vector2();
  }

  place(x, z, yaw = 0) {
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this._y = this.groundAt(x, z);
  }

  turnTo(yaw, pitch = 0, duration = 1.2, toX = null, toZ = null) {
    // kortste draairichting
    let d = yaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this._turn = { fromYaw: this.yaw, toYaw: this.yaw + d, fromPitch: this.pitch, toPitch: pitch, t: 0, dur: duration,
      fromX: this.pos.x, fromZ: this.pos.z, toX: toX ?? this.pos.x, toZ: toZ ?? this.pos.z };
  }

  _collide(p) {
    for (let iter = 0; iter < 3; iter++) {
      for (const d of this.doors) d.push(p); // eerst de deuren: muren winnen het
      for (const c of this.colliders) {
        if (c.type === 'box') {
          const cx = Math.max(c.minX, Math.min(p.x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
          let dx = p.x - cx, dz = p.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < RADIUS * RADIUS) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              p.x += (dx / d) * (RADIUS - d);
              p.z += (dz / d) * (RADIUS - d);
            } else {
              // midden in de box: duw naar de dichtstbijzijnde rand
              const opts = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z];
              const m = Math.min(...opts);
              if (m === opts[0]) p.x = c.minX - RADIUS;
              else if (m === opts[1]) p.x = c.maxX + RADIUS;
              else if (m === opts[2]) p.z = c.minZ - RADIUS;
              else p.z = c.maxZ + RADIUS;
            }
          }
        } else if (c.type === 'circle') {
          const dx = p.x - c.x, dz = p.z - c.z;
          const d = Math.hypot(dx, dz), min = c.r + RADIUS;
          if (d < min && d > 1e-6) { p.x += (dx / d) * (min - d); p.z += (dz / d) * (min - d); }
        }
      }
    }
  }

  // Hoe diep p in een deurblad steekt, en hoe diep in een muur of meubel
  _inDoor(p) {
    let m = 0;
    for (const d of this.doors) m = Math.max(m, d.overlap(p));
    return m;
  }

  _inWall(p) {
    let m = 0;
    for (const c of this.colliders) {
      if (c.type === 'circle') { m = Math.max(m, c.r + RADIUS - Math.hypot(p.x - c.x, p.z - c.z)); continue; }
      const ox = Math.max(c.minX - p.x, p.x - c.maxX), oz = Math.max(c.minZ - p.z, p.z - c.maxZ);
      m = Math.max(m, RADIUS - (ox > 0 && oz > 0 ? Math.hypot(ox, oz) : Math.max(ox, oz)));
    }
    return m;
  }

  // Een draaiende deur duwt je opzij. Geeft false als je klem zou komen te staan.
  makeWay() {
    if (this._inDoor(this.pos) < 0.005) return true;
    if (this.frozen || this._turn) return false;
    const p = { x: this.pos.x, z: this.pos.z };
    this._collide(p);
    if (this._inDoor(p) > 0.02 || this._inWall(p) > 0.03) return false;
    this.pos.x = p.x; this.pos.z = p.z;
    return true;
  }

  update(dt, inp) {
    if (this._turn) {
      const t = this._turn;
      t.t += dt;
      const k = Math.min(1, t.t / t.dur);
      const e = k * k * (3 - 2 * k);
      this.yaw = t.fromYaw + (t.toYaw - t.fromYaw) * e;
      this.pitch = t.fromPitch + (t.toPitch - t.fromPitch) * e;
      const nx = t.fromX + (t.toX - t.fromX) * e, nz = t.fromZ + (t.toZ - t.fromZ) * e;
      if (nx !== this.pos.x || nz !== this.pos.z) {
        const dd = Math.hypot(nx - this.pos.x, nz - this.pos.z);
        this.pos.x = nx; this.pos.z = nz;
        this._stepDist += dd; this._bob += dd * 4.2;
        if (this._stepDist > 0.72) { this._stepDist = 0; if (this.onStep) this.onStep(nx, nz); }
      }
      if (k >= 1) this._turn = null;
    } else {
      this.yaw -= inp.dx * LOOK_SENS * settings.look;
      this.pitch -= inp.dy * LOOK_SENS * settings.look;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch));
    }

    let moved = 0;
    const fast = inp.run && !this.frozen && !this._turn && Math.hypot(inp.mx, inp.my) > 0.9;
    this.run += ((fast ? 1 : 0) - this.run) * Math.min(1, dt * 5);
    const stride = STRIDE + (RUN_STRIDE - STRIDE) * this.run;
    if (!this.frozen && !this._turn) {
      let mx = inp.mx, my = inp.my;
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      if (len > 0.08) {
        const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
        const fx = -sin, fz = -cos; // vooruit
        const rx = cos, rz = -sin; // rechts
        const sp = (SPEED + (RUN - SPEED) * this.run) * dt;
        const was = Math.max(this._inDoor(this.pos), this._inWall(this.pos));
        const p = { x: this.pos.x + (fx * my + rx * mx) * sp, z: this.pos.z + (fz * my + rz * mx) * sp };
        for (const d of this.doors) if (d.onPush && d.overlap(p) - d.overlap(this.pos) > sp * 0.5) d.onPush(d.behind(p)); // recht ertegenaan, niet erlangs
        this._collide(p);
        if (Math.max(this._inDoor(p), this._inWall(p)) > was + 0.01) { p.x = this.pos.x; p.z = this.pos.z; } // te smal: blijf staan, schiet niet een muur in
        moved = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
        this.pos.x = p.x; this.pos.z = p.z;
      }
    }

    // grondhoogte (stoep, trap) zacht volgen
    const gy = this.groundAt(this.pos.x, this.pos.z);
    this._y += (gy - this._y) * Math.min(1, dt * 10);

    // voetstappen en hoofdbeweging
    if (moved > 0) {
      this._stepDist += moved;
      this._bob += moved * 4.2 * STRIDE / stride;
      if (this._stepDist > stride) {
        this._stepDist = 0;
        if (this.onStep) this.onStep(this.pos.x, this.pos.z);
      }
    }
    const bobY = Math.sin(this._bob * 1.0) * (0.035 + 0.017 * this.run);
    const bobX = Math.cos(this._bob * 0.5) * (0.02 + 0.01 * this.run);

    this.camera.position.set(this.pos.x, this._y + EYE + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch + this.kick, this.yaw, 0);
    this.camera.translateX(bobX);

    // zaklamp loopt een fractie achter op het hoofd: voelt als een hand
    const targetSx = -inp.dx * 0.0015, targetSy = inp.dy * 0.0015;
    this._sway.x += (targetSx - this._sway.x) * Math.min(1, dt * 6);
    this._sway.y += (targetSy - this._sway.y) * Math.min(1, dt * 6);
    this.flashlight.target.position.set(this._sway.x * 5 + Math.sin(this._bob * 0.5) * 0.05, -0.05 + this._sway.y * 5, -5);
  }
}
