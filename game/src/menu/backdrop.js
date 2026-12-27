import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Decor van het startmenu: de echte straat met de flat, laag vanaf de klinkers gezien, in kil
// blauwgrijs met natte sneeuw. Vooraan staat een achtergelaten kinderwagen met een kraai erop.
// Alles hier verdwijnt zodra het spel begint.

const CAM = new THREE.Vector3(0.6, 0.5, 7.9), AIM = new THREE.Vector3(-9.4, 3.3, 2.75), FOV = 50;
const MIST = new THREE.Color(0.05, 0.064, 0.088);

function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tube(points, r, sides = 6, seg = 16) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, sides, false);
}

// Huid over een rij ellipsen langs de x-as: [x, y, halve hoogte, halve breedte]
function loft(rings, sides = 14) {
  const pos = [], idx = [], n = sides + 1;
  for (const [x, y, h, w] of rings) for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    pos.push(x, y + Math.cos(a) * h, Math.sin(a) * w);
  }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * n + k, b = a + n;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const merge = (list) => mergeGeometries(list.map((g) => {
  const q = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  return q;
}));

function wheel(x, z, r, bent = 0) {
  const parts = [new THREE.TorusGeometry(r, 0.011, 6, 40), new THREE.TorusGeometry(r - 0.02, 0.006, 5, 40), new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8).rotateX(Math.PI / 2)];
  for (let k = 0; k < 16; k++) {
    if (bent && (k === 3 || k === 4 || k === 9)) continue; // gebroken spaken
    parts.push(new THREE.CylinderGeometry(0.0022, 0.0022, r - 0.01, 4).translate(0, r / 2, 0).rotateZ((k / 16) * Math.PI * 2));
  }
  const g = merge(parts);
  g.rotateY(bent * 0.3).rotateX(bent * 0.22).translate(x, r, z);
  return g;
}

