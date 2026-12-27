import * as THREE from 'three';
import { fresh } from './fresh.js';

// Vooraf doorgerekend licht. tools/bake.mjs volgt lichtstralen door de hele scène en bewaart per
// blokje lucht hoeveel licht er uit welke richting komt, inclusief weerkaatsing en schaduw onder
// en achter dingen. Hier wordt dat per pixel opgezocht. Dat kost de telefoon bijna niets.
//   textuur A: rgb = vast licht (wortel), a = weerkaatsing van de flikkerende lamp (wortel)
//   textuur B: rgb = overheersende lichtrichting, a = openheid (laagste bit: vast materiaal)

const BASE = import.meta.env.BASE_URL + 'gi/';

function dummy3D(rgba) {
  const t = new THREE.Data3DTexture(new Uint8Array(rgba), 1, 1, 1);
  t.needsUpdate = true;
  return t;
}

export const giUniforms = {
  uGiA0: { value: dummy3D([60, 62, 70, 0]) }, uGiB0: { value: dummy3D([128, 128, 128, 255]) },
  uGiA1: { value: dummy3D([60, 62, 70, 0]) }, uGiB1: { value: dummy3D([128, 128, 128, 255]) },
  uGiMin0: { value: new THREE.Vector3(-1, -1, -1) }, uGiInv0: { value: new THREE.Vector3(1, 1, 1) },
  uGiMin1: { value: new THREE.Vector3(-1, -1, -1) }, uGiInv1: { value: new THREE.Vector3(1, 1, 1) },
  uGiCfg: { value: new THREE.Vector4(1, 1, 0.07, 0.35) }, // schaal binnen, schaal buiten, afstand tot het vlak
  uGiFlicker: { value: new THREE.Color(0, 0, 0) },
  uNoise: { value: null },
  uGiTime: { value: 0 },
  uMirror: { value: null }, uMirrorMat: { value: new THREE.Matrix4() },
  uMirrorCfg: { value: new THREE.Vector4(0, 0, 12, 5) }, // aan, hoogte, afstand tot wat spiegelt, vervaging
  uGiFloor: { value: new THREE.Color(0, 0, 0) }, // zoveel licht is er overal minstens (op straat, zie setZone)
  uRelief: { value: 1 }, // 0 = echt reliëf in de straat uit (trage telefoon)
  uLeak: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // lekkages: x, z, straal, fase
};

// ruimte waarin de spiegeling is opgenomen (w = 0: buiten, geen kamer)
export const outsideBox = { pos: { value: new THREE.Vector4(0, 0, 0, 0) }, min: { value: new THREE.Vector3() }, max: { value: new THREE.Vector3() } };

const volumes = [];

export async function loadGI() {
  let meta;
  try {
    const r = await fetch(fresh(BASE + 'gi.json'));
    if (!r.ok) return false;
    meta = await r.json();
  } catch { return false; }
  await Promise.all(meta.volumes.map(async (v, i) => {
    const res = await fetch(fresh(BASE + v.file));
    const buf = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = v.dim[0] * v.dim[1] * v.dim[2] * 4;
    const mk = (data) => {
      const t = new THREE.Data3DTexture(data, ...v.dim);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.unpackAlignment = 4;
      t.needsUpdate = true;
      return t;
    };
    // bestand is per kanaal opgeslagen (comprimeert beter)
    const A = new Uint8Array(n), B = new Uint8Array(n), c = n / 4;
    for (let k = 0; k < 4; k++) for (let j = 0, o = k * c, p = (k + 4) * c; j < c; j++) { A[j * 4 + k] = buf[o + j]; B[j * 4 + k] = buf[p + j]; }
    giUniforms['uGiA' + i].value = mk(A);
    giUniforms['uGiB' + i].value = mk(B);
    giUniforms['uGiMin' + i].value.fromArray(v.min);
    giUniforms['uGiInv' + i].value.set(1 / (v.dim[0] * v.cell), 1 / (v.dim[1] * v.cell), 1 / (v.dim[2] * v.cell));
    giUniforms.uGiCfg.value.setComponent(i, v.scale);
    volumes[i] = { ...v, A, B };
  }));
  return true;
}

