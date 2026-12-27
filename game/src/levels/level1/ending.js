import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { initAssets, textureLoader } from '../../engine/assets.js';
import { H } from './building.js';
import { barArm } from '../../weapon/poses.js';
import { CRIB as SIZE, buildCrib } from './crib.js';

// Het einde van level 1: een huilend ledikant voor het raam in de kamer met de gitaren. Onder een
// jutelap ligt een zombiebaby. Kijk je erin, dan draait hij zijn hoofd naar je toe en lacht. Daarna
// knipperen je oogleden dicht.

const F = H.F1;
const CRIB = new THREE.Vector3(-6.575, F, -8.1); // ledikant, rechts voor het raam als je binnenkomt

// De baby met matras, kussen en jutelap (gemaakt met tools/baby)
let babySrc = null;
export async function loadBaby(renderer) {
  initAssets(renderer);
  const g = await new GLTFLoader().setKTX2Loader(textureLoader()).setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'ending/baby.glb');
  babySrc = g.scene;
}

const { clamp, lerp } = THREE.MathUtils;
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();

// ---- geluid (zelf gesynthetiseerd) ----
async function cryBuffer(sr) {
  const dur = 7;
  const ctx = new OfflineAudioContext(1, sr * dur, sr);
  const out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  // een paar huilstoten met adempauzes: "waaa... waaa-a"
  const cries = [[0.2, 1.3], [1.9, 1.1], [3.4, 0.5], [4.0, 1.6], [6.0, 0.7]];
  for (const [t0, len] of cries) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f0 = 430 + Math.random() * 60;
    o.frequency.setValueAtTime(f0 * 0.85, t0);
    o.frequency.linearRampToValueAtTime(f0 * 1.15, t0 + len * 0.3);
    o.frequency.linearRampToValueAtTime(f0 * 0.95, t0 + len * 0.8);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t0 + len);
    // trilling in de stem
    const vib = ctx.createOscillator(); vib.frequency.value = 7 + Math.random() * 3;
    const vg = ctx.createGain(); vg.gain.value = 14; vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.5, t0 + 0.08); g.gain.setValueAtTime(0.5, t0 + len - 0.15); g.gain.linearRampToValueAtTime(0, t0 + len);
    // formanten van een "aaa"
    const mix = ctx.createGain(); mix.gain.value = 1;
    for (const [f, q, a] of [[1100, 6, 1], [2600, 8, 0.6], [4200, 10, 0.25]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = ctx.createGain(); ga.gain.value = a; o.connect(bp).connect(ga).connect(mix); }
    mix.connect(g).connect(out);
    o.start(t0); o.stop(t0 + len + 0.05); vib.start(t0); vib.stop(t0 + len + 0.05);
    // hijgende inademing erna
    const n = ctx.createBufferSource(); const nb = ctx.createBuffer(1, sr * 0.35, sr); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI) * 0.25;
    n.buffer = nb; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; n.connect(hp).connect(out); n.start(t0 + len + 0.05);
  }
  return ctx.startRendering();
}

async function laughBuffer(sr) {
  const dur = 5.5;
  const ctx = new OfflineAudioContext(1, sr * dur, sr);
  const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
  // galm: een paar vertraagde kopieën
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  for (const [dt, a] of [[0.09, 0.6], [0.17, 0.4], [0.29, 0.25]]) { const dl = ctx.createDelay(1); dl.delayTime.value = dt; const ga = ctx.createGain(); ga.gain.value = a; wet.connect(dl).connect(ga).connect(out); }
  // "HA ha ha ha ha HAAA": lage mannenstem, zakkend en weer opbouwend
  const pattern = [];
  let t = 0.1;
  for (let i = 0; i < 18; i++) { const big = i === 0 || i === 17 || i === 9; pattern.push([t, big ? 0.32 : 0.17, big ? 1 : 0.7, 120 - i * 2 + (big ? 20 : 0)]); t += big ? 0.42 : 0.22 + Math.random() * 0.05; }
  for (const [t0, len, amp, f0] of pattern) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 1.15, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t0 + len);
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.setValueAtTime(f0 * 0.5, t0); // ondertoon: duivels
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.01, t0 + len);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const mix = ctx.createGain();
    for (const [f, q, a] of [[700, 5, 1], [1150, 6, 0.7], [2500, 8, 0.25]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = ctx.createGain(); ga.gain.value = a; o.connect(bp).connect(ga).connect(mix); }
    o2.connect(g2).connect(mix);
    // adem aan het begin van elke "ha"
    const n = ctx.createBufferSource(); const nb = ctx.createBuffer(1, Math.floor(sr * 0.05), sr); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * 0.4; n.buffer = nb;
    n.connect(mix);
    mix.connect(g); g.connect(out); g.connect(wet);
    o.start(t0); o.stop(t0 + len + 0.02); o2.start(t0); o2.stop(t0 + len + 0.02); n.start(t0);
  }
  return ctx.startRendering();
}