// Ouderwetse hoge kinderwagen: x = lengte (kap aan de -x-kant, duwstang aan +x)
function pram() {
  const R = rng(11), metal = [], cloth = [];
  const zw = 0.25;
  for (const z of [-zw, zw]) {
    metal.push(wheel(-0.3, z, 0.24, z > 0 ? 1 : 0), wheel(0.34, z, 0.28));
    // C-veren en onderstel
    metal.push(tube([V(-0.3, 0.24, z), V(-0.1, 0.3, z), V(0.12, 0.31, z), V(0.34, 0.28, z)], 0.011));
    metal.push(tube([V(-0.3, 0.26, z), V(-0.5, 0.36, z), V(-0.53, 0.52, z), V(-0.42, 0.6, z)], 0.01));
    metal.push(tube([V(0.34, 0.3, z), V(0.55, 0.38, z), V(0.57, 0.54, z), V(0.45, 0.62, z)], 0.01));
    // duwstang
    metal.push(tube([V(0.3, 0.62, z), V(0.52, 0.76, z), V(0.72, 0.95, z * 0.94), V(0.84, 0.99, z * 0.92)], 0.01));
  }
  metal.push(new THREE.CylinderGeometry(0.015, 0.015, zw * 1.9, 8).rotateX(Math.PI / 2).translate(0.84, 0.99, 0));
  for (const [x, y] of [[-0.3, 0.24], [0.34, 0.28]]) metal.push(new THREE.CylinderGeometry(0.009, 0.009, zw * 2, 6).rotateX(Math.PI / 2).translate(x, y, 0));

  // bak: bootvormig, open van boven
  const NU = 36, NV = 9, bak = new THREE.PlaneGeometry(1, 1, NU, NV), p = bak.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2, v = p.getY(i) + 0.5; // v: 0 = bodem, 1 = rand
    const f = Math.sin(Math.min(1, v * 1.12) * Math.PI / 2) ** 0.62, c = Math.cos(a), s = Math.sin(a);
    const rim = 0.79 + 0.05 * c * c + 0.012 * Math.sin(a * 5);
    p.setXYZ(i, Math.sign(c) * Math.abs(c) ** 0.72 * 0.5 * f, 0.42 + (rim - 0.42) * v ** 1.15, Math.sign(s) * Math.abs(s) ** 0.8 * 0.235 * f);
  }
  bak.computeVertexNormals();
  cloth.push(bak);
  metal.push(new THREE.TorusGeometry(1, 0.03, 5, 40).rotateX(Math.PI / 2).scale(0.5, 0.36, 0.24).translate(0, 0.835, 0));

  // kap: harmonica van baleinen met doorgezakt, gescheurd doek ertussen
  const ribs = 6, A0 = -0.12, A1 = 1.72, seg = 24, sub = 5, kap = [], hx = -0.08, hy = 0.82;
  const at = (u, t) => { // u: 0..1 van achter naar voren, t: 0..1 van links naar rechts over de boog
    const ang = A0 + (A1 - A0) * u, k = u * ribs, sag = 1 - 0.07 * Math.sin((k - Math.floor(k)) * Math.PI), th = t * Math.PI;
    const r = 0.47 * Math.sin(th) ** 0.5 * sag;
    return V(hx - Math.cos(ang) * r, hy + Math.sin(ang) * r, Math.sign(Math.cos(th)) * Math.abs(Math.cos(th)) ** 0.75 * 0.25);
  };
  const holes = [[0.84, 0.36, 0.07], [0.95, 0.62, 0.12], [0.98, 0.22, 0.09]];
  const nu = ribs * sub;
  for (let i = 0; i < nu; i++) for (let j = 0; j < seg; j++) {
    const u = (i + 0.5) / nu, t = (j + 0.5) / seg;
    if (holes.some(([a, b, r]) => Math.hypot(u - a, (t - b) * 1.3) < r * (0.75 + R() * 0.5))) continue;
    const a = at(i / nu, j / seg), b = at((i + 1) / nu, j / seg), c = at((i + 1) / nu, (j + 1) / seg), d = at(i / nu, (j + 1) / seg);
    kap.push(a, b, c, a, c, d);
  }
  cloth.push(new THREE.BufferGeometry().setFromPoints(kap));
  cloth[1].computeVertexNormals();
  for (let i = 0; i <= ribs; i++) metal.push(tube(Array.from({ length: 13 }, (_, j) => at(i / ribs, 0.02 + (j / 12) * 0.96)), 0.0065, 5, 26));

  // flarden aan de kap en over de rand: smalle repen die naar onderen uitlopen
  const rag = (o, len, w, lean) => {
    const pts = [], n = 6;
    const at2 = (k, s) => { const q = k / n; return V(o.x + lean * q * q * len + s * w * (1 - q * 0.85) + Math.sin(k * 2.1 + o.x * 40) * 0.008, o.y - len * q, o.z + Math.sin(k * 1.3 + o.x * 30) * 0.012); };
    for (let k = 0; k < n; k++) { const a = at2(k, -1), b = at2(k, 1), c = at2(k + 1, 1), d = at2(k + 1, -1); pts.push(a, b, c, a, c, d); }
    const g = new THREE.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); return g;
  };
  for (let i = 0; i < 13; i++) cloth.push(rag(at(0.99, 0.08 + R() * 0.84), 0.08 + R() * 0.2, 0.012 + R() * 0.018, 0.5));
  for (let i = 0; i < 9; i++) { const a = R() * Math.PI; cloth.push(rag(V(Math.cos(a) * 0.46, 0.83, Math.sin(a) * 0.24), 0.12 + R() * 0.26, 0.014 + R() * 0.02, 0.25)); }
  return { metal: merge(metal), cloth: merge(cloth), perch: at(0.62, 0.5) };
}

