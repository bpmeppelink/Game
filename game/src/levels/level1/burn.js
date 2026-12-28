import * as THREE from 'three';
import { giUniforms } from '../../engine/gi.js';
import { flames, smoke, embers, boom, debris, fireTime, boomTime, HEAT } from '../../engine/fire.js';
import { gunMaterial, gunLights } from '../../weapon/material.js';
import { rounded, plate, hold } from '../../weapon/model.js';
import { canHand, lighterHand } from '../../weapon/poses.js';
import { jerrycan, CAN } from './jerrycan.js';
import { H } from './building.js';

// Het einde: de rode jerrycan van de witte salontafel, de benzine die je uitgiet, de aansteker en het vuur.

const F = H.F1, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TABLE = { x: -6.80, y: F + 0.462, z: -1.42, yaw: 0.35 }; // plek van de jerrycan op de tafel

// ---- natte benzine op de vloer: één vlak over de hele woning, met een plaatje waar het nat is ----
const AREA = { x: -8.8, z: -8.8, w: 8.2, d: 9.6 }, CELL = 0.02;
class Spill {
  constructor(level, scene) {
    this.w = Math.round(AREA.w / CELL); this.h = Math.round(AREA.d / CELL); this.data = new Uint8Array(this.w * this.h);
    const t = this.map = new THREE.DataTexture(this.data, this.w, this.h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    const m = this.material = new THREE.MeshStandardMaterial({ color: 0x120b05, roughness: 0.06, transparent: true, opacity: 0.66, depthWrite: false, envMap: level.env, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -2 });
    m.userData.mirror = m.userData.live = true;
    m.userData.extra = { key: 'benzine', patch: (sh) => {
      sh.uniforms.tWet = { value: t }; sh.uniforms.uArea = { value: new THREE.Vector4(AREA.x, AREA.z, 1 / AREA.w, 1 / AREA.d) };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tWet; uniform vec4 uArea; float wetAt( vec2 p ) { return texture2D( tWet, ( p - uArea.xy ) * uArea.zw ).r; }')
        .replace('#include <alphamap_fragment>', `float wetN = ( texture2D( uNoise, vGiPos.xz * 0.83 ).r - 0.5 ) * 0.55 + ( texture2D( uNoise, vGiPos.xz * 2.9 ).g - 0.5 ) * 0.22;
          float wet = wetAt( vGiPos.xz ) + wetN * 0.8; if ( wet < 0.3 ) discard; float rim = smoothstep( 0.3, 0.42, wet ); diffuseColor.a *= 0.45 + 0.55 * rim;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 e = vec2( 0.03, 0.0 ); vec2 g = vec2( wetAt( vGiPos.xz + e.xy ) - wetAt( vGiPos.xz - e.xy ), wetAt( vGiPos.xz + e.yx ) - wetAt( vGiPos.xz - e.yx ) ) * ( 1.0 - rim * 0.8 ) * 0.5;
            vec2 q = ( texture2D( uNoise, vGiPos.xz * 1.3 + uGiTime * 0.01 ).rg - 0.5 ) * 0.03; normal = normalize( normal + ( viewMatrix * vec4( -g.x + q.x, 0.0, -g.y + q.y, 0.0 ) ).xyz ); }`);
    } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(AREA.w, AREA.d).rotateX(-Math.PI / 2).translate(AREA.x + AREA.w / 2, F + 0.012, AREA.z + AREA.d / 2), m);
    this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.renderOrder = 1; Object.assign(this.mesh.userData, { live: true, noBake: true, noHit: true, noMirror: true });
    scene.add(this.mesh);
  }
  pour(x, z, r = 0.12) {
    const { w, h, data } = this, cx = (x - AREA.x) / CELL, cz = (z - AREA.z) / CELL, R = r * 1.7 / CELL;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(h - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(w - 1, cx + R); i++) {
      const d = Math.hypot(i - cx, j - cz) / R; if (d < 1) data[j * w + i] = Math.max(data[j * w + i], 255 * (1 - d * d) ** 1.2);
    }
    this.map.needsUpdate = true; this.mesh.visible = true;
  }
}

// ---- de straal uit de tuit: een buisje dat de boog van het vallende vocht volgt ----
class Stream {
  constructor(scene) {
    const N = 26, S = 8; this.N = N; this.S = S; this.t = 0;
    const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * S * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * S * 3), 3));
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); }
    g.setIndex(idx);
    this.material = new THREE.MeshStandardMaterial({ color: 0x9a7434, roughness: 0.05, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.2 }); this.material.userData.live = true;
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2; Object.assign(this.mesh.userData, { live: true, noBake: true, noHit: true, noMirror: true }); scene.add(this.mesh);
    // spetters waar de straal de vloer raakt
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), this.material, 40); this.drops.frustumCulled = false; this.drops.visible = false; Object.assign(this.drops.userData, { live: true, noBake: true, noHit: true, noMirror: true }); scene.add(this.drops);
  }
  // from: opening van de tuit, v: snelheid waarmee het eruit komt. Geeft de plek op de vloer terug
  update(dt, from, v, on) {
    this.mesh.visible = this.drops.visible = on; if (!on) return null; this.t += dt;
    const g = 9.8, T = (v.y + Math.sqrt(v.y * v.y + 2 * g * Math.max(0.05, from.y - F - 0.012))) / g, P = this.mesh.geometry.attributes.position, Q = this.mesh.geometry.attributes.normal, p = V(), d = V(), a = V(), b = V();
    const at = (t) => p.set(from.x + v.x * t, from.y + v.y * t - g * t * t / 2, from.z + v.z * t);
    for (let i = 0; i < this.N; i++) {
      const k = i / (this.N - 1), t = k * T; at(t); d.set(v.x, v.y - g * t, v.z).normalize(); a.set(d.z, 0, -d.x).normalize(); b.crossVectors(d, a);
      const w = this.t * 30, r = (0.0098 * (1 - 0.4 * k)) * (1 + 0.28 * Math.sin(k * 17 - w) * k + 0.2 * Math.sin(k * 41 - w * 1.7) * k), tw = k * 5; p.addScaledVector(a, 0.008 * k * Math.sin(k * 11 - w * 0.6));
      for (let q = 0; q < this.S; q++) { const c = q / this.S * 6.2832, x = Math.cos(c) * (1 + 0.5 * Math.cos(tw)), y = Math.sin(c) * (1 - 0.4 * Math.cos(tw)), o = i * this.S + q; P.setXYZ(o, p.x + (a.x * x + b.x * y) * r, p.y + (a.y * x + b.y * y) * r, p.z + (a.z * x + b.z * y) * r); Q.setXYZ(o, a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); }
    }
    P.needsUpdate = Q.needsUpdate = true; const end = at(T).clone(), m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) { const l = 0.22 + (i * 7 % 10) * 0.012, t = ((this.t + i * 0.137) % l) / l * l, c = i * 2.4 + Math.floor((this.t + i * 0.137) / l), s = 0.35 + (i * 13 % 7) * 0.09, r = 0.0022 + (i * 5 % 6) * 0.0007; m.makeScale(r, r * 1.6, r).setPosition(end.x + Math.cos(c) * s * t, F + 0.012 + Math.max(0, 1.05 * t - 4.9 * t * t), end.z + Math.sin(c) * s * t); this.drops.setMatrixAt(i, m); }
    this.drops.instanceMatrix.needsUpdate = true; return end;
  }
}

