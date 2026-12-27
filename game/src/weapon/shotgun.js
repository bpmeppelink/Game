import * as THREE from 'three';
import { giRaycast } from '../engine/gi.js';
import { showMessage, vibrate } from '../engine/ui.js';
import { loadVoices } from '../engine/zombie.js';
import { gunMaterials, shotgunModel, shellModel, hold, MUZZLE, PORT, GATE } from './model.js';
import { gunLights, gunBox } from './material.js';
import { rightHand, leftHand, handAt } from './poses.js';
import { Impacts } from './impacts.js';
import { GunHud } from './hud.js';
import { shotgunSounds } from './sounds.js';
import { Heft } from './heft.js';

// Het hagelgeweer in de handen van de speler: vasthouden, schieten, herladen.
//
// Iets raakbaars maken: zet een object in level.targets met
//   raycast(origin, dir, maxDist) -> null of { distance, point, normal, part }   (part: 'head', 'torso', ...)
//   hit({ point, dir, part, distance, pellets })                                (één keer per schot)
// en userData.noHit = true op de meshes, zodat er geen kogelgaten op komen.

const MAX = 3, PELLETS = 9, SPREAD = 0.055, PAUSE = 0.42, INSERT = 0.72, RACK = 0.6; // tempo van de opname
const { smoothstep, clamp, lerp } = THREE.MathUtils;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rnd = (a) => (Math.random() * 2 - 1) * a;

// standen in cameraruimte: plaats van de kast, daarna kantelen (op/neer, opzij draaien, rollen)
const HIP = [0.165, -0.125, -0.66, 0.12, 0.17, 0];
const LOAD = [0.075, -0.045, -0.5, 0.3, 0.5, -1.35]; // op zijn kant, laadopening naar je toe
const SHOW = [0.04, -0.12, -0.56, 0.2, 0.34, 0.55]; // rechterkant boven, grendel naar achteren
const DOWN = [0.18, -0.7, -0.5, -0.6, 0.2, 0];
// waar de ellebogen hangen (cameraruimte); de onderarmen wijzen daar steeds naartoe
const ELBOW_L = [-0.085, -0.37, -0.45], ELBOW_R = [0.4, -0.38, -0.2];
const ELBOW_PULL = [0.42, -0.46, -0.12]; // rechts, aan de grendel
const ELBOW_LOAD = [-0.3, -0.4, -0.16]; // links, tijdens het laden: elleboog opzij en naar achteren
// de patronen zitten in een zak op je linkerheup, net buiten beeld (cameraruimte)
const POUCH = handAt(-1, [0.35, -0.8, -0.5], [0.75, 0.1, -0.6], [-0.12, -0.42, -0.34]);

