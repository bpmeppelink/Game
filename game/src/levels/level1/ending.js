import * as THREE from 'three';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H } from './building.js';

// Het einde van level 1: een huilende babykomode voor het raam in de kamer met de gitaren. Onder
// het dekentje ligt geen baby maar het hoofd van de man, dat duivels lacht. Daarna knipperen je
// oogleden dicht.

const F = H.F1;
const CRIB = new THREE.Vector3(-6.45, F, -8.15); // babykomode, rechts voor het raam als je binnenkomt
const TOP = 0.92; // hoogte van het aankleedkussen

// 3D-hoofd: een vervormde bol (schedel, kaak, neus, oogkassen, oren) waarop de foto van voren
// wordt geprojecteerd. Achter- en zijkant krijgen de kleur van pet en haar.
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 48, 40);
  const p = g.attributes.position;
  const jaw = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v;
    // smaller naar de kin toe, platter gezicht
    const w = y < 0 ? 1 - 0.32 * y * y : 1 - 0.08 * y * y;
    x *= w; z *= y < 0 ? 1 - 0.18 * y * y : 1;
    const front = Math.max(0, z);
    // neus
    z += 0.24 * Math.exp(-(x * x) / 0.012 - ((y + 0.08) ** 2) / 0.04) * front;
    // oogkassen en wenkbrauwboog
    for (const ex of [-0.33, 0.33]) z -= 0.1 * Math.exp(-((x - ex) ** 2) / 0.02 - ((y - 0.14) ** 2) / 0.012) * front;
    z += 0.05 * Math.exp(-((y - 0.27) ** 2) / 0.006) * Math.exp(-(x * x) / 0.3) * front;
    // jukbeenderen en kin
    for (const cx of [-0.45, 0.45]) z += 0.05 * Math.exp(-((x - cx) ** 2) / 0.03 - ((y + 0.05) ** 2) / 0.03) * front;
    z += 0.06 * Math.exp(-(x * x) / 0.03 - ((y + 0.78) ** 2) / 0.02) * front;
    // oren
    for (const sx of [-1, 1]) { const d = Math.exp(-((y - 0.02) ** 2) / 0.04 - (z * z) / 0.03); x += sx * 0.16 * d * Math.max(0, sx * x); }
    // pet: platte, brede bovenkant die iets naar voren steekt
    if (y > 0.42) { const k = (y - 0.42) / 0.58; x *= 1 + 0.25 * k; z = z * (1 + 0.2 * k) + 0.12 * k; y = 0.42 + (y - 0.42) * 0.75; }
    p.setXYZ(i, x * 0.085, y * 0.125, z * 0.1);
    // onderkaak: gaat open bij het lachen
    jaw[i] = Math.max(0, Math.min(1, (-0.38 - y) / 0.15)) * (z > -0.2 ? 1 : 0.3);
  }
  g.setAttribute('jaw', new THREE.BufferAttribute(jaw, 1));
  g.computeVertexNormals();
  return g;
}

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

