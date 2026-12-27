import * as THREE from 'three';
import { hold } from './model.js';

// Waar de hagel neerkomt: gaatjes die blijven zitten, plus stof, vonkjes en kruitdamp.
// Om te weten wat er precies geraakt wordt, tekent de videokaart één klein beeldje (48x48) van plek en
// richting van het oppervlak rond het mikpunt; dat is ook op een telefoon veel sneller dan alles nameten.

const SIZE = 48, MAX = 96, PUFFS = 90, LAYER = 3;

const probeMat = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `varying vec3 vP; void main() { vec4 p = vec4( position, 1.0 );
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    p = modelMatrix * p; vP = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `varying vec3 vP; void main() {
    vec3 n = normalize( cross( dFdx( vP ), dFdy( vP ) ) ); n /= abs( n.x ) + abs( n.y ) + abs( n.z );
    vec2 e = n.z >= 0.0 ? n.xy : ( 1.0 - abs( n.yx ) ) * vec2( n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0 );
    e = floor( ( e * 0.5 + 0.5 ) * 2047.0 + 0.5 );
    gl_FragColor = vec4( vP, e.x * 2048.0 + e.y + 1.0 ); }`,
});

function holeTextures() {
  const N = 128, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = N;
  const g = c.getContext('2d'), h = b.getContext('2d'), im = g.createImageData(N, N), hm = h.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, a = Math.atan2(v, u), r = Math.hypot(u, v), o = (y * N + x) * 4;
    const jag = 1 + 0.1 * Math.sin(a * 2 + 1) + 0.07 * Math.sin(a * 3 + 2.3) + 0.06 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 0.7), q = r / jag;
    const hole = 1 - THREE.MathUtils.smoothstep(q, 0.2, 0.28), chip = 1 - THREE.MathUtils.smoothstep(q, 0.42, 0.52), soot = Math.max(0, 1 - r) ** 2 * 0.55;
    const grain = 0.8 + 0.4 * Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1), l = hole > 0.5 ? 6 : 150 * grain * (0.65 + 0.35 * q / 0.5);
    const col = chip > 0.4 ? l : 8;
    im.data[o] = col; im.data[o + 1] = col * 0.95; im.data[o + 2] = col * 0.87; im.data[o + 3] = 255 * Math.max(hole, chip * 0.92, soot);
    hm.data[o] = hm.data[o + 1] = hm.data[o + 2] = 255 * (hole ? (1 - hole) * 0.4 : 1 - chip * (1 - q) * 0.9); hm.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); h.putImageData(hm, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return [t, new THREE.CanvasTexture(b)];
}

export class Impacts {
  constructor(scene, env) {
    this.scene = scene;
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.cam = new THREE.PerspectiveCamera(9, 1, 0.05, 60); this.cam.layers.set(LAYER);
    this.mat = probeMat();
    const [map, bump] = holeTextures();
    const q = new THREE.PlaneGeometry(1, 1);
    this.holes = new THREE.InstancedMesh(q, new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMap: env, envMapIntensity: 0.3 }), MAX);
    this.holes.count = 0; this.holes.receiveShadow = true; this.holes.renderOrder = 1; hold(this.holes);
    scene.add(this.holes);
    this.next = 0; this.onDoor = [];

    // wolkjes: midden, grootte, kleur en doorzichtigheid per stuk; draaien altijd naar je toe
    const pg = new THREE.InstancedBufferGeometry(); pg.index = q.index; pg.setAttribute('position', q.attributes.position);
    this.pPos = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); this.pCol = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
    pg.setAttribute('puff', this.pPos); pg.setAttribute('tint', this.pCol); pg.instanceCount = 0;
    this.puffs = hold(new THREE.Mesh(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 puff; attribute vec4 tint; varying vec2 vQ; varying vec4 vC; varying float vS; void main() { vQ = position.xy * 2.0; vC = tint; vS = puff.x * 7.0 + puff.z * 5.0;
        vec4 p = viewMatrix * vec4( puff.xyz, 1.0 ); p.xy += position.xy * puff.w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vS; void main() { float r = length( vQ ), a = atan( vQ.y, vQ.x );
        float n = 0.82 + 0.18 * sin( a * 3.0 + vS ) * sin( a * 5.0 - vS * 2.0 + r * 4.0 ); float d = smoothstep( n, 0.0, r );
        gl_FragColor = vec4( vC.rgb, vC.a * d * d ); }`,
    })));
    this.puffs.renderOrder = 3;
    scene.add(this.puffs);
    this.list = [];
  }

  // na het bouwen van het level: wat kan geraakt worden (niets doorzichtigs, geen lucht, geen eigen wapen)
  register() {
    this.scene.traverse((o) => {
      if (!o.isMesh || o.userData.noHit || o.userData.noMirror) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (ms.some((m) => (m.transparent && (m.depthWrite === false || m.opacity < 0.5)) || m.side === THREE.BackSide || m.blending === THREE.AdditiveBlending)) return;
      o.layers.enable(LAYER);
    });
  }

  // dirs: richtingen van de korrels; doors: [{ pivot, meshes }]; light: hoe helder het stof oplicht
  async shoot(renderer, camera, dirs, doors, light) {
    const c = this.cam, s = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget(), bg = this.scene.background, tone = renderer.toneMapping;
    c.position.setFromMatrixPosition(camera.matrixWorld); c.quaternion.setFromRotationMatrix(camera.matrixWorld); c.updateMatrixWorld();
    const origin = c.position.clone(), inv = c.matrixWorldInverse.clone(), px = new Float32Array(SIZE * SIZE * 4), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
    this.scene.background = null; this.scene.overrideMaterial = this.mat;
    renderer.setRenderTarget(this.target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(this.scene, c);
    this.scene.overrideMaterial = null; this.scene.background = bg; renderer.shadowMap.autoUpdate = s; renderer.toneMapping = tone;
    renderer.setRenderTarget(old); renderer.setClearColor(color, alpha);
    try { await renderer.readRenderTargetPixelsAsync(this.target, 0, 0, SIZE, SIZE, px); } catch { return; }
    const f = 1 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2)), v = new THREE.Vector3(), ray = new THREE.Raycaster();
    for (const d of dirs) {
      v.copy(d).transformDirection(inv);
      const i = Math.floor((v.x / -v.z * f * 0.5 + 0.5) * SIZE), j = Math.floor((v.y / -v.z * f * 0.5 + 0.5) * SIZE);
      if (i < 0 || j < 0 || i >= SIZE || j >= SIZE) continue;
      const o = (j * SIZE + i) * 4; if (px[o + 3] < 1) continue;
      const code = px[o + 3] - 1, ex = Math.floor(code / 2048) / 2047 * 2 - 1, ey = (code % 2048) / 2047 * 2 - 1, n = new THREE.Vector3(ex, ey, 1 - Math.abs(ex) - Math.abs(ey));
      if (n.z < 0) { const x = n.x; n.x = (1 - Math.abs(n.y)) * (x >= 0 ? 1 : -1); n.y = (1 - Math.abs(x)) * (n.y >= 0 ? 1 : -1); }
      n.normalize(); if (n.dot(d) > 0) n.negate();
      // vlak door het gemeten punt snijden met de echte baan van de korrel
      const q = new THREE.Vector3(px[o], px[o + 1], px[o + 2]), dn = d.dot(n);
      let t = Math.abs(dn) > 0.08 ? q.dot(n) / dn : q.length(); if (Math.abs(t - q.length()) > 0.15) t = q.length();
      const p = origin.clone().addScaledVector(d, t);
      if (p.y < -0.25) continue; // het water
      let door = null;
      for (const k of doors) { if (k.pivot.position.distanceTo(p) > 3) continue; ray.set(origin, d); ray.far = t + 0.06; const hit = ray.intersectObjects(k.meshes, false)[0]; if (hit && hit.distance > t - 0.06) door = k.pivot; }
      this._hole(p, n, t, door);
      this._dust(p, n, light, dirs.length);
    }
  }

  _hole(p, n, dist, pivot) {
    const i = this.next; this.next = (i + 1) % MAX;
    const s = (0.032 + Math.random() * 0.022) * Math.min(1.5, 1 + dist * 0.05), z = n, x = new THREE.Vector3(0, 1, 0); if (Math.abs(n.y) > 0.9) x.set(1, 0, 0);
    x.cross(z).normalize(); const y = z.clone().cross(x), a = Math.random() * 6.28, X = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), Y = z.clone().cross(X);
    const m = new THREE.Matrix4().makeBasis(X.multiplyScalar(s), Y.multiplyScalar(s), z).setPosition(p.clone().addScaledVector(n, 0.002));
    this.holes.setMatrixAt(i, m); this.holes.instanceMatrix.needsUpdate = true; this.holes.count = Math.max(this.holes.count, i + 1);
    this.onDoor = this.onDoor.filter((q) => q.i !== i);
    if (pivot) { pivot.updateWorldMatrix(true, false); this.onDoor.push({ i, pivot, local: pivot.matrixWorld.clone().invert().multiply(m), last: pivot.rotation.y }); }
  }

  _dust(p, n, light, of) {
    for (let k = 0; k < 2; k++) {
      const v = n.clone().multiplyScalar(0.35 + Math.random() * 0.8); v.x += (Math.random() - 0.5) * 0.4; v.y += (Math.random() - 0.3) * 0.4; v.z += (Math.random() - 0.5) * 0.4;
      this.puff(p.clone().addScaledVector(n, 0.03), v, 0.05, 0.28 + Math.random() * 0.25, 0.7 + Math.random() * 0.9, [0.5 * light, 0.46 * light, 0.4 * light, 0.42], -0.1);
    }
    if (Math.random() < 5 / of) this.puff(p.clone(), n.clone().multiplyScalar(1.5 + Math.random() * 2).add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.4, (Math.random() - 0.5) * 2)), 0.014, 0.004, 0.25 + Math.random() * 0.2, [4, 2, 0.7, 1], -6);
  }

  puff(pos, vel, s0, s1, life, tint, g = 0) {
    if (this.list.length >= PUFFS) this.list.shift();
    this.list.push({ pos, vel, s0, s1, life, tint, g, t: 0 });
  }

  update(dt) {
    let k = 0;
    this.list = this.list.filter((q) => (q.t += dt) < q.life);
    for (const q of this.list) {
      const u = q.t / q.life, drag = q.g < -1 ? 0.5 : 3.5;
      q.vel.multiplyScalar(Math.exp(-drag * dt)); q.vel.y += q.g * dt; q.pos.addScaledVector(q.vel, dt);
      this.pPos.setXYZW(k, q.pos.x, q.pos.y, q.pos.z, q.s0 + (q.s1 - q.s0) * Math.sqrt(u));
      this.pCol.setXYZW(k++, q.tint[0], q.tint[1], q.tint[2], q.tint[3] * (1 - u) * (1 - u));
    }
    this.puffs.geometry.instanceCount = k; this.puffs.visible = k > 0;
    this.pPos.needsUpdate = this.pCol.needsUpdate = k > 0;
    // gaatjes in een deur draaien met de deur mee
    for (const d of this.onDoor) if (d.pivot.rotation.y !== d.last) {
      d.last = d.pivot.rotation.y; d.pivot.updateWorldMatrix(true, false);
      this.holes.setMatrixAt(d.i, new THREE.Matrix4().multiplyMatrices(d.pivot.matrixWorld, d.local)); this.holes.instanceMatrix.needsUpdate = true;
    }
  }
}