// Een hand onderweg: plek (p), draaiing (q) en vingerstand (w)
const spotOf = ({ p, q }, w) => ({ p: p.clone(), q: q.clone(), w: [...w] });
const BOW_L = new THREE.Vector3(-0.02, -0.05, -0.03), BOW_R = new THREE.Vector3(0, -0.01, 0.05);
function between(out, a, b, k, bow) {
  out.p.lerpVectors(a.p, b.p, k); if (bow) out.p.addScaledVector(bow, Math.sin(Math.PI * k)); // met een boogje
  out.q.slerpQuaternions(a.q, b.q, k); for (let i = 0; i < out.w.length; i++) out.w[i] = lerp(a.w[i], b.w[i], k);
}

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) { g.save(); g.rotate(i * 2.4 + 0.3); const l = 30 + (i * 37) % 32, gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(255,215,150,0.9)'); gr.addColorStop(1, 'rgba(255,110,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.lineTo(l, 0); g.lineTo(0, 7); g.fill(); g.restore(); }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 46); gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.35, 'rgba(255,190,100,0.6)'); gr.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Shotgun {
  constructor(level) {
    this.level = level;
    const { camera, scene, input } = level.engine;
    const M = this.M = gunMaterials();
    for (const m of Object.values(M)) m.envMap = level.env;
    this.rig = new THREE.Group(); this.rig.rotation.order = 'YXZ'; this.rig.visible = false;
    this.gun = shotgunModel(M); this.gun.rotation.y = Math.PI / 2; // x van het wapen = vooruit
    this.rig.add(this.gun); camera.add(this.rig);
    this.right = rightHand(M, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(SHOW[3], SHOW[4], SHOW[5], 'YXZ')).setPosition(SHOW[0], SHOW[1], SHOW[2]).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); this.left = leftHand(M); this.shell = shellModel(M); this.shell.visible = false; this.shell.matrixAutoUpdate = false;
    this.gun.add(this.right, this.left, this.shell);
    this._handSpots();
    const fm = new THREE.MeshBasicMaterial({ map: flashTexture(), color: new THREE.Color(2.6, 1.8, 1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide });
    this.flash = hold(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm)); this.flash.position.x = MUZZLE + 0.03; this.flash.rotation.y = -Math.PI / 2; this.flash.renderOrder = 5; this.flash.visible = false;
    this.gun.add(this.flash);
    // uitgeworpen hulzen (blijven even liggen)
    this.hulls = Array.from({ length: 5 }, () => { const o = shellModel(M); o.visible = false; scene.add(o); return { o, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 99 }; });
    this.impacts = new Impacts(scene, level.env);
    this.hud = new GunHud(input, MAX, () => this.fire(), () => this.reload());
    this.ammo = MAX; this.reserve = 0; // in het wapen, en los bij je (op te rapen, zie levels/level1/shells.js)
    this.hud.ammo(MAX, 0);
    this.heft = new Heft(DOWN); this.active = false; this.t = 0;
    this.cool = 0; this.kick = 0; this.kickV = 0; this._v = new THREE.Vector3(); this._e = new THREE.Vector3(); this._sd = 0; this._last = null; this.lit = 0; this.boltT = 1; this.near = 0;
    this.state = 'idle'; this.sT = 0; this._yaw = 0; this._pitch = 0;
  }

  // na het bouwen van het level
  ready() {
    const { renderer, camera } = this.level.engine;
    this.impacts.register();
    camera.updateMatrixWorld();
    this.impacts.shoot(renderer.renderer, camera, [], [], 0); // proefmeting, zodat het eerste schot niet hapert
  }

  start() {
    this.active = true; this.rig.visible = true;
    this._yaw = this.level.engine.player.yaw; this._pitch = this.level.engine.player.pitch;
    this._set('show');
    const a = this.level.engine.audio;
    shotgunSounds(a).then((s) => { this.snd = s; });
  }

  _set(s) {
    for (const [a, b] of [[this.L0, this.L], [this.R0, this.R]]) between(a, b, b, 0); // vanaf waar de handen nu zijn
    this.state = s; this.sT = 0; this._cue = 0; this._click = false;
  }

  _play(name, vol = 1, rate = 1, delay = 0) {
    const a = this.level.engine.audio; if (!a || !this.snd?.[name]) return null;
    const s = a.ctx.createBufferSource(), g = a.ctx.createGain(); s.buffer = this.snd[name]; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = vol;
    s.connect(g).connect(a.listener.getInput()); s.start(a.ctx.currentTime + delay); return s;
  }

  // tijdens het einde (camera boven het bedje) heb je het wapen niet in handen
  get allowed() { const e = this.level.ending; return this.active && !(e && ['reveal', 'laugh', 'blink', 'black'].includes(e.phase)); }

  reload() {
    if (!this.allowed || this.ammo >= MAX || !this.reserve || this.state !== 'idle') return;
    this.empty = this.ammo === 0; this._set('lift');
  }

  fire() {
    if (!this.allowed || this.cool > 0) return;
    if (this.state === 'lift' || this.state === 'insert') { if (this.ammo > 0) { if (!this._cue) this._load?.stop(); this._set('lower'); } return; } // herladen afbreken
    if (this.state !== 'idle') return;
    if (this.ammo <= 0 && !this.reserve) return this._shove();
    if (this.ammo <= 0) { this._play('dry', 0.5); this.cool = 0.25; this.reload(); return; }
    this.ammo--; this.hud.ammo(this.ammo, this.reserve);
    this.cool = PAUSE; this.lit = 1; this.boltT = 0; this.kickV += 2.1;
    this.heft.push(rnd(0.15), 0.55, 2.6, 5.2, rnd(0.9) - 0.4, rnd(1.6)); // de kolf stoot terug, de loop slaat omhoog
    const { camera, renderer, player } = this.level.engine;
    this._play('shot', 1.15);
    vibrate([70, 20, 40]);
    this.flash.rotation.x = Math.random() * 6.28; this.flash.scale.setScalar(0.42 + Math.random() * 0.14);

    // korrels: een ronde zwerm rond het mikpunt
    camera.updateMatrixWorld();
    const origin = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), dirs = [], hits = new Map();
    for (let i = 0; i < PELLETS; i++) {
      const a = i * 2.4 + Math.random(), r = SPREAD * Math.sqrt((i + 0.4) / PELLETS) * (0.75 + Math.random() * 0.25);
      dirs.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1).transformDirection(camera.matrixWorld));
    }
    // eerst de levende doelen; muren en dichte deuren ervoor houden de korrels tegen
    const targets = this.level.targets || [], free = dirs.filter((d) => {
      if (!targets.length) return true;
      let wall = giRaycast(origin, d, 40) + 0.25;
      for (const q of this._doors()) { const h = new THREE.Raycaster(origin, d, 0, wall).intersectObjects(q.meshes, false)[0]; if (h) wall = Math.min(wall, h.distance); }
      let best = null, who = null;
      for (const t of targets) { const h = t.raycast(origin, d, best ? best.distance : wall); if (h && h.distance < (best ? best.distance : wall)) { best = h; who = t; } }
      if (!who) return true;
      const e = hits.get(who), head = best.part === 'head';
      if (!e) hits.set(who, { ...best, dir: d, pellets: 1 });
      else { const n = e.pellets + 1; if ((head && e.part !== 'head') || (head === (e.part === 'head') && best.distance < e.distance)) Object.assign(e, best, { dir: d }); e.pellets = n; }
      return false;
    });
    for (const [t, h] of hits) t.hit({ point: h.point, dir: h.dir, part: h.part, bone: h.bone, distance: h.distance, pellets: h.pellets });
    const light = 0.05 + Math.min(0.35, player.flashlight.intensity * 0.006);
    // rode nevel waar een lichaam geraakt is
    for (const h of hits.values()) for (let i = 0; i < Math.min(4, h.pellets); i++) this.impacts.puff(h.point.clone(), h.dir.clone().multiplyScalar(-0.5).add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.9, (Math.random() - 0.5) * 1.6)), 0.05, 0.2 + Math.random() * 0.16, 0.35 + Math.random() * 0.35, [light * 0.9, light * 0.05, light * 0.04, 0.6], -0.8);
    if (free.length) this.impacts.shoot(renderer.renderer, camera, free, this._doors(), light);

    // kruitdamp uit de loop
    const muzzle = this._muzzle(), f = dirs[0];
    for (let i = 0; i < 6; i++) this.impacts.puff(muzzle.clone().addScaledVector(f, 0.05 + i * 0.07), f.clone().multiplyScalar(0.6 + i * 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.25, (Math.random() - 0.5) * 0.3)), 0.06, 0.45 + Math.random() * 0.4, 1 + Math.random() * 1.2, [light, light * 0.97, light * 0.93, 0.16], 0.08);
    this._eject();
  }

  _doors() {
    const l = this.level, d = l.apt ? l.apt.doors.map((q) => ({ pivot: q.pivot, meshes: q.meshes })) : [];
    d.push({ pivot: l.door, meshes: l.doorMeshes }); return d;
  }
  _muzzle() { return this.gun.localToWorld(new THREE.Vector3(MUZZLE, 0, 0)); }

  _eject() {
    const h = this.hulls[this._h = ((this._h ?? -1) + 1) % this.hulls.length];
    this.gun.localToWorld(h.o.position.copy(PORT)); this.gun.getWorldQuaternion(h.o.quaternion);
    const q = this.level.engine.camera.quaternion;
    h.v.set(1.5 + Math.random() * 0.6, 1.5 + Math.random() * 0.5, 0.35 + Math.random() * 0.4).applyQuaternion(q);
    h.w.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 30, 14 + Math.random() * 10); h.t = 0; h.rest = false; h.o.visible = true;
  }

  _hulls(dt) {
    const p = this.level.engine.player;
    for (const h of this.hulls) {
      if (!h.o.visible || h.rest) continue;
      h.t += dt; h.v.y -= 9.8 * dt;
      const floor = p.groundAt(h.o.position.x, h.o.position.z) + 0.012;
      // muur geraakt: terugkaatsen
      const l = Math.hypot(h.v.x, h.v.z); if (l > 0.2 && h.t < 1 && giRaycast(h.o.position, new THREE.Vector3(h.v.x / l, 0, h.v.z / l), 0.3) < 0.28) { h.v.x *= -0.3; h.v.z *= -0.3; }
      h.o.position.addScaledVector(h.v, dt);
      h.o.rotateX(h.w.x * dt); h.o.rotateZ(h.w.z * dt);
      if (h.o.position.y < floor && h.v.y < 0) {
        h.o.position.y = floor; if (!h.hitFloor || h.v.y < -1.5) this._play('hull', 0.22);
        h.hitFloor = true; h.v.y *= -0.32; h.v.x *= 0.5; h.v.z *= 0.5; h.w.multiplyScalar(0.4);
        if (Math.abs(h.v.y) < 0.5) { h.rest = true; h.hitFloor = false; h.o.rotation.set(0, Math.random() * 6.28, 0); }
      }
    }
  }

  // Vaste plekken waar de handen tijdens het herladen langs gaan (ruimte van het wapen)
  _handSpots() {
    const K = this.left.keys, R = this.right.keys, at = (x, y, tilt) => {
      const m = new THREE.Matrix4().makeRotationZ(tilt).setPosition(GATE.x + x, GATE.y + y, GATE.z).multiply(K.pinch), o = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
      m.decompose(o.p, o.q, new THREE.Vector3()); return o;
    };
    this.spots = {
      fore: spotOf(K.fore, [1, 0, 0, 0]), under: spotOf({ p: K.fore.p.clone().add(new THREE.Vector3(-0.02, -0.06, -0.03)), q: K.fore.q }, [0.2, 0, 0, 0.8]),
      wait: spotOf(at(-0.095, -0.052, 0.55), [0, 1, 0, 0]), nose: spotOf(at(-0.064, -0.02, 0.42), [0, 1, 0, 0]), in: spotOf(at(-0.042, 0.004, 0.22), [0, 0.25, 0.75, 0]),
      grip: spotOf(R.grip, [1, 0, 0]), hook: spotOf(R.hook, [0, 1, 0]), near: spotOf({ p: R.hook.p.clone().add(new THREE.Vector3(0.02, 0.01, 0.045)), q: R.hook.q }, [0, 0.4, 0.6]),
    };
    this.L = spotOf(K.fore, [1, 0, 0, 0]); this.L0 = spotOf(K.fore, [1, 0, 0, 0]); this.R = spotOf(R.grip, [1, 0, 0]); this.R0 = spotOf(R.grip, [1, 0, 0]);
    this.pouch = spotOf(K.fore, [0, 1, 0, 0]); this.tmp = spotOf(K.fore, [0, 0, 0, 1]);
  }

  // Zet de handen en de patroon neer. slide: hoe ver de patroon al uit de vingers het wapen in schuift
  _place(slide) {
    for (const [h, o] of [[this.left, this.L], [this.right, this.R]]) { h.position.copy(o.p); h.quaternion.copy(o.q); h.shape(o.w); }
    if (!this.shell.visible) return;
    this.left.updateMatrix(); const m = this.shell.matrix.multiplyMatrices(this.left.matrix, this.left.shellIn); m.elements[12] += slide; m.elements[13] += slide * 0.75; this.shell.matrixWorldNeedsUpdate = true;
  }

  // Patronen opgeraapt
  give(n) {
    this.reserve += n; this.hud.ammo(this.ammo, this.reserve); this._play('pick', 0.9);
    vibrate(25); showMessage(`${n} patronen gevonden`, 2.5);
  }

  // Helemaal geen patronen meer: een stoot met het wapen duwt een zombie weg, zodat je erlangs kunt
  _shove() {
    this.cool = 0.9; this.heft.push(-0.5, 0.25, -3.4, -1.2, 1.6, 1.4); this._play('hull', 0.4, 0.6);
    if (!this._told) { this._told = true; showMessage('Geen patronen meer\nDuw een zombie weg met de schietknop', 5); }
    const { player, audio } = this.level.engine, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    for (const z of this.level.zombies || []) {
      const dx = z.x - player.pos.x, dz = z.z - player.pos.z, d = Math.hypot(dx, dz);
      if (!z.alive || !z.root.visible || d > 1.6 || Math.abs(z.y - player._y) > 0.9 || (dx * fx + dz * fz) / (d || 1) < 0.35 || !z._clear(player.pos.x, player.pos.z, 0.05)) continue;
      z.shove(dx / d, dz / d); this.kickV += 0.9; vibrate([40, 20, 30]);
      if (audio) loadVoices(audio).then((v) => audio.oneShot(v.thud, new THREE.Vector3(z.x, z.y + 1.2, z.z), 1.6, 2, 1.3));
    }
  }

  // Rechterhand naar de grendel, overhalen, loslaten en terug naar de greep. t loopt vanaf het loslaten van de greep
  _pull(t) {
    const S = this.spots, R = this.R;
    if (t < 0) between(R, this.R0, S.grip, smoothstep(t + 0.3, 0, 0.3));
    else if (t < 0.2) between(R, S.grip, S.near, smoothstep(t, 0, 0.2), BOW_R);
    else if (t < 0.3) between(R, S.near, S.hook, smoothstep(t, 0.2, 0.3));
    else if (t < 0.62) { between(R, S.hook, S.hook, 0); R.p.x -= 0.036 * this._slide(); }
    else { const k = smoothstep(t, 0.62, 0.92); between(R, S.hook, S.grip, k, BOW_R); R.p.x -= 0.036 * (1 - k); }
    if (t > 0.3 && !this._cue) { this._cue = 1; this._play('rack', 0.6); this.rack = 0; this.heft.push(0.08, 0, 0.7, -0.5, 0.3, 0.6); }
    if (t > 0.64 && this._cue === 1) { this._cue = 2; this.heft.push(0, 0.1, -0.8, -0.9, 0, 0.3); vibrate(18); } // de grendel slaat naar voren
  }
  _slide() { const r = this.rack; return r === undefined ? 0 : smoothstep(r, 0, 0.25) * (1 - smoothstep(r, 0.52, 0.6)); }

  _reloading(dt) {
    this.sT += dt; const t = this.sT, S = this.spots, L = this.L, L0 = this.L0; let to = HIP, stiff = 1, slide = 0;
    if (this.state !== 'idle') { // de zak hangt aan je lichaam, niet aan het wapen
      this.rig.updateMatrix(); this.gun.updateMatrix();
      const m = (this._m ||= new THREE.Matrix4()).multiplyMatrices(this.rig.matrix, this.gun.matrix).invert().multiply(POUCH); m.decompose(this.pouch.p, this.pouch.q, this._e);
    }
    this.shell.visible = false; this.dip = 0;
    switch (this.state) {
      case 'show': // aan het begin: wapen omhoog, doorladen, in de aanslag
        to = t < 1.65 ? SHOW : HIP; stiff = 0.62; this._pull(t - 0.7);
        if (t > 2.1) this._set('idle'); break;
      case 'lift': // hand laat het voorhout los en gaat naar de zak, het wapen kantelt
        to = LOAD; stiff = 0.85;
        if (t < 0.1) between(L, L0, S.under, smoothstep(t, 0, 0.1)); else { this.pouch.w = [0, 0, 0, 1]; between(L, S.under, this.pouch, smoothstep(t, 0.1, 0.38), BOW_L); }
        if (t > 0.38) this._set('insert'); break;
      case 'insert': {
        to = LOAD; this.pouch.w = [0, 1, 0, 0];
        const k = t / INSERT;
        if (k < 0.12) between(L, L0, this.pouch, smoothstep(k, 0, 0.12)); // patroon pakken
        else if (k < 0.4) between(L, this.pouch, S.wait, 1 - (1 - (k - 0.12) / 0.28) ** 2.2, BOW_L);
        else if (k < 0.48) between(L, S.wait, S.nose, smoothstep(k, 0.4, 0.48));
        else if (k < 0.62) between(L, S.nose, S.in, smoothstep(k, 0.48, 0.62));
        else if (k < 0.7 || this._last1()) between(L, S.in, S.in, 0);
        else { this.pouch.w = [0, 0.5, 0, 0.5]; between(L, S.in, this.pouch, smoothstep(k, 0.7, 1.02)); }
        slide = 0.034 * smoothstep(k, 0.5, 0.62); this.shell.visible = k > 0.1 && k < 0.64;
        this.dip = smoothstep(k, 0.3, 0.55) * (1 - smoothstep(k, 0.62, 0.9)); // het wapen komt de hand tegemoet
        if (k > 0.375 && !this._click) { this._click = true; this._load = this._play('insert', 0.65); } // de harde klik valt als de patroon erin schiet
        if (k > 0.6 && !this._cue) { this._cue = 1; this.ammo++; this.reserve--; this.hud.ammo(this.ammo, this.reserve); this.heft.push(0.05, 0.42, -0.3, 0.9, -0.3, -0.9); vibrate(12); }
        if (k >= (this._last1() ? 0.74 : 1)) this._set(this.ammo < MAX && this.reserve ? 'insert' : 'lower'); break;
      }
      case 'lower': // hand terug om het voorhout; was het wapen leeg, dan eerst doorladen
        to = this.empty && t < 1.2 ? SHOW : HIP; stiff = 0.8;
        if (t < 0.24) between(L, L0, S.under, smoothstep(t, 0, 0.24), BOW_L); else between(L, S.under, S.fore, smoothstep(t, 0.24, 0.36));
        if (this.empty) this._pull(t - 0.3);
        if (t > (this.empty ? 1.3 : 0.38)) { this.empty = false; this._set('idle'); } break;
      default: between(L, L0, S.fore, smoothstep(t, 0, 0.12)); between(this.R, this.R0, S.grip, smoothstep(t, 0, 0.12)); break;
    }
    this._place(slide);
    return [to, stiff];
  }
  _last1() { return this._cue && (this.ammo >= MAX || !this.reserve); } // dit was de laatste patroon

  // Het gewicht: het wapen hangt met veren aan de handen en krijgt duwtjes van lopen, draaien en stoppen
  _carry(dt, to, stiff) {
    const l = this.level, { player, camera } = l.engine, h = this.heft, one = this.state === 'lift' || this.state === 'insert' ? 1 : 0, dip = this.dip || 0, pull = this.R.w[0] < 0.7;
    const step = Math.max(dt, 1e-3);
    // versnelling van de speler, omgerekend naar kijkrichting: optrekken drukt het wapen naar je toe, stoppen naar voren
    const p = this._last ||= player.pos.clone(), vx = (player.pos.x - p.x) / step, vz = (player.pos.z - p.z) / step, jump = Math.hypot(vx, vz) > 6; p.copy(player.pos);
    const c = Math.cos(player.yaw), s = Math.sin(player.yaw), side = jump ? 0 : vx * c - vz * s, back = jump ? 0 : vx * s + vz * c;
    const ax = side - this._v.x, az = back - this._v.z; this._v.set(damp(this._v.x, side, 12, dt), 0, damp(this._v.z, back, 12, dt));
    const speed = Math.hypot(side, back);
    h.push(-ax * 1.1 * dt * 5, 0, -az * 0.9 * dt * 5, az * 1.6 * dt * 5, 0, ax * 2.4 * dt * 5);
    // elke voetstap: een dreun omlaag en een beetje rollen, om en om links en rechts
    if (player._stepDist < this._sd - 0.3) { this._foot = -(this._foot || 1); const q = 1 + 0.6 * player.run; h.push(this._foot * 0.08 * q, -0.27 * q, 0, -0.65 * q, this._foot * 0.24 * q, this._foot * 0.5 * q); }
    this._sd = player._stepDist;
    // draaien: het zware voorstuk blijft achter en zwaait na
    const dy = Math.atan2(Math.sin(player.yaw - this._yaw), Math.cos(player.yaw - this._yaw)), dp = player.pitch - this._pitch; this._yaw = player.yaw; this._pitch = player.pitch;
    if (!jump) h.shift(clamp(dy, -0.12, 0.12) * -0.09, clamp(dp, -0.1, 0.1) * -0.07, 0, clamp(dp, -0.1, 0.1) * -0.42, clamp(dy, -0.12, 0.12) * -0.5, clamp(dy, -0.12, 0.12) * 0.42);
    // ademen, trage onrust in de handen, met één hand zakt de loop, vlak voor een muur trek je hem in
    this.near = damp(this.near, clamp((0.95 - (l._hit ?? 9)) / 0.6, 0, 1), 7, dt);
    const t = this.t, n = this.near * (this.state === 'idle' ? 1 : 0.3), w = Math.min(1, speed / 1.4), run = this.state === 'idle' ? player.run : 0, b = player._bob;
    const goal = this._goal ||= new Array(6);
    goal[0] = to[0] + Math.cos(b * 0.5) * 0.006 * w * (1 + run) + Math.sin(t * 0.7) * 0.0016;
    goal[1] = to[1] + Math.sin(t * 1.5) * 0.0028 - n * 0.02 - 0.008 * w - 0.022 * run - 0.012 * dip;
    goal[2] = to[2] + n * 0.1;
    goal[3] = to[3] + Math.sin(t * 1.5 - 0.5) * 0.006 + Math.sin(t * 0.53) * 0.005 + n * 0.3 - one * 0.09 - 0.02 * w - 0.12 * run;
    goal[4] = to[4] + 0.16 * run + Math.sin(t * 0.41 + 1) * 0.007;
    goal[5] = to[5] + Math.sin(t * 0.6) * 0.008 - 0.12 * dip;
    h.step(dt, goal, stiff * (one ? 0.85 : 1));
    const x = h.x, r = this.rig; r.position.set(x[0], x[1], x[2]); r.rotation.set(x[3], x[4], x[5]);
    // de blik schrikt mee met het schot, met een eigen, snellere veer
    for (let i = 0, k = Math.ceil(dt * 120), q = dt / k; i < k; i++) { this.kickV += (-this.kick * 260 - this.kickV * 20) * q; this.kick += this.kickV * q; }
    player.kick = this.kick;

    // onderarmen: handen zitten vast aan het wapen, ellebogen hangen aan het lichaam en komen iets later mee
    camera.updateMatrixWorld();
    for (const [e, base, k, hs] of [[this.elbowL ||= new THREE.Vector3(...ELBOW_L), one ? ELBOW_LOAD : ELBOW_L, one ? 0 : 0.45, [this.left]], [this.elbowR ||= new THREE.Vector3(...ELBOW_R), pull ? ELBOW_PULL : ELBOW_R, pull ? 0 : 0.35, [this.right]]]) {
      for (let i = 0; i < 3; i++) e.setComponent(i, damp(e.getComponent(i), base[i] + (x[i] - HIP[i]) * k, 9, dt));
      const at = camera.localToWorld(this._e.copy(e));
      for (const o of hs) if (o.visible && o.parent.visible) o.aim(at);
    }
  }

  update(dt) {
    const l = this.level, { player, camera } = l.engine;
    this.impacts.update(dt); this._hulls(dt);
    const ok = this.allowed; this.hud.show(ok);
    if (!this.active) return;
    this.t += dt; this.cool = Math.max(0, this.cool - dt);
    if (!ok && this.state !== 'idle') this._set('idle');
    let [to, stiff] = this._reloading(dt);
    if (!ok) { to = DOWN; stiff = 0.6; }
    this._carry(dt, to, stiff);
    this.rig.visible = ok || this.heft.x[1] > -0.62;

    // grendel: schuift bij elk schot en bij het doorladen naar achteren
    this.boltT += dt / 0.13; if (this.rack !== undefined && (this.rack += dt / RACK) >= 1) this.rack = undefined;
    const slide = Math.max(this.boltT < 1 ? Math.sin(this.boltT * Math.PI) : 0, this._slide());
    this.gun.bolt.position.x = -0.036 * slide;

    // licht op het wapen: zaklamplicht dat van de omgeving terugkaatst, en het mondingsvuur
    this.lit = Math.max(0, this.lit - dt / 0.09); this.flash.visible = this.lit > 0.35;
    const torch = Math.min(1, player.flashlight.intensity / player.flashBase * 1.4) * (0.35 + 0.65 * smoothstep(6 - (l._hit ?? 6), 0, 5.5)), C = gunLights.uGunCol.value;
    this.torch = damp(this.torch ?? torch, torch, 6, dt); const T = this.torch;
    C[0].setRGB(0.95, 0.86, 0.74).multiplyScalar(0.5 + 3.2 * T); C[1].setRGB(1, 0.9, 0.78).multiplyScalar(0.4 + 4 * T);
    const F = this.lit * this.lit; C[2].setRGB(1, 0.62, 0.3).multiplyScalar(20 * F);
    if (F > 0) { const d = camera.getWorldDirection(new THREE.Vector3()); let gap; l.bounce.position.copy(camera.position).addScaledVector(d, gap = Math.min(0.9, (l._hit ?? 2) * 0.45)); l.bounce.color.setRGB(1, 0.6, 0.3); l.bounce.intensity = (0.4 + 7 * gap * gap) * F; l.bounce.distance = 16; }

    // spiegelingen van de plek waar je staat
    const inside = l._zone === 'in', pr = inside ? l._probeNow : l.streetProbe;
    if (pr && pr !== this._probe) {
      this._probe = pr;
      for (const m of [...Object.values(this.M), ...Object.values(this.M.world || {})]) { m.envMap = pr.t; (m.userData.envLum ||= { value: 0 }).value = pr.l; }
      gunBox.pos.value.copy(inside ? pr.pos : new THREE.Vector4(0, 0, 0, 0)); if (inside) { gunBox.min.value.copy(pr.min); gunBox.max.value.copy(pr.max); }
    }
  }
}
