import * as THREE from 'three';
import { Zombie, loadVoices } from '../../engine/zombie.js';
import { renderTrumpet } from '../../engine/trumpet.js';
import { showMessage, vibrate } from '../../engine/ui.js';
import { H } from './building.js';
import { giUniforms } from '../../engine/gi.js';
import { BUS, TERRACE_SEATS, TRUMPET, TRUMPET_YAW } from './route.js';
import { trumpetModel } from './trumpetmodel.js';

// De zombies buiten: drie aan tafel op het terras, en verderop één die trompet speelt. Je hoort hem al
// van ver; kom je dichtbij, dan breekt het liedje af en staat hij op.
export const OUTSIDE_LOOKS = ['terras1', 'terras2', 'terras3', 'trompet'];

const SEE = 46; // verder weg zijn ze in het donker niet te zien
const WAKE = { terras: -77.5, trompet: -41 }; // zodra de speler hier voorbij loopt
// [pad om de tafel heen, seconden wachten]; de voorste ziet je het eerst
const RISE = [[[[-68.4, 12.6]], 2.2], [[[-68.2, 14.6], [-68.7, 13.2]], 7], [[[-65.6, 12.4]], 4.4]];
// hier begin je opnieuw als je buiten gepakt wordt
const RETRY = [[-46, 5.4, WAKE.trompet], [-82, 5.4, WAKE.terras]];
const SEAT = 0.46;

export class Outside {
  constructor(level) {
    this.level = level;
    const { player } = level.engine;
    const solid = level.baseColliders;
    this.walkable = (x, z, r = 0.19) => {
      if (Math.abs(x) < 1.3 && z < H.stairZ0 + 0.4) return false; // de trap op kan hij niet
      for (const c of solid) {
        if (c.type === 'circle') { if (Math.hypot(x - c.x, z - c.z) < c.r + r) return false; continue; }
        const dx = x - Math.max(c.minX, Math.min(x, c.maxX)), dz = z - Math.max(c.minZ, Math.min(z, c.maxZ));
        if (dx * dx + dz * dz < r * r || (dx === 0 && dz === 0)) return false;
      }
      return true;
    };
    const make = (look, x, z, yaw, speed) => new Zombie(level, { look, x, z, yaw, speed, pose: 'sit', seat: SEAT, groundAt: (a, b) => player.groundAt(a, b), walkable: this.walkable, onCatch: (q) => this._caught(q) });
    // stoelen staan in de kijkrichting van de speler (0 = -z), zombies kijken bij 0 naar +z
    this.terras = TERRACE_SEATS.map((s, i) => make(OUTSIDE_LOOKS[i], s.x, s.z, s.yaw + Math.PI, [0.7, 0.58, 0.64][i]));
    this.blazer = make('trompet', TRUMPET.x, TRUMPET.z, TRUMPET_YAW + Math.PI, 0.66);
    this.all = [...this.terras, this.blazer];

    this.horn = trumpetModel(level.env);
    this.blazer.hold = { object: this.horn, k: 1, R: { at: [-0.075, -0.05, 0.13], dir: [0.55, 0.75, 0.5], curl: 0.9, twist: 0 }, L: { at: [0.085, -0.095, 0.15], dir: [-0.75, 0.55, 0.35], curl: 1.1, twist: 0 } };
    this.blazer.attach(this.horn, 'head');
    this._toMouth();
    for (const z of this.all) z.root.visible = false;
  }

  _toMouth() {
    this.blazer.bones.head.add(this.horn);
    this.horn.position.set(0, -0.034, 0.15); this.horn.rotation.set(0.12, 0, 0.05); this.horn.scale.setScalar(1);
    this.blazer.hold.k = 1;
  }