function cell(v, x, y, z) {
  const i = Math.floor((x - v.min[0]) / v.cell), j = Math.floor((y - v.min[1]) / v.cell), k = Math.floor((z - v.min[2]) / v.cell);
  if (i < 0 || j < 0 || k < 0 || i >= v.dim[0] || j >= v.dim[1] || k >= v.dim[2]) return -1;
  return (i + v.dim[0] * (j + v.dim[1] * k)) * 4;
}

// gemiddelde helderheid op een plek (voor het ijken van spiegelingen)
export function giLuminance(p) {
  for (const v of volumes) {
    if (!v) continue;
    const c = cell(v, p.x, p.y, p.z);
    if (c >= 0) { const f = (q) => (v.A[c + q] / 255) ** 2 * v.scale; return 0.3 * f(0) + 0.59 * f(1) + 0.11 * f(2); }
  }
  return 0.05;
}

// Loopt langs een straal tot het eerste vaste blokje. Geeft de afstand (of max).
export function giRaycast(o, d, max = 14) {
  let t = 0.25;
  while (t < max) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    let step = 0.5;
    for (const v of volumes) {
      if (!v) continue;
      const c = cell(v, x, y, z);
      if (c >= 0) { if (!(v.B[c + 3] & 1)) return t; step = v.cell * 0.7; break; }
    }
    t += step;
  }
  return max;
}

