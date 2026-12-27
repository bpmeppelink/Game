import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { worldUV } from '../../engine/textures.js';
import { initAssets, loadTextures, loadProps, scan, paint, layer, tex, PropSet } from '../../engine/assets.js';
import { moulding, DoorLeaf } from '../../engine/door.js';
import { loadGI, applyGI, giUniforms, giLuminance, giRaycast } from '../../engine/gi.js';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H, buildBlock, buildRoof } from './building.js';
import { bikeGeometry, lanternGeometry } from './props.js';
import { buildApartment, ROOMS } from './apartment.js';
import { buildSurroundings, buildStreetProps } from './surroundings.js';
import { decayStreet, growStreet } from './overgrowth.js';
import { buildRoute, growRoute, START, ROW } from './route.js';
import { Ending, loadBaby } from './ending.js';
import { Shells } from './shells.js';
import { Burn } from './burn.js';
import { loadFire } from '../../engine/fire.js';
import { Shotgun } from '../../weapon/shotgun.js';
import { loadHand } from '../../weapon/hands.js';
import { Zombie, loadZombie, loadVoices } from '../../engine/zombie.js';
import { Outside, OUTSIDE_LOOKS } from './outside.js';
import { lampGlow } from '../../engine/lampglow.js';
import { Nav } from '../../engine/nav.js';
import { tidy, shadowShapes } from '../../engine/lean.js';

// Level 1 — de flat. Fase 1: de straat bij nacht.

const ROW_X0 = -8.95, ROW_X1 = 35.8 + 8.95;
const LIT_WINDOW = new THREE.Vector3(-7.0, 4.3, 0.1);
const BLOCKS = [0, 17.9, 35.8];

// Kijkrichtingen in de zaklampbundel (opzij, omhoog) en hoe zwaar ze meetellen
const BEAM = [[0, 0, 1], [0.25, 0, 2.6], [-0.25, 0, 2.6], [0.42, 0, 4.5], [-0.42, 0, 4.5]];

const MOON_DIR = new THREE.Vector3(-0.72, 0.57, 0.45).normalize(); // links boven: strijklicht over de gevel

// Echte nachtlucht (foto met maanverlichte wolken), gedraaid zodat de maan bij het licht past.
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSky: { value: tex('sky') }, uMist: { value: new THREE.Vector4(0, 0, 0, 0) }, uMoon: { value: MOON_DIR }, uTurn: { value: 0.593 - (Math.atan2(MOON_DIR.z, MOON_DIR.x) / (2 * Math.PI) + 0.5) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform sampler2D uSky; uniform vec4 uMist; uniform vec3 uMoon; uniform float uTurn;
      void main(){
        vec3 d = normalize(vDir);
        float el = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265;       // 0 = horizon, 0.5 = recht omhoog
        float v = (el + 0.015625) / 0.515625;
        float u = atan(d.z, d.x) / 6.2831853 + 0.5 + uTurn;
        // eigen afgeleiden: geen naad waar de hoek rondspringt
        float u2 = fract(u + 0.5) - 0.5;
        vec2 dx = dFdx(vec2(u, v)), dy = dFdy(vec2(u, v)), dx2 = dFdx(vec2(u2, v)), dy2 = dFdy(vec2(u2, v));
        if (dot(dx2, dx2) < dot(dx, dx)) dx = dx2; if (dot(dy2, dy2) < dot(dy, dy)) dy = dy2;
        vec3 t = textureGrad(uSky, vec2(u, clamp(v, 0.004, 0.996)), dx, dy).rgb;
        float l = dot(t, vec3(0.3, 0.59, 0.11));
        vec3 c = mix(vec3(l), t, 0.8) * pow(l, 1.25) * vec3(0.115, 0.13, 0.165);
        float m = max(dot(d, uMoon), 0.0);
        c *= 1.0 + 2.2 * pow(m, 18.0);
        // stadsgloed boven de daken
        c += vec3(0.030, 0.019, 0.011) * exp(-max(d.y, 0.0) * 7.0);
        c = mix(vec3(0.030, 0.027, 0.028), c, smoothstep(-0.03, 0.06, d.y));
        c = mix(c, uMist.rgb, uMist.a * exp(-max(d.y, 0.0) * 1.4)); // mist boven de horizon (startmenu)
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// Alles wat geladen moet zijn voordat het level gebouwd kan worden
const MATS = ['brick', 'plinth', 'concrete', 'klinker', 'asphalt', 'grass', 'roof', 'bark', 'plaster', 'flaking', 'ruined', 'laminate', 'oak', 'darkwood', 'wornwood', 'peel', 'marble',
  'leather', 'linen', 'corduroy', 'carpet', 'terry', 'steelrust', 'greensteel', 'granito', 'planks', 'mud', 'stoep', 'tilewhite', 'tilebeige', 'tiledark', 'vinyl', 'checker'];
const FACS = ['facTower', 'facDark', 'facRow', 'facOld', 'facNew', 'facRust', 'facRed', 'fac60', 'facBack'];
const TEXTURES = [...MATS.flatMap((m) => [m + '_d', m + '_n', m + '_a']), ...FACS.flatMap((m) => [m + '_d', m + '_e', m + '_a']), 'noise_x', 'water_n', 'sky', 'art_d', 'flora_d', 'flora_n', 'verf_d', 'verf_n', 'gelakt_d', 'gelakt_n', 'gelakt_a', 'wieg_d', 'wieg_n', 'wieg_a'];

function curtainTexture() {
  // vitrage: lichte stof met verticale plooien en wat vlekken, gezien door donker glas
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#6a665e'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x++) {
    const v = 0.5 + 0.5 * Math.sin(x * 0.55) * Math.sin(x * 0.13 + 1);
    g.fillStyle = `rgba(20,18,15,${0.45 * v})`; g.fillRect(x, 0, 1, 128);
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(30,25,15,${Math.random() * 0.15})`; g.fillRect(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 20, 4 + Math.random() * 30); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function coneMaterial() {
  // zichtbare lichtbundel van de lantaarn in de nevel
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(1.0, 0.62, 0.3) }, uStrength: { value: 0.035 } },
    vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ vH = uv.y; vec4 wp = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-wp.xyz); gl_Position = projectionMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float a = uStrength * edge * pow(max(vH, 0.0), 1.6);
        gl_FragColor = vec4(uColor * a, 1.0); }`,
  });
}


function canvasT(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Huisnummerbordje: wit emaille met zwarte cijfers
function plateTexture(text) {
  return canvasT(256, 100, (g, w, h) => {
    g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f0ea'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 14); g.fill();
    g.fillStyle = '#111'; g.font = 'bold 66px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
    g.beginPath(); g.arc(18, h / 2, 5, 0, 7); g.arc(w - 18, h / 2, 5, 0, 7); g.fill();
  });
}
function coirTexture(word) {
  return canvasT(768, 480, (g, w, h) => {
    g.fillStyle = '#7d5c36'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60000; i++) { const v = Math.random(); g.strokeStyle = `rgba(${40 + v * 150},${28 + v * 105},${14 + v * 55},0.5)`; const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.stroke(); }
    g.scale(3, 3); w /= 3; h /= 3;
    if (word) { g.fillStyle = 'rgba(24,16,10,0.72)'; g.font = 'italic bold 44px Georgia, serif'; g.textAlign = 'center'; g.fillText(word, w / 2, h / 2 + 14); }
    else { g.strokeStyle = 'rgba(30,20,12,0.7)'; g.lineWidth = 6; for (const x of [70, 186]) { g.beginPath(); g.ellipse(x, h / 2, 34, 22, 0, 0, 7); g.stroke(); } }
  });
}

