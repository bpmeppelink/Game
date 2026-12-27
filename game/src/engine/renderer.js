import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Mirror } from './mirror.js';
import { giUniforms } from './gi.js';
import { showMessage, hideMessage } from './ui.js';

// Een lamp vlak bij een muur of deur: echt licht komt uit een spiegeltje van een paar centimeter, niet uit
// één punt. Zonder deze afvlakking brandt alles binnen een halve meter helemaal wit uit.
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', '( pow( lightDistance, decayExponent ) + 0.4 )');

// Eén rekenfout (NaN of oneindig) in één beeldpunt wordt door de gloed over het hele scherm uitgesmeerd en
// maakt alles zwart. Daarom worden zulke punten gewist: bij elk materiaal, voor de gloed en voor het eindbeeld.
// Via de bits, want isnan() wordt door sommige telefoons weggelaten.
const clean = (v) => `{ uvec3 bits = floatBitsToUint( ${v} ) & 0x7f800000u; ${v} = clamp( mix( ${v}, vec3( 0.0 ), equal( bits, uvec3( 0x7f800000u ) ) ), 0.0, 4000.0 ); }`;
THREE.ShaderChunk.opaque_fragment += clean('gl_FragColor.rgb') + '\n';

// Camerabeeld: een scherpe nachtopname zoals van een moderne camera. Lichte lensvervorming van kleur
// aan de randen, verscherping, contrast, fijne korrel en vignet. Alleen bij een schrikmoment
// (uGlitch) hapert het beeld nog even als een oude band.
const PhotoShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uGrain: { value: 0.035 },
    uVignette: { value: 0.42 },
    uGlitch: { value: 0 },
    uCold: { value: 0 }, // kil blauwgrijs beeld van het startmenu (alleen fel warm licht houdt zijn kleur)
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uGlitch;
    uniform float uCold;
    varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 uv = vUv, px = 1.0 / uRes;
      if (uGlitch > 0.0) {
        float line = floor(vUv.y * 240.0);
        uv.x += uGlitch * (hash(vec2(line * 0.3, floor(uTime * 20.0))) - 0.5) * 0.06;
      }
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 ca = d * r2 * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, uv - ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + ca).b);
      // verscherpen (houdt lagere resoluties op de telefoon strak)
      vec3 n = texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb, s = texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
      vec3 e = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb, w = texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
      vec3 lo = min(min(n, s), min(e, w)), hi = max(max(n, s), max(e, w));
      c = clamp(c + (c * 4.0 - n - s - e - w) * 0.22, lo * 0.9, hi * 1.1 + 0.004);
      // filmische kleur: iets meer contrast, ingetogen kleuren zoals een camera in het donker, koele schaduwen
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 0.84);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
      c += vec3(-0.004, 0.0, 0.008) * (1.0 - smoothstep(0.0, 0.35, l));
      if (uCold > 0.0) {
        float warm = smoothstep(0.16, 0.5, c.r - c.b);
        vec3 cold = l * vec3(0.8, 0.98, 1.2) + vec3(0.012, 0.019, 0.03);
        c = mix(c, mix(cold, c, 0.12 + 0.8 * warm), uCold);
      }
      c *= 1.0 - uVignette * smoothstep(0.12, 0.62, r2);
      // korrel, sterker in het donker; verbergt ook kleurbandjes
      vec2 gp = floor(vUv * uRes);
      float g = hash(gp + fract(uTime * 7.31) * 517.0) + hash(gp * 1.7 + fract(uTime * 3.17) * 311.0) - 1.0;
      c += g * uGrain * (1.0 - 0.6 * l);
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }
  `,
};

export class Renderer {
  constructor(container) {
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.setClearColor(0x000000);
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.9;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    this.renderer = r;

    this.maxScale = Math.min(window.devicePixelRatio || 1, 1.5);
    this.scale = Math.min(1.0, this.maxScale);
    this.mirror = new Mirror();
    this.quality = 2; // 2 = alles, 1 = kleinere spiegelbeelden, 0 = geen spiegelbeelden en geen reliëf
    this._drops = 0;
    this.composer = null;
    this.grainPass = null;
    this._frameTimes = [];
    this._lastAdjust = 0;
    this._top = this.maxScale; // hoogste resolutie die deze telefoon volhoudt
    this.lost = 0;
    this._watchContext(r.domElement);
    this.debug = new URLSearchParams(location.search).has('debug');
    if (this.debug) {
      this.stats = document.createElement('div');
      this.stats.style.cssText = 'position:fixed;top:4px;left:4px;color:#0f0;font:12px monospace;z-index:99;pointer-events:none';
      document.body.appendChild(this.stats);
    }
    window.addEventListener('resize', () => this.resize());
  }

  setScene(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    // randen glad (MSAA) en genoeg bereik voor felle lampen
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.renderTarget1.samples = 0; // alleen de 3D-pass zelf heeft MSAA nodig
    composer.addPass(new RenderPass(scene, camera));
    // gloed rond lampen en verlichte ramen (op halve resolutie, goedkoop)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.28, 0.65, 1.0);
    composer.addPass(this.bloom);
    const high = this.bloom.materialHighPassFilter, out = new OutputPass();
    high.fragmentShader = high.fragmentShader.replace('float v = luminance', clean('texel.rgb') + '\nfloat v = luminance');
    out.material.fragmentShader = out.material.fragmentShader.replace('// tone mapping', // oude shadertaal, zonder bits
      'for ( int i = 0; i < 3; i ++ ) { float v = gl_FragColor[ i ]; gl_FragColor[ i ] = v >= 0.0 && v < 65000.0 ? v : 0.0; }\n// tone mapping');
    composer.addPass(out);
    this.grainPass = new ShaderPass(PhotoShader);
    composer.addPass(this.grainPass);
    this.composer = composer;
    this.resize();
  }

  // De telefoon kan de grafische chip afpakken (te weinig geheugen, andere app). Dan blijft het beeld zwart.
  // Meestal komt hij vanzelf terug en gaan we zuiniger verder; anders opnieuw laden, ook zuiniger.
  _watchContext(canvas) {
    let timer = null;
    const saved = () => { try { return sessionStorage.getItem('zuinig'); } catch { return null; } };
    const reload = () => location.reload();
    if (saved()) { this.maxScale = this._top = this.scale = Math.min(this.maxScale, 0.85); this.quality = 0; this._drops = 3; this.mirror.setQuality(0); giUniforms.uRelief.value = 0; }
    canvas.addEventListener('webglcontextlost', () => {
      this.lost++;
      try { sessionStorage.setItem('zuinig', '1'); } catch { /* dan zonder */ }
      showMessage('Het beeld viel weg\nEven geduld…');
      clearTimeout(timer);
      timer = setTimeout(() => { showMessage('Het beeld viel weg\nTik om opnieuw te laden'); window.addEventListener('pointerup', reload, { once: true }); }, 5000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(timer); window.removeEventListener('pointerup', reload); hideMessage();
      this.maxScale = this._top = this.scale = Math.min(this.scale, 0.85); this._drops = 3;
      this.quality = 0; this.mirror.setQuality(0); giUniforms.uRelief.value = 0;
      this.resize();
    });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.scale);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.scale);
      this.composer.setSize(w, h);
      if (this.grainPass) this.grainPass.uniforms.uRes.value.set(w * this.scale, h * this.scale);
    }
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  // Dynamische resolutie: zakt als de telefoon het niet trekt, stijgt als er ruimte is. Een stand die te zwaar
  // bleek, wordt pas na een minuut weer geprobeerd: elke wissel kost geheugen en een hapering.
  // Altijd vóór het tekenen: een andere maat wist het scherm.
  _adapt(dt, now) {
    if (now - this._topT > 60000) { this._topT = now; this._top = Math.min(this.maxScale, this._top + 0.1); }
    this._frameTimes.push(dt);
    if (this._frameTimes.length > 120) this._frameTimes.shift();
    if (now - this._lastAdjust < 2000 || this._frameTimes.length < 60) return;
    const avg = this._frameTimes.reduce((a, b) => a + b, 0) / this._frameTimes.length;
    let s = this.scale, q = this.quality;
    // te traag: eerst de spiegelingen zuiniger, dan de resolutie; loopt het ruim, dan in omgekeerde volgorde terug
    if (avg > 0.026 && q > 0 && (q > 1 || s <= 0.85)) { q--; this._drops++; }
    else if (avg < 0.0172 && s >= this._top && q < 2 && this._drops < 3) q++;
    if (q !== this.quality) { this.quality = q; this.mirror.setQuality(q); giUniforms.uRelief.value = q > 0 ? 1 : 0; this._frameTimes.length = 0; }
    else if (avg > 0.026 && s > 0.6) { this._top = Math.max(0.6, s - 0.1); this._topT = now; s = Math.max(0.6, s - 0.15); }
    else if (avg < 0.017 && s < this._top) s = Math.min(this._top, s + 0.1);
    if (s !== this.scale) {
      this.scale = s;
      this.resize();
      this._frameTimes.length = 0;
    }
    this._lastAdjust = now;
    if (this.stats) this.stats.textContent = `${(1 / avg).toFixed(0)} fps  schaal ${this.scale.toFixed(2)}  kwaliteit ${this.quality}  calls ${this.renderer.info.render.calls}  beeld kwijt ${this.lost}x`;
  }

  render(dt, time) {
    this._adapt(dt, performance.now());
    this.grainPass.uniforms.uTime.value = time;
    giUniforms.uGiTime.value = time % 1000;
    this.mirror.render(this.renderer, this.scene, this.camera, window.innerWidth * this.scale, window.innerHeight * this.scale);
    this.composer.render(dt);
  }
}
