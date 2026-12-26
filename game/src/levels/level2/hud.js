// Schermknoppen en balken voor level 2 (telefoon-vriendelijk, in houten 16-bit-stijl).
import { toolIcon } from './sprites.js';
import { produceIcon, CROPS } from './farm.js';

const CSS = `
#l2ui { position: fixed; inset: 0; z-index: 12; pointer-events: none; font-family: 'Courier New', monospace; color: #3e2614; -webkit-user-select: none; user-select: none; }
#l2ui .wood { background: #f6e6bc; border: 3px solid #8a5228; border-radius: 6px; box-shadow: 0 3px 0 #4e2c12, inset 0 0 0 2px #fff4d4; }
#l2ui button { font-family: inherit; color: inherit; }
#l2clock { position: absolute; left: 2vw; top: 2.5vh; padding: 0.6vh 1.4vh; font-weight: bold; font-size: clamp(13px, 4.2vh, 20px); line-height: 1.25; }
#l2clock .coins { display: flex; align-items: center; gap: 6px; color: #8a5a10; }
#l2bars { position: absolute; left: 2vw; top: calc(2.5vh + 11vh + 14px); display: flex; flex-direction: column; gap: 5px; }
.l2bar { display: flex; align-items: center; gap: 6px; font-size: clamp(10px, 3vh, 14px); font-weight: bold; color: #fff; text-shadow: 0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000; }
.l2bar .track { width: clamp(70px, 20vh, 120px); height: clamp(8px, 2.4vh, 12px); background: #3a2414; border: 2px solid #f6e6bc; border-radius: 4px; overflow: hidden; }
.l2bar .fill { height: 100%; width: 50%; transition: width 0.4s; }
#l2room { position: absolute; left: 50%; top: 2.5vh; transform: translateX(-50%); padding: 0.5vh 1.4vh; font-weight: bold; font-size: clamp(13px, 4vh, 20px); opacity: 0; transition: opacity 0.5s; }
#l2room.show { opacity: 1; }
#l2msg { position: absolute; left: 50%; bottom: calc(14vh + 30px); transform: translateX(-50%); max-width: 70vw; padding: 1.2vh 2.2vh; font-size: clamp(13px, 4.4vh, 22px); line-height: 1.3; text-align: center; opacity: 0; transition: opacity 0.6s; white-space: pre-line; }
#l2msg.show { opacity: 1; }
#l2msg.low { bottom: 5vh; }
#l2fade { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity 0.4s; }
#l2hot { position: absolute; left: 50%; bottom: 2vh; transform: translateX(-50%); display: flex; gap: 4px; padding: 4px; pointer-events: auto; }
#l2hot .slot { position: relative; width: clamp(40px, 12vh, 58px); height: clamp(40px, 12vh, 58px); background: #e8cf98; border: 2px solid #a8703a; border-radius: 4px; display: flex; align-items: center; justify-content: center; padding: 0; }
#l2hot .slot.sel { background: #fff4d0; border-color: #e04020; box-shadow: 0 0 0 2px #e04020; }
#l2hot .slot img { width: 72%; height: 72%; image-rendering: pixelated; }
#l2hot .slot .n { position: absolute; right: 2px; bottom: 0; font-size: clamp(9px, 2.8vh, 13px); font-weight: bold; color: #fff; text-shadow: 0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000; }
#l2hot .slot .k { position: absolute; left: 2px; top: 0; font-size: 9px; opacity: 0.5; }
#l2act { position: absolute; right: 3vw; bottom: 4vh; display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: auto; }
#l2act .btn { width: clamp(62px, 20vh, 92px); height: clamp(62px, 20vh, 92px); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffb070, #e0602a 60%, #a8401a); border: 3px solid #5a2410; box-shadow: 0 4px 0 #3a1608; font-size: clamp(22px, 7vh, 34px); font-weight: bold; color: #fff8e8; text-shadow: 0 2px 0 #7a2a0a; display: flex; align-items: center; justify-content: center; }
#l2act .btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #3a1608; }
#l2act.off .btn { filter: grayscale(0.85) brightness(0.9); opacity: 0.7; }
#l2act .lbl { padding: 3px 8px; font-size: clamp(11px, 3.4vh, 16px); font-weight: bold; white-space: nowrap; max-width: 30vw; overflow: hidden; text-overflow: ellipsis; }
#l2act.off .lbl { opacity: 0; }
#l2tasksBtn { position: absolute; right: 2vw; top: 2.5vh; padding: 0.6vh 1.4vh; font-weight: bold; font-size: clamp(12px, 3.8vh, 18px); pointer-events: auto; }
#l2tasks { position: absolute; right: 2vw; top: calc(2.5vh + 7vh + 10px); padding: 1vh 1.6vh; font-size: clamp(11px, 3.5vh, 16px); line-height: 1.45; display: none; pointer-events: auto; max-height: 60vh; overflow: auto; }
#l2tasks.show { display: block; }
#l2tasks .done { text-decoration: line-through; opacity: 0.5; }
#l2tasks .bag { margin-top: 6px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
#l2tasks .bag span { display: inline-flex; align-items: center; gap: 2px; }
#l2tasks .bag img { width: 18px; height: 18px; image-rendering: pixelated; }
#l2tasks .reset { margin-top: 8px; font-size: 11px; background: none; border: 1px solid #8a5228; border-radius: 4px; padding: 2px 6px; }
#l2dlg { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.35); pointer-events: auto; }
#l2dlg.show { display: flex; }
#l2dlg .box { padding: 2vh 3vh; max-width: 70vw; font-size: clamp(13px, 4.2vh, 20px); text-align: center; }
#l2dlg .opts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 1.6vh; }
#l2dlg .opts button { background: #e8cf98; border: 2px solid #a8703a; border-radius: 5px; padding: 0.8vh 1.6vh; font-size: clamp(12px, 3.8vh, 18px); font-weight: bold; display: inline-flex; align-items: center; gap: 6px; }
#l2dlg .opts button img { width: 20px; height: 20px; image-rendering: pixelated; }
#l2dlg .opts button:disabled { opacity: 0.45; }
`;

