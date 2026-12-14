import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { pbr, worldUV } from '../../engine/textures.js';
import { Door } from '../../engine/door.js';
import { H } from './building.js';

// Het appartement op de eerste verdieping links, precies naar de plattegrond.
// Omrekening plattegrond -> wereld: x = -8.6 + X, z = 0.34 - D (X en D in meters vanaf
// de linker binnenmuur en de binnenkant van het woonkamerraam). Voorkant = +z, achterkant = -z.

const F = H.F1; // vloer
const C = F + 2.8; // plafond (H = 2.82 m op de tekening)
const DOOR_H = 2.05;
const DH = F + 2.55; // deuropening inclusief bovenlicht
const UP = new THREE.Vector3(0, 1, 0);

// Ruimtes als veelhoeken in (x, z). Volgorde maakt niet uit, de binnenkant wordt zelf bepaald.
export const ROOMS = {
  woon: [[-8.6, 0.34], [-6.2, 0.34], [-5.51, -0.31], [-5.02, -0.31], [-5.02, -4.06], [-6.03, -4.06], [-6.03, -4.42], [-7.95, -4.42], [-8.6, -3.77]],
  eet: [[-8.6, -5.33], [-7.95, -4.71], [-6.03, -4.71], [-6.03, -5.0], [-5.38, -5.0], [-5.38, -8.54], [-8.6, -8.54]],
  keuken: [[-5.24, -6.01], [-3.29, -6.01], [-3.29, -8.54], [-5.24, -8.54]],
  slaap2: [[-3.17, -6.0], [-1.6, -6.0], [-1.6, -6.55], [-0.99, -6.55], [-0.99, -8.54], [-3.17, -8.54]],
  bad: [[-3.75, -8.89], [-0.99, -8.89], [-0.99, -9.97], [-3.75, -9.97]],
  slaap1: [[-4.85, -0.35], [-1.68, -0.35], [-1.68, -2.67], [-4.85, -2.67]],
  entree: [[-4.9, -2.84], [-3.88, -2.84], [-3.88, -4.91], [-2.41, -4.91], [-2.41, -4.26], [-0.99, -4.26], [-0.99, -5.82], [-5.26, -5.82], [-5.26, -4.91], [-4.9, -4.91]],
  toilet: [[-3.71, -3.98], [-2.57, -3.98], [-2.57, -4.75], [-3.71, -4.75]],
  kast: [[-3.71, -2.96], [-2.57, -2.96], [-2.57, -3.81], [-3.71, -3.81]],
  balkon: [[-8.72, -8.89], [-3.88, -8.89], [-3.88, -9.97], [-8.72, -9.97]],
};

// ---------- kleine helpers ----------

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function marbleTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a6a62'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(${200 + Math.random() * 40},${190 + Math.random() * 40},${180 + Math.random() * 40},${0.08 + Math.random() * 0.2})`;
      g.lineWidth = 0.5 + Math.random() * 2.5;
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (Math.random() - 0.3) * 40; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,40,40,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
}

function tileTex(color, grout, n = 8) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = Math.random() * 14 - 7;
      g.fillStyle = shade(color, v);
      g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,60,30,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 6 + Math.random() * 40); }
  });
}

function shade(hex, v) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + v)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + v)), b = Math.max(0, Math.min(255, (n & 255) + v));
  return `rgb(${r},${g},${b})`;
}

function sheetTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8b2a4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(90,80,60,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(110,90,50,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 5 + Math.random() * 30, 0, 7); g.fill(); }
  });
}

function rugTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a1c18'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6a4a2a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = '#24302c'; g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#5a3a22'; g.beginPath(); g.arc(w / 2, h / 2, 90 - i * 9, 0, 7); g.globalAlpha = 0.25; g.fill(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, false);
}

function paperTex() {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#cfc6b2'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,40,40,0.35)';
    for (let y = 8; y < h - 6; y += 5) g.fillRect(6, y, 20 + Math.random() * 30, 1.5);
  }, false);
}

// Doek over een meubel: box met hobbelige bovenkant en hangende randen.
function sheetedGeo(w, h, d, seed = 1) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = new THREE.BoxGeometry(w + 0.06, h, d + 0.06, 8, 4, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const top = (y + h / 2) / h;
    y += (rnd() - 0.5) * 0.04 + Math.sin(x * 7 + z * 3) * 0.02 * top;
    const flare = (1 - top) * 0.05;
    x *= 1 + flare * (0.5 + rnd()); z *= 1 + flare * (0.5 + rnd());
    if (top > 0.95) { x *= 0.96; z *= 0.96; y -= Math.abs(x) * 0.05; }
    p.setXYZ(i, x, y, z);
  }
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
}


// Seeded random, zodat de kamer elke keer hetzelfde oogt
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

// Schilderijen en foto's (zelf getekend, geen beeld uit de referentie)
function artTex(kind, seed = 1) {
  const R = rng(seed);
  return canvasTex(256, 256, (g, w, h) => {
    if (kind === 'abstract') {
      // modern doek: grote vlakken in warme kleuren
      const pal = [['#c9a46a', '#7a3b2a', '#2e3a44', '#d8cfbd'], ['#e0d8c8', '#a33a2a', '#1e2430', '#c78a3a'], ['#3e5a5a', '#d9c7a0', '#8a2a22', '#efe6d4']][seed % 3];
      g.fillStyle = pal[3]; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = pal[Math.floor(R() * 3)]; g.globalAlpha = 0.55 + R() * 0.4;
        g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 90, 15 + R() * 70, R() * 3, 0, 7); g.fill();
      }
      g.globalAlpha = 0.9; g.strokeStyle = '#141414'; g.lineWidth = 3 + R() * 4;
      g.beginPath(); g.moveTo(R() * w, 0); g.bezierCurveTo(R() * w, h * 0.4, R() * w, h * 0.6, R() * w, h); g.stroke();
    } else if (kind === 'city') {
      // blauwe stadsprint: skyline weerspiegeld in water
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9ec4e0'); sky.addColorStop(0.55, '#3a6a9a'); sky.addColorStop(1, '#1a2c48');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      let x = 0;
      while (x < w) { const bw = 10 + R() * 26, bh = 30 + R() * 90; g.fillStyle = `rgba(20,40,70,${0.7 + R() * 0.3})`; g.fillRect(x, h * 0.58 - bh, bw, bh); g.globalAlpha = 0.35; g.fillRect(x, h * 0.58, bw, bh * 0.6); g.globalAlpha = 1; x += bw + R() * 4; }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,230,160,0.7)'; g.fillRect(R() * w, h * 0.3 + R() * h * 0.25, 2, 3); }
    } else if (kind === 'mountain') {
      // panorama van bergen met sneeuw
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5a7a9a'); sky.addColorStop(1, '#d8d0c0');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (const [base, col, amp] of [[0.55, '#4a5a6a', 0.35], [0.7, '#2a3a3a', 0.25], [0.85, '#1a2418', 0.15]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let xx = 0; xx <= w; xx += 8) g.lineTo(xx, h * base - Math.abs(Math.sin(xx * 0.03 + base * 9) + Math.sin(xx * 0.011)) * h * amp * 0.6);
        g.lineTo(w, h); g.fill();
        if (base < 0.6) { g.fillStyle = 'rgba(240,240,235,0.8)'; for (let xx = 0; xx <= w; xx += 8) { const y = h * base - Math.abs(Math.sin(xx * 0.03 + base * 9) + Math.sin(xx * 0.011)) * h * amp * 0.6; if (y < h * 0.36) g.fillRect(xx, y, 8, 6); } }
      }
    } else if (kind === 'balloon') {
      // luchtballon boven een landschap
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#6f9cc4'); sky.addColorStop(1, '#e8d6b0');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a6e3a'; g.beginPath(); g.moveTo(0, h * 0.8); g.quadraticCurveTo(w * 0.4, h * 0.66, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      const cx = w * 0.55, cy = h * 0.38, r = 52;
      const cols = ['#c43a2a', '#e8b83a', '#2a6ab0', '#e8e0d0'];
      for (let i = 0; i < 8; i++) {
        g.fillStyle = cols[i % 4]; g.beginPath();
        g.moveTo(cx, cy + r * 1.25);
        const a0 = -Math.PI + (i / 8) * Math.PI, a1 = -Math.PI + ((i + 1) / 8) * Math.PI;
        g.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r * 0.2);
        g.arc(cx, cy, r, a0, a1); g.closePath(); g.fill();
      }
      g.fillStyle = '#6a4424'; g.fillRect(cx - 9, cy + r * 1.35, 18, 14);
    } else if (kind === 'photo') {
      // zwart-wit foto in een passe-partout
      g.fillStyle = '#e6e2da'; g.fillRect(0, 0, w, h);
      const ph = g.createLinearGradient(0, 40, 0, h - 40); ph.addColorStop(0, '#8a8a8a'); ph.addColorStop(1, '#2a2a2a');
      g.fillStyle = ph; g.fillRect(40, 40, w - 80, h - 80);
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${R() > 0.5 ? 230 : 10},${0},${0},0)`; }
      g.fillStyle = '#1a1a1a'; g.globalAlpha = 0.8;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(60 + R() * (w - 120), 110 + R() * 80, 8 + R() * 30, 20 + R() * 50, 0, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.08})`; g.fillRect(40 + R() * (w - 80), 40 + R() * (h - 80), 1, 1); }
    } else if (kind === 'books') {
      // boekenrug-rijen
      g.fillStyle = '#1a120c'; g.fillRect(0, 0, w, h);
      for (let row = 0; row < 4; row++) {
        let x = 0;
        while (x < w) {
          const bw = 6 + R() * 14, bh = 40 + R() * 20;
          g.fillStyle = `hsl(${R() * 360},${20 + R() * 40}%,${18 + R() * 30}%)`;
          g.fillRect(x, row * 64 + (64 - bh), bw - 1, bh);
          g.fillStyle = 'rgba(220,200,150,0.35)'; g.fillRect(x + 2, row * 64 + (64 - bh) + 8, bw - 5, 2);
          x += bw;
          if (R() < 0.05) x += 14;
        }
      }
    } else if (kind === 'tv') {
      g.fillStyle = '#050608'; g.fillRect(0, 0, w, h);
      const sh = g.createRadialGradient(w * 0.3, h * 0.3, 5, w * 0.3, h * 0.3, w * 0.7); sh.addColorStop(0, 'rgba(80,90,100,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.fillRect(0, 0, w, h);
    } else if (kind === 'plaid') {
      g.fillStyle = '#26406a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = 'rgba(120,160,210,0.35)'; g.fillRect(i * 32, 0, 10, h); g.fillRect(0, i * 32, w, 10);
        g.fillStyle = 'rgba(10,20,40,0.4)'; g.fillRect(i * 32 + 18, 0, 4, h); g.fillRect(0, i * 32 + 18, w, 4);
      }
    } else if (kind === 'bedspread') {
      g.fillStyle = '#2f4f86'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${R() > 0.5 ? 255 : 0},${R() > 0.5 ? 255 : 0},255,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 2, 2); }
      for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(15,25,50,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, i * 32 + R() * 8); g.bezierCurveTo(w * 0.3, i * 32 + R() * 20, w * 0.6, i * 32 - R() * 20, w, i * 32 + R() * 8); g.stroke(); }
    } else if (kind === 'record') {
      g.fillStyle = '#d8a030'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(w / 2, h / 2, 90, 0, 7); g.fill();
      g.fillStyle = '#b02a20'; g.beginPath(); g.arc(w / 2, h / 2, 26, 0, 7); g.fill();
    } else if (kind === 'leather') {
      g.fillStyle = '#7a3e1c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${R() > 0.6 ? 160 : 40},${R() > 0.6 ? 90 : 20},20,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 2 + R() * 3, 1 + R() * 2); }
      for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(30,12,4,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(R() * w, R() * h); g.lineTo(R() * w, R() * h); g.stroke(); }
    }
    // stof en vergeling over alles heen
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(120,100,60,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 3, 3); }
  }, kind === 'leather' || kind === 'plaid' || kind === 'bedspread' || kind === 'books');
}

// Muurvlek: donkere schimmel/vocht onderaan of in een hoek (transparant)
function stainTex(seed = 3) {
  const R = rng(seed);
  const t = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = R() * w, y = h * 0.35 + R() * h * 0.65, r = 8 + R() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(30,26,16,${0.12 + R() * 0.2})`); gr.addColorStop(1, 'rgba(30,26,16,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(40,30,15,${R() * 0.25})`; g.lineWidth = 1 + R() * 2; const x = R() * w; g.beginPath(); g.moveTo(x, h * 0.2 + R() * 60); g.lineTo(x + (R() - 0.5) * 8, h); g.stroke(); }
  }, false);
  return t;
}


