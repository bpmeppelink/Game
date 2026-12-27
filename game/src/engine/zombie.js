import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { initAssets, textureLoader } from './assets.js';
import { vibrate } from './ui.js';

// Zombies, los van een level te gebruiken.
//   await loadZombie('dreads')                       in preload, leest public/zombie/dreads.glb
//   const z = new Zombie(level, { look, x, z, yaw, … })   in build, vóór finish()
//   z.wake()                                         hij komt op de speler af
//   z.update(dt)                                     elke frame
//   z.raycast(origin, dir, max) / z.hit({ … })       schieten (via level.targets)
// Elk uiterlijk is één GLB met dezelfde botnamen (gemaakt met tools/zombie). Alle beweging wordt
// hier uitgerekend: voeten blijven staan waar ze staan, dus hij glijdt niet.

const BASE = import.meta.env.BASE_URL;
const looks = new Map();
const OUT = 0.56; // zo ver komt een hangende zombie naar voren als hij uit zijn stoel opstaat

export async function loadZombie(look, renderer) {
  if (looks.has(look)) return;
  initAssets(renderer);
  const g = await new GLTFLoader().setKTX2Loader(textureLoader()).setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}zombie/${look}.glb`);
  g.scene.updateMatrixWorld(true);
  looks.set(look, g.scene);
}

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _a = V(), _b = V(), _c = V(), _d = V();

// Botsvormen langs de botten: [bot, volgend bot of verschuiving, straal, lichaamsdeel]
const CAPS = [
  ['head', [0, 0.02, 0.05], [0, 0.19, 0.02], 0.125, 'head'], ['neck', [0, 0, 0], [0, 0.08, 0.02], 0.08, 'head'],
  ['chest', [0, -0.02, 0.06], [0, 0.2, 0.04], 0.19, 'torso'], ['spine', [0, 0, 0.05], [0, 0.14, 0.05], 0.18, 'torso'], ['hips', [0, -0.04, 0.03], [0, 0.1, 0.03], 0.18, 'torso'],
  ['armL', null, 'foreL', 0.075, 'arm'], ['foreL', null, 'handL', 0.06, 'arm'], ['handL', null, 'fingL', 0.05, 'arm'],
  ['armR', null, 'foreR', 0.075, 'arm'], ['foreR', null, 'handR', 0.06, 'arm'], ['handR', null, 'fingR', 0.05, 'arm'],
  ['thighL', null, 'shinL', 0.095, 'leg'], ['shinL', null, 'footL', 0.075, 'leg'], ['thighR', null, 'shinR', 0.095, 'leg'], ['shinR', null, 'footR', 0.075, 'leg'],
];

// Bloedvlekken op huid en kleding: grillige rand, donker in het midden, naar beneden uitgelopen, nat
const WOUNDS = 12;
function bloodShader(sh, uniforms) {
  Object.assign(sh.uniforms, uniforms);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uRest; varying vec3 vRest;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvRest = ( bindMatrix * vec4( position, 1.0 ) ).xyz * uRest;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    uniform vec4 uWound[ ${WOUNDS} ]; uniform int uWounds; varying vec3 vRest;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    float blood = 0.0, bloodCore = 0.0;
    if ( uWounds > 0 ) {
      vec3 bn = sin( vRest.yzx * 143.0 + 2.0 * sin( vRest.zxy * 61.0 ) );
      float edge = 1.0 + 0.2 * bn.x * bn.y + 0.16 * bn.z, run = 0.5 + 0.5 * sin( vRest.x * 210.0 + 3.0 * sin( vRest.z * 90.0 ) );
      for ( int i = 0; i < ${WOUNDS}; i ++ ) {
        if ( i >= uWounds ) break;
        vec3 q = vRest - uWound[ i ].xyz; if ( q.y < 0.0 ) q.y *= mix( 0.85, 0.36, run * run );
        float d = length( q ) / ( uWound[ i ].w * edge );
        blood = max( blood, 1.0 - smoothstep( 0.72, 1.0, d ) ); bloodCore = max( bloodCore, 1.0 - smoothstep( 0.12, 0.42, d ) );
      }
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.17, 0.004, 0.003 ), vec3( 0.025, 0.001, 0.001 ), bloodCore ), blood * 0.94 );
    }`)
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.42, blood * 0.9 );');
}

// Eerste snijpunt van een straal met een capsule (afstand, of -1)
function rayCapsule(o, d, a, b, r) {
  const ba = _a.subVectors(b, a), oa = _b.subVectors(o, a);
  const baba = ba.dot(ba), bard = ba.dot(d), baoa = ba.dot(oa), rdoa = d.dot(oa), oaoa = oa.dot(oa);
  const A = baba - bard * bard; let B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
  if (h < 0) return -1;
  if (A > 1e-7) { const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard; if (y > 0 && y < baba) return t; }
  const y0 = baoa + (A > 1e-7 ? (-B - Math.sqrt(h)) / A : 0) * bard;
  const oc = y0 <= 0 ? oa : _c.subVectors(o, b);
  B = d.dot(oc); C = oc.dot(oc) - r * r; h = B * B - C;
  return h > 0 ? -B - Math.sqrt(h) : -1;
}

// ---- stem ----
// Opname van Bas, in stukjes [begin, duur] in seconden. Lukt laden niet, dan klinkt de zelfgemaakte stem hieronder.
const CLIPS = { growl: [0, 1.02], roar: [1.22, 1.57], snarl: [2.99, 1.22], grunt: [4.41, 0.5], breath: [5.11, 1.67] };
// Eigen toonhoogte per zombie, zodat ze niet hetzelfde klinken
const PITCH = { dreads: 0.86, terras1: 1, terras2: 0.78, terras3: 0.93, trompet: 0.71, stoel: 0.66 };
async function recordedVoices(audio) {
  const all = await audio.loadBuffer('sounds/zombie.ogg'), sr = all.sampleRate, c = {};
  for (const [k, [t, d]] of Object.entries(CLIPS)) {
    const a = Math.round(t * sr), b = audio.ctx.createBuffer(1, Math.round(d * sr), sr);
    b.copyToChannel(all.getChannelData(0).subarray(a, a + b.length), 0); c[k] = b;
  }
  return { groan: [c.growl, c.roar, c.snarl, c.breath], scream: c.roar, pain: [c.grunt, c.growl, c.snarl], rattle: c.breath, gain: 1.6 };
}