export const TOOLS = [
  { id: 'hand', name: 'Hand' },
  { id: 'hoe', name: 'Schoffel' },
  { id: 'can', name: 'Gieter' },
  { id: 'seeds', name: 'Zaadjes' },
  { id: 'vacuum', name: 'Stofzuiger' },
];

export class Hud {
  constructor(game) {
    this.g = game;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const ui = this.el = document.createElement('div');
    ui.id = 'l2ui';
    ui.innerHTML = `
      <div id="l2clock" class="wood"><div class="t"></div><div class="coins"><img alt="" style="width:16px;height:16px;image-rendering:pixelated"><span></span></div></div>
      <div id="l2bars">
        <div class="l2bar"><span>⚡</span><div class="track"><div class="fill" id="l2en" style="background:linear-gradient(#9af060,#4ab028)"></div></div></div>
        <div class="l2bar"><span>♥</span><div class="track"><div class="fill" id="l2hap" style="background:linear-gradient(#ff9ab8,#e0406a)"></div></div></div>
      </div>
      <div id="l2room" class="wood"></div>
      <button id="l2tasksBtn" class="wood">Klusjes</button>
      <div id="l2tasks" class="wood"></div>
      <div id="l2msg" class="wood"></div>
      <div id="l2hot" class="wood"></div>
      <div id="l2act" class="off"><button class="btn">A</button><div class="lbl wood"></div></div>
      <div id="l2dlg"><div class="box wood"><div class="q"></div><div class="opts"></div></div></div>
      <div id="l2fade"></div>`;
    this.$ = (s) => ui.querySelector(s);
    const coin = document.createElement('canvas'); coin.width = coin.height = 8;
    const c = coin.getContext('2d'); c.fillStyle = '#8a5a10'; c.fillRect(1, 0, 6, 8); c.fillRect(0, 1, 8, 6); c.fillStyle = '#f8c830'; c.fillRect(1, 1, 6, 6); c.fillStyle = '#fff0a0'; c.fillRect(2, 2, 2, 2); c.fillStyle = '#c89010'; c.fillRect(4, 3, 1, 3);
    this.$('#l2clock img').src = coin.toDataURL();
    this.icons = {};
    for (const t of TOOLS) this.icons[t.id] = toolIcon(t.id).toDataURL();
    this.produce = {};
    for (const k of Object.keys(CROPS)) this.produce[k] = produceIcon(k).toDataURL();
    const hot = this.$('#l2hot');
    TOOLS.forEach((t, i) => {
      const b = document.createElement('button'); b.className = 'slot'; b.dataset.tool = t.id;
      b.innerHTML = `<span class="k">${i + 1}</span><img alt="${t.name}" src="${this.icons[t.id]}"><span class="n"></span>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.g.selectTool(t.id, true); });
      hot.appendChild(b);
    });
    const act = this.$('#l2act .btn');
    act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.g.action(); });
    this.$('#l2tasksBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.$('#l2tasks').classList.toggle('show'); this.renderTasks(); });
    for (const id of ['#l2tasks', '#l2dlg', '#l2hot', '#l2act']) this.$(id).addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (this._dlgOpen) return; this.g.action(); }
      const n = parseInt(e.key, 10); if (n >= 1 && n <= TOOLS.length) this.g.selectTool(TOOLS[n - 1].id, true);
    });
    this.setPlaying(false);
  }
  mount() { document.body.appendChild(this.el); }
  setPlaying(on) {
    for (const s of ['#l2clock', '#l2bars', '#l2tasksBtn', '#l2hot', '#l2act']) this.$(s).style.visibility = on ? 'visible' : 'hidden';
    this.$('#l2msg').classList.toggle('low', !on); // zonder gereedschapsbalk lager, anders staat de tekst over het slapende poppetje
    if (!on) this.$('#l2tasks').classList.remove('show');
  }
  update() {
    const g = this.g, s = g.state;
    const h = Math.floor(s.time / 60) % 24, m = Math.floor(s.time % 60 / 10) * 10;
    const days = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
    const txt = `${days[(s.day - 1) % 7]} · dag ${s.day}  ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (txt !== this._t) { this.$('#l2clock .t').textContent = txt; this._t = txt; }
    this.$('#l2clock .coins span').textContent = s.coins;
    this.$('#l2en').style.width = `${Math.max(0, s.energy)}%`;
    this.$('#l2hap').style.width = `${Math.max(0, s.happy)}%`;
    for (const b of this.$('#l2hot').children) {
      const id = b.dataset.tool;
      b.classList.toggle('sel', g.tool === id);
      const n = b.querySelector('.n');
      if (id === 'seeds') { n.textContent = `${s.seeds[g.seedKind] || 0}`; const img = b.querySelector('img'); const src = this.produce[g.seedKind]; if (img.dataset.k !== g.seedKind) { img.src = src; img.dataset.k = g.seedKind; } }
      else if (id === 'can') n.textContent = `${s.water}`;
      else n.textContent = '';
    }
    const a = g.currentAction();
    const act = this.$('#l2act');
    act.classList.toggle('off', !a);
    const lbl = a ? a.label : '';
    if (lbl !== this._lbl) { act.querySelector('.lbl').textContent = lbl; this._lbl = lbl; }
    if (this.$('#l2tasks').classList.contains('show') && (this._tick = (this._tick || 0) + 1) % 30 === 0) this.renderTasks();
  }
  renderTasks() {
    const g = this.g, s = g.state;
    const items = g.choreList().map((c) => `<div class="${c.done ? 'done' : ''}">${c.done ? '✔' : '☐'} ${c.label}</div>`).join('');
    const bag = Object.keys(CROPS).filter((k) => s.bag[k]).map((k) => `<span><img src="${this.produce[k]}">${s.bag[k]}</span>`).join('');
    this.$('#l2tasks').innerHTML = `<b>Vandaag</b>${items}<div class="bag">${bag ? '<b>Rugzak:</b> ' + bag : ''}</div><button class="reset">Opnieuw beginnen</button>`;
    this.$('#l2tasks .reset').addEventListener('pointerdown', (e) => { e.stopPropagation(); this.dialog('Alles wissen en opnieuw beginnen?', [{ label: 'Ja, wissen', fn: () => g.resetSave() }, { label: 'Nee' }]); });
  }
  msg(text, sec = 0) {
    const el = this.$('#l2msg'); el.textContent = text; el.classList.add('show');
    clearTimeout(this._msgT);
    if (sec) this._msgT = setTimeout(() => el.classList.remove('show'), sec * 1000);
  }
  hideMsg() { this.$('#l2msg').classList.remove('show'); }
  room(name) {
    const el = this.$('#l2room');
    if (!name) { el.classList.remove('show'); return; }
    el.textContent = name; el.classList.add('show');
    clearTimeout(this._roomT); this._roomT = setTimeout(() => el.classList.remove('show'), 2200);
  }
  fade(on) { this.$('#l2fade').style.opacity = on ? '1' : '0'; }
  dialog(q, opts) {
    const d = this.$('#l2dlg'); this.$('#l2dlg .q').textContent = q;
    const box = this.$('#l2dlg .opts'); box.innerHTML = '';
    for (const o of opts) {
      const b = document.createElement('button');
      b.innerHTML = (o.icon ? `<img src="${o.icon}">` : '') + o.label;
      if (o.disabled) b.disabled = true;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (o.keep) { o.fn && o.fn(); return; } this.closeDialog(); o.fn && o.fn(); });
      box.appendChild(b);
    }
    d.classList.add('show'); this._dlgOpen = true; this.g.input.enabled = false;
  }
  closeDialog() { this.$('#l2dlg').classList.remove('show'); this._dlgOpen = false; this.g.input.enabled = true; }
}