// ---- aansteker: stalen klapaansteker met open deksel ----
function lighter(M) {
  const g = new THREE.Group(), add = (geo, m) => { geo.deleteAttribute('color'); const o = hold(new THREE.Mesh(geo, m)); g.add(o); return o; }, w = 0.019, sq = (y0, y1, x0 = -w, x1 = w) => rounded([[x0, y0, 0.002], [x1, y0, 0.002], [x1, y1, 0.0008], [x0, y1, 0.0008]]);
  const steel = M.lighter ||= gunMaterial({ color: 0xc6cad2, map: M.steel.map, roughnessMap: M.steel.roughnessMap, roughness: 0.34, metalness: 0.72, envMap: M.metal.envMap }), dark = M.lighterIn ||= gunMaterial({ color: 0xb4b4b4, roughness: 0.4, metalness: 0.65, envMap: M.metal.envMap });
  add(plate(sq(-0.02, 0.019), -0.0062, 0.0062, 0.0018, { wear: 0 }), steel);
  const lid = add(plate(sq(0, 0.0185, 0, 2 * w), -0.0062, 0.0062, 0.0018, { wear: 0 }), steel); lid.position.set(-w - 0.0005, 0.0195, 0); lid.rotation.z = 2.5;
  add(plate(sq(0.018, 0.0225, -w + 0.002, w - 0.002), -0.005, 0.005, 0.0006, { wear: 0 }), dark);
  add(plate(sq(0.021, 0.0395, -0.0105, 0.0085), -0.0047, 0.0047, 0.0012, { wear: 0 }), dark); // schoorsteentje met gaatjes
  for (const [x, y] of [[-0.0072, 0.0365], [-0.0010, 0.0368], [0.0052, 0.0365], [-0.0041, 0.0330], [0.0021, 0.0330], [-0.0072, 0.0295], [-0.0010, 0.0292], [0.0052, 0.0295], [-0.0041, 0.0258], [0.0021, 0.0258]]) add(new THREE.CylinderGeometry(0.00135, 0.00135, 0.0004, 14).rotateX(Math.PI / 2).translate(x, y, 0.0048), M.lighterHole ||= gunMaterial({ color: 0x050505, roughness: 0.9, metalness: 0 }));
  const cam = add(plate(rounded([[-0.0185, 0.0215, 0.001], [-0.0115, 0.0215, 0.001], [-0.0115, 0.0275, 0.001], [-0.0150, 0.0285, 0.0015], [-0.0190, 0.0245, 0.001]]), -0.0012, 0.0012, 0.0004, { wear: 0 }), steel); cam.position.z = 0.0012; // nokje waar de deksel op klikt
  add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0052, 28).rotateX(Math.PI / 2).translate(0.0135, 0.0315, 0), M.dark); // wieltje
  add(new THREE.CylinderGeometry(0.0046, 0.0046, 0.0066, 24).rotateX(Math.PI / 2).translate(0.0135, 0.0315, 0), dark); add(new THREE.CylinderGeometry(0.0017, 0.0017, 0.0078, 14).rotateX(Math.PI / 2).translate(0.0135, 0.0315, 0), steel);
  add(new THREE.CylinderGeometry(0.0014, 0.0014, 0.012, 8).translate(0, 0.034, 0), M.dark); // lont
  // vlam: druppelvorm, onderaan blauw, binnenin donkerder rond de lont
  const flame = hold(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: giUniforms.uGiTime, uNoise: giUniforms.uNoise },
    vertexShader: `varying vec2 vQ; uniform float uT; void main() { vQ = vec2( position.x * 2.0, position.y + 0.5 ); vec4 c = modelViewMatrix * vec4( -0.001, 0.0375, 0.0, 1.0 ); vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz + vec3( 0.0, 0.25, 0.0 ) ); c.xy += vec2( up.y, -up.x ) * position.x * 0.038 + up.xy * vQ.y * 0.074;
      gl_Position = projectionMatrix * c; gl_Position.z = ( gl_Position.z + gl_Position.w ) * 0.06 - gl_Position.w; }`,
    fragmentShader: `varying vec2 vQ; uniform float uT; uniform sampler2D uNoise; ${HEAT} void main() {
      float y = vQ.y, x = vQ.x + ( texture2D( uNoise, vec2( 0.3, y * 0.18 - uT * 0.35 ) ).r - 0.5 ) * 0.9 * y * y + sin( uT * 9.0 + y * 4.0 ) * 0.05 * y;
      float w = 0.62 * pow( max( y, 0.0 ), 0.42 ) * pow( max( 1.0 - y, 0.0 ), 0.72 ) * 1.25, d = 1.0 - abs( x ) / max( w, 1e-3 ); if ( d <= 0.0 ) discard;
      float s = smoothstep( 0.0, 0.32, d ), low = smoothstep( 0.42, 0.10, y ); // brede witgele kolom, blauwpaars aan de voet en langs de zijkanten
      vec3 c = heat( clamp( s * ( 0.80 + 0.35 * smoothstep( 0.15, 0.4, y ) - 0.25 * smoothstep( 0.8, 1.0, y ) ), 0.0, 1.0 ) );
      vec3 blue = mix( vec3( 0.10, 0.12, 0.95 ), vec3( 0.42, 0.22, 0.75 ), smoothstep( 0.1, 0.4, y ) ) * ( 0.35 + 0.65 * smoothstep( 0.5, 0.0, d ) );
      c = mix( c, blue, max( low * ( 1.0 - 0.45 * smoothstep( 0.5, 0.9, d ) * smoothstep( 0.05, 0.3, y ) ), smoothstep( 0.32, 0.05, d ) * smoothstep( 0.7, 0.3, y ) ) ); float a = smoothstep( 0.0, 0.25, d ) * smoothstep( 0.0, 0.08, y ) * ( 1.0 - 0.45 * low );
      gl_FragColor = vec4( c * a * 1.9, a * 0.7 ); }`,
  }))); flame.renderOrder = 6; g.add(flame); g.flame = flame;
  return g;
}

