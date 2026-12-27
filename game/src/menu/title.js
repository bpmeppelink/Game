import '@fontsource/grenze-gotisch/latin-700.css';

// Tekent de naam van het spel: verweerde botkleurige letters waar bloed in optrekt en vanaf druipt.
// Een cijfer aan het eind is met een vinger in bloed geschreven. Bloed en letters krijgen reliëf en
// glans uit een hoogtekaart, zodat het nat en dik oogt. Wordt één keer getekend, daarna is het een plaatje.

const FONT = "'Grenze Gotisch'", SIZE = 250, H = 560, BASE = 300, PAD = 90;

function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function sheet(w, h = H) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

// Druppel: loopt smal naar beneden en eindigt in een bolle kop
function drip(g, x, y, len, w) {
  g.beginPath();
  g.moveTo(x - w * 1.7, y);
  g.quadraticCurveTo(x - w * 0.55, y + w * 1.2, x - w * 0.5, y + Math.min(len * 0.4, w * 5));
  g.lineTo(x - w * 0.42, y + len - w);
  g.bezierCurveTo(x - w * 0.95, y + len + w * 0.4, x - w * 0.7, y + len + w * 1.5, x, y + len + w * 1.5);
  g.bezierCurveTo(x + w * 0.7, y + len + w * 1.5, x + w * 0.95, y + len + w * 0.4, x + w * 0.42, y + len - w);
  g.lineTo(x + w * 0.5, y + Math.min(len * 0.4, w * 5));
  g.quadraticCurveTo(x + w * 0.55, y + w * 1.2, x + w * 1.7, y);
  g.fill();
}

// Spatten die van een punt wegvliegen, langgerekt in de vliegrichting
function splatter(g, R, x, y, n, reach, from = 0, to = 6.283, near = 0) {
  for (let i = 0; i < n; i++) {
    const a = from + R() * (to - from), d = near + (reach - near) * R() ** 1.6, s = (1 - d / reach) * 5.5 * R() ** 4 + 0.6 + R() * 1.3;
    g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a);
    g.beginPath(); g.ellipse(0, 0, s * (1 + R() * 2.4), s, 0, 0, 7); g.fill(); g.restore();
  }
}

const blurred = (c, r) => {
  const [o, g] = sheet(c.width); g.filter = `blur(${r}px)`; g.drawImage(c, 0, 0);
  return g.getImageData(0, 0, c.width, H).data;
};

