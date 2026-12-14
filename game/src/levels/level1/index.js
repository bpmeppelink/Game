import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { pbr, worldUV } from '../../engine/textures.js';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H, buildBlock, buildRoof } from './building.js';
import { bikeGeometry, treeGeometry, lanternGeometry } from './props.js';
import { buildApartment } from './apartment.js';
import { buildSurroundings } from './surroundings.js';
import { Ending } from './ending.js';

// Level 1 — de flat. Fase 1: de straat bij nacht.

const ROW_X0 = -8.95, ROW_X1 = 35.8 + 8.95;
const LIT_WINDOW = new THREE.Vector3(-7.0, 4.3, 0.1);
const BLOCKS = [0, 17.9, 35.8];

const MOON_DIR = new THREE.Vector3(-0.72, 0.42, 0.45).normalize(); // links boven: strijklicht over de gevel

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 }, uMoon: { value: MOON_DIR } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 uMoon;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 top = vec3(0.006, 0.008, 0.018);
        vec3 hor = vec3(0.035, 0.036, 0.048);
        vec3 glow = vec3(0.07, 0.042, 0.024); // oranje stadslicht laag aan de horizon
        vec3 c = mix(hor, top, smoothstep(0.0, 0.55, h));
        c += glow * exp(-max(h, 0.0) * 8.0);
        // maan met halo
        float m = max(dot(d, uMoon), 0.0);
        c += vec3(0.55, 0.6, 0.7) * pow(m, 900.0) * 6.0;
        c += vec3(0.10, 0.12, 0.16) * pow(m, 40.0);
        // drijvende wolken, aan de randen verlicht door de maan
        vec2 uv = d.xz / max(h + 0.15, 0.05) * 0.9 + vec2(uTime * 0.008, uTime * 0.003);
        float cl = smoothstep(0.45, 0.85, fbm(uv * 1.3));
        vec3 cloudCol = mix(vec3(0.02, 0.022, 0.028), vec3(0.16, 0.17, 0.2), pow(m, 6.0));
        c = mix(c, cloudCol, cl * 0.85 * smoothstep(0.0, 0.15, h));
        if (h < 0.0) c = hor * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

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
    uniforms: { uColor: { value: new THREE.Color(1.0, 0.62, 0.3) }, uStrength: { value: 0.11 } },
    vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ vH = uv.y; vec4 wp = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-wp.xyz); gl_Position = projectionMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float a = uStrength * edge * pow(vH, 1.6);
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
function graniteTexture() {
  return canvasT(128, 128, (g, w, h) => {
    g.fillStyle = '#8a8884'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = Math.random() < 0.5 ? 40 + Math.random() * 40 : 170 + Math.random() * 60; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  }, true);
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
// Rood-witte tegeltjes op de overloop (diagonaal geblokt)
function checkerTexture() {
  return canvasT(256, 256, (g, w, h) => {
    const n = 8, s = w / n;
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.translate(-w, -h);
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < n * 2; j++) {
      const red = (i + j) % 2 === 0;
      const v = Math.random() * 18 - 9;
      g.fillStyle = red ? `rgb(${150 + v},${50 + v},${40 + v})` : `rgb(${215 + v},${205 + v},${190 + v})`;
      g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
    }
    g.restore();
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
  }, true);
}
function coirTexture(word) {
  return canvasT(256, 160, (g, w, h) => {
    g.fillStyle = '#a07a48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 70 : 190},${Math.random() < 0.5 ? 50 : 140},${30},0.35)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); }
    if (word) { g.fillStyle = 'rgba(30,20,12,0.85)'; g.font = 'italic bold 44px Georgia, serif'; g.textAlign = 'center'; g.fillText(word, w / 2, h / 2 + 14); }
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
    worldUV(geo, 0.9);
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
  part(gz0, gy1, gz1, gy1 + 0.02, T, wood);
  part(gz0, gy0, gz1, gy1, 0.012, glass);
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

  build() {
    const { scene, renderer } = this.engine;
    const r = renderer.renderer;
    scene.fog = new THREE.FogExp2(0x0b0d12, 0.026);
    scene.background = new THREE.Color(0x0b0d12);

    // lucht + omgevingsreflectie voor glas en water
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 12), skyMaterial());
    scene.add(sky);
    this.sky = sky;
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), skyMaterial()));
    const glowBlob = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.9, 0.5) }));
    glowBlob.position.set(-3, 4, 6);
    envScene.add(glowBlob);
    const pmrem = new THREE.PMREMGenerator(r);
    const env = pmrem.fromScene(envScene, 0, 0.1, 20).texture;
    pmrem.dispose();
    this.env = env;

    // materialen
    const M = {
      brick: pbr('red_brick', r, { color: 0xffffff, normalScale: 1.6 }),
      plinth: pbr('red_brick_03', r, { color: 0xb8a8a8, normalScale: 1.6 }),
      concrete: pbr('concrete_wall_008', r, { color: 0xa8a49a }),
      street: pbr('herringbone_brick', r, { color: 0xffc8b8, roughness: 0.42, envMap: env, envMapIntensity: 0.9, normalScale: 1.3 }), // nat van de regen
      sidewalk: pbr('concrete_pavers', r, { color: 0xc8c4bc, roughness: 0.7, envMap: env, envMapIntensity: 0.5 }),
      roof: pbr('grey_roof_tiles', r, { color: 0xb4b4b8 }),
      frame: new THREE.MeshStandardMaterial({ color: 0xb4aea2, roughness: 0.6 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x4a2812, roughness: 0.45 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x3c3e40, roughness: 0.45, metalness: 0.6, envMap: env }),
      roofDark: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.8 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.12, metalness: 0.0, envMap: env, envMapIntensity: 3.0 }),
      glassCurtain: new THREE.MeshStandardMaterial({ map: curtainTexture(), color: 0x8a8a90, roughness: 0.15, envMap: env, envMapIntensity: 1.2 }),
      glassLit: new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false, envMap: env, envMapIntensity: 1.2 }),
      bark: new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 1 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.8 }),
      water: new THREE.MeshStandardMaterial({ color: 0x020304, roughness: 0.12, metalness: 0.0, envMap: env, envMapIntensity: 2.0 }),
    };
    this.M = M;

    const b = new Batch();
    b.material('brick', M.brick, { tile: 1.5 });
    b.material('plinth', M.plinth, { tile: 1.5 });
    b.material('concrete', M.concrete, { tile: 2 });
    b.material('street', M.street, { tile: 2.2, castShadow: false });
    b.material('sidewalk', M.sidewalk, { tile: 2.0, castShadow: false });
    b.material('roof', M.roof, { keepUV: true, castShadow: false });
    b.material('frame', M.frame);
    b.material('fascia', M.frame);
    b.material('wood', M.wood);
    b.material('metal', M.metal);
    b.material('roofDark', M.roofDark, { castShadow: false });
    b.material('glass', M.glass, { castShadow: false });
    b.material('glassCurtain', M.glassCurtain, { castShadow: false });
    b.material('glassLit', M.glassLit, { castShadow: false, receiveShadow: false });
    b.material('water', M.water, { castShadow: false, receiveShadow: false });
    M.granite = new THREE.MeshStandardMaterial({ map: graniteTexture(), roughness: 0.55, envMap: env, envMapIntensity: 0.4 });
    b.material('granite', M.granite, { tile: 0.8 });

    // De flat: drie portiekblokken op een rij, het eerste is "ons" blok
    BLOCKS.forEach((ox, i) => buildBlock(b, ox, { lit: i === 0 }));
    buildRoof(b, ROW_X0, ROW_X1);

    // Straat, bomenstrook, weg, kanaal, ophaalbrug, woonboten, overkant
    const colliders = [];
    buildSurroundings(this, b, scene, colliders);

    this.meshes = b.build(scene);

    // Fietsen tegen de gevel
    const bikes = [bikeGeometry(0), bikeGeometry(1)];
    const frameMats = [0x1a1a1c, 0x2b3240, 0x40261c, 0x2c2c2c, 0x3d3f35].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4, envMap: env, envMapIntensity: 0.5 }));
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
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.7) });
    lan.add(pole, new THREE.Mesh(lg.lamp, lampMat));
    lan.position.set(LX, 0.12, LZ);
    lan.rotation.y = -Math.PI / 2;
    scene.add(lan);
    colliders.push({ type: 'circle', x: LX, z: LZ, r: 0.12 });
    const ls = new THREE.SpotLight(0xffae66, 160, 18, 1.05, 0.8, 2);
    ls.position.set(LX, 6.0, LZ + 0.2);
    ls.target.position.set(LX, 0, LZ + 1.2);
    scene.add(ls, ls.target);
    this.lanternLight = ls;
    const glowTex = glowTexture();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb070, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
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

    // Licht: zwak maanlicht/stadsgloed
    scene.add(new THREE.HemisphereLight(0x33435e, 0x0b0907, 1.0));
    const moon = new THREE.DirectionalLight(0x8a9cc8, 1.2);
    moon.position.copy(MOON_DIR).multiplyScalar(40);
    scene.add(moon);

    // Botsingen en grens van het speelveld
    colliders.push(
      { type: 'box', minX: -90, maxX: -9.25, minZ: -15, maxZ: 0.75 }, // nieuwbouwrij links

      { type: 'box', minX: -90, maxX: -45, minZ: -20, maxZ: 30 },
      { type: 'box', minX: 51.2, maxX: 120, minZ: -20, maxZ: 60 },
      { type: 'box', minX: ROW_X1 + 1, maxX: 51.2, minZ: -20, maxZ: 0 },
      { type: 'box', minX: 0.8, maxX: ROW_X1 + 1, minZ: -12, maxZ: 0 }, // gebouw rechts van de portiek
      { type: 'box', minX: -1.05, maxX: -0.8, minZ: 0, maxZ: H.stairZ0 }, // wangen van de trap
      { type: 'box', minX: 0.8, maxX: 1.05, minZ: 0, maxZ: H.stairZ0 },
      { type: 'box', minX: -0.8, maxX: 0.8, minZ: -12, maxZ: H.landingZ }, // achterwand overloop
    );
    for (const ox of BLOCKS) {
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
    this.colliderSets.inside.push(...this.apt.colliders);
    this.ending = new Ending(this, scene);
    this.colliderSets.inside.push(this.ending.collider);

    const player = this.engine.player;
    player.groundAt = (x, z) => {
      if (x > -0.85 && x < 0.85 && z < H.stairZ0) {
        if (z <= H.stairTopZ) return H.F1;
        return Math.max(0.12, Math.min(H.F1, ((H.stairZ0 - z) / H.tread) * H.rise));
      }
      if (x <= -0.85 && z < 0) return H.F1; // binnen
      return (z < 3.05 || z > 11.95) ? 0.12 : 0;
    };
    player.place(-2.5, 6.0, 0.12);
    player.pitch = 0.16;
  }

  setColliders(name) {
    this._colliderName = name;
    this._colliderBase = this.baseColliders.concat(this.colliderSets[name]);
    this.engine.player.colliders = this._colliderBase;
  }

  // dichte binnendeuren blokkeren de doorgang
  _refreshDoorColliders() {
    if (this._colliderName !== 'inside') return;
    const extra = [];
    for (const d of this.apt.doors) { const c = d.collider(); if (c) extra.push(c); }
    this.engine.player.colliders = this._colliderBase.concat(extra);
  }

  // Overloop: tegelvloer, kokosmatten, deur van de buren, bovenlichten en huisnummers
  _landing(scene, woodMat, frosted, brass) {
    const { F1, doorZ0, doorZ1, landingZ, stairTopZ } = H;
    const add = (geo, mat, cast = false) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = cast; scene.add(m); return m; };
    // tegels
    const tex = checkerTexture(); tex.repeat.set(3.2, 5.4);
    const fl = new THREE.PlaneGeometry(1.6, stairTopZ - landingZ); fl.rotateX(-Math.PI / 2); fl.translate(0, F1 + 0.003, (landingZ + stairTopZ) / 2);
    add(fl, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, envMap: this.env, envMapIntensity: 0.5 }));
    // kokosmatten voor beide deuren
    for (const [x, word, r] of [[-0.52, null, 0.06], [0.52, 'welcome', -0.08]]) {
      const g = new THREE.BoxGeometry(0.75, 0.018, 0.48); g.rotateY(Math.PI / 2 + r); g.translate(x, F1 + 0.01, (doorZ0 + doorZ1) / 2 + 0.05);
      add(g, [null, null, new THREE.MeshStandardMaterial({ map: coirTexture(word), roughness: 1 }), null, null, null].map((m) => m || new THREE.MeshStandardMaterial({ color: 0x6a5030, roughness: 1 })));
    }
    // deur van de buren rechts (dicht)
    const W = doorZ1 - doorZ0 - 0.02;
    const d2 = portiekDoor(W, H.doorH, woodMat, frosted, brass);
    d2.position.set(0.84, F1, doorZ1 - 0.01);
    d2.rotation.y = Math.PI;
    scene.add(d2);
    // witte kozijnen met bovenlicht (links brandt er nog licht achter)
    const white = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5 });
    const warm = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffc060, emissiveIntensity: 0.7 });
    for (const [sx, lit] of [[-0.79, true], [0.79, false]]) {
      const n = Math.sign(-sx);
      const z0 = doorZ0 - 0.07, z1 = doorZ1 + 0.07;
      const fb = (y0, y1, za, zb) => add(new THREE.BoxGeometry(0.05, y1 - y0, zb - za).translate(sx + n * 0.02, (y0 + y1) / 2, (za + zb) / 2), white);
      fb(F1, F1 + 2.72, z0, z0 + 0.07); fb(F1, F1 + 2.72, z1 - 0.07, z1);
      fb(F1 + 2.1, F1 + 2.2, z0, z1); fb(F1 + 2.65, F1 + 2.72, z0, z1);
      add(new THREE.PlaneGeometry(z1 - z0 - 0.14, 0.45).rotateY(n > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sx + n * 0.012, F1 + 2.425, (z0 + z1) / 2), lit ? warm : this.M.glass);
      // natuurstenen dorpel
      add(new THREE.BoxGeometry(0.12, 0.04, z1 - z0).translate(sx + n * 0.04, F1 + 0.02, (z0 + z1) / 2), new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.4 }));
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
    const woodMat = pbr('fine_grained_wood', this.engine.renderer.renderer, { color: 0xe0a050, roughnessMap: null, aoMap: null, roughness: 0.22, envMap: this.env, envMapIntensity: 0.6 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: 0.3, envMap: this.env });
    const frosted = new THREE.MeshStandardMaterial({ color: 0xb8b4a8, roughness: 0.35, transparent: true, opacity: 0.7, envMap: this.env, envMapIntensity: 1.2 });
    const door = portiekDoor(W, doorH, woodMat, frosted, brass);
    this._landing(scene, woodMat, frosted, brass);
    pivot.add(door);
    pivot.rotation.y = -0.38; // op een kier
    scene.add(pivot);
    this.door = pivot;
    this.doorMeshes = door.children.filter((c) => c.isMesh);

    // warm schijnsel net achter de deur: valt door de kier op de overloop
    const gap = new THREE.PointLight(0xff9a48, 1.5, 3.2, 2);
    gap.position.set(-1.6, F1 + 1.7, -4.75);
    scene.add(gap);
    this.gapLight = gap;

    // portieklamp: één zwak peertje in een bolle glazen kap boven de overloop
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.85, 0.5) }));
    globe.position.set(0, 4.85, H.landingZ + 0.12);
    scene.add(globe);
    const pl = new THREE.PointLight(0xffc890, 1.6, 9, 2);
    pl.position.set(0, 4.78, H.landingZ + 0.25);
    scene.add(pl);
    this.porchLight = pl;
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
    const pl = new THREE.SpotLight(0xff9a48, 6, 10, 1.35, 1, 2);
    pl.position.set(-6.75, H.F1 + 1.45, -0.2);
    pl.target.position.set(-6.8, H.F1, -3.5);
    pl.castShadow = true;
    pl.shadow.mapSize.set(512, 512);
    pl.shadow.camera.near = 0.1;
    pl.shadow.camera.far = 10;
    pl.shadow.bias = -0.002;
    pl.shadow.normalBias = 0.04;
    scene.add(pl, pl.target);
    const out = new THREE.SpotLight(0xff9a48, 10, 16, 0.5, 0.9, 2);
    out.position.set(-7.2, 5.0, 1.05);
    out.target.position.set(-7.0, 0, 9);
    scene.add(out, out.target);
    this.roomLight = pl;
    this.outLight = out;
    this.flicker = new Flicker();
  }

  start() {
    const { audio } = this.engine;
    // zoemende lamp
    this.hum = audio.loop(audio.buffers.hum, LIT_WINDOW, 1.5, 0);
    showMessage('Linkerduim: lopen\nRechterduim: rondkijken', 6);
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
    this.outLight.intensity = 22 * lv;
    if (this.gapLight) this.gapLight.intensity = 0.3 + 2.0 * lv;
    this.sky.material.uniforms.uTime.value = this.time;
    // portieklamp: brandt zwak, zakt af en toe even weg
    if (this.porchLight) {
      if (Math.random() < dt * 0.15) this._porchDip = 0.25 + Math.random() * 0.4;
      this._porchDip = Math.max(0, (this._porchDip || 0) - dt);
      const pv = this._porchDip > 0 ? 0.35 + Math.random() * 0.2 : 1;
      this.porchLight.intensity = 1.6 * pv;
      this.porchGlobe.material.color.setRGB(1.2 * pv, 0.85 * pv, 0.5 * pv);
    }
    this.shadeMat.emissiveIntensity = 0.05 + 1.6 * lv;
    if (this.hum) this.hum.setVolume(0.15 + 0.9 * lv);

    // kraaien, op willekeurige plekken op het dak of in de bomen
    this.crowT -= dt;
    if (audio && this.crowT <= 0) {
      this.crowT = 6 + Math.random() * 10;
      const spots = [new THREE.Vector3(-4 + Math.random() * 20, 12.8, -4.5), new THREE.Vector3(-3.5, 7, 13.3), new THREE.Vector3(8, 7, 13.3), new THREE.Vector3(-14, 7, 13.3)];
      audio.crow(spots[Math.floor(Math.random() * spots.length)]);
    }

    this._story(dt);
    if (this.apt) {
      let moved = false;
      for (const d of this.apt.doors) moved = d.update(dt) || moved;
      this.apt.update(dt);
      this.ending.update(dt);
      if (moved || !this._doorInit) { this._doorInit = true; this._refreshDoorColliders(); }
    }
    this._battery(dt);

  }

  _story(dt) {
    const { player } = this.engine;
    const p = player.pos;
    switch (this.state) {
      case 'street':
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
        if (k >= 1) { this.state = 'inside'; this._refreshDoorColliders(); setTimeout(() => showMessage('Tik op een deur om hem te openen of te sluiten', 4), 2500); }
        break;
      }
      default:
        break;
    }
  }

  onTap(x, y) {
    if (this.ending && this.state === 'inside' && this.ending.onTap()) return;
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
      if (hit && hit.distance < bestD) { best = d; bestD = hit.distance; }
    }
    if (best) {
      best.toggle();
      const pos = best.pivot.position.clone().setY(H.F1 + 1.2);
      audio.oneShot(audio.buffers.door || audio.buffers.creak, pos, audio.buffers.door ? 1.2 : 0.5, 1.5, audio.buffers.door ? 0.95 + Math.random() * 0.1 : 1.25 + Math.random() * 0.3);
      vibrate(25);
    }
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
    if (this.state !== 'street' || this.engine.audio) this.batt = Math.max(0, this.batt - dt / 720);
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
    player.flashlight.intensity = player.flashBase * k * (indoor ? 0.6 : 1) * (this.ending && ['reveal', 'laugh', 'blink'].includes(this.ending.phase) ? 0.25 : 1);
    if (this.engine.audio) this.engine.audio.setIndoor(indoor);
    if (this._battEl) {
      this._battEl.style.width = `${Math.round(this.batt * 100)}%`;
      this._battEl.style.background = this.batt < 0.15 ? '#c0392b' : this.batt < 0.4 ? '#d4a017' : '#cfc6b2';
    }
  }
}
