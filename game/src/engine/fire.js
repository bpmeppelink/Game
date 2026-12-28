import * as THREE from 'three';
import { giUniforms } from './gi.js';

// Vuur. De vlammen zijn een kort filmpje van een doorgerekende benzinebrand (tools/fire), dat op rechtopstaande
// plaatjes wordt afgespeeld. Elk plaatje heeft een eigen beginmoment, maat en spiegeling, dus je ziet geen herhaling.
// Per groep vlammen, rook of vonken is het één tekenopdracht.

const COLS = 14, ROWS = 8, FRAMES = 56, FPS = 24; // twee filmpjes onder elkaar: hoog (0) en laag en breed (1)
let sheet = null, blast = null;
export async function loadFire() {
  const get = async (name) => { const t = await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'ending/' + name); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t; };
  [sheet, blast] = await Promise.all([get('vlam.webp'), get('knal.webp')]);
}

const quad = (list, extra) => {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), n = list.length;
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  for (const [name, size, fn] of extra) { const a = new Float32Array(n * size); list.forEach((e, i) => { const v = fn(e, i); for (let k = 0; k < size; k++) a[i * size + k] = size === 1 ? v : v[k]; }); g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size)); }
  return g;
};
const show = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.noHit = o.userData.noBake = o.userData.live = o.userData.noMirror = true; return o; };
const PREMUL = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export const fireTime = { value: 0 }; // seconden sinds het aansteken

// Kleur van gloeiend roet: dun is dieprood, dik is geel. h = 0..1. Het negatieve blauw is expres: de beeldbewerking
// (AgX) maakt felle kleuren bleek, en zonder dit wordt vuur zalmroze.
export const HEAT = /* glsl */ `
vec3 heat( float h ) {
  vec3 c = mix( vec3( 0.07, 0.004, 0.0 ), vec3( 0.55, 0.075, -0.03 ), smoothstep( 0.0, 0.30, h ) );
  c = mix( c, vec3( 1.5, 0.35, -0.22 ), smoothstep( 0.22, 0.62, h ) );
  return mix( c, vec3( 4.0, 1.6, -0.55 ), smoothstep( 0.55, 1.0, h ) );
}`;

// list: { x, y, z, s: hoogte van het plaatje (m), at: wanneer hij aangaat (s), low: laag en breed, lean: [x, z] scheef, push: naar de kijker toe }
export function flames(list, { gain = 1 } = {}) {
  let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const g = quad(list, [['spot', 4, (e) => [e.x, e.y, e.z, e.s]], ['info', 4, (e) => [e.at || 0, R() * FRAMES, e.low ? 1 : 0, (R() < 0.5 ? -1 : 1) * (0.9 + R() * 0.25)]], ['lean', 3, (e) => [...(e.lean || [0, 0]), e.push ?? 0.1]]]);
  return show(g, new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { tFire: { value: sheet }, uT: giUniforms.uGiTime, uAge: fireTime, uGain: { value: gain } },
    vertexShader: /* glsl */ `attribute vec4 spot, info; attribute vec3 lean; uniform float uT, uAge; varying vec2 vQ; varying vec4 vF; varying float vK;
      void main() {
        float a = uAge - info.x, k = a < 0.0 ? 0.0 : 1.0 - exp( -a * 1.9 ), h = spot.w * ( 0.25 + 0.75 * k ), f = fract( ( uT * ${FPS}.0 * ( 0.92 + 0.16 * fract( info.y * 7.1 ) ) + info.y ) / ${FRAMES}.0 ) * ${FRAMES}.0;
        vec3 d = cameraPosition - spot.xyz; vec2 dn = normalize( d.xz + 1e-4 ); vec3 side = vec3( dn.y, 0.0, -dn.x );
        float up = position.y + 0.5; vec3 rise = normalize( vec3( 0.0, 1.0, 0.0 ) + vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ) * 0.45 ); // van bovenaf gezien wat naar je toe gekanteld
        vec3 p = spot.xyz + side * position.x * h * 0.6 * abs( info.w ) + vec3( lean.x, 0.0, lean.y ) * up * up * h + rise * up * h + vec3( dn.x, 0.0, dn.y ) * lean.z;
        vQ = vec2( info.w < 0.0 ? 0.5 - position.x : position.x + 0.5, up ); vF = vec4( floor( f ), mod( floor( f ) + 1.0, ${FRAMES}.0 ), fract( f ), info.z ); vK = k;
        gl_Position = k > 0.0 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 0.0, 0.0, -2.0, 1.0 );
      }`,
    fragmentShader: /* glsl */ `uniform sampler2D tFire; uniform float uGain; varying vec2 vQ; varying vec4 vF; varying float vK; ${HEAT}
      float cell( float n ) { n = floor( n + 0.5 ) + floor( vF.w + 0.5 ) * ${FRAMES}.0; vec2 q = vec2( vQ.x, 1.0 - vQ.y ) * vec2( 142.0, 254.0 ) + 1.0; vec2 c = vec2( mod( n, ${COLS}.0 ), floor( n / ${COLS}.0 ) );
        return texture2D( tFire, ( c * vec2( 144.0, 256.0 ) + q ) / vec2( 2016.0, 2048.0 ) ).g; }
      void main() {
        float h = mix( cell( vF.x ), cell( vF.y ), smoothstep( 0.0, 1.0, vF.z ) ); h = max( 0.0, h - 0.015 );
        h *= smoothstep( 0.0, 0.10 + 0.05 * sin( vQ.x * 19.0 + vF.x * 0.7 ), vQ.y - 0.015 - 0.16 * pow( abs( vQ.x - 0.5 ) * 2.0, 2.0 ) ); // ronde voet, geen rechte streep
        float a = smoothstep( 0.0, 0.42, h ); h = h * h * ( 1.6 - 0.6 * h ); // meer verschil tussen de kern en de randen
        vec3 c = heat( h ) * a;
        c += vec3( 0.01, 0.03, 0.16 ) * smoothstep( 0.05, 0.0, vQ.y ) * smoothstep( 0.02, 0.3, h ); // blauw aan de voet
        gl_FragColor = vec4( c * uGain * vK, a * 0.6 * vK );
      }`,
  }), 4);
}

