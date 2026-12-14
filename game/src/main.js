import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { Input } from './engine/input.js';
import { Player } from './engine/player.js';
import { AudioSystem } from './engine/audio.js';
import { loadingManager } from './engine/textures.js';
import { goFullscreenLandscape } from './engine/ui.js';
import { Level1 } from './levels/level1/index.js';

const container = document.getElementById('game');
const startEl = document.getElementById('start');
const startText = document.getElementById('start-text');

const renderer = new Renderer(container);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 200);
scene.add(camera);
const player = new Player(camera);
const input = new Input(container);
const engine = { renderer, scene, camera, player, input, audio: null };

const level = new Level1(engine);
level.build();
renderer.setScene(scene, camera);

let loaded = false;
loadingManager.onProgress = (_url, done, total) => { startText.textContent = `Laden… ${Math.round((done / total) * 100)}%`; };
loadingManager.onLoad = () => { loaded = true; startText.textContent = 'Tik om te beginnen'; };
// als alles al in de cache zat
setTimeout(() => { if (!loaded && loadingManager.itemsLoaded >= loadingManager.itemsTotal) loadingManager.onLoad(); }, 50);

// Een eerste beeld renderen (shaders compileren) achter het startscherm
renderer.renderer.compile(scene, camera);

let running = false, starting = false;
async function begin() {
  if (starting || !loaded) return;
  starting = true;
  startText.textContent = '…';
  await goFullscreenLandscape();
  engine.audio = new AudioSystem(camera, scene);
  await engine.audio.init();
  level.start();
  input.onTap = (x, y) => level.onTap(x, y);
  startEl.classList.add('hidden');
  document.getElementById('cam').classList.add('on');
  running = true;
}
startEl.addEventListener('click', begin);

const clock = { t: 0 };
let last = performance.now();
// tijdcode van de "camcorder" (begint bij het indrukken van start)
const tcEl = document.getElementById('tc');
let recT = 0, lastTc = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock.t += dt;
  if (running) {
    const inp = input.read();
    player.update(dt, inp);
    level.update(dt);
    engine.audio.update(dt);
    recT += dt;
    const s = Math.floor(recT), tc = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (tc !== lastTc) { tcEl.textContent = tc; lastTc = tc; }
  } else {
    // achter het startscherm al het tafereel tonen
    player.update(dt, { mx: 0, my: 0, dx: 0, dy: 0 });
    level.flicker && level.update(dt);
  }
  renderer.render(dt, clock.t);
}
requestAnimationFrame(frame);

// Handig om te testen: window.__game
window.__game = engine;
window.__level = level;