const PARS = /* glsl */ `
varying vec3 vGiPos;
uniform highp sampler3D uGiA0, uGiB0, uGiA1, uGiB1;
uniform vec3 uGiMin0, uGiInv0, uGiMin1, uGiInv1;
uniform vec4 uGiCfg;
uniform vec3 uGiFlicker, uGiFloor;
// Een rekenfout (geen getal) in één tussenstap maakt een muur of weg anders helemaal zwart.
bool giBad( vec3 v ) { return any( equal( floatBitsToUint( v ) & 0x7f800000u, uvec3( 0x7f800000u ) ) ); }
uniform sampler2D uNoise;
uniform float uGiEnvLum;
uniform float uGiTime;
uniform vec4 uBoxPos;
uniform vec3 uBoxMin, uBoxMax;
float sfPuddle = 0.0;
#ifdef GI_MIRROR
uniform sampler2D uMirror;
uniform mat4 uMirrorMat;
uniform vec4 uMirrorCfg;
// volgt de weerkaatste kijklijn en zoekt op wat die raakt; ruwer oppervlak = waziger en uitgerekter
vec4 mirrorTrace( vec3 p, vec3 n, float rough ) {
  vec3 v = normalize( p - cameraPosition ), r = reflect( v, n );
  r.y = abs( r.y ) + 0.01;
  vec4 q = uMirrorMat * vec4( p + r * uMirrorCfg.z, 1.0 );
  vec2 uv = q.xy / max( q.w, 1e-3 );
  float lod = clamp( rough * 1.35, 0.0, 1.0 ) * uMirrorCfg.w, s = rough * 0.11;
  vec3 c = textureLod( uMirror, uv, lod ).rgb * 0.5 + textureLod( uMirror, uv + vec2( 0.0, s ), lod ).rgb * 0.25 + textureLod( uMirror, uv - vec2( 0.0, s ), lod ).rgb * 0.25;
  c = mix( c, vec3( 0.0 ), equal( floatBitsToUint( c ) & 0x7f800000u, uvec3( 0x7f800000u ) ) ); // rekenfout niet laten doorwerken (zie renderer.js)
  vec2 e = smoothstep( vec2( -0.06 ), vec2( 0.05 ), uv ) * smoothstep( vec2( -0.06 ), vec2( 0.05 ), 1.0 - uv );
  return vec4( min( c, vec3( 14.0 ) ), e.x * e.y * step( 0.0, q.w ) );
}
#endif
#ifdef SURF_RELIEF
uniform float uRelief;
uniform vec2 uReliefSize; // diepte in meters, herhalingen per meter
vec2 rfUv, rfDx, rfDy; float rfH = 1.0;
#endif
#ifdef SURF_LEAK
uniform vec4 uLeak[ 8 ];
#endif
void giFetch( highp sampler3D ta, highp sampler3D tb, vec3 uvw, float scale, vec3 n, out vec3 E, out float L, out vec4 dir ) {
  vec4 a = texture( ta, uvw ); a *= a * scale;
  dir = texture( tb, uvw ); dir.xyz = dir.xyz * 2.0 - 1.0;
  vec3 l0 = a.rgb + uGiFlicker * a.a;
  // licht dat vooral uit één richting komt, geeft vorm aan muren en stof
  E = l0 * max( 0.12, 1.0 + 1.75 * dot( dir.xyz, n ) );
  L = dot( l0, vec3( 0.3, 0.59, 0.11 ) );
}
void giSample( vec3 p, vec3 ng, vec3 n, out vec3 E, out float L, out vec4 dir ) {
  vec3 u0 = ( p + ng * uGiCfg.z - uGiMin0 ) * uGiInv0;
  vec3 e0 = min( u0, 1.0 - u0 ) / uGiInv0;
  float w = clamp( min( e0.x, min( e0.y, e0.z ) ) * 4.0, 0.0, 1.0 );
  if ( w > 0.999 ) { giFetch( uGiA0, uGiB0, u0, uGiCfg.x, n, E, L, dir ); return; }
  giFetch( uGiA1, uGiB1, ( p + ng * uGiCfg.w - uGiMin1 ) * uGiInv1, uGiCfg.y, n, E, L, dir );
  if ( w > 0.0 ) {
    vec3 E2; float L2; vec4 d2; giFetch( uGiA0, uGiB0, u0, uGiCfg.x, n, E2, L2, d2 );
    E = mix( E, E2, w ); L = mix( L, L2, w ); dir = mix( dir, d2, w );
  }
}
#ifdef SURF_WOOD
uniform vec3 uWood; // sterkte, nerf langs v (1) of u (0), glans van de lak
float wdPore = 0.0;
#endif
#ifdef SURF
uniform vec4 uSurf;   // bladderen, extra onderaan, vuil, vloerhoogte
uniform vec4 uSurf2;  // schaal onderlaag, ruwheid onderlaag, plafondhoogte, mos
#ifdef SURF_LAYER
uniform sampler2D uLayerD, uLayerN;
#endif
float sfLayer = 0.0, sfGrime = 0.0, sfMoss = 0.0, sfDamp = 0.0;
vec2 sfRipple = vec2( 0.0 );
vec2 sfUv( vec3 p, vec3 n ) { n = abs( n ); return n.y > 0.6 ? p.xz : ( n.x > n.z * 1.1 ? p.zy : p.xy ); }
#endif
`;

// Echt reliëf: de kijklijn wordt stapje voor stapje door de hoogtekaart gevolgd, zodat stenen
// voor de voegen langs schuiven. Alleen vlakbij; verder weg zie je het toch niet.
const RELIEF = /* glsl */ `
#ifdef SURF_RELIEF
{
  rfUv = vRoughnessMapUv; rfDx = dFdx( rfUv ); rfDy = dFdy( rfUv );
  vec3 rv = cameraPosition - vGiPos; float rd = length( rv ); rv /= rd;
  float rk = uRelief * ( 1.0 - smoothstep( 5.0, 9.0, rd ) );
  if ( rk > 0.0 && rv.y > 0.05 && abs( dFdx( vGiPos.y ) ) + abs( dFdy( vGiPos.y ) ) < 0.4 * ( length( dFdx( vGiPos.xz ) ) + length( dFdy( vGiPos.xz ) ) ) ) {
    vec2 st = -rv.xz / max( rv.y, 0.22 ) * uReliefSize.x * uReliefSize.y * rk / 12.0;
    float d = 0.0, h = textureGrad( roughnessMap, rfUv, rfDx, rfDy ).b, ph = h; vec2 u = rfUv;
    for ( int i = 0; i < 12; i ++ ) { if ( 1.0 - d <= h ) break; ph = h; u += st; d += 1.0 / 12.0; h = textureGrad( roughnessMap, u, rfDx, rfDy ).b; }
    float a = h - ( 1.0 - d ), b = ( 1.0 - d + 1.0 / 12.0 ) - ph;
    rfUv = d > 0.0 ? u - st * clamp( a / max( a + b, 1e-3 ), 0.0, 1.0 ) : u;
  }
  rfH = textureGrad( roughnessMap, rfUv, rfDx, rfDy ).b;
}
#endif
`;

