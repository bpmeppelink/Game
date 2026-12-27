import * as THREE from 'three';

// Verre lampen zijn op het scherm kleiner dan één beeldpunt: bij elke beweging vielen ze er soms naast, en de
// gloed eromheen sprong dan mee aan en uit. Daarom is elke lamp een zacht lichtpuntje van minstens een paar
// beeldpunten. Is hij kleiner dan dat, dan wordt het puntje zwakker in plaats van dat het flikkert.
// Alle lampen samen kosten één tekenopdracht. De lamp zelf (het kapje) krijgt een gewoon, niet verblindend materiaal.
const MIN = 5; // beeldpunten

const VERTEX = /* glsl */ `
  attribute float size; attribute vec3 light; uniform float uHeight; varying vec3 vLight;
  #include <fog_pars_vertex>
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    #include <fog_vertex>
    float real = size * projectionMatrix[1][1] * uHeight * 0.5 / max(-mvPosition.z, 0.05);
    gl_PointSize = max(real, ${MIN.toFixed(1)});
    vLight = light * pow(min(real / ${MIN.toFixed(1)}, 1.0), 1.3);
    mvPosition.xyz *= 1.0 - min(0.4 / max(-mvPosition.z, 0.05), 0.5); // net vóór zijn eigen kapje
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vLight;
  #include <fog_pars_fragment>
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0; float k = max(0.0, 1.0 - dot(q, q)), fade = 1.0;
    #ifdef USE_FOG
      fade = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #endif
    gl_FragColor = vec4(vLight * k * k * fade, 1.0);
  }
`;

// lamps: [{ p: [x, y, z], color: [r, g, b], size: doorsnee in meters }]
export function lampGlow(lamps) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.p), 3));
  g.setAttribute('light', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.color), 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(lamps.map((l) => l.size), 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uHeight: { value: 720 } },
  });
  const o = new THREE.Points(g, m), view = new THREE.Vector4();
  o.frustumCulled = false; o.renderOrder = 3; o.name = 'lampjes'; o.userData.noHit = o.userData.noBake = o.userData.live = true;
  o.onBeforeRender = (r) => { r.getCurrentViewport(view); m.uniforms.uHeight.value = view.w; m.uniformsNeedUpdate = true; }; // ook goed in de spiegeling
  return o;
}