// Kraai, kijkt naar +x, poten op y = 0. De kop zit los zodat hij kan draaien.
function crow() {
  const body = [
    loft([[-0.27, 0.085, 0.004, 0.03], [-0.2, 0.105, 0.01, 0.034], [-0.13, 0.13, 0.03, 0.042], [-0.07, 0.152, 0.055, 0.058], [0, 0.175, 0.068, 0.066], [0.06, 0.205, 0.062, 0.058], [0.1, 0.236, 0.048, 0.044], [0.12, 0.262, 0.03, 0.032]]),
  ];
  for (const s of [-1, 1]) {
    // gevouwen vleugel, punt net naast de staart
    body.push(loft([[-0.235, 0.1, 0.004, 0.004], [-0.15, 0.135, 0.022, 0.009], [-0.06, 0.165, 0.045, 0.014], [0.02, 0.19, 0.05, 0.016], [0.075, 0.215, 0.02, 0.01]], 10).translate(0, 0, s * 0.056));
    body.push(tube([V(-0.005, 0.12, s * 0.025), V(0.012, 0.06, s * 0.027), V(0, 0, s * 0.027)], 0.0055, 5, 6));
    for (const a of [-0.4, 0, 0.4]) body.push(tube([V(0, 0.004, s * 0.027), V(0.03 * Math.cos(a), 0.006, s * 0.027 + 0.03 * Math.sin(a)), V(0.045 * Math.cos(a), -0.004, s * 0.027 + 0.045 * Math.sin(a))], 0.0035, 4, 4));
  }
  const head = merge([
    loft([[-0.045, -0.012, 0.022, 0.024], [-0.02, 0.006, 0.036, 0.032], [0.012, 0.01, 0.036, 0.031], [0.036, 0.004, 0.024, 0.021], [0.046, 0.002, 0.016, 0.013], [0.075, 0, 0.0125, 0.0085], [0.1, -0.006, 0.007, 0.005], [0.112, -0.012, 0.001, 0.001]]),
  ]);
  return { body: merge(body), head };
}

// Onscherpe halmen vlak voor de lens
function stalkTexture(seed, blur) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512;
  const g = c.getContext('2d'), R = rng(seed);
  g.filter = `blur(${blur}px)`;
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
  const top = [64 + (R() - 0.5) * 40, 60], q = (t) => [64 * (1 - t) ** 2 + 2 * (1 - t) * t * 64 + t * t * top[0], 540 * (1 - t) ** 2 + 2 * (1 - t) * t * 300 + t * t * top[1]];
  g.lineWidth = 3.5; g.beginPath(); for (let t = 0; t <= 1; t += 0.05) g.lineTo(...q(t)); g.stroke();
  for (let i = 0; i < 26; i++) { // aar
    const t = 0.7 + (i / 26) * 0.3, [x, y] = q(t), s = i % 2 ? 1 : -1;
    g.save(); g.translate(x + s * 4, y); g.rotate(s * 0.45); g.beginPath(); g.ellipse(0, 0, 3.2, 12, 0, 0, 7); g.fill(); g.restore();
  }
  g.lineWidth = 4; g.beginPath(); g.moveTo(64, 430); g.quadraticCurveTo(60, 300, R() < 0.5 ? 22 : 106, 190 + R() * 60); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const SLEET = 520;
function sleet() {
  const R = rng(5), seed = new Float32Array(SLEET * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = R();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uH: { value: 400 } },
    // vlokken in een doos die met de camera meegaat; elke vlok valt en waait schuin door het beeld
    vertexShader: `uniform float uT; uniform float uH; varying float vA; void main(){
      vec3 s = position; float f = 0.7 + 0.6 * fract(s.x * 91.7);
      vec3 p = vec3(fract(s.x + uT * 0.055 * f), fract(s.y - uT * 0.11 * f), s.z);
      float z = 0.7 + p.z * p.z * 11.0;
      vec3 v = vec3((p.x - 0.5) * z * 2.7 + sin(uT * 1.3 + s.y * 40.0) * 0.05, (p.y - 0.5) * z * 1.3, -z);
      vA = (0.16 + 0.4 * fract(s.z * 57.0)) * smoothstep(0.6, 1.6, z);
      gl_PointSize = clamp(uH * 0.016 * (0.6 + fract(s.y * 33.0)) / z, 1.2, uH * 0.02);
      gl_Position = projectionMatrix * vec4(v, 1.0); }`,
    fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; d = mat2(0.9, 0.43, -0.43, 0.9) * d; d.x *= 1.9;
      gl_FragColor = vec4(vec3(0.42, 0.5, 0.62) * 0.75, vA * smoothstep(0.5, 0.05, length(d))); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 9;
  return p;
}