// Hoofd: de foto wordt van voren op het 3D-hoofd geprojecteerd; tijdens het lachen zakt de kaak,
// schudt het hoofd en gloeien de ogen rood.
function headMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uLaugh: { value: 0 }, uTime: { value: 0 }, uLight: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float jaw;
      uniform float uLaugh; uniform float uTime;
      varying vec2 vUv; varying vec3 vN; varying float vJaw; varying vec3 vP;
      void main() {
        vec3 p = position;
        // projectie van voren: gezicht in de foto loopt van u .17-.83 en v .22-.95
        vUv = vec2(0.505 + p.x / 0.085 * 0.33, 0.585 + p.y / 0.125 * 0.37);
        float open = uLaugh * (0.55 + 0.45 * sin(uTime * 26.0));
        p.y -= jaw * open * 0.03;
        p.z -= jaw * open * 0.008;
        vJaw = jaw * open; vN = normalize(normalMatrix * normal); vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uLaugh; uniform float uTime; uniform float uLight;
      varying vec2 vUv; varying vec3 vN; varying float vJaw; varying vec3 vP;
      void main() {
        vec2 uv = vUv;
        vec4 c = texture2D(map, clamp(uv, 0.0, 1.0));
        // achter- en zijkant: grijze pet bovenop, bruin haar eronder
        float back = smoothstep(0.35, -0.15, vP.z / 0.1);
        vec3 hair = vP.y > 0.05 ? vec3(0.42, 0.42, 0.42) : vec3(0.22, 0.15, 0.1);
        vec3 col = mix(c.rgb, hair, back);
        // open mond: donkere holte tussen de lippen
        float mouth = smoothstep(0.08, 0.0, abs(vUv.x - 0.5) - 0.05) * smoothstep(0.03, 0.0, abs(vUv.y - 0.37));
        col = mix(col, vec3(0.08, 0.0, 0.0), clamp(mouth * vJaw * 1.4 + vJaw * 0.25 * mouth, 0.0, 0.95));
        // hard, ziekelijk licht
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        vec3 sick = mix(col, vec3(lum) * vec3(1.1, 0.95, 0.8), 0.45);
        sick = (sick - 0.5) * (1.0 + uLaugh * 0.35) + 0.45;
        // ogen gloeien rood
        vec2 e1 = vec2(0.414, 0.604), e2 = vec2(0.596, 0.594);
        float eye = (exp(-pow(length((vUv - e1) * vec2(1.0, 1.6)) / 0.035, 2.0)) + exp(-pow(length((vUv - e2) * vec2(1.0, 1.6)) / 0.035, 2.0))) * (1.0 - back);
        sick = mix(sick, vec3(0.0), clamp(eye * uLaugh * 1.4, 0.0, 0.85));
        sick += vec3(1.6, 0.05, 0.0) * pow(eye, 3.0) * uLaugh * (0.7 + 0.3 * sin(uTime * 9.0));
        // eenvoudige belichting van boven/voren zodat de vorm leest
        float l = 0.45 + 0.55 * max(0.0, dot(vN, normalize(vec3(0.2, 0.6, 0.8))));
        gl_FragColor = vec4(max(sick, 0.0) * l * uLight * 0.72, 1.0);
      }
    `,
  });
}

export class Ending {
  constructor(level, scene) {
    this.level = level;
    this.scene = scene;
    this.phase = 'idle'; // idle → crying → ready → reveal → laugh → blink → black
    this.t = 0;
    const M = level.apt.M;
    const g = new THREE.Group();
    g.position.copy(CRIB);
    // witte babykomode met drie laden en een opstaand aankleedkussen; voorkant naar de kamer (+z)
    const wood = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.6 });
    const knob = new THREE.MeshStandardMaterial({ color: 0x8a7a60, roughness: 0.4, metalness: 0.4 });
    const pad = new THREE.MeshStandardMaterial({ color: 0x8a9a8a, roughness: 0.8 });
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const L = 0.9, W = 0.55, y1 = 0.84;
    add(new THREE.BoxGeometry(L, y1 - 0.06, W).translate(0, 0.06 + (y1 - 0.06) / 2, 0), wood);
    add(new THREE.BoxGeometry(L + 0.02, 0.03, W + 0.02).translate(0, y1 + 0.015, 0), wood);
    for (let i = 0; i < 3; i++) {
      const y = 0.12 + i * 0.24;
      add(new THREE.BoxGeometry(L - 0.06, 0.21, 0.015).translate(0, y + 0.105, W / 2 + 0.007), wood);
      add(new THREE.SphereGeometry(0.018, 8, 6).translate(0, y + 0.12, W / 2 + 0.03), knob);
    }
    for (const [x, z] of [[-L / 2 + 0.03, -W / 2 + 0.03], [L / 2 - 0.03, -W / 2 + 0.03], [-L / 2 + 0.03, W / 2 - 0.03], [L / 2 - 0.03, W / 2 - 0.03]]) add(new THREE.BoxGeometry(0.05, 0.08, 0.05).translate(x, 0.04, z), wood);
    // opstaande randjes van het aankleedblad
    add(new THREE.BoxGeometry(L, 0.12, 0.02).translate(0, y1 + 0.09, -W / 2 + 0.01), wood);
    for (const x of [-L / 2 + 0.01, L / 2 - 0.01]) add(new THREE.BoxGeometry(0.02, 0.12, W).translate(x, y1 + 0.09, 0), wood);
    add(new THREE.BoxGeometry(L - 0.06, 0.06, W - 0.06).translate(0, y1 + 0.06, 0), pad);
    // vies tuttelflesje en een knuffel naast het kussen
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10).rotateZ(Math.PI / 2).translate(0.32, y1 + 0.12, 0.15), new THREE.MeshStandardMaterial({ color: 0xc8c0a8, roughness: 0.3, transparent: true, opacity: 0.8 }));
    add(new THREE.SphereGeometry(0.06, 10, 8).scale(1, 0.8, 1).translate(0.33, y1 + 0.14, -0.13), M.linen);
    // het 3D-hoofd ligt op zijn achterhoofd op het kussen: gezicht omhoog, kruin naar het raam
    const tex = new THREE.TextureLoader().load('ending/head.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    this.headMat = headMaterial(tex);
    const head = new THREE.Mesh(headGeometry(), this.headMat);
    head.castShadow = true;
    const hp = new THREE.Group();
    hp.position.set(-0.05, TOP + 0.07, -0.02);
    hp.rotation.x = -Math.PI / 2 + 0.2;
    hp.add(head);
    g.add(hp);
    this.head = head; this.headPivot = hp;
    // dekentje (lichtblauw, gebreid), plooit over het hoofd heen
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x9ab0c8, roughness: 1, side: THREE.DoubleSide });
    const bg = new THREE.PlaneGeometry(0.62, 0.95, 18, 24);
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), yv = p.getY(i);
      const bump = Math.exp(-Math.pow((x + 0.05) / 0.13, 2) - Math.pow((yv - 0.02) / 0.17, 2)) * 0.2 + Math.exp(-Math.pow(x / 0.25, 2) - Math.pow((yv + 0.25) / 0.2, 2)) * 0.05;
      const drape = Math.max(0, Math.abs(x) - 0.25) * -1.4 + Math.max(0, yv - 0.34) * -1.2;
      p.setZ(i, bump + drape + Math.sin(x * 23) * 0.006 + Math.sin(yv * 31) * 0.005);
    }
    bg.computeVertexNormals();
    const blanket = new THREE.Mesh(bg, blanketMat);
    blanket.rotation.x = -Math.PI / 2;
    blanket.position.set(0, TOP + 0.02, 0);
    blanket.castShadow = true;
    const bp = new THREE.Group(); bp.add(blanket); g.add(bp);
    this.blanket = bp;
    // zwak lampje zodat je het wiegje vanuit de deur ziet staan
    const light = new THREE.PointLight(0xc8d8ff, 0.5, 2.5, 2);
    light.position.set(0, 1.5, 0.3); g.add(light);
    this.light = light;
    scene.add(g);
    this.group = g;
    this.meshes = [];
    g.traverse((o) => { if (o.isMesh) this.meshes.push(o); });
    // botsing
    this.collider = { type: 'box', minX: CRIB.x - 0.47, maxX: CRIB.x + 0.47, minZ: CRIB.z - 0.4, maxZ: CRIB.z + 0.3 };
    // ogen dicht: twee zwarte "oogleden" over het scherm
    const lid = (top) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:-10%;width:120%;height:0;${top ? 'top:0' : 'bottom:0'};background:#000;z-index:15;pointer-events:none;border-radius:${top ? '0 0 50% 50% / 0 0 30% 30%' : '50% 50% 0 0 / 30% 30% 0 0'}`; document.body.appendChild(d); return d; };
    this.lidTop = lid(true); this.lidBot = lid(false);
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

  _reveal() {
    const { player, audio } = this.level.engine;
    this.phase = 'reveal'; this.t = 0;
    hideMessage();
    player.frozen = true;
    // de camera gaat boven de komode hangen en kijkt recht naar beneden, iets ingezoomd
    player.turnTo(0, -1.25, 1.1, CRIB.x - 0.05, CRIB.z + 0.22);
    this.fov0 = this.level.engine.camera.fov;
    if (this.cry) { this.cry.stop(); this.cry = null; }
    if (audio) audio.oneShot(audio.buffers.creak, CRIB.clone().setY(F + 0.6), 0.3, 1, 2.2);
  }

  update(dt) {
    const { player, audio } = this.level.engine;
    this.t += dt;
    this.headMat.uniforms.uTime.value += dt;
    const state = this.level.state;
    if (this.phase === 'idle' && state === 'inside') {
      this.phase = 'crying';
      this._ensureAudio().then((a) => {
        if (!a || this.phase !== 'crying' && this.phase !== 'ready') return;
        this.cry = a.loop(this.cryBuf, CRIB.clone().setY(F + 0.6), 1.2, 1.6);
      });
    }
    if (this.phase === 'crying' || this.phase === 'ready') {
      const d = Math.hypot(player.pos.x - CRIB.x, player.pos.z - CRIB.z);
      if (this.phase === 'crying' && d < 1.45) { this.phase = 'ready'; showMessage('Tik om in de komode te kijken'); vibrate(40); }
      else if (this.phase === 'ready' && d > 1.8) { this.phase = 'crying'; hideMessage(); }
    }
    if (this.fov0 && this.phase !== 'black') {
      const cam = this.level.engine.camera;
      const z = Math.min(1, (this.phase === 'reveal' ? this.t : 9) / 1.2);
      cam.fov = this.fov0 + (34 - this.fov0) * z * z * (3 - 2 * z) - (this.phase === 'laugh' ? Math.min(6, this.t * 2) : 0);
      cam.updateProjectionMatrix();
    }
    if (this.phase === 'reveal') {
      // dekentje wordt langzaam weggetrokken (eerst even wachten tot de camera erboven hangt)
      const k = Math.max(0, Math.min(1, (this.t - 0.9) / 1.2));
      const e = k * k * (3 - 2 * k);
      this.blanket.position.set(0.15 * e, 0.3 * Math.sin(e * Math.PI), 0.7 * e);
      this.blanket.rotation.x = 0.7 * e;
      if (this.t > 2.3) {
        this.phase = 'laugh'; this.t = 0;
        if (audio && this.laughBuf) audio.oneShot(this.laughBuf, CRIB.clone().setY(F + 0.7), 2.4, 2.5, this.recorded ? 1 : 0.92);
        vibrate([200, 60, 200, 60, 400, 80, 600]);
        this.light.color.set(0xff5030); this.light.intensity = 0.8;
      }
    }
    if (this.phase === 'laugh') {
      this.headMat.uniforms.uLaugh.value = Math.min(1, this.t / 0.4);
      // het hoofd draait langzaam naar je toe, komt een stukje omhoog en schudt van het lachen
      const rise = Math.min(1, this.t / 2.5);
      const e = rise * rise * (3 - 2 * rise);
      this.headPivot.position.y = TOP + 0.07 + e * 0.12 + Math.sin(this.t * 22) * 0.006;
      this.headPivot.rotation.x = -Math.PI / 2 + 0.2 + e * 0.5;
      this.head.rotation.z = Math.sin(this.t * 3.1) * 0.18 * e + Math.sin(this.t * 31) * 0.02;
      this.head.rotation.y = Math.sin(this.t * 1.7) * 0.25 * e;
      this.headPivot.scale.setScalar(1 + e * 0.15);
      this.light.intensity = 0.6 + Math.random() * 0.6;
      const glitch = this.level.engine.renderer.grainPass;
      if (glitch) glitch.uniforms.uGlitch.value = Math.random() < 0.15 ? 0.5 : 0.05;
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
      if (this.t > 2.5 && !this._shown) { this._shown = true; document.getElementById('message').style.zIndex = '20'; showMessage('…\n\nJe wordt wakker.\n\n(level 2 volgt)'); }
    }
  }
}
