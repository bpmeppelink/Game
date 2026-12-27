// Vuurknop, herlaadknop, patronenteller en mikpunt. Vegen over de vuurknop kijkt gewoon rond.
const CSS = `
#gun { position: fixed; inset: 0; z-index: 11; pointer-events: none; opacity: 0; transition: opacity 0.5s; }
#gun.on { opacity: 1; }
#gun button { position: absolute; margin: 0; padding: 0; border-radius: 50%; border: 2px solid rgba(230,220,200,0.45); background: rgba(10,8,6,0.3); color: #e8e0d4;
  touch-action: none; -webkit-tap-highlight-color: transparent; display: flex; align-items: center; justify-content: center; }
#gun.on button { pointer-events: auto; }
#gun button svg { width: 54%; height: 54%; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0.85; }
#gun button.down { background: rgba(150,40,20,0.5); border-color: rgba(255,200,170,0.8); }
#gun-fire { width: clamp(72px, 23vh, 104px); height: clamp(72px, 23vh, 104px); right: max(5vw, 34px); bottom: 17vh; }
#gun-load { width: clamp(50px, 14.5vh, 66px); height: clamp(50px, 14.5vh, 66px); right: calc(max(5vw, 34px) + clamp(72px, 23vh, 104px) + 16px); bottom: 13vh; }
#gun-ammo { position: absolute; right: max(5vw, 34px); bottom: calc(17vh + clamp(72px, 23vh, 104px) + 14px); display: flex; gap: 5px; align-items: center; justify-content: flex-end; }
#gun-ammo i { width: 8px; height: 20px; border-radius: 2px 2px 1px 1px; background: linear-gradient(#6f8c50 0 68%, #1c1a16 68% 88%, #c49a4c 88%); transition: opacity 0.15s; box-shadow: 0 0 3px #000; }
#gun-ammo i.out { opacity: 0.18; }
#gun-rest { font: 600 15px/20px 'Barlow Condensed', sans-serif; color: #e8e0d4; margin-left: 7px; white-space: nowrap; text-shadow: 0 0 4px #000; }
#gun-rest b { display: inline-block; font-size: 23px; margin-right: 3px; }
#gun-rest.none { color: #e0604a; }
#gun-rest.less b { animation: gun-less 0.5s; }
#gun-rest.more b { animation: gun-more 0.6s; }
@keyframes gun-less { 0% { transform: scale(1.6); color: #ff8a5c; } }
@keyframes gun-more { 0% { transform: scale(1.6); color: #b7e07a; } }
#gun button.off { opacity: 0.35; }
#gun-dot { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: rgba(240,235,225,0.55); box-shadow: 0 0 3px #000; }
`;

export class GunHud {
  constructor(input, max, onFire, onReload) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'gun';
    el.innerHTML = `<div id="gun-dot"></div><div id="gun-ammo">${'<i></i>'.repeat(max)}<span id="gun-rest"></span></div>
      <button id="gun-load" aria-label="Herladen"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6"/></svg></button>
      <button id="gun-fire" aria-label="Schieten"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg></button>`;
    document.body.appendChild(el);
    this.pips = [...el.querySelectorAll('i')];
    const bind = (id, fn) => {
      const b = el.querySelector(id); let last = null;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (last) return; last = { id: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { /* niet erg */ } fn(); });
      b.addEventListener('pointermove', (e) => { if (!last || e.pointerId !== last.id) return; input.look.dx += e.clientX - last.x; input.look.dy += e.clientY - last.y; last.x = e.clientX; last.y = e.clientY; });
      const up = (e) => { if (last && e.pointerId === last.id) { last = null; b.classList.remove('down'); } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bind('#gun-fire', onFire); bind('#gun-load', onReload);
    // op een computer: spatie = schieten, R = herladen
    window.addEventListener('keydown', (e) => { if (e.repeat || !this.on) return; if (e.code === 'Space') { e.preventDefault(); onFire(); } if (e.code === 'KeyR') onReload(); });
  }
  show(on) { if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } }
  // n: in het wapen, rest: los bij je
  ammo(n, rest) {
    this.pips.forEach((p, i) => p.classList.toggle('out', i >= n));
    const r = this.el.querySelector('#gun-rest'); r.innerHTML = `<b>${rest}</b>los`; r.classList.toggle('none', !rest);
    // het getal springt even op, zodat je ziet dat herladen patronen kost
    r.classList.remove('less', 'more'); if (this.rest !== undefined && rest !== this.rest) { void r.offsetWidth; r.classList.add(rest < this.rest ? 'less' : 'more'); } this.rest = rest;
    this.el.querySelector('#gun-load').classList.toggle('off', !rest || n >= this.pips.length);
  }
}