export class Ending {
  constructor(level, scene) {
    this.level = level;
    this.scene = scene;
    this.phase = 'idle'; // idle → crying → ready → reveal → laugh → blink → black
    this.t = 0; this.time = 0;
    const g = new THREE.Group();
    g.position.copy(CRIB);
    const crib = buildCrib(level.env);
    g.add(crib.group); this.crib = crib.group;
    this.spin = crib.spin; this.hang = crib.hang;
    this._buildBaby(level, g);
    for (const m of [...crib.materials, ...this.babyMats]) level.apt.materials.add(m);
    // zwak lampje zodat je het wiegje vanuit de deur ziet staan
    const light = new THREE.PointLight(0xd8dce8, 0.5, 2.5, 2);
    light.position.set(-0.25, 1.5, 0.25); g.add(light);
    this.light = light;
    scene.add(g);
    this.group = g;
    // botsing
    this.collider = { type: 'box', minX: CRIB.x - 0.66, maxX: CRIB.x + 0.66, minZ: CRIB.z - 0.35, maxZ: CRIB.z + 0.36 };
    // ogen dicht: twee zwarte "oogleden" over het scherm
    const lid = (top) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:-10%;width:120%;height:0;${top ? 'top:0' : 'bottom:0'};background:#000;z-index:15;pointer-events:none;border-radius:${top ? '0 0 50% 50% / 0 0 30% 30%' : '50% 50% 0 0 / 30% 30% 0 0'}`; document.body.appendChild(d); return d; };
    this.lidTop = lid(true); this.lidBot = lid(false);
  }

  _buildBaby(level, g) {
    const baby = new THREE.Group();
    // het model staat rechtop met het gezicht naar voren; hier ligt het op de rug, kruin naar links
    baby.quaternion.setFromRotationMatrix(_m.makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
    baby.position.y = SIZE.bed;
    baby.add(babySrc);
    g.add(baby); this.baby = baby;
    this.bones = {}; this.rest = {}; const mats = new Set();
    babySrc.traverse((o) => {
      if (o.isBone) { this.bones[o.name] = o; this.rest[o.name] = o.quaternion.clone(); }
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true; o.userData.noHit = o.userData.noBake = true; if (o.isSkinnedMesh) o.frustumCulled = false;
        if (o.morphTargetInfluences) this.face = o;
        mats.add(o.material);
      }
    });
    for (const m of mats) m.envMap = level.env;
    this.babyMats = [...mats];
    g.updateMatrixWorld(true);
    this.headWorld = this.bones.head.getWorldPosition(new THREE.Vector3());
    this.headWorld.x -= 0.07; // midden van het gezicht
    this.look = new THREE.Vector2(0.55, 0.1); // waar hij heen kijkt: opzij (+ = van je af) en op/neer
    this.open = 0.4;
  }

  // Je linkerhand op de rand van het bedje (zelfde arm als bij het hagelgeweer)
  addArm(M) {
    this.arm = barArm(M, 0.024); this.arm.visible = false;
    this.arm.traverse((o) => { if (o.isMesh) { o.userData.noHit = o.userData.noBake = true; o.frustumCulled = false; if (o.material.envMap !== undefined) o.material.envMap = this.level.env; } });
    this.group.add(this.arm);
  }