// Rookwolken die opstijgen, uitdijen en onderaan door het vuur verlicht worden.
// list: { x, y, z, n: aantal, s: maat, rise: m/s, life: s, drift: [x, z], at, dark }
export function smoke(list, { order = 3, density = 0.92, glow = 1 } = {}) {
  let r = 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, all = [];
  for (const e of list) for (let i = 0; i < e.n; i++) all.push({ ...e, k: (i + R() * 0.6) / e.n });
  const g = quad(all, [['spot', 4, (e) => [e.x + (R() - 0.5) * (e.wide || 0.3), e.y, e.z + (R() - 0.5) * (e.deep ?? 0.2), e.s * (0.8 + R() * 0.5)]], ['info', 4, (e) => [e.at || 0, e.k, R(), e.life]], ['flow', 4, (e) => [(e.drift?.[0] || 0) + (R() - 0.5) * 0.25, e.rise * (0.85 + R() * 0.3), (e.drift?.[1] || 0) + (R() - 0.5) * 0.2, e.glow ?? 1]]]);
  return show(g, new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { uNoise: giUniforms.uNoise, uT: giUniforms.uGiTime, uAge: fireTime, uD: { value: density }, uG: { value: glow } },
    vertexShader: /* glsl */ `attribute vec4 spot, info, flow; uniform float uT, uAge; varying vec2 vQ; varying vec4 vS;
      void main() {
        float t = fract( uT / info.w + info.y ), age = t * info.w, on = smoothstep( 0.0, 2.0, uAge - info.x - age );
        vec3 p = spot.xyz + flow.xyz * age * vec3( 0.4 + t, 1.0, 0.4 + t ); float s = spot.w * ( 0.35 + 1.9 * pow( t, 0.7 ) ), a = info.z * 6.283 + ( info.z - 0.5 ) * age * 0.5;
        vec2 q = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * position.xy * s;
        vQ = position.xy * 2.0; vS = vec4( t, info.z, on * smoothstep( 0.0, 0.10, t ) * pow( 1.0 - t, 1.3 ), flow.w );
        vec4 v = viewMatrix * vec4( p, 1.0 ); v.xy += q; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform float uT, uD, uG; varying vec2 vQ; varying vec4 vS;
      float n( vec2 p ) { return texture2D( uNoise, p ).r * 0.55 + texture2D( uNoise, p * 2.3 + 0.31 ).g * 0.3 + texture2D( uNoise, p * 5.1 + 0.7 ).b * 0.15; }
      void main() {
        float r = length( vQ ); if ( r > 1.0 ) discard;
        vec2 p = vQ * 0.17 + vS.y * vec2( 7.3, 3.1 ) + vec2( 0.0, -vS.x * 0.12 );
        float f = n( p ), d = 1.0 - r + ( f - 0.5 ) * 1.9 * smoothstep( 0.0, 0.35, r ); d = smoothstep( 0.05, 0.75, d ) * smoothstep( 1.0, 0.7, r );
        float e = n( p + vec2( 0.012, 0.018 ) ), lit = clamp( 0.5 + ( f - e ) * 5.0, 0.0, 1.0 ); // bollen: de ene kant vangt meer licht
        float a = d * vS.z * uD;
        vec3 c = vec3( 0.012, 0.0115, 0.012 ) + vec3( 0.045, 0.04, 0.04 ) * lit * smoothstep( 0.1, 0.7, vS.x );
        c += mix( vec3( 0.42, 0.045, -0.02 ), vec3( 1.5, 0.42, -0.10 ), smoothstep( 0.45, 0.8, n( p * 1.7 + 0.2 ) + 0.25 * ( 1.0 - vS.x * 2.0 ) ) ) * exp( -vS.x * 3.6 ) * ( 0.2 + 0.9 * ( 1.0 - lit ) ) * vS.w * uG;
        gl_FragColor = vec4( c * a, a );
      }`,
  }), order);
}

