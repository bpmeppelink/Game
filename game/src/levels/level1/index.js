import * as THREE from 'three';
import { Batch } from '../../engine/batch.js';
import { pbr, worldUV } from '../../engine/textures.js';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H, buildBlock, buildRoof } from './building.js';
import { bikeGeometry, treeGeometry, lanternGeometry } from './props.js';
import { buildApartment } from './apartment.js';

// Level 1 — de flat. Fase 1: de straat bij nacht.

const ROW_X0 = -8, ROW_X1 = 40;
const LIT_WINDOW = new THREE.Vector3(-5.6, 4.3, -0.7);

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
    scene.fog = new THREE.FogExp2(0x0b0d12, 0.045);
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

    // De flat: drie portiekblokken op een rij, het eerste is "ons" blok
    buildBlock(b, 0, { lit: true });
    buildBlock(b, 16);
    buildBlock(b, 32);
    buildRoof(b, ROW_X0, ROW_X1);

    // Buurgebouw links (modern, iets naar achteren)
    b.box('brick', -26, 0, -14, -10, 13.5, -1.5);
    for (let fl = 0; fl < 4; fl++) {
      for (let x = -24.5; x < -11; x += 2.6) {
        const y0 = 0.9 + fl * 3.2;
        const g = new THREE.PlaneGeometry(1.4, 1.8);
        g.translate(x, y0 + 0.9, -1.48);
        b.add(fl === 0 ? 'glassCurtain' : 'glass', g);
        b.box('concrete', x - 0.75, y0 - 0.08, -1.5, x + 0.75, y0, -1.38);
      }
    }
    b.box('wood', -10, 0, -1.6, -8.35, 1.8, -1.5);

    // Straat, stoepen, kademuur, water
    const XL = -70, XR = 90;
    b.box('sidewalk', XL, 0, 0, XR, 0.12, 3.0);
    b.box('concrete', XL, 0, 3.0, XR, 0.14, 3.2);
    b.box('street', XL, -0.1, 3.2, XR, 0, 11.8);
    b.box('concrete', XL, 0, 11.8, XR, 0.14, 12.0);
    b.box('sidewalk', XL, 0, 12.0, XR, 0.12, 14.6);
    b.box('plinth', XL, -1.6, 14.6, XR, 0.12, 14.9);
    b.box('plinth', XL, -1.6, 44, XR, 0.12, 46);
    const water = new THREE.PlaneGeometry(XR - XL, 30);
    water.rotateX(-Math.PI / 2);
    water.translate((XL + XR) / 2, -1.15, 29.5);
    b.add('water', water);
    // vangrail langs het water
    for (let x = XL; x < XR; x += 2.5) b.box('metal', x - 0.05, 0.12, 14.3, x + 0.05, 1.0, 14.4);
    b.box('metal', XL, 0.85, 14.32, XR, 0.98, 14.38);
    b.box('metal', XL, 0.45, 14.32, XR, 0.55, 14.38);

    // Bolder
    const bol = new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8);
    bol.translate(-1.5, 0.12 + 0.42, 12.7);
    b.add('concrete', bol);

    this.meshes = b.build(scene);

    // Fietsen tegen de gevel
    const colliders = [];
    const bikes = [bikeGeometry(0), bikeGeometry(1)];
    const frameMats = [0x1a1a1c, 0x2b3240, 0x40261c, 0x2c2c2c, 0x3d3f35].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4, envMap: env, envMapIntensity: 0.5 }));
    const bikeSpots = [[-6.9, 0.42, 1], [-5.0, 0.45, 0], [-2.1, 0.42, 1], [1.8, 0.42, 0], [2.8, 0.45, 1], [5.2, 0.95, 0], [6.4, 0.98, 1], [11.3, 0.42, 0], [12.4, 0.45, 1], [17.9, 0.42, 0], [21.4, 0.95, 1]];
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

    // Kale bomen aan de overkant
    [[-14, 1], [-3.5, 2], [8, 3], [19, 4], [30, 5]].forEach(([x, seed]) => {
      const t = new THREE.Mesh(treeGeometry(seed * 7919), M.bark);
      t.position.set(x, 0.12, 13.3);
      t.rotation.y = seed;
      t.scale.setScalar(1.2);
      scene.add(t);
      colliders.push({ type: 'circle', x, z: 13.3, r: 0.3 });
    });

    // Het verlichte appartement (woonkamer achter de erker links op de eerste verdieping)
    this._buildLitRoom(scene);

    // Licht: zwak maanlicht/stadsgloed
    scene.add(new THREE.HemisphereLight(0x33435e, 0x0b0907, 1.0));
    const moon = new THREE.DirectionalLight(0x8a9cc8, 1.2);
    moon.position.copy(MOON_DIR).multiplyScalar(40);
    scene.add(moon);

    // Botsingen en grens van het speelveld
    colliders.push(
      { type: 'box', minX: -26, maxX: -10, minZ: -15, maxZ: -1.5 },
      { type: 'box', minX: -10, maxX: -8.3, minZ: -1.7, maxZ: -1.4 },
      { type: 'box', minX: -80, maxX: -22, minZ: -20, maxZ: 30 },
      { type: 'box', minX: 34, maxX: 90, minZ: -20, maxZ: 30 },
      { type: 'box', minX: -80, maxX: 90, minZ: 14.15, maxZ: 30 },
      { type: 'box', minX: 0.8, maxX: ROW_X1 + 1, minZ: -12, maxZ: 0 }, // gebouw rechts van de portiek
      { type: 'box', minX: -1.05, maxX: -0.8, minZ: 0, maxZ: H.stairZ0 }, // wangen van de trap
      { type: 'box', minX: 0.8, maxX: 1.05, minZ: 0, maxZ: H.stairZ0 },
      { type: 'box', minX: -0.8, maxX: 0.8, minZ: -12, maxZ: H.landingZ }, // achterwand overloop
    );
    for (const ox of [0, 16, 32]) colliders.push({ type: 'box', minX: ox + 4.4, maxX: ox + 7.4, minZ: 0, maxZ: 0.55 });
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
        { type: 'box', minX: L, maxX: -7.65, minZ: -12, maxZ: 0 },
        { type: 'box', minX: L, maxX: -1.05, minZ: -0.35, maxZ: 0 },
        { type: 'box', minX: -1.05, maxX: -0.8, minZ: -12, maxZ: H.doorZ0 },
        { type: 'box', minX: -1.05, maxX: -0.8, minZ: H.doorZ1, maxZ: 0 },
      ],
    };
    this.setColliders('street');

    // Voordeur van het appartement (op een kier) en een stukje donkere gang erachter
    this._buildFrontDoor(scene);
    this.apt = buildApartment(this, scene);
    this.colliderSets.inside.push(...this.apt.colliders);

    const player = this.engine.player;
    player.groundAt = (x, z) => {
      if (x > -0.85 && x < 0.85 && z < H.stairZ0) {
        if (z <= H.stairTopZ) return H.F1;
        return Math.max(0.12, Math.min(H.F1, ((H.stairZ0 - z) / H.tread) * H.rise));
      }
      if (x <= -0.85 && z < 0) return H.F1; // binnen
      return (z < 3.05 || z > 11.95) ? 0.12 : 0;
    };
    player.place(-2.5, 9.8, 0.12);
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

  _buildFrontDoor(scene) {
    const { F1, doorZ0, doorZ1, doorH } = H;
    const W = doorZ1 - doorZ0 - 0.02;
    const pivot = new THREE.Group();
    pivot.position.set(-0.84, F1, doorZ0 + 0.01);
    // houten deur, gevernist, met matglas bovenin (zoals de deuren in de portiek)
    const woodMat = pbr('fine_grained_wood', this.engine.renderer.renderer, { color: 0xd08850, roughnessMap: null, aoMap: null, roughness: 0.35 });
    const door = new THREE.Group();
    const parts = [
      [0, 0, W, 0.14, 0.05], [0, doorH - 0.12, W, doorH, 0.05], [0, 0, 0.12, doorH, 0.05], [W - 0.12, 0, W, doorH, 0.05], [0.12, 0.98, W - 0.12, 1.1, 0.05],
      [0.12, 0.14, W - 0.12, 0.98, 0.022], // verdiept paneel
    ];
    for (const [z0, y0, z1, y1, th] of parts) {
      const geo = new THREE.BoxGeometry(th, y1 - y0, z1 - z0);
      geo.translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
      worldUV(geo, 0.9);
      geo.translate(0, -(y0 + y1) / 2, -(z0 + z1) / 2);
      const m = new THREE.Mesh(geo, woodMat);
      m.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2);
      m.castShadow = m.receiveShadow = true;
      door.add(m);
    }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.02, doorH - 1.22, W - 0.24), this.M.glassCurtain);
    glass.position.set(0, 1.1 + (doorH - 1.22) / 2, W / 2);
    door.add(glass);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8a7040, metalness: 1, roughness: 0.3 }));
    knob.position.set(0.05, 1.0, W - 0.08);
    door.add(knob);
    // brievenbus
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.05, 0.28), new THREE.MeshStandardMaterial({ color: 0x8a7040, metalness: 1, roughness: 0.4 }));
    slot.position.set(0.025, 0.85, W / 2);
    door.add(slot);
    pivot.add(door);
    pivot.rotation.y = -0.38; // op een kier
    scene.add(pivot);
    this.door = pivot;
    this.doorMeshes = door.children;

    // warm schijnsel net achter de deur: valt door de kier op de overloop
    const gap = new THREE.PointLight(0xff9a48, 1.5, 3.2, 2);
    gap.position.set(-2.2, F1 + 1.6, -4.7);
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
    const x0 = -7.6, x1 = -0.95, y0 = H.F1, y1 = 5.65, z0 = -5.2, z1 = -0.34;
    // staande lamp bij het raam
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6), M.metal);
    lampPole.position.set(-6.4, y0 + 0.86, -0.8);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffa040, emissiveIntensity: 1, side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 12, 1, true), shadeMat);
    shade.position.set(-6.4, y0 + 1.6, -0.8);
    g.add(lampPole, shade);
    this.shadeMat = shadeMat;
    // gordijnen aan de zijkanten van de erker (zware stof)
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x3a1410, roughness: 1, side: THREE.DoubleSide });
    for (const cx of [-7.15, -4.05]) {
      const cg = new THREE.PlaneGeometry(0.5, 2.6, 8, 1);
      const cp = cg.attributes.position;
      for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 40) * 0.04);
      cg.computeVertexNormals();
      const c = new THREE.Mesh(cg, curtainMat);
      c.position.set(cx + (cx < -5 ? 0.28 : -0.28), y0 + 1.45, -0.42);
      g.add(c);
    }
    scene.add(g);

    // lichtbron in de kamer + een bundel die door het raam naar buiten valt
    // lamp met schaduw, zodat het licht niet door de muren naar andere kamers lekt
    const pl = new THREE.SpotLight(0xff9a48, 6, 10, 1.35, 1, 2);
    pl.position.set(-6.4, H.F1 + 1.5, -0.95);
    pl.target.position.set(-5.6, H.F1, -4.0);
    pl.castShadow = true;
    pl.shadow.mapSize.set(512, 512);
    pl.shadow.camera.near = 0.1;
    pl.shadow.camera.far = 10;
    pl.shadow.bias = -0.002;
    pl.shadow.normalBias = 0.04;
    scene.add(pl, pl.target);
    const out = new THREE.SpotLight(0xff9a48, 10, 16, 0.5, 0.9, 2);
    out.position.set(-5.6, 5.0, 0.75);
    out.target.position.set(-5.4, 0, 9);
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
    this.engine.player.onStep = () => audio.step();
  }

  update(dt) {
    this.time += dt;
    const { player, audio } = this.engine;

    // flikkerend raam
    const lv = this.flicker.update(dt);
    this.roomLight.intensity = 22 * lv;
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
    this.shadeMat.emissiveIntensity = 0.05 + 4 * lv;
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
          player.turnTo(Math.PI / 2 - 0.12, -0.08, 2.4, 0.4, -5.3);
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
      audio.oneShot(audio.buffers.creak, pos, 0.5, 1.5, 1.25 + Math.random() * 0.3);
      vibrate(25);
    }
  }

  _openDoor() {
    const { audio } = this.engine;
    this.state = 'opening';
    this._doorT = 0;
    hideMessage();
    const pos = new THREE.Vector3(-0.85, H.F1 + 1.2, (H.doorZ0 + H.doorZ1) / 2);
    audio.oneShot(audio.buffers.creak, pos, 2.2, 2);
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
    player.flashlight.intensity = player.flashBase * k;
    if (this._battEl) {
      this._battEl.style.width = `${Math.round(this.batt * 100)}%`;
      this._battEl.style.background = this.batt < 0.15 ? '#c0392b' : this.batt < 0.4 ? '#d4a017' : '#cfc6b2';
    }
  }
}
