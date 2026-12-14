import * as THREE from 'three';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H } from './building.js';

// Het einde van level 1: een huilend wiegje in de kamer met de gitaren. Onder het dekentje ligt
// geen baby maar het hoofd van de man, dat duivels lacht. Daarna knipperen je oogleden dicht.

const F = H.F1;
const CRIB = new THREE.Vector3(-6.65, F, -5.2);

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

// Hoofd: foto met zachte rand; tijdens het lachen schudt het, rekt de mond en gloeien de ogen rood.
function headMaterial(tex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { map: { value: tex }, uLaugh: { value: 0 }, uTime: { value: 0 }, uLight: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uLaugh; uniform float uTime; uniform float uLight;
      varying vec2 vUv;
      void main() {
        vec2 uv = vUv;
        // mond en kaak bewegen op en neer met het lachen
        float mouth = smoothstep(0.32, 0.5, 1.0 - uv.y) * smoothstep(0.85, 0.55, 1.0 - uv.y) * smoothstep(0.3, 0.0, abs(uv.x - 0.5));
        uv.y += mouth * uLaugh * 0.035 * (0.5 + 0.5 * sin(uTime * 26.0));
        // trillen
        uv.x += uLaugh * 0.004 * sin(uTime * 61.0);
        vec4 c = texture2D(map, uv);
        // hard, ziekelijk licht van onderen
        float lum = dot(c.rgb, vec3(0.3, 0.59, 0.11));
        vec3 sick = mix(c.rgb, vec3(lum) * vec3(1.1, 0.95, 0.8), 0.45);
        sick = (sick - 0.5) * (1.0 + uLaugh * 0.6) + 0.5;
        // ogen gloeien rood
        vec2 e1 = vec2(0.41, 0.60), e2 = vec2(0.60, 0.595);
        float eye = exp(-pow(length((vUv - e1) * vec2(1.0, 1.6)) / 0.035, 2.0)) + exp(-pow(length((vUv - e2) * vec2(1.0, 1.6)) / 0.035, 2.0));
        sick = mix(sick, vec3(0.0), clamp(eye * uLaugh * 1.4, 0.0, 0.85));
        sick += vec3(1.6, 0.05, 0.0) * pow(eye, 3.0) * uLaugh * (0.7 + 0.3 * sin(uTime * 9.0));
        // donkere randen in de schaduw van de wieg
        float edge = smoothstep(0.75, 0.25, length(vUv - vec2(0.5, 0.52)));
        gl_FragColor = vec4(sick * mix(0.35, 1.0, edge) * uLight, c.a);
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
    g.rotation.y = 0.25;
    // houten wiegje op pootjes, met spijlen
    const wood = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.6 });
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const L = 0.95, W = 0.5, y0 = 0.35, y1 = 0.85;
    add(new THREE.BoxGeometry(L, 0.04, W).translate(0, y0, 0), wood);
    for (const [x, z] of [[-L / 2, -W / 2], [L / 2, -W / 2], [-L / 2, W / 2], [L / 2, W / 2]]) add(new THREE.BoxGeometry(0.05, y1 + 0.05, 0.05).translate(x, (y1 + 0.05) / 2, z), wood);
    for (const z of [-W / 2, W / 2]) { add(new THREE.BoxGeometry(L, 0.04, 0.04).translate(0, y1, z), wood); for (let x = -L / 2 + 0.08; x < L / 2 - 0.04; x += 0.075) add(new THREE.CylinderGeometry(0.012, 0.012, y1 - y0, 5).translate(x, (y0 + y1) / 2, z), wood); }
    for (const x of [-L / 2, L / 2]) add(new THREE.BoxGeometry(0.04, y1 - y0 + 0.15, W).translate(x, (y0 + y1 + 0.15) / 2, 0), wood);
    // matrasje en kussentje
    add(new THREE.BoxGeometry(L - 0.06, 0.08, W - 0.06).translate(0, y0 + 0.06, 0), M.mattress);
    add(new THREE.BoxGeometry(0.3, 0.06, 0.32).translate(-0.28, y0 + 0.13, 0), M.linen);
    // het hoofd ligt op het kussentje, iets omhoog gericht
    const tex = new THREE.TextureLoader().load('ending/head.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    this.headMat = headMaterial(tex);
    const head = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), this.headMat);
    head.rotation.set(-Math.PI / 2 + 0.55, 0, -Math.PI / 2);
    head.position.set(-0.2, y0 + 0.28, 0);
    g.add(head);
    this.head = head;
    // dekentje (lichtblauw, gebreid), plooit over het hoofd heen
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x9ab0c8, roughness: 1, side: THREE.DoubleSide });
    const bg = new THREE.PlaneGeometry(0.95, 0.62, 24, 14);
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), yv = p.getY(i);
      const bump = Math.exp(-Math.pow((x + 0.2) / 0.22, 2) - Math.pow(yv / 0.2, 2)) * 0.2 + Math.exp(-Math.pow((x - 0.15) / 0.3, 2) - Math.pow(yv / 0.18, 2)) * 0.06;
      const drape = Math.max(0, Math.abs(yv) - 0.22) * -0.9;
      p.setZ(i, bump + drape + Math.sin(x * 23) * 0.006 + Math.sin(yv * 31) * 0.005);
    }
    bg.computeVertexNormals();
    const blanket = new THREE.Mesh(bg, blanketMat);
    blanket.rotation.x = -Math.PI / 2;
    blanket.position.set(0, y0 + 0.12, 0);
    blanket.castShadow = true;
    const bp = new THREE.Group(); bp.add(blanket); g.add(bp);
    this.blanket = bp;
    // zwak lampje zodat je het wiegje vanuit de deur ziet staan
    const light = new THREE.PointLight(0xc8d8ff, 0.5, 2.5, 2);
    light.position.set(0, 1.4, 0); g.add(light);
    this.light = light;
    scene.add(g);
    this.group = g;
    this.meshes = [];
    g.traverse((o) => { if (o.isMesh) this.meshes.push(o); });
    // botsing
    this.collider = { type: 'circle', x: CRIB.x, z: CRIB.z, r: 0.5 };
    // ogen dicht: twee zwarte "oogleden" over het scherm
    const lid = (top) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:-10%;width:120%;height:0;${top ? 'top:0' : 'bottom:0'};background:#000;z-index:15;pointer-events:none;border-radius:${top ? '0 0 50% 50% / 0 0 30% 30%' : '50% 50% 0 0 / 30% 30% 0 0'}`; document.body.appendChild(d); return d; };
    this.lidTop = lid(true); this.lidBot = lid(false);
  }

  async _ensureAudio() {
    const audio = this.level.engine.audio;
    if (!audio || this._audioReady) return audio;
    this._audioReady = true;
    const sr = audio.sr;
    [this.cryBuf, this.laughBuf] = await Promise.all([cryBuffer(sr), laughBuffer(sr)]);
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
    // kijk naar het wiegje
    // een stap dichterbij, op ongeveer 85 cm van het wiegje, en naar beneden kijken
    let dx = CRIB.x - player.pos.x, dz = CRIB.z - player.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const tx = CRIB.x - dx * 0.85, tz = CRIB.z - dz * 0.85;
    player.turnTo(Math.atan2(-dx, -dz), -0.95, 0.9, tx, tz);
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
      if (this.phase === 'crying' && d < 1.45) { this.phase = 'ready'; showMessage('Schuif het dekentje opzij'); vibrate(40); }
      else if (this.phase === 'ready' && d > 1.8) { this.phase = 'crying'; hideMessage(); }
    }
    if (this.phase === 'reveal') {
      // dekentje wordt langzaam weggetrokken
      const k = Math.min(1, this.t / 1.4);
      const e = k * k * (3 - 2 * k);
      this.blanket.position.set(0.55 * e, 0.05 * Math.sin(e * Math.PI), 0.15 * e);
      this.blanket.rotation.z = -0.5 * e;
      if (this.t > 1.5) {
        this.phase = 'laugh'; this.t = 0;
        if (audio && this.laughBuf) audio.oneShot(this.laughBuf, CRIB.clone().setY(F + 0.7), 2.4, 2.5, 0.92);
        vibrate([200, 60, 200, 60, 400, 80, 600]);
        this.light.color.set(0xff5030); this.light.intensity = 0.8;
      }
    }
    if (this.phase === 'laugh') {
      this.headMat.uniforms.uLaugh.value = Math.min(1, this.t / 0.4);
      // het hoofd komt omhoog en draait naar je toe
      const cam = this.level.engine.camera;
      const camPos = new THREE.Vector3(); cam.getWorldPosition(camPos);
      const local = this.group.worldToLocal(camPos.clone());
      const rise = Math.min(1, this.t / 2.5);
      const base = new THREE.Vector3(-0.2, 0.63, 0);
      this.head.position.copy(base).lerp(local, rise * 0.35);
      this.head.position.y += Math.sin(this.t * 22) * 0.01;
      this.head.lookAt(camPos);
      this.head.scale.setScalar(1 + rise * 0.25);
      this.light.intensity = 0.6 + Math.random() * 0.6;
      const glitch = this.level.engine.renderer.grainPass;
      if (glitch) glitch.uniforms.uGlitch.value = Math.random() < 0.15 ? 0.5 : 0.05;
      if (this.t > 4.2) { this.phase = 'blink'; this.t = 0; }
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
      }
    }
    if (this.phase === 'black') {
      this._setLids(1);
      if (this.t > 2.5 && !this._shown) { this._shown = true; document.getElementById('message').style.zIndex = '20'; showMessage('…\n\nJe wordt wakker.\n\n(level 2 volgt)'); }
    }
  }
}