let voices = null;
function voiceBuffer(sr, dur, f0, { rise = 0, rough = 0.6, breath = 0.5, open = 1 }) {
  const n = Math.floor(sr * dur), ctx = new OfflineAudioContext(1, n, sr), out = ctx.createGain(), t1 = dur;
  const env = out.gain; env.setValueAtTime(0, 0); env.linearRampToValueAtTime(0.8, dur * 0.14); env.setValueAtTime(0.8, dur * 0.55); env.linearRampToValueAtTime(0, t1);
  out.connect(ctx.destination);
  // stembanden die onregelmatig dichtslaan: elke puls is net iets anders van lengte en sterkte
  const src = ctx.createBuffer(1, n, sr), s = src.getChannelData(0); let ph = 0, amp = 1, wob = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n, f = f0 * (1 + rise * Math.sin(Math.PI * k) - 0.18 * k + 0.05 * Math.sin(k * 23)) * (1 + wob);
    ph += f / sr;
    if (ph >= 1) { ph -= 1; amp = 1 - rough * Math.random(); wob = (Math.random() - 0.5) * 0.35 * rough; }
    s[i] = amp * (ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) ** 2 * 2 - 0.7 : -0.7) + (Math.random() * 2 - 1) * breath * (0.25 + 0.75 * (ph < 0.5 ? 1 : 0.2)) * 0.6;
  }
  const b = ctx.createBufferSource(); b.buffer = src;
  for (const [f, q, g] of [[430 * open, 4, 1], [980 * open, 6, 0.55], [2350, 7, 0.22], [130, 1.2, 0.5]]) {
    const bp = ctx.createBiquadFilter(), gg = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = q; gg.gain.value = g * 2.2;
    bp.frequency.setValueAtTime(f * 0.8, 0); bp.frequency.linearRampToValueAtTime(f * 1.15, dur * 0.4); bp.frequency.linearRampToValueAtTime(f * 0.72, dur);
    b.connect(bp).connect(gg).connect(out);
  }
  b.start(0);
  return ctx.startRendering();
}
function thudBuffer(sr) {
  const n = Math.floor(sr * 0.6), ctx = new OfflineAudioContext(1, n, sr), src = ctx.createBuffer(1, n, sr), s = src.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / sr; s[i] = Math.sin(2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 11) + (Math.random() * 2 - 1) * 0.3 * Math.exp(-t * 30) + (t > 0.13 ? (Math.random() * 2 - 1) * 0.2 * Math.exp(-(t - 0.13) * 26) : 0); }
  const b = ctx.createBufferSource(), lp = ctx.createBiquadFilter(); b.buffer = src; lp.type = 'lowpass'; lp.frequency.value = 900; b.connect(lp).connect(ctx.destination); b.start(0);
  return ctx.startRendering();
}
export function loadVoices(audio) {
  voices ||= (async () => {
    const sr = audio.sr, v = (...a) => voiceBuffer(sr, ...a);
    const [g1, g2, g3, scream, pain, rattle, thud] = await Promise.all([v(2.2, 78, { rise: 0.25 }), v(1.6, 92, { rise: -0.15, rough: 0.8 }), v(2.8, 66, { rise: 0.4, breath: 0.8 }), v(1.5, 165, { rise: 0.75, rough: 0.9, breath: 0.9, open: 1.55 }), v(0.55, 130, { rise: 0.5, open: 1.3 }), v(2.6, 52, { rise: -0.3, rough: 1, breath: 1 }), thudBuffer(sr)]);
    const own = { groan: [g1, g2, g3], scream, pain, rattle, thud };
    try { return { ...own, ...await recordedVoices(audio) }; } catch (e) { console.warn('zombiestemmen niet geladen', e); return own; }
  })();
  return voices;
}

function bloodTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.3, r = Math.random() ** 0.7 * 44, s = 5 + (46 - r) * 0.5 * Math.random(); g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s, s * (0.6 + Math.random() * 0.4), a, 0, 7); g.fill(); }
  return new THREE.CanvasTexture(c);
}