function paint(words, number) {
  const [, probe] = sheet(8, 8);
  probe.font = `700 ${SIZE}px ${FONT}`;
  const textW = Math.ceil(probe.measureText(words).width), zeroW = number ? 175 * number.length : 0;
  const W = PAD * 2 + textW + (number ? zeroW + 30 : 0), R = rng(23);

  // ---- letters ----
  const [T, t] = sheet(W);
  t.font = probe.font; t.fillStyle = '#fff'; t.fillText(words, PAD, BASE);
  const solid = t.getImageData(0, 0, W, H).data;
  // afgesprongen randjes en krassen
  t.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { t.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.6})`; const s = R() ** 5 * 6 + 0.5; t.beginPath(); t.ellipse(PAD + R() * textW, 80 + R() * 270, s, s * (0.4 + R() * 0.6), R() * 3, 0, 7); t.fill(); }

  // ---- bloed ----
  const [B, b] = sheet(W);
  b.fillStyle = b.strokeStyle = '#fff'; b.lineCap = b.lineJoin = 'round';
  // trekt van onderen in de letters op, met een grillige rand
  const wave = [R() * 9, R() * 9, R() * 9];
  const level = (x) => BASE - 36 - 24 * Math.sin(x * 0.011 + wave[0]) - 16 * Math.sin(x * 0.037 + wave[1]) - 7 * Math.sin(x * 0.11 + wave[2]);
  b.beginPath(); b.moveTo(0, H); for (let x = 0; x <= W; x += 3) b.lineTo(x, level(x)); b.lineTo(W, H); b.fill();
  for (let i = 0; i < 70; i++) { const x = PAD + R() * textW; b.beginPath(); b.arc(x, level(x) - R() * 34, 1 + R() ** 2 * 7, 0, 7); b.fill(); }
  b.globalCompositeOperation = 'destination-in'; b.drawImage(T, 0, 0); b.globalCompositeOperation = 'source-over';
  // druppels hangen aan de onderkant van de letters
  let last = -99;
  for (let x = PAD; x < PAD + textW; x++) {
    let y = BASE + 60; while (y > BASE - 40 && solid[(y * W + x) * 4 + 3] < 200) y--;
    if (y <= BASE - 40 || x - last < 17 || R() > 0.045) continue;
    last = x; const big = R();
    drip(b, x, y - 5, 6 + big ** 3 * 175, 3 + big * 4.5 * R() + R() * 1.5);
  }
  // cijfer: met een vinger geschreven, een paar halen over elkaar
  const zx = PAD + textW + 45 + (zeroW - 30) / 2, zy = 205;
  if (number === '0') {
    for (let k = 0; k < 9; k++) {
      const off = (k - 4) * 3.4; b.lineWidth = 7 + R() * 7; b.globalAlpha = k === 0 || k === 8 ? 0.75 : 1; b.beginPath();
      const a0 = -1.9 + R() * 0.25, a1 = a0 + 6.0 + R() * 0.75;
      for (let a = a0; a < a1; a += 0.05) { const w = 1 + 0.02 * Math.sin(a * 3 + k), q = a + 0.12; b.lineTo(zx + Math.cos(q) * (60 + off) * w + Math.sin(a) * -7, zy + Math.sin(a) * (106 + off) * w); }
      b.stroke();
    }
    b.globalAlpha = 1;
    for (const [dx, y, len, w] of [[-50, 262, 118, 8], [-26, 300, 60, 6], [-4, 311, 165, 10.5], [24, 304, 36, 5.5], [47, 272, 92, 7.5], [-64, 215, 40, 5], [10, 104, 34, 5]]) drip(b, zx + dx, y, len, w);
  } else if (number) {
    b.font = probe.font; b.textAlign = 'center'; b.fillText(number, zx, BASE);
    for (let i = 0; i < 5; i++) drip(b, zx + (i - 2) * zeroW * 0.12, BASE - 14, 20 + R() * 120, 5 + R() * 4);
  }
  splatter(b, R, zx, zy, 150, 250, 0, 6.283, 85); splatter(b, R, zx + 40, zy - 60, 70, 170, -1.4, 0.3);
  splatter(b, R, PAD + textW * 0.16, 215, 110, 200, 2.4, 4.6); splatter(b, R, PAD + textW * 0.55, 270, 70, 230);

  // ---- samenstellen met licht van linksboven ----
  const I = (g) => g.getImageData(0, 0, W, H);
  const letters = I(t).data, blood = I(b).data, hl = blurred(T, 2.2), hb = blurred(B, 4), hs = blurred(B, 1.4);
  const [C, c] = sheet(W), out = c.createImageData(W, H), D = out.data, row = W * 4;
  const grit = new Float32Array(4096).map(() => R() - 0.5);
  const L = [-0.42, -0.62, 0.66], HV = [-0.23, -0.34, 0.912]; // lichtrichting, en halverwege naar de kijker
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4 + 3, aL = letters[i] / 255, aB = blood[i] / 255;
    if (aL + aB < 0.004) continue;
    const light = (h, k) => { const nx = (h[i - 4] - h[i + 4]) / 255 * k, ny = (h[i - row] - h[i + row]) / 255 * k, q = 1 / Math.hypot(nx, ny, 1); return [(nx * L[0] + ny * L[1] + L[2]) * q, Math.max(0, (nx * HV[0] + ny * HV[1] + HV[2]) * q)]; };
    let r = 0, g = 0, bl = 0;
    if (aL > 0) {
      const [d] = light(hl, 2.4), n = 1 + grit[(x * 13 + y * 577) & 4095] * 0.16, v = Math.max(0.14, 0.2 + d) * n * (1.04 - 0.42 * Math.max(0, (y - 110) / 190)) * (0.93 + 0.07 * Math.sin(x * 0.031 + Math.sin(y * 0.047) * 2) * Math.sin(y * 0.06 + x * 0.013));
      r = 248 * v; g = 238 * v; bl = 216 * v; // oud bot
    }
    if (aB > 0) {
      const [d] = light(hb, 7), [, s] = light(hs, 3.2), thick = hb[i] / 255, v = Math.max(0.12, 0.25 + d * 0.95);
      const sp = 240 * s ** 60 * (s < 0.9995 || thick < 0.97 ? 1 : 0.25) * Math.min(1, thick * 1.2) * Math.abs(d - 0.66 > 0 ? 1 : 0.16);
      const R1 = (158 - 66 * thick) * v + sp, G1 = (9 - 5 * thick) * v + sp * 0.72, B1 = (11 - 5 * thick) * v + sp * 0.68;
      r += (R1 - r) * aB; g += (G1 - g) * aB; bl += (B1 - bl) * aB;
    }
    D[i - 3] = r; D[i - 2] = g; D[i - 1] = bl; D[i] = 255 * (aL + aB - aL * aB);
  }
  c.putImageData(out, 0, 0);
  return C;
}

export async function drawTitle(el) {
  const name = el.textContent.trim(), [, words, number = ''] = name.match(/^(.*?)(?:\s+(\d+))?$/);
  el.setAttribute('aria-label', name);
  try { await document.fonts.load(`700 ${SIZE}px ${FONT}`, name); } catch { /* dan met een gewone letter */ }
  const c = paint(words, number);
  c.setAttribute('aria-hidden', 'true');
  el.replaceChildren(c);
  el.classList.add('drawn');
}