const MAP = /* glsl */ `
#ifdef SURF
{
  // eerst op maat brengen: van dichtbij zijn de verschillen per beeldpunt zo klein dat een telefoon ze op nul kan afronden
  vec3 gx = dFdx( vGiPos ), gy = dFdy( vGiPos ), gm = diffuseColor.rgb;
  if ( giBad( gm ) || max( gm.r, max( gm.g, gm.b ) ) < 1e-4 ) diffuseColor.rgb = gm = vec3( 0.16, 0.15, 0.14 ); // textuur niet aangekomen
  gx /= max( max( abs( gx.x ), max( abs( gx.y ), abs( gx.z ) ) ), 1e-6 ); gy /= max( max( abs( gy.x ), max( abs( gy.y ), abs( gy.z ) ) ), 1e-6 );
  vec3 gn = cross( gx, gy ); gn /= max( length( gn ), 1e-4 );
  if ( giBad( gn ) ) gn = vec3( 0.0, 1.0, 0.0 );
  vec2 q = sfUv( vGiPos, gn );
  vec3 n1 = texture2D( uNoise, q * 0.131 ).rgb, n2 = texture2D( uNoise, q * 0.57 + 0.37 ).rgb;
  float low = exp( -max( vGiPos.y - uSurf.w, 0.0 ) * 2.6 ), high = exp( -max( uSurf2.z - vGiPos.y, 0.0 ) * 2.6 );
  float wall = 1.0 - step( 0.6, abs( gn.y ) );
  #ifdef SURF_LAYER
    float k = uSurf.x + ( n1.r - 0.5 ) * 1.5 + ( n2.g - 0.5 ) * 0.5 + ( n2.b - 0.5 ) * 0.22 + uSurf.y * ( low + high * 0.6 ) * wall;
    sfLayer = smoothstep( 0.0, 0.05, k );
    vec3 lay = texture2D( uLayerD, vMapUv * uSurf2.x ).rgb;
    // schaduwrandje waar de verf loslaat
    float edge = smoothstep( -0.05, 0.0, k ) * ( 1.0 - sfLayer );
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - edge * 0.5 ), lay, sfLayer );
  #endif
  #ifdef SURF_WOOD
  {
    // echt hout tot op de nerf: jaarringen die om elkaar heen buigen, donkere poriën en krassen
    vec2 wd = mix( vMapUv.yx, vMapUv, uWood.y );
    float warp = texture2D( uNoise, vec2( wd.x * 0.8, wd.y * 0.16 ) ).r, fig = texture2D( uNoise, vec2( wd.x * 1.9 + warp * 0.5, wd.y * 0.23 ) ).g;
    float ring = 0.5 + 0.5 * sin( ( wd.x * 9.0 + warp * 9.0 + fig * 1.6 ) * 6.2832 ); ring *= ring;
    float p1 = texture2D( uNoise, vec2( wd.x * 6.5, wd.y * 0.42 + warp ) ).b, p2 = texture2D( uNoise, vec2( wd.x * 15.0 + 0.4, wd.y * 0.9 ) ).r;
    wdPore = smoothstep( 0.54, 0.72, p1 * 0.6 + p2 * 0.4 );
    float scr = smoothstep( 0.66, 0.72, texture2D( uNoise, vec2( wd.x * 9.0 + wd.y * 0.8, wd.y * 0.5 ) ).g ) * smoothstep( 0.5, 0.7, n1.r );
    float k = uWood.x * ( ( fig - 0.5 ) * 0.9 - ring * 0.26 - wdPore * 0.62 + ( p2 - 0.5 ) * 0.4 );
    diffuseColor.rgb *= pow( vec3( max( 0.15, 1.0 + k ) ), vec3( 0.95, 1.02, 1.12 ) ) * ( 1.0 + uWood.x * 0.12 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.03, scr * 0.5 );
  }
  #endif
  // vuil: vlekken, druipstrepen van boven, aanslag onderaan
  float streak = texture2D( uNoise, vec2( q.x * 0.9, q.y * 0.045 ) ).g;
  float g = smoothstep( 0.35, 0.95, n1.g * 0.6 + n2.r * 0.5 ) * 0.7;
  g += wall * smoothstep( 0.48, 0.8, streak ) * ( 0.35 + high * 0.8 );
  g += low * wall * smoothstep( 0.2, 0.8, n2.g ) * 1.1;
  sfGrime = clamp( g * uSurf.z, 0.0, 1.0 );
  diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.40, 0.34, 0.25 ), sfGrime ) * ( 0.86 + 0.28 * n1.b );
  #ifdef SURF_WET
    // plassen in de lage plekken na de regen
    float pool = n1.r * 0.75 + n2.g * 0.25;
    #ifdef SURF_RELIEF
      // het water zoekt de voegen op; hoge stenen steken er nog bovenuit
      sfPuddle = smoothstep( 0.0, 0.035, ( pool - 0.5 ) * 0.9 - ( rfH - 0.62 ) * 0.17 ) * step( 0.6, abs( gn.y ) );
    #else
      sfPuddle = smoothstep( 0.53, 0.62, pool ) * step( 0.6, abs( gn.y ) );
    #endif
    diffuseColor.rgb *= mix( 0.66, 0.30, sfPuddle );
    // plukjes wind over het water
    sfRipple = ( texture2D( uNoise, q * 0.9 + vec2( uGiTime * 0.031, uGiTime * 0.017 ) ).rg - texture2D( uNoise, q * 0.9 - vec2( uGiTime * 0.023, 0.31 ) ).rg ) * 0.035;
  #endif
  #ifdef SURF_LEAK
  {
    // waterschade: vochtkringen op het plafond, strepen op de muur, een plas eronder
    float lk = -1.0, ring = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      if ( uLeak[ i ].z <= 0.0 ) continue;
      vec2 dl = vGiPos.xz - uLeak[ i ].xy; float r = length( dl ), l = 1.0 - r / uLeak[ i ].z;
      if ( l > lk ) lk = l;
      // kringen van vallende druppels
      float t = fract( uGiTime / 2.6 + uLeak[ i ].w ), w = r - t * 0.75;
      sfRipple += dl / max( r, 0.02 ) * sin( w * 62.0 ) * exp( -w * w * 260.0 ) * ( 1.0 - t ) * 0.16;
    }
    float jag = ( n1.r - 0.5 ) * 0.9 + ( n2.g - 0.5 ) * 0.5 + ( texture2D( uNoise, q * 2.1 ).b - 0.5 ) * 0.14;
    if ( gn.y < -0.6 ) {
      lk = max( lk + jag, ( n1.g * 0.65 + n2.b * 0.35 - 0.56 ) * 3.0 );
      float st = smoothstep( 0.0, 0.05, lk );
      vec3 rg = vec3( lk - 0.03, lk - 0.26, lk - 0.5 ) / vec3( 0.022, 0.03, 0.04 ); rg = exp( -rg * rg );
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.74, 0.58, 0.37 ), st * ( 0.75 + 0.25 * n2.r ) );
      diffuseColor.rgb *= 1.0 - vec3( 0.42, 0.58, 0.74 ) * clamp( rg.x + rg.y * 0.8 + rg.z * 0.7, 0.0, 1.0 );
      float mold = smoothstep( 0.52, 0.66, texture2D( uNoise, q * 3.3 ).r * 0.55 + n2.r * 0.3 + clamp( lk, 0.0, 0.8 ) * 0.28 ) * st;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.020, 0.024, 0.016 ), mold * 0.85 );
      sfDamp = smoothstep( 0.4, 0.8, lk );
    } else if ( gn.y > 0.6 ) {
      lk += jag * 0.8;
      sfPuddle = smoothstep( 0.30, 0.36, lk ); sfDamp = smoothstep( -0.15, 0.3, lk );
      diffuseColor.rgb *= mix( 1.0, 0.42, sfDamp ) * mix( 1.0, 0.6, sfPuddle );
      sfMoss = smoothstep( 0.53, 0.66, texture2D( uNoise, q * 1.7 ).g * 0.5 + n2.r * 0.3 + sfDamp * 0.2 ) * sfDamp * ( 1.0 - sfPuddle );
      // naden, krassen en stof op de vloer
      float dust = smoothstep( 0.42, 0.75, n1.g * 0.6 + n2.b * 0.4 ) * ( 1.0 - sfDamp );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.175, 0.14 ), dust * 0.28 );
      sfGrime = max( sfGrime * 0.6, dust );
    } else {
      // haarscheuren in het stucwerk
      float cr = abs( texture2D( uNoise, q * 0.23 + n2.rg * 0.05 ).g - 0.5 );
      cr = ( 1.0 - smoothstep( 0.0, 0.007, cr ) ) * smoothstep( 0.44, 0.58, n1.b );
      diffuseColor.rgb *= 1.0 - cr * 0.62;
      float run = smoothstep( 0.0, 0.7, lk + jag * 0.5 + 0.25 ) * smoothstep( 0.32, 0.62, streak + high * 0.2 );
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.46, 0.36, 0.22 ), run * 0.85 );
      sfDamp = run * 0.6;
      sfMoss = smoothstep( 0.55, 0.75, n2.r * 0.6 + run * 0.35 + low * 0.25 ) * smoothstep( -0.3, 0.4, lk ) * 0.8;
    }
  }
  #endif
  if ( uSurf2.w > 0.0 ) {
    float up = step( 0.6, gn.y ), mk = n1.b * 0.42 + n2.r * 0.36 + texture2D( uNoise, q * 2.7 ).g * 0.22 + low * wall * 0.2 + uSurf2.w * 0.1;
    #ifdef SURF_RELIEF
      mk += ( 0.62 - rfH ) * 0.42 * up;
    #endif
    sfMoss = max( sfMoss, smoothstep( 0.60, 0.70, mk ) * ( 1.0 - sfPuddle ) );
  }
  if ( sfMoss > 0.0 ) {
    float mt = texture2D( uNoise, q * 9.0 ).r;
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.030, 0.042, 0.012 ), vec3( 0.105, 0.120, 0.034 ), mt ), sfMoss * 0.88 );
  }
  if ( giBad( diffuseColor.rgb ) ) { diffuseColor.rgb = gm; sfGrime = sfPuddle = sfMoss = sfDamp = sfLayer = 0.0; sfRipple = vec2( 0.0 ); }
}
#endif
`;

