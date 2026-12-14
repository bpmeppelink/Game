// Geluid voor level 2, helemaal in de browser opgewekt: vogels, zachte wind, voetstappen, en de fluittoon van het felle licht.

export class Sound {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    // buitengeluid gaat door een filter dat dicht gaat als je binnen bent
    this.outLp = c.createBiquadFilter(); this.outLp.type = 'lowpass'; this.outLp.frequency.value = 12000;
    this.outGain = c.createGain(); this.outGain.gain.value = 1;
    this.outLp.connect(this.outGain).connect(this.master);
    this.noiseBuf = this._noise(2);
    this._birdT = 1.5; this.indoor = 0; this.attic = false;
  }
  resume() { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  _noise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 * 0.5 + w * 0.02; }
    return b;
  }
  startWind() {
    const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = c.createGain(); g.gain.value = 0.0;
    n.connect(lp).connect(g).connect(this.outLp); n.start();
    g.gain.linearRampToValueAtTime(0.22, c.currentTime + 6);
    this.wind = { g, lp };
  }
  // de hoge fluittoon van het felle licht, die langzaam wegtrekt
  ring(dur = 7) {
    const c = this.ctx, t = c.currentTime;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.3); g.gain.setValueAtTime(0.06, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    g.connect(this.master);
    for (const f of [3520, 3527]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + dur + 0.1); }
    // zacht 'zonnig' akkoord eronder
    const pad = c.createGain(); pad.gain.setValueAtTime(0, t); pad.gain.linearRampToValueAtTime(0.05, t + dur * 0.5); pad.gain.linearRampToValueAtTime(0, t + dur + 3);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    pad.connect(lp).connect(this.master);
    for (const f of [261.6, 329.6, 392, 523.3]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 8; o.connect(pad); o.start(t); o.stop(t + dur + 3.2); }
  }
  chirp() {
    const c = this.ctx, t = c.currentTime + 0.02;
    const kind = Math.random();
    const notes = kind < 0.4 ? 3 + Math.floor(Math.random() * 4) : kind < 0.75 ? 2 : 6;
    const base = 2600 + Math.random() * 1800;
    const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    const g = c.createGain(); g.gain.value = (this.attic ? 0.03 : 0.06) * (0.5 + Math.random() * 0.6);
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan).connect(this.outLp); } else g.connect(this.outLp);
    let tt = t;
    for (let i = 0; i < notes; i++) {
      const o = c.createOscillator(), e = c.createGain();
      const len = kind < 0.4 ? 0.06 : kind < 0.75 ? 0.18 : 0.035;
      const f0 = base * (1 + (Math.random() - 0.5) * 0.25), f1 = f0 * (kind < 0.75 ? 1.35 : 0.85);
      o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f1, tt + len);
      e.gain.setValueAtTime(0, tt); e.gain.linearRampToValueAtTime(1, tt + 0.01); e.gain.exponentialRampToValueAtTime(0.001, tt + len);
      o.connect(e).connect(g); o.start(tt); o.stop(tt + len + 0.02);
      tt += len + (kind < 0.75 ? 0.05 : 0.02) + Math.random() * 0.04;
    }
  }
  step(mat) {
    const c = this.ctx, t = c.currentTime;
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.playbackRate.value = 1 + Math.random() * 0.5;
    const f = c.createBiquadFilter(), g = c.createGain();
    let vol = 0.25, len = 0.08;
    if (mat === 'grass') { f.type = 'lowpass'; f.frequency.value = 900; vol = 0.35; len = 0.12; }
    else if (mat === 'gravel') { f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.7; vol = 0.9; len = 0.14; }
    else if (mat === 'wood') { f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 1.5; vol = 1.6; len = 0.07; }
    else if (mat === 'tile') { f.type = 'highpass'; f.frequency.value = 1800; vol = 0.5; len = 0.04; }
    else { f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.8; vol = 0.7; len = 0.06; }
    g.gain.setValueAtTime(vol * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(f).connect(g).connect(this.master); n.start(t, Math.random() * 1.5); n.stop(t + len + 0.02);
  }
  update(dt, indoor) {
    this.indoor += (indoor - this.indoor) * Math.min(1, dt * 3);
    this.outLp.frequency.value = 12000 - this.indoor * 10800;
    this.outGain.gain.value = 1 - this.indoor * 0.45;
    this._birdT -= dt;
    if (this._birdT <= 0) { this.chirp(); this._birdT = 0.4 + Math.random() * (Math.random() < 0.3 ? 4 : 1.6); }
  }
}
