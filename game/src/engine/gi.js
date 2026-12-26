import * as THREE from 'three';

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
};

const volumes = [];

export async function loadGI() {
  let meta;
  try {
    const r = await fetch(BASE + 'gi.json');
    if (!r.ok) return false;
    meta = await r.json();
  } catch { return false; }
  await Promise.all(meta.volumes.map(async (v, i) => {
    const res = await fetch(BASE + v.file);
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
uniform vec3 uGiFlicker;
uniform sampler2D uNoise;
uniform float uGiEnvLum;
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
#ifdef SURF
uniform vec4 uSurf;   // bladderen, extra onderaan, vuil, vloerhoogte
uniform vec4 uSurf2;  // schaal onderlaag, ruwheid onderlaag, plafondhoogte, vrij
#ifdef SURF_LAYER
uniform sampler2D uLayerD, uLayerN;
#endif
float sfLayer = 0.0, sfGrime = 0.0, sfPuddle = 0.0;
vec2 sfUv( vec3 p, vec3 n ) { n = abs( n ); return n.y > 0.6 ? p.xz : ( n.x > n.z * 1.1 ? p.zy : p.xy ); }
#endif
`;

const MAP = /* glsl */ `
#ifdef SURF
{
  vec3 gn = normalize( cross( dFdx( vGiPos ), dFdy( vGiPos ) ) );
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
  // vuil: vlekken, druipstrepen van boven, aanslag onderaan
  float streak = texture2D( uNoise, vec2( q.x * 0.9, q.y * 0.045 ) ).g;
  float g = smoothstep( 0.35, 0.95, n1.g * 0.6 + n2.r * 0.5 ) * 0.7;
  g += wall * smoothstep( 0.48, 0.8, streak ) * ( 0.35 + high * 0.8 );
  g += low * wall * smoothstep( 0.2, 0.8, n2.g ) * 1.1;
  sfGrime = clamp( g * uSurf.z, 0.0, 1.0 );
  diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.40, 0.34, 0.25 ), sfGrime ) * ( 0.86 + 0.28 * n1.b );
  #ifdef SURF_WET
    // plassen in de lage plekken na de regen
    sfPuddle = smoothstep( 0.53, 0.66, n1.r * 0.75 + n2.g * 0.25 ) * step( 0.6, abs( gn.y ) );
    diffuseColor.rgb *= mix( 0.62, 0.34, sfPuddle );
  #endif
}
#endif
`;

const ROUGH = /* glsl */ `
#ifdef SURF
  #ifdef SURF_LAYER
    roughnessFactor = mix( roughnessFactor, uSurf2.y, sfLayer );
  #endif
  roughnessFactor = clamp( roughnessFactor + sfGrime * 0.3, 0.04, 1.0 );
  #ifdef SURF_WET
    roughnessFactor = mix( clamp( roughnessFactor * 0.62, 0.22, 1.0 ), 0.05, sfPuddle );
  #endif
#endif
`;

const LIGHT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  vec3 giE; float giL; vec4 giD;
  vec3 giNg = transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix );
  vec3 giN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  giSample( vGiPos, giNg, giN, giE, giL, giD );
  iblIrradiance += giE;
  #if defined( RE_IndirectSpecular )
    #ifdef USE_ENVMAP
      radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * clamp( giL / uGiEnvLum, 0.0, 6.0 );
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
export function applyGI(mat, { envLum = 0.05 } = {}) {
  if (!mat.isMeshStandardMaterial || mat.userData.gi) return mat;
  mat.userData.gi = true;
  const s = mat.map ? mat.userData.surf : null;
  mat.defines = { ...(mat.defines || {}) };
  if (s) { mat.defines.SURF = ''; if (s.layer) mat.defines.SURF_LAYER = ''; if (s.wet) mat.defines.SURF_WET = ''; }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, giUniforms, { uGiEnvLum: mat.userData.envLum || (mat.userData.envLum = { value: envLum }) });
    if (s) {
      sh.uniforms.uSurf = { value: new THREE.Vector4(s.peel ?? -1, s.low ?? 0, s.dirt ?? 0.5, s.floor ?? 0) };
      sh.uniforms.uSurf2 = { value: new THREE.Vector4(s.layerScale ?? 1, s.layerRough ?? 0.9, s.ceil ?? 1000, 0) };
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
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + MAP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ROUGH)
      .replace('#include <lights_fragment_maps>', LIGHT);
    if (s) {
      let nm = THREE.ShaderChunk.normal_fragment_maps;
      if (s.layer) nm = nm.replace('mapN.xy *= normalScale;', 'mapN = mix( mapN, texture2D( uLayerN, vMapUv * uSurf2.x ).xyz * 2.0 - 1.0, sfLayer ); mapN.xy *= normalScale;');
      if (s.wet) nm = nm.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - sfPuddle * 0.96 );');
      f = f.replace('#include <normal_fragment_maps>', nm);
    }
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'gi' + (s ? 's' + (s.layer ? 'l' : '') + (s.wet ? 'w' : '') : '');
  return mat;
}
