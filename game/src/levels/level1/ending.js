import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { initAssets, textureLoader } from '../../engine/assets.js';
import { H } from './building.js';
import { CRIB as SIZE, buildCrib } from './crib.js';

// Het ledikant voor het raam in de kamer met de gitaren. Onder een jutelap ligt een zombiebaby te huilen
// en te spartelen; meer gebeurt er niet en je speelt gewoon door. Het echte einde van het spel komt nog.

const F = H.F1;
const CRIB = new THREE.Vector3(-6.575, F, -8.1); // ledikant, rechts voor het raam als je binnenkomt

// De baby met matras, kussen en jutelap (gemaakt met tools/baby)
let babySrc = null;
export async function loadBaby(renderer) {
  initAssets(renderer);
  const g = await new GLTFLoader().setKTX2Loader(textureLoader()).setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'ending/baby.glb');
  babySrc = g.scene;
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();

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

export class Ending {
  constructor(level, scene) {
    this.level = level;
    this.scene = scene;
    this.time = 0;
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
    // ogen dicht als een zombie je grijpt: twee zwarte "oogleden" over het scherm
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
    this.look = new THREE.Vector2(0.55, 0.1); // waar hij heen kijkt: opzij (+ = van je af) en op/neer
    this.open = 0.4;
  }

  // Alle beweging van de baby: hij huilt en spartelt
  _animate(dt) {
    this.time += dt;
    const t = this.time, B = this.bones, R = this.rest;
    // mobile draait traag, al raakt niemand hem aan
    this.spin.rotation.y += dt * (0.16 + 0.1 * Math.sin(t * 0.4));
    this.spin.rotation.x = 0.03 * Math.sin(t * 0.9); this.spin.rotation.z = 0.03 * Math.sin(t * 1.13 + 1);
    this.hang.forEach((h, i) => { h.rotation.y += dt * 0.5 * Math.sin(t * 0.33 + i * 1.7); h.rotation.z = 0.08 * Math.sin(t * 1.7 + i); });
    // rolt met het hoofd, mond gaat wijd open en weer half dicht
    const yaw = 0.35 + 0.4 * Math.sin(t * 0.7) + 0.12 * Math.sin(t * 2.3), pitch = 0.08 * Math.sin(t * 1.1), roll = 0.08 * Math.sin(t * 0.9 + 1);
    const open = 0.5 + 0.5 * Math.sin(t * 2.6 + 0.8 * Math.sin(t * 0.9));
    this.look.x = damp(this.look.x, yaw, 3, dt); this.look.y = damp(this.look.y, pitch, 3, dt);
    this.open = damp(this.open, open, 22, dt); this.roll = damp(this.roll || 0, roll, 8, dt);
    if (this.face) this.face.morphTargetInfluences[0] = this.open;
    B.head.quaternion.copy(R.head).multiply(_q.setFromEuler(_e.set(-this.look.y, this.look.x, this.roll, 'YXZ')));
    const n = (f, p) => Math.sin(t * f + p + 0.7 * Math.sin(t * f * 0.43 + p * 2));
    for (const [s, sg, p] of [['L', 1, 0], ['R', -1, 2.4]]) {
      B['arm' + s].quaternion.copy(R['arm' + s]).multiply(_q.setFromEuler(_e.set(0.07 * n(1.5, p), sg * 0.05 * n(1.9, p + 1), sg * 0.06 * n(1.2, p + 2))));
      B['fore' + s].quaternion.copy(R['fore' + s]).multiply(_q.setFromEuler(_e.set(0.16 * n(2.1, p + 3), 0.12 * n(1.7, p), sg * 0.14 * n(2.6, p + 1))));
      B['hand' + s].quaternion.copy(R['hand' + s]).multiply(_q.setFromEuler(_e.set(0.24 * n(3.1, p + 1), 0.12 * n(2.3, p + 4), 0.14 * n(2.7, p + 2))));
    }
  }

  // Vanaf binnenkomst hoor je hem, steeds harder als je dichterbij komt
  async _startCry() {
    const audio = this.level.engine.audio;
    if (!audio || this.crying) return;
    this.crying = true;
    // opname van Bas; valt terug op het zelfgemaakte geluid
    const buf = await audio.loadBuffer('sounds/baby.ogg').catch(() => cryBuffer(audio.sr));
    this.cry = audio.loop(buf, CRIB.clone().setY(F + 0.6), 1.2, 1.6);
  }

  _setLids(k) {
    // k: 0 = open, 1 = dicht
    const h = `${Math.min(1, k) * 62}vh`;
    this.lidTop.style.height = h; this.lidBot.style.height = h;
  }

  update(dt) {
    const { player } = this.level.engine;
    // 40.000 driehoekjes: alleen tekenen (en bewegen) als je in huis bent en hem kunt zien
    const near = Math.hypot(player.pos.x - CRIB.x, player.pos.z - CRIB.z);
    this.baby.visible = !!window.__noEnv || (this.level._zone === 'in' && near < 7);
    if (this.baby.visible) this._animate(dt); else this.time += dt;
    if (this.level.state === 'inside') this._startCry();
  }
}