// ---- waar het huis brandt: [x, z, y boven de vloer, hoogte, vanaf wanneer (s), laag?] ----
const INSIDE = [
  [-5.95, -0.95, 0.42, 1.5, 3.2], [-6.05, -1.25, 0.05, 1.1, 2.6, 1], [-6.75, -1.5, 0.46, 1.0, 4.5, 1], [-7.05, -1.95, 0.46, 1.2, 5], [-5.3, -0.42, 0.1, 2.4, 6], [-5.35, -0.5, 1.0, 2.0, 7], [-8.3, 0.1, 0.1, 2.5, 8], [-7.9, 0.1, 0.8, 1.9, 9],
  [-8.1, -0.9, 0.45, 1.5, 7], [-8.0, -1.8, 0.45, 1.7, 8], [-8.05, -2.5, 0.45, 1.5, 9], [-5.3, -1.2, 0.6, 1.4, 7], [-5.3, -2.2, 0.6, 1.6, 8], [-6.0, -3.0, 0.4, 1.5, 6], [-6.9, 0.1, 0.1, 2.2, 9], [-6.3, 0.05, 0.1, 2.2, 10], [-7.4, -3.4, 0.02, 1.6, 9], [-8.1, -4.0, 0.1, 1.9, 11],
];
// ramen aan de straatkant: [x0, z0, x1, z1, onderkant, bovenkant, vanaf wanneer]
const PANES = [[-8.25, 0.64, -6.05, 0.64, H.sill1, H.head1, 8], [-6.05, 0.64, -5.4, 0, H.sill1, H.head1, 8], [-3.3, 0, -1.9, 0, H.sill1, H.head1, 14], [-8.25, 0.64, -6.05, 0.64, H.sill2, H.head2, 17], [-6.05, 0.64, -5.4, 0, H.sill2, H.head2, 17], [-3.3, 0, -1.9, 0, H.sill2, H.head2, 21]];