// ---------- verval: vuil, schimmel, waterschade, spinrag ----------
function grimeTex(seed, kind = 'wall') {
  const R = rng(seed);
  const W = kind === 'wall' ? 512 : 256, Hh = 256;
  return canvasTex(W, Hh, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const blob = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    if (kind === 'wall') {
      // algemene vergrauwing
      for (let i = 0; i < 60; i++) blob(R() * w, R() * h, 30 + R() * 90, '40,34,24', 0.08 + R() * 0.12);
      // lekstrepen van boven
      for (let i = 0; i < 26; i++) {
        const x = R() * w, len = 40 + R() * 180, wd = 2 + R() * 10;
        const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, `rgba(70,50,25,${0.35 + R() * 0.3})`); gr.addColorStop(1, 'rgba(70,50,25,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + wd, 0); g.lineTo(x + wd * 0.4 + (R() - 0.5) * 6, len); g.closePath(); g.fill();
      }
      // vochtrand en schimmel onderaan
      for (let i = 0; i < 40; i++) blob(R() * w, h - R() * 70, 15 + R() * 50, '28,32,18', 0.25 + R() * 0.3);
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${10 + R() * 30},${20 + R() * 30},${10},${R() * 0.5})`; const y = h - Math.pow(R(), 2) * h * 0.5; g.fillRect(R() * w, y, 1 + R() * 2, 1 + R() * 2); }
      // schimmel in de bovenhoeken
      for (const cx of [0, w]) for (let i = 0; i < 25; i++) blob(cx + (cx ? -1 : 1) * R() * 90, R() * 70, 10 + R() * 35, '15,18,12', 0.3 + R() * 0.3);
      // afgebladderde plekken (lichter) en krassen
      for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(210,200,180,${0.15 + R() * 0.2})`; g.beginPath(); const x = R() * w, y = R() * h * 0.8; g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x + (R() - 0.3) * 40, y + (R() - 0.3) * 30); g.fill(); }
      for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(30,25,20,${R() * 0.4})`; g.lineWidth = 0.5 + R(); g.beginPath(); const x = R() * w, y = h * 0.3 + R() * h * 0.6; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 10); g.stroke(); }
      // scheuren
      for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 1; g.beginPath(); let x = R() * w, y = R() * h * 0.4; g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (R() - 0.5) * 18; y += R() * 12; g.lineTo(x, y); } g.stroke(); }
    } else if (kind === 'ceiling') {
      // waterkringen en schimmel
      for (let i = 0; i < 5; i++) { const x = R() * w, y = R() * h, r = 20 + R() * 50; blob(x, y, r, '90,60,20', 0.35); g.strokeStyle = 'rgba(80,50,15,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.stroke(); }
      for (let i = 0; i < 40; i++) blob(R() * w, R() * h, 8 + R() * 25, '20,22,14', 0.2 + R() * 0.3);
    } else {
      // vloer: stof, aangekoekt vuil, voetstappen, kruimels
      for (let i = 0; i < 50; i++) blob(R() * w, R() * h, 15 + R() * 50, '50,42,30', 0.15 + R() * 0.25);
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${40 + R() * 40},${35 + R() * 30},${25},${R() * 0.6})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,24,16,0.25)'; g.beginPath(); g.ellipse(R() * w, R() * h, 6, 14, R() * 3, 0, 7); g.fill(); }
    }
  }, true);
}

function webTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,220,210,0.55)'; g.lineWidth = 0.8;
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w * 1.2, Math.sin(a) * h * 1.2); g.stroke(); }
    for (let r = 10; r < w; r += 9 + Math.random() * 6) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; const rr = r * (0.9 + Math.random() * 0.2); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    g.fillStyle = 'rgba(200,200,190,0.15)'; g.fillRect(0, 0, w * 0.3, h * 0.3);
  }, false);
}

// Patchwork-body voor de linker gitaar (zoals op de foto: kleurvlakken)
function patchworkTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const cols = ['#d8b020', '#3a8a3a', '#b02a1a', '#1a1a1a', '#e8d8a0', '#2a5a8a'];
    for (let i = 0; i < 14; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(Math.random() * w, Math.random() * h); for (let k = 0; k < 4; k++) g.lineTo(Math.random() * w, Math.random() * h); g.fill(); }
    g.strokeStyle = '#111'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(Math.random() * w, 0); g.lineTo(Math.random() * w, h); g.stroke(); }
  }, false);
}

// ---------- het appartement ----------

export function buildApartment(level, scene) {
  const r = level.engine.renderer.renderer;
  const env = level.env;
  const art = (kind, seed) => new THREE.MeshStandardMaterial({ map: artTex(kind, seed), roughness: 0.6 });
  const M = {
    plaster: pbr('plastered_wall_02', r, { color: 0xa09684 }),
    plasterDirty: pbr('plastered_wall_02', r, { color: 0x9c9384 }),
    red: pbr('plastered_wall_02', r, { color: 0xa83224 }),
    paintGrey: pbr('plastered_wall_02', r, { color: 0x6c6c68 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.95 }),
    floor: pbr('laminate_floor_02', r, { color: 0x9a8a78, roughness: 0.75 }),
    woodFloor: pbr('fine_grained_wood', r, { color: 0x8a6a4a, roughness: 0.6, roughnessMap: null, aoMap: null }),
    tileFloor: pbr('floor_tiles_02', r, { color: 0x6a6660 }),
    kitchenFloor: new THREE.MeshStandardMaterial({ map: tileTex('#2a2a2c', '#1a1a1a', 6), roughness: 0.5, envMap: env, envMapIntensity: 0.4 }),
    tileWhite: new THREE.MeshStandardMaterial({ map: tileTex('#d8d4ca', '#8a8478', 10), roughness: 0.25, envMap: env, envMapIntensity: 0.6 }),
    tileBeige: new THREE.MeshStandardMaterial({ map: tileTex('#c8b89a', '#8a7a60', 6), roughness: 0.3, envMap: env, envMapIntensity: 0.5 }),
    tileDark: new THREE.MeshStandardMaterial({ map: tileTex('#4a4c50', '#2a2a2a', 4), roughness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.5 }),
    wood: pbr('fine_grained_wood', r, { color: 0xc08060, roughness: 0.45, roughnessMap: null, aoMap: null }),
    woodDark: pbr('fine_grained_wood', r, { color: 0x4a2c20, roughness: 0.5, roughnessMap: null, aoMap: null }),
    blackWood: pbr('fine_grained_wood', r, { color: 0x1c1a18, roughness: 0.7, roughnessMap: null, aoMap: null }),
    doorPaint: new THREE.MeshStandardMaterial({ color: 0xd2ccbe, roughness: 0.45 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xd0ccc2, roughness: 0.35, envMap: env, envMapIntensity: 0.3 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTex(), roughness: 0.2, envMap: env, envMapIntensity: 0.8 }),
    sheet: new THREE.MeshStandardMaterial({ map: sheetTex(), roughness: 1, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.2, metalness: 1, envMap: env }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x8a8e90, roughness: 0.04, metalness: 1, envMap: env, envMapIntensity: 1.4 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.6, envMap: env }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.15, envMap: env, envMapIntensity: 0.8 }),
    glassFrost: new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.6, transparent: true, opacity: 0.55, envMap: env }),
    glassClear: new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.05, transparent: true, opacity: 0.25, envMap: env, envMapIntensity: 1.5, depthWrite: false }),
    mattress: new THREE.MeshStandardMaterial({ map: sheetTex(), color: 0xa09070, roughness: 1 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 1 }),
    fabricGrey: new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 1 }),
    linen: new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 1 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x1f6a6a, roughness: 1 }),
    blind: new THREE.MeshStandardMaterial({ color: 0x8a1c16, roughness: 0.9, side: THREE.DoubleSide }),
    slat: new THREE.MeshStandardMaterial({ color: 0xc8c4b8, roughness: 0.5, side: THREE.DoubleSide }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x4a3a1a, roughness: 1, side: THREE.DoubleSide }),
    pot: new THREE.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.8 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 }),
    paper: new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 1, side: THREE.DoubleSide }),
    picture: new THREE.MeshStandardMaterial({ color: 0x1c1814, roughness: 0.4, envMap: env, envMapIntensity: 0.5 }),
    leather: new THREE.MeshStandardMaterial({ map: artTex('leather', 5), roughness: 0.45, envMap: env, envMapIntensity: 0.4 }),
    bedspread: new THREE.MeshStandardMaterial({ map: artTex('bedspread', 6), roughness: 1 }),
    plaid: new THREE.MeshStandardMaterial({ map: artTex('plaid', 7), roughness: 1, side: THREE.DoubleSide }),
    books: new THREE.MeshStandardMaterial({ map: artTex('books', 8), roughness: 0.8 }),
    tv: new THREE.MeshStandardMaterial({ map: artTex('tv', 9), roughness: 0.05, envMap: env, envMapIntensity: 1 }),
    record: new THREE.MeshStandardMaterial({ map: artTex('record', 10), roughness: 0.5 }),
    art1: art('abstract', 0), art2: art('abstract', 1), art3: art('abstract', 2),
    city1: art('city', 21), city2: art('city', 22), city3: art('city', 23), mountain: art('mountain', 24),
    ivy: new THREE.MeshStandardMaterial({ color: 0x2a3a1a, roughness: 1, side: THREE.DoubleSide }),
    underLight: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc070, emissiveIntensity: 0.6 }),
    grime1: new THREE.MeshStandardMaterial({ map: grimeTex(31), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grime2: new THREE.MeshStandardMaterial({ map: grimeTex(32), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grime3: new THREE.MeshStandardMaterial({ map: grimeTex(33), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grimeCeil: new THREE.MeshStandardMaterial({ map: grimeTex(34, 'ceiling'), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grimeFloor: new THREE.MeshStandardMaterial({ map: grimeTex(35, 'floor'), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    web: new THREE.MeshStandardMaterial({ map: webTex(), transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide }),
    hole: new THREE.MeshBasicMaterial({ color: 0x050403 }),
    patchwork: new THREE.MeshStandardMaterial({ map: patchworkTex(), roughness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    maple: new THREE.MeshStandardMaterial({ color: 0xc89a5a, roughness: 0.35 }),
    amberGlass: new THREE.MeshStandardMaterial({ color: 0xd8b060, roughness: 0.3, transparent: true, opacity: 0.8, envMap: env, envMapIntensity: 1, side: THREE.DoubleSide }),
    lampWarm: new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffa040, emissiveIntensity: 1.4, side: THREE.DoubleSide }),
    guitarSunburst: new THREE.MeshStandardMaterial({ color: 0xa04812, roughness: 0.25, envMap: env, envMapIntensity: 0.8 }),
    guitarWhite: new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.2, envMap: env, envMapIntensity: 0.8 }),
    guitarRed: new THREE.MeshStandardMaterial({ color: 0x6a1410, roughness: 0.25, envMap: env, envMapIntensity: 0.8 }),
    redTowel: new THREE.MeshStandardMaterial({ color: 0x8a1a18, roughness: 1 }),
    balloon: art('balloon', 3),
    photo1: art('photo', 11), photo2: art('photo', 12), photo3: art('photo', 13),
    stain: new THREE.MeshStandardMaterial({ map: stainTex(4), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    ember: new THREE.MeshStandardMaterial({ color: 0x100000, emissive: 0xff3a08, emissiveIntensity: 0.35, roughness: 0.6 }),
    brick: level.M.brick,
    concrete: level.M.concrete,
    frame: level.M.frame,
  };
  for (const k of ['plaster', 'plasterDirty', 'red', 'paintGrey', 'ceiling', 'tileWhite', 'tileBeige', 'tileDark']) M[k].shadowSide = THREE.DoubleSide;

  const b = new Batch();
  const tiles = { plaster: 2.2, plasterDirty: 2.2, red: 2.2, paintGrey: 2.2, ceiling: 2, floor: 1.6, woodFloor: 1.2, tileFloor: 1.2, kitchenFloor: 1.8, tileWhite: 1.5, tileBeige: 1.2, tileDark: 1.2, wood: 1, woodDark: 1, blackWood: 1.2, marble: 0.8, sheet: 1.2, mattress: 1.4, brick: 1.5, concrete: 2, leather: 0.8, bedspread: 1.6, plaid: 0.8, linen: 1 };
  const keepUV = new Set(['grime1', 'grime2', 'grime3', 'grimeCeil', 'grimeFloor', 'web', 'patchwork', 'city1', 'city2', 'city3', 'mountain', 'rug', 'paper', 'art1', 'art2', 'art3', 'balloon', 'photo1', 'photo2', 'photo3', 'books', 'tv', 'record', 'stain']);
  const noShadow = new Set(['amberGlass', 'grime1', 'grime2', 'grime3', 'grimeCeil', 'grimeFloor', 'web', 'hole', 'lampWarm', 'underLight', 'ivy', 'glassFrost', 'glassClear', 'rug', 'paper', 'stain', 'slat', 'blind']);
  for (const [k, mat] of Object.entries(M)) {
    b.material(k, mat, { tile: tiles[k] || 1, keepUV: keepUV.has(k), castShadow: !noShadow.has(k), receiveShadow: !(k === 'glassClear' || k === 'stain' || k === 'hole' || k === 'lampWarm') });
  }

  const colliders = [];
  const solid = (x0, z0, x1, z1) => colliders.push({ type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  const box = (k, x0, y0, z0, x1, y1, z1) => b.box(k, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));

  // Lokaal assenstelsel op een plek in de kamer: lokale +z wijst de kamer in (ry = draaiing om y).
  const at = (x, z, ry = 0, y = F) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const facing = (nx, nz) => Math.atan2(nx, nz);
  const lbox = (k, m, x0, y0, z0, x1, y1, z1) => {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b.add(k, g, m);
  };
  const lgeo = (k, m, g) => b.add(k, g, m);
  const lsolid = (m, x0, z0, x1, z1) => {
    const ps = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(m));
    solid(Math.min(...ps.map((p) => p.x)), Math.min(...ps.map((p) => p.z)), Math.max(...ps.map((p) => p.x)), Math.max(...ps.map((p) => p.z)));
  };

  // ---- Openingen (deuren en ramen) op de hartlijn van de muur ----
  // axis 'z': muur ligt op vaste z (loopt langs x); 'x': muur op vaste x. th = halve muurdikte.
  const OPEN = [
    { id: 'woon', axis: 'x', c: -4.96, th: 0.06, s: [-3.89, -3.16], y: [F, DH] },
    { id: 'slaap1', axis: 'z', c: -2.755, th: 0.085, s: [-4.81, -4.0], y: [F, DH] },
    { id: 'kast', axis: 'x', c: -3.795, th: 0.085, s: [-3.75, -3.2], y: [F, F + 2.05], transom: false },
    { id: 'toilet', axis: 'z', c: -4.83, th: 0.08, s: [-3.53, -2.87], y: [F, F + 2.05], transom: false },
    { id: 'eet', axis: 'x', c: -5.32, th: 0.06, s: [-5.73, -5.0], y: [F, DH] },
    { id: 'keuken', axis: 'z', c: -5.915, th: 0.095, s: [-4.73, -4.12], y: [F, DH] },
    { id: 'slaap2', axis: 'z', c: -5.91, th: 0.09, s: [-3.02, -2.29], y: [F, DH] },
    { id: 'bad', axis: 'z', c: -8.715, th: 0.175, s: [-2.86, -2.04], y: [F, F + 2.1], transom: false },
    { id: 'suite', axis: 'z', c: -4.565, th: 0.145, s: [-7.75, -6.28], y: [F, DH] },
    { id: 'balkon', axis: 'z', c: -8.715, th: 0.175, s: [-8.4, -7.5], y: [F, DH], outside: true },
    { id: 'achterdeur', axis: 'z', c: -8.715, th: 0.175, s: [-4.85, -4.08], y: [F, DH], outside: true },
    { id: 'voordeur', axis: 'x', c: -0.92, th: 0.08, s: [-5.2, -4.3], y: [F, F + 2.1], noFrame: true },
    { id: 'raamWoon', axis: 'z', c: 0.49, th: 0.15, s: [-8.25, -6.2], y: [H.sill1, H.head1], window: true },
    { id: 'raamSlaap', axis: 'z', c: -0.175, th: 0.175, s: [-3.3, -1.9], y: [H.sill1, H.head1], window: true },
    { id: 'raamEet', axis: 'z', c: -8.715, th: 0.175, s: [-7.22, -5.59], y: [F + 0.85, F + 2.4], window: true, outside: true },
    { id: 'raamBad', axis: 'z', c: -10.03, th: 0.07, s: [-2.6, -1.8], y: [F + 1.3, F + 2.2], window: true, outside: true, frost: true },
  ];

  let grimeN = 0;
  const webs = [];
  // ---- Kamer bouwen uit een veelhoek ----
  function room(poly, { floor = 'floor', wall = 'plaster', keys = {}, wainscot = null, ceil = C, diag = {}, skip = new Set(), trim = true } = {}) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; area += x0 * z1 - x1 * z0; }
    const sgn = area > 0 ? 1 : -1;
    // vloer en plafond
    const fs = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const fg = new THREE.ShapeGeometry(fs); fg.rotateX(-Math.PI / 2); fg.translate(0, F, 0); b.add(floor, fg);
    const cs = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));
    const cg = new THREE.ShapeGeometry(cs); cg.rotateX(Math.PI / 2); cg.translate(0, ceil, 0); b.add('ceiling', cg);
    {
      const fd = new THREE.ShapeGeometry(fs), cd = new THREE.ShapeGeometry(cs);
      for (const g of [fd, cd]) { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 2.6, uv.getY(k) / 2.6); }
      fd.rotateX(-Math.PI / 2); fd.translate(0, F + 0.002, 0); b.add('grimeFloor', fd);
      cd.rotateX(Math.PI / 2); cd.translate(0, ceil - 0.002, 0); b.add('grimeCeil', cd);
    }
    // spinrag in de bolle bovenhoeken
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], a = poly[(i + poly.length - 1) % poly.length], c = poly[(i + 1) % poly.length];
      const e1 = [a[0] - p[0], a[1] - p[1]], e2 = [c[0] - p[0], c[1] - p[1]];
      const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
      const cross = e2[0] * e1[1] - e2[1] * e1[0];
      if (cross * sgn <= 0 || l1 < 0.6 || l2 < 0.6) continue;
      const s1 = 0.35 + ((i * 7) % 5) * 0.08;
      const q1 = [p[0] + e1[0] / l1 * s1, p[1] + e1[1] / l1 * s1], q2 = [p[0] + e2[0] / l2 * s1, p[1] + e2[1] / l2 * s1];
      webs.push([p, q1, q2, ceil, s1]);
    }
    const edges = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      const d = [dx / len, dz / len];
      const n = sgn > 0 ? [-d[1], d[0]] : [d[1], -d[0]];
      const t = new THREE.Vector3(n[1], 0, -n[0]);
      const tdotd = t.x * d[0] + t.z * d[1];
      const origin = tdotd > 0 ? a : c;
      const toU = (x, z) => (x - origin[0]) * t.x + (z - origin[1]) * t.z;
      const holes = [];
      const horiz = Math.abs(dz) < 1e-4, vert = Math.abs(dx) < 1e-4;
      for (const o of OPEN) {
        if (o.axis === 'z' && horiz && Math.abs(a[1] - o.c) <= o.th + 0.03) {
          const lo = Math.min(a[0], c[0]), hi = Math.max(a[0], c[0]);
          if (o.s[1] > lo + 0.01 && o.s[0] < hi - 0.01) { const u0 = toU(o.s[0], a[1]), u1 = toU(o.s[1], a[1]); holes.push([Math.min(u0, u1), Math.max(u0, u1), o.y[0], o.y[1]]); }
        }
        if (o.axis === 'x' && vert && Math.abs(a[0] - o.c) <= o.th + 0.03) {
          const lo = Math.min(a[1], c[1]), hi = Math.max(a[1], c[1]);
          if (o.s[1] > lo + 0.01 && o.s[0] < hi - 0.01) { const u0 = toU(a[0], o.s[0]), u1 = toU(a[0], o.s[1]); holes.push([Math.min(u0, u1), Math.max(u0, u1), o.y[0], o.y[1]]); }
        }
      }
      for (const h of diag[i] || []) holes.push([h[0], len - h[1], h[2], h[3]]);
      const m = new THREE.Matrix4().makeBasis(t, UP, new THREE.Vector3(n[0], 0, n[1])).setPosition(origin[0], 0, origin[1]);
      const e = { a, c, n, t, len, m, holes, origin };
      edges.push(e);
      if (skip.has(i)) continue;
      const key = keys[i] || wall;
      const shape = new THREE.Shape();
      shape.moveTo(0, F); shape.lineTo(len, F); shape.lineTo(len, ceil); shape.lineTo(0, ceil); shape.lineTo(0, F);
      for (const [u0, u1, y0, y1] of holes) {
        const p = new THREE.Path();
        const yy0 = Math.max(y0, F + 0.002), yy1 = Math.min(y1, ceil - 0.002);
        p.moveTo(u0, yy0); p.lineTo(u0, yy1); p.lineTo(u1, yy1); p.lineTo(u1, yy0); p.lineTo(u0, yy0);
        shape.holes.push(p);
      }
      b.add(key, new THREE.ShapeGeometry(shape), m);
      // vuil- en schimmellaag over de muur, met dezelfde gaten
      {
        const gg = new THREE.ShapeGeometry(shape);
        const uv = gg.attributes.uv, pos = gg.attributes.position;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / Math.max(len, 1.5), (pos.getY(k) - F) / (ceil - F));
        gg.translate(0, 0, 0.003);
        b.add('grime' + (1 + ((grimeN++) % 3)), gg, m);
      }
      // stroken langs de muur, onderbroken bij deuren
      const segs = [];
      let u = 0;
      for (const h of holes.filter((h) => h[2] <= F + 0.05).sort((p, q) => p[0] - q[0])) { if (h[0] > u) segs.push([u, h[0]]); u = Math.max(u, h[1]); }
      if (u < len) segs.push([u, len]);
      const strip = (k, y0, y1, depth) => { for (const [u0, u1] of segs) { if (u1 - u0 < 0.02) continue; const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, depth); g.translate((u0 + u1) / 2, (y0 + y1) / 2, depth / 2); b.add(k, g, m); } };
      if (wainscot && !keys[i]) { strip(wainscot, F, F + 1.2, 0.004); strip('trim', F + 1.2, F + 1.225, 0.014); }
      if (trim) { strip('trim', F, F + 0.1, 0.016); strip('trim', ceil - 0.06, ceil, 0.03); }
      // botsing achter het muurvlak
      for (const [u0, u1] of segs) {
        if (horiz || vert) {
          const p0 = new THREE.Vector3(u0, 0, -0.12).applyMatrix4(m), p1 = new THREE.Vector3(u1, 0, 0).applyMatrix4(m);
          solid(p0.x, p0.z, p1.x, p1.z);
        } else {
          for (let s = u0 + 0.1; s < u1; s += 0.18) { const p = new THREE.Vector3(s, 0, -0.08).applyMatrix4(m); colliders.push({ type: 'circle', x: p.x, z: p.z, r: 0.11 }); }
        }
      }
    }
    return edges;
  }

  // ---- Kozijnen voor alle openingen ----
  function frames() {
    for (const o of OPEN) {
      if (o.noFrame) continue;
      const along = (s, w0, w1, y0, y1, k) => (o.axis === 'z' ? box(k, s[0], y0, w0, s[1], y1, w1) : box(k, w0, y0, s[0], w1, y1, s[1]));
      const z0 = o.c - o.th, z1 = o.c + o.th;
      const [s0, s1] = o.s, [y0, y1] = o.y;
      const L = 0.02; // dikte van de dagkant
      // dagkanten
      along([s0, s0 + L], z0, z1, y0, y1, 'trim');
      along([s1 - L, s1], z0, z1, y0, y1, 'trim');
      along([s0, s1], z0, z1, y1 - L, y1, 'trim');
      if (o.window) {
        along([s0 - 0.04, s1 + 0.04], z0 - 0.04, z1 + (o.outside ? -0.1 : 0.04), y0 - 0.03, y0 + 0.01, 'marble');
        if (o.outside) {
          // raam in de achtergevel: kozijn en glas aan de buitenkant
          const g = o.axis === 'z' ? o.c - o.th + 0.06 : 0;
          along([s0, s1], g - 0.03, g + 0.03, y0, y0 + 0.07, 'frame');
          along([s0, s1], g - 0.03, g + 0.03, y1 - 0.07, y1, 'frame');
          along([s0, s0 + 0.07], g - 0.03, g + 0.03, y0, y1, 'frame');
          along([s1 - 0.07, s1], g - 0.03, g + 0.03, y0, y1, 'frame');
          if (!o.frost) along([(s0 + s1) / 2 - 0.03, (s0 + s1) / 2 + 0.03], g - 0.03, g + 0.03, y0, y1, 'frame');
          along([s0 + 0.05, s1 - 0.05], g - 0.004, g + 0.004, y0 + 0.05, y1 - 0.05, o.frost ? 'glassFrost' : 'glassClear');
        }
        continue;
      }
      // architraaf aan beide kanten
      const fw = 0.07, fd = 0.016;
      for (const [w0, w1] of [[z1, z1 + fd], [z0 - fd, z0]]) {
        along([s0 - fw, s0], w0, w1, y0, y1 + fw, 'trim');
        along([s1, s1 + fw], w0, w1, y0, y1 + fw, 'trim');
        along([s0 - fw, s1 + fw], w0, w1, y1, y1 + fw, 'trim');
      }
      if (o.transom !== false && y1 - (F + DOOR_H) > 0.2) {
        along([s0, s1], z0 + 0.02, z1 - 0.02, F + DOOR_H, F + DOOR_H + 0.06, 'trim');
        along([s0 + 0.02, s1 - 0.02], o.c - 0.005, o.c + 0.005, F + DOOR_H + 0.06, y1 - 0.01, 'glassFrost');
      }
    }
  }

  const R = ROOMS;
  const s2 = Math.SQRT2;

  // ================= Ruimtes =================
  const woon = room(R.woon, { keys: { 3: 'red' }, diag: { 1: [[0.06, 0.06, H.sill1, H.head1]] } });
  const eet = room(R.eet, { keys: { 0: 'red', 1: 'red', 6: 'red' } });
  room(R.keuken, { floor: 'kitchenFloor' });
  room(R.slaap2, {});
  room(R.bad, { floor: 'tileFloor', wall: 'tileBeige', ceil: F + 2.4 });
  room(R.slaap1, {});
  room(R.entree, { wall: 'plaster', wainscot: 'paintGrey' });
  room(R.toilet, { floor: 'woodFloor', ceil: F + 2.53 });
  room(R.kast, { wall: 'plasterDirty', ceil: F + 2.4 });
  frames();
  void woon; void eet;

  // dichte muurmassa's die niet bij een kamer horen (achter de kast, naast de slaapkamer)
  solid(-1.68, -0.35, -0.99, -2.84);
  solid(-2.57, -2.84, -2.41, -4.91);
  solid(-3.88, -2.84, -2.57, -2.96);

  // ================= Achtergevel, balkon en uitbouw =================
  {
    const zi = -8.54, zo = -8.89;
    const s = new THREE.Shape();
    const x0 = -8.95, x1 = -0.8, y0 = F - 0.3, y1 = C + 0.3;
    s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
    for (const o of OPEN.filter((q) => q.axis === 'z' && Math.abs(q.c + 8.715) < 0.01)) {
      const p = new THREE.Path(); p.moveTo(o.s[0], o.y[0]); p.lineTo(o.s[0], o.y[1]); p.lineTo(o.s[1], o.y[1]); p.lineTo(o.s[1], o.y[0]); p.lineTo(o.s[0], o.y[0]); s.holes.push(p);
    }
    // de badkamer zit achter de gevel: daar een groot gat
    const p = new THREE.Path(); p.moveTo(-3.75, F); p.lineTo(-3.75, F + 2.4); p.lineTo(-0.99, F + 2.4); p.lineTo(-0.99, F); p.lineTo(-3.75, F); s.holes.push(p);
    const g = new THREE.ExtrudeGeometry(s, { depth: zi - zo, bevelEnabled: false });
    g.translate(0, 0, zo);
    b.add('brick', g);
    // muur tussen slaapkamer en badkamer (binnen het gat)
    {
      const w = new THREE.Shape();
      w.moveTo(-3.75, F); w.lineTo(-0.99, F); w.lineTo(-0.99, F + 2.4); w.lineTo(-3.75, F + 2.4); w.lineTo(-3.75, F);
      const q = new THREE.Path(); q.moveTo(-2.86, F); q.lineTo(-2.86, F + 2.1); q.lineTo(-2.04, F + 2.1); q.lineTo(-2.04, F); q.lineTo(-2.86, F); w.holes.push(q);
      const wg = new THREE.ExtrudeGeometry(w, { depth: zi - zo - 0.02, bevelEnabled: false });
      wg.translate(0, 0, zo + 0.01);
      b.add('plaster', wg);
    }
    // de rest van de achtergevel, dicht
    box('brick', -0.8, 0, zo, 44.75, H.EAVE, zi);
    box('brick', -8.95, 0, zo, -0.8, F - 0.3, zi);
    box('brick', -8.95, C + 0.3, zo, -0.8, H.EAVE, zi);
    // ramen van de buren (donker), zodat de achtergevel niet kaal is
    for (const ox of [0, 17.9, 35.8]) for (const [wx0, wx1] of [[-7.2, -5.6], [-3.0, -1.8], [1.8, 3.0], [5.6, 7.2]]) for (const [wy0, wy1] of [[0.9, 2.3], [H.sill2 - 0.2, H.head2 - 0.3]]) {
      if (ox === 0 && wx1 < 0 && wy0 > F) continue;
      box('glassClear', ox + wx0, wy0, zo - 0.02, ox + wx1, wy1, zo - 0.01);
      box('frame', ox + wx0 - 0.05, wy0 - 0.05, zo - 0.04, ox + wx1 + 0.05, wy0, zo);
    }
  }
  // balkon: vloer, borstwering, betonnen overkapping, zwarte houten wand van de uitbouw
  box('concrete', -8.95, F - 0.2, -8.89, -3.88, F - 0.01, -10.2);
  {
    const g = new THREE.PlaneGeometry(8.95 - 3.88, 1.08); g.rotateX(-Math.PI / 2); g.translate((-8.72 - 3.88) / 2, F, -9.43); b.add('tileFloor', g);
  }
  box('brick', -8.95, F, -9.97, -3.88, F + 1.0, -10.2);
  box('brick', -8.95, F, -8.89, -8.72, F + 1.0, -10.2);
  box('concrete', -9.0, F + 1.0, -9.94, -3.88, F + 1.08, -10.25);
  box('concrete', -8.95, C + 0.3, -8.89, -3.88, C + 0.5, -10.25);
  box('concrete', -8.95, F - 0.4, -9.97, -3.88, F - 0.2, -10.25);
  for (let x = -8.6; x < -4.0; x += 1.15) box('concrete', x, F - 0.35, -9.4, x + 0.04, F - 0.2, -9.9); // druipranden
  solid(-9, -9.97, -3.88, -10.3); solid(-9, -8.89, -8.72, -10.3);
  // uitbouw badkamer: zwart hout aan de balkonkant, baksteen elders
  box('brick', -3.88, F - 0.3, -8.89, -3.75, F + 2.7, -10.1);
  for (let z = -8.92; z > -10.1; z -= 0.12) box('blackWood', -3.9, F - 0.3, z - 0.105, -3.88, F + 2.7, z);
  box('brick', -3.88, F - 0.3, -9.97, -0.86, F + 2.7, -10.1);
  box('brick', -0.99, F - 0.3, -8.89, -0.86, F + 2.7, -10.1);
  box('concrete', -3.95, F + 2.7, -8.89, -0.8, F + 2.85, -10.18);
  solid(-3.88, -8.89, -3.75, -10.1);
  // balkonstoeltjes (hout met petrol kussens), één klapstoel ingeklapt tegen de muur
  for (const [x, z, ry, folded] of [[-7.6, -9.45, 0.4, false], [-6.6, -9.5, -0.3, false], [-5.2, -9.85, 0, true]]) {
    const m = at(x, z, ry);
    if (folded) {
      const mf = at(x, z, 0).multiply(new THREE.Matrix4().makeRotationX(-0.18));
      lbox('wood', mf, -0.2, 0, -0.03, 0.2, 0.9, 0.03);
      lbox('teal', mf, -0.18, 0.4, 0.03, 0.18, 0.8, 0.06);
      continue;
    }
    lbox('wood', m, -0.22, 0.42, -0.2, 0.22, 0.45, 0.2);
    lbox('teal', m, -0.2, 0.45, -0.18, 0.2, 0.5, 0.18);
    lbox('wood', m, -0.22, 0.5, -0.23, 0.22, 0.95, -0.2);
    lbox('teal', m, -0.2, 0.55, -0.2, 0.2, 0.9, -0.16);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) lbox('wood', m, lx - 0.015, 0, lz - 0.015, lx + 0.015, 0.45, lz + 0.015);
    lsolid(m, -0.25, -0.25, 0.25, 0.25);
  }

  // ================= Woonkamer =================
  // rolgordijnen (rood), half neergelaten voor het voorraam en de schuine hoek
  box('blind', -8.25, H.head1 - 0.95, 0.3, -6.2, H.head1, 0.301);
  box('blackMetal', -8.3, H.head1 - 0.06, 0.27, -6.15, H.head1, 0.33);
  {
    const m = at(-5.855, 0.015, facing(-1 / s2, -1 / s2) + Math.PI);
    lbox('blind', m, -0.42, H.head1 - F - 1.25, 0.04, 0.42, H.head1 - F, 0.041);
  }
  // radiator onder het raam
  for (let i = 0; i < 16; i++) box('whitePaint', -7.8 + i * 0.1, F + 0.12, 0.2, -7.77 + i * 0.1, F + 0.7, 0.28);
  // oostwand (rood): dressoir met tv, platenspeler en speakers
  {
    const m = at(-5.02, -1.9, facing(-1, 0));
    lbox('woodDark', m, -0.95, 0.08, 0, 0.95, 0.55, 0.45);
    for (const x of [-0.95, -0.9, 0.9, 0.95]) lbox('blackMetal', m, x - 0.02, 0, 0.05, x + 0.02, 0.08, 0.4);
    for (const x of [-0.47, 0, 0.47]) lbox('woodDark', m, x - 0.45, 0.12, 0.45, x + 0.45, 0.51, 0.47);
    // tv
    lbox('blackMetal', m, -0.12, 0.55, 0.12, 0.12, 0.58, 0.32);
    lbox('blackMetal', m, -0.03, 0.58, 0.2, 0.03, 0.75, 0.23);
    lbox('blackMetal', m, -0.6, 0.7, 0.2, 0.6, 1.4, 0.24);
    lbox('tv', m, -0.58, 0.72, 0.24, 0.58, 1.38, 0.245);
    // platenspeler met een plaat
    lbox('woodDark', m, 0.5, 0.55, 0.06, 0.9, 0.66, 0.4);
    lgeo('record', m, new THREE.CylinderGeometry(0.14, 0.14, 0.008, 24).translate(0.68, 0.665, 0.23));
    lbox('chrome', m, 0.83, 0.67, 0.1, 0.845, 0.69, 0.32);
    // speakers
    for (const x of [-1.25, 1.2]) { lbox('woodDark', m, x - 0.14, 0, 0.05, x + 0.14, 0.95, 0.35); lgeo('blackMetal', m, new THREE.CylinderGeometry(0.08, 0.08, 0.01, 16).rotateX(Math.PI / 2).translate(x, 0.65, 0.355)); lgeo('blackMetal', m, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12).rotateX(Math.PI / 2).translate(x, 0.85, 0.355)); }
    lsolid(m, -1.4, 0, 1.35, 0.47);
    // groot berglandschap boven de tv
    lbox('blackMetal', m, -0.95, 1.6, 0, 0.95, 2.3, 0.03);
    lbox('mountain', m, -0.92, 1.63, 0.03, 0.92, 2.27, 0.034);
    // platen tegen het dressoir
    for (let i = 0; i < 4; i++) lbox('record', m, -0.7 + i * 0.03, 0, 0.5 + i * 0.01, -0.69 + i * 0.03 + 0.01, 0.31, 0.8 + i * 0.01);
  }
  // witte inbouwkast naast de suitewand
  {
    const m = at(-5.525, -4.06, 0);
    lbox('whitePaint', m, -0.5, 0, 0, 0.5, 2.6, 0.03);
    for (const x of [-0.24, 0.24]) {
      for (const [y0, y1] of [[0.12, 1.25], [1.35, 2.48]]) { lbox('trim', m, x - 0.2, y0, 0.03, x + 0.2, y0 + 0.03, 0.05); lbox('trim', m, x - 0.2, y1 - 0.03, 0.03, x + 0.2, y1, 0.05); lbox('trim', m, x - 0.2, y0, 0.03, x - 0.17, y1, 0.05); lbox('trim', m, x + 0.17, y0, 0.03, x + 0.2, y1, 0.05); }
      lbox('chrome', m, x + (x < 0 ? 0.17 : -0.2), 1.2, 0.05, x + (x < 0 ? 0.2 : -0.17), 1.32, 0.07);
    }
    lbox('woodDark', m, -0.003, 0, 0.03, 0.003, 2.6, 0.035);
    // hangplant boven op de kast, ranken naar beneden
    lgeo('pot', m, new THREE.CylinderGeometry(0.13, 0.1, 0.18, 12).translate(-0.3, 2.69, -0.15));
    for (let i = 0; i < 14; i++) {
      const len = 0.4 + ((i * 37) % 10) / 10 * 0.9;
      const g = new THREE.PlaneGeometry(0.09, len); g.translate(0, -len / 2, 0); g.rotateY(i * 0.6);
      g.translate(-0.45 + (i % 7) * 0.05, 2.72, 0.03 + (i % 3) * 0.03); lgeo('ivy', m, g);
    }
  }
  // westwand: cognac leren bank met hocker, drie doeken erboven
  {
    const m = at(-8.6, -1.75, facing(1, 0));
    lbox('leather', m, -1.15, 0.08, 0.02, 1.15, 0.4, 0.92);
    lbox('leather', m, -1.15, 0.08, 0.02, 1.15, 0.88, 0.25);
    lbox('leather', m, -1.15, 0.08, 0.02, -0.95, 0.62, 0.92);
    lbox('leather', m, 0.95, 0.08, 0.02, 1.15, 0.62, 0.92);
    for (const x of [-0.63, 0, 0.63]) { lgeo('leather', m, sheetedGeo(0.6, 0.12, 0.62, 61 + x * 10).translate(x, 0.4, 0.58)); lgeo('leather', m, sheetedGeo(0.58, 0.45, 0.14, 71 + x * 10).translate(x, 0.42, 0.32)); }
    for (const x of [-1.05, 1.05]) for (const z of [0.1, 0.85]) lbox('woodDark', m, x - 0.03, 0, z - 0.03, x + 0.03, 0.08, z + 0.03);
    lsolid(m, -1.15, 0, 1.15, 0.92);
    // hocker
    lbox('leather', m, -0.75, 0.1, 1.2, -0.05, 0.42, 1.75);
    lsolid(m, -0.75, 1.2, -0.05, 1.75);
    // doeken
    const arts = [['city1', -0.85, 0.55, 0.75], ['city2', 0, 0.7, 0.75], ['city3', 0.85, 0.55, 0.75]];
    for (const [k, x, w, h] of arts) { lbox('woodDark', m, x - w / 2, 1.75 - h / 2, 0, x + w / 2, 1.75 + h / 2, 0.035); lbox(k, m, x - w / 2 + 0.01, 1.75 - h / 2 + 0.01, 0.035, x + w / 2 - 0.01, 1.75 + h / 2 - 0.01, 0.04); }
    // staande lamp in de hoek bij het raam
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.15, 0.17, 0.03, 16).translate(-1.55, 0.015, 0.3));
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.012, 0.012, 1.55, 6).translate(-1.55, 0.8, 0.3));
    lgeo('linen', m, new THREE.CylinderGeometry(0.16, 0.24, 0.3, 16, 1, true).translate(-1.55, 1.6, 0.3));
    lsolid(m, -1.75, 0.1, -1.35, 0.5);
  }
  // schouw (marmer) met zwarte houtkachel in de schuine hoek
  function schouw(x, z, ry, ember, white = false) {
    const m = at(x, z, ry);
    lbox('marble', m, -0.42, 0, 0, -0.27, 1.1, 0.26);
    lbox('marble', m, 0.27, 0, 0, 0.42, 1.1, 0.26);
    lbox('marble', m, -0.27, 0.86, 0, 0.27, 1.1, 0.24);
    lbox('marble', m, -0.5, 1.1, -0.02, 0.5, 1.17, 0.32);
    lbox('marble', m, -0.48, 0, 0.26, 0.48, 0.03, 0.62); // haardplaat
    if (white) {
      // eetkamer: witte plaat met rond ventilatieroostertje, geen kachel
      lbox('whitePaint', m, -0.27, 0, 0, 0.27, 0.86, 0.05);
      lgeo('trim', m, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14).rotateX(Math.PI / 2).translate(0, 0.62, 0.06));
      lbox('woodDark', m, -0.38, 1.4, 0, 0.38, 2.1, 0.03);
      lbox('art2', m, -0.35, 1.43, 0.03, 0.35, 2.07, 0.034);
      // plant, houten vogeltje en tafellampje op de mantel
      lgeo('ceramic', m, new THREE.CylinderGeometry(0.09, 0.07, 0.14, 12).translate(-0.33, 1.24, 0.15));
      for (let i = 0; i < 8; i++) { const g = new THREE.PlaneGeometry(0.08, 0.3); g.translate(0, 0.15, 0); g.rotateZ((i % 2 ? 1 : -1) * (0.3 + i * 0.08)); g.rotateY(i * 0.8); g.translate(-0.33, 1.28, 0.15); lgeo('ivy', m, g); }
      lbox('woodDark', m, -0.02, 1.17, 0.12, 0.02, 1.4, 0.16);
      lgeo('woodDark', m, new THREE.SphereGeometry(0.06, 8, 6).scale(2.2, 0.6, 0.6).translate(0, 1.43, 0.14));
      lgeo('chrome', m, new THREE.CylinderGeometry(0.01, 0.04, 0.2, 8).translate(0.36, 1.27, 0.15));
      lgeo('lampWarm', m, new THREE.CylinderGeometry(0.05, 0.07, 0.1, 12, 1, true).translate(0.36, 1.42, 0.15));
      lsolid(m, -0.5, 0, 0.5, 0.4);
      return;
    }
    lbox('blackMetal', m, -0.27, 0, 0, 0.27, 0.86, 0.04);
    // kachel
    lbox('blackMetal', m, -0.22, 0.03, 0.08, 0.22, 0.62, 0.45);
    lbox('blackMetal', m, -0.24, 0.62, 0.06, 0.24, 0.66, 0.47);
    lbox(ember ? 'ember' : 'blackMetal', m, -0.13, 0.15, 0.451, 0.13, 0.45, 0.455);
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10).translate(0, 0.78, 0.2));
    for (const sx of [-0.18, 0.18]) lbox('blackMetal', m, sx - 0.02, 0, 0.4, sx + 0.02, 0.03, 0.44);
    // spiegel erboven
    lbox('woodDark', m, -0.38, 1.35, 0, 0.38, 2.15, 0.03);
    lbox('mirror', m, -0.33, 1.4, 0.03, 0.33, 2.1, 0.035);
    // kandelaar op de schoorsteenmantel
    lgeo('chrome', m, new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8).translate(-0.3, 1.28, 0.15));
    lgeo('linen', m, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6).translate(-0.3, 1.45, 0.15));
    lsolid(m, -0.5, 0, 0.5, 0.62);
  }
  schouw(-8.275, -4.095, facing(1 / s2, 1 / s2), true);
  // ronde vloerkleed, witte salontafel, draaifauteuil
  {
    const g = new THREE.CircleGeometry(1.15, 40); g.rotateX(-Math.PI / 2); g.translate(-6.85, F + 0.004, -2.0); b.add('rug', g);
    box('whitePaint', -7.25, F + 0.36, -2.4, -6.45, F + 0.41, -1.6);
    box('whitePaint', -7.2, F, -2.35, -6.5, F + 0.06, -1.65);
    for (const [lx, lz] of [[-7.2, -2.35], [-6.55, -2.35], [-7.2, -1.7], [-6.55, -1.7]]) box('whitePaint', lx, F, lz, lx + 0.05, F + 0.36, lz + 0.05);
    solid(-7.25, -2.4, -6.45, -1.6);
    // tijdschriften en een mok
    box('paper', -7.1, F + 0.41, -2.25, -6.85, F + 0.415, -1.95);
    b.add('ceramic', new THREE.CylinderGeometry(0.04, 0.04, 0.09, 10).translate(-6.6, F + 0.455, -1.8));
    // fauteuil (draait, kuipvorm)
    const m = at(-5.95, -0.95, facing(-0.6, -0.8));
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.28, 0.3, 0.04, 16).translate(0, 0.02, 0));
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8).translate(0, 0.17, 0));
    lgeo('leather', m, new THREE.CylinderGeometry(0.4, 0.36, 0.14, 20).translate(0, 0.38, 0));
    lgeo('leather', m, new THREE.CylinderGeometry(0.42, 0.4, 0.5, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 0.65, 0));
    lgeo('leather', m, new THREE.CylinderGeometry(0.38, 0.38, 0.5, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 0.65, 0));
    lsolid(m, -0.42, -0.42, 0.42, 0.42);
  }
  // dode kamerplanten bij het raam
  for (const [x, z, s] of [[-8.35, 0.05, 1], [-6.35, 0.05, 0.75], [-5.35, -3.75, 1.2]]) {
    b.add('pot', new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.32 * s, 14).translate(x, F + 0.16 * s, z));
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(0.07 * s, 0.5 * s); g.translate(0, 0.25 * s, 0);
      g.rotateZ((i % 2 ? 1 : -1) * (0.3 + (i * 0.37) % 0.9)); g.rotateY(i * 0.7);
      g.translate(x, F + 0.3 * s, z); b.add('leaf', g);
    }
    solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s);
  }

  // ================= Eetkamer =================
  // fotogalerij op de rode westwand
  {
    const m = at(-8.6, -7.05, facing(1, 0));
    const pics = [[-1.0, 1.55, 0.4, 0.5, 'photo1'], [-0.45, 1.7, 0.5, 0.4, 'art2'], [0.15, 1.6, 0.35, 0.45, 'photo2'], [0.65, 1.75, 0.45, 0.6, 'photo3'], [1.15, 1.55, 0.3, 0.3, 'art1'],
      [-0.85, 2.1, 0.45, 0.32, 'photo2'], [-0.2, 2.15, 0.4, 0.45, 'photo1'], [0.4, 2.2, 0.3, 0.3, 'art3'], [1.0, 2.15, 0.4, 0.35, 'photo3'], [-0.6, 1.2, 0.3, 0.25, 'photo3']];
    for (const [x, y, w, h, k] of pics) { lbox('blackMetal', m, x - w / 2, y - h / 2, 0, x + w / 2, y + h / 2, 0.025); lbox(k, m, x - w / 2 + 0.03, y - h / 2 + 0.03, 0.025, x + w / 2 - 0.03, y + h / 2 - 0.03, 0.028); }
    // één lijst is van de muur gevallen
    lbox('blackMetal', at(-8.35, -6.4, 0.6), -0.2, 0, 0, 0.2, 0.012, 0.3);
  }
  schouw(-8.275, -5.02, facing(1 / s2, -1 / s2), false, true);
  // houten eettafel met de kopse kant tegen de rode wand, buisstoelen, grijs hoogpolig kleed
  {
    const tx = -7.75, tz = -7.0, hl = 0.8, hw = 0.45;
    { const g = new THREE.PlaneGeometry(2.7, 2.1); g.rotateX(-Math.PI / 2); g.translate(-7.55, F + 0.008, tz); b.add('fabricGrey', g); }
    box('wood', tx - hl, F + 0.72, tz - hw, tx + hl, F + 0.78, tz + hw);
    box('wood', tx - hl + 0.05, F + 0.6, tz - hw + 0.04, tx + hl - 0.05, F + 0.72, tz - hw + 0.08);
    box('wood', tx - hl + 0.05, F + 0.6, tz + hw - 0.08, tx + hl - 0.05, F + 0.72, tz + hw - 0.04);
    for (const [lx, lz] of [[-hl + 0.05, -hw + 0.05], [hl - 0.05, -hw + 0.05], [-hl + 0.05, hw - 0.05], [hl - 0.05, hw - 0.05]]) box('wood', tx + lx - 0.045, F, tz + lz - 0.045, tx + lx + 0.045, F + 0.72, tz + lz + 0.045);
    box('wood', tx - hl + 0.1, F + 0.15, tz - 0.03, tx + hl - 0.1, F + 0.21, tz + 0.03);
    solid(tx - hl, tz - hw, tx + hl, tz + hw);
    const tube = (m) => {
      lbox('woodDark', m, -0.21, 0.44, -0.2, 0.21, 0.48, 0.2);
      lbox('woodDark', m, -0.21, 0.6, -0.24, 0.21, 0.92, -0.2);
      for (const sx of [-0.2, 0.2]) {
        lgeo('chrome', m, new THREE.CylinderGeometry(0.011, 0.011, 0.9, 6).translate(sx, 0.45, -0.22));
        lgeo('chrome', m, new THREE.CylinderGeometry(0.011, 0.011, 0.44, 6).translate(sx, 0.22, 0.2));
        lgeo('chrome', m, new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6).rotateX(Math.PI / 2).translate(sx, 0.005, 0));
        lgeo('chrome', m, new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6).rotateX(Math.PI / 2).translate(sx, 0.44, 0));
      }
    };
    for (const [x, z, ry] of [[-8.05, -6.2, Math.PI + 0.1], [-7.35, -6.15, Math.PI - 0.15], [-7.45, -7.85, 0.1]]) { const m = at(x, z, ry); tube(m); lsolid(m, -0.24, -0.24, 0.24, 0.24); }
    // omgevallen stoel
    const mf = at(-6.55, -6.4, -0.9).multiply(new THREE.Matrix4().makeTranslation(0, 0.22, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    tube(mf); solid(-6.9, -6.75, -6.2, -6.05);
    // oude radio en een rode vaas met verdorde bloemen op tafel
    box('woodDark', -8.45, F + 0.78, tz - 0.12, -8.0, F + 0.94, tz + 0.12);
    box('blackMetal', -8.0, F + 0.8, tz - 0.1, -7.99, F + 0.92, tz + 0.1);
    b.add('redTowel', new THREE.CylinderGeometry(0.06, 0.04, 0.25, 12).translate(-7.6, F + 0.905, tz + 0.05));
    for (let i = 0; i < 7; i++) { const g = new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3); g.rotateZ((i - 3) * 0.12); g.rotateY(i); g.translate(-7.6, F + 1.12, tz + 0.05); b.add('leaf', g); }
    box('paper', -7.3, F + 0.78, tz - 0.3, -7.0, F + 0.785, tz);
    // grote glazen hanglamp boven de tafel
    b.add('trim', new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12).translate(tx, C - 0.015, tz));
    b.add('blackMetal', new THREE.CylinderGeometry(0.005, 0.005, 0.7, 4).translate(tx, C - 0.35, tz));
    b.add('amberGlass', new THREE.SphereGeometry(0.4, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(tx, C - 0.85, tz));
    b.add('chrome', new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10).translate(tx, C - 0.72, tz));
  }
  // bureau met bureaustoel voor het achterraam
  {
    const m = at(-6.4, -8.54, 0);
    lbox('wood', m, -0.7, 0.72, 0, 0.7, 0.75, 0.65);
    for (const x of [-0.66, 0.62]) lbox('blackMetal', m, x, 0, 0.03, x + 0.04, 0.72, 0.62);
    lbox('blackMetal', m, -0.4, 0.75, 0.08, 0.1, 1.08, 0.11); // beeldscherm
    lbox('blackMetal', m, -0.18, 0.75, 0.1, -0.12, 0.85, 0.18);
    lbox('paper', m, 0.2, 0.75, 0.2, 0.5, 0.755, 0.5);
    lgeo('blackMetal', m, new THREE.CylinderGeometry(0.01, 0.01, 0.4, 6).translate(0.55, 0.95, 0.12));
    lgeo('chrome', m, new THREE.ConeGeometry(0.08, 0.12, 12, 1, true).translate(0.55, 1.15, 0.18));
    lsolid(m, -0.7, 0, 0.7, 0.65);
    const c = at(-6.25, -7.55, Math.PI + 0.5);
    for (let i = 0; i < 5; i++) lgeo('blackMetal', c, new THREE.BoxGeometry(0.03, 0.03, 0.3).translate(0, 0.05, 0.15).rotateY((i / 5) * Math.PI * 2));
    lgeo('chrome', c, new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8).translate(0, 0.25, 0));
    lbox('fabric', c, -0.24, 0.45, -0.24, 0.24, 0.53, 0.24);
    lbox('fabric', c, -0.22, 0.6, -0.28, 0.22, 1.1, -0.22);
    lsolid(c, -0.3, -0.3, 0.3, 0.3);
    // radiator onder het raam
    for (let i = 0; i < 14; i++) box('whitePaint', -7.1 + i * 0.1, F + 0.12, -8.54, -7.07 + i * 0.1, F + 0.62, -8.46);
  }
  // smalle houten boekenkast bij de deur naar de entree
  {
    const m = at(-5.38, -6.2, facing(-1, 0));
    const hw = 0.4;
    lbox('wood', m, -hw, 0, 0, -hw + 0.03, 2.0, 0.36);
    lbox('wood', m, hw - 0.03, 0, 0, hw, 2.0, 0.36);
    lbox('wood', m, -hw, 0, 0, hw, 2.0, 0.02);
    lbox('wood', m, -hw, 1.97, 0, hw, 2.0, 0.36);
    for (let i = 0; i < 5; i++) {
      const y = 0.05 + i * 0.48;
      lbox('wood', m, -hw + 0.03, y, 0.02, hw - 0.03, y + 0.03, 0.36);
      if (i > 0 && i < 4) lbox('books', m, -hw + 0.04, y + 0.03, 0.04, i === 2 ? 0.05 : hw - 0.04, y + 0.36, 0.3);
    }
    // onderin laatjes
    for (const y of [0.1, 0.3]) { lbox('wood', m, -hw + 0.05, y, 0.36, hw - 0.05, y + 0.17, 0.37); lbox('chrome', m, -0.05, y + 0.07, 0.37, 0.05, y + 0.09, 0.39); }
    lsolid(m, -hw, 0, hw, 0.37);
    for (let i = 0; i < 4; i++) lbox('books', at(-5.75 + i * 0.07, -6.0 - i * 0.12, i * 0.9), -0.1, 0, -0.07, 0.1, 0.035, 0.07);
  }
  // drie elektrische gitaren aan de wand, zoals op de foto, met een warm wandlampje links
  {
    const m = at(-5.38, -7.55, facing(-1, 0));
    const shapes = {
      // strat: dubbele cutaway, asymmetrisch
      strat: [[0, -0.24], [0.17, -0.22], [0.2, -0.08], [0.14, 0.04], [0.19, 0.14], [0.16, 0.24], [0.1, 0.17], [0.05, 0.12], [-0.05, 0.12], [-0.09, 0.2], [-0.15, 0.27], [-0.19, 0.17], [-0.14, 0.04], [-0.2, -0.08], [-0.17, -0.22]],
      // sg: dunne body met twee spitse hoorns
      sg: [[0, -0.22], [0.17, -0.2], [0.19, -0.05], [0.15, 0.08], [0.17, 0.2], [0.13, 0.25], [0.08, 0.12], [-0.08, 0.12], [-0.13, 0.25], [-0.17, 0.2], [-0.15, 0.08], [-0.19, -0.05], [-0.17, -0.2]],
      // semi-hollow met één cutaway
      lp: [[0, -0.25], [0.19, -0.22], [0.22, -0.06], [0.15, 0.06], [0.18, 0.16], [0.12, 0.24], [0.06, 0.14], [-0.06, 0.14], [-0.12, 0.2], [-0.18, 0.12], [-0.17, 0.04], [-0.22, -0.06], [-0.19, -0.22]],
    };
    const guitar = (x, y, kind, bodyKey, neckKey, guardKey, tilt) => {
      const mm = m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0.05)).multiply(new THREE.Matrix4().makeRotationZ(tilt));
      const s = new THREE.Shape(shapes[kind].map(([a, c]) => new THREE.Vector2(a, c)));
      const body = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 4 });
      const bb = new THREE.Box3().setFromBufferAttribute(body.attributes.position);
      const uv = body.attributes.uv, pos = body.attributes.position;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (pos.getX(k) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(k) - bb.min.y) / (bb.max.y - bb.min.y));
      lgeo(bodyKey, mm, body);
      if (guardKey) lgeo(guardKey, mm, new THREE.ShapeGeometry(new THREE.Shape([[0.12, -0.12], [0.1, 0.1], [-0.02, 0.1], [-0.1, 0.0], [-0.06, -0.16]].map(([a, c]) => new THREE.Vector2(a, c)))).translate(0, 0, 0.058));
      const pu = kind === 'strat' ? [[-0.12, 0.02], [-0.04, 0.02], [0.06, 0.02]] : [[-0.07, 0.05], [0.06, 0.05]];
      for (const [py, w] of pu) lgeo('chrome', mm, new THREE.BoxGeometry(0.085, kind === 'strat' ? 0.022 : 0.045, 0.012).translate(0, py, 0.06));
      lgeo('chrome', mm, new THREE.BoxGeometry(0.1, 0.02, 0.012).translate(0, -0.17, 0.06));
      for (let k = 0; k < (kind === 'strat' ? 3 : 4); k++) lgeo('blackMetal', mm, new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8).rotateX(Math.PI / 2).translate(0.09 + (k % 2) * 0.04, -0.13 - Math.floor(k / 2) * 0.05 - (kind === 'strat' ? k * 0.02 : 0), 0.065));
      lgeo(neckKey, mm, new THREE.BoxGeometry(0.05, 0.55, 0.025).translate(0, 0.42, 0.03));
      lgeo('blackMetal', mm, new THREE.BoxGeometry(0.048, 0.5, 0.004).translate(0, 0.42, 0.044)); // toets
      const head = kind === 'strat' ? new THREE.BoxGeometry(0.06, 0.18, 0.018).translate(0.015, 0.78, 0.03) : new THREE.BoxGeometry(0.08, 0.16, 0.018).translate(0, 0.77, 0.03);
      lgeo(neckKey, mm, head);
      for (let k = 0; k < 6; k++) lgeo('chrome', mm, new THREE.CylinderGeometry(0.006, 0.006, 0.03, 4).rotateZ(Math.PI / 2).translate(kind === 'strat' ? 0.05 : (k < 3 ? -0.05 : 0.05), kind === 'strat' ? 0.72 + k * 0.022 : 0.72 + (k % 3) * 0.04, 0.03));
      for (let k = 0; k < 6; k++) lgeo('chrome', mm, new THREE.BoxGeometry(0.0015, 0.62, 0.002).translate(-0.016 + k * 0.0064, 0.36, 0.05)); // snaren
      // muurhaak
      lgeo('blackMetal', m, new THREE.BoxGeometry(0.05, 0.04, 0.08).translate(x, y + 0.86, 0.04));
    };
    guitar(-0.6, 1.02, 'strat', 'patchwork', 'maple', 'ceramic', 0.06);
    guitar(-0.02, 1.0, 'sg', 'guitarWhite', 'woodDark', 'blackMetal', -0.02);
    guitar(0.55, 1.0, 'lp', 'guitarSunburst', 'woodDark', null, 0.07);
    lsolid(m, -0.85, 0, 0.8, 0.15);
    // wandlampje links naast de gitaren, op heuphoogte, warm licht
    lbox('blackMetal', m, -1.02, 1.0, 0, -0.94, 1.08, 0.06);
    lgeo('lampWarm', m, new THREE.CylinderGeometry(0.08, 0.08, 0.2, 14, 1, true, 0, Math.PI).translate(-0.98, 1.12, 0.06));
    const wl = new THREE.PointLight(0xffa050, 0.9, 3.2, 2);
    wl.position.copy(new THREE.Vector3(-0.98, 1.15, 0.2).applyMatrix4(m));
    scene.add(wl);
  }
  // resonatorgitaar tegen de rode muur
  {
    const m = at(-8.42, -5.95, facing(1, 0)).multiply(new THREE.Matrix4().makeRotationX(-0.25));
    lgeo('woodDark', m, new THREE.CylinderGeometry(0.2, 0.2, 0.09, 18).rotateX(Math.PI / 2).translate(0, 0.22, 0.12));
    lgeo('woodDark', m, new THREE.CylinderGeometry(0.16, 0.16, 0.09, 18).rotateX(Math.PI / 2).translate(0, 0.48, 0.12));
    lgeo('chrome', m, new THREE.CylinderGeometry(0.12, 0.12, 0.01, 18).rotateX(Math.PI / 2).translate(0, 0.24, 0.17));
    lgeo('woodDark', m, new THREE.BoxGeometry(0.05, 0.55, 0.03).translate(0, 0.86, 0.12));
    solid(-8.6, -6.2, -8.2, -5.7);
  }
  // grote kamerplant in de hoek bij het raam (half verdord)
  {
    const x = -5.7, z = -8.2;
    b.add('pot', new THREE.CylinderGeometry(0.2, 0.15, 0.4, 14).translate(x, F + 0.2, z));
    for (let i = 0; i < 16; i++) { const g = new THREE.PlaneGeometry(0.16, 0.9); g.translate(0, 0.45, 0); g.rotateZ((i % 2 ? 1 : -1) * (0.2 + (i * 0.31) % 0.7)); g.rotateY(i * 0.83); g.translate(x, F + 0.35 + (i % 4) * 0.2, z); b.add(i % 3 ? 'ivy' : 'leaf', g); }
    solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25);
  }
  // klein kastje in de eetkamer
  {
    const m = at(-5.705, -5.0, Math.PI);
    lbox('whitePaint', m, -0.3, 0.02, 0, 0.3, 2.3, 0.025);
    lbox('chrome', m, 0.2, 1.05, 0.025, 0.23, 1.15, 0.045);
  }

  // ================= Keuken =================
  {
    const kx1 = -3.29;
    // rechts: aanrecht met fornuis, spoelbak, koelkast
    box('whitePaint', kx1 - 0.6, F, -6.62, kx1, F + 0.86, -7.93);
    box('wood', kx1 - 0.63, F + 0.86, -6.01, kx1, F + 0.9, -7.93);
    for (let z = -6.65; z > -7.9; z -= 0.6) { box('trim', kx1 - 0.61, F + 0.1, z - 0.58, kx1 - 0.6, F + 0.82, z - 0.02); box('chrome', kx1 - 0.63, F + 0.72, z - 0.35, kx1 - 0.61, F + 0.74, z - 0.25); }
    // gasfornuis
    const gx = kx1 - 0.3, gz = -6.32;
    box('ceramic', gx - 0.3, F, gz - 0.3, gx + 0.3, F + 0.88, gz + 0.3);
    box('blackMetal', gx - 0.28, F + 0.88, gz - 0.28, gx + 0.28, F + 0.9, gz + 0.28);
    for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
      b.add('blackMetal', new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).translate(gx + dx, F + 0.91, gz + dz));
      box('blackMetal', gx + dx - 0.1, F + 0.93, gz + dz - 0.008, gx + dx + 0.1, F + 0.945, gz + dz + 0.008);
      box('blackMetal', gx + dx - 0.008, F + 0.93, gz + dz - 0.1, gx + dx + 0.008, F + 0.945, gz + dz + 0.1);
    }
    box('blackMetal', gx - 0.31, F + 0.15, gz - 0.25, gx - 0.3, F + 0.7, gz + 0.25);
    for (let i = 0; i < 4; i++) b.add('blackMetal', new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8).rotateZ(Math.PI / 2).translate(gx - 0.32, F + 0.8, gz - 0.2 + i * 0.13));
    // pan op het vuur
    b.add('blackMetal', new THREE.CylinderGeometry(0.13, 0.11, 0.08, 16, 1, true).translate(gx + 0.13, F + 0.99, gz - 0.13));
    box('blackMetal', gx + 0.13, F + 1.0, gz - 0.14, gx + 0.43, F + 1.02, gz - 0.12);
    // spoelbak met kraan en vuile vaat
    box('chrome', kx1 - 0.5, F + 0.84, -7.1, kx1 - 0.12, F + 0.905, -7.5);
    b.add('chrome', new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6).translate(kx1 - 0.08, F + 1.05, -7.3));
    box('chrome', kx1 - 0.3, F + 1.18, -7.31, kx1 - 0.08, F + 1.2, -7.29);
    for (let i = 0; i < 4; i++) b.add('ceramic', new THREE.CylinderGeometry(0.11, 0.09, 0.02, 14).translate(kx1 - 0.3, F + 0.86 + i * 0.022, -7.25));
    // koelkast
    box('ceramic', kx1 - 0.62, F, -7.95, kx1, F + 1.85, -8.54);
    box('chrome', kx1 - 0.64, F + 1.0, -8.0, kx1 - 0.62, F + 1.45, -8.03);
    box('blackMetal', kx1 - 0.625, F + 1.2, -7.95, kx1 - 0.62, F + 1.21, -8.54);
    // bovenkastjes en tegeltjes
    box('whitePaint', kx1 - 0.35, F + 1.5, -6.7, kx1, F + 2.3, -7.93);
    for (let z = -6.7; z > -7.9; z -= 0.41) box('trim', kx1 - 0.36, F + 1.53, z - 0.39, kx1 - 0.35, F + 2.27, z - 0.02);
    box('tileWhite', kx1 - 0.01, F + 0.9, -6.01, kx1, F + 1.5, -7.93);
    // lichtstrip onder de bovenkastjes (brandt nog zwak)
    box('underLight', kx1 - 0.3, F + 1.49, -6.75, kx1 - 0.25, F + 1.5, -7.9);
    // ophangrail met keukengerei
    box('chrome', kx1 - 0.04, F + 1.35, -6.9, kx1 - 0.02, F + 1.37, -7.6);
    for (let i = 0; i < 6; i++) { const z = -6.98 - i * 0.11; box('chrome', kx1 - 0.05, F + 1.08 + (i % 3) * 0.04, z - 0.01, kx1 - 0.04, F + 1.36, z + 0.01); box(i % 2 ? 'blackMetal' : 'chrome', kx1 - 0.06, F + 1.02 + (i % 3) * 0.04, z - 0.03, kx1 - 0.035, F + 1.12 + (i % 3) * 0.04, z + 0.03); }
    // koffiezetapparaat en voorraadpotten
    box('blackMetal', kx1 - 0.45, F + 0.9, -7.62, kx1 - 0.15, F + 1.28, -7.86);
    box('chrome', kx1 - 0.47, F + 1.0, -7.68, kx1 - 0.44, F + 1.12, -7.8);
    for (let i = 0; i < 3; i++) b.add('glassFrost', new THREE.CylinderGeometry(0.06, 0.06, 0.2 - i * 0.03, 12).translate(-5.1, F + 1.0 - i * 0.015, -6.8 - i * 0.16));
    // afzuigkap boven het fornuis
    box('chrome', kx1 - 0.5, F + 1.65, -6.05, kx1, F + 1.75, -6.6);
    box('chrome', kx1 - 0.25, F + 1.75, -6.2, kx1, C, -6.45);
    solid(kx1 - 0.63, -6.01, kx1, -8.54);
    // links: smal aanrecht met kastjes
    const kx0 = -5.24;
    box('whitePaint', kx0, F, -6.6, kx0 + 0.42, F + 0.86, -8.0);
    box('wood', kx0, F + 0.86, -6.6, kx0 + 0.45, F + 0.9, -8.0);
    box('whitePaint', kx0, F + 1.5, -6.6, kx0 + 0.33, F + 2.3, -8.0);
    box('tileWhite', kx0, F + 0.9, -6.6, kx0 + 0.01, F + 1.5, -8.0);
    for (let z = -6.62; z > -7.95; z -= 0.46) box('trim', kx0 + 0.42, F + 0.1, z - 0.44, kx0 + 0.43, F + 0.82, z - 0.02);
    // rood-witte theedoek aan het aanrecht
    box('redTowel', kx0 + 0.45, F + 0.45, -7.2, kx0 + 0.46, F + 0.85, -7.5);
    // één kastdeurtje hangt open
    { const m = at(kx0 + 0.33, -7.06, 0.9); lbox('whitePaint', m, 0, F + 1.52 - F, 0, 0.018, F + 2.28 - F, -0.44); }
    solid(kx0, -6.6, kx0 + 0.45, -8.0);
    // radiator naast de achterdeur
    for (let i = 0; i < 6; i++) box('whitePaint', -4.0 + i * 0.1, F + 0.12, -8.54, -3.97 + i * 0.1, F + 0.9, -8.46);
    // gebroken bord op de vloer
    for (let i = 0; i < 5; i++) { const g = new THREE.CircleGeometry(0.06, 3); g.rotateX(-Math.PI / 2); g.rotateY(i * 1.3); g.translate(-4.5 + i * 0.09, F + 0.005, -7.2 - (i % 2) * 0.12); b.add('ceramic', g); }
  }

  // ================= Slaapkamer 5,4 m² =================
  {
    // witte schuifkast met spiegeldeuren tegen de westwand
    const m = at(-3.17, -7.25, facing(1, 0));
    lbox('whitePaint', m, -0.7, 0, 0, 0.7, 2.25, 0.6);
    lbox('mirror', m, -0.66, 0.06, 0.6, 0.0, 2.2, 0.605);
    lbox('mirror', m, 0.0, 0.06, 0.62, 0.66, 2.2, 0.625);
    lbox('trim', m, -0.005, 0.06, 0.6, 0.005, 2.2, 0.63);
    lsolid(m, -0.7, 0, 0.7, 0.63);
    // kastje in de hoek
    const k = at(-1.295, -6.55, Math.PI);
    lbox('whitePaint', k, -0.3, 0.02, 0, 0.3, 2.3, 0.025);
    lbox('chrome', k, -0.25, 1.05, 0.025, -0.22, 1.15, 0.045);
    // radiator
    for (let i = 0; i < 8; i++) box('whitePaint', -1.9 + i * 0.1, F + 0.12, -8.54, -1.87 + i * 0.1, F + 0.7, -8.46);
    // matras op de vloer met een verkreukeld laken
    box('mattress', -2.2, F, -6.8, -1.1, F + 0.18, -8.3);
    const sh = sheetedGeo(1.0, 0.06, 1.0, 91); sh.translate(-1.65, F + 0.16, -7.9); b.add('sheet', sh);
    solid(-2.2, -6.8, -1.1, -8.3);
    // trapje (wit met houten treden)
    const t = at(-2.6, -6.4, 0.4);
    for (const x of [-0.2, 0.2]) { lbox('whitePaint', t, x - 0.02, 0, -0.18, x + 0.02, 0.62, -0.14); lbox('whitePaint', t, x - 0.02, 0, 0.14, x + 0.02, 0.62, 0.18); }
    lbox('wood', t, -0.22, 0.3, -0.12, 0.22, 0.33, 0.12);
    lbox('wood', t, -0.22, 0.6, -0.15, 0.22, 0.63, 0.15);
    lsolid(t, -0.25, -0.2, 0.25, 0.2);
  }

  // ================= Badkamer =================
  {
    // wasmachine met droger erop
    for (const y of [0, 0.86]) {
      box('ceramic', -3.74, F + y, -9.36, -3.15, F + y + 0.85, -9.96);
      b.add('blackMetal', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20).rotateZ(Math.PI / 2).translate(-3.145, F + y + 0.45, -9.66));
      b.add('glassClear', new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20).rotateZ(Math.PI / 2).translate(-3.14, F + y + 0.45, -9.66));
    }
    solid(-3.75, -9.36, -3.15, -9.97);
    // wit badmeubel met spiegelkast tegen de voorwand
    box('whitePaint', -3.7, F + 0.3, -8.89, -3.0, F + 0.82, -9.34);
    box('ceramic', -3.72, F + 0.82, -8.89, -2.98, F + 0.88, -9.36);
    box('chrome', -3.38, F + 0.88, -8.95, -3.34, F + 1.02, -8.99);
    box('whitePaint', -3.65, F + 1.2, -8.89, -3.05, F + 1.9, -9.03);
    box('mirror', -3.63, F + 1.22, -9.03, -3.07, F + 1.88, -9.035);
    solid(-3.72, -8.89, -2.98, -9.36);
    // toilet
    box('ceramic', -2.45, F, -9.97, -2.05, F + 0.8, -9.8);
    box('ceramic', -2.4, F, -9.8, -2.1, F + 0.42, -9.4);
    solid(-2.45, -9.4, -2.05, -9.97);
    // inloopdouche met donkere tegels en een glazen wand
    box('tileDark', -1.75, F, -9.96, -0.995, F + 2.3, -9.955);
    box('tileDark', -1.0, F, -8.9, -0.995, F + 2.3, -9.96);
    box('tileDark', -1.75, F + 0.001, -8.9, -1.0, F + 0.006, -9.96);
    box('glassClear', -1.76, F + 0.05, -9.0, -1.75, F + 2.05, -9.65);
    box('chrome', -1.765, F + 2.05, -9.0, -1.745, F + 2.08, -9.65);
    b.add('chrome', new THREE.CylinderGeometry(0.01, 0.01, 1.2, 6).translate(-1.05, F + 1.5, -9.6));
    b.add('chrome', new THREE.CylinderGeometry(0.13, 0.13, 0.02, 16).translate(-1.3, F + 2.12, -9.45));
    box('chrome', -1.3, F + 2.12, -9.46, -1.0, F + 2.14, -9.44);
    solid(-1.76, -9.0, -1.74, -9.65);
    // handdoek op de vloer
    const tw = sheetedGeo(0.5, 0.05, 0.35, 77); tw.translate(-2.7, F, -9.5); b.add('linen', tw);
  }

  // ================= Toilet =================
  {
    // schuin plafond (onder de trap)
    const g = new THREE.PlaneGeometry(1.14, 0.95); g.rotateX(Math.PI / 2); g.rotateZ(-0.5); g.translate(-2.95, F + 2.2, -4.365); b.add('plaster', g);
    box('ceramic', -2.95, F, -4.2, -2.6, F + 0.42, -4.5);
    box('ceramic', -2.72, F + 0.42, -4.15, -2.58, F + 0.85, -4.55);
    box('linen', -2.95, F + 0.42, -4.21, -2.73, F + 0.44, -4.49);
    solid(-2.95, -4.15, -2.57, -4.55);
    // fonteintje
    box('ceramic', -3.66, F + 0.82, -3.98, -3.36, F + 0.9, -4.2);
    box('chrome', -3.52, F + 0.9, -4.0, -3.5, F + 1.02, -4.02);
    box('chrome', -3.52, F + 1.0, -4.0, -3.5, F + 1.02, -4.08);
    // wc-rolletje
    b.add('linen', new THREE.CylinderGeometry(0.055, 0.055, 0.1, 12).rotateZ(Math.PI / 2).translate(-2.62, F + 0.65, -3.98 - 0.25));
  }

  // ================= Kast 1,0 m² (meterkast) =================
  box('paintGrey', -2.6, F + 1.0, -2.97, -2.58, F + 2.0, -3.8);
  box('whitePaint', -2.68, F + 1.3, -3.1, -2.6, F + 1.75, -3.45);
  for (let i = 0; i < 5; i++) box('blackMetal', -2.62, F + 1.75, -3.15 - i * 0.06, -2.61, C, -3.16 - i * 0.06);
  box('wood', -3.71, F + 1.6, -2.97, -3.4, F + 1.63, -3.8);

  // ================= Entree =================
  {
    // kapstok tussen keuken- en slaapkamerdeur met jassen
    box('woodDark', -3.98, F + 1.72, -5.82, -3.12, F + 1.82, -5.8);
    for (let i = 0; i < 5; i++) box('chrome', -3.9 + i * 0.18, F + 1.7, -5.8, -3.88 + i * 0.18, F + 1.76, -5.72);
    for (const [x, sd] of [[-3.8, 52], [-3.45, 53]]) { const coat = sheetedGeo(0.38, 1.05, 0.16, sd); coat.translate(x, F + 0.62, -5.68); b.add('fabric', coat); }
    solid(-4.0, -5.82, -3.1, -5.55);
    // zwart-wit foto's aan de wand
    const m = at(-4.9, -4.35, facing(1, 0));
    lbox('blackMetal', m, -0.35, 1.45, 0, 0.0, 1.9, 0.02); lbox('photo1', m, -0.32, 1.48, 0.02, -0.03, 1.87, 0.024);
    lbox('blackMetal', m, 0.08, 1.5, 0, 0.38, 1.85, 0.02); lbox('photo2', m, 0.11, 1.53, 0.02, 0.35, 1.82, 0.024);
    const m2 = at(-1.6, -5.82, 0);
    for (const [x, k] of [[-0.45, 'photo3'], [0.0, 'photo1'], [0.45, 'photo2']]) { lbox('blackMetal', m2, x - 0.17, 1.4, 0, x + 0.17, 1.85, 0.02); lbox(k, m2, x - 0.14, 1.43, 0.02, x + 0.14, 1.82, 0.024); }
    // viool aan de muur
    const v = at(-3.88, -4.4, facing(-1, 0), F + 1.25);
    lgeo('wood', v, new THREE.SphereGeometry(0.1, 14, 10).scale(1, 1, 0.3).translate(0, 0, 0.04));
    lgeo('wood', v, new THREE.SphereGeometry(0.085, 14, 10).scale(1, 1, 0.3).translate(0, 0.16, 0.04));
    lgeo('blackWood', v, new THREE.BoxGeometry(0.03, 0.26, 0.02).translate(0, 0.38, 0.05));
    lgeo('blackWood', v, new THREE.BoxGeometry(0.04, 0.07, 0.03).translate(0, 0.54, 0.05));
    // kaal peertje aan het plafond
    b.add('blackMetal', new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4).translate(-3.0, C - 0.25, -5.35));
    b.add('glassFrost', new THREE.SphereGeometry(0.04, 10, 8).translate(-3.0, C - 0.53, -5.35));
    // post op de mat bij de voordeur
    box('fabricGrey', -1.75, F, -4.4, -1.05, F + 0.012, -5.1);
  }

  // ================= Slaapkamer 7,0 m² =================
  {
    // tweepersoonsbed met blauwe sprei, hoofdeind tegen de oostwand
    const m = at(-1.68, -1.65, facing(-1, 0));
    lbox('woodDark', m, -0.82, 0, 0, 0.82, 1.0, 0.06);
    lbox('woodDark', m, -0.82, 0.1, 0.06, 0.82, 0.32, 2.05);
    lbox('mattress', m, -0.78, 0.32, 0.07, 0.78, 0.52, 2.0);
    lgeo('bedspread', m, sheetedGeo(1.62, 0.18, 1.55, 101).translate(0, 0.42, 1.25));
    for (const x of [-0.4, 0.4]) lgeo('linen', m, sheetedGeo(0.62, 0.14, 0.38, 111 + x).translate(x, 0.52, 0.3));
    lsolid(m, -0.82, 0, 0.82, 2.08);
    // luchtballon-doek boven het bed
    lbox('woodDark', m, -0.45, 1.25, 0, 0.45, 1.85, 0.03);
    lbox('balloon', m, -0.43, 1.27, 0.03, 0.43, 1.83, 0.034);
    // nachtkastjes
    for (const x of [-1.05, 1.05]) { lbox('woodDark', m, x - 0.2, 0, 0.02, x + 0.2, 0.5, 0.4); lsolid(m, x - 0.2, 0, x + 0.2, 0.4); }
    lgeo('chrome', m, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10).translate(1.05, 0.51, 0.2));
    // wastafel met spiegel tegen de westwand
    const w = at(-4.85, -1.575, facing(1, 0));
    lbox('ceramic', w, -0.3, 0.72, 0, 0.3, 0.86, 0.42);
    lgeo('chrome', w, new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6).translate(0, 0.94, 0.06));
    lbox('chrome', w, -0.01, 1.02, 0.05, 0.01, 1.03, 0.16);
    lbox('mirror', w, -0.25, 1.1, 0, 0.25, 1.7, 0.012);
    lgeo('chrome', w, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6).translate(0, 0.36, 0.08));
    lsolid(w, -0.3, 0, 0.3, 0.42);
    // inbouwkast linksvoor
    box('whitePaint', -4.85, F, -0.35, -4.24, C - 0.1, -0.99);
    box('trim', -4.24, F + 0.1, -0.4, -4.23, C - 0.2, -0.95);
    box('chrome', -4.235, F + 1.0, -0.88, -4.22, F + 1.12, -0.9);
    solid(-4.85, -0.35, -4.24, -0.99);
    // tv aan de muur
    const t = at(-2.95, -2.67, 0);
    lbox('blackMetal', t, -0.45, 1.3, 0, 0.45, 1.84, 0.05);
    lbox('tv', t, -0.43, 1.32, 0.05, 0.43, 1.82, 0.052);
    // jaloezie voor het raam en blauwe geruite gordijnen
    for (let y = H.sill1 + 0.45; y < H.head1 - 0.05; y += 0.045) {
      const g = new THREE.PlaneGeometry(1.38, 0.045); g.rotateX(-Math.PI / 2 + 0.5); g.translate(-2.6, y, -0.4); b.add('slat', g);
    }
    box('whitePaint', -3.3, H.head1 - 0.06, -0.43, -1.9, H.head1, -0.37);
    for (const [x0, x1, sd] of [[-3.65, -3.15, 121], [-2.05, -1.72, 123]]) {
      const g = new THREE.PlaneGeometry(x1 - x0, H.head1 + 0.1 - F - 0.05, 12, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 28 + sd) * 0.035);
      g.translate((x0 + x1) / 2, (H.head1 + 0.1 + F + 0.05) / 2, -0.45);
      b.add('plaid', g);
    }
    box('chrome', -3.7, H.head1 + 0.1, -0.47, -1.68, H.head1 + 0.12, -0.45);
  }

  // ================= Verval: papieren, vlekken =================
  {
    const R2 = rng(7);
    const spots = [[-6.4, -2.8, 1.4], [-2.6, -5.35, 0.9], [-6.6, -7.4, 1.2], [-3.2, -1.6, 0.7], [-4.4, -3.6, 0.3]];
    for (let i = 0; i < 30; i++) {
      const g = new THREE.PlaneGeometry(0.21, 0.29);
      g.rotateX(-Math.PI / 2); g.rotateY(R2() * 6.28);
      const [cx, cz, rr] = spots[i % spots.length];
      g.translate(cx + (R2() - 0.5) * rr * 2, F + 0.006 + i * 0.0004, cz + (R2() - 0.5) * rr * 1.4);
      b.add('paper', g);
    }
    // vochtplekken onderaan muren
    const stains = [[-8.59, -1.2, 1, 0, 1.8], [-5.03, -2.4, -1, 0, 1.4], [-3.3, -8.53, 0, 1, 1.2], [-4.89, -3.0, 1, 0, 1.0], [-6.5, -8.53, 0, 1, 1.6], [-1.69, -0.9, -1, 0, 1.0]];
    for (const [x, z, nx, nz, w] of stains) {
      const g = new THREE.PlaneGeometry(w, 1.3);
      g.applyMatrix4(at(x + nx * 0.004, z + nz * 0.004, facing(nx, nz), F + 0.65));
      b.add('stain', g);
    }
  }


  // ================= Jaren van verval =================
  {
    const R3 = rng(99);
    // spinrag: driehoek van de hoek naar beide muren en een stukje omlaag
    for (const [p, q1, q2, ceil, s1] of webs) {
      const g = new THREE.BufferGeometry();
      const yc = ceil - 0.01;
      g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], yc - s1 * 1.2, p[1], q1[0], yc, q1[1], q2[0], yc, q2[1], p[0], yc, p[1], q1[0], yc, q1[1], p[0], yc - s1 * 1.2, p[1]], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 2));
      g.computeVertexNormals();
      b.add('web', g);
    }
    // gat in het plafond van de woonkamer, met naar beneden gevallen stukken
    {
      const hx = -7.4, hz = -1.2;
      const s = new THREE.Shape();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = 0.45 + R3() * 0.3; i ? s.lineTo(hx + Math.cos(a) * rr, hz + Math.sin(a) * rr * 0.8) : s.moveTo(hx + Math.cos(a) * rr, hz + Math.sin(a) * rr * 0.8); }
      const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.translate(0, C - 0.004, 0); b.add('hole', g);
      // latten die uit het gat hangen
      for (let i = 0; i < 5; i++) { const lx = hx - 0.3 + i * 0.15; const lg = new THREE.BoxGeometry(0.03, 0.02, 0.7); lg.rotateX(0.5 + R3() * 0.5); lg.translate(lx, C - 0.2, hz + 0.1); b.add('wood', lg); }
      for (let i = 0; i < 22; i++) { const x = hx + (R3() - 0.5) * 1.6, z = hz + (R3() - 0.5) * 1.4, w = 0.05 + R3() * 0.22; const g2 = new THREE.BoxGeometry(w, 0.02 + R3() * 0.04, w * (0.5 + R3())); g2.rotateY(R3() * 3); g2.rotateX((R3() - 0.5) * 0.4); g2.translate(x, F + 0.02, z); b.add('plaster', g2); }
    }
    // stukken pleisterwerk die van de muren zijn gevallen: baksteen erachter, brokken op de grond
    const patches = [[-8.6, -6.0, 1, 0, 1.6], [-5.02, -0.9, -1, 0, 1.2], [-4.9, -4.5, 1, 0, 0.9], [-1.68, -2.3, -1, 0, 1.9], [-3.29, -7.3, -1, 0, 0.6], [-5.38, -8.2, -1, 0, 1.4], [-3.17, -8.3, 1, 0, 1.0]];
    for (const [x, z, nx, nz, y] of patches) {
      const s = new THREE.Shape(), rr = 0.25 + R3() * 0.3;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, q = rr * (0.6 + R3() * 0.6); i ? s.lineTo(Math.cos(a) * q * 1.3, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q * 1.3, Math.sin(a) * q); }
      const g = new THREE.ShapeGeometry(s);
      g.applyMatrix4(at(x + nx * 0.006, z + nz * 0.006, facing(nx, nz), F + y));
      b.add('brick', g);
      for (let i = 0; i < 6; i++) { const w = 0.04 + R3() * 0.12; const g2 = new THREE.BoxGeometry(w, 0.02, w); g2.rotateY(R3() * 3); g2.translate(x + nx * (0.1 + R3() * 0.4) + nz * (R3() - 0.5) * 0.6, F + 0.01, z + nz * (0.1 + R3() * 0.4) + nx * (R3() - 0.5) * 0.6); b.add('plaster', g2); }
    }
    // dode bladeren die door de balkondeur naar binnen zijn gewaaid, en overal rommel
    for (let i = 0; i < 60; i++) {
      const g = new THREE.PlaneGeometry(0.06 + R3() * 0.05, 0.09 + R3() * 0.05); g.rotateX(-Math.PI / 2); g.rotateY(R3() * 6);
      const cx = i < 35 ? -7.6 + R3() * 1.8 : -6.8 + (R3() - 0.5) * 3, cz = i < 35 ? -8.3 + R3() * 1.6 : -2 + (R3() - 0.5) * 3;
      g.translate(cx, F + 0.004 + R3() * 0.004, cz); b.add('leaf', g);
    }
    // glasscherven onder het raam van de grote slaapkamer en kapotte fles in de keuken
    for (let i = 0; i < 14; i++) { const g = new THREE.CircleGeometry(0.03 + R3() * 0.05, 3); g.rotateX(-Math.PI / 2); g.rotateY(R3() * 6); g.translate(-2.6 + (R3() - 0.5) * 1.2, F + 0.005, -0.6 - R3() * 0.6); b.add('glassClear', g); }
    // scheef hangende en gevallen lijsten
    lbox('blackMetal', at(-8.45, -2.4, facing(1, 0) + 0.15).multiply(new THREE.Matrix4().makeRotationX(-1.3)), -0.3, 0, 0, 0.3, 0.02, 0.4);
    // omgevallen plantenpot met aarde
    { const m = at(-6.3, -0.4, 0.8).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); lgeo('pot', m, new THREE.CylinderGeometry(0.12, 0.09, 0.25, 12).translate(0, 0.13, 0)); }
    { const g = new THREE.CircleGeometry(0.35, 10); g.rotateX(-Math.PI / 2); g.scale(1.4, 1, 0.8); g.translate(-6.0, F + 0.006, -0.45); b.add('woodDark', g); }
    // vuilniszakken en dozen in de gang
    for (const [x, z, sd] of [[-4.6, -4.6, 141], [-4.5, -4.2, 142], [-1.5, -5.5, 143]]) { const g = sheetedGeo(0.45, 0.5, 0.4, sd); g.translate(x, F, z); b.add('blackMetal', g); solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25); }
    for (const [x, z, r] of [[-2.0, -5.4, 0.3], [-4.6, -5.4, 0.5]]) { const m = at(x, z, r); lbox('wood', m, -0.25, 0, -0.2, 0.25, 0.35, 0.2); lsolid(m, -0.25, -0.2, 0.25, 0.2); }
  }

  const meshes = b.build(scene);

  // ================= Plafondventilator (draait nog langzaam) =================
  const fan = new THREE.Group();
  {
    const wood = M.wood, metal = M.blackMetal;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), metal); rod.position.y = -0.175; fan.add(rod);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 16), metal); motor.position.y = -0.4; fan.add(motor);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.glassFrost); bowl.position.y = -0.47; fan.add(bowl);
    const blades = new THREE.Group(); blades.position.y = -0.42;
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BoxGeometry(0.6, 0.012, 0.14); g.translate(0.42, 0, 0);
      const bl = new THREE.Mesh(g, wood); bl.rotation.y = (i / 5) * Math.PI * 2; bl.rotation.x = 0.12; bl.castShadow = true; blades.add(bl);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.03), metal); arm.position.x = 0.14; const ag = new THREE.Group(); ag.rotation.y = bl.rotation.y; ag.add(arm); blades.add(ag);
    }
    fan.add(blades);
    fan.userData.blades = blades;
    for (const c of fan.children) c.castShadow = true;
    fan.position.set(-6.85, C, -2.0);
    scene.add(fan);
  }

  // ================= Deuren (tik om te openen of te sluiten) =================
  const knob = M.chrome;
  const doors = [];
  const mk = (hinge, end, swing, angle, style = 'panel', mat = M.doorPaint, height = DOOR_H) => {
    const t = [end[0] - hinge[0], end[1] - hinge[1]];
    const sign = Math.sign(swing[0] * -t[1] + swing[1] * t[0]) || 1;
    const d = new Door({ hinge, end, y: F, height, wood: mat, glass: M.glassFrost, knob, style, openSign: sign, openAngle: 1.55, angle });
    scene.add(d.pivot);
    doors.push(d);
    return d;
  };
  mk([-4.96, -3.86], [-4.96, -3.19], [-1, 0], 0.55); // woonkamer (half open)
  mk([-4.78, -2.755], [-4.03, -2.755], [0, 1], 0); // slaapkamer voor
  mk([-3.795, -3.73], [-3.795, -3.22], [-1, 0], 0); // kast
  mk([-3.5, -4.83], [-2.9, -4.83], [0, -1], 0, 'glassTop'); // toilet
  mk([-5.32, -5.7], [-5.32, -5.03], [-1, 0], 0.25); // eetkamer
  mk([-4.7, -5.915], [-4.15, -5.915], [0, -1], 1.3); // keuken (open)
  mk([-2.32, -5.91], [-2.99, -5.91], [0, -1], 0); // slaapkamer achter
  mk([-2.07, -8.715], [-2.83, -8.715], [0, 1], 0, 'glassTop', M.doorPaint, 2.05); // badkamer
  mk([-8.37, -8.715], [-7.53, -8.715], [0, 1], 0, 'glass', M.whitePaint); // balkondeur
  mk([-4.82, -8.715], [-4.11, -8.715], [0, 1], 0, 'glassTop', M.whitePaint); // achterdeur keuken
  mk([-7.72, -4.565], [-7.02, -4.565], [0, 1], 0.9, 'glass'); // suitedeur links
  mk([-6.31, -4.565], [-7.01, -4.565], [0, 1], 0.15, 'glass'); // suitedeur rechts

  const update = (dt) => {
    fan.userData.blades.rotation.y += dt * 0.9;
  };

  return { colliders, doors, meshes, M, update };
}
