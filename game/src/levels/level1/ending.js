import * as THREE from 'three';
import { showMessage, hideMessage, vibrate } from '../../engine/ui.js';
import { H } from './building.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldUV } from '../../engine/textures.js';
import { cushion } from './shapes.js';

// Het einde van level 1: een huilend ledikant voor het raam in de kamer met de gitaren. Op het
// kussen ligt geen baby maar het hoofd van de man, dat duivels lacht. Daarna knipperen je
// oogleden dicht.

const F = H.F1;
const CRIB = new THREE.Vector3(-6.575, F, -8.1); // ledikant, rechts voor het raam als je binnenkomt
const TOP = 0.5; // bovenkant van het kussentje in het bedje

// 3D-hoofd: een vervormde bol (schedel, kaak, neus, oogkassen, oren) waarop de foto van voren
// wordt geprojecteerd. Achter- en zijkant krijgen de kleur van pet en haar.
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 48, 40);
  const p = g.attributes.position;
  const jaw = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v;
    // smaller naar de kin toe, platter gezicht
    const w = y < 0 ? 1 - 0.32 * y * y : 1 - 0.08 * y * y;
    x *= w; z *= y < 0 ? 1 - 0.18 * y * y : 1;
    const front = Math.max(0, z);
    // neus
    z += 0.24 * Math.exp(-(x * x) / 0.012 - ((y + 0.08) ** 2) / 0.04) * front;
    // oogkassen en wenkbrauwboog
    for (const ex of [-0.33, 0.33]) z -= 0.1 * Math.exp(-((x - ex) ** 2) / 0.02 - ((y - 0.14) ** 2) / 0.012) * front;
    z += 0.05 * Math.exp(-((y - 0.27) ** 2) / 0.006) * Math.exp(-(x * x) / 0.3) * front;
    // jukbeenderen en kin
    for (const cx of [-0.45, 0.45]) z += 0.05 * Math.exp(-((x - cx) ** 2) / 0.03 - ((y + 0.05) ** 2) / 0.03) * front;
    z += 0.06 * Math.exp(-(x * x) / 0.03 - ((y + 0.78) ** 2) / 0.02) * front;
    // oren
    for (const sx of [-1, 1]) { const d = Math.exp(-((y - 0.02) ** 2) / 0.04 - (z * z) / 0.03); x += sx * 0.16 * d * Math.max(0, sx * x); }
    // pet: platte, brede bovenkant die iets naar voren steekt
    if (y > 0.42) { const k = (y - 0.42) / 0.58; x *= 1 + 0.25 * k; z = z * (1 + 0.2 * k) + 0.12 * k; y = 0.42 + (y - 0.42) * 0.75; }
    p.setXYZ(i, x * 0.085, y * 0.125, z * 0.1);
    // onderkaak: gaat open bij het lachen
    jaw[i] = Math.max(0, Math.min(1, (-0.38 - y) / 0.15)) * (z > -0.2 ? 1 : 0.3);
  }
  g.setAttribute('jaw', new THREE.BufferAttribute(jaw, 1));
  g.computeVertexNormals();
  return g;
}