// gloed van een uitslaande kamer achter het raam
function panes() {
  const pos = [], uv = [], at = [], idx = [];
  PANES.forEach(([x0, z0, x1, z1, y0, y1, t], n) => {
    const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, o = -0.132;
    for (const [x, z, y] of [[x0, z0, y0], [x1, z1, y0], [x1, z1, y1], [x0, z0, y1]]) { pos.push(x + nx * o, y, z + nz * o); at.push(t); }
    uv.push(n * 3.7, 0, n * 3.7 + l, 0, n * 3.7 + l, 1, n * 3.7, 1); const i = n * 4; idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uNoise: giUniforms.uNoise, uT: giUniforms.uGiTime, uAge: fireTime },
    vertexShader: 'attribute float at; varying vec2 vQ; varying float vK; uniform float uAge; void main() { vQ = uv; vK = smoothstep( 0.0, 5.0, uAge - at ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uT; varying vec2 vQ; varying float vK; ${HEAT} void main() {
      float n = texture2D( uNoise, vec2( vQ.x * 0.16, vQ.y * 0.2 - uT * 0.16 ) ).r * 0.6 + texture2D( uNoise, vec2( vQ.x * 0.42 + 0.3, vQ.y * 0.45 - uT * 0.36 ) ).g * 0.4;
      float h = smoothstep( 0.25, 0.62, n + 0.2 * ( 1.0 - vQ.y ) ) * 0.42 + 0.58; gl_FragColor = vec4( heat( h ) * 0.85 * vK, vK * 0.94 ); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; Object.assign(m.userData, { live: true, noBake: true, noHit: true }); return m;
}

export class Burn {
  constructor(level, scene) {
    this.level = level; this.scene = scene; const { camera } = level.engine, M = level.weapon.M;
    // op de tafel
    const can = this.can = jerrycan((o) => new THREE.MeshStandardMaterial(o), level.env); can.position.set(TABLE.x, TABLE.y, TABLE.z); can.rotation.y = TABLE.yaw; can.traverse((o) => { o.userData.noHit = true; });
    for (const m of can.materials) { m.userData.live = true; level.apt.materials.add(m); }
    scene.add(can);
    this.spill = new Spill(level, scene); level.apt.materials.add(this.spill.material);
    this.stream = new Stream(scene); this.stream.material.envMap = level.env; level.apt.materials.add(this.stream.material);
    // in je handen
    const rig = this.rig = new THREE.Group(); rig.rotation.order = 'YXZ'; const held = this.held = jerrycan((o) => gunMaterial(o), level.env); held.traverse((o) => { if (o.isMesh) { hold(o); o.castShadow = false; } }); rig.add(held);
    this.hand = canHand(M); rig.add(this.hand); camera.add(rig); rig.visible = false;
    const lr = this.lightRig = new THREE.Group(); lr.rotation.order = 'YXZ'; this.lighter = lighter(M); this.lightHand = lighterHand(M); lr.add(this.lighter, this.lightHand); camera.add(lr); lr.visible = false;
    for (const m of [...held.materials, M.lighter, M.lighterIn]) (level.weapon.extraMats ||= []).push(m);
    this.trail = []; this.lit = false;
    const rnd = (() => { let r = 3; return () => (r = (r * 16807) % 2147483647) / 2147483647; })(), out = [], sm = [], em = [];
    for (const [x0, z0, x1, z1, y0, y1, t] of PANES) {
      const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, n = Math.max(2, Math.round(l / 0.42));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, d = rnd();
        if (i % 3 === 1) out.push({ x: x + nx * 0.01, y: y0 + 0.04, z: z + nz * 0.01, s: 1.9 + d * 0.9, at: t + 2 + d * 3, lean: [nx * 0.12, nz * 0.12], push: 0 });
        out.push({ x: x + nx * 0.06, y: y1 - 0.55 - d * 0.35, z: z + nz * 0.06, s: 2.6 + rnd() * 1.8, at: t + 4 + d * 4, lean: [nx * 0.16 + 0.05, nz * 0.16], push: 0.02 });
      }
      sm.push({ x: (x0 + x1) / 2 + nx * 0.4, y: y1 + 0.3, z: (z0 + z1) / 2 + nz * 0.4, n: 16, s: 1.8, rise: 1.7, life: 6.5, drift: [0.35, 0.16], wide: l * 0.8, at: t + 2 });
      em.push({ x: (x0 + x1) / 2, y: y1 - 0.4, z: (z0 + z1) / 2 + 0.4, n: 60, wide: l, deep: 0.7, rise: 1.9, life: 4.5, drift: [0.35, 0.3], at: t + 3 });
    }
    for (let i = 0; i < 13; i++) out.push({ x: -8.5 + i * 0.6 + rnd() * 0.3, y: H.EAVE - 0.05, z: (i < 6 ? 0.45 : -0.15) + rnd() * 0.1, s: 4.4 + rnd() * 3.2, at: 23 + rnd() * 4, lean: [0.07, 0], push: 0.05 });
    sm.push({ x: -5.5, y: H.EAVE + 1.2, z: -1, n: 40, s: 4.4, rise: 1.8, life: 8, drift: [0.6, 0], wide: 7, deep: 2, at: 22, glow: 1 });
    this.street = [panes(), flames(out), smoke(sm), embers(em, { size: 0.018 }),
      boom([{ x: -6.7, y: H.head1 + 2.0, z: 1.6, s: 14, at: 0 }, { x: -3.4, y: H.head2 + 0.6, z: 1.2, s: 12, at: 1.95, flip: 1 }]), debris([{ x: -6.9, y: H.head1 - 0.6, z: 0.8, n: 170, v: 9, dir: [0.1, 0.7, 0.8] }, { x: -2.6, y: H.head1 - 0.6, z: 0.4, n: 70, v: 7, dir: [0.2, 0.6, 0.8] }])];
    this.home = [flames(INSIDE.map(([x, z, y, s, at, low]) => ({ x, y: F + y, z, s, at, low }))), embers([{ x: -6.6, y: F + 0.3, z: -1.6, n: 150, wide: 2.8, rise: 1.0, life: 2.6, at: 1 }], { size: 0.007 }), smoke([{ x: -6.7, y: F + 1.75, z: -1.7, n: 14, s: 1.1, rise: 0.09, life: 7, drift: [0.05, -0.12], wide: 2.6, deep: 2.6, at: 2.5, glow: 0.9 }], { density: 0.6 })];
    for (const o of [...this.street, ...this.home]) { o.visible = false; scene.add(o); }
  }

  // stand van de jerrycan in beeld: plaats, draaiing (YXZ) en waar de elleboog hangt
  pose(p, r, elbow) { const { camera } = this.level.engine; this.rig.position.set(...p); this.rig.rotation.set(...r); camera.updateMatrixWorld(true); this.hand.aim(camera.localToWorld(V(...elbow))); }
  poseLighter(p, r, elbow) { const { camera } = this.level.engine; this.lightRig.position.set(...p); this.lightRig.rotation.set(...r); camera.updateMatrixWorld(true); this.lightHand.aim(camera.localToWorld(V(...elbow))); }
  // trail: punten [x, z] waar benzine ligt, vanaf de plek waar je hem aansteekt. Het vuur rent erlangs.
  ignite(trail) {
    let run = 0; let r = 21; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const list = trail.map(([x, z], i) => { if (i) run += Math.hypot(x - trail[i - 1][0], z - trail[i - 1][1]); return { x: x + (R() - 0.5) * 0.12, y: F + 0.005, z: z + (R() - 0.5) * 0.12, s: 1.0 + R() * 1.0, at: run / 1.6, low: R() < 0.65 }; });
    this.path = flames(list); this.scene.add(this.path); this.home.push(this.path); this.lit = true; fireTime.value = 0; this.center = trail[Math.floor(trail.length / 2)];
  }

  blow() { boomTime.value = 0; } // de ontploffing, te zien vanaf de straat

  // Na al het andere licht van dit beeld: het vuur neemt de lampen over (geen extra lampen, dat kost te veel)
  update(dt) {
    if (!this.lit) return; if (boomTime.value >= 0) boomTime.value += dt; const l = this.level, t = fireTime.value += dt, out = l._zone === 'out', T = l.time, fl = 0.84 + 0.09 * Math.sin(T * 11.3) + 0.07 * Math.sin(T * 17.9 + 1.3) + 0.06 * Math.sin(T * 29.1), S = THREE.MathUtils.smoothstep;
    for (const o of this.street) o.visible = out || t > 8; for (const o of this.home) o.visible = !out || t > 4;
    const k = S(t, 0.1, 3) * 0.5 + S(t, 4, 14) * 0.5, big = S(t, 6, 24);
    giUniforms.uGiFlicker.value.setRGB(1, 0.34, 0.075).multiplyScalar(fl * (0.9 * k + 2.6 * big)); // de weerkaatsing van de lamp bij het raam, nu van het vuur
    l.roomLight.color.setRGB(1, 0.45, 0.14); l.roomLight.intensity = 9 * k * fl;
    if (out) { l.bounce.position.set(-6.2 + Math.sin(T * 7) * 0.08, 5.9 + Math.sin(T * 9) * 0.08, 3.1); l.bounce.color.setRGB(1, 0.5, 0.14); l.bounce.intensity = (150 * big * fl + (boomTime.value >= 0 ? 700 * (Math.exp(-boomTime.value * 2.4) + (boomTime.value > 1.95 ? Math.exp((1.95 - boomTime.value) * 2.4) : 0)) : 0)); l.bounce.distance = 22; }
    else { l.bounce.position.set(this.center[0] + Math.sin(T * 9) * 0.03, F + 0.75 + Math.sin(T * 13) * 0.04, this.center[1] + Math.cos(T * 7) * 0.03); l.bounce.color.setRGB(1, 0.42, 0.11); l.bounce.intensity = 11 * k * fl; l.bounce.distance = 9; }
  }

  // Licht op je handen zolang je de jerrycan of aansteker vasthebt: weerkaatsing uit de kamer, of het vuur zelf
  light(dir, r, g, b) { gunLights.uGunDir.value[2].set(...dir).normalize(); gunLights.uGunCol.value[2].setRGB(r, g, b); }
  mouth() { return this.rig.localToWorld(V(0.142, 0.3465, 0)); }
}
