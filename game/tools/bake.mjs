// Rekent het licht van level 1 door en schrijft public/gi/. Draai de dev-server en dan:
//   node bake.mjs <game-url> <werkmap> <uitvoermap public/gi> [stralen per blokje] [export|solve|pack]
// Vereist puppeteer-core met Chrome, en een C++-compiler voor bake.cpp.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [,, url, work, out, spp = '160', only = 'all'] = process.argv, here = path.dirname(new URL(import.meta.url).pathname);
const VOLS = [{ file: 'v0', min: [-9.2, -0.1, -10.5], dim: [106, 58, 130], cell: 0.1 }, { file: 'v1', min: [-156, -1.5, -30], dim: [424, 24, 148], cell: 0.5 }];
// alleen één blok licht vernieuwen: BAKE_VOL=v1 (straat) of v0 (woning); het andere blijft zoals het is
const DO = VOLS.filter((v) => !process.env.BAKE_VOL || v.file === process.env.BAKE_VOL);
const SKY = [0.024, 0.030, 0.046];
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });

if (only === 'all' || only === 'export') {
  const { default: puppeteer } = await import('puppeteer-core');
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])], protocolTimeout: 600000 });
  const p = await b.newPage(); await p.setViewport({ width: 320, height: 180 });
  await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 1; window.__noEnv = true; });
  await p.goto(url); await p.waitForFunction(() => window.__level?.apt && /Tik/.test(document.getElementById('start-text').textContent), { timeout: 300000, polling: 300 });
  const res = await p.evaluate(() => {
    window.__game.backdrop?.dispose(); // het startmenu zet maan en lantaarn anders
    const lv = window.__level, scene = window.__game.scene; scene.updateMatrixWorld(true); lv.setZone?.(false, true);
    const pos = [], idx = [], mats = [], ids = new Map(), avgCache = new Map();
    const avg = (t) => { if (!t) return [1, 1, 1]; const im = t.image; if (!(im instanceof HTMLCanvasElement || im instanceof ImageBitmap || im instanceof HTMLImageElement)) return 'tex:' + (t.name || ''); if (avgCache.has(t)) return avgCache.get(t); const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data, s = [0, 0, 0]; let w = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; w += a; for (let k = 0; k < 3; k++) s[k] += a * (d[i + k] / 255) ** 2.2; } const r = s.map((v) => v / Math.max(w, 1e-3)); avgCache.set(t, r); return r; };
    const skip = (o) => { for (let q = o; q; q = q.parent) if (q.userData.noBake || !q.visible) return true; return false; };
    let tris = 0;
    scene.traverse((o) => {
      if (!o.isMesh || skip(o)) return;
      const m = o.material; if (Array.isArray(m) || m.isShaderMaterial || m.isRawShaderMaterial || (m.transparent && m.opacity < 0.6) || (m.transparent && m.depthWrite === false)) return;
      if (!ids.has(m)) { ids.set(m, mats.length); mats.push({ col: m.color ? m.color.toArray() : [0.5, 0.5, 0.5], map: m.userData.avg ? m.userData.avg : avg(m.map), emi: m.emissiveMap ? m.emissive.toArray().map((v) => v * m.emissiveIntensity) : [0, 0, 0], emap: m.emissiveMap ? avg(m.emissiveMap) : null, metal: m.metalness || 0, two: m.side === 2 ? 1 : 0, layer: m.userData.surf?.layer ? 1 : 0 }); }
      const id = ids.get(m), g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, v = o.position.clone(), M = o.matrixWorld.clone();
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, M); M.premultiply(o.matrixWorld); }
        const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(M); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
        pos.push(a); idx.push([id, n / 3]); tris += n / 3;
      }
    });
    const F = new Float32Array(tris * 9), J = new Int32Array(tris); let q = 0; pos.forEach((a, i) => { F.set(a, q * 9); J.fill(idx[i][0], q, q + idx[i][1]); q += idx[i][1]; });
    window.__F = F; window.__J = J;
    // bewegende lampen leveren alleen weerkaatsing; de rest zit helemaal in het doorgerekende licht
    const lights = lv.bakeLights.map((l) => ({ ...l })), wp = (o) => o.getWorldPosition(o.position.clone()).toArray();
    const mv = lv.moon.target.position.clone().sub(lv.moon.position).normalize().toArray(); lights.push({ dirl: true, p: [0, 0, 0], d: mv, c: lv.moon.color.toArray().map((v) => v * lv.moon.intensity), g: 0 });
    const s = lv.lanternLight, sd = s.target.position.clone().sub(s.position).normalize().toArray(); lights.push({ p: wp(s), d: sd, c: s.color.toArray().map((v) => v * s.intensity), angle: s.angle, pen: s.penumbra, g: 0 });
    const r = lv.roomLight, rl = { p: wp(r), c: r.color.toArray().map((v) => v * 9), g: 1 }; if (r.isSpotLight) { rl.d = r.target.position.clone().sub(r.position).normalize().toArray(); rl.angle = r.angle; rl.pen = r.penumbra; } lights.push(rl);
    return { tris, mats, lights };
  });
  const grab = async (name, Ctor) => { const parts = []; const len = await p.evaluate((n) => window[n].byteLength, name); for (let o = 0; o < len; o += 24e6) parts.push(Buffer.from(await p.evaluate((n, o) => { const u = new Uint8Array(window[n].buffer, o, Math.min(24e6, window[n].byteLength - o)); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, name, o), 'base64')); void Ctor; return Buffer.concat(parts); };
  const F = await grab('__F'), J = await grab('__J'); await b.close();
  const avgs = JSON.parse(fs.readFileSync(path.join(here, 'averages.json')));
  const look = (a) => { if (Array.isArray(a)) return a; const n = a.slice(4); if (!avgs[n]) console.log('geen gemiddelde voor', a); return avgs[n] || [0.4, 0.4, 0.4]; };
  const mm = new Float32Array(res.mats.length * 7); res.mats.forEach((m, i) => { const a = look(m.map), e = m.emap ? look(m.emap) : [1, 1, 1]; for (let k = 0; k < 3; k++) { mm[i * 7 + k] = m.col[k] * a[k] * (1 - m.metal * 0.4); mm[i * 7 + 3 + k] = m.emi[k] * e[k]; } mm[i * 7 + 6] = m.two; });
  const ll = new Float32Array(res.lights.length * 14); res.lights.forEach((l, i) => ll.set([...l.p, ...(l.d || [0, -1, 0]), ...l.c, l.angle ? Math.cos(l.angle) : -2, l.angle ? Math.cos(l.angle * (1 - (l.pen || 0))) : -1, l.g ? 1 : 0, l.direct ? 1 : 0, l.dirl ? 1 : 0], i * 14));
  fs.writeFileSync(work + '/scene.bin', Buffer.concat([Buffer.from(new Int32Array([res.tris, res.mats.length, res.lights.length]).buffer), F, J, Buffer.from(mm.buffer), Buffer.from(ll.buffer)]));
  console.log(res.tris, 'driehoeken', res.mats.length, 'materialen', res.lights.length, 'lampen');
}
if (only === 'all' || only === 'solve') {
  execFileSync('g++', ['-O3', '-march=native', '-ffast-math', '-pthread', here + '/bake.cpp', '-o', work + '/bake'], { stdio: 'inherit' });
  execFileSync(work + '/bake', [work, spp, ...SKY.map(String), ...DO.flatMap((v) => [v.file, ...v.min, ...v.dim, v.cell].map(String))], { stdio: 'inherit' });
}
if (only === 'all' || only === 'pack') {
  const meta = { volumes: [] };
  const old = DO.length < VOLS.length ? JSON.parse(fs.readFileSync(out + '/gi.json')).volumes : [];
  for (const v of VOLS) {
    if (!DO.includes(v)) { meta.volumes.push(old.find((o) => o.file === v.file + '.bin')); continue; }
    const raw = fs.readFileSync(`${work}/${v.file}.raw`), R = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), [X, Y, Z] = v.dim, n = X * Y * Z, st = [1, X, X * Y];
    const ch = Array.from({ length: 8 }, (_, k) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = R[i * 9 + k]; return a; }), ok = new Uint8Array(n); for (let i = 0; i < n; i++) ok[i] = R[i * 9 + 8];
    const solid = Uint8Array.from(ok, (o) => 1 - o);
    // ruis wegstrijken tussen buren die ongeveer even licht zijn
    for (let pass = 0; pass < 2; pass++) { const src = ch.map((c) => c.slice()), L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = 0.3 * src[0][i] + 0.59 * src[1][i] + 0.11 * src[2][i] + src[3][i] + 1e-5;
      for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = x + X * (y + Y * z); if (!ok[i]) continue; let w = 1; const s = ch.map((_, k) => src[k][i]); for (const [q, c, m] of [[1, x, X], [X, y, Y], [X * Y, z, Z]]) for (const d of [-1, 1]) { if (c + d < 0 || c + d >= m) continue; const j = i + d * q; if (!ok[j]) continue; const r = L[j] / L[i], a = 0.7 * Math.exp(-((Math.log(r) / 0.45) ** 2)); w += a; for (let k = 0; k < 8; k++) s[k] += src[k][j] * a; } for (let k = 0; k < 8; k++) ch[k][i] = s[k] / w; } }
    // vaste blokjes vullen vanuit de open buren, zodat het opzoeken bij een muur klopt
    for (let pass = 0; pass < 4; pass++) { const was = ok.slice(); for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = x + X * (y + Y * z); if (was[i]) continue; let w = 0; const s = new Float64Array(8); for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy, c = z + dz; if (a < 0 || b < 0 || c < 0 || a >= X || b >= Y || c >= Z) continue; const j = a + X * (b + Y * c); if (!was[j]) continue; const f = 1 / (dx * dx + dy * dy + dz * dz); w += f; for (let k = 0; k < 8; k++) s[k] += ch[k][j] * f; } if (w) { ok[i] = 1; for (let k = 0; k < 8; k++) ch[k][i] = s[k] / w; } } }
    void st;
    const all = []; for (let i = 0; i < n; i += 7) all.push(Math.max(ch[0][i], ch[1][i], ch[2][i], ch[3][i] / 0.759)); all.sort((a, b) => a - b); const scale = all[Math.floor(all.length * 0.9995)];
    const o = Buffer.alloc(n * 8), enc = (q) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, q) / scale) * 255)));
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) o[k * n + i] = enc(ch[k][i]); o[3 * n + i] = enc(ch[3][i] / 0.759);
      const l = 0.3 * ch[0][i] + 0.59 * ch[1][i] + 0.11 * ch[2][i] + ch[3][i] + 1e-7; let d = [ch[4][i] / l, ch[5][i] / l, ch[6][i] / l]; const q = Math.hypot(...d); if (q > 1) d = d.map((a) => a / q);
      for (let k = 0; k < 3; k++) o[(4 + k) * n + i] = Math.round((d[k] * 0.5 + 0.5) * 63) * 4 + 2; o[7 * n + i] = (Math.round(Math.min(1, ch[7][i]) * 31) * 8 & 0xfe) | (1 - solid[i]);
    }
    const gz = zlib.gzipSync(o, { level: 9 }); fs.writeFileSync(`${out}/${v.file}.bin`, gz); meta.volumes.push({ file: v.file + '.bin', dim: v.dim, min: v.min, cell: v.cell, scale });
    console.log(v.file, 'schaal', scale.toFixed(3), 'MB', (gz.length / 1e6).toFixed(2), 'vast', (solid.reduce((a, b) => a + b, 0) / n).toFixed(2));
  }
  fs.writeFileSync(out + '/gi.json', JSON.stringify(meta));
}
