import { fresh } from './fresh.js';
import * as THREE from 'three';

// Alle geluiden worden in de browser zelf opgewekt (Web Audio). Geen downloads, geen licenties.
// Wil je later een opname (CC0) gebruiken, dan kan dat met loadBuffer().

function noise(len, ctx, color = 'white') {
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'brown') { b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; } else d[i] = w;
  }
  return buf;
}

function distCurve(amount) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; c[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x)); }
  return c;
}

async function renderOffline(seconds, sr, build) {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * sr), sr);
  build(ctx);
  return ctx.startRendering();
}

// Eén kraai-kras: hese zaagtand met formanten en ruis, toonhoogte zakt.
function crowCaw(sr, f0 = 480, dur = 0.38) {
  return renderOffline(dur + 0.05, sr, (ctx) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.85, 0);
    o.frequency.linearRampToValueAtTime(f0, 0.04);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.62, dur);
    // ruwheid: snelle amplitudemodulatie
    const am = ctx.createOscillator(); am.frequency.value = 70 + Math.random() * 25;
    const amGain = ctx.createGain(); amGain.gain.value = 0.45;
    const carrier = ctx.createGain(); carrier.gain.value = 0.6;
    am.connect(amGain).connect(carrier.gain);
    const ws = ctx.createWaveShaper(); ws.curve = distCurve(12);
    const n = ctx.createBufferSource(); n.buffer = noise(ctx.length, ctx);
    const nG = ctx.createGain(); nG.gain.value = 0.25;
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 1250; f1.Q.value = 2.5;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2300; f2.Q.value = 3;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, 0);
    env.gain.linearRampToValueAtTime(1, 0.025);
    env.gain.setValueAtTime(0.9, dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.001, dur);
    o.connect(ws).connect(carrier);
    n.connect(nG).connect(carrier);
    const mix = ctx.createGain(); mix.gain.value = 0.9;
    carrier.connect(f1).connect(mix);
    carrier.connect(f2).connect(mix);
    mix.connect(hp).connect(env).connect(ctx.destination);
    o.start(0); am.start(0); n.start(0);
  });
}

// Reeks van 2-4 krassen, zoals een kraai doet.
async function crowCall(sr) {
  const f0 = 420 + Math.random() * 120;
  const count = 2 + Math.floor(Math.random() * 3);
  const caws = [];
  for (let i = 0; i < count; i++) caws.push(await crowCaw(sr, f0 * (0.95 + Math.random() * 0.1), 0.3 + Math.random() * 0.15));
  const gap = 0.18 + Math.random() * 0.12;
  const total = caws.reduce((a, c) => a + c.duration + gap, 0);
  const out = new AudioBuffer({ length: Math.ceil(total * sr), sampleRate: sr, numberOfChannels: 1 });
  const d = out.getChannelData(0);
  let off = 0;
  for (const c of caws) { d.set(c.getChannelData(0), off); off += Math.floor((c.duration + gap) * sr); }
  return out;
}

// Zoemen van een oude lamp/trafo: 50 Hz netbrom met boventonen en wat geknetter.
function humBuffer(sr) {
  return renderOffline(2.0, sr, (ctx) => {
    const g = ctx.createGain(); g.gain.value = 0.25;
    [50, 100, 150, 200, 250].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 1 ? 'square' : 'sine'; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = [0.5, 0.18, 0.35, 0.12, 0.08][i];
      o.connect(og).connect(g); o.start(0);
    });
    const n = ctx.createBufferSource(); n.buffer = noise(ctx.length, ctx);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 0.7;
    const ng = ctx.createGain(); ng.gain.value = 0.03;
    n.connect(bp).connect(ng).connect(g); n.start(0);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    g.connect(lp).connect(ctx.destination);
  });
}