// Portiekdeur zoals op de foto: gelakt hout, smalle hoge matglasstrook, messing knop en brievenbus.
// Lokaal: dikte langs x, breedte langs z (0..W), hoogte langs y.
function portiekDoor(W, Hh, wood, glass, brass) {
  const door = new THREE.Group();
  const T = 0.05;
  const part = (z0, y0, z1, y1, th, mat, x = 0) => {
    const geo = new THREE.BoxGeometry(th, y1 - y0, z1 - z0);
    geo.translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
    worldUV(geo, 0.62, 'u');
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    door.add(m);
    return m;
  };
  const st = 0.13, gz0 = W * 0.3, gz1 = gz0 + 0.17, gy0 = 0.95, gy1 = Hh - 0.25;
  part(0, 0, st, Hh, T, wood); // stijlen
  part(W - st, 0, W, Hh, T, wood);
  part(st, Hh - 0.2, W - st, Hh, T, wood); // bovendorpel
  part(st, 0, W - st, 0.32, T, wood); // onderdorpel
  part(st, 0.32, W - st, gy0, T * 0.6, wood); // onderpaneel
  part(st, 0.6, W - st, 0.64, T, wood); // regel
  part(st, gy0, gz0, gy1, T, wood); // naast de glasstrook
  part(gz1, gy0, W - st, gy1, T, wood);
  part(gz0, gy0 - 0.04, gz1, gy0, T, wood);
  part(gz0 - 0.02, gy0 - 0.06, gz1 + 0.02, gy0 - 0.03, T + 0.02, wood);
  part(st, gy1, W - st, Hh - 0.2, T, wood);
  part(gz0, gy0, gz1, gy1, 0.012, glass);
  // lijstwerk rond het glas en de panelen
  const rim = (z0, y0, z1, y1, xi, w) => { const g = moulding(z0, y0, z1, y1, T / 2 + 0.002, xi, w); worldUV(g, 0.62, 'u'); const m = new THREE.Mesh(g, wood); m.castShadow = m.receiveShadow = true; door.add(m); };
  rim(gz0, gy0, gz1, gy1, 0.007, 0.018); rim(st, 0.32, W - st, 0.6, T * 0.3, 0.022); rim(st, 0.64, W - st, gy0 - 0.04, T * 0.3, 0.022);
  for (const x of [-1, 1]) for (const y of [0.22, Hh - 0.22]) { part(0.006, y - 0.05, 0.03, y + 0.05, 0.003, brass, x * (T / 2 + 0.001)); }
  // messing knop, sleutelgat en brievenbus
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), brass);
  knob.position.set(T / 2 + 0.03, 1.0, W - 0.08); door.add(knob);
  const knob2 = knob.clone(); knob2.position.x = -knob.position.x; door.add(knob2);
  part(W - 0.1, 0.88, W - 0.06, 0.94, 0.01, brass, T / 2 + 0.004);
  part(gz0 - 0.05, 0.72, gz1 + 0.05, 0.8, 0.012, brass, T / 2 + 0.004);
  part(gz0 - 0.03, 0.74, gz1 + 0.03, 0.78, 0.014, new THREE.MeshBasicMaterial({ color: 0x050505 }), T / 2 + 0.006);
  return door;
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c01818'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1d3f9c'; g.beginPath(); g.arc(64, 64, 48, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c01818'; g.lineWidth = 12; g.beginPath(); g.moveTo(30, 30); g.lineTo(98, 98); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,200,140,0.9)'); gr.addColorStop(0.3, 'rgba(255,170,100,0.25)'); gr.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Onregelmatig flikkerende lamp: aan met trillinkjes, haperen, soms even helemaal uit.
class Flicker {
  constructor() { this.level = 0; this.mode = 'off'; this.t = 1.2; this.target = 0; }
  update(dt) {
    this.t -= dt;
    if (this.t <= 0) {
      const r = Math.random();
      if (this.mode === 'on') { this.mode = r < 0.6 ? 'flicker' : 'off'; this.t = this.mode === 'off' ? 0.3 + Math.random() * 2.5 : 0.4 + Math.random() * 1.4; }
      else if (this.mode === 'off') { this.mode = r < 0.5 ? 'flicker' : 'on'; this.t = 0.8 + Math.random() * 3; }
      else { this.mode = r < 0.55 ? 'on' : 'off'; this.t = this.mode === 'on' ? 1 + Math.random() * 3.5 : 0.2 + Math.random() * 1.8; }
    }
    if (this.mode === 'on') this.target = 0.85 + Math.random() * 0.15;
    else if (this.mode === 'off') this.target = 0;
    else if (Math.random() < dt * 14) this.target = Math.random() < 0.5 ? 0.05 : 0.6 + Math.random() * 0.4;
    // gloeidraad: snel aan, iets trager uit
    const k = this.target > this.level ? 30 : 12;
    this.level += (this.target - this.level) * Math.min(1, dt * k);
    return this.level;
  }
}

export class Level1 {
  constructor(engine) {
    this.engine = engine; // { renderer, scene, camera, player, audio, input }
    this.time = 0;
    this.crowT = 2.5;
    this.state = 'street';
  }

  static async preload(renderer, onProgress) {
    initAssets(renderer);
    let done = 0; const all = [];
    const track = (p) => { all.push(p); return p.then((v) => { done++; onProgress(done / all.length); return v; }); };
    const jobs = TEXTURES.map((t) => track(loadTextures([t])));
    jobs.push(track(loadProps(['binnen'])), track(loadProps(['buiten'])), track(loadGI()), track(loadHand()), ...['dreads', 'stoel', ...OUTSIDE_LOOKS].map((l) => track(loadZombie(l, renderer))), track(loadBaby(renderer)), track(loadFire()));
    await Promise.all(jobs);
  }