  _moveArm() {
    // komt van onder in beeld en pakt de lat; daarna leunt hij mee
    const k = this.phase === 'reveal' ? ease((this.t - 0.25) / 0.6) : 1, s = Math.sin(this.time * 1.3) * 0.012;
    this.arm.visible = this.phase !== 'black';
    this.arm.position.set(-0.17, SIZE.rail + (1 - k) * -0.16 + Math.sin(k * Math.PI) * 0.09, SIZE.W / 2 - 0.028 + (1 - k) * 0.3);
    this.arm.rotation.y = 0.12; this.arm.updateMatrixWorld(true);
    this.arm.aim(_v.set(this.stand.x - 0.2, F + 1.06 - (1 - k) * 0.4 + s, this.stand.z + 0.1));
  }

  // Alle beweging van de baby: spartelen, naar je kijken, lachen
  _animate(dt) {
    this.time += dt;
    const t = this.time, B = this.bones, R = this.rest, laugh = this.phase === 'laugh' || this.phase === 'blink' || (this.phase === 'reveal' && this.t > 0.35);
    // mobile draait traag, al raakt niemand hem aan
    this.spin.rotation.y += dt * (0.16 + 0.1 * Math.sin(t * 0.4)) * (laugh ? 3.2 : 1);
    this.spin.rotation.x = 0.03 * Math.sin(t * 0.9); this.spin.rotation.z = 0.03 * Math.sin(t * 1.13 + 1);
    this.hang.forEach((h, i) => { h.rotation.y += dt * 0.5 * Math.sin(t * 0.33 + i * 1.7); h.rotation.z = 0.08 * Math.sin(t * 1.7 + i); });
    let yaw, pitch, open, roll;
    if (laugh) {
      // hoofd naar de speler
      const cam = this.level.engine.camera; cam.getWorldPosition(_v); B.root.worldToLocal(_v).sub(B.head.position).normalize();
      yaw = clamp(Math.atan2(_v.x, _v.z) * 0.85, -0.95, 0.95); pitch = clamp(Math.asin(_v.y) + 0.22, -0.3, 0.45);
      const k = this.phase === 'laugh' ? this.t : 0, big = ease((this.t - 3.6) / 0.35) * (this.phase === 'laugh' ? 1 : 0) + (this.phase === 'blink' ? 1 : 0);
      open = clamp(0.42 + 0.34 * Math.sin(t * 23) * (0.6 + 0.4 * Math.sin(t * 5.1)) + big * 0.6, 0, 1.25);
      roll = 0.16 * Math.sin(k * 1.9) + 0.02 * Math.sin(t * 29); pitch += 0.025 * Math.sin(t * 23 + 0.6) + big * 0.12;
      this.look.x = damp(this.look.x, yaw, 6.5, dt); this.look.y = damp(this.look.y, pitch, 6.5, dt);
    } else {
      // huilen: rolt met het hoofd, mond gaat wijd open en weer half dicht
      yaw = 0.35 + 0.4 * Math.sin(t * 0.7) + 0.12 * Math.sin(t * 2.3); pitch = 0.08 * Math.sin(t * 1.1); roll = 0.08 * Math.sin(t * 0.9 + 1);
      open = 0.5 + 0.5 * Math.sin(t * 2.6 + 0.8 * Math.sin(t * 0.9)); this.look.x = damp(this.look.x, yaw, 3, dt); this.look.y = damp(this.look.y, pitch, 3, dt);
    }
    this.open = damp(this.open, open, 22, dt); this.roll = damp(this.roll || 0, roll, 8, dt);
    if (this.face) this.face.morphTargetInfluences[0] = this.open;
    B.head.quaternion.copy(R.head).multiply(_q.setFromEuler(_e.set(-this.look.y, this.look.x, this.roll, 'YXZ')));
    // armpjes spartelen; tijdens het lachen graaien ze naar je
    const reach = this.reach = damp(this.reach || 0, laugh ? 1 : 0, 2.2, dt), n = (f, p) => Math.sin(t * f + p + 0.7 * Math.sin(t * f * 0.43 + p * 2));
    for (const [s, sg, p] of [['L', 1, 0], ['R', -1, 2.4]]) {
      const w = 1 + reach * 0.5;
      B['arm' + s].quaternion.copy(R['arm' + s]).multiply(_q.setFromEuler(_e.set(-0.10 * reach + 0.07 * n(1.5, p) * w, sg * 0.05 * n(1.9, p + 1), sg * (0.06 * n(1.2, p + 2) * w))));
      B['fore' + s].quaternion.copy(R['fore' + s]).multiply(_q.setFromEuler(_e.set(0.16 * n(2.1, p + 3) * w, 0.12 * n(1.7, p), sg * 0.14 * n(2.6, p + 1) * w)));
      B['hand' + s].quaternion.copy(R['hand' + s]).multiply(_q.setFromEuler(_e.set(0.24 * n(3.1, p + 1) * w, 0.12 * n(2.3, p + 4), 0.14 * n(2.7, p + 2))));
    }
  }

