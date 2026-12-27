// Een gedempte trompet die vals een slaapliedje speelt ("Slaap, kindje, slaap", traditioneel).
// Helemaal zelf opgewekt: zaagtand met lipspanning, een plopper-achtige demper en veel valse lucht.

// [halve toon t.o.v. de grondtoon, tellen]; null = adempauze
const TUNE = [[4, 1.5], [2, 0.75], [2, 0.75], [0, 2.6], [null, 0.9], [7, 1.5], [5, 0.75], [5, 0.75], [4, 0.8], [4, 0.8], [2, 2.7], [null, 1.3],
  [2, 0.8], [2, 0.8], [2, 0.8], [4, 0.5], [5, 0.5], [4, 0.9], [2, 1.9], [null, 1.1], [4, 1.5], [2, 0.75], [2, 0.75], [0, 3.6], [null, 3.4]];
const BEAT = 0.62, ROOT = 233.1; // bes

export async function renderTrumpet(sr) {
  const total = TUNE.reduce((a, [, b]) => a + b, 0) * BEAT + 0.4, ctx = new OfflineAudioContext(1, Math.ceil(total * sr), sr);
  let seed = 77; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const nb = ctx.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
  // blikken toeter met demper: smalle, neuzige klank
  const out = ctx.createGain(); out.gain.value = 0.55;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
  const mute = ctx.createBiquadFilter(); mute.type = 'peaking'; mute.frequency.value = 1500; mute.Q.value = 1.6; mute.gain.value = 13;
  const notch = ctx.createBiquadFilter(); notch.type = 'peaking'; notch.frequency.value = 780; notch.Q.value = 1.2; notch.gain.value = -9;
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 5200;
  hp.connect(notch).connect(mute).connect(top).connect(out).connect(ctx.destination);
  // galm tussen de gevels
  const ir = ctx.createBuffer(1, sr * 1.8, sr), id = ir.getChannelData(0); for (let i = 0; i < id.length; i++) id[i] = (R() * 2 - 1) * Math.exp(-i / sr * 3.4) * (i < sr * 0.03 ? 0 : 1);
  const cv = ctx.createConvolver(); cv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.35; top.connect(cv).connect(wet).connect(ctx.destination);
  let t = 0.05;
  for (const [st, beats] of TUNE) {
    const d = beats * BEAT * (0.96 + R() * 0.1);
    if (st !== null) {
      const cents = (R() - 0.55) * 95, f = ROOT * 2 ** ((st + cents / 100) / 12), long = d > 1.2, end = t + d * (long ? 0.96 : 0.86);
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      // valse aanzet van onderaf, wiebelen, en aan het eind van lange tonen wegzakken
      o.frequency.setValueAtTime(f * (R() < 0.3 ? 0.89 : 0.965), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07 + R() * 0.08); o.frequency.setValueAtTime(f, end - 0.3 * (long ? 1.6 : 0.4)); o.frequency.exponentialRampToValueAtTime(f * (long ? 0.93 - R() * 0.04 : 0.99), end);
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.6 + R() * 1.4; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.013, t + Math.min(0.6, d * 0.8)); vib.connect(vg).connect(o.frequency);
      const lip = ctx.createBiquadFilter(); lip.type = 'lowpass'; lip.Q.value = 1.5; lip.frequency.setValueAtTime(f * 1.5, t); lip.frequency.linearRampToValueAtTime(f * 7, t + 0.09); lip.frequency.linearRampToValueAtTime(f * 3.6, end);
      const env = ctx.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.5, t + 0.045); env.gain.linearRampToValueAtTime(0.34, t + 0.16);
      // bij lange tonen valt de lucht soms even weg
      if (long) { const g = t + d * (0.45 + R() * 0.2); env.gain.setValueAtTime(0.32, g); env.gain.linearRampToValueAtTime(0.07, g + 0.04); env.gain.linearRampToValueAtTime(0.3, g + 0.13); }
      env.gain.linearRampToValueAtTime(0.25, end - 0.06); env.gain.linearRampToValueAtTime(0, end);
      const air = ctx.createBufferSource(); air.buffer = nb; air.loop = true; const ab = ctx.createBiquadFilter(); ab.type = 'bandpass'; ab.frequency.value = f * 4; ab.Q.value = 0.9; const ag = ctx.createGain(); ag.gain.value = 0.16; air.connect(ab).connect(ag).connect(env);
      o.connect(lip).connect(env).connect(hp);
      o.start(t); o.stop(end); vib.start(t); vib.stop(end); air.start(t); air.stop(end);
    }
    t += d;
  }
  return ctx.startRendering();
}
