// Geluiden van het hagelgeweer, in de browser zelf opgewekt (geen opnames, geen licenties).

function render(seconds, sr, build, channels = 2) {
  const ctx = new OfflineAudioContext(channels, Math.ceil(seconds * sr), sr);
  build(ctx, ctx.destination);
  return ctx.startRendering();
}
function noise(ctx, seconds, decay = 0, channels = 1) {
  const n = Math.ceil(seconds * ctx.sampleRate), b = ctx.createBuffer(channels, n, ctx.sampleRate);
  for (let c = 0; c < channels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (decay ? Math.exp(-i / ctx.sampleRate / decay) : 1); }
  const s = ctx.createBufferSource(); s.buffer = b; return s;
}
function filter(ctx, type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function env(ctx, t, peak, dur) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); return g; }

// Schot: harde knal, dreun en nagalm. Binnen kort en hol, buiten lang uitrollend tussen de huizen.
function blast(sr, inside) {
  return render(inside ? 1.8 : 3.6, sr, (ctx, dest) => {
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 14; lim.attack.value = 0.001; lim.release.value = 0.12; lim.connect(dest);
    const bus = ctx.createGain(); bus.gain.value = 1.1; bus.connect(lim);
    const shape = ctx.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.tanh((i / 511.5 - 1) * 3.2); shape.curve = c; shape.connect(bus);
    const crack = noise(ctx, 0.12, 0.012), cg = env(ctx, 0, 1.4, 0.09); crack.connect(filter(ctx, 'highpass', 1400)).connect(cg).connect(shape); crack.start(0);
    const body = noise(ctx, 0.6, 0.1), lp = filter(ctx, 'lowpass', 5200); lp.frequency.setValueAtTime(5200, 0); lp.frequency.exponentialRampToValueAtTime(260, 0.3);
    body.connect(lp).connect(env(ctx, 0, 1.6, 0.42)).connect(shape); body.start(0);
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(135, 0); o.frequency.exponentialRampToValueAtTime(34, 0.22); o.connect(env(ctx, 0, 1.3, 0.38)).connect(shape); o.start(0); o.stop(0.5);
    const conv = ctx.createConvolver(), L = Math.ceil(sr * (inside ? 1.5 : 3.2)), ir = ctx.createBuffer(2, L, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lpv = 0;
      for (let i = 0; i < L; i++) {
        const t = i / sr, k = inside ? 0.45 : Math.max(0.03, 0.22 - t * 0.09);
        lpv += (Math.random() * 2 - 1 - lpv) * k;
        d[i] = lpv * (inside ? Math.exp(-t / 0.2) : 0.5 * Math.exp(-t / 0.62));
      }
      // losse weerkaatsingen: muren binnen, gevels en overkant buiten
      for (const [t, a] of inside ? [[0.011, 0.9], [0.019, 0.7], [0.031, 0.5]] : [[0.09, 0.8], [0.21, 0.9], [0.37, 0.55], [0.62, 0.35]]) {
        const s = Math.floor((t + ch * 0.004) * sr); for (let j = 0; j < 500 && s + j < L; j++) d[s + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 160);
      }
    }
    conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = inside ? 0.55 : 0.6;
    shape.connect(conv).connect(filter(ctx, 'lowpass', inside ? 3800 : 2100)).connect(wet).connect(lim);
  });
}

// Metalen tikken: [tijd, sterkte, toonhoogte, uitklinken]
function clicks(sr, seconds, list, slides = []) {
  return render(seconds, sr, (ctx, dest) => {
    for (const [t, a, f, d] of list) {
      const n = noise(ctx, 0.05, 0.005); n.connect(filter(ctx, 'bandpass', f, 0.9)).connect(env(ctx, t, a * 1.6, 0.05)).connect(dest); n.start(t);
      for (const [m, g] of [[1, 0.5], [1.52, 0.35], [2.31, 0.22], [3.7, 0.12]]) { const o = ctx.createOscillator(); o.frequency.value = f * m * (0.98 + Math.random() * 0.04); o.connect(env(ctx, t, a * g * 0.35, d)).connect(dest); o.start(t); o.stop(t + d); }
      const o = ctx.createOscillator(); o.frequency.value = 170; o.connect(env(ctx, t, a * 0.35, 0.05)).connect(dest); o.start(t); o.stop(t + 0.06);
    }
    for (const [t, d, a, f] of slides) { const n = noise(ctx, d), g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + d * 0.5); g.gain.linearRampToValueAtTime(0, t + d); n.connect(filter(ctx, 'bandpass', f, 1.6)).connect(g).connect(dest); n.start(t); }
  }, 1);
}

export async function shotgunSounds(sr) {
  const [inside, outside, insert, rackBack, dry, hull] = await Promise.all([
    blast(sr, true), blast(sr, false),
    clicks(sr, 0.4, [[0.02, 0.35, 1300, 0.04], [0.13, 0.9, 2100, 0.07], [0.15, 0.5, 900, 0.06]], [[0.03, 0.1, 0.25, 2600]]),
    clicks(sr, 0.6, [[0.0, 0.5, 1500, 0.05], [0.1, 0.8, 1100, 0.07], [0.27, 1.2, 1700, 0.1], [0.285, 0.8, 760, 0.09]], [[0.02, 0.08, 0.35, 2100], [0.2, 0.07, 0.4, 2400]]),
    clicks(sr, 0.2, [[0.0, 0.7, 2600, 0.04]]),
    clicks(sr, 0.6, [[0.0, 0.3, 1900, 0.03], [0.11, 0.2, 2200, 0.03], [0.18, 0.14, 2050, 0.03], [0.22, 0.08, 2300, 0.02]]),
  ]);
  return { inside, outside, insert, rack: rackBack, dry, hull };
}
