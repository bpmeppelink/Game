import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Filmkorrel + vignet in één goedkope pass.
const GrainVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.028 },
    uVignette: { value: 0.55 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // vignet: randen donkerder, iets ovaal voor landscape
      vec2 d = (vUv - 0.5) * vec2(1.25, 1.0);
      float v = smoothstep(0.85, 0.2, length(d) * (0.6 + uVignette));
      c.rgb *= mix(1.0 - uVignette, 1.0, v);
      // korrel: sterker in de schaduwen, zoals echte film
      float n = hash(vUv * 1000.0 + fract(uTime * 7.31) * 100.0) - 0.5;
      float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb += n * uGrain * (1.2 - lum);
      gl_FragColor = c;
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
    this.grainPass = new ShaderPass(GrainVignetteShader);
    composer.addPass(this.grainPass);
    composer.addPass(new OutputPass());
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
