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

// Een lamp die ergens niet schijnt (te ver weg, buiten de bundel of uit), slaat de telefoon daar helemaal over.
// Anders rekent hij voor elk beeldpunt alle zes de lampen door.
{
  const C = THREE.ShaderChunk, src = C.lights_fragment_begin, call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  let out = src.replaceAll(call, `if ( directLight.visible ) ${call}`);
  // de vlek van de zaklamp alleen opzoeken waar hij valt
  out = out.replace('spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );', 'spotColor = directLight.visible && inSpotLightMap ? texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy ) : vec4( 0.0 );');
  C.lights_fragment_begin = out;
}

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

// Videoband: het beeld van een oude camcorder. Kleuren lopen uit, beeldlijnen, ruis en af en toe een storing.
// Het verbergt dat het spel eronder in een lagere resolutie getekend wordt; dat is de snelheidswinst.
const TAPE = /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uGlitch;
    uniform float uCold;
    varying vec2 vUv;
    const float LINES = 480.0;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float hash1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
    vec3 toYIQ(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312))); }
    vec3 toRGB(vec3 y) { return vec3(y.x + 0.956 * y.y + 0.621 * y.z, y.x - 0.272 * y.y - 0.647 * y.z, y.x - 1.106 * y.y + 1.703 * y.z); }
    void main() {
      float t = mod(uTime, 600.0), line = floor(vUv.y * LINES);
      vec2 uv = vUv;
      // zachte golving, een schokje per lijn, een storing die langzaam omhoog loopt en de kopwisseling onderaan
      float band = smoothstep(0.05, 0.0, abs(uv.y - fract(-t * 0.055))) * (0.6 + 0.4 * sin(t * 3.0));
      float bottom = smoothstep(0.015, 0.0, vUv.y);
      uv.x += sin(uv.y * 40.0 + t * 1.7) * 0.0006 + sin(uv.y * 7.0 - t * 0.6) * 0.0008 + (hash1(line + floor(t * 30.0) * 7.0) - 0.5) * 0.0004
        + band * (hash1(line + floor(t * 24.0)) - 0.3) * 0.004 + bottom * (0.008 + hash1(line + floor(t * 50.0)) * 0.01)
        + uGlitch * (hash1(line * 0.3 + floor(t * 20.0)) - 0.5) * 0.06;
      // helderheid bijna scherp, kleur breed uitgesmeerd en iets naar rechts
      float px = 0.0016;
      vec3 a = toYIQ(texture2D(tDiffuse, uv).rgb), b = toYIQ(texture2D(tDiffuse, uv - vec2(px, 0.0)).rgb), c1 = toYIQ(texture2D(tDiffuse, uv + vec2(px, 0.0)).rgb);
      vec3 d = toYIQ(texture2D(tDiffuse, uv - vec2(px * 3.5, 0.0)).rgb), e = toYIQ(texture2D(tDiffuse, uv - vec2(px * 6.0, 0.0)).rgb);
      float y = a.x * 0.6 + (b.x + c1.x) * 0.2; y += (a.x - (d.x + c1.x) * 0.5) * 0.2; // randen krijgen het lichte lijntje van een camcorder
      vec3 c = toRGB(vec3(max(y, 0.0), (a.yz * 1.6 + b.yz + c1.yz + d.yz + e.yz * 0.6) * 0.185));
      float n = hash(vec2(floor(vUv.x * 1000.0), line) + fract(t * 7.31) * 100.0) - 0.5, l = dot(c, vec3(0.299, 0.587, 0.114));
      c += band * (0.012 + n * 0.02);
      c = mix(c, vec3(hash(vec2(floor(vUv.x * 300.0), line) + t)) * 0.6, bottom * 0.45);
      float drop = step(0.9994, hash1(line * 1.37 + floor(t * 12.0))); // wit streepje
      c += drop * smoothstep(0.05, 0.0, abs(vUv.x - hash1(line + floor(t * 12.0) * 5.7))) * 0.45;
      if (uCold > 0.0) c = mix(c, mix(l * vec3(0.8, 0.98, 1.2) + vec3(0.012, 0.019, 0.03), c, 0.12 + 0.88 * smoothstep(0.05, 0.2, c.r - c.b)), uCold); // de band smeert kleur uit: eerder warm
      c += n * uGrain * 0.45 * (1.2 - l) * smoothstep(-0.03, 0.12, l); // in het zwart valt korrel het meest op: daar bijna niets
      c *= mod(floor(gl_FragCoord.y), 2.0) < 1.0 ? 0.975 : 1.01; // beeldlijnen, precies op de schermpunten (anders ontstaan er brede strepen)
      c = c * vec3(0.95, 0.985, 1.0) + vec3(0.012, 0.015, 0.019); // zwart is op band nooit helemaal zwart
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVignette * smoothstep(0.12, 0.62, dot(q, q));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
`;

// Standen van zuinig naar mooi. scale: scherpte van het 3D-beeld, msaa: gladde randen, mirror: spiegelbeelden,
// relief: diepte in de straatstenen, shadow: scherpte van de zaklampschaduw
const STEPS = [
  { scale: 0.45, msaa: 0, mirror: 0, relief: 0, shadow: 512 },
  { scale: 0.55, msaa: 0, mirror: 0, relief: 0, shadow: 512 },
  { scale: 0.7, msaa: 2, mirror: 0, relief: 0, shadow: 512 },
  { scale: 0.7, msaa: 2, mirror: 1, relief: 0, shadow: 1024 },
  { scale: 0.85, msaa: 4, mirror: 1, relief: 1, shadow: 1024 },
  { scale: 1, msaa: 4, mirror: 2, relief: 1, shadow: 1024 },
  { scale: 1.5, msaa: 4, mirror: 2, relief: 1, shadow: 1024 },
];
const TAPE_MAX = 1; // onder de videoband heeft nog scherper geen zin
const TAPE_SCREEN = 1.5; // de band zelf is fijner dan het 3D-beeld, anders worden korrel en beeldlijnen grove blokjes
const SLOW = 1 / 27; // net onder 30: in de spaarstand geeft een telefoon nooit meer dan 30
const SHARP = 3, SLOW_SHARP = 1 / 42; // boven deze stand gaat soepel vóór scherp: daar eerder terug
const FAST = 1 / 50, SAVE = 'flat-kwaliteit';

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

    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.mirror = new Mirror();
    this.composer = null;
    this.grainPass = null;
    this.tape = false; // videobandfilter (Opties)
    this.maxStep = this.dpr > 1 ? STEPS.length - 1 : STEPS.length - 2;
    // een telefoon begint in het midden, of waar hij de vorige keer op uitkwam
    let first = window.matchMedia?.('(pointer: coarse)').matches ? 3 : 5;
    try { const k = parseInt(localStorage.getItem(SAVE), 10); if (k >= 0 && k <= this.maxStep) first = k; } catch { /* privévenster */ }
    this.step = Math.min(first, this.maxStep);
    this.fps = 0; this._last = 0; this._n = 0; this._sum = 0; this._good = 0; this._ceil = this.maxStep; this._ceilT = 0; this._wait = 0;
    this.lost = 0;
    this._watchContext(r.domElement);
    this.stats = document.createElement('div');
    this.stats.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);color:#9f9;font:13px monospace;text-shadow:0 0 3px #000;z-index:21;pointer-events:none;display:none';
    document.body.appendChild(this.stats);
    this.debug = new URLSearchParams(location.search).has('debug');
    this.showStats(false);
    window.addEventListener('resize', () => this.resize());
  }

  showStats(on) { this.stats.style.display = on || this.debug ? 'block' : 'none'; }

  setTape(on) {
    if (on === this.tape) return;
    this.tape = on;
    if (this.grainPass) this._look();
    this._apply();
  }

  _look() { const m = this.grainPass.material; m.fragmentShader = this.tape ? TAPE : PhotoShader.fragmentShader; m.needsUpdate = true; }

  setScene(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    // genoeg bereik voor felle lampen; gladde randen (MSAA) alleen in de 3D-pass zelf
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    // gloed rond lampen en verlichte ramen (op een kwart van de resolutie: hij is toch wazig)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.28, 0.65, 1.0);
    const size = this.bloom.setSize; this.bloom.setSize = function (w, h) { size.call(this, Math.max(64, w / 2), Math.max(32, h / 2)); };
    // de gloed wordt pas bij het eindbeeld opgeteld; anders moet het hele 3D-beeld met gladde randen nog een keer langs
    const quad = this.bloom._fsQuad, draw = quad.render, blend = this.bloom.blendMaterial;
    quad.render = function (r) { if (this.material !== blend) draw.call(this, r); };
    composer.addPass(this.bloom);
    const high = this.bloom.materialHighPassFilter, out = new OutputPass();
    // De gloed is vier keer zo klein als het beeld. Met één meting per punt vallen verre lampen er bij elke beweging
    // tussendoor en knippert hun gloed. Vier metingen samen dekken alle beeldpunten, en de grens is zacht.
    high.uniforms.smoothWidth.value = 0.6;
    high.fragmentShader = `uniform sampler2D tDiffuse; uniform float luminosityThreshold, smoothWidth; varying vec2 vUv;
      vec3 tap(vec2 o) { vec3 c = texture2D(tDiffuse, vUv + o / vec2(textureSize(tDiffuse, 0))).rgb; ${clean('c')} return c * smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, luminance(c)); }
      void main() { gl_FragColor = vec4((tap(vec2(-1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0))) * 0.25, 1.0); }`;
    out.uniforms.tBloom = { value: this.bloom.renderTargetsHorizontal[0].texture };
    out.material.fragmentShader = out.material.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, tBloom;')
      .replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv ) + texture2D( tBloom, vUv );').replace('// tone mapping', // oude shadertaal, zonder bits
      'for ( int i = 0; i < 3; i ++ ) { float v = gl_FragColor[ i ]; gl_FragColor[ i ] = v >= 0.0 && v < 65000.0 ? v : 0.0; }\n// tone mapping');
    composer.addPass(out);
    this.grainPass = new ShaderPass(PhotoShader);
    composer.addPass(this.grainPass);
    this.composer = composer;
    if (this.tape) this._look();
    this._apply();
  }

  // De telefoon kan de grafische chip afpakken (te weinig geheugen, andere app). Dan blijft het beeld zwart.
  // Meestal komt hij vanzelf terug en gaan we zuiniger verder; anders opnieuw laden, ook zuiniger.
  _watchContext(canvas) {
    let timer = null;
    const saved = () => { try { return sessionStorage.getItem('zuinig'); } catch { return null; } };
    const reload = () => location.reload();
    const careful = () => { this.maxStep = this._ceil = Math.min(this.maxStep, 2); this.step = Math.min(this.step, 1); };
    if (saved()) careful();
    canvas.addEventListener('webglcontextlost', () => {
      this.lost++;
      try { sessionStorage.setItem('zuinig', '1'); } catch { /* dan zonder */ }
      showMessage('Het beeld viel weg\nEven geduld…');
      clearTimeout(timer);
      timer = setTimeout(() => { showMessage('Het beeld viel weg\nTik om opnieuw te laden'); window.addEventListener('pointerup', reload, { once: true }); }, 5000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(timer); window.removeEventListener('pointerup', reload); hideMessage();
      careful(); this._apply();
    });
  }

  // Stand toepassen. Alleen het 3D-beeld verandert van maat; het scherm zelf houdt zijn maat en valt dus niet weg.
  _apply() {
    const q = STEPS[this.step];
    this.scale = Math.min(q.scale, this.dpr, this.tape ? TAPE_MAX : 9);
    this.mirror.setQuality(q.mirror);
    giUniforms.uRelief.value = q.relief;
    const L = this.lamp && this.lamp.shadow;
    if (L && L.mapSize.x !== q.shadow) { L.mapSize.set(q.shadow, q.shadow); if (L.map) { L.map.dispose(); L.map = null; } }
    if (this.composer && this.composer.renderTarget2.samples !== q.msaa) { this.composer.renderTarget2.samples = q.msaa; this.composer.renderTarget2.dispose(); }
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight, r = this.renderer, screen = this.tape ? Math.min(this.dpr, TAPE_SCREEN) : Math.max(this.scale, 1);
    if (this._w !== w || this._h !== h || this._screen !== screen) { this._w = w; this._h = h; this._screen = screen; r.setPixelRatio(screen); r.setSize(w, h); }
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

  // Kijkt elke seconde hoe snel het loopt. Te traag: meteen omlaag, bij flink te traag een paar standen tegelijk.
  // Ruim snel genoeg: na een paar seconden een stand omhoog. Een stand die te zwaar bleek, komt pas na een minuut terug.
  _adapt(now) {
    const dt = (now - this._last) / 1000; this._last = now;
    if (dt > 0.7 || dt <= 0) { this._n = this._sum = 0; return; } // tabblad was weg of het spel laadde iets
    this._n++; this._sum += dt;
    if (this._sum < 1) return;
    const avg = this._sum / this._n; this._n = this._sum = 0;
    this.fps = 1 / avg;
    if (now - this._ceilT > (this._ceil < SHARP ? 60000 : 240000)) { this._ceilT = now; this._ceil = Math.min(this.maxStep, this._ceil + 1); }
    let s = this.step; const slow = s > SHARP ? SLOW_SHARP : SLOW;
    if (this._wait > 0) this._wait--; // de eerste seconde na een wissel telt niet
    else if (avg > slow && s > 0) { this._ceil = s - 1; this._ceilT = now; s = Math.max(0, s - (avg > SLOW * 2 ? 3 : avg > SLOW * 1.4 ? 2 : 1)); this._good = 0; }
    else if (avg < FAST && s < this._ceil) { if (++this._good >= 4) { s++; this._good = 0; } }
    else this._good = 0;
    if (s !== this.step) {
      this.step = s; this._wait = 1; this._apply();
      try { localStorage.setItem(SAVE, s); } catch { /* privévenster */ }
    }
    this.stats.textContent = `${Math.round(this.fps)} beelden per seconde · stand ${this.step + 1} van ${this.maxStep + 1}${this.debug ? ` · schaal ${this.scale} · ${this.info || ''} · beeld kwijt ${this.lost}x` : ''}`;
  }

  // Altijd eerst bijstellen, dan tekenen: een andere maat wist het scherm.
  render(dt, time) {
    this._adapt(performance.now());
    this.grainPass.uniforms.uTime.value = time;
    giUniforms.uGiTime.value = time % 1000;
    const i = this.renderer.info; i.autoReset = false; i.reset();
    this.mirror.render(this.renderer, this.scene, this.camera, window.innerWidth * this.scale, window.innerHeight * this.scale);
    this.composer.render(dt);
    if (this.debug) this.info = `${i.render.calls} opdrachten, ${Math.round(i.render.triangles / 1000)}k driehoeken`;
  }
}
