import * as THREE from 'three';
import { hold } from './model.js';

// Het vuur uit de loop: een vuurtong naar voren, vlammen opzij en gloeiende kruitkorrels.
// Alles is één mesh; de videokaart rekent de beweging zelf uit met uAge (seconden sinds het schot).
// Ruimte van het wapen: x is vooruit. De rook komt uit impacts.js.

const JET = 13, SIDE = 9, SPARKS = 34, LAST = 0.5; // LAST: daarna is de laatste vonk uit

export class MuzzleFire {
  constructor(x) {
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), n = JET + SIDE + SPARKS;
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    const kind = new Float32Array(n * 2), rand = new Float32Array(n * 4).map(() => Math.random());
    for (let i = 0; i < n; i++) {
      const k = i < JET ? 0 : i < JET + SIDE ? 1 : 2;
      kind[i * 2] = k; kind[i * 2 + 1] = k === 0 ? i / (JET - 1) : k === 1 ? (i - JET) / SIDE : 0;
    }
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 2)); g.setAttribute('rand', new THREE.InstancedBufferAttribute(rand, 4));
    this.age = 99; this.first = false;
    this.u = { uAge: { value: 99 }, uSeed: { value: 0 }, uSize: { value: 1 } };
    this.mesh = hold(new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // dekkend waar het heet is, gloed eromheen
      vertexShader: `attribute vec2 kind; attribute vec4 rand; uniform float uAge, uSeed, uSize; varying vec2 vQ; varying vec3 vF;
        void main() {
          vec4 r = fract( rand + uSeed * vec4( 0.618, 0.414, 0.732, 0.236 ) ); float t = uAge, a = r.x * 6.283, size, life; vec3 p, tail = vec3( 0.0 );
          vec2 ring = vec2( cos( a ), sin( a ) );
          if ( kind.x < 0.5 ) { // vuurtong: dikker in het midden, dooft bij de loop het eerst
            float k = kind.y; life = 0.075 + 0.075 * k * ( 0.6 + 0.4 * r.w );
            p = vec3( ( 0.04 + 0.85 * k ) * ( 1.0 - exp( -( t + 0.012 ) / 0.014 ) ), ring * 0.07 * k * r.y + vec2( 0.25 * t, 0.0 ) );
            size = mix( 0.075, 0.25, smoothstep( 0.0, 0.55, k ) * ( 1.0 - 0.45 * smoothstep( 0.6, 1.0, k ) ) ) * ( 0.8 + 0.4 * r.z ) * ( 0.75 + 4.0 * t );
          } else if ( kind.x < 1.5 ) { // vlammen opzij
            float b = kind.y * 6.283 + ( r.x - 0.5 ) * 0.9; life = 0.05 + 0.05 * r.w;
            vec3 d = normalize( vec3( 0.35 + 0.5 * r.y, cos( b ), sin( b ) ) ); float l = ( 0.12 + 0.2 * r.z ) * ( 1.0 - exp( -( t + 0.012 ) / 0.013 ) );
            p = d * l; tail = d * l * 0.75; size = 0.05 + 0.035 * r.w;
          } else { // vonken
            life = 0.1 + 0.38 * r.w * r.w; vec3 d = normalize( vec3( 1.0, ring * ( 0.12 + 0.75 * r.y * r.y ) ) ); float v = 4.0 + 9.0 * r.z, s = ( 1.0 - exp( -5.0 * t ) ) / 5.0;
            p = d * v * s; p.y -= 2.2 * t * t; tail = d * v * exp( -5.0 * t ) * 0.016; size = 0.0032 + 0.003 * r.x;
          }
          float u = t / life; vF = vec3( u, r.y * 17.0 + uSeed, kind.x ); vQ = position.xy;
          p *= kind.x < 1.5 ? uSize : 1.0; tail *= kind.x < 1.5 ? uSize : 1.0; size *= kind.x < 1.5 ? uSize : 1.0;
          vec4 c = modelViewMatrix * vec4( p, 1.0 ); vec3 e = mat3( modelViewMatrix ) * tail; float l = length( e.xy );
          vec2 y = l > 1e-4 ? e.xy / l : vec2( 0.0, 1.0 ), x = vec2( y.y, -y.x );
          c.xy += x * position.x * size + y * position.y * ( size + l );
          gl_Position = projectionMatrix * c;
          gl_Position.z = ( gl_Position.z + gl_Position.w ) * 0.06 - gl_Position.w; // net als het wapen vóór de wereld
          if ( u >= 1.0 ) gl_Position = vec4( 0.0, 0.0, -2.0, 1.0 );
        }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vF;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
        void main() {
          float r = length( vQ ), u = vF.x; if ( r > 1.0 ) discard;
          if ( vF.z > 1.5 ) { float d = ( 1.0 - r ) * ( 1.0 - u ); gl_FragColor = vec4( mix( vec3( 3.0, 0.5, 0.06 ), vec3( 6.0, 2.8, 0.8 ), 1.0 - u ) * d * 1.6, 0.0 ); return; }
          vec2 q = vQ * 2.1 + vF.y; float f = n( q ) * 0.6 + n( q * 2.3 + 7.0 ) * 0.3 + n( q * 5.1 ) * 0.1;
          float d = 1.0 - r + ( f - 0.5 ) * 1.5 * smoothstep( 0.0, 0.5, r ) - u * u * 0.75; d *= smoothstep( 1.0, 0.75, r );
          float heat = clamp( d * 1.25 * ( 1.0 - 0.55 * u ), 0.0, 1.0 ), a = smoothstep( 0.04, 0.4, d );
          vec3 c = mix( vec3( 0.3, 0.025, 0.003 ), vec3( 1.05, 0.2, 0.012 ), smoothstep( 0.05, 0.4, heat ) ); c = mix( c, vec3( 2.1, 1.05, 0.28 ), smoothstep( 0.45, 1.0, heat ) );
          gl_FragColor = vec4( c * a, a * 0.88 );
        }`,
    })));
    this.mesh.position.x = x; this.mesh.renderOrder = 5;
  }

  shoot() { this.age = 0; this.first = true; this.u.uSeed.value = Math.random() * 50; this.u.uSize.value = 0.9 + Math.random() * 0.25; }

  // warm: wel tekenen maar niets laten zien, zodat het eerste schot niet hapert
  update(dt, warm) {
    if (this.first) this.first = false; else this.age += Math.min(dt, 0.034); // op een trage telefoon blijft de vuurstoot een paar beelden staan
    this.u.uAge.value = this.age; this.mesh.visible = this.age < LAST || warm;
  }
}
