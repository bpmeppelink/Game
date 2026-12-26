import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { Input } from './engine/input.js';
import { Player } from './engine/player.js';
import { AudioSystem } from './engine/audio.js';
import { goFullscreenLandscape } from './engine/ui.js';
import { Level1 } from './levels/level1/index.js';
import { Level2 } from './levels/level2/index.js';

// ?level=2 in de adresbalk = meteen naar level 2 (handig om te testen)
const START_LEVEL = new URLSearchParams(location.search).get('level') === '2' ? 2 : 1;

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

const level = START_LEVEL === 1 ? new Level1(engine) : null;
renderer.setScene(scene, camera);

// ---- level 2 ----
let level2 = null;
function startLevel2() {
  if (level2) return;
  running = false;
  if (engine.audio && engine.audio.ctx) engine.audio.ctx.suspend().catch(() => {});
  for (const id of ['cam', 'battery', 'message']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  renderer.renderer.domElement.style.display = 'none';
  level2 = new Level2(input);
  level2.build();
  level2.mount(container);
  level2.start({ fresh: START_LEVEL !== 2 });
  window.__level2 = level2;
}
engine.onLevelComplete = startLevel2;

let loaded = START_LEVEL === 2;
async function prepare() {
  if (level) {
    try {
      await Level1.preload(renderer.renderer, (k) => { startText.textContent = `Laden… ${Math.round(k * 100)}%`; });
    } catch (e) {
      console.error(e);
      startText.textContent = 'Laden mislukt. Controleer je internet en ververs de pagina.';
      return;
    }
    startText.textContent = 'Bijna klaar…';
    await new Promise((r) => setTimeout(r, 30));
    level.build();
    // één keer alle shaders klaarzetten achter het startscherm
    await renderer.renderer.compileAsync(scene, camera);
    ready = true;
  }
  loaded = true;
  startText.textContent = 'Tik om te beginnen';
}
let ready = false;
prepare();

let running = false, starting = false;
async function begin() {
  if (starting || !loaded) return;
  starting = true;
  startText.textContent = '…';
  await goFullscreenLandscape();
  if (START_LEVEL === 2) {
    startEl.classList.add('hidden');
    startLevel2();
    return;
  }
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
  if (level2) { level2.update(dt); level2.render(); return; }
  if (!level || !ready) return;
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