  async _ensureAudio() {
    const audio = this.level.engine.audio;
    if (!audio || this._audioReady) return audio;
    this._audioReady = true;
    const sr = audio.sr;
    // opnames van Bas (huilende baby en de lach); valt terug op de zelfgemaakte geluiden
    const load = (u, synth) => audio.loadBuffer(u).then((b) => { this.recorded = true; return b; }).catch(() => synth(sr));
    [this.cryBuf, this.laughBuf] = await Promise.all([load('sounds/baby.ogg', cryBuffer), load('sounds/lach.ogg', laughBuffer)]);
    return audio;
  }

  _setLids(k) {
    // k: 0 = open, 1 = dicht
    const h = `${Math.min(1, k) * 62}vh`;
    this.lidTop.style.height = h; this.lidBot.style.height = h;
  }

  // true als de tik door het einde is afgehandeld
  onTap() {
    if (this.phase === 'ready') { this._reveal(); return true; }
    return this.phase === 'reveal' || this.phase === 'laugh' || this.phase === 'blink' || this.phase === 'black';
  }

  // kijkrichting vanaf je plek bij het bedje naar een punt (gerekend vanaf het midden van het bedje)
  _aim(x, y, z) {
    const dx = CRIB.x + x - this.stand.x, dz = CRIB.z + z - this.stand.z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(y - 1.65, Math.hypot(dx, dz)) };
  }

  _reveal() {
    const { player, audio } = this.level.engine;
    this.phase = 'reveal'; this.t = 0;
    hideMessage();
    player.frozen = true;
    // je leunt over de rand en ziet het hele bedje; meteen klinkt de lach
    this.stand = { x: CRIB.x - 0.1, z: CRIB.z + SIZE.W / 2 + 0.23 };
    this.view = this._aim(-0.04, 0.62, 0.0); // midden van het bedje
    player.turnTo(this.view.yaw, this.view.pitch, 0.9, this.stand.x, this.stand.z);
    this.fov0 = this.level.engine.camera.fov;
    if (this.cry) { this.cry.stop(); this.cry = null; }
    if (audio && this.laughBuf) audio.oneShot(this.laughBuf, this.headWorld.clone().setY(F + 0.7), 2.4, 2.5, this.recorded ? 1 : 0.92);
    vibrate([200, 60, 200, 60, 400, 80, 600]);
  }

  update(dt) {
    const { player, audio } = this.level.engine;
    this.t += dt;
    const state = this.level.state;
    // 40.000 driehoekjes: alleen tekenen (en bewegen) als je in huis bent en hem kunt zien
    const near = Math.hypot(player.pos.x - CRIB.x, player.pos.z - CRIB.z);
    this.baby.visible = !!window.__noEnv || (this.level._zone === 'in' && near < 7);
    if (this.baby.visible) this._animate(dt); else this.time += dt;
    if (this.phase === 'idle' && state === 'inside') {
      this.phase = 'crying';
      this._ensureAudio().then((a) => {
        if (!a || this.phase !== 'crying' && this.phase !== 'ready') return;
        this.cry = a.loop(this.cryBuf, CRIB.clone().setY(F + 0.6), 1.2, 1.6);
      });
    }
    if (this.phase === 'crying' || this.phase === 'ready') {
      const d = Math.hypot(player.pos.x - CRIB.x, player.pos.z - CRIB.z);
      // zodra je dichtbij staat en in het bedje kijkt (naar beneden, richting het hoofd) begint het
      if (d < 1.5) {
        const hx = this.headWorld.x - player.pos.x, hz = this.headWorld.z - player.pos.z;
        const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
        const cos = (hx * fx + hz * fz) / (Math.hypot(hx, hz) || 1);
        if (cos > 0.8 && player.pitch < -0.3) this._reveal();
      }
    }
    if (this.fov0 && this.arm) this._moveArm();
    if (this.fov0 && this.phase !== 'black') {
      // eerst het hele bedje in beeld, daarna steeds dichter naar het gezicht
      const cam = this.level.engine.camera, wide = ease((this.phase === 'reveal' ? this.t : 9) / 0.9), near = this.phase === 'reveal' ? 0 : ease(((this.phase === 'laugh' ? this.t : 9) - 0.9) / 3.4);
      cam.fov = lerp(lerp(this.fov0, 50, wide), 30, near);
      cam.updateProjectionMatrix();
      player.flashlight.position.y = lerp(-0.22, 0.2, wide); // lamp omhoog, anders valt de schaduw van de rand over het bedje
      if (this.phase === 'laugh') {
        const a = this._aim(this.headWorld.x - CRIB.x + 0.02, this.headWorld.y - F + 0.05, this.headWorld.z - CRIB.z);
        player.yaw = lerp(this.view.yaw, a.yaw, near); player.pitch = lerp(this.view.pitch, a.pitch, near);
      }
    }
    if (this.phase === 'reveal' && this.t > 0.9) { this.phase = 'laugh'; this.t = 0; }
    if (this.phase === 'laugh') {
      this.light.intensity = 0.8 + (Math.random() < 0.12 ? -0.4 : 0.25 * Math.random());
      const glitch = this.level.engine.renderer.grainPass;
      if (glitch) glitch.uniforms.uGlitch.value = Math.random() < 0.12 ? 0.4 : 0.03;
      if (this.t > 5.0) { this.phase = 'blink'; this.t = 0; }
    }
    if (this.phase === 'blink') {
      // oogleden: steeds langer dicht, steeds korter open, tot alles zwart is
      const blinks = [[0.0, 0.35, 0.25], [0.75, 0.5, 0.2], [1.6, 0.7, 0.15], [2.6, 0.9, 0.1], [3.7, 99, 0]];
      let k = 0;
      for (const [s, closed, open] of blinks) {
        const t = this.t - s;
        if (t < 0) continue;
        if (t < 0.15) k = t / 0.15;
        else if (t < 0.15 + closed) k = 1;
        else if (t < 0.15 + closed + 0.12) k = 1 - (t - 0.15 - closed) / 0.12 * (1 - Math.min(0.6, s * 0.15));
        else k = Math.min(0.6, s * 0.15);
      }
      this._setLids(k);
      player.pitch += dt * 0.08; // je zakt in elkaar
      if (this.t > 4.0) {
        this.phase = 'black'; this.t = 0;
        const glitch = this.level.engine.renderer.grainPass;
        if (glitch) glitch.uniforms.uGlitch.value = 0;
        if (audio) audio.setIndoor(true);
        const cam = this.level.engine.camera; if (this.fov0) { cam.fov = this.fov0; cam.updateProjectionMatrix(); }
      }
    }
    if (this.phase === 'black') {
      this._setLids(1);
      if (this.t > 2.5 && !this._shown) { this._shown = true; document.getElementById('message').style.zIndex = '20'; showMessage('Einde'); }
      if (this.t > 5.5 && !this._next) { this._next = true; const eng = this.level.engine; if (eng.onLevelComplete) eng.onLevelComplete(); }
    }
  }
}
