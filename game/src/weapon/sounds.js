// Geluiden van het hagelgeweer: schot, patroon en doorladen komen uit een opname van Bas;
// de lege klik, de vallende huls en het oprapen zijn in de browser opgewekt.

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

export async function shotgunSounds(audio) {
  const load = (f) => audio.loadBuffer(`sounds/${f}.ogg`).catch((e) => { console.warn('opname niet geladen', f, e); return null; });
  const [shot, insert, rack, dry, hull, pick] = await Promise.all([
    load('hagelschot'), load('patroon'), load('doorladen'),
    clicks(audio.sr, 0.2, [[0.0, 0.7, 2600, 0.04]]),
    clicks(audio.sr, 0.6, [[0.0, 0.3, 1900, 0.03], [0.11, 0.2, 2200, 0.03], [0.18, 0.14, 2050, 0.03], [0.22, 0.08, 2300, 0.02]]),
    // oprapen: geritsel van karton en drie patronen die tegen elkaar tikken
    clicks(audio.sr, 0.8, [[0.06, 0.45, 1500, 0.05], [0.17, 0.9, 3100, 0.22], [0.25, 0.75, 3650, 0.24], [0.36, 0.95, 4150, 0.34]], [[0, 0.16, 0.5, 3400], [0.12, 0.2, 0.3, 5200]]),
  ]);
  return { shot, insert, rack, dry, hull, pick };
}
