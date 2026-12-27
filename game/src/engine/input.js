// Besturing: linker duim = joystick (lopen), rechter duim = vegen (kijken), tikken = interactie.
// Op een computer werkt WASD/pijltjes + slepen met de muis, handig om te testen.

const JOY_RADIUS = 60; // px

export class Input {
  constructor(el) {
    this.el = el;
    this.move = { x: 0, y: 0 }; // x = rechts, y = vooruit, beide -1..1
    this.look = { dx: 0, dy: 0 }; // opgespaarde kijkbeweging in px
    this.enabled = true;
    this.onTap = null;
    this._joy = null; // { id, ox, oy }
    this._look = null; // { id, x, y, sx, sy, t }
    this._keys = new Set();

    this.joyBase = document.getElementById('joy-base');
    this.joyKnob = document.getElementById('joy-knob');
    this._hideJoy();
    window.addEventListener('resize', () => { if (!this._joy) this._hideJoy(); });

    el.addEventListener('pointerdown', (e) => this._down(e));
    el.addEventListener('pointermove', (e) => this._moveEv(e));
    el.addEventListener('pointerup', (e) => this._up(e));
    el.addEventListener('pointercancel', (e) => this._up(e));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this._keys.add(e.code));
    window.addEventListener('keyup', (e) => this._keys.delete(e.code));
  }

  _down(e) {
    e.preventDefault();
    const leftSide = e.clientX < window.innerWidth * 0.45;
    if (leftSide && e.pointerType !== 'mouse' && !this._joy) {
      this._joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
      this._showJoy(e.clientX, e.clientY);
    } else if (!this._look) {
      this._look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    }
    try { this.el.setPointerCapture(e.pointerId); } catch { /* niet erg */ }
  }

  _moveEv(e) {
    if (this._joy && e.pointerId === this._joy.id) {
      let dx = e.clientX - this._joy.ox, dy = e.clientY - this._joy.oy;
      const len = Math.hypot(dx, dy);
      if (len > JOY_RADIUS) { dx *= JOY_RADIUS / len; dy *= JOY_RADIUS / len; }
      this.move.x = dx / JOY_RADIUS;
      this.move.y = -dy / JOY_RADIUS;
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (this._look && e.pointerId === this._look.id) {
      this.look.dx += e.clientX - this._look.x;
      this.look.dy += e.clientY - this._look.y;
      this._look.x = e.clientX;
      this._look.y = e.clientY;
    }
  }

  _up(e) {
    if (this._joy && e.pointerId === this._joy.id) {
      this._joy = null;
      this.move.x = 0; this.move.y = 0;
      this._hideJoy();
    } else if (this._look && e.pointerId === this._look.id) {
      const l = this._look;
      const dist = Math.hypot(e.clientX - l.sx, e.clientY - l.sy);
      if (dist < 12 && performance.now() - l.t < 300 && this.onTap && this.enabled) this.onTap(e.clientX, e.clientY);
      this._look = null;
    }
  }

  _showJoy(x, y) {
    this.joyBase.style.left = `${x}px`;
    this.joyBase.style.top = `${y}px`;
    this.joyBase.style.opacity = '1';
    this.joyKnob.style.transform = 'translate(0,0)';
  }
  // Loopcirkel staat standaard linksonder zichtbaar (op touchscreens); bij aanraken springt hij naar je duim
  _hideJoy() {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    this.joyBase.style.left = `${Math.max(90, window.innerWidth * 0.12)}px`;
    this.joyBase.style.top = `${window.innerHeight - Math.max(90, window.innerHeight * 0.26)}px`;
    this.joyKnob.style.transform = 'translate(0,0)';
    this.joyBase.style.opacity = touch ? '0.55' : '0';
  }

  // Geeft de beweging van dit frame terug en reset de kijk-opslag.
  read() {
    let mx = this.move.x, my = this.move.y;
    const k = this._keys;
    if (k.has('KeyW') || k.has('ArrowUp')) my = 1;
    if (k.has('KeyS') || k.has('ArrowDown')) my = -1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx = -1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx = 1;
    // loopknop helemaal tot de rand (of Shift op een computer): harder lopen
    const run = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.move.x, this.move.y) > 0.97;
    if (run !== this._run) { this._run = run; this.joyKnob.classList.toggle('run', run); }
    const out = { mx, my, run, dx: this.look.dx, dy: this.look.dy };
    this.look.dx = 0; this.look.dy = 0;
    if (!this.enabled) { out.mx = 0; out.my = 0; out.dx = 0; out.dy = 0; }
    return out;
  }
}
