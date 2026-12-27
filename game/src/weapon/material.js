import * as THREE from 'three';
import { applyGI } from '../engine/gi.js';

// Materiaal voor wat je in je handen hebt. Zelfde doorgerekende licht en spiegelingen als de rest,
// met twee verschillen: de zaklamp (die er vlak naast hangt en alles wit zou maken) is vervangen door
// een paar zachte lichtrichtingen, en de diepte is samengedrukt zodat het wapen nooit door een muur steekt.

export const gunLights = {
  // richting in cameraruimte en sterkte: weerkaatst zaklamplicht van boven, strijklicht van voren, mondingsvuur
  uGunDir: { value: [new THREE.Vector3(-0.5, 0.8, 0.25).normalize(), new THREE.Vector3(-0.55, 0.35, -0.75).normalize(), new THREE.Vector3(0.05, 0.3, -0.95).normalize()] },
  uGunCol: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
};
// spiegeling: buiten geen kamer (w = 0), binnen die van de kamer waar je staat
export const gunBox = { pos: { value: new THREE.Vector4() }, min: { value: new THREE.Vector3() }, max: { value: new THREE.Vector3() } };

const LIGHTS = /* glsl */ `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
IncidentLight directLight;
for ( int i = 0; i < 3; i ++ ) {
  directLight.direction = uGunDir[ i ]; directLight.color = uGunCol[ i ]; directLight.visible = true;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef SKIN
    // licht dat door de huid schemert: zachte, rode overgang naar de schaduw
    float skN = dot( geometryNormal, uGunDir[ i ] );
    reflectedLight.directDiffuse += uGunCol[ i ] * ( saturate( ( skN + 0.45 ) / 1.45 ) - saturate( skN ) ) * vec3( 0.5, 0.14, 0.08 ) * material.diffuseColor * RECIPROCAL_PI;
  #endif
}
vec3 iblIrradiance = vec3( 0.0 );
vec3 irradiance = vec3( 0.0 );
vec3 radiance = vec3( 0.0 );
vec3 clearcoatRadiance = vec3( 0.0 );
`;

// defines: 'SKIN' = huid, 'SOLID' = gewone diepte (voor een hand die iets in de wereld vastpakt)
export function gunMaterial(opts, ...defines) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.userData.box = gunBox;
  applyGI(m);
  for (const d of defines) if (d) m.defines[d] = '';
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    Object.assign(sh.uniforms, gunLights);
    sh.vertexShader = sh.vertexShader.replace(/}\s*$/, `
      #ifndef SOLID
      gl_Position.z = ( gl_Position.z + gl_Position.w ) * 0.06 - gl_Position.w;
      vGiPos = mix( cameraPosition, vGiPos, 0.25 );
      #endif
    }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGunDir[ 3 ]; uniform vec3 uGunCol[ 3 ];')
      .replace('#include <lights_fragment_begin>', LIGHTS);
  };
  m.customProgramCacheKey = () => 'gun' + key();
  return m;
}