// ---- geluid (zelf gesynthetiseerd) ----
async function cryBuffer(sr) {
  const dur = 7;
  const ctx = new OfflineAudioContext(1, sr * dur, sr);
  const out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  // een paar huilstoten met adempauzes: "waaa... waaa-a"
  const cries = [[0.2, 1.3], [1.9, 1.1], [3.4, 0.5], [4.0, 1.6], [6.0, 0.7]];
  for (const [t0, len] of cries) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f0 = 430 + Math.random() * 60;
    o.frequency.setValueAtTime(f0 * 0.85, t0);
    o.frequency.linearRampToValueAtTime(f0 * 1.15, t0 + len * 0.3);
    o.frequency.linearRampToValueAtTime(f0 * 0.95, t0 + len * 0.8);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t0 + len);
    // trilling in de stem
    const vib = ctx.createOscillator(); vib.frequency.value = 7 + Math.random() * 3;
    const vg = ctx.createGain(); vg.gain.value = 14; vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.5, t0 + 0.08); g.gain.setValueAtTime(0.5, t0 + len - 0.15); g.gain.linearRampToValueAtTime(0, t0 + len);
    // formanten van een "aaa"
    const mix = ctx.createGain(); mix.gain.value = 1;
    for (const [f, q, a] of [[1100, 6, 1], [2600, 8, 0.6], [4200, 10, 0.25]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = ctx.createGain(); ga.gain.value = a; o.connect(bp).connect(ga).connect(mix); }
    mix.connect(g).connect(out);
    o.start(t0); o.stop(t0 + len + 0.05); vib.start(t0); vib.stop(t0 + len + 0.05);
    // hijgende inademing erna
    const n = ctx.createBufferSource(); const nb = ctx.createBuffer(1, sr * 0.35, sr); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI) * 0.25;
    n.buffer = nb; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; n.connect(hp).connect(out); n.start(t0 + len + 0.05);
  }
  return ctx.startRendering();
}

async function laughBuffer(sr) {
  const dur = 5.5;
  const ctx = new OfflineAudioContext(1, sr * dur, sr);
  const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
  // galm: een paar vertraagde kopieën
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  for (const [dt, a] of [[0.09, 0.6], [0.17, 0.4], [0.29, 0.25]]) { const dl = ctx.createDelay(1); dl.delayTime.value = dt; const ga = ctx.createGain(); ga.gain.value = a; wet.connect(dl).connect(ga).connect(out); }
  // "HA ha ha ha ha HAAA": lage mannenstem, zakkend en weer opbouwend
  const pattern = [];
  let t = 0.1;
  for (let i = 0; i < 18; i++) { const big = i === 0 || i === 17 || i === 9; pattern.push([t, big ? 0.32 : 0.17, big ? 1 : 0.7, 120 - i * 2 + (big ? 20 : 0)]); t += big ? 0.42 : 0.22 + Math.random() * 0.05; }
  for (const [t0, len, amp, f0] of pattern) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 1.15, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t0 + len);
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.setValueAtTime(f0 * 0.5, t0); // ondertoon: duivels
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.01, t0 + len);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const mix = ctx.createGain();
    for (const [f, q, a] of [[700, 5, 1], [1150, 6, 0.7], [2500, 8, 0.25]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = ctx.createGain(); ga.gain.value = a; o.connect(bp).connect(ga).connect(mix); }
    o2.connect(g2).connect(mix);
    // adem aan het begin van elke "ha"
    const n = ctx.createBufferSource(); const nb = ctx.createBuffer(1, Math.floor(sr * 0.05), sr); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * 0.4; n.buffer = nb;
    n.connect(mix);
    mix.connect(g); g.connect(out); g.connect(wet);
    o.start(t0); o.stop(t0 + len + 0.02); o2.start(t0); o2.stop(t0 + len + 0.02); n.start(t0);
  }
  return ctx.startRendering();
}