const ROUGH = /* glsl */ `
#ifdef SURF
  #ifdef SURF_LAYER
    roughnessFactor = mix( roughnessFactor, uSurf2.y, sfLayer );
  #endif
  roughnessFactor = clamp( roughnessFactor + sfGrime * 0.3, 0.04, 1.0 );
  roughnessFactor = mix( roughnessFactor, 0.4, sfDamp * 0.7 );
  #ifdef SURF_WOOD
    roughnessFactor = clamp( mix( roughnessFactor, 0.22 + sfGrime * 0.4, uWood.z ) + wdPore * 0.22, 0.05, 1.0 );
  #endif
  #ifdef SURF_WET
    roughnessFactor = mix( clamp( roughnessFactor * 0.62, 0.22, 1.0 ), 0.05, sfPuddle );
  #elif defined( SURF_LEAK )
    roughnessFactor = mix( roughnessFactor, 0.05, sfPuddle );
  #endif
  roughnessFactor = mix( roughnessFactor, 1.0, sfMoss * 0.9 );
#endif
`;

const ROOM = /* glsl */ `
#ifdef USE_ENVMAP
// Spiegeling van de kamer zelf: de weerkaatste straal wordt gevolgd tot de muur van deze kamer,
// zodat het beeld in tv, spiegel, lak en vloer meeschuift als je loopt.
vec3 giRoom( vec3 viewDir, vec3 n, float rough ) {
  #ifndef ENVMAP_TYPE_PMREM
    return vec3( 0.0 );
  #else
  vec3 r = transformDirectionByInverseViewMatrix( normalize( mix( reflect( -viewDir, n ), n, pow4( rough ) ) ), viewMatrix );
  if ( uBoxPos.w > 0.5 ) {
    vec3 a = ( uBoxMax - vGiPos ) / r, b = ( uBoxMin - vGiPos ) / r, m = max( a, b );
    r = vGiPos + r * max( 0.05, min( m.x, min( m.y, m.z ) ) ) - uBoxPos.xyz;
  }
  return textureLod( envMap, envMapRotation * r, roughnessToMip( rough ) ).rgb * envMapIntensity;
  #endif
}
#endif
`;