// Voetstap op klinkers/tegels: korte tik met wat schuren.
function stepBuffer(sr, hard = 1) {
  return renderOffline(0.25, sr, (ctx) => {
    const n = ctx.createBufferSource(); n.buffer = noise(ctx.length, ctx);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 700 * hard; bp.Q.value = 1.2;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, 0);
    env.gain.linearRampToValueAtTime(1, 0.004);
    env.gain.exponentialRampToValueAtTime(0.25, 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, 0.2);
    const thump = ctx.createOscillator(); thump.frequency.setValueAtTime(110, 0); thump.frequency.exponentialRampToValueAtTime(50, 0.08);
    const tg = ctx.createGain(); tg.gain.setValueAtTime(0.6, 0); tg.gain.exponentialRampToValueAtTime(0.001, 0.09);
    n.connect(bp).connect(env).connect(ctx.destination);
    thump.connect(tg).connect(ctx.destination);
    n.start(0); thump.start(0);
  });
}


// Krakende, piepende deur: "stick-slip" wrijving (onregelmatige tikjes door houtresonanties) plus een hoge piep.
function creakBuffer(sr, dur = 2.4) {
  const len = Math.ceil(dur * sr);
  const imp = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  const d = imp.getChannelData(0);
  let t = 0.05;
  while (t < dur - 0.1) {
    const k = t / dur;
    // frequentie van de tikjes zwalkt: traag-snel-traag
    const f = 35 + 140 * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(t * 9.3)) + Math.random() * 25;
    const i = Math.floor(t * sr);
    const amp = (0.5 + Math.random() * 0.5) * Math.min(1, (dur - t) * 3);
    for (let j = 0; j < 60 && i + j < len; j++) d[i + j] += amp * Math.exp(-j / 8) * (j % 2 ? -1 : 1);
    t += 1 / f;
  }
  return renderOffline(dur, sr, (ctx) => {
    const src = ctx.createBufferSource(); src.buffer = imp;
    const out = ctx.createGain(); out.gain.value = 0.9;
    [[320, 4, 1.0], [780, 6, 0.8], [1650, 8, 0.6], [2900, 10, 0.3]].forEach(([f, q, g]) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const gg = ctx.createGain(); gg.gain.value = g;
      src.connect(bp).connect(gg).connect(out);
    });
    // piep
    const sq = ctx.createOscillator(); sq.type = 'triangle';
    sq.frequency.setValueAtTime(900, 0);
    sq.frequency.linearRampToValueAtTime(1500, dur * 0.35);
    sq.frequency.linearRampToValueAtTime(1150, dur * 0.7);
    sq.frequency.linearRampToValueAtTime(1700, dur);
    const vib = ctx.createOscillator(); vib.frequency.value = 23; const vg = ctx.createGain(); vg.gain.value = 40;
    vib.connect(vg).connect(sq.frequency);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, 0);
    sg.gain.linearRampToValueAtTime(0.10, 0.25);
    sg.gain.setValueAtTime(0.10, dur * 0.3);
    sg.gain.linearRampToValueAtTime(0.02, dur * 0.45);
    sg.gain.linearRampToValueAtTime(0.13, dur * 0.75);
    sg.gain.linearRampToValueAtTime(0, dur);
    sq.connect(sg).connect(out);
    out.connect(ctx.destination);
    src.start(0); sq.start(0); vib.start(0);
  });
}