export class Backdrop {
  constructor(engine, level) {
    this.engine = engine; this.level = level;
    this.t = 0; this.on = false; this.headT = 2; this.headTo = 0; this.look = { x: 0, y: 0 };
    const { scene, camera } = engine;
    const cloth = new THREE.MeshStandardMaterial({ color: 0x2e3037, roughness: 0.95, side: THREE.DoubleSide });
    const metal = new THREE.MeshStandardMaterial({ color: 0x44474f, roughness: 0.5, metalness: 0.4 });
    const feather = new THREE.MeshStandardMaterial({ color: 0x08090c, roughness: 0.42 });

    const world = new THREE.Group(), P = pram(), C = crow();
    const wagon = new THREE.Group();
    wagon.add(new THREE.Mesh(P.metal, metal), new THREE.Mesh(P.cloth, cloth));
    wagon.position.set(-1.75, 0.0, 8.05); wagon.rotation.set(0.05, 0.95, 0.05);
    this.bird = new THREE.Group();
    this.head = new THREE.Mesh(C.head, feather); this.head.position.set(0.128, 0.287, 0);
    this.bird.add(new THREE.Mesh(C.body, feather), this.head);
    this.bird.position.copy(P.perch).y += 0.004; this.bird.rotation.set(0, 0.25, -0.05); this.bird.scale.setScalar(1.12);
    wagon.add(this.bird); world.add(wagon);
    scene.add(world);

    const lens = new THREE.Group();
    this.stalks = [[0.6, -0.36, 0.95, -0.2, 7, 1], [0.8, -0.33, 1.05, -0.34, 5, 2], [0.99, -0.42, 1.2, -0.12, 9, 3], [0.7, -0.45, 0.6, 0.2, 3, 4], [0.93, -0.45, 0.75, 0.12, 4, 7], [-0.98, -0.52, 0.85, 0.12, 9, 5]].map(([x, y, h, tilt, blur, seed]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.25, h).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ map: stalkTexture(seed, blur), color: 0x2b333f, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, fog: false }));
      m.userData = { x, tilt, seed }; m.position.set(x, y - 0.12, -1); m.renderOrder = 10;
      lens.add(m); return m;
    });
    this.sleet = sleet(); lens.add(this.sleet);
    camera.add(lens);
    this.world = world; this.lens = lens;
    // telt niet mee in het doorgerekende licht (tools/bake.mjs) en niet in de spiegelbeelden
    for (const g of [world, lens]) { g.userData.noBake = true; g.traverse((o) => { o.frustumCulled = false; o.userData.noMirror = true; }); }
  }

  // Pas bij het eerste beeld: de lichtinstellingen van het spel blijven tot dan ongemoeid
  _enter() {
    const { scene, camera, renderer, player } = this.engine, L = this.level;
    this.on = true;
    const glow = L.lanternGlow, fl = player.flashlight.shadow;
    this.saved = { fov: camera.fov, near: camera.near, fog: scene.fog.color.clone(), density: scene.fog.density, moon: L.moon.intensity, lantern: L.lanternLight.intensity, lamp: glow.lamp.color.clone(), flash: fl.autoUpdate };
    camera.fov = FOV; camera.updateProjectionMatrix();
    scene.fog.color.copy(MIST); scene.fog.density = 0.026;
    L.sky.material.uniforms.uMist.value.set(MIST.r, MIST.g, MIST.b, 0.92);
    L.moon.intensity = 2.1;
    L.lanternLight.intensity = 0; glow.lamp.color.setRGB(0.02, 0.02, 0.025); glow.halo.visible = glow.cone.visible = glow.dot.visible = false;
    this.win = L.meshes.facNew.material; this.saved.win = [this.win.emissiveIntensity, this.win.roughness]; this.win.emissiveIntensity = 0.04; this.win.roughness = 4; // alleen het raam van de flat brandt, en geen maan in de ruiten ernaast
    fl.autoUpdate = false; // zaklamp is uit: geen schaduw tekenen
    renderer.grainPass.uniforms.uCold.value = 1;
  }

  update(dt) {
    if (!this.on) this._enter();
    const { camera, player } = this.engine, t = (this.t += dt);
    // ademende camera, die een klein beetje met de keuze in het menu meebeweegt
    camera.position.copy(CAM); camera.position.x += Math.sin(t * 0.11) * 0.09; camera.position.y += Math.sin(t * 0.17 + 1) * 0.025;
    camera.up.set(0, 1, 0); camera.lookAt(AIM);
    camera.rotateY(Math.sin(t * 0.13) * 0.006); camera.rotateX(Math.sin(t * 0.21) * 0.004); camera.rotateZ(-0.035 + Math.sin(t * 0.09) * 0.004);
    player.flashlight.intensity = 0;
    const w = window.innerWidth / window.innerHeight / 2.22; // halmen blijven aan de rand, ook op bredere of smallere schermen
    const gust = 0.6 + 0.4 * Math.sin(t * 0.37);
    for (const m of this.stalks) { const u = m.userData; m.position.x = u.x * w; m.rotation.z = u.tilt + gust * (0.05 * Math.sin(t * 1.1 + u.seed) + 0.02 * Math.sin(t * 2.7 + u.seed * 2)); }
    this.sleet.material.uniforms.uT.value = t; this.sleet.material.uniforms.uH.value = window.innerHeight * this.engine.renderer.scale;
    // kraai: rukkerige kopbewegingen
    this.headT -= dt;
    if (this.headT <= 0) { this.headT = 0.7 + Math.random() * 3.2; this.headTo = Math.random() < 0.3 ? -1.1 : (Math.random() - 0.35) * 1.3; this.headTilt = (Math.random() - 0.5) * 0.5; }
    const k = Math.min(1, dt * 16);
    this.head.rotation.y += (this.headTo - this.head.rotation.y) * k; this.head.rotation.x += ((this.headTilt || 0) - this.head.rotation.x) * k;
    this.bird.rotation.z = -0.05 + Math.sin(t * 1.9) * 0.008;
  }

  // Terug naar het beeld van het spel, en alles van het menu opruimen
  dispose() {
    const { scene, camera, renderer, player } = this.engine, L = this.level, s = this.saved;
    if (this.on) {
      camera.fov = s.fov; camera.updateProjectionMatrix();
      scene.fog.color.copy(s.fog); scene.fog.density = s.density;
      L.sky.material.uniforms.uMist.value.set(0, 0, 0, 0);
      L.moon.intensity = s.moon; L.lanternLight.intensity = s.lantern;
      L.lanternGlow.lamp.color.copy(s.lamp); L.lanternGlow.halo.visible = L.lanternGlow.cone.visible = L.lanternGlow.dot.visible = true;
      [this.win.emissiveIntensity, this.win.roughness] = s.win;
      player.flashlight.shadow.autoUpdate = s.flash;
      renderer.grainPass.uniforms.uCold.value = 0;
    }
    for (const g of [this.world, this.lens]) {
      g.removeFromParent();
      g.traverse((o) => { if (!o.geometry) return; o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); });
    }
    this.on = false;
  }
}