// Vonken die met de hitte mee omhoog dwarrelen. list: { x, y, z, n, wide, rise, life, drift, at }
export function embers(list, { size = 0.012 } = {}) {
  let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, all = [];
  for (const e of list) for (let i = 0; i < e.n; i++) all.push(e);
  const g = quad(all, [['spot', 3, (e) => [e.x + (R() - 0.5) * (e.wide || 0.5), e.y, e.z + (R() - 0.5) * (e.deep ?? e.wide ?? 0.5)]], ['info', 4, (e) => [e.at || 0, R(), R(), e.life * (0.6 + R() * 0.7)]], ['flow', 3, (e) => [(e.drift?.[0] || 0) + (R() - 0.5) * 0.5, e.rise * (0.6 + R() * 0.8), (e.drift?.[1] || 0) + (R() - 0.5) * 0.5]]]);
  return show(g, new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { uT: giUniforms.uGiTime, uAge: fireTime, uS: { value: size } },
    vertexShader: /* glsl */ `attribute vec3 spot, flow; attribute vec4 info; uniform float uT, uAge, uS; varying vec2 vQ; varying float vA;
      vec3 at( float t ) { float a = info.z * 40.0; return spot + flow * t + vec3( sin( t * 3.1 + a ) + 0.5 * sin( t * 7.3 + a * 2.0 ), 0.0, cos( t * 2.7 + a ) ) * 0.09 * t; }
      void main() {
        float t = fract( uT / info.w + info.y ) * info.w, u = t / info.w;
        vec4 a = viewMatrix * vec4( at( t ), 1.0 ), b = viewMatrix * vec4( at( t + 0.025 ), 1.0 ); vec2 e = b.xy - a.xy; float l = length( e ); vec2 y = l > 1e-5 ? e / l : vec2( 0.0, 1.0 ), x = vec2( y.y, -y.x );
        float s = max( uS * ( 0.5 + info.z ), -a.z * 0.0011 ); // ver weg nooit kleiner dan een beeldpunt
        a.xy += x * position.x * s + y * position.y * ( s + l * 2.6 ); vQ = position.xy * 2.0;
        vA = uAge < info.x + t ? 0.0 : ( 1.0 - u * u ) * smoothstep( 0.0, 0.05, u ) * ( 0.6 + 0.4 * sin( uT * 23.0 + info.z * 90.0 ) ) * min( 1.0, uS * ( 0.5 + info.z ) / s * 1.5 );
        gl_Position = vA > 0.0 ? projectionMatrix * a : vec4( 0.0, 0.0, -2.0, 1.0 );
      }`,
    fragmentShader: `varying vec2 vQ; varying float vA; void main() { float d = 1.0 - length( vQ ); if ( d < 0.0 ) discard; gl_FragColor = vec4( mix( vec3( 3.0, 0.5, 0.04 ), vec3( 8.0, 3.2, 0.7 ), d * vA ) * smoothstep( 0.0, 0.6, d ) * vA, 0.0 ); }`,
  }), 5);
}

export const boomTime = { value: -1 }; // seconden sinds de ontploffing; onder nul is er niets te zien