export class AudioSystem {
  constructor(camera, scene) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.scene = scene;
    this.ctx = this.listener.context;
    this.sr = this.ctx.sampleRate;
    this.buffers = {};
    this._windGain = null;
    this._gustT = 0;
    // buitengeluid (wind, kraaien) loopt via een eigen kanaal dat binnen gedempt wordt
    this.outLp = this.ctx.createBiquadFilter(); this.outLp.type = 'lowpass'; this.outLp.frequency.value = 18000;
    this.outGain = this.ctx.createGain(); this.outGain.gain.value = 1;
    this.outLp.connect(this.outGain).connect(this.listener.getInput());
    this.indoor = false;
  }

  // Binnen: buitengeluid zachter en doffer (alsof het door de muren komt)
  setIndoor(v) {
    if (v === this.indoor) return;
    this.indoor = v;
    const now = this.ctx.currentTime;
    this.outGain.gain.setTargetAtTime(v ? 0.3 : 1, now, 0.6);
    this.outLp.frequency.setTargetAtTime(v ? 650 : 18000, now, 0.6);
    // opgenomen sfeergeluid: kraaien buiten, 'binnen' in huis (vloeiende overgang)
    if (this._amb) {
      this._amb.crows.gain.setTargetAtTime(v ? 0.25 : 0.8, now, 0.9);
      this._amb.inside.gain.setTargetAtTime(v ? 0.9 : 0, now, 0.9);
    }
  }

  async init() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const sr = this.sr;
    const [hum, ...steps] = await Promise.all([humBuffer(sr), stepBuffer(sr), stepBuffer(sr, 0.7), stepBuffer(sr, 1.2), stepBuffer(sr, 0.9)]);
    this.buffers.hum = hum;
    this.buffers.steps = steps;
    this.buffers.creak = await creakBuffer(sr);
    this.buffers.crows = [];
    for (let i = 0; i < 4; i++) this.buffers.crows.push(await crowCall(sr));
    this._startWind();
    this._loadRecordings();
  }

  // Opnames van Bas: deur, voetstappen (trap en straat) en sfeergeluid. Laden op de achtergrond;
  // tot ze binnen zijn blijven de zelfgemaakte geluiden klinken.
  async _loadRecordings() {
    const split = (buf, slot, n) => {
      const L = Math.floor(slot * buf.sampleRate), out = [];
      for (let i = 0; i < n; i++) {
        const b = this.ctx.createBuffer(1, L, buf.sampleRate);
        b.copyToChannel(buf.getChannelData(0).subarray(i * L, (i + 1) * L), 0);
        out.push(b);
      }
      return out;
    };
    try {
      const [trap, straat, deur] = await Promise.all(['sounds/trap.ogg', 'sounds/straat.ogg', 'sounds/deur.ogg'].map((u) => this.loadBuffer(u)));
      this.buffers.trapSteps = split(trap, 0.6, 10);
      this.buffers.streetSteps = split(straat, 0.5, 11);
      this.buffers.door = deur;
      const [kraaien, binnen] = await Promise.all(['sounds/kraaien.ogg', 'sounds/binnen.ogg'].map((u) => this.loadBuffer(u)));
      const start = (buf, dest, vol) => {
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const g = this.ctx.createGain(); g.gain.value = 0;
        src.connect(g).connect(dest);
        src.start(0, Math.random() * buf.duration * 0.5);
        g.gain.setTargetAtTime(vol, this.ctx.currentTime, 1.5);
        return g;
      };
      // kraaien lopen via het buitenkanaal (binnen gedempt), 'binnen' direct
      this._amb = { crows: start(kraaien, this.outLp, this.indoor ? 0.25 : 0.8), inside: start(binnen, this.listener.getInput(), this.indoor ? 0.9 : 0) };
      // de opgenomen kraaien vervangen de zelfgemaakte; de wind gaat wat zachter
      this.recordedCrows = true;
      this._windScale = 0.5;
    } catch (e) {
      console.warn('opnames niet geladen', e);
    }
  }

  async loadBuffer(url) {
    const res = await fetch(fresh(url));
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  _startWind() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx.sampleRate * 6, ctx, 'brown');
    src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.8;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 6;
    const whistle = ctx.createGain(); whistle.gain.value = 0.12;
    const g = ctx.createGain(); g.gain.value = 0.35;
    src.connect(lp).connect(g);
    src.connect(bp).connect(whistle).connect(g);
    g.connect(this.outLp);
    src.start();
    this._windGain = g; this._windLp = lp; this._windBp = bp;
  }

  // Lage, langzaam zwevende toon onder het startmenu
  startDrone() {
    if (this._drone) return;
    const ctx = this.ctx, out = ctx.createGain(), lp = ctx.createBiquadFilter();
    out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 240; lp.Q.value = 2;
    const src = [];
    // net niet zuiver gestemd: de tonen zweven tegen elkaar in; de laatste twee wringen
    [[41.2, 'sawtooth', 0.3], [41.5, 'sawtooth', 0.3], [61.9, 'triangle', 0.35], [82.1, 'triangle', 0.22], [87.3, 'sine', 0.13]].forEach(([f, type, v], i) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = v;
      const l = ctx.createOscillator(); l.frequency.value = 0.031 + i * 0.017;
      const lg = ctx.createGain(); lg.gain.value = v * 0.6;
      l.connect(lg).connect(g.gain); o.connect(g).connect(lp);
      o.start(); l.start(); src.push(o, l);
    });
    lp.connect(out).connect(this.listener.getInput());
    out.gain.setTargetAtTime(0.32, ctx.currentTime, 2.5);
    this._drone = { out, src };
  }

  stopDrone() {
    if (!this._drone) return;
    const { out, src } = this._drone, now = this.ctx.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0, now, 0.8);
    for (const s of src) s.stop(now + 5);
    this._drone = null;
  }

  // Menugeluid: droge tik bij verschuiven, lage klap bij kiezen
  ui(kind) {
    const ctx = this.ctx, now = ctx.currentTime, hit = kind === 'start';
    const o = ctx.createOscillator(), g = ctx.createGain(), len = hit ? 2.6 : kind === 'pick' ? 0.35 : 0.06;
    o.type = hit ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(hit ? 95 : kind === 'pick' ? 150 : 420, now);
    o.frequency.exponentialRampToValueAtTime(hit ? 28 : kind === 'pick' ? 60 : 260, now + len * 0.5);
    g.gain.setValueAtTime(hit ? 0.9 : kind === 'pick' ? 0.3 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + len);
    o.connect(g).connect(this.listener.getInput());
    o.start(now); o.stop(now + len + 0.05);
  }

  // Positioneel geluid dat blijft lopen (bijv. zoemende lamp).
  loop(buffer, position, refDistance = 2, volume = 1) {
    const a = new THREE.PositionalAudio(this.listener);
    a.setBuffer(buffer); a.setLoop(true); a.setRefDistance(refDistance); a.setRolloffFactor(1.6); a.setVolume(volume);
    a.position.copy(position);
    this.scene.add(a);
    a.play();
    return a;
  }

  // Eenmalig positioneel geluid.
  oneShot(buffer, position, volume = 1, refDistance = 4, rate = 1) {
    const a = new THREE.PositionalAudio(this.listener);
    a.setBuffer(buffer); a.setRefDistance(refDistance); a.setVolume(volume); a.setPlaybackRate(rate);
    a.position.copy(position);
    this.scene.add(a);
    a.play();
    a.source.onended = () => { this.scene.remove(a); a.disconnect(); };
    return a;
  }

  // surface: 'trap' (trap en overloop), 'straat' (buiten) of iets anders (binnen in huis)
  step(surface) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    const rec = surface === 'trap' ? this.buffers.trapSteps : surface === 'straat' ? this.buffers.streetSteps : null;
    const list = rec || this.buffers.steps;
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rec ? 0.96 + Math.random() * 0.08 : 0.9 + Math.random() * 0.2;
    const g = ctx.createGain(); g.gain.value = rec ? 0.55 + Math.random() * 0.15 : 0.25 + Math.random() * 0.1;
    s.connect(g).connect(this.listener.getInput());
    s.start();
  }

  crow(position) {
    if (this.recordedCrows) return;
    const list = this.buffers.crows;
    if (!list || !list.length) return;
    const a = this.oneShot(list[Math.floor(Math.random() * list.length)], position, 0.9, 6, 0.92 + Math.random() * 0.16);
    a.gain.disconnect();
    a.gain.connect(this.outLp);
  }

  // Windvlagen: langzaam wisselend volume en kleur.
  update(dt) {
    if (!this._windGain) return;
    this._gustT -= dt;
    if (this._gustT <= 0) {
      this._gustT = 2 + Math.random() * 5;
      const now = this.ctx.currentTime;
      const strength = Math.random();
      this._windGain.gain.setTargetAtTime((0.18 + strength * 0.45) * (this._windScale ?? 1), now, 1.2);
      this._windLp.frequency.setTargetAtTime(300 + strength * 700, now, 1.5);
      this._windBp.frequency.setTargetAtTime(500 + Math.random() * 700, now, 2);
    }
  }
}
