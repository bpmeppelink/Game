import '@fontsource/barlow-condensed/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import { settings, setSetting, RANGES } from '../engine/settings.js';

// Startmenu: titelscherm ("Tik om te beginnen"), daarna de keuzelijst en de opties.
// Werkt met aanraken, muis en toetsenbord.

const $ = (id) => document.getElementById(id);

// Verweerde verf voor de titel: een masker met afgesprongen schilfers en krassen
function wornPaint() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 200;
  const g = c.getContext('2d'), R = Math.random;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 200);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + R() * 0.7})`; const s = R() ** 4 * 7 + 0.5; g.beginPath(); g.ellipse(R() * 900, R() * 200, s, s * (0.4 + R() * 0.6), R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(0,0,0,${0.3 + R() * 0.6})`; g.lineWidth = 0.6 + R() * 1.4; const x = R() * 900, y = R() * 200; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.3) * 80, y + (R() - 0.5) * 30); g.stroke(); }
  return `url(${c.toDataURL('image/png')})`;
}

// Naam van het spel als geschilderde letters; een cijfer aan het eind komt op een huisnummerbordje
function drawTitle(el) {
  const name = el.textContent.trim(), [, words, number] = name.match(/^(.*?)(?:\s+(\d+))?$/);
  const word = document.createElement('span'); word.className = 'word'; word.textContent = words;
  word.style.maskImage = word.style.webkitMaskImage = wornPaint();
  el.replaceChildren(word);
  el.setAttribute('aria-label', name);
  if (!number) return;
  const plate = document.createElement('span'), b = document.createElement('b');
  plate.className = 'plate'; b.textContent = number; plate.append(b); el.append(plate);
}

export class Menu {
  // hooks: wake() bij de eerste tik, play() bij Nieuw spel, sound(kind), changed(key)
  constructor(hooks) {
    this.hooks = hooks; this.state = 'load'; this.sel = 0;
    this.el = $('start');
    drawTitle($('title'));
    this.items = [...document.querySelectorAll('#menu-list button')];
    this.hint = $('menu-hint');
    this.el.addEventListener('click', () => { if (this.state === 'title') this._open(); });
    this.items.forEach((b, i) => {
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.select(i); });
      b.addEventListener('focus', () => this.select(i));
      b.addEventListener('click', (e) => { e.stopPropagation(); this.pick(i); });
    });
    $('back').addEventListener('click', (e) => { e.stopPropagation(); this._show('menu'); this.hooks.sound('pick'); });
    window.addEventListener('keydown', (e) => this._key(e));
    this._options();
  }

  loading(text) { $('start-text').textContent = text; }

  ready() {
    this.state = 'title';
    this.el.classList.add('ready');
    this.loading('Tik om te beginnen');
  }

  _open() {
    this._show('menu');
    this.hooks.wake();
    this.select(0, true);
  }

  _show(name) {
    this.state = name; this.el.dataset.view = name;
    // bij toetsenbord blijft de aanwijzer op de gekozen regel
    if (name === 'menu') this.items[this.sel].focus({ preventScroll: true });
    else if (name === 'options') $('back').focus({ preventScroll: true });
  }

  select(i, quiet = false) {
    if (i === this.sel && !quiet) return;
    this.sel = i;
    this.items.forEach((b, k) => b.classList.toggle('on', k === i));
    this.hint.textContent = this.items[i].dataset.hint;
    if (!quiet) this.hooks.sound('move');
  }

  pick(i) {
    if (this.state !== 'menu') return;
    this.select(i, true);
    if (this.items[i].dataset.act === 'options') { this.hooks.sound('pick'); this._show('options'); return; }
    this.state = 'leaving';
    this.items[i].classList.add('picked');
    this.hooks.sound('start');
    this.hooks.play();
  }

  _key(e) {
    if (this.state === 'gone' || e.repeat) return;
    const enter = e.code === 'Enter' || e.code === 'Space';
    if (this.state === 'title' && enter) { e.preventDefault(); this._open(); return; }
    if (this.state === 'options' && e.code === 'Escape') { this._show('menu'); this.hooks.sound('pick'); return; }
    if (this.state !== 'menu') return;
    const n = this.items.length, d = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
    if (d) { e.preventDefault(); this.items[(this.sel + d + n) % n].focus(); }
  }

  _options() {
    for (const el of document.querySelectorAll('#options [data-set]')) {
      const key = el.dataset.set;
      if (el.type === 'range') {
        const [lo, hi] = RANGES[key];
        const paint = () => el.style.setProperty('--v', `${el.value}%`);
        el.value = Math.round(((settings[key] - lo) / (hi - lo)) * 100); paint();
        el.addEventListener('input', () => { setSetting(key, lo + (hi - lo) * (el.value / 100)); paint(); this.hooks.changed(key); });
      } else {
        const paint = () => { el.textContent = settings[key] ? 'Aan' : 'Uit'; el.setAttribute('aria-pressed', settings[key]); };
        paint();
        el.addEventListener('click', (e) => { e.stopPropagation(); setSetting(key, !settings[key]); paint(); this.hooks.changed(key); this.hooks.sound('move'); });
      }
    }
  }

  remove() { this.state = 'gone'; this.el.remove(); }
}