  // Na het voorverwarmen: alleen nog tekenen als ze in beeld zijn
  ready() {
    const m = new THREE.Matrix4();
    for (const z of this.all) {
      z.root.updateWorldMatrix(true, true);
      for (const q of z.meshes) {
        q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5).applyMatrix4(z.tip.matrixWorld).applyMatrix4(m.copy(q.matrixWorld).invert());
        q.frustumCulled = true;
      }
      z.root.visible = false;
    }
  }

  start() {
    const { audio } = this.level.engine;
    renderTrumpet(audio.sr).then((b) => {
      this.song = audio.loop(b, new THREE.Vector3(TRUMPET.x, 1.3, TRUMPET.z), 14, 1.3);
      this.song.setRolloffFactor(0.8);
      if (this.blazer.state !== 'sit') this.song.stop();
    });
    this.running = true;
  }

  update(dt) {
    if (!this.running) return;
    const { level } = this, p = level.engine.player.pos, street = level.state === 'street' || level.state === 'atStairs' || level.state === 'climbing';
    for (const z of this.all) {
      z.root.visible = street && Math.abs(z.x - p.x) < SEE;
      z.update(dt);
      // schaduw en spiegelbeeld alleen van dichtbij: verder weg zie je het niet en kost het de telefoon veel
      const near = Math.hypot(z.x - p.x, z.z - p.z) < 11;
      if (near !== z.near) { z.near = near; for (const q of z.meshes) { q.castShadow = near; if (near) q.layers.enable(1); else q.layers.disable(1); } }
    }
    if (level.state === 'street') {
      if (p.x > WAKE.terras) this.terrasT = (this.terrasT || 0) + dt;
      if (this.terrasT) this.terras.forEach((z, i) => { if (z.state === 'sit' && this.terrasT > RISE[i][1]) z.wake({ path: RISE[i][0] }); });
      if (p.x > WAKE.trompet && this.blazer.state === 'sit') { this.hush = (this.hush || 0) + dt; if (this.hush > 1.6) this.blazer.wake({ path: [[-34.6, 13.2]] }); }
    }
    this._music(dt);
    if (p.x < -95) this._bus(dt);
  }

  // De bus achter je: alarmlichten die zwak knipperen en soms haperen, en iets dat van binnen tegen de ruiten bonkt
  _bus(dt) {
    const t = this.busT = (this.busT || 0) + dt, { audio } = this.level.engine, cycle = Math.floor(t / 0.86), weak = 0.65 + 0.35 * Math.sin(cycle * 2.7);
    const on = t % 0.86 < 0.43 && cycle % 11 !== 7 ? 1 : 0;
    this.blink = (this.blink || 0) + (on * weak - (this.blink || 0)) * Math.min(1, dt * 16); // gloeidraad: loopt iets na
    this.level.hazard.emissiveIntensity = 0.03 + 3 * this.blink;
    // zo ver van de flat is dit het enige knipperlicht, dus het deelt zijn plek in het doorgerekende licht met het flikkerende raam
    giUniforms.uGiFlicker.value.setRGB(1.5 * this.blink, 0.6 * this.blink, 0.07 * this.blink);
    this.thudT = (this.thudT ?? 9) - dt;
    if (this.thudT > 0 || !audio) return;
    this.thudT = 11 + Math.random() * 14;
    const at = new THREE.Vector3(BUS.x + 0.9, 1.3, 3 + Math.random() * 11), n = 1 + Math.floor(Math.random() * 3);
    loadVoices(audio).then((v) => { for (let i = 0; i < n; i++) setTimeout(() => audio.oneShot(v.thud, at, 1.5 + Math.random(), 4, 0.8 + Math.random() * 0.2), i * (240 + Math.random() * 380)); if (Math.random() < 0.5) setTimeout(() => audio.oneShot(v.rattle, at, 0.5, 3, 0.8), 1500); });
  }

  // Het liedje stopt midden in een noot zodra hij je hoort; daarna laat hij de trompet zakken
  _music(dt) {
    const z = this.blazer, playing = z.state === 'sit' && !this.hush;
    if (this.song && playing !== this.song.isPlaying) { if (playing) this.song.play(); else this.song.stop(); }
    if (z.state === 'sit') return;
    if (!z.alive) return this._drop(dt);
    if (this.horn.parent === z.bones.head) z.bones.handR.attach(this.horn); // blijft in zijn rechterhand hangen
    z.hold.k = Math.max(0, z.hold.k - dt * 1.4);
  }

  // Neergeschoten: de trompet valt uit zijn handen en blijft plat op straat liggen
  _drop(dt) {
    const h = this.horn, g = this.level.engine.player.groundAt(h.position.x, h.position.z) + 0.055;
    if (h.parent !== this.blazer.root.parent) { this.blazer.root.parent.attach(h); this.hornV = 0.6; this.lying = false; return; }
    if (this.lying) return;
    this.hornV -= 9.8 * dt; h.position.y += this.hornV * dt; h.rotation.x += dt * 3;
    if (h.position.y <= g) { h.position.y = g; h.rotation.set(0.03, h.rotation.y, Math.PI / 2); this.lying = true; }
  }

  _caught() {
    const { level } = this, { player } = level.engine, lids = (k) => level.ending._setLids(k);
    let k = 0; const close = () => { k += 0.09; lids(Math.min(1, k)); if (k < 1) setTimeout(close, 16); };
    close(); vibrate([500]);
    setTimeout(() => {
      const [x, z] = RETRY.find((r) => player.pos.x > r[2]) || RETRY[1];
      for (const q of this.all) if (q.alive) q.reset();
      this.terrasT = this.hush = 0;
      if (this.blazer.alive) this._toMouth();
      player._turn = null; player.place(x, z, -Math.PI / 2); player.pitch = 0; player.frozen = false;
      level.state = 'street';
      showMessage('Ze kregen je te pakken…\nHoud afstand of schiet', 5);
      let o = 1; const open = () => { o -= 0.03; lids(Math.max(0, o)); if (o > 0) setTimeout(open, 16); }; open();
    }, 2200);
  }
}
