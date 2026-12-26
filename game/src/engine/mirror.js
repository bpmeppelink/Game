import * as THREE from 'three';
import { giUniforms } from './gi.js';

// Echte spiegelingen in plassen, natte stenen en water. De omgeving wordt nog een keer getekend
// vanuit een camera onder de grond (klein beeld, zonder nieuwe schaduwen, om het andere beeldje).
// gi.js volgt per pixel de weerkaatste kijklijn en zoekt op wat die in dit beeld raakt.
// Alleen voorwerpen op de gekozen laag doen mee: laag 1 = buiten, laag 2 = in de woning.

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Mirror {
  constructor() {
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.PerspectiveCamera();
    this.cam.matrixAutoUpdate = false;
    this.on = false; this.y = 0; this.scale = 0.36; this.every = 2; this.n = 0; this.enabled = true;
    this._plane = new THREE.Plane(); this._clip = new THREE.Vector4(); this._q = new THREE.Vector4();
  }

  // y: hoogte van de vloer; layer: wat er spiegelt; reach: hoe ver weg dat ongeveer staat (meters)
  set(on, y = 0, layer = 1, reach = 12) {
    if (on && (!this.on || this.y !== y)) this.n = 0;
    this.on = on; this.y = y; this.cam.layers.set(layer);
    giUniforms.uMirrorCfg.value.set(on && this.enabled ? 1 : 0, y, reach, 5);
  }

  setQuality(q) {
    this.enabled = q > 0; this.scale = q > 1 ? 0.36 : 0.24; this.every = q > 1 ? 2 : 3; this.n = 0;
    giUniforms.uMirrorCfg.value.x = this.on && this.enabled ? 1 : 0;
  }

  render(renderer, scene, camera, w, h) {
    if (!this.on || !this.enabled || this.n++ % this.every) return;
    const W = Math.max(64, Math.round(w * this.scale)), H = Math.max(64, Math.round(h * this.scale));
    if (this.target.width !== W || this.target.height !== H) this.target.setSize(W, H);
    camera.updateMatrixWorld();
    const c = this.cam, y = this.y;
    // camera gespiegeld in de vloer: hoogte om, kijkhoek omgekeerd
    const p = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), r = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(r), up = new THREE.Vector3(0, 1, 0).applyMatrix4(r);
    p.y = 2 * y - p.y; look.y *= -1; up.y *= -1;
    c.matrixWorld.lookAt(p, p.clone().add(look), up.negate()).setPosition(p);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // voorste snijvlak = de vloer, zodat niets onder de grond meedoet
    this._plane.set(new THREE.Vector3(0, 1, 0), -y - 0.01).applyMatrix4(c.matrixWorldInverse);
    const k = this._clip.set(this._plane.normal.x, this._plane.normal.y, this._plane.normal.z, this._plane.constant), m = c.projectionMatrix.elements, q = this._q;
    q.set((Math.sign(k.x) + m[8]) / m[0], (Math.sign(k.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    k.multiplyScalar(2 / k.dot(q));
    m[2] = k.x; m[6] = k.y; m[10] = k.z + 1; m[14] = k.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const auto = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;
    scene.matrixWorldAutoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(old);
    scene.matrixWorldAutoUpdate = true;
    renderer.shadowMap.autoUpdate = auto;
    giUniforms.uMirror.value = this.target.texture;
    giUniforms.uMirrorMat.value.copy(BIAS).multiply(camera.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
