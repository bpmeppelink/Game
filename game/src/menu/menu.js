import '@fontsource/cinzel/latin-500.css';
import '@fontsource/barlow-condensed/latin-400.css';
import { settings, setSetting, RANGES } from '../engine/settings.js';

// Startmenu: titelscherm ("Tik om te beginnen"), daarna de keuzelijst en de opties.
// Werkt met aanraken, muis en toetsenbord.

const $ = (id) => document.getElementById(id);

// Verweerd metaal voor de titel: krassen en vlekken over een verloop van zilver naar oud goud
function wornMetal() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 200;
  const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 900, 60);
  q.addColorStop(0, '#dfe3e6'); q.addColorStop(0.45, '#c3bfb2'); q.addColorStop(1, '#a08a5c');
  g.fillStyle = q; g.fillRect(0, 0, 900, 200);
  const v = g.createLinearGradient(0, 40, 0, 165); v.addColorStop(0, 'rgba(255,255,255,.28)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,12,18,.6)');
  g.fillStyle = v; g.fillRect(0, 0, 900, 200);
  for (let i = 0; i < 5200; i++) { const d = Math.random() < 0.72; g.fillStyle = d ? `rgba(22,24,30,${Math.random() * 0.55})` : `rgba(255,255,250,${Math.random() * 0.4})`; const s = Math.random() ** 3 * 5 + 0.6; g.fillRect(Math.random() * 900, Math.random() * 200, s * (0.6 + Math.random() * 0.8), s); }
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(18,20,26,${0.2 + Math.random() * 0.5})`; const x = Math.random() * 900, y = Math.random() * 200; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.3) * 70, y + (Math.random() - 0.5) * 40); g.stroke(); }
  return c.toDataURL('image/png');
}

export class Menu {
  // hooks: wake() bij de eerste tik, play() bij Nieuw spel, sound(kind), changed(key)
  constructor(hooks) {
    this.hooks = hooks; this.state = 'load'; this.sel = 0;
    this.el = $('start');
    $('title').style.backgroundImage = `url(${wornMetal()})`;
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
