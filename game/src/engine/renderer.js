import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Videoband-look (camcorder): lage resolutie, uitlopende kleuren, beeldlijnen, ruis,
// een trillende "tracking"-band en storing onderaan het beeld. Eén pass na de tonemapping.
const VhsShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uGrain: { value: 0.09 },
    uVignette: { value: 0.5 },
    uGlitch: { value: 0 },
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
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    float hash1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
    vec3 toYIQ(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312))); }
    vec3 toRGB(vec3 y) { return vec3(y.x + 0.956 * y.y + 0.621 * y.z, y.x - 0.272 * y.y - 0.647 * y.z, y.x - 1.106 * y.y + 1.703 * y.z); }
    void main() {
      const float LINES = 300.0;
      float line = floor(vUv.y * LINES);
      vec2 uv = vUv;
      uv.y = (line + 0.5) / LINES;
      float t = uTime;
      // zachte golving van de beeldlijnen + af en toe een schokje per lijn
      float wob = sin(uv.y * 40.0 + t * 1.7) * 0.0009 + sin(uv.y * 7.0 - t * 0.6) * 0.0012;
      float jit = (hash1(line + floor(t * 30.0) * 7.0) - 0.5) * 0.0016;
      // tracking-band die langzaam van onder naar boven loopt
      float bandPos = fract(-t * 0.055);
      float band = smoothstep(0.06, 0.0, abs(uv.y - bandPos)) * (0.6 + 0.4 * sin(t * 3.0));
      float tear = band * (hash1(line + floor(t * 24.0)) - 0.3) * 0.03;
      // storing onderaan (kopwisseling)
      float bottom = smoothstep(0.035, 0.0, vUv.y);
      float hs = bottom * (0.02 + hash1(line + floor(t * 50.0)) * 0.03);
      float glitch = uGlitch * (hash1(line * 0.3 + floor(t * 20.0)) - 0.5) * 0.06;
      uv.x += wob + jit + tear + hs + glitch;
      vec2 px = vec2(1.0 / uRes.x, 0.0);
      // helderheid: smal uitgesmeerd; kleur: breed uitgesmeerd en iets verschoven
      vec3 Y = vec3(0.0);
      Y += toYIQ(texture2D(tDiffuse, uv - px * 2.0).rgb) * 0.2;
      Y += toYIQ(texture2D(tDiffuse, uv).rgb) * 0.45;
      Y += toYIQ(texture2D(tDiffuse, uv + px * 2.0).rgb) * 0.2;
      Y += toYIQ(texture2D(tDiffuse, uv + px * 4.0).rgb) * 0.15;
      vec3 Cc = vec3(0.0);
      for (int i = 0; i < 5; i++) Cc += toYIQ(texture2D(tDiffuse, uv + px * (float(i) * 4.0 - 4.0)).rgb);
      Cc /= 5.0;
      vec3 yiq = vec3(Y.x, Cc.y * 0.78, Cc.z * 0.72);
      vec3 c = toRGB(yiq);
      // band en storing: lichter en ruiziger
      float n = hash(vec2(floor(vUv.x * uRes.x * 0.5), line) + fract(t * 7.31) * 100.0) - 0.5;
      c += band * (0.08 + n * 0.25);
      c = mix(c, vec3(hash(vUv * 300.0 + t)), bottom * 0.5);
      // witte uitvalstreepjes (drop-outs)
      float drop = step(0.9965, hash1(line * 1.37 + floor(t * 12.0))) * step(hash1(line + floor(t * 12.0) * 3.1), 0.6);
      float dx = hash1(line + floor(t * 12.0) * 5.7);
      c += drop * smoothstep(0.08, 0.0, abs(vUv.x - dx)) * 0.7;
      // korrel, sterker in de schaduwen
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c += n * uGrain * (1.3 - lum);
      // beeldlijnen
      c *= 0.9 + 0.1 * sin(vUv.y * LINES * 6.2832);
      // zwart is nooit helemaal zwart op videoband; lichte koele zweem
      c = c * vec3(0.94, 0.98, 1.0) + vec3(0.025, 0.03, 0.035);
      // vignet
      vec2 d = (vUv - 0.5) * vec2(1.25, 1.0);
      float v = smoothstep(0.85, 0.2, length(d) * (0.6 + uVignette));
      c *= mix(1.0 - uVignette, 1.0, v);
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export class Renderer {
  constructor(container) {
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.setClearColor(0x000000);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.5;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    this.renderer = r;

    this.maxScale = Math.min(window.devicePixelRatio || 1, 1.5);
    this.scale = Math.min(1.0, this.maxScale);
    this.composer = null;
    this.grainPass = null;
    this._frameTimes = [];
    this._lastAdjust = 0;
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
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(scene, camera));
    // gloed rond lampen en verlichte ramen (op halve resolutie, goedkoop)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.6, 0.5, 0.85);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.grainPass = new ShaderPass(VhsShader);
    composer.addPass(this.grainPass);
    this.composer = composer;
    this.resize();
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

  // Dynamische resolutie: zakt als de telefoon het niet trekt, stijgt als er ruimte is.
  _adapt(dt, now) {
    this._frameTimes.push(dt);
    if (this._frameTimes.length > 120) this._frameTimes.shift();
    if (now - this._lastAdjust < 2000 || this._frameTimes.length < 60) return;
    const avg = this._frameTimes.reduce((a, b) => a + b, 0) / this._frameTimes.length;
    let s = this.scale;
    if (avg > 0.026 && s > 0.6) s = Math.max(0.6, s - 0.15);
    else if (avg < 0.017 && s < this.maxScale) s = Math.min(this.maxScale, s + 0.1);
    if (s !== this.scale) {
      this.scale = s;
      this.resize();
      this._frameTimes.length = 0;
    }
    this._lastAdjust = now;
    if (this.stats) this.stats.textContent = `${(1 / avg).toFixed(0)} fps  schaal ${this.scale.toFixed(2)}  calls ${this.renderer.info.render.calls}`;
  }

  render(dt, time) {
    this.grainPass.uniforms.uTime.value = time;
    this.composer.render(dt);
    this._adapt(dt, performance.now());
  }
}