  build() {
    const { scene, renderer } = this.engine;
    const r = renderer.renderer;
    shadowShapes(r);
    scene.fog = new THREE.FogExp2(0x15161b, 0.011);
    scene.background = new THREE.Color(0x0b0c10);
    giUniforms.uNoise.value = tex('noise_x');
    this.lamps = []; // buitenlampen, zie engine/lampglow.js
    this.bakeLights = []; // lampen die alleen in het doorgerekende licht zitten (zie tools/bake.mjs)

    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), skyMaterial());
    sky.renderOrder = -1;
    scene.add(sky);
    this.sky = sky;
    // voorlopige spiegeling; na het bouwen vervangen door opnames van de echte straat en kamers
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), sky.material));
    const pmrem = new THREE.PMREMGenerator(r);
    const env = pmrem.fromScene(envScene, 0, 0.1, 20, { size: 128 }).texture;
    this.pmrem = pmrem;
    this.env = env;

    // materialen
    const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
    const M = {
      brick: scan('brick', { envMap: env, color: 0xc4ccc8, normalScale: 1.3, surf: { dirt: 0.75, floor: H.F1, moss: 0.2 } }),
      plinth: scan('plinth', { envMap: env, normalScale: 1.3, surf: { dirt: 0.8, floor: 0.12, moss: 0.7 } }),
      concrete: scan('concrete', { envMap: env, surf: { dirt: 1, floor: 0, moss: 0.6 } }),
      street: scan('klinker', { envMap: env, color: 0xd4dcda, normalScale: 1.25, surf: { dirt: 0.3, wet: true, moss: 0.5, relief: [0.026, 1 / 1.6] } }),
      sidewalk: scan('stoep', { envMap: env, surf: { dirt: 0.6, wet: true, moss: 0.55, relief: [0.014, 1 / 1.2] } }),
      roof: scan('roof', { envMap: env, side: THREE.DoubleSide }),
      frame: paint(0xf0eee8, { envMap: env, peel: -0.56 }),
      wood: scan('oak', { envMap: env, color: 0x8a5230, roughness: 0.6, surf: { dirt: 0.5, floor: 0 } }),
      metal: scan('steelrust', { envMap: env, color: 0x8a8d90, roughness: 0.75, metalness: 0.35 }),
      roofDark: std({ color: 0x141416, roughness: 0.85 }),
      glass: std({ color: 0x06080a, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.6 }),
      glassCurtain: std({ map: curtainTexture(), color: 0x8a8a90, roughness: 0.08, envMapIntensity: 1.4 }),
      glassLit: std({ color: 0x101010, roughness: 0.04, transparent: true, opacity: 0.18, depthWrite: false }),
      bark: scan('bark', { envMap: env, envMapIntensity: 0.3 }),
      tire: std({ color: 0x0b0b0b, roughness: 0.85 }),
      water: std({ color: 0x050706, roughness: 0.07, normalMap: tex('water_n'), envMapIntensity: 1.5 }),
      granite: scan('granito', { envMap: env, color: 0xb0aeaa, roughness: 0.75, surf: { dirt: 0.8, floor: -2 } }),
    };
    M.water.normalScale.set(0.32, 0.32);
    M.water.userData.mirror = true;
    this.M = M;

    const b = new Batch({ bevel: 0.008 });
    b.material('brick', M.brick, { tile: 1.28 });
    b.material('plinth', M.plinth, { tile: 1.3 });
    b.material('concrete', M.concrete, { tile: 2 });
    b.material('street', M.street, { tile: 1.6, castShadow: false });
    b.material('sidewalk', M.sidewalk, { tile: 1.2, castShadow: false });
    b.material('roof', M.roof, { keepUV: true, castShadow: false });
    b.material('frame', M.frame);
    b.material('fascia', M.frame);
    b.material('wood', M.wood);
    b.material('metal', M.metal);
    b.material('roofDark', M.roofDark, { castShadow: false });
    b.material('glass', M.glass, { castShadow: false });
    b.material('glassCurtain', M.glassCurtain, { castShadow: false });
    b.material('glassLit', M.glassLit, { castShadow: false, receiveShadow: false });
    b.material('water', M.water, { tile: 5, castShadow: false, receiveShadow: false });
    b.material('granite', M.granite, { tile: 1.0 });

    // De flat: drie portiekblokken op een rij, het eerste is "ons" blok
    BLOCKS.forEach((ox, i) => buildBlock(b, ox, { lit: i === 0 }));
    buildRoof(b, ROW_X0, ROW_X1);

    // Straat, bomenstrook, weg, kanaal, ophaalbrug, woonboten, overkant
    const colliders = [];
    buildSurroundings(this, b, scene, colliders);
    decayStreet(this, b, colliders);
    this.route = buildRoute(this, b, scene, colliders); // het lange stuk ernaartoe

    this.meshes = b.build(scene);

    // Fietsen tegen de gevel
    const bikes = [bikeGeometry(0), bikeGeometry(1)];
    const frameMats = [0x1a1a1c, 0x2b3240, 0x40261c, 0x2c2c2c, 0x3d3f35].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.5, envMap: env }));
    const bikeSpots = [[-7.7, 1.05, 1], [-6.6, 1.08, 0], [-4.9, 0.42, 0], [-2.1, 0.42, 1], [1.8, 0.42, 0], [2.8, 0.45, 1], [5.2, 0.95, 0], [6.4, 0.98, 1], [12.5, 1.05, 0], [13.6, 1.05, 1], [19.7, 0.42, 0], [23.3, 0.95, 1]];
    bikeSpots.forEach(([x, z, flip], i) => {
      const v = bikes[i % 2];
      const grp = new THREE.Group();
      const fm = new THREE.Mesh(v.frame, frameMats[i % frameMats.length]);
      const tm = new THREE.Mesh(v.tires, M.tire);
      fm.castShadow = tm.castShadow = true;
      grp.add(fm, tm);
      grp.position.set(x, 0.12, z);
      grp.rotation.set(-0.13, flip ? Math.PI : 0, 0, 'YXZ');
      // stuur iets gedraaid voor realisme
      scene.add(grp);
      colliders.push({ type: 'box', minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.3, maxZ: z + 0.3 });
    });

    // Lantaarnpaal
    const lg = lanternGeometry();
    const LX = -6.3, LZ = 2.6;
    const lan = new THREE.Group();
    const pole = new THREE.Mesh(lg.pole, M.metal);
    pole.castShadow = true;
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.56, 0.28) });
    lan.add(pole, new THREE.Mesh(lg.lamp, lampMat));
    lan.position.set(LX, 0.12, LZ);
    lan.rotation.y = -Math.PI / 2;
    scene.add(lan);
    colliders.push({ type: 'circle', x: LX, z: LZ, r: 0.12 });
    const ls = new THREE.SpotLight(0xffc690, 150, 24, 1.15, 0.9, 2);
    this._still(ls, 1024, 0.3, 24);
    ls.position.set(LX, 6.0, LZ + 0.2);
    ls.target.position.set(LX, 0, LZ + 1.2);
    scene.add(ls, ls.target);
    this.lanternLight = ls;
    const glowTex = glowTexture();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb070, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.position.set(LX, 6.0, LZ + 0.2);
    halo.scale.set(2.2, 2.2, 1);
    scene.add(halo);
    const coneH = 6.0;
    const coneGeo = new THREE.CylinderGeometry(0.12, 2.6, coneH, 20, 1, true);
    coneGeo.translate(0, -coneH / 2, 0);
    const cone = new THREE.Mesh(coneGeo, coneMaterial());
    cone.position.set(LX, 6.0, LZ + 0.2);
    cone.renderOrder = 2;
    scene.add(cone);
    this.lanternGlow = { lamp: lampMat, halo, cone };

    // Verkeersbord
    const sg = new THREE.Group();
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), M.metal);
    sp.position.y = 1.3;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.6 }));
    disc.position.set(0, 2.35, 0.04);
    sg.add(sp, disc);
    sg.position.set(3.7, 0.12, 2.7);
    scene.add(sg);
    colliders.push({ type: 'circle', x: 3.7, z: 2.7, r: 0.08 });

    // Het verlichte appartement (woonkamer achter de erker links op de eerste verdieping)
    this._buildLitRoom(scene);
    this.streetProps = new THREE.Group();
    scene.add(this.streetProps);
    buildStreetProps(this, this.streetProps, colliders);
    this.fires = [growStreet(this, this.streetProps)];
    this.routeProps = new THREE.Group();
    scene.add(this.routeProps);
    this.fires.push(growRoute(this, this.routeProps, colliders));

    // Maanlicht met scherpe schaduwen van bomen en kozijnen (de schaduw wordt één keer getekend)
    const moon = new THREE.DirectionalLight(0x9db2e0, 1.0);
    moon.target.position.set(-2, 0, 4);
    moon.position.copy(MOON_DIR).multiplyScalar(60).add(moon.target.position);
    this._still(moon, 2048);
    Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 26, bottom: -22, near: 5, far: 120 });
    moon.shadow.normalBias = 0.05;
    scene.add(moon, moon.target);
    this.moon = moon;

    // Botsingen en grens van het speelveld
    colliders.push(
      { type: 'box', minX: -80, maxX: -9.25, minZ: -15, maxZ: 0.75 }, // nieuwbouwrij links
      { type: 'box', minX: 51.2, maxX: 120, minZ: -20, maxZ: 60 },
      { type: 'box', minX: ROW_X1 + 1, maxX: 51.2, minZ: -20, maxZ: 0 },
      { type: 'box', minX: 0.8, maxX: ROW_X1 + 1, minZ: -12, maxZ: 0 }, // gebouw rechts van de portiek
      { type: 'box', minX: -1.05, maxX: -0.8, minZ: 0, maxZ: H.stairZ0 }, // wangen van de trap
      { type: 'box', minX: 0.8, maxX: 1.05, minZ: 0, maxZ: H.stairZ0 },
      { type: 'box', minX: -0.8, maxX: 0.8, minZ: -12, maxZ: H.landingZ }, // achterwand overloop
    );
    for (const ox of BLOCKS) {
      if (ox) colliders.push({ type: 'box', minX: ox - 1.05, maxX: ox + 1.05, minZ: 0, maxZ: H.stairZ0 }); // trappen van de buren
      colliders.push({ type: 'box', minX: ox + 4.4, maxX: ox + 7.4, minZ: 0, maxZ: 0.55 });
      colliders.push({ type: 'box', minX: ox - 9.25, maxX: ox - 5.75, minZ: 0, maxZ: 0.66 }); // uitstekende woonkamer
    }
    this.baseColliders = colliders;

    // Wisselende botsingen per fase van het verhaal
    const L = ROW_X0 - 0.35;
    this.colliderSets = {
      street: [
        { type: 'box', minX: L, maxX: -0.8, minZ: -12, maxZ: 0 },
        { type: 'box', minX: -0.8, maxX: 0.8, minZ: -12, maxZ: H.stairZ0 }, // trap nog dicht
      ],
      stairs: [
        { type: 'box', minX: L, maxX: -0.8, minZ: -12, maxZ: 0 },
      ],
      inside: [
        { type: 'box', minX: -1.05, maxX: -0.8, minZ: -12, maxZ: H.doorZ0 },
        { type: 'box', minX: -1.05, maxX: -0.8, minZ: H.doorZ1, maxZ: 0 },
      ],
    };
    this.setColliders('street');

    // Voordeur van het appartement (op een kier) en een stukje donkere gang erachter
    this._buildFrontDoor(scene);
    this.apt = buildApartment(this, scene);
    // tegen een deur aan lopen die niet in het slot zit: hij zwaait van je af, verder open of juist dicht
    for (const d of this.apt.doors) d.onPush = (open) => {
      const to = open ? d.openAngle : 0;
      if (d.angle > 0.08 && Math.abs(d.target - d.angle) < 0.01 && Math.abs(to - d.angle) > 0.01) { d.target = to; this._doorSound(d); }
    };
    this.colliderSets.inside.push(...this.apt.colliders);
    this._tidy(scene);
    this.lanternGlow.dot = lampGlow([{ p: [-6.3, 6.04, 2.8], color: [9, 5.6, 2.8], size: 0.42 }]); // apart: in het startmenu is hij uit
    scene.add(lampGlow(this.lamps), this.lanternGlow.dot);
    this.ending = new Ending(this, scene);
    this.colliderSets.inside.push(this.ending.collider);
    this.homeOnly.push(this.ending.crib);

    const player = this.engine.player;
    player.groundAt = (x, z) => {
      if (x > -0.85 && x < 0.85 && z < H.stairZ0) {
        if (z <= H.stairTopZ) return H.F1;
        return Math.max(0.12, Math.min(H.F1, ((H.stairZ0 - z) / H.tread) * H.rise));
      }
      if (x <= -0.85 && z < 0) return H.F1; // binnen
      return z < 2.75 || z > 16.4 ? 0.12 : z > 8.3 && z < 10.5 ? 0.1 : 0;
    };
    player.place(-2.5, 6.0, 0.12);
    player.pitch = 0.16;
    this.targets = []; // wat geraakt kan worden door het hagelgeweer (zie weapon/shotgun.js)
    this._buildHallZombie();
    this.outside = new Outside(this);
    this.shells = new Shells(this);
    this.weapon = new Shotgun(this);
    this.burn = new Burn(this, scene);
    this.finish();
    this.weapon.ready();
    this.outside.ready();
  }

  // Alles wat stilstaat samenvoegen en in vakken knippen, zodat wat buiten beeld is niets kost (zie engine/lean.js)
  _tidy(scene) {
    this.outdoorCasters = []; this.far = []; this.homeOnly = this.apt.doors.map((d) => d.pivot);
    const shell = this.shell = new THREE.Group(); // muren, vloeren en plafonds van de woning
    scene.add(shell); shell.add(...Object.values(this.apt.meshes));
    if (window.__noEnv) { // tools/bake.mjs wil elk voorwerp apart, op volle sterkte
      for (const m of [...Object.values(this.meshes), ...Object.values(this.route)]) if (m.castShadow) this.outdoorCasters.push(m);
      return;
    }
    const inner = this.apt.materials;
    for (const m of [this.shadeMat, this.hazard, this.meshes.facNew.material, this.apt.M.mirror, this.M.water]) if (m) m.userData.live = true;
    this.doorMeshes = tidy(this.door.children[0], { inner }).meshes;
    for (const d of this.apt.doors) for (const m of d.meshes) if (m.name === 'knob') m.castShadow = false;
    tidy(shell, { inner, shadeCell: 3 });
    for (const g of this.apt.rooms) tidy(g, { inner, shadeCell: 3 });
    for (const g of [this.streetProps, this.routeProps]) for (const m of tidy(g, { inner, cell: 14 }).meshes) { this.far.push([m, 42]); m.userData.noMirror = true; }
    const skip = new Set([this.door, shell, this.streetProps, this.routeProps, ...this.apt.rooms, ...this.apt.doors.map((d) => d.pivot), this.engine.camera]);
    const { meshes, shades } = tidy(scene, { skip, inner });
    this.outdoorCasters.push(...shades, ...meshes.filter((m) => m.castShadow));
    // stukken straat met veel fijne details (hekken, leuningen) zie je van ver niet; gevels blijven altijd staan
    for (const m of meshes) if (m.geometry.boundingSphere.radius < 40) this.far.push([m, m.userData.tris > 1200 ? 50 : 200]);
  }

  // De zombie in de gang: staat om de hoek en komt tevoorschijn zodra de voordeur opengaat
  _buildHallZombie() {
    const F1 = H.F1;
    // vrije plek voor iemand met straal r (muren, meubels en dichte binnendeuren)
    const solid = this.baseColliders.concat(this.colliderSets.inside);
    const leaves = [this.frontLeaf, ...this.apt.doors], open = (d) => d.angle ?? 1.5; // de voordeur staat open zodra hij rondloopt
    const roomy = (x, z, r) => solid.every((c) => {
      if (c.type === 'circle') return Math.hypot(x - c.x, z - c.z) >= c.r + r;
      const dx = x - Math.max(c.minX, Math.min(x, c.maxX)), dz = z - Math.max(c.minZ, Math.min(z, c.maxZ));
      return dx * dx + dz * dz >= r * r && !(dx === 0 && dz === 0);
    });
    this.walkableInside = (x, z, r = 0.19) => {
      if (!roomy(x, z, r)) return false;
      for (const d of leaves) if (d.near({ x, z }).d < Math.min(r, 0.17)) return false;
      return true;
    };
    // looproute door de woning: een dichte deur telt als vrij (die beukt hij open), een openstaand deurblad niet
    this.navInside = new Nav({ minX: -8.8, maxX: 1, minZ: -10.1, maxZ: 0.5 }, 0.1, (x, z) => roomy(x, z, 0.2), {
      moving: (x, z) => leaves.some((d) => open(d) >= 0.35 && d.near({ x, z }).d < 0.2),
      signature: () => leaves.reduce((s, d) => s * 7 + (open(d) < 0.35 ? 0 : Math.round(open(d) * 6)), 0), budget: 1800,
    });
    const z = new Zombie(this, {
      nav: this.navInside,
      look: 'dreads', x: -2.85, z: -5.36, yaw: 1.4, hidden: true, indoor: true,
      groundAt: (x, z) => this.engine.player.groundAt(x, z), walkable: this.walkableInside,
      onCatch: () => this._caught(),
    });
    z.onBlocked = (q) => { // een dichte deur houdt hem niet lang tegen, een open deur die in de weg staat duwt hij opzij
      const d = this.apt.doors.map((e) => [e, e.near(q).d]).filter((e) => e[1] < 0.5).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (!d) return false;
      if (Math.abs(d.target - d.angle) > 0.01) return true; // is al in beweging
      const { audio } = this.engine, open = d.angle >= 0.35, pos = d.pivot.position.clone().setY(F1 + 1.2);
      q.bangs = (q.bangs || 0) + 1;
      loadVoices(audio).then((v) => audio.oneShot(v.thud, pos, 2.2, 2));
      if (open || q.bangs >= 3) { q.bangs = 0; d.toggle(); audio.oneShot(audio.buffers.door || audio.buffers.creak, pos, 1.3, 1.5); }
      return true;
    };
    for (const m of z.materials) this.apt.materials.add ? this.apt.materials.add(m) : this.apt.materials.push(m);
    this.hallZombie = z;

    // In de fauteuil bij het raam hangt nog iemand. Hij lijkt dood, tot je de woonkamer in komt.
    const yaw = Math.atan2(-0.15, -1), c = new Zombie(this, {
      nav: this.navInside, look: 'stoel', x: -5.995, z: -0.88, yaw, pose: 'sit', seat: 0.5, slump: true, exit: [[-6.02, -1.7]], indoor: true, speed: 0.5, scale: 1.03,
      groundAt: (x, z) => this.engine.player.groundAt(x, z), walkable: this.walkableInside,
      onCatch: () => this._caught(),
    });
    c.onBlocked = z.onBlocked;
    for (const m of c.materials) this.apt.materials.add ? this.apt.materials.add(m) : this.apt.materials.push(m);
    this.chairZombie = c; this.indoors = [z, c];
  }

  // De zombies in huis: lopen, de weg zoeken en wakker worden
  _updateIndoors(dt) {
    const { player } = this.engine, p = player.pos, c = this.chairZombie;
    c.root.visible = this._zone !== 'out' && (c.state !== 'sit' || p.x < -3.2); // vanaf de voordeur is de woonkamer niet te zien
    if (c.state === 'sit' && this.state === 'inside' && p.x < -5.02 && p.z > -4.06) c.wake({ delay: 3 });
    if (this._zone !== 'out' && this.indoors.some((z) => z.state === 'walk')) this.navInside.update(p.x, p.z);
    for (const z of this.indoors) z.update(dt);
  }

  // Eén keer alles tekenen, ook wat nu verborgen is (zombies, baby, kruitdamp, elke kamer). Alles wat de telefoon
  // daarvoor moet klaarzetten, gebeurt dan tijdens het laden en niet als hapering midden in het spel.
  async warm() {
    const { scene, camera, renderer } = this.engine, r = renderer.renderer, was = [], rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
    scene.traverse((o) => { if (o === scene || o.isLight) return; was.push([o, o.visible, o.frustumCulled, o.castShadow]); if (o.material?.visible !== false) o.visible = true; o.frustumCulled = false; if (o.isSkinnedMesh) o.castShadow = true; });
    const back = () => { for (const [o, v, f, c] of was) { o.visible = v; o.frustumCulled = f; o.castShadow = c; } };
    const draw = () => { this.engine.player.flashlight.shadow.needsUpdate = true; r.setRenderTarget(rt); r.render(scene, camera); r.setRenderTarget(null); };
    try { await r.compileAsync(scene, camera); draw(); } finally { back(); rt.dispose(); }
    for (const l of this.stillLights) l.shadow.needsUpdate = true; // schaduwen van stilstaande lampen zonder de verborgen spullen
    this._moonNew = true;
  }

  // De zombie heeft je: het wordt zwart en je staat weer voor de deur
  _caught() {
    const { player } = this.engine, lids = (k) => this.ending._setLids(k);
    let k = 0; const close = () => { k += 0.09; lids(Math.min(1, k)); if (k < 1) setTimeout(close, 16); };
    close(); vibrate([500]);
    setTimeout(() => {
      this.state = 'landing'; this.door.rotation.y = -0.38; this.setColliders('stairs');
      for (const z of this.indoors) if (z.alive) z.reset(); // wie dood is blijft dood
      player._turn = null; player.place(0.4, -4.95, Math.PI / 2 - 0.12); player.pitch = -0.08; player.frozen = false;
      showMessage('Hij kreeg je te pakken…\nTik op de deur om het opnieuw te proberen', 6);
      let o = 1; const open = () => { o -= 0.03; lids(Math.max(0, o)); if (o > 0) setTimeout(open, 16); }; open();
    }, 2200);
  }

  // Lamp die niet beweegt: de schaduw hoeft maar één keer getekend te worden
  _still(light, size, near, far) {
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    if (near) { light.shadow.camera.near = near; light.shadow.camera.far = far; }
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.03;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    (this.stillLights ||= []).push(light);
  }

  // Na het bouwen: doorgerekend licht aan alle materialen koppelen en spiegelingen opnemen
  finish() {
    const { scene, renderer, player } = this.engine;
    const mats = new Set();
    scene.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m); });
    for (const m of mats) applyGI(m);
    const inner = new Set(this.apt.materials);
    const flash = player.flashlight.intensity;
    player.flashlight.intensity = 0; this.bounce.intensity = 0;
    giUniforms.uGiFlicker.value.setRGB(0.6, 0.42, 0.25);
    const shoot = (x, y, z, far) => { const p = new THREE.Vector3(x, y, z); const t = this.pmrem.fromScene(scene, 0, 0.12, far, { size: 128, position: p }).texture; return [t, Math.max(0.004, giLuminance(p))]; };
    this.setZone(false, true);
    const [street, sl] = shoot(-2.5, 2.4, 9.5, 190);
    this.streetProbe = { t: street, l: sl };
    // van elke kamer een eigen opname; in update() krijgt alles binnen die van de kamer waar je staat
    this.probes = [];
    for (const [name, x, z] of [['woon', -6.6, -2.7], ['eet', -6.7, -6.4], ['keuken', -4.25, -7.2], ['slaap1', -3.7, -1.5], ['slaap2', -2.2, -7.2], ['bad', -2.35, -9.45], ['entree', -4.0, -5.35]]) {
      const P = ROOMS[name], xs = P.map((q) => q[0]), zs = P.map((q) => q[1]), [t, l] = shoot(x, H.F1 + 1.5, z, 40);
      this.probes.push({ name, t, l, pos: new THREE.Vector4(x, H.F1 + 1.5, z, 1), min: new THREE.Vector3(Math.min(...xs), H.F1, Math.min(...zs)), max: new THREE.Vector3(Math.max(...xs), H.F1 + (name === 'bad' ? 2.4 : 2.8), Math.max(...zs)) });
    }
    const { t: room, l: rl } = this.probes[0];
    this.roomMats = []; this.roomBox = { pos: { value: this.probes[0].pos.clone() }, min: { value: this.probes[0].min.clone() }, max: { value: this.probes[0].max.clone() } };
    for (const m of mats) {
      if (!m.isMeshStandardMaterial || !m.envMap) continue;
      const i = inner.has(m);
      m.envMap = i ? room : street;
      (m.userData.envLum ||= { value: 1 }).value = i ? rl : sl;
      if (i) { this.roomMats.push(m); m.userData.box = this.roomBox; m.needsUpdate = true; }
    }
    this.pmrem.dispose();
    // wat er meedoet in de spiegelbeelden: buiten (laag 1) en in de woning (laag 2)
    const inApt = (o) => { for (let q = o; q; q = q.parent) if (this.apt.rooms.includes(q)) return true; return false; };
    scene.traverse((o) => {
      if (o.isLight) { o.layers.enable(1); o.layers.enable(2); return; }
      if (!(o.isMesh || o.isSprite || o.isPoints) || o.userData.noMirror) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (ms.some((m) => m.defines && 'GI_MIRROR' in m.defines)) return;
      const room = inApt(o), flat = ms.some((m) => inner.has(m));
      if (!room) o.layers.enable(1);
      if (room || flat || o === this.sky) o.layers.enable(2);
    });
    player.flashlight.intensity = flash;
    this.setZone(false);
  }

  // Spiegelingen van de kamer waar je in staat (buiten: de woonkamer, die zie je door het raam)
  _probe(p) {
    // in een deuropening (tussen twee kamers) blijft de vorige kamer gelden
    let best = this._zone === 'in' ? this._probeNow || this.probes[6] : this._zone === 'hall' ? this.probes[6] : this.probes[0];
    if (this._zone === 'in') for (const q of this.probes) if (p.x > q.min.x && p.x < q.max.x && p.z > q.min.z && p.z < q.max.z) best = q;
    if (best === this._probeNow) return;
    this._probeNow = best;
    for (const m of this.roomMats) { m.envMap = best.t; m.userData.envLum.value = best.l; }
    this.wallMirror.envMapIntensity = Math.min(9, Math.max(1.2, 0.05 / best.l)); // de zaklamp licht ook de kamer in de spiegel op
    this.roomBox.pos.value.copy(best.pos); this.roomBox.min.value.copy(best.min); this.roomBox.max.value.copy(best.max);
  }

  // Alleen tekenen wat je vanaf deze plek kunt zien
  // hall: op de overloop zie je door de voordeur de woning al, en achter je nog de straat
  setZone(inside, all = false, hall = false) {
    const key = all ? 'all' : inside ? 'in' : hall ? 'hall' : 'out';
    if (this._zone === key) return;
    this._zone = key;
    for (const g of this.apt.rooms) g.visible = all || inside || hall || g.userData.street;
    this._outdoor(all, inside);
    // spiegelvlak: de natte straat, of de vloer van de woning
    const mir = this.engine.renderer.mirror;
    if (all) mir.set(false); else if (inside || hall) mir.set(true, H.F1, 2, 2.6); else mir.set(true, 0, 1, 14);
    for (const m of this.outdoorCasters) m.castShadow = all || !inside;
    this.trees.cast(all || !inside); this.trees.far(inside ? 26 : 95);
  }

  // Kleine spullen alleen tekenen in het stuk straat waar je bent; verder weg zijn ze toch onzichtbaar.
  // De schaduw van de maan schuift in stappen mee.
  _outdoor(all = false, inside = false, hall = false) {
    const { x } = this.engine.player.pos;
    this.streetProps.visible = all || (!inside && x > -78);
    this.routeProps.visible = all || (!inside && x < -14);
    if (this._zone === 'out') for (const g of this.apt.rooms) g.visible = !!g.userData.street && x > -45; // van ver zie je niet wat er achter de ramen staat
    this.shell.visible = this._zone !== 'out' || x > -45;
    this.grassStreet.on = this.streetProps.visible; this.grassRoute.on = this.routeProps.visible;
    // kleine spullen in vakken van 14 m: alleen die in de buurt
    for (const [m, reach] of this.far) { const s = m.geometry.boundingSphere; m.visible = all || Math.abs(s.center.x - x) < Math.min(s.radius, inside ? 12 : 99) + (inside ? (reach > 50 ? 60 : 22) : reach); }
    // deuren en ledikant zie je pas vanaf de overloop
    for (const o of this.homeOnly) o.visible = all || this._zone !== 'out';
    if (all || inside) return;
    const cx = x > -14 ? -2 : -2 + Math.round((x + 2) / 18) * 18, m = this.moon;
    if (m.target.position.x === cx) return;
    m.target.position.x = cx; m.position.copy(MOON_DIR).multiplyScalar(60).add(m.target.position);
    m.target.updateMatrixWorld(); m.shadow.needsUpdate = this._moonNew = true;
  }

  setColliders(name) {
    this._colliderName = name;
    this._colliderBase = this.baseColliders.concat(this.colliderSets[name]);
    this.engine.player.colliders = this._colliderBase;
    if (this.apt) this._refreshDoorColliders();
  }

  // alle deurbladen houden de speler tegen, dicht of open
  _refreshDoorColliders() {
    this.engine.player.doors = this._colliderName === 'inside' ? [this.frontLeaf, ...this.apt.doors] : [];
  }

  // Overloop: tegelvloer, kokosmatten, deur van de buren, bovenlichten en huisnummers
  _landing(scene, woodMat, frosted, brass) {
    const { F1, doorZ0, doorZ1, landingZ, stairTopZ } = H;
    const add = (geo, mat, cast = false) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = cast; scene.add(m); return m; };
    // tegels
    const fl = new THREE.PlaneGeometry(1.6, stairTopZ - landingZ); fl.rotateX(-Math.PI / 2); fl.translate(0, F1 + 0.003, (landingZ + stairTopZ) / 2);
    worldUV(fl, 1.0);
    { const uv = fl.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, (u + v) * 0.7071, (u - v) * 0.7071); } }
    add(fl, scan('checker', { envMap: this.env, surf: { dirt: 0.8, floor: F1 } }));
    // kokosmatten voor beide deuren
    for (const [x, word, r] of [[-0.52, null, 0.06], [0.52, 'welcome', -0.08]]) {
      const g = new THREE.BoxGeometry(0.75, 0.018, 0.48); g.rotateY(Math.PI / 2 + r); g.translate(x, F1 + 0.01, (doorZ0 + doorZ1) / 2 + 0.05);
      add(g, [null, null, new THREE.MeshStandardMaterial({ map: coirTexture(word), roughness: 1 }), null, null, null].map((m) => m || new THREE.MeshStandardMaterial({ color: 0x6a5030, roughness: 1 })));
    }
    // deur van de buren rechts (dicht)
    const W = doorZ1 - doorZ0 - 0.02;
    const d2 = portiekDoor(W, H.doorH, woodMat, frosted, brass);
    d2.position.set(0.79, F1, doorZ1 - 0.01);
    d2.rotation.y = Math.PI;
    scene.add(d2);
    // derde deur, recht tegenover de trap
    const d3 = portiekDoor(0.88, H.doorH, woodMat, frosted, brass);
    d3.position.set(0.44, F1, landingZ + 0.02);
    d3.rotation.y = -Math.PI / 2;
    scene.add(d3);
    // witte kozijnen met bovenlicht (links brandt er nog licht achter)
    const white = this.M.frame;
    const warm = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffb454, emissiveIntensity: 1.1 });
    for (const [sx, lit] of [[-0.79, true], [0.79, false]]) {
      const n = Math.sign(-sx);
      const z0 = doorZ0 - 0.07, z1 = doorZ1 + 0.07;
      const fb = (y0, y1, za, zb) => add(new THREE.BoxGeometry(0.05, y1 - y0, zb - za).translate(sx + n * 0.02, (y0 + y1) / 2, (za + zb) / 2), white);
      fb(F1, F1 + 2.72, z0, z0 + 0.07); fb(F1, F1 + 2.72, z1 - 0.07, z1);
      fb(F1 + 2.1, F1 + 2.2, z0, z1); fb(F1 + 2.65, F1 + 2.72, z0, z1);
      add(new THREE.PlaneGeometry(z1 - z0 - 0.14, 0.45).rotateY(n > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sx + n * 0.012, F1 + 2.425, (z0 + z1) / 2), lit ? warm : this.M.glass);
      // natuurstenen dorpel
      add(new THREE.BoxGeometry(0.12, 0.04, z1 - z0).translate(sx + n * 0.04, F1 + 0.02, (z0 + z1) / 2), new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.45, envMap: this.env }));
    }
    // huisnummers op de overloop en op de pijlers bij de ingang
    const plate = (text, x, y, z, ry, w = 0.26, h = 0.1) => {
      const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x, y, z);
      add(g, new THREE.MeshStandardMaterial({ map: plateTexture(text), roughness: 0.3, envMap: this.env, envMapIntensity: 0.4 }));
    };
    plate('·120A·', -0.795, F1 + 1.75, doorZ0 - 0.25, Math.PI / 2, 0.2, 0.08);
    plate('·122A·', 0.795, F1 + 1.75, doorZ0 - 0.25, -Math.PI / 2, 0.2, 0.08);
    plate('·120A·', -0.975, 2.42, 0.305, 0);
    plate('·120B·', -0.975, 2.3, 0.305, 0);
    plate('·122A·', 0.975, 2.42, 0.305, 0);
  }

  _buildFrontDoor(scene) {
    const { F1, doorZ0, doorZ1, doorH } = H;
    const W = doorZ1 - doorZ0 - 0.02;
    const pivot = new THREE.Group();
    pivot.position.set(-0.84, F1, doorZ0 + 0.01);
    // gelakte houten deur met smalle matglasstrook, zoals op de overloop in het echt
    const woodMat = scan('gelakt', { color: 0xfff4e4, normalScale: 0.6, envMap: this.env, surf: { dirt: 0.55, floor: F1, wood: [0.55, 0, 0.75] } });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: 0.3, envMap: this.env });
    const frosted = new THREE.MeshStandardMaterial({ color: 0xb8b4a8, roughness: 0.35, transparent: true, opacity: 0.9, envMap: this.env, envMapIntensity: 1.2 });
    const door = portiekDoor(W, doorH, woodMat, frosted, brass);
    this._landing(scene, woodMat, frosted, brass);
    pivot.add(door);
    pivot.rotation.y = -0.38; // op een kier
    scene.add(pivot);
    this.door = pivot;
    this.frontLeaf = new DoorLeaf({ pivot, width: W, base: 0, openSign: 1 });
    this.doorMeshes = door.children.filter((c) => c.isMesh);

    // warm schijnsel net achter de deur: valt door de kier op de overloop
    this.bakeLights.push({ p: [-1.9, F1 + 2.3, -5.1], c: [1.5, 1.05, 0.63], g: 1, direct: true });

    // portieklamp: één zwak peertje in een bolle glazen kap boven de overloop
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.5) }));
    globe.position.set(0, 4.9, -4.55);
    scene.add(globe);
    this.bakeLights.push({ p: [0, 4.74, -4.55], c: [1.0, 0.73, 0.46], g: 0, direct: true });
    this.porchGlobe = globe;
  }

  _buildLitRoom(scene) {
    const M = this.M;
    const g = new THREE.Group();
    const y0 = H.F1;
    // staande lamp bij het raam
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6), M.metal);
    lampPole.position.set(-6.75, y0 + 0.86, -0.05);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffa040, emissiveIntensity: 1, side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 12, 1, true), shadeMat);
    shade.position.set(-6.75, y0 + 1.6, -0.05);
    g.add(lampPole, shade);
    this.shadeMat = shadeMat;
    scene.add(g);

    // lichtbron in de kamer + een bundel die door het raam naar buiten valt
    // lamp met schaduw, zodat het licht niet door de muren naar andere kamers lekt
    const pl = new THREE.SpotLight(0xffbe84, 6, 12, 1.42, 1, 2);
    pl.position.set(-6.75, H.F1 + 1.45, -0.2);
    pl.target.position.set(-6.8, H.F1 + 0.3, -3.5);
    this._still(pl, 512, 0.1, 12);
    scene.add(pl, pl.target);
    this.roomLight = pl;
    // het schijnsel dat door het raam naar buiten valt
    this.bakeLights.push({ p: [-6.9, H.F1 + 1.55, 0.3], d: [0.02, -0.25, 1], c: [9, 6.3, 3.8], angle: 1.3, pen: 0.8, g: 1, direct: true });
    // zaklamplicht dat van muren en vloer terugkaatst
    this.bounce = new THREE.PointLight(0xffe0b8, 0, 7, 1.6);
    scene.add(this.bounce);
    this.flicker = new Flicker();
  }

  start() {
    const { audio } = this.engine;
    // het spel begint een heel eind verderop, bij de bus die de straat verspert
    const { player } = this.engine;
    player.place(START.x, START.z, START.yaw); player.pitch = 0.04;
    // zoemende lamp
    this.hum = audio.loop(audio.buffers.hum, LIT_WINDOW, 1.5, 0);
    this.weapon.start();
    loadVoices(audio);
    this.outside.start();
    showMessage('Linkerduim: lopen\nRechterduim: rondkijken', 6);
    setTimeout(() => { if (this.state === 'street') showMessage('Loop langs het kanaal naar de flat', 5); }, 7500);
    this.engine.player.onStep = (x, z) => {
      // trap en overloop: opgenomen trapstappen; straat: opgenomen buitenstappen; in huis: zelfgemaakt
      const inFlat = (this.state === 'inside' || this.state === 'opening') && x < -1.0 && z < H.doorZ1 + 0.2;
      audio.step(inFlat ? 'binnen' : Math.abs(x) < 1.1 && z < 0.35 ? 'trap' : 'straat');
    };
  }

  update(dt) {
    this.time += dt;
    const { player, audio } = this.engine;

    // flikkerend raam
    const lv = this.flicker.update(dt);
    this.roomLight.intensity = 9 * lv;
    giUniforms.uGiFlicker.value.setRGB(1.0 * lv, 0.7 * lv, 0.42 * lv);
    this.M.water.normalMap.offset.set(this.time * 0.006, this.time * 0.011);
    // portieklamp: brandt zwak, zakt af en toe even weg
    if (this.porchGlobe) {
      if (Math.random() < dt * 0.15) this._porchDip = 0.25 + Math.random() * 0.4;
      this._porchDip = Math.max(0, (this._porchDip || 0) - dt);
      const pv = this._porchDip > 0 ? 0.35 + Math.random() * 0.2 : 1;
      this.porchGlobe.material.color.setRGB(5 * pv, 3.5 * pv, 2 * pv);
    }
    this.shadeMat.emissiveIntensity = 0.05 + 5 * lv;
    if (this.hum) this.hum.setVolume(0.15 + 0.9 * lv);

    // kraaien, op willekeurige plekken op het dak of in de bomen
    this.crowT -= dt;
    if (audio && this.crowT <= 0) {
      this.crowT = 6 + Math.random() * 10;
      const px = player.pos.x;
      const spots = px < -30 ? [[6, 9, -3], [18, 8, 9.4], [-9, 7, 9.4], [25, 13, -5]].map(([x, y, z]) => new THREE.Vector3(px + x, y, z)) : [new THREE.Vector3(-4 + Math.random() * 20, 12.8, -4.5), new THREE.Vector3(-3.5, 7, 13.3), new THREE.Vector3(8, 7, 13.3), new THREE.Vector3(-14, 7, 13.3)];
      audio.crow(spots[Math.floor(Math.random() * spots.length)]);
    }

    this._story(dt);
    if (this.apt) {
      let moved = false;
      for (const d of this.apt.doors) {
        const was = d.angle;
        if (!d.update(dt)) continue;
        // sta je in de weg, dan schuif je opzij; kan dat niet, dan wacht de deur
        if (this.state === 'inside' && d.overlap(player.pos) && !player.makeWay()) { d.angle = was; d._apply(); }
        else moved = true;
      }
      this.apt.update(dt);
      this.ending.update(dt);
      this._updateIndoors(dt);
      this.outside.update(dt);
      if (moved) this.roomLight.shadow.needsUpdate = true;
    }
    this._battery(dt);
    this.weapon.update(dt);
    this.shells.update(dt);
    this.burn.update(dt);
  }

  _story(dt) {
    const { player } = this.engine;
    const p = player.pos;
    switch (this.state) {
      case 'street':
        // de portieken onderweg lijken op dat van de flat, maar zijn dichtgetimmerd
        if (p.z < H.stairZ0 + 0.8 && this.time > (this._blockedT || 0) && ROW.blocks.some((x) => Math.abs(p.x - x) < 1.5)) {
          this._blockedT = this.time + 12;
          showMessage('Dichtgetimmerd\nDe flat is verderop, met het flikkerende raam', 5);
        }
        // aankomst bij de trap: automatisch stoppen
        if (p.x > -1.3 && p.x < 1.3 && p.z < H.stairZ0 + 1.2) {
          this.state = 'atStairs';
          player.frozen = true;
          player.turnTo(0, 0.28, 1.4, 0, H.stairZ0 + 0.75); // midden voor de trap
          vibrate(30);
          this.setColliders('stairs');
          setTimeout(() => { showMessage('Loop de trap op'); player.frozen = false; }, 1500);
        }
        break;
      case 'atStairs':
        if (p.z < H.stairZ0 - 0.4) { hideMessage(); this.state = 'climbing'; }
        else if (p.z > H.stairZ0 + 3) hideMessage();
        break;
      case 'climbing':
        if (p.z < H.stairTopZ - 0.35) {
          this.state = 'landing';
          // kijk naar de deur die op een kier staat
          player.turnTo(Math.PI / 2 - 0.12, -0.08, 2.4, 0.4, -4.95);
          setTimeout(() => { if (this.state === 'landing') showMessage('Tik op de deur'); }, 1400);
        }
        break;
      case 'opening': {
        this._doorT += dt;
        const k = Math.min(1, this._doorT / 2.3);
        // haperend openzwaaien: eerst een ruk, dan langzaam verder
        const e = k < 0.15 ? (k / 0.15) * 0.25 : 0.25 + 0.75 * (1 - Math.pow(1 - (k - 0.15) / 0.85, 2.2));
        this.door.rotation.y = -0.38 - e * 1.12;
        if (k > 0.22 && this.hallZombie.state === 'idle') {
          this.hallZombie.wake({ path: [[-2.45, -5.2], [-1.98, -4.74]], pause: 1.5 });
          if (player.pos.x > -0.3) player.turnTo(1.66, -0.02, 1.4); // je blik gaat naar wat daar beweegt
        }
        player.makeWay();
        if (k >= 1) { this.state = 'inside'; setTimeout(() => showMessage('Tik op een deur om hem te openen of te sluiten', 4), 2500); }
        break;
      }
      default:
        break;
    }
  }

  onTap(x, y) {
    const { camera, audio } = this.engine;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera);
    ray.far = 2.6;
    if (this.state === 'landing') {
      if (ray.intersectObjects(this.doorMeshes, false).length) this._openDoor();
      return;
    }
    if (this.state !== 'inside') return;
    // binnendeuren: dichtstbijzijnde deur die geraakt wordt
    let best = null, bestD = Infinity;
    for (const d of this.apt.doors) {
      const hit = ray.intersectObjects(d.meshes, false)[0];
      if (hit && hit.distance < bestD && giRaycast(camera.position, ray.ray.direction) > hit.distance - 0.35) { best = d; bestD = hit.distance; } // niet dwars door een muur
    }
    if (best) {
      best.toggle();
      this._doorSound(best);
      vibrate(25);
    }
  }

  _doorSound(d) {
    const { audio } = this.engine;
    const pos = d.pivot.position.clone().setY(H.F1 + 1.2);
    if (audio) audio.oneShot(audio.buffers.door || audio.buffers.creak, pos, audio.buffers.door ? 1.2 : 0.5, 1.5, audio.buffers.door ? 0.95 + Math.random() * 0.1 : 1.25 + Math.random() * 0.3);
  }

  _openDoor() {
    const { audio } = this.engine;
    this.state = 'opening';
    this._doorT = 0;
    hideMessage();
    const pos = new THREE.Vector3(-0.85, H.F1 + 1.2, (H.doorZ0 + H.doorZ1) / 2);
    audio.oneShot(audio.buffers.door || audio.buffers.creak, pos, audio.buffers.door ? 1.6 : 2.2, 2);
    vibrate([60, 40, 120, 60, 200]);
    this.setColliders('inside');
  }

  // Zaklamp-batterij: loopt in ongeveer twaalf minuten leeg en gaat haperen als hij bijna op is.
  _battery(dt) {
    const { player } = this.engine;
    if (this.batt === undefined) { this.batt = 1; this._battEl = document.getElementById('battery-level'); this._flickT = 0; }
    if (this.engine.playing) this.batt = Math.max(0, this.batt - dt / 720);
    let k = 0.3 + 0.7 * Math.min(1, this.batt / 0.4);
    if (this.batt < 0.15) {
      this._flickT -= dt;
      if (this._flickT <= 0) this._flickT = Math.random() < 0.3 ? 0.05 + Math.random() * 0.15 : -(0.4 + Math.random() * 2.5);
      if (this._flickT > 0) k *= Math.random() < 0.5 ? 0.05 : 0.4;
      if (this._flickT < 0) this._flickT += 0; // wacht
    }
    if (this.batt <= 0) k = 0.08;
    // binnen weerkaatst alles dichtbij: daar de lamp zachter
    const indoor = (this.state === 'inside' || this.state === 'opening') && player.pos.z > -8.85;
    const cam = this.engine.camera;
    const dir = this._dir || (this._dir = new THREE.Vector3());
    cam.getWorldDirection(dir);
    // afstand tot waar de bundel op valt: dichtbij regelt de camera het licht terug, zoals een echte camera
    const flat = this.state === 'inside' || this.state === 'opening', home = flat || this.state === 'landing';
    const doors = home ? [this.frontLeaf, ...this.apt.doors] : [];
    const reach = (o, d) => { let t = giRaycast(o, d); for (const q of doors) t = Math.min(t, q.hit(o, d)); for (const z of this.targets) { const h = z.raycast(o, d, t); if (h) t = h.distance; } return t; };
    let hit = reach(cam.position, dir);
    if (flat && hit > 6) hit = 4.5; // door een raam naar buiten: reken met de kamer
    // ook wat er vlak naast de kijklijn in de bundel zit telt mee (deurblad, deurpost), anders brandt het beeld uit
    if (home) {
      const lamp = this._lamp || (this._lamp = new THREE.Vector3()), side = this._side || (this._side = new THREE.Vector3());
      player.flashlight.getWorldPosition(lamp);
      for (const [x, y, w] of BEAM) { side.set(x, y, -1).normalize().transformDirection(cam.matrixWorld); hit = Math.min(hit, reach(lamp, side) * w); }
    }
    if (!Number.isFinite(this._hit)) this._hit = hit;
    // dichterbij: snel terugregelen, verder weg: rustig weer open
    this._hit += (hit - this._hit) * Math.min(1, dt * (hit < this._hit ? 12 : 5));
    this._cap = this._cap === undefined ? 2 : this._cap + ((home ? 1 : 3) - this._cap) * Math.min(1, dt * 3);
    const expo = Math.min(this._cap, Math.max(0.08, (this._hit / 3.4) ** 1.5));
    this.setZone(player.pos.x < -0.75 && player.pos.z < 0.6 && flat, false, home);
    if (this._zone === 'out') this._outdoor();
    // op straat is het nergens helemaal donker, anders zie je op een telefoon niets; op de overloop en binnen wel
    this._dusk = (this._dusk ?? 1) + ((this._zone === 'out' ? 1 : 0) - (this._dusk ?? 1)) * Math.min(1, dt * 2.5);
    giUniforms.uGiFloor.value.setRGB(0.17, 0.2, 0.27).multiplyScalar(this._dusk);
    if (!window.__noEnv) for (const f of [this.trees, this.grassStreet, this.grassRoute]) f.update(cam, this._moonNew !== false);
    this._moonNew = false;
    // klinken en scharnieren zijn klein maar rijk aan details: alleen van dichtbij
    for (const d of this.apt.doors) for (const m of d.meshes) if (m.name === 'knob') m.visible = Math.hypot(d.pivot.position.x - player.pos.x, d.pivot.position.z - player.pos.z) < 5;
    this.sky.position.copy(cam.position); // de lucht reist mee, anders loop je hem uit
    this._probe(player.pos);
    player.flashlight.intensity = player.flashBase * k * expo;
    if (this.bounce) {
      this.bounce.position.copy(cam.position).addScaledVector(dir, Math.max(0.1, this._hit * 0.65));
      this.bounce.intensity = player.flashlight.intensity * 0.036 * (this._hit < 9 ? 1 : 0);
      this.bounce.distance = 7;
      // op straat is dezelfde lamp het vuur in de ton (een lamp minder om door te rekenen)
      const fire = this.fires[player.pos.x < -60 ? 1 : 0], fd = this._zone === 'out' ? Math.hypot(cam.position.x - fire.pos.x, cam.position.z - fire.pos.z) : 99;
      if (fd < 40 && cam.position.z > -0.5) {
        const t = this.time, fl = 0.8 + 0.12 * Math.sin(t * 11.3) + 0.1 * Math.sin(t * 17.9 + 1.3) + 0.08 * Math.sin(t * 29.1);
        this.bounce.position.set(fire.pos.x + Math.sin(t * 9) * 0.04, fire.pos.y + Math.sin(t * 13) * 0.05, fire.pos.z + Math.cos(t * 7) * 0.04);
        this.bounce.color.setRGB(1, 0.42, 0.11); this.bounce.intensity = 17 * fl; this.bounce.distance = 13;
      } else this.bounce.color.setRGB(1, 0.75, 0.48);
    }
    if (this.engine.audio) this.engine.audio.setIndoor(indoor);
    if (this._battEl) {
      this._battEl.style.width = `${Math.round(this.batt * 100)}%`;
      this._battEl.style.background = this.batt < 0.15 ? '#c0392b' : this.batt < 0.4 ? '#d4a017' : '#cfc6b2';
    }
  }
}