const LIGHT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  vec3 giE; float giL; vec4 giD;
  vec3 giNg = transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix );
  vec3 giN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  giSample( vGiPos, giNg, giN, giE, giL, giD );
  if ( giBad( giE ) ) giE = vec3( 0.0 );
  iblIrradiance += max( giE, uGiFloor );
  #if defined( RE_IndirectSpecular )
    #ifdef USE_ENVMAP
      vec3 giSpec = giRoom( geometryViewDir, geometryNormal, material.roughness ) * clamp( giL / uGiEnvLum, 0.0, 6.0 );
      #ifdef GI_MIRROR
        float mk = uMirrorCfg.x * ( 1.0 - smoothstep( 0.42, 0.7, material.roughness ) ) * step( 0.6, giNg.y ) * step( abs( vGiPos.y - uMirrorCfg.y ), 1.6 );
        if ( mk > 0.0 ) { vec4 mt = mirrorTrace( vGiPos, normalize( mix( vec3( 0.0, 1.0, 0.0 ), giN, 0.75 ) ), material.roughness ); giSpec = mix( giSpec, mt.rgb, mk * mt.a ); }
      #endif
      if ( ! giBad( giSpec ) ) radiance += giSpec;
    #endif
    #ifdef USE_CLEARCOAT
      clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * clamp( giL / uGiEnvLum, 0.0, 6.0 );
    #endif
    // glans van de overheersende lichtrichting (lampen die alleen vooraf zijn doorgerekend)
    float giDl = length( giD.xyz );
    if ( giDl > 0.08 ) {
      vec3 giLv = normalize( ( viewMatrix * vec4( giD.xyz, 0.0 ) ).xyz );
      float giNL = saturate( dot( geometryNormal, giLv ) );
      PhysicalMaterial giM = material; giM.roughness = max( material.roughness, 0.28 );
      reflectedLight.directSpecular += giE * smoothstep( 0.08, 0.6, giDl ) * giNL * BRDF_GGX( giLv, geometryViewDir, geometryNormal, giM );
    }
  #endif