export class Zombie {
  // level: { engine, scene?, targets, zombies }
  // onBlocked(z): loopt ergens tegenaan; geef true terug als het level er iets aan doet (een deur)
  // walkable(x, z, r?): kan hij hier staan? groundAt(x, z): hoogte van de vloer
  // nav: raster om de weg te vinden (engine/nav.js); roam: punten waar hij langs dwaalt tot hij wakker wordt
  // pose: 'stand' of 'sit' (seat = hoogte van de zitting in meters); hidden: pas zichtbaar na wake()
  // slump: hangt als een dode achterover in zijn stoel tot hij wakker wordt
  // exit: punten die hij afloopt om uit zijn stoel weg te komen
  constructor(level, { look = 'dreads', x = 0, z = 0, yaw = 0, groundAt = () => 0, walkable = () => true, pose = 'stand', seat = 0.46, hidden = false, speed = 0.62, health = 100, scale = 1, indoor = false, nav = null, roam = null, slump = false, exit = null, onCatch = null, onDeath = null } = {}) {
    Object.assign(this, { level, lookName: look, groundAt, walkable, speed, maxHealth: health, onCatch, onDeath, hidden, startPose: pose, seat, indoor, nav, roam, slump, exit });
    this.home = { x, z, yaw }; this.pitch = PITCH[look] || 0.85;
    const src = looks.get(look);
    if (!src) throw new Error('zombie niet geladen: ' + look);
    const model = cloneSkinned(src);
    this.root = new THREE.Group(); // plek en richting
    this.tip = new THREE.Group(); // draait om de voeten bij het omvallen
    this.root.add(this.tip); this.tip.add(model);
    this.root.scale.setScalar(scale);
    this.bones = {}; this.rest = {}; this.meshes = [];
    model.traverse((o) => {
      if (o.isBone) { this.bones[o.name] = o; this.rest[o.name] = o.position.clone(); }
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.noHit = true; o.userData.noBake = true; this.meshes.push(o); }
    });
    this.materials = [...new Set(this.meshes.map((m) => m.material))];
    for (const m of this.materials) { m.envMap = level.env || null; m.normalScale.multiplyScalar(1); }
    // vaste richtingen van armen en benen in de ruststand
    const R = this.rest, dir = (n) => R[n].clone().normalize();
    this.dir = { armL: dir('foreL'), armR: dir('foreR'), foreL: dir('handL'), foreR: dir('handR'), thighL: dir('shinL'), thighR: dir('shinR'), shinL: dir('footL'), shinR: dir('footR') };
    this.len = { thigh: R.shinL.length(), shin: R.footL.length() };
    this.ankle = 0.085;
    this.hipH = R.hips.y;
    this._makeBlood();
    this.hair = { L: { x: 0, z: 0, vx: 0, vz: 0 }, R: { x: 0, z: 0, vx: 0, vz: 0 }, B: { x: 0, z: 0, vx: 0, vz: 0 } };
    this._head = V();
    this.reset();
    const parent = level.scene || level.engine.scene;
    parent.add(this.root, this.bloodMesh, this.pool);
    (level.targets ||= []).push(this);
    (level.zombies ||= []).push(this);
  }

  reset() {
    const { x, z, yaw } = this.home;
    this.x = x; this.z = z; this.yaw = yaw; this.y = this.groundAt(x, z);
    this.state = this.startPose === 'sit' ? 'sit' : this.roam ? 'roam' : 'idle'; this.roamAt = 0;
    this.health = this.maxHealth; this.t = 0; this.time = Math.random() * 50; this.phase = Math.random(); this.v = 0;
    this.sit = this.startPose === 'sit' ? 1 : 0; this.limp = this.slump ? 1 : 0;
    this.reach = 0; this.alert = 0; this.jaw = 0; this.look = { yaw: 0, pitch: 0 }; this.fall = 0; this.fallV = 0; this.buckle = 0;
    this.kick = { p: 0, y: 0, r: 0, vp: 0, vy: 0, vr: 0 };
    this.pause = 0; this.detour = this.via = null; this.sees = false; this.seeT = 0; this.groanT = 1.5; this.blockedT = 0; this.path = null;
    this.tip.rotation.set(0, 0, 0); this.tip.position.set(0, 0, 0);
    this.pool.visible = false; this.poolT = 0; this.dip = 0; this.sink = false;
    this.wounds.length = 0; this.stain.uWounds.value = 0;
    this.root.visible = !this.hidden;
    if (this.drops) for (const d of this.drops) d.life = 0;
    this._pose(0);
  }

  get alive() { return this.state !== 'dying' && this.state !== 'dead'; }
  get active() { return this.root.visible && this.state !== 'idle' && this.state !== 'sit' && this.state !== 'roam' && this.state !== 'dead'; }

  // nog in zijn stoel, of er net uit
  get seated() { return this.slump && Math.hypot(this.x - this.home.x, this.z - this.home.z) < OUT + 0.06; }
  // opstaan: de voeten blijven staan en het lijf komt naar voren, zodat hij vóór de stoel staat en niet erin
  _outOfSeat(k) { const d = OUT * (1 - this.sit); this.x += (this.home.x + Math.sin(this.home.yaw) * d - this.x) * k; this.z += (this.home.z + Math.cos(this.home.yaw) * d - this.z) * k; }

  // path: punten die hij eerst afloopt, bijvoorbeeld om een hoek
  // pause: zolang blijft hij aan het eind van dat pad staan kijken
  wake({ path = null, delay = 0, pause = 0 } = {}) {
    if (this.state !== 'idle' && this.state !== 'sit' && this.state !== 'roam') return;
    this.root.visible = true; path ||= this.exit; this.path = path ? path.map((p) => ({ x: p[0], z: p[1] })) : null;
    this.pause = pause; this.t = -delay; this.state = this.sit > 0 ? 'rise' : 'walk';
    this._say('groan', 1.3);
  }

  // Hangt een voorwerp aan een bot, bijvoorbeeld een trompet in 'handR' (maten in meters, vanaf het bot)
  attach(object, bone = 'handR') { this.bones[bone].add(object); object.traverse((o) => { o.userData.noHit = true; o.userData.noBake = true; }); return object; }

  // ---- geraakt worden ----
  raycast(origin, dir, maxDist = 50) {
    if (!this.root.visible) return null;
    _d.set(this.x - origin.x, this.y + 0.9 - origin.y, this.z - origin.z);
    const along = _d.dot(dir);
    if (along < -2 || _d.lengthSq() - along * along > 5) return null;
    let best = null, bd = maxDist;
    for (const [bone, a, b, r, part] of CAPS) {
      const m = this.bones[bone].matrixWorld, A = this._pa ||= V(), B = this._pb ||= V();
      if (a) A.fromArray(a).applyMatrix4(m); else A.setFromMatrixPosition(m);
      if (typeof b === 'string') B.setFromMatrixPosition(this.bones[b].matrixWorld); else B.fromArray(b).applyMatrix4(m);
      const t = rayCapsule(origin, dir, A, B, r * this.root.scale.x);
      if (t > 0 && t < bd) { bd = t; best = { part, bone, A: A.clone(), B: B.clone() }; }
    }
    if (!best) return null;
    const point = origin.clone().addScaledVector(dir, bd), ab = best.B.clone().sub(best.A);
    const k = clamp(point.clone().sub(best.A).dot(ab) / (ab.lengthSq() || 1), 0, 1);
    return { distance: bd, point, normal: point.clone().sub(best.A.addScaledVector(ab, k)).normalize(), part: best.part, bone: best.bone, target: this };
  }

  hit({ point, dir, part = 'torso', bone = 'chest', distance = 3, pellets = 9 }) {
    if (!this.root.visible) return;
    this._stain(point, dir, bone, distance, pellets);
    this._splash(point, dir, Math.min(26, 6 + pellets * 2));
    // richting van de klap ten opzichte van waar hij naar kijkt
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lz = dir.x * s + dir.z * c, lx = dir.x * c - dir.z * s, f = pellets / 9, K = this.kick;
    if (!this.alive) { K.vp += lz * 1.5 * f; return; }
    // één schot doet nooit meer dan 26 van de 100: hij gaat pas neer na minstens vier rake schoten
    const before = this.health; this.health -= Math.min(26, pellets * (part === 'head' ? 6 : part === 'torso' ? 3.3 : 2.4));
    // is het meeste eraf, dan wankelt hij één keer lang: tijd om te herladen of weg te lopen
    const reel = before > 34 && this.health <= 34; this.reel = reel ? 2.2 : 0.75;
    K.vp += (part === 'leg' ? 0.6 : -1) * -lz * 10 * f; K.vy += lx * 7 * f + (part === 'arm' ? 7 * f * (bone.endsWith('L') ? -1 : 1) : 0); K.vr -= lx * 6 * f;
    this.dip = Math.max(this.dip, f * (part === 'leg' ? 1 : 0.45)); // door de knieën
    this.knock = (reel ? 2 : 1.4) * f * (part === 'leg' ? 0.5 : 1); this.knockDir = { x: dir.x, z: dir.z };
    if (this.state === 'idle' || this.state === 'sit' || this.state === 'roam') this.wake();
    if (this.health <= 0) this._die(lz, part);
    else { this._release(); if (this.state !== 'rise') { this.state = 'stagger'; this.t = 0; } this._say('pain', 1.6); }
  }

  // Weggeduwd met de kolf: geen schade, wel even uit evenwicht. Werkt ook als hij je net vastpakt.
  shove(dx, dz) {
    if (!this.alive || !this.root.visible) return;
    if (this.state === 'idle' || this.state === 'sit' || this.state === 'roam') this.wake();
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lz = dx * s + dz * c;
    this.kick.vp += lz * 9; this.kick.vy += Math.random() < 0.5 ? 4 : -4; this.dip = Math.max(this.dip, 0.5);
    this.knock = 3; this.knockDir = { x: dx, z: dz };
    this._release(); if (this.state !== 'rise') { this.state = 'stagger'; this.t = 0; this.reel = 1.9; } this._say('pain', 1.4);
  }

  _release() {
    if (this.state !== 'grab') return;
    this.level.engine.player.frozen = false; if (this._glitch) this._glitch.uniforms.uGlitch.value = 0;
  }

  _die(lz, part) {
    this._release();
    this.state = 'dying'; this.t = 0; this.fall = 0; this.fallV = 0.4;
    this.fallBack = lz < 0.2; // van voren geraakt: achterover
    this.headshot = part === 'head'; this.sink = this.seated;
    // waar is er plek om te liggen? anders de andere kant op, of schuin
    const free = (yaw, back) => { let n = 0; for (let d = 0.35; d <= 1.75; d += 0.2) { const s = back ? -1 : 1; if (!this.walkable(this.x + Math.sin(yaw) * d * s, this.z + Math.cos(yaw) * d * s)) break; n++; } return n; };
    let best = -1;
    for (const back of [this.fallBack, !this.fallBack]) for (const a of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) { const n = free(this.yaw + a, back) - Math.abs(a) * 0.8 - (back === this.fallBack ? 0 : 2.5); if (n > best) { best = n; this.fallYaw = this.yaw + a; this.fallTo = back; } }
    this.fallBack = this.fallTo;
    this.twist = (Math.random() - 0.5) * 0.5;
    this._say(this.headshot ? 'pain' : 'rattle', 1.6);
    if (this.onDeath) this.onDeath(this);
  }

  // ---- bloed: druppels die vallen en een plas die onder hem uitloopt ----
  _makeBlood() {
    const N = 48, geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x3a0503, roughness: 0.25 });
    const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.castShadow = false; m.userData.noHit = m.userData.noBake = true; m.visible = false;
    this.bloodMesh = m; this.drops = Array.from({ length: N }, () => ({ p: V(), v: V(), s: 0, life: 0 }));
    const pm = new THREE.MeshStandardMaterial({ color: 0x240302, roughness: 0.12, transparent: true, alphaMap: Zombie.poolTex ||= bloodTexture(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm);
    this.pool.receiveShadow = true; this.pool.userData.noHit = this.pool.userData.noBake = true; this.pool.visible = false;
    this.materials.push(mat, pm);

    // vlekken op het lichaam zelf: plekken in de ruststand van het model, dus ze bewegen vanzelf mee
    const skin = this.meshes[0];
    this.wounds = []; this.restScale = V().setFromMatrixColumn(skin.skeleton.boneInverses[0], 0).length();
    this.stain = { uWound: { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4()) }, uWounds: { value: 0 }, uRest: { value: this.restScale } };
    skin.material.userData.extra = { key: 'blood', patch: (sh) => bloodShader(sh, this.stain) };
  }

  // Zoekt waar het schot de huid of kleding raakt en zet daar een vlek die uitloopt
  _stain(point, dir, bone, distance, pellets) {
    const skin = this.meshes[0], pos = skin.geometry.attributes.position, k = this.restScale, f = pellets / 9;
    const M = new THREE.Matrix4().multiplyMatrices(this.bones[bone].matrixWorld, skin.skeleton.boneInverses[skin.skeleton.bones.indexOf(this.bones[bone])]).multiply(skin.bindMatrix).invert();
    const n = pellets > 5 ? 3 : pellets > 2 ? 2 : 1, wide = clamp(distance * 0.04, 0.05, 0.13), rays = [];
    for (let i = 0; i < n; i++) {
      const p = point.clone(); if (i) p.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * wide));
      rays.push({ o: p.applyMatrix4(M), best: 1e9, at: null });
    }
    const d = dir.clone().transformDirection(M), v = V();
    // rechtstreeks door de getallen: dit loopt langs alle hoekpunten, midden in het schieten
    const arr = pos.isInterleavedBufferAttribute ? pos.data.array : pos.array, step = pos.isInterleavedBufferAttribute ? pos.data.stride : pos.itemSize, from = pos.offset || 0;
    const unit = pos.normalized ? 1 / (arr.constructor.BYTES_PER_ELEMENT === 1 ? 127 : 32767) : 1;
    for (const r of rays) {
      const { x: ox, y: oy, z: oz } = r.o; let hit = -1;
      for (let i = 0, j = from; i < pos.count; i++, j += step) {
        const x = arr[j] * unit - ox, y = arr[j + 1] * unit - oy, z = arr[j + 2] * unit - oz, along = (x * d.x + y * d.y + z * d.z) * k;
        if (along < -0.2 || along > 0.3) continue;
        const off = (x * x + y * y + z * z) * k * k - along * along; if (off > 0.0036) continue;
        const s = along + Math.sqrt(Math.max(0, off)) * 4; if (s < r.best) { r.best = s; hit = i; }
      }
      if (hit >= 0) r.at = v.fromBufferAttribute(pos, hit).clone();
    }
    rays.forEach((r, i) => {
      if (!r.at) return;
      if (this.wounds.length >= WOUNDS) this.wounds.shift(); // de oudste maakt plaats
      this.wounds.push({ at: r.at.multiplyScalar(k), r: i ? 0.022 + Math.random() * 0.02 : 0.05 + 0.05 * f, t: 0 });
    });
    this._soak(0);
  }

  _soak(dt) {
    let busy = false; const u = this.stain;
    this.wounds.forEach((w, i) => { if (w.t < 6) busy = true; w.t += dt; u.uWound.value[i].set(w.at.x, w.at.y, w.at.z, w.r * (0.6 + 0.4 * (1 - Math.exp(-w.t * 2.5)) + 0.25 * Math.min(1, w.t / 6))); });
    u.uWounds.value = this.wounds.length; this._soaking = busy;
  }

  _splash(point, dir, n) {
    let k = 0;
    for (const d of this.drops) {
      if (d.life > 0) continue;
      if (k++ >= n) break;
      d.p.copy(point); d.life = 3; d.s = 0.004 + Math.random() ** 2 * 0.013; d.flat = 0;
      d.v.set(dir.x + (Math.random() - 0.5) * 1.3, dir.y * 0.4 + 0.5 + Math.random() * 1.1, dir.z + (Math.random() - 0.5) * 1.3).multiplyScalar(1 + Math.random() * 2.2);
      if (Math.random() < 0.35) d.v.multiplyScalar(-0.6);
    }
    this._bleeding = true;
  }

  _blood(dt) {
    if (this._soaking) this._soak(dt);
    if (this._bleeding) {
      const m = this.bloodMesh, M = this._mm ||= new THREE.Matrix4(); let any = false; m.visible = true;
      this.drops.forEach((d, i) => {
        if (d.life > 0) {
          any = true;
          if (!d.flat) {
            d.v.y -= 9.8 * dt; const nx = d.p.x + d.v.x * dt, nz = d.p.z + d.v.z * dt;
            if (this.walkable(nx, nz, 0)) { d.p.x = nx; d.p.z = nz; } else { d.v.x = d.v.z = 0; }
            d.p.y += d.v.y * dt; const g = this.groundAt(d.p.x, d.p.z); if (d.p.y < g + 0.004) { d.p.y = g + 0.004; d.flat = 1; d.life = 1e9; }
          }
        }
        const s = d.life > 0 ? d.s : 0, st = d.flat ? 0 : Math.min(2.5, d.v.length() * 0.35);
        M.makeScale(s * (d.flat ? 1.9 : 1), s * (d.flat ? 0.12 : 1 + st), s * (d.flat ? 1.9 : 1)); M.setPosition(d.p); m.setMatrixAt(i, M);
      });
      m.instanceMatrix.needsUpdate = true;
      if (!any || this.drops.every((d) => d.life <= 0 || d.flat)) this._bleeding = false;
    }
    if (this.state === 'dead' && this.poolT < 1) {
      this.poolT = Math.min(1, this.poolT + dt / 14); this.pool.visible = true;
      this.bones.chest.getWorldPosition(_a); this.pool.position.set(_a.x, this.groundAt(_a.x, _a.z) + 0.006, _a.z);
      const s = 0.25 + 0.85 * (1 - (1 - this.poolT) ** 2.4); this.pool.scale.set(s, 1, s * 0.8);
    }
  }

  // ---- geluid ----
  _say(kind, vol = 1) {
    const { audio } = this.level.engine; if (!audio) return;
    loadVoices(audio).then((v) => {
      let b = v[kind], rate = 0.94 + Math.random() * 0.12;
      if (Array.isArray(b)) { const l = b.filter((q) => q !== this.lastVoice); b = this.lastVoice = l[Math.floor(Math.random() * l.length)]; } // nooit twee keer hetzelfde achter elkaar
      if (kind !== 'thud') vol *= v.gain || 1; // de opname is zachter dan de zelfgemaakte stem
      if (kind !== 'thud') rate *= this.pitch * (kind === 'scream' ? 1.18 : kind === 'pain' ? 1.1 : kind === 'rattle' ? 0.85 : 1);
      audio.oneShot(b, V(this.x, this.y + 1.6, this.z), vol, 1.6, rate);
      if (kind !== 'thud') this.jawKick = kind === 'scream' ? 1 : 0.6;
    });
  }
  _step(drag) {
    const { audio } = this.level.engine; if (!audio || !audio.buffers.steps) return;
    const l = audio.buffers.steps; audio.oneShot(l[Math.floor(Math.random() * l.length)], V(this.x, this.y, this.z), drag ? 0.55 : 0.8, 1.2, (drag ? 0.55 : 0.75) + Math.random() * 0.1);
  }

  // ---- bewegen ----
  // rechte lijn vrij?
  _clear(x, z, r) { const dx = x - this.x, dz = z - this.z, n = Math.ceil(Math.hypot(dx, dz) / 0.12); for (let i = 1; i <= n; i++) if (!this.walkable(this.x + dx * i / n, this.z + dz * i / n, r)) return false; return true; }

  _goal(p) {
    if (this.path && this.path.length) { const q = this.path[0]; if (Math.hypot(q.x - this.x, q.z - this.z) < 0.22) { this.path.shift(); if (!this.path.length && this.pause) { this.t = -this.pause; this.pause = 0; this._say('groan', 1.7); } return this._goal(p); } return q; }
    if (this.detour) { if (this.time < this.detour.until && Math.hypot(this.detour.x - this.x, this.detour.z - this.z) > 0.15) return this.detour; this.detour = null; this.seeT = 0; }
    // een paar keer per seconde opnieuw kijken is genoeg: recht op de speler af als dat kan, anders via het raster
    this.seeT = (this.seeT || 0) - 1;
    if (this.seeT <= 0) {
      this.seeT = 8;
      // vlakbij telt alleen of er iets tussen staat: wie zich tegen een muur drukt is niet veilig
      this.sees = Math.hypot(p.x - this.x, p.z - this.z) < 1.3 ? this._clear(p.x, p.z, 0.08) : this._clear(p.x, p.z) && (!this.nav || this.nav.line(this.x, this.z, p.x, p.z));
      this.via = this.sees || !this.nav ? null : this.nav.towards(this.x, this.z);
    }
    return this.sees || !this.nav ? p : this.via;
  }

  // Andere zombies, ook wie op de grond ligt: buigt de looprichting (gx, gz) eromheen
  _avoid(gx, gz) {
    const n = Math.hypot(gx, gz) || 1; let x = gx / n, z = gz / n;
    for (const o of this.level.zombies) {
      if (o === this || !o.root.visible || Math.abs(o.y - this.y) > 1) continue;
      const c = o.middle(), vx = c.x - this.x, vz = c.z - this.z, d = Math.hypot(vx, vz) || 0.01, R = o.alive ? 1.3 : 1.7;
      if (d > R || vx * gx + vz * gz < 0) continue;
      const w = (R - d) / R * 2.2, side = gx * vz - gz * vx > 0 ? 1 : -1; // langs de kant waar hij al naartoe loopt
      x += (-vx / d * 0.5 + side * vz / d) * w; z += (-vz / d * 0.5 - side * vx / d) * w;
    }
    return [x, z];
  }
  // midden van het lichaam op de grond; wie ligt, ligt naast zijn voeten
  middle() { const k = this.alive ? 0 : 0.85 * (this.fallBack ? -1 : 1) * Math.sin(this.fall); return { x: this.x + Math.sin(this.yaw) * k, z: this.z + Math.cos(this.yaw) * k }; }

  _move(dx, dz) {
    const free = (x, z) => {
      if (!this.walkable(x, z)) return false;
      for (const o of this.level.zombies) if (o !== this && o.alive && o.root.visible && Math.abs(o.y - this.y) < 1) { const d = Math.hypot(x - o.x, z - o.z); if (d < 0.55 && d < Math.hypot(this.x - o.x, this.z - o.z)) return false; }
      return true;
    };
    let mx = this.x, mz = this.z;
    // staat hij al ergens in (net van zijn stoel, of door een schot opzij gezet), dan mag hij eruit stappen
    if (free(mx + dx, mz + dz) || !this.walkable(mx, mz)) { mx += dx; mz += dz; } else if (free(mx + dx, mz)) mx += dx; else if (free(mx, mz + dz)) mz += dz;
    const d = Math.hypot(mx - this.x, mz - this.z); this.x = mx; this.z = mz; return d;
  }

  // Klem? Dan stapt hij even opzij naar een vrije plek en probeert het opnieuw. Nooit ergens dwars doorheen.
  _sidestep() {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.283, r = 0.35 + Math.random() * 0.7, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
      if (this._clear(x, z)) { this.detour = { x, z, until: this.time + 2.5 }; return; }
    }
  }

  update(dt) {
    this._blood(dt);
    if (!this.root.visible) return;
    this.time += dt; this.t += dt;
    const { player } = this.level.engine, p = player.pos;
    const dx = p.x - this.x, dz = p.z - this.z, dist = Math.hypot(dx, dz);
    const K = this.kick; // klap van een schot: veer in het bovenlijf
    for (const [a, v] of [['p', 'vp'], ['y', 'vy'], ['r', 'vr']]) { K[v] += (-K[a] * 70 - K[v] * 9) * dt; K[a] = clamp(K[a] + K[v] * dt, -0.9, 0.9); }
    if (this.state === 'stagger' && this.reel > 1) K.vp += Math.sin(Math.PI * clamp(this.t / this.reel, 0, 1)) * 0.5 * 70 * dt; // voorovergebogen
    this.dip *= Math.exp(-dt * 3.2);
    let moved = 0, want = 0;
    if (this.state === 'dead') return this._pose(dt);
    if (this.knock > 0.02 && !this.seated) { this._move(this.knockDir.x * this.knock * dt, this.knockDir.z * this.knock * dt); this.knock *= Math.exp(-dt * 5); }
    const near = Math.abs(player._y - this.y) < 0.9;
    if (this.limp > 0 && this.state !== 'sit' && !this.sink) this.limp = Math.max(this.limp - dt * 3, this.state === 'rise' ? Math.min(this.limp, 1 - ease((this.t + 1.5) / 2.1)) : 0); // eerst komt het hoofd overeind, dan de rest
    if (this.state === 'rise') { this.sit = 1 - ease((this.t - 0.3) / 1.7); if (this.slump) this._outOfSeat(1); if (this.t > 2.1) { this.state = 'walk'; this.sit = 0; } }
    if (this.state === 'walk' && this.t > 0) {
      const g = this._goal(p) || this, [gx, gz] = g === this ? [Math.sin(this.yaw), Math.cos(this.yaw)] : g === p && dist < 1.2 ? [dx, dz] : this._avoid(g.x - this.x, g.z - this.z), turn = wrapA(Math.atan2(gx, gz) - this.yaw);
      this.yaw += clamp(turn, -1, 1) * Math.min(1, dt * 2.6);
      const lunge = g === p && near && dist < 1.7 ? 1.75 : 1;
      want = this.speed * lunge * (1 + 0.65 * clamp((dist - 3.5) / 4, 0, 1)) * // ver weg haast hij zich, dichtbij schuifelt hij
        clamp(1.25 - Math.abs(turn), 0.12, 1) * (0.72 + 0.28 * Math.sin(this.phase * Math.PI * 4 + 0.6));
      if (g.push && this.onBlocked && Math.hypot(g.x - this.x, g.z - this.z) < 0.45) { this.pushT = (this.pushT || 0) + dt; if (this.pushT > 0.7) { this.pushT = 0; this.onBlocked(this); } }
      if (dist < 0.62 && g === p || g === this) want = 0; // geen weg naar de speler: hij blijft staan
      if (dist < 0.85 && near && this._clear(p.x, p.z, 0.08) && Math.abs(turn) < 0.7) this._grab();
      this.groanT -= dt; if (this.groanT <= 0) { this.groanT = 3 + Math.random() * 4; this._say('groan', 1.15); }
    }
    // dwalen: langzaam van punt naar punt, met af en toe een poos stilstaan
    if (this.state === 'roam' && this.t > 0) {
      const g = this.roam[this.roamAt % this.roam.length], gx = g[0] - this.x, gz = g[1] - this.z;
      if (Math.hypot(gx, gz) < 0.3) { this.roamAt++; this.t = -2 - Math.random() * 4; }
      else { const turn = wrapA(Math.atan2(gx, gz) - this.yaw); this.yaw += clamp(turn, -0.8, 0.8) * Math.min(1, dt * 1.4); want = this.speed * 0.55 * clamp(1.1 - Math.abs(turn), 0.1, 1); }
      this.groanT -= dt; if (this.groanT <= 0) { this.groanT = 6 + Math.random() * 7; this._say('groan', 0.9); }
    }
    if (this.state === 'walk' && this.t <= 0) this.yaw += wrapA(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 2.2);
    if (this.state === 'stagger' && this.t > this.reel) { this.state = 'walk'; this.t = 0.01; }
    this.v += (want - this.v) * Math.min(1, dt * 5);
    if (this.v > 0.01 && this.state !== 'grab') {
      moved = this._move(Math.sin(this.yaw) * this.v * dt, Math.cos(this.yaw) * this.v * dt);
      this.blockedT = moved < this.v * dt * 0.3 ? this.blockedT + dt : 0;
      // heen en weer schuiven zonder verder te komen telt ook als klem
      if (this.time > (this.markT || 0)) { if (this.mark && this.state === 'walk' && this.time < this.markT + 0.3 && Math.hypot(this.x - this.mark.x, this.z - this.mark.z) < 0.18) this.blockedT = 2; this.mark = { x: this.x, z: this.z }; this.markT = this.time + 1.6; }
      if (this.blockedT > 1) { this.blockedT = -1.2; if (!this.onBlocked || !this.onBlocked(this)) this._sidestep(); }
      const was = this.phase; this.phase = (this.phase + moved / 0.86) % 1;
      if (was < 0.5 && this.phase >= 0.5) this._step(true); if (this.phase < was) this._step(false);
    }
    if (this.state === 'grab') this._grabbing(dt);
    if (this.sink) this._sinking(dt);
    else if (!this.alive) this.sit *= Math.exp(-dt * 5); // zittend geraakt: hij glijdt van zijn stoel
    this.y += (this.groundAt(this.x, this.z) - this.y) * Math.min(1, dt * 8);
    if (this.state === 'dying' && !this.sink) this._falling(dt);
    // armen komen omhoog als hij dichterbij komt
    const reach = this.state === 'grab' ? 1 : this.state === 'walk' ? clamp(1 - (dist - 1.2) / 2.6, 0.12, 1) : this.state === 'stagger' ? 0.15 : 0;
    this.reach += (reach - this.reach) * Math.min(1, dt * 2.5);
    this.alert += ((this.alive && this.state !== 'idle' && this.state !== 'sit' && this.state !== 'roam' ? 1 : 0) - this.alert) * Math.min(1, dt * 1.8);
    const hy = clamp(wrapA(Math.atan2(dx, dz) - this.yaw), -1.05, 1.05), hp = clamp(Math.atan2(player._y + 1.62 - this.y - 1.66 * this.root.scale.x, Math.max(dist, 0.5)), -0.5, 0.5);
    this.look.yaw += (hy * this.alert - this.look.yaw) * Math.min(1, dt * 3); this.look.pitch += (hp * this.alert - this.look.pitch) * Math.min(1, dt * 3);
    this.jawKick = Math.max(0, (this.jawKick || 0) - dt * 0.75);
    this._pose(dt);
  }

  _grab() {
    this.state = 'grab'; this.t = 0; const { player, renderer } = this.level.engine;
    this._say('scream', 2.2); vibrate([80, 40, 160, 40, 300]);
    player.frozen = true;
    player.turnTo(Math.atan2(-(this.x - player.pos.x), -(this.z - player.pos.z)), 0.02, 0.32);
    this._glitch = renderer.grainPass;
  }
  _grabbing(dt) {
    const { player } = this.level.engine, dx = player.pos.x - this.x, dz = player.pos.z - this.z, d = Math.hypot(dx, dz);
    this.yaw += wrapA(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 7);
    if (d > 0.52) { this.x += dx / d * dt * 0.7; this.z += dz / d * dt * 0.7; }
    if (this.t > 0.32) { player.pitch = 0.03 + Math.sin(this.time * 37) * 0.02; player.yaw += Math.sin(this.time * 31) * 0.012; }
    if (this._glitch) this._glitch.uniforms.uGlitch.value = Math.random() < 0.4 ? 0.55 * Math.min(1, this.t) : 0.06;
    if (this.t > 1.15 && !this._caught) { this._caught = true; if (this._glitch) this._glitch.uniforms.uGlitch.value = 0; if (this.onCatch) this.onCatch(this); this._caught = false; }
  }

  // Neergeschoten in of vlak voor zijn stoel: hij zakt erin terug en blijft hangen zoals hij zat
  _sinking(dt) {
    const k = Math.min(1, dt * 5);
    this._outOfSeat(k); this.yaw += wrapA(this.home.yaw - this.yaw) * k;
    this.sit = Math.min(1, this.sit + dt * 2.2); this.limp = Math.min(1, this.limp + dt * 1.6);
    if (this.sit === 1 && !this._thud) { this._thud = true; this._say('thud', 1.6); }
    if (this.sit === 1 && this.limp === 1 && this.t > 1.4) { this.state = 'dead'; this._thud = false; this.kick.vp = 0; }
  }

  _falling(dt) {
    this.buckle = ease(this.t / 0.42);
    this.yaw += wrapA(this.fallYaw - this.yaw) * Math.min(1, dt * 5);
    if (this.t > 0.16) {
      this.fallV += (1.2 + 7.5 * Math.sin(Math.max(this.fall, 0.12))) * dt; this.fall += this.fallV * dt;
      if (this.fall >= Math.PI / 2) { this.fall = Math.PI / 2; if (this.fallV > 1) { if (!this._thud) { this._thud = true; this._say('thud', 2.4); vibrate(40); } this.fallV *= -0.13; } else { this.state = 'dead'; this._thud = false; this.kick.vp = 0; } }
    }
  }

  // ---- houding ----
  _rot(n, x, y, z) { this.bones[n].quaternion.setFromEuler(_e.set(x, y, z, 'YXZ')); }
  // richt een bot (en zijn vervolg) naar twee gewenste richtingen, uitgedrukt in de ruimte van de ouder
  _limb(a, b, d1, d2) {
    this.bones[a].quaternion.setFromUnitVectors(this.dir[a], d1.normalize());
    _q.copy(this.bones[a].quaternion).invert();
    this.bones[b].quaternion.setFromUnitVectors(this.dir[b], d2.normalize()).premultiply(_q);
  }

  // Iets met twee handen vasthouden: hold = { object, k, L: { at, dir, curl }, R: … }. at = plek van de pols en
  // dir = richting van de vingers, allebei in de maten van het voorwerp; k = 0…1, hoe vast hij het heeft.
  _holdArm(S, sg, u, l) {
    const { object, k } = this.hold, clav = this.bones['clav' + S], t = this._h1 ||= V(), d = this._h2 ||= V(), pole = this._h3 ||= V();
    clav.updateWorldMatrix(false, false);
    clav.worldToLocal(object.localToWorld(t.fromArray(this.hold[S].at))).sub(this.rest['arm' + S]);
    const a = this.rest['fore' + S].length(), b = this.rest['hand' + S].length(), D = clamp(t.length(), 0.12, a + b - 0.004);
    d.copy(t).normalize();
    const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1);
    pole.set(sg * 0.75, -1, -0.15); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const e = d.clone().multiplyScalar(ca * a).addScaledVector(pole, Math.sqrt(1 - ca * ca) * a), w = d.multiplyScalar(D).sub(e).normalize();
    u.normalize().lerp(e.normalize(), k); l.normalize().lerp(w, k);
    return true;
  }
  _holdHand(S, sg) {
    const { object, k } = this.hold, h = this.hold[S], hand = this.bones['hand' + S], fore = this.bones['fore' + S], d = this._h1;
    fore.updateWorldMatrix(true, false);
    const q = object.getWorldQuaternion(this._hq ||= new THREE.Quaternion()).premultiply(fore.getWorldQuaternion(_q).invert());
    d.fromArray(h.dir).applyQuaternion(q).normalize();
    hand.quaternion.slerp(_q.setFromUnitVectors(_c.copy(this.rest['fing' + S]).normalize(), d).multiply(_q2.setFromAxisAngle(_c, h.twist || 0)), k);
    this.bones['fing' + S].quaternion.slerp(_q.setFromAxisAngle(_d.set(sg * 0.3, 0, -sg).normalize(), h.curl), k);
  }

  _pose(dt) {
    const B = this.bones, T = this.time, w = Math.PI * 2, ph = this.phase, K = this.kick, sit = this.sit;
    const go = clamp(this.v / 0.5, 0, 1), dead = this.alive ? 0 : 1, lie = this.fall / (Math.PI / 2), side = this.fallBack ? 1 : -1;
    this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.yaw;
    // omvallen om de hielen (achterover) of tenen (voorover)
    const s = Math.sin(this.fall), c = Math.cos(this.fall);
    this.tip.rotation.x = -side * this.fall; this.tip.position.set(0, s * (this.fallBack ? 0.17 : 0.16) + (1 - c) * 0.0, 0);

    // voeten: stand (blijft liggen) en zwaai; het linkerbeen sleept
    const stride = 0.43, foot = (S) => {
      const q = (ph + (S === 'L' ? 0.5 : 0)) % 1, st = S === 'L' ? 0.6 : 0.56, drag = S === 'L';
      let z, y = 0, pitch = 0;
      if (q < st) z = stride * 0.5 - stride * 2 * q * 0.5 / st * 1; else { const k = (q - st) / (1 - st); z = -stride * 0.5 + stride * ease(k); y = Math.sin(Math.PI * k) * (drag ? 0.028 : 0.085); pitch = Math.sin(Math.PI * k) * (drag ? 0.45 : 0.25) * (1 - k); }
      return { z: z * go + (S === 'L' ? -0.05 : 0.05) * (1 - go), y: y * go, pitch: pitch * go };
    };
    const fL = foot('L'), fR = foot('R');
    const sway = Math.sin(ph * w) * go, limp_ = this.limp, live = 1 - limp_, breathe = Math.sin(T * 1.7) * live, slow = Math.sin(T * 0.63) * live;
    // bekken: zakt door bij stappen, helt naar het standbeen
    const drop = 0.028 + 0.018 * Math.cos(ph * w * 2) * go + this.buckle * 0.34 * (1 - lie * 0.95) + this.dip * 0.16 * (1 - lie) + sit * (this.hipH - this.seat - 0.1);
    const hx = sway * 0.035 + slow * 0.012 * (1 - go), hz = -0.02 * go + this.buckle * (1 - lie) * 0.05 * -side;
    B.hips.position.set(hx, this.hipH - drop, hz);
    const hp = 0.05 * go - limp_ * 0.48 + sit * -0.12 + lie * 0.04 * side, hy = Math.cos(ph * w) * 0.13 * go, hr = sway * 0.055 + (this.twist || 0) * lie * 0.25;
    this._rot('hips', hp, hy, hr);
    const lean = 0.10 + 0.07 * go + 0.06 * this.reach + sit * 0.22 * live - limp_ * 0.12 + (this.slump ? 0.5 * Math.sin(Math.PI * sit) : 0), lk = 1 - lie;
    const limp = dead * (1 - lie) * this.buckle;
    this._rot('spine', (lean * 0.6) * lk + K.p * 0.35 - limp * 0.3 * side + sit * 0.05, -hy * 0.7 + K.y * 0.3, -hr * 1.1 + 0.03 * slow + K.r * 0.3);
    this._rot('chest', (lean * 0.5 + breathe * 0.012) * lk + K.p * 0.6 - limp * 0.35 * side + lie * 0.03, -hy * 0.6 + 0.10 * this.reach + K.y * 0.6 + this.look.yaw * 0.2 * lk, 0.05 * lk + slow * 0.02 + K.r * 0.4);
    // hoofd: scheef, kijkt naar de speler, schokt af en toe
    const tw = Math.max(0, Math.sin(T * 0.9) * Math.sin(T * 2.3) - 0.72) * 3.2 * live;
    const flop = dead * this.buckle, ny = this.look.yaw * 0.75 * (1 - flop), np = (-this.look.pitch - (lean + hp) * 0.72) * live - limp_ * 0.30;
    this._rot('neck', np * 0.45 * (1 - flop) - K.p * 0.35 - flop * 0.35 * side * (1 - lie * 0.6), ny * 0.45, (0.05 + 0.03 * slow + limp_ * 0.16) * (1 - flop) - K.r * 0.3);
    this._rot('head', np * 0.55 * (1 - flop) - K.p * 0.5 - flop * 0.25 * side * (1 - lie * 0.5) + tw * 0.05, ny * 0.55 + tw * 0.12 + flop * lie * (0.75 + (this.twist || 0)) * (this.fallBack ? 1 : 1.6), (0.12 + 0.05 * Math.sin(T * 0.8) * live + tw * 0.1 + limp_ * 0.16) * (1 - flop) - K.r * 0.4 + flop * 0.15);
    // kaak: het model staat met open mond; hij klapt dicht en open
    const open = clamp(0.25 + limp_ * 0.75 + 0.2 * live * Math.sin(T * 2.1) * Math.sin(T * 1.3) + 1.1 * (this.jawKick || 0) + (this.state === 'grab' ? 0.35 + 0.35 * Math.sin(T * 19) : 0) + dead * 0.35, 0, 1.5);
    this._rot('jaw', lerp(-0.16, 0.10, open), 0, 0);

    // benen: bekend waar heup en voet zijn, knie volgt daaruit
    const Hq = _q2.copy(B.hips.quaternion), Hi = this._hi ||= new THREE.Quaternion(); Hi.copy(Hq).invert();
    for (const [S, f, sg] of [['L', fL, 1], ['R', fR, -1]]) {
      const hip = _a.copy(this.rest['thigh' + S]).applyQuaternion(Hq).add(B.hips.position);
      const spread = 0.105 + lie * 0.09 + sit * 0.05 + limp_ * 0.03;
      const fx = sg * spread, fz = f.z + sit * (this.slump ? OUT : 0.40) + limp_ * (sg > 0 ? 0.12 : 0.04) + this.buckle * (1 - lie) * 0.02 + lie * (sg > 0 ? 0.03 : 0.10) * side, fy = this.ankle + f.y + lie * (sg > 0 ? 0.0 : 0.06);
      const d = _b.set(fx - hip.x, fy - hip.y, fz - hip.z), a = this.len.thigh, b = this.len.shin, D = clamp(d.length(), 0.25, a + b - 0.004); d.normalize();
      const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca);
      const pole = _c.set(sg * (0.16 + 0.12 * this.buckle), 0, 1).applyQuaternion(_q.setFromEuler(_e.set(0, hy * 0.4, 0))); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const th = d.clone().multiplyScalar(ca).addScaledVector(pole, sa), knee = th.clone().multiplyScalar(a), sh = d.clone().multiplyScalar(D).sub(knee);
      this._limb('thigh' + S, 'shin' + S, th.applyQuaternion(Hi), sh.applyQuaternion(Hi));
      // voet vlak op de grond, tenen iets naar buiten
      _q.copy(Hq).multiply(B['thigh' + S].quaternion).multiply(B['shin' + S].quaternion).invert();
      B['foot' + S].quaternion.setFromEuler(_e.set(f.pitch + lie * (this.fallBack ? 0.45 : 0.9), sg * (0.16 + lie * 0.6), 0, 'YXZ')).premultiply(_q);
    }

    // armen: rechts grijpt naar voren, links hangt en komt pas dichtbij mee omhoog
    const r = this.reach, gr = this.state === 'grab' ? ease(this.t / 0.3) : 0, sh = Math.sin(ph * w) * go, tr = Math.sin(T * 7.3) * 0.02 * r;
    const mixV = (out, hang, up, k) => out.fromArray(hang).lerp(_d.fromArray(up), k);
    const kR = clamp(r * 1.15, 0, 1), kL = clamp(r * 1.5 - 0.55, 0, 1), flail = dead * (1 - lie * 0.4) * this.buckle;
    const set = (S, sg, k, sw) => {
      const u = this._u ||= V(), l = this._l ||= V();
      mixV(u, [sg * 0.30, -1, 0.10 + sw * 0.16], [sg * (0.24 - 0.1 * gr), -0.42 + 0.35 * gr + tr, 0.95], k);
      mixV(l, [sg * 0.10, -1, 0.42 + sw * 0.18], [-sg * (0.06 + 0.1 * gr), 0.10 + 0.16 * gr + tr, 1], k);
      if (sit > 0) { u.lerp(_d.set(sg * (this.slump ? 0.12 : 0.25), -0.9, 0.45), sit); l.lerp(_d.set(-sg * (this.slump ? 0.3 : 0.1), this.slump ? -0.1 : -0.25, 1), sit); }
      if (limp_ > 0) { u.lerp(_d.set(sg * 0.42, -0.95, 0.12), limp_); l.lerp(_d.set(sg * 0.30, S === 'R' ? -0.52 : -0.58, 0.78), limp_); } // armen slap over de leuningen
      if (dead) { const sp = S === 'L' ? 1 : 0.62; u.lerp(_d.set(sg * (0.9 * sp + 0.3), -0.55 + 0.4 * flail, side * (0.10 + 0.6 * flail)), this.buckle); l.lerp(_d.set(sg * (0.75 * sp), -0.35 + (S === 'R' ? 0.9 : 0) * lie, side * 0.02 + 0.35 * (1 - lie)), this.buckle); }
      this._rot('clav' + S, 0, -sg * 0.10 * k, sg * (0.03 + 0.05 * k));
      const held = this.hold && this.hold.k > 0.001 && !dead && this._holdArm(S, sg, u, l);
      this._limb('arm' + S, 'fore' + S, u, l);
      // hand: hangt slap, of de vingers gestrekt naar de speler
      this._rot('hand' + S, lerp(0.10, -0.25, k) + dead * lie * 0.2, 0, sg * lerp(-0.25, 0.30, k) + Math.sin(T * 1.1 + sg) * 0.05 * live + limp_ * 0.1);
      const cl = (0.10 + 0.10 * Math.sin(T * 2.7 + sg * 2) * live) * (1 - k * 0.5) - 0.30 * k + 0.5 * gr * Math.max(0, Math.sin(this.t * 5 - 1));
      this.bones['fing' + S].quaternion.setFromAxisAngle(_d.set(sg * 0.3, 0, -sg).normalize(), cl * 0.9);
      if (held) this._holdHand(S, sg);
    };
    if (this.hold && this.hold.k > 0.001) this.root.updateWorldMatrix(true, true); // de armen hebben de plek van het voorwerp nodig
    set('L', 1, kL, sh); set('R', -1, kR, -sh);

    // dreadlocks: slingeren na op de beweging van het hoofd
    if (B.hairL) {
      this.root.updateWorldMatrix(true, true);
      const h = B.head.getWorldPosition(_a), v = this._hv ||= V(); if (dt > 0 && this._head.lengthSq()) v.subVectors(h, this._head).divideScalar(dt).clampScalar(-3, 3); else v.set(0, 0, 0);
      this._head.copy(h); const q = B.head.getWorldQuaternion(_q).invert(), dn = _b.set(-v.x * 0.35, -1, -v.z * 0.35).applyQuaternion(q);
      for (const k of ['L', 'R', 'B']) {
        const H = this.hair[k], lim = lie > 0.4 ? 0.9 : 0.42, tx = clamp(Math.atan2(dn.z, Math.max(0.25, -dn.y)), -lim, lim), tz = clamp(Math.atan2(dn.x, Math.max(0.25, -dn.y)), -lim, lim);
        H.vx += ((tx - H.x) * 60 - H.vx * 6) * dt; H.vz += ((tz - H.z) * 60 - H.vz * 6) * dt; H.x = clamp(H.x + H.vx * dt, -1, 1); H.z = clamp(H.z + H.vz * dt, -1, 1);
        // haar op de rug kan niet door de rug heen
        this._rot('hair' + k, k === 'B' ? Math.max(-0.05, -H.x) : -H.x, 0, H.z);
      }
    }
    this.root.updateWorldMatrix(true, true);
  }
}
