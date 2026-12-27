import '@fontsource/barlow-condensed/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import { drawTitle } from './title.js';
import { settings, setSetting, RANGES } from '../engine/settings.js';

// Startmenu: titelscherm ("Tik om te beginnen"), daarna de keuzelijst en de opties.
// Werkt met aanraken, muis en toetsenbord.

const $ = (id) => document.getElementById(id);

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