#endif
`;

// Koppelt een standaardmateriaal aan het doorgerekende licht.
// surf: { peel, low, dirt, floor, ceil, layer:{map,normalMap}, layerScale, layerRough, wet }
// userData.extra: { key, patch(shader) } voor een eigen aanvulling op het materiaal
export function applyGI(mat, { envLum = 0.05 } = {}) {
  if (!mat.isMeshStandardMaterial || mat.userData.gi) return mat;
  mat.userData.gi = true;
  const s = mat.map ? mat.userData.surf : null;
  mat.defines = { ...(mat.defines || {}) };
  if (s) { mat.defines.SURF = ''; if (s.layer) mat.defines.SURF_LAYER = ''; if (s.wet) mat.defines.SURF_WET = ''; if (s.leak) mat.defines.SURF_LEAK = ''; if (s.relief) mat.defines.SURF_RELIEF = ''; if (s.wood) mat.defines.SURF_WOOD = ''; }
  const mirror = mat.userData.mirror || (s && (s.wet || s.mirror));
  if (mirror) mat.defines.GI_MIRROR = '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, giUniforms, { uGiEnvLum: mat.userData.envLum || (mat.userData.envLum = { value: envLum }) });
    const bx = mat.userData.box || outsideBox;
    sh.uniforms.uBoxPos = bx.pos; sh.uniforms.uBoxMin = bx.min; sh.uniforms.uBoxMax = bx.max;
    if (s) {
      sh.uniforms.uSurf = { value: new THREE.Vector4(s.peel ?? -1, s.low ?? 0, s.dirt ?? 0.5, s.floor ?? 0) };
      sh.uniforms.uSurf2 = { value: new THREE.Vector4(s.layerScale ?? 1, s.layerRough ?? 0.9, s.ceil ?? 1000, s.moss ?? 0) };
      if (s.wood) sh.uniforms.uWood = { value: new THREE.Vector3(...s.wood) };
      if (s.relief) sh.uniforms.uReliefSize = { value: new THREE.Vector2(...s.relief) };
      if (s.layer) { sh.uniforms.uLayerD = { value: s.layer.map }; sh.uniforms.uLayerN = { value: s.layer.normalMap }; }
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGiPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 gp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          gp = instanceMatrix * gp;
        #endif
        vGiPos = ( modelMatrix * gp ).xyz; }`);
    let f = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <map_fragment>', RELIEF + '#include <map_fragment>\n' + MAP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ROUGH)
      .replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + ROOM)
      .replace('#include <lights_fragment_maps>', LIGHT)
      // laatste vangnet: gaat er toch iets mis, of is een textuur leeg, dan blijft het vlak op straat zichtbaar
      .replace('#include <opaque_fragment>', 'if ( giBad( outgoingLight ) ) outgoingLight = vec3( 0.16 ) * uGiFloor;\noutgoingLight += uGiFloor * 0.012;\n#include <opaque_fragment>');
    if (s) {
      let nm = THREE.ShaderChunk.normal_fragment_maps;
      if (s.layer) nm = nm.replace('mapN.xy *= normalScale;', 'mapN = mix( mapN, texture2D( uLayerN, vMapUv * uSurf2.x ).xyz * 2.0 - 1.0, sfLayer ); mapN.xy *= normalScale;');
      if (s.wet || s.leak) {
        nm = nm.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - sfPuddle * 0.97 );')
          + '\nnormal = normalize( normal + ( viewMatrix * vec4( sfRipple.x, 0.0, sfRipple.y, 0.0 ) ).xyz * sfPuddle );';
      }
      f = f.replace('#include <normal_fragment_maps>', nm)
        .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('* aoMapIntensity + 1.0;', '* aoMapIntensity * ( 1.0 - sfPuddle ) + 1.0;' + ' if ( sfPuddle > 0.0 ) reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 1.1 ) );' + (s.relief ? ' reflectedLight.directDiffuse *= ambientOcclusion * ambientOcclusion;' : '')));
      if (s.relief) {
        f = f.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment).replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment)
          .replace(/texture2D\( (\w+), v(?:Map|NormalMap|RoughnessMap|AoMap)Uv \)/g, 'textureGrad( $1, rfUv, rfDx, rfDy )');
      }
    }
    sh.fragmentShader = f;
    if (mat.userData.extra) mat.userData.extra.patch(sh);
  };
  mat.customProgramCacheKey = () => 'gi' + (s ? 's' + (s.layer ? 'l' : '') + (s.wet ? 'w' : '') + (s.leak ? 'k' : '') + (s.relief ? 'r' : '') + (s.wood ? 'h' : '') : '') + (mirror ? 'm' : '') + (mat.userData.extra ? mat.userData.extra.key : '');
  return mat;
}
