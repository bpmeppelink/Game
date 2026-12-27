import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { Input } from './engine/input.js';
import { Player } from './engine/player.js';
import { AudioSystem } from './engine/audio.js';
import { goFullscreenLandscape, showMessage } from './engine/ui.js';
import { Level1 } from './levels/level1/index.js';
import { settings } from './engine/settings.js';
import { Menu } from './menu/menu.js';
import { Backdrop } from './menu/backdrop.js';

const container = document.getElementById('game');
const curtain = document.getElementById('curtain');

const renderer = new Renderer(container);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 200);
scene.add(camera);
const player = new Player(camera);
renderer.lamp = player.flashlight;
const input = new Input(container);
const engine = { renderer, scene, camera, player, input, audio: null, playing: false };

const level = new Level1(engine);
renderer.setScene(scene, camera);

// einde van het spel: tikken = opnieuw beginnen
engine.onLevelComplete = () => {
  showMessage('Einde\n\nTik om opnieuw te beginnen');
  window.addEventListener('pointerup', () => location.reload(), { once: true });
};

// ---- opties uit het menu toepassen ----
const EXPOSURE = renderer.renderer.toneMappingExposure;
function applySettings() {
  renderer.renderer.toneMappingExposure = EXPOSURE * settings.bright;
  if (engine.audio) engine.audio.listener.setMasterVolume(settings.volume);
  renderer.setTape(settings.tape);
  renderer.showStats(settings.fps);
  document.getElementById('cam').classList.toggle('on', engine.playing && settings.camcorder);
}
applySettings();

const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
let audioReady = null;
const menu = new Menu({
  // eerste tik: nu mag de browser geluid en volledig scherm geven
  wake() {
    goFullscreenLandscape();
    engine.audio = new AudioSystem(camera, scene);
    applySettings();
    audioReady = engine.audio.init().catch((e) => console.warn('geluid start niet', e));
    engine.audio.startDrone();
  },
  play: begin,
  sound: (kind) => engine.audio && engine.audio.ui(kind),
  changed: applySettings,
});

let ready = false, backdrop = null;
async function prepare() {
  try {
    await Level1.preload(renderer.renderer, (k) => menu.loading(`Laden… ${Math.round(k * 100)}%`));
  } catch (e) {
    console.error(e);
    menu.loading('Laden mislukt. Controleer je internet en ververs de pagina.');
    return;
  }
  menu.loading('Bijna klaar…');
  await wait(0.03);
  level.build();
  backdrop = engine.backdrop = new Backdrop(engine, level);
  // één keer alle shaders klaarzetten achter het startscherm
  await level.warm();
  await renderer.renderer.compileAsync(scene, camera);
  ready = true;
  menu.ready();
  curtain.classList.add('open');
}
prepare();

let running = false;
async function begin() {
  goFullscreenLandscape(); // als de speler intussen uit volledig scherm is gegaan
  await wait(0.7);
  menu.el.classList.add('leaving');
  curtain.classList.remove('open');
  engine.audio.stopDrone();
  await Promise.all([wait(1.7), audioReady]);
  // achter het zwarte scherm van het menudecor naar het spel
  backdrop.dispose(); backdrop = engine.backdrop = null;
  menu.remove();
  document.body.classList.remove('menu');
  input.read(); // veegbewegingen van voor de start vergeten
  engine.playing = true;
  applySettings();
  level.start();
  input.onTap = (x, y) => level.onTap(x, y);
  running = true;
  curtain.classList.add('open');
}

const clock = { t: 0 };
let last = performance.now();
// tijdcode van de "camcorder" (begint bij het indrukken van start)
const tcEl = document.getElementById('tc');
let recT = 0, lastTc = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ready) return;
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
    // decor van het startmenu; na dispose staat de speler al op zijn plek
    player.update(dt, { mx: 0, my: 0, dx: 0, dy: 0 });
    level.flicker && level.update(dt);
    if (backdrop) backdrop.update(dt);
  }
  renderer.render(dt, clock.t);
}
requestAnimationFrame(frame);

// Handig om te testen: window.__game
window.__game = engine;
window.__level = level;