// Hoofd: de foto wordt van voren op het 3D-hoofd geprojecteerd; tijdens het lachen zakt de kaak,
// schudt het hoofd en gloeien de ogen rood.
function headMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uLaugh: { value: 0 }, uTime: { value: 0 }, uLight: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float jaw;
      uniform float uLaugh; uniform float uTime;
      varying vec2 vUv; varying vec3 vN; varying float vJaw; varying vec3 vP;
      void main() {
        vec3 p = position;
        // projectie van voren: gezicht in de foto loopt van u .17-.83 en v .22-.95
        vUv = vec2(0.505 + p.x / 0.085 * 0.33, 0.585 + p.y / 0.125 * 0.37);
        float open = uLaugh * (0.55 + 0.45 * sin(uTime * 26.0));
        p.y -= jaw * open * 0.03;
        p.z -= jaw * open * 0.008;
        vJaw = jaw * open; vN = normalize(normalMatrix * normal); vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uLaugh; uniform float uTime; uniform float uLight;
      varying vec2 vUv; varying vec3 vN; varying float vJaw; varying vec3 vP;
      void main() {
        vec2 uv = vUv;
        vec4 c = texture2D(map, clamp(uv, 0.0, 1.0));
        // achter- en zijkant: grijze pet bovenop, bruin haar eronder
        float back = smoothstep(0.35, -0.15, vP.z / 0.1);
        vec3 hair = vP.y > 0.05 ? vec3(0.42, 0.42, 0.42) : vec3(0.22, 0.15, 0.1);
        vec3 col = mix(c.rgb, hair, back);
        // open mond: donkere holte tussen de lippen
        float mouth = smoothstep(0.08, 0.0, abs(vUv.x - 0.5) - 0.05) * smoothstep(0.03, 0.0, abs(vUv.y - 0.37));
        col = mix(col, vec3(0.08, 0.0, 0.0), clamp(mouth * vJaw * 1.4 + vJaw * 0.25 * mouth, 0.0, 0.95));
        // hard, ziekelijk licht
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        vec3 sick = mix(col, vec3(lum) * vec3(1.1, 0.95, 0.8), 0.45);
        sick = (sick - 0.5) * (1.0 + uLaugh * 0.35) + 0.45;
        // ogen gloeien rood
        vec2 e1 = vec2(0.414, 0.604), e2 = vec2(0.596, 0.594);
        float eye = (exp(-pow(length((vUv - e1) * vec2(1.0, 1.6)) / 0.035, 2.0)) + exp(-pow(length((vUv - e2) * vec2(1.0, 1.6)) / 0.035, 2.0))) * (1.0 - back);
        sick = mix(sick, vec3(0.0), clamp(eye * uLaugh * 1.4, 0.0, 0.85));
        sick += vec3(1.6, 0.05, 0.0) * pow(eye, 3.0) * uLaugh * (0.7 + 0.3 * sin(uTime * 9.0));
        // eenvoudige belichting van boven/voren zodat de vorm leest
        float l = 0.45 + 0.55 * max(0.0, dot(vN, normalize(vec3(0.2, 0.6, 0.8))));
        gl_FragColor = vec4(max(sick, 0.0) * l * uLight * 0.72, 1.0);
      }
    `,
  });
}

export class Ending {
  constructor(level, scene) {
    this.level = level;
    this.scene = scene;
    this.phase = 'idle'; // idle → crying → ready → reveal → laugh → blink → black
    this.t = 0;
    const M = level.apt.M;
    const g = new THREE.Group();
    g.position.copy(CRIB);
    // beukenhouten ledikant (zoals op Bas' foto): dichte kopschotten, spijlen aan de lange zijden,
    // wit matras, dekbed met vrolijke dierenprint, kussen, knuffel en een slaapzak aan het hangertje
    const wood = M.beech;
    const woodParts = []; // samen één geheel: scheelt tekenwerk
    const add = (geo, mat) => { if (mat === wood) { woodParts.push(worldUV(geo, 0.9, true) || geo); return null; } const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const L = 1.25, W = 0.66, top = 0.86, my = 0.36; // lengte (x), breedte (z), bovenkant, matrasbodem
    for (const sx of [-1, 1]) {
      const x = sx * (L / 2 - 0.025);
      for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.05, top + 0.04, 0.05).translate(x, (top + 0.04) / 2, sz * (W / 2 - 0.025)), wood);
      add(new THREE.BoxGeometry(0.025, top - 0.2, W - 0.06).translate(x, 0.2 + (top - 0.2) / 2, 0), wood); // dicht kopschot
      add(new THREE.BoxGeometry(0.06, 0.04, W + 0.02).translate(x, top + 0.04, 0), wood);
      for (const y of [0.4, 0.62]) add(new THREE.BoxGeometry(0.03, 0.006, W - 0.08).translate(x - sx * 0.012, y, 0), new THREE.MeshStandardMaterial({ color: 0x7a5030, roughness: 0.7 }));
    }
    for (const sz of [-1, 1]) {
      const z = sz * (W / 2 - 0.02);
      add(new THREE.BoxGeometry(L - 0.05, 0.05, 0.04).translate(0, top - 0.02, z), wood);
      add(new THREE.BoxGeometry(L - 0.05, 0.05, 0.035).translate(0, 0.2, z), wood);
      for (let x = -L / 2 + 0.1; x < L / 2 - 0.06; x += 0.07) add(new THREE.BoxGeometry(0.026, top - 0.24, 0.026).translate(x, 0.22 + (top - 0.24) / 2, z), wood);
    }
    add(new THREE.BoxGeometry(L - 0.08, 0.02, W - 0.08).translate(0, my, 0), wood); // lattenbodem
    { const m = new THREE.Mesh(mergeGeometries(woodParts), wood); m.castShadow = m.receiveShadow = true; g.add(m); }
    const white = M.sheet;
    add(worldUV(cushion(L - 0.1, 0.1, W - 0.1, { r: 0.03, puff: 0.012, seed: 4, seg: 16 }), 0.4).translate(0, my + 0.01, 0), white);
    // dekbed met dierenprint (getekende textuur), losjes over het voeteneind, vies en vergeeld
    const printTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d');
      q.fillStyle = '#e8e0cc'; q.fillRect(0, 0, 256, 256);
      const cols = ['#e07020', '#40a060', '#e04050', '#3070c0', '#e8c020', '#a050b0'];
      for (let i = 0; i < 70; i++) { q.fillStyle = cols[i % cols.length]; const x = (i * 97) % 256, y = (i * 53) % 256, r = 6 + (i % 4) * 3; if (i % 3) { q.beginPath(); q.ellipse(x, y, r * 1.4, r, i, 0, Math.PI * 2); q.fill(); q.fillRect(x + r, y - r, 3, r); } else { q.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rr = k % 2 ? r * 0.5 : r; q.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } q.fill(); } }
      for (let i = 0; i < 40; i++) { q.fillStyle = `rgba(90,70,30,${0.05 + (i % 5) * 0.03})`; q.beginPath(); q.arc((i * 61) % 256, (i * 113) % 256, 8 + (i % 7) * 4, 0, Math.PI * 2); q.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
    })();
    const duvet = new THREE.MeshStandardMaterial({ map: printTex, normalMap: M.linen.normalMap, roughness: 1, side: THREE.DoubleSide });
    {
      const dg = new THREE.PlaneGeometry(0.32, W - 0.12, 40, 50);
      const p = dg.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.05 + 0.04 * Math.sin(x * 9 + y * 4) + 0.03 * Math.sin(y * 13) + 0.006 * Math.sin(x * 41 + y * 17) * Math.sin(y * 37 - x * 9) + Math.max(0, x - 0.08) * 0.3); }
      dg.computeVertexNormals();
      const d = add(dg, duvet); d.rotation.x = -Math.PI / 2; d.position.set(0.42, my + 0.1, 0);
    }
    // kussentje aan het hoofdeinde, met rode bies
    add(worldUV(cushion(0.34, 0.07, 0.42, { r: 0.03, puff: 0.008, seed: 9, seg: 14 }), 0.4).translate(-0.4, my + 0.11, -0.02), white);
    add(new THREE.BoxGeometry(0.35, 0.02, 0.43).translate(-0.4, my + 0.12, -0.02), new THREE.MeshStandardMaterial({ color: 0xa83224, roughness: 0.8 }));
    // knuffel (schaapje) die tegen de spijlen is gezakt
    const fluff = M.towel;
    add(new THREE.SphereGeometry(0.09, 24, 18).scale(1, 0.8, 1).translate(0.4, my + 0.2, -0.22), fluff);
    add(new THREE.SphereGeometry(0.055, 20, 16).translate(0.35, my + 0.3, -0.25), fluff);
    // slaapzak aan een hangertje over het kopschot
    {
      const sb = new THREE.CylinderGeometry(0.11, 0.16, 0.6, 32, 8); sb.scale(1, 1, 0.35);
      const m = add(sb, new THREE.MeshStandardMaterial({ map: printTex, color: 0xf0e8d8, roughness: 1 }));
      m.position.set(L / 2 + 0.04, top - 0.3, 0.12); m.rotation.y = Math.PI / 2;
      add(new THREE.TorusGeometry(0.03, 0.005, 4, 10, Math.PI * 1.4).translate(L / 2 + 0.01, top + 0.06, 0.12), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 }));
    }
    // het 3D-hoofd ligt open en bloot op het kussen: gezicht omhoog, kruin naar het raam
    const tex = new THREE.TextureLoader().load('ending/head.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    this.headMat = headMaterial(tex);
    const head = new THREE.Mesh(headGeometry(), this.headMat);
    head.castShadow = true;
    const hp = new THREE.Group();
    // kruin naar het hoofdeinde (-x), gezicht omhoog, kin naar het lijfje
    hp.position.set(-0.4, TOP + 0.07, 0);
    { const a = 0.2; hp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-Math.cos(a), Math.sin(a), 0), new THREE.Vector3(Math.sin(a), Math.cos(a), 0))); }
    const tilt = new THREE.Group(); tilt.add(head); hp.add(tilt);
    g.add(hp);
    this.head = head; this.headPivot = hp; this.headTilt = tilt;
    // babylijfje (zelf gemodelleerd, foto alleen als voorbeeld): rompertje met stipjes, mollige armpjes en beentjes in kikkerhouding
    {
      const romperTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d');
        q.fillStyle = '#ece6dc'; q.fillRect(0, 0, 128, 128);
        const cols = ['#e89a7a', '#d8b060', '#c87a8a', '#9ab0c0'];
        for (let i = 0; i < 90; i++) { q.fillStyle = cols[i % 4]; q.beginPath(); q.arc((i * 37) % 128, (i * 71 + (i % 3) * 9) % 128, 2.2, 0, Math.PI * 2); q.fill(); }
        for (let i = 0; i < 20; i++) { q.fillStyle = `rgba(110,90,50,${0.06 + (i % 4) * 0.03})`; q.beginPath(); q.arc((i * 53) % 128, (i * 29) % 128, 6 + (i % 5) * 3, 0, Math.PI * 2); q.fill(); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
      })();
      const romper = new THREE.MeshStandardMaterial({ map: romperTex, roughness: 0.95 });
      const skin = new THREE.MeshStandardMaterial({ color: 0xd8a890, roughness: 0.7 });
      const by = my + 0.2;
      const limb = (r, len, x, y, z, rz, ry, mat) => { const m = add(new THREE.CapsuleGeometry(r, len, 8, 20).rotateZ(Math.PI / 2), mat); m.position.set(x, y, z); m.rotation.set(0, ry, rz); return m; };
      add(new THREE.SphereGeometry(1, 20, 14).scale(0.17, 0.085, 0.12).translate(-0.12, by, 0), romper); // romp
      add(new THREE.SphereGeometry(1, 14, 10).scale(0.07, 0.06, 0.11).translate(-0.255, by + 0.005, 0), romper); // schoudertjes/kraag
      add(new THREE.SphereGeometry(1, 14, 10).scale(0.09, 0.075, 0.1).translate(0.04, by - 0.01, 0), romper); // luier
      for (const s of [-1, 1]) {
        // bovenarm (mouw) en onderarm met vuistje, opgetrokken naast het hoofd
        limb(0.035, 0.08, -0.25, by + 0.02, s * 0.15, 0, s * 0.6, romper);
        limb(0.03, 0.07, -0.33, by + 0.05, s * 0.19, 0.4, s * 1.2, skin);
        add(new THREE.SphereGeometry(0.03, 10, 8).translate(-0.38, by + 0.08, s * 0.21), skin);
        // dijbeen naar buiten en omhoog, onderbeen terug naar binnen, voetje
        limb(0.045, 0.09, 0.11, by + 0.04, s * 0.12, 0.5, -s * 0.7, skin);
        limb(0.036, 0.08, 0.2, by + 0.07, s * 0.1, -0.3, s * 0.9, skin);
        add(new THREE.SphereGeometry(1, 10, 8).scale(0.06, 0.03, 0.035).translate(0.25, by + 0.1, s * 0.04), skin);
      }
    }
    this.headWorld = new THREE.Vector3(CRIB.x - 0.4, F + TOP + 0.07, CRIB.z);
    // zwak lampje zodat je het wiegje vanuit de deur ziet staan
    const light = new THREE.PointLight(0xc8d8ff, 0.5, 2.5, 2);
    light.position.set(0, 1.5, 0.3); g.add(light);
    this.light = light;
    scene.add(g);
    this.group = g;
    this.meshes = [];
    g.traverse((o) => { if (o.isMesh) this.meshes.push(o); });
    // botsing
    this.collider = { type: 'box', minX: CRIB.x - 0.66, maxX: CRIB.x + 0.66, minZ: CRIB.z - 0.35, maxZ: CRIB.z + 0.34 };
    // ogen dicht: twee zwarte "oogleden" over het scherm
    const lid = (top) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:-10%;width:120%;height:0;${top ? 'top:0' : 'bottom:0'};background:#000;z-index:15;pointer-events:none;border-radius:${top ? '0 0 50% 50% / 0 0 30% 30%' : '50% 50% 0 0 / 30% 30% 0 0'}`; document.body.appendChild(d); return d; };
    this.lidTop = lid(true); this.lidBot = lid(false);
  }

  async _ensureAudio() {
    const audio = this.level.engine.audio;
    if (!audio || this._audioReady) return audio;
    this._audioReady = true;
    const sr = audio.sr;
    // opnames van Bas (huilende baby en de lach); valt terug op de zelfgemaakte geluiden
    const load = (u, synth) => audio.loadBuffer(u).then((b) => { this.recorded = true; return b; }).catch(() => synth(sr));
    [this.cryBuf, this.laughBuf] = await Promise.all([load('sounds/baby.ogg', cryBuffer), load('sounds/lach.ogg', laughBuffer)]);
    return audio;
  }

  _setLids(k) {
    // k: 0 = open, 1 = dicht
    const h = `${Math.min(1, k) * 62}vh`;
    this.lidTop.style.height = h; this.lidBot.style.height = h;
  }

  // true als de tik door het einde is afgehandeld
  onTap() {
    if (this.phase === 'ready') { this._reveal(); return true; }
    return this.phase === 'reveal' || this.phase === 'laugh' || this.phase === 'blink' || this.phase === 'black';
  }

  _reveal() {
    const { player, audio } = this.level.engine;
    this.phase = 'reveal'; this.t = 0;
    hideMessage();
    player.frozen = true;
    // de camera gaat boven het bedje hangen en zoomt in op het hoofd; meteen klinkt de lach
    player.turnTo(Math.PI / 2, -1.25, 0.9, this.headWorld.x + 0.3, this.headWorld.z);
    this.fov0 = this.level.engine.camera.fov;
    if (this.cry) { this.cry.stop(); this.cry = null; }
    if (audio && this.laughBuf) audio.oneShot(this.laughBuf, this.headWorld.clone().setY(F + 0.7), 2.4, 2.5, this.recorded ? 1 : 0.92);
    vibrate([200, 60, 200, 60, 400, 80, 600]);
  }

  update(dt) {
    const { player, audio } = this.level.engine;
    this.t += dt;
    this.headMat.uniforms.uTime.value += dt;
    const state = this.level.state;
    if (this.phase === 'idle' && state === 'inside') {
      this.phase = 'crying';
      this._ensureAudio().then((a) => {
        if (!a || this.phase !== 'crying' && this.phase !== 'ready') return;
        this.cry = a.loop(this.cryBuf, CRIB.clone().setY(F + 0.6), 1.2, 1.6);
      });
    }
    if (this.phase === 'crying' || this.phase === 'ready') {
      const d = Math.hypot(player.pos.x - CRIB.x, player.pos.z - CRIB.z);
      // zodra je dichtbij staat en in het bedje kijkt (naar beneden, richting het hoofd) begint het
      if (d < 1.5) {
        const hx = this.headWorld.x - player.pos.x, hz = this.headWorld.z - player.pos.z;
        const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
        const cos = (hx * fx + hz * fz) / (Math.hypot(hx, hz) || 1);
        if (cos > 0.8 && player.pitch < -0.3) this._reveal();
      }
    }
    if (this.fov0 && this.phase !== 'black') {
      const cam = this.level.engine.camera;
      const z = Math.min(1, (this.phase === 'reveal' ? this.t : 9) / 0.9);
      cam.fov = this.fov0 + (34 - this.fov0) * z * z * (3 - 2 * z) - (this.phase === 'laugh' ? Math.min(6, this.t * 2) : 0);
      cam.updateProjectionMatrix();
    }
    if (this.phase === 'reveal') {
      if (this.t > 0.9) {
        this.phase = 'laugh'; this.t = 0;
        this.light.color.set(0xff5030); this.light.intensity = 0.8;
      }
    }
    if (this.phase === 'laugh') {
      this.headMat.uniforms.uLaugh.value = Math.min(1, this.t / 0.4);
      // het hoofd draait langzaam naar je toe, komt een stukje omhoog en schudt van het lachen
      const rise = Math.min(1, this.t / 2.5);
      const e = rise * rise * (3 - 2 * rise);
      this.headPivot.position.y = TOP + 0.07 + e * 0.12 + Math.sin(this.t * 22) * 0.006;
      this.headTilt.rotation.x = e * 0.5;
      this.head.rotation.z = Math.sin(this.t * 3.1) * 0.18 * e + Math.sin(this.t * 31) * 0.02;
      this.head.rotation.y = Math.sin(this.t * 1.7) * 0.25 * e;
      this.headPivot.scale.setScalar(1 + e * 0.15);
      this.light.intensity = 0.6 + Math.random() * 0.6;
      const glitch = this.level.engine.renderer.grainPass;
      if (glitch) glitch.uniforms.uGlitch.value = Math.random() < 0.15 ? 0.5 : 0.05;
      if (this.t > 5.0) { this.phase = 'blink'; this.t = 0; }
    }
    if (this.phase === 'blink') {
      // oogleden: steeds langer dicht, steeds korter open, tot alles zwart is
      const blinks = [[0.0, 0.35, 0.25], [0.75, 0.5, 0.2], [1.6, 0.7, 0.15], [2.6, 0.9, 0.1], [3.7, 99, 0]];
      let k = 0;
      for (const [s, closed, open] of blinks) {
        const t = this.t - s;
        if (t < 0) continue;
        if (t < 0.15) k = t / 0.15;
        else if (t < 0.15 + closed) k = 1;
        else if (t < 0.15 + closed + 0.12) k = 1 - (t - 0.15 - closed) / 0.12 * (1 - Math.min(0.6, s * 0.15));
        else k = Math.min(0.6, s * 0.15);
      }
      this._setLids(k);
      player.pitch += dt * 0.08; // je zakt in elkaar
      if (this.t > 4.0) {
        this.phase = 'black'; this.t = 0;
        const glitch = this.level.engine.renderer.grainPass;
        if (glitch) glitch.uniforms.uGlitch.value = 0;
        if (audio) audio.setIndoor(true);
        const cam = this.level.engine.camera; if (this.fov0) { cam.fov = this.fov0; cam.updateProjectionMatrix(); }
      }
    }
    if (this.phase === 'black') {
      this._setLids(1);
      if (this.t > 2.5 && !this._shown) { this._shown = true; document.getElementById('message').style.zIndex = '20'; showMessage('…\n\nJe wordt wakker.'); }
      if (this.t > 6.5 && !this._next) { this._next = true; const eng = this.level.engine; if (eng.onLevelComplete) eng.onLevelComplete(); }
    }
  }
}
