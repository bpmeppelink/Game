import * as THREE from 'three';

const EYE = 1.65;
const RADIUS = 0.3;
const SPEED = 1.5; // m/s, rustig lopen
const LOOK_SENS = 0.0042; // rad per px

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.colliders = [];
    this.groundAt = () => 0;
    this.onStep = null; // (x, z) => void
    this._stepDist = 0;
    this._bob = 0;
    this._y = 0;
    this.frozen = false;
    this._turn = null; // automatisch draaien naar een richting
    camera.rotation.order = 'YXZ';

    // Zaklampje: smalle, gelige bundel met schaduw. Hangt iets rechtsonder, zoals in een hand.
    const fl = new THREE.SpotLight(0xffd9a0, 30, 24, 0.34, 0.8, 2);
    fl.castShadow = true;
    fl.shadow.mapSize.set(512, 512);
    fl.shadow.camera.near = 0.2;
    fl.shadow.camera.far = 22;
    fl.shadow.bias = -0.0008;
    fl.shadow.normalBias = 0.03;
    fl.position.set(0.18, -0.22, 0.05);
    camera.add(fl);
    fl.target.position.set(0.0, -0.05, -5);
    camera.add(fl.target);
    this.flashlight = fl;
    this.flashBase = 30;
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
      this.yaw -= inp.dx * LOOK_SENS;
      this.pitch -= inp.dy * LOOK_SENS;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch));
    }

    let moved = 0;
    if (!this.frozen && !this._turn) {
      let mx = inp.mx, my = inp.my;
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      if (len > 0.08) {
        const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
        const fx = -sin, fz = -cos; // vooruit
        const rx = cos, rz = -sin; // rechts
        const sp = SPEED * dt;
        const p = { x: this.pos.x + (fx * my + rx * mx) * sp, z: this.pos.z + (fz * my + rz * mx) * sp };
        this._collide(p);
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
      this._bob += moved * 4.2;
      if (this._stepDist > 0.72) {
        this._stepDist = 0;
        if (this.onStep) this.onStep(this.pos.x, this.pos.z);
      }
    }
    const bobY = Math.sin(this._bob * 1.0) * 0.035;
    const bobX = Math.cos(this._bob * 0.5) * 0.02;

    this.camera.position.set(this.pos.x, this._y + EYE + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.camera.translateX(bobX);

    // zaklamp loopt een fractie achter op het hoofd: voelt als een hand
    const targetSx = -inp.dx * 0.0015, targetSy = inp.dy * 0.0015;
    this._sway.x += (targetSx - this._sway.x) * Math.min(1, dt * 6);
    this._sway.y += (targetSy - this._sway.y) * Math.min(1, dt * 6);
    this.flashlight.target.position.set(this._sway.x * 5 + Math.sin(this._bob * 0.5) * 0.05, -0.05 + this._sway.y * 5, -5);
  }
}