// Vuurbal: ook een doorgerekend filmpje (tools/fire/knal.py), dat één keer speelt. list: { x, y, z, s: hoogte (m), at, flip }
export function boom(list, { fps = 13 } = {}) {
  const g = quad(list, [['spot', 4, (e) => [e.x, e.y, e.z, e.s]], ['info', 2, (e) => [e.at || 0, e.flip ? -1 : 1]]]);
  return show(g, new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { tBlast: { value: blast }, uBoom: boomTime },
    vertexShader: /* glsl */ `attribute vec4 spot; attribute vec2 info; uniform float uBoom; varying vec2 vQ; varying float vF;
      void main() { vec2 dn = normalize( ( cameraPosition - spot.xyz ).xz + 1e-4 ); vF = ( uBoom - info.x ) * ${fps.toFixed(1)}; vQ = vec2( position.x * info.y + 0.5, position.y + 0.5 );
        vec3 p = spot.xyz + vec3( dn.y, 0.0, -dn.x ) * position.x * spot.w * 0.714 + vec3( 0.0, position.y * spot.w, 0.0 );
        gl_Position = vF > 0.0 && vF < 27.0 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 0.0, 0.0, -2.0, 1.0 ); }`,
    fragmentShader: /* glsl */ `uniform sampler2D tBlast; varying vec2 vQ; varying float vF; ${HEAT}
      float cell( float n ) { vec2 q = vec2( vQ.x, 1.0 - vQ.y ) * 254.0 + 1.0; return texture2D( tBlast, ( vec2( mod( n, 8.0 ), floor( n / 8.0 ) ) * 256.0 + q ) / 2048.0 ).g; }
      void main() { float f = floor( vF ), k = fract( vF ), h = mix( cell( f ), cell( f + 1.0 ), k ), a = mix( cell( f + 32.0 ), cell( f + 33.0 ), k ), old = clamp( vF / 27.0, 0.0, 1.0 );
        a = smoothstep( 0.02, 0.6, a ) * ( 1.0 - smoothstep( 0.6, 1.0, old ) );
        float relief = smoothstep( 0.0, 0.5, h ); h = pow( clamp( h * 1.22 - 0.42 * old - 0.10, 0.0, 1.0 ), 1.9 ); // begint wit, koelt af naar donker roet
        vec3 c = heat( h ) * ( 0.55 + 1.6 * exp( -vF * 0.6 ) ) * smoothstep( 0.0, 0.10, h ) * smoothstep( 1.0, 0.45, old ) + mix( vec3( 0.006 ), vec3( 0.075, 0.055, 0.045 ), relief ); // afgekoeld: grijszwarte rook met bollen
        gl_FragColor = vec4( c * a, a ); }`,
  }), 7);
}

// Brandende brokken die met een boog wegvliegen. list: { x, y, z, n, v: snelheid (m/s), dir: [x, y, z] }
export function debris(list, { size = 0.05 } = {}) {
  let r = 9; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, all = []; for (const e of list) for (let i = 0; i < e.n; i++) all.push(e);
  const g = quad(all, [['spot', 3, (e) => [e.x + (R() - 0.5), e.y + (R() - 0.5), e.z]], ['flow', 4, (e) => { const v = e.v * (0.35 + R() * 0.9); return [(e.dir[0] + (R() - 0.5) * 1.9) * v, (e.dir[1] + (R() - 0.35) * 1.3) * v, (e.dir[2] + (R() - 0.5) * 0.9) * v, R()]; }]]);
  return show(g, new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { uBoom: boomTime, uS: { value: size } },
    vertexShader: /* glsl */ `attribute vec3 spot; attribute vec4 flow; uniform float uBoom, uS; varying vec2 vQ; varying float vA;
      vec3 at( float t ) { float d = ( 1.0 - exp( -t * 0.8 ) ) / 0.8; return spot + flow.xyz * d - vec3( 0.0, 4.2 * t * t, 0.0 ); }
      void main() { float t = max( uBoom, 0.0 ); vec4 a = viewMatrix * vec4( at( t ), 1.0 ), b = viewMatrix * vec4( at( t + 0.03 ), 1.0 ); vec2 e = b.xy - a.xy; float l = length( e ); vec2 y = l > 1e-5 ? e / l : vec2( 0.0, 1.0 ), x = vec2( y.y, -y.x );
        float s = max( uS * ( 0.25 + flow.w * flow.w * 1.3 ), -a.z * 0.0012 ); a.xy += x * position.x * s + y * position.y * ( s + l * 1.8 ); vQ = position.xy * 2.0; vA = uBoom < 0.0 ? 0.0 : exp( -t * ( 0.3 + flow.w * 0.7 ) );
        gl_Position = vA > 0.02 ? projectionMatrix * a : vec4( 0.0, 0.0, -2.0, 1.0 ); }`,
    fragmentShader: `varying vec2 vQ; varying float vA; void main() { float d = 1.0 - length( vQ ); if ( d < 0.0 ) discard; gl_FragColor = vec4( mix( vec3( 2.5, 0.4, 0.0 ), vec3( 9.0, 4.0, 0.6 ), d * vA ) * smoothstep( 0.0, 0.5, d ) * vA, 0.0 ); }`,
  }), 8);
}
