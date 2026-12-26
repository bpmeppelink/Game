// Schermknoppen, balken en tekstvensters voor level 2, in de stijl van klassieke 16-bit avonturenspellen:
// donkerblauwe vensters met een gouden sierrand en tekst die letter voor letter verschijnt. Alles eigen tekenwerk.
import '@fontsource/jersey-15/latin-400.css';
import { toolIcon } from './sprites.js';
import { ITEMS, RECIPES, itemIcon } from './items.js';
import { levelTitle } from './quests.js';

// gouden sierrand als 9-delig plaatje (vier keer vergroot, zodat de pixels scherp blijven)
function goldFrame() {
  const n = 24, k = 4, c = document.createElement('canvas'); c.width = c.height = n * k;
  const x = c.getContext('2d'), R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a * k, b * k, w * k, h * k); };
  const ring = (d, col) => { R(d, d, n - 2 * d, 1, col); R(d, n - 1 - d, n - 2 * d, 1, col); R(d, d, 1, n - 2 * d, col); R(n - 1 - d, d, 1, n - 2 * d, col); };
  ring(1, '#1a1008'); ring(2, '#f8d868'); ring(3, '#c08828'); ring(4, '#5a3810'); ring(5, '#1a1008');
  for (const [a, b] of [[0, 0], [n - 8, 0], [0, n - 8], [n - 8, n - 8]]) { // hoekstukken: ruit op een vierkant plaatje
    R(a, b, 8, 8, '#1a1008'); R(a + 1, b + 1, 6, 6, '#c08828'); R(a + 1, b + 1, 6, 1, '#fff0a8'); R(a + 1, b + 1, 1, 6, '#f8d868'); R(a + 1, b + 6, 6, 1, '#7a4c14'); R(a + 6, b + 1, 1, 6, '#7a4c14');
    R(a + 3, b + 2, 2, 4, '#2a48b0'); R(a + 2, b + 3, 4, 2, '#2a48b0'); R(a + 3, b + 3, 1, 1, '#b8d0ff');
  }
  return c.toDataURL();
}
// hartje: vol, half of leeg
function heart(fill) {
  const c = document.createElement('canvas'); c.width = 9; c.height = 8; const x = c.getContext('2d');
  const rows = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  rows.forEach((l, y) => [...l].forEach((q, i) => {
    if (q !== '#') return;
    const edge = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([a, b]) => ((rows[y + b] || '')[i + a] || '.') !== '#');
    x.fillStyle = edge ? '#ffffff' : (fill === 2 || (fill === 1 && i < 5)) ? '#e83848' : '#38242c'; x.fillRect(i, y, 1, 1);
  }));
  return c.toDataURL();
}

const css = () => `
#l2ui { position: fixed; inset: 0; z-index: 12; pointer-events: none; font-family: 'Jersey 15', 'Courier New', monospace; font-weight: 400; color: #fff; -webkit-user-select: none; user-select: none; --out: 0 2px 0 #100c18, 2px 0 0 #100c18, -2px 0 0 #100c18, 0 -2px 0 #100c18, 2px 2px 0 #100c18; }
#l2ui button { font-family: inherit; font-weight: inherit; color: inherit; }
#l2ui .panel { background: rgba(16, 20, 72, 0.94); background-clip: padding-box; border: 12px solid transparent; border-image: url(${goldFrame()}) 32 / 12px stretch; text-shadow: 2px 2px 0 #04061c; }
#l2top { position: absolute; left: 2vw; top: 2.5vh; display: flex; gap: 10px; align-items: flex-start; text-shadow: var(--out); font-size: clamp(16px, 5.4vh, 26px); line-height: 1.15; }
#l2tube { width: clamp(14px, 4vh, 18px); height: clamp(58px, 21vh, 92px); background: #100c18; border: 2px solid #100c18; outline: 2px solid #f8f0d8; border-radius: 5px; display: flex; flex-direction: column; justify-content: flex-end; margin: 2px; overflow: hidden; }
#l2en { background: linear-gradient(90deg, #1c8c2c 0 22%, #58e048 22% 60%, #2cb038 60%); border-top: 2px solid #d8ffc0; transition: height 0.4s; }
#l2en.low { background: linear-gradient(90deg, #a83018 0 22%, #ff7040 22% 60%, #d84828 60%); }
#l2top .row { display: flex; align-items: center; gap: 6px; margin-bottom: 0.7vh; }
#l2top .row img { image-rendering: pixelated; }
#l2top .ic { width: clamp(14px, 4vh, 18px); height: clamp(14px, 4vh, 18px); }
#l2hearts { gap: 2px !important; } #l2hearts img { width: clamp(16px, 4.7vh, 22px); }
#l2room { position: absolute; left: 50%; top: 1.5vh; transform: translateX(-50%); padding: 0 1.4vh; font-size: clamp(16px, 5.4vh, 26px); opacity: 0; transition: opacity 0.4s; white-space: nowrap; }
#l2room.show { opacity: 1; }
#l2msg { position: absolute; left: 50%; bottom: 1.5vh; transform: translateX(-50%); width: min(56vw, 620px); min-height: 19vh; box-sizing: border-box; padding: 0.6vh 2.4vh 1.2vh; font-size: clamp(18px, 6.6vh, 32px); line-height: 1.15; text-align: left; visibility: hidden; white-space: pre-line; z-index: 3; }
#l2msg.show { visibility: visible; pointer-events: auto; }
#l2msg .rest { opacity: 0; }
#l2msg.done::after { content: ''; position: absolute; right: 8px; bottom: 2px; border: 7px solid transparent; border-top: 9px solid #f8d868; border-bottom: 0; animation: l2next 0.7s steps(2) infinite; }
#l2msg.tip { pointer-events: none; width: auto; max-width: 60vw; min-height: 0; bottom: calc(12vh + 40px); padding: 0 1.4vh; font-size: clamp(16px, 5.2vh, 25px); white-space: pre-line; text-align: center; }
#l2msg.tip::after { display: none; }
@keyframes l2next { 50% { transform: translateY(4px); } }
#l2fade { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity 0.4s; }
#l2hot { position: absolute; left: 50%; bottom: 2vh; transform: translateX(-50%); display: flex; gap: 5px; pointer-events: auto; }
#l2hot.under { visibility: hidden !important; }
#l2hot .slot { position: relative; width: clamp(40px, 13vh, 58px); height: clamp(40px, 13vh, 58px); background: rgba(16, 20, 72, 0.9); border: 3px solid #8890b8; outline: 2px solid #100c18; border-radius: 3px; display: flex; align-items: center; justify-content: center; padding: 0; }
#l2hot .slot.sel { border-color: #f8d868; background: #2a3890; box-shadow: inset 0 0 0 2px #c08828; }
#l2hot .slot img { width: 74%; height: 74%; image-rendering: pixelated; filter: drop-shadow(1px 0 0 #100c18) drop-shadow(-1px 0 0 #100c18) drop-shadow(0 1px 0 #100c18) drop-shadow(0 -1px 0 #100c18); }
#l2hot .slot .n { position: absolute; right: 2px; bottom: -1px; font-size: clamp(13px, 4.4vh, 19px); text-shadow: var(--out); }
#l2act { position: absolute; right: 3vw; bottom: 4vh; display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: auto; }
#l2act .btn { width: clamp(62px, 20vh, 92px); height: clamp(62px, 20vh, 92px); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff9080, #d83038 58%, #901820); border: 3px solid #100c18; outline: 3px solid #f8d868; outline-offset: -5px; box-shadow: 0 4px 0 #100c18; font-size: clamp(34px, 12vh, 58px); text-shadow: 0 3px 0 #58101c; display: flex; align-items: center; justify-content: center; padding: 0; }
#l2act .btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #100c18; }
#l2act.off .btn { filter: grayscale(0.85) brightness(0.9); opacity: 0.7; }
#l2act .lbl { padding: 0 6px; font-size: clamp(15px, 4.7vh, 22px); white-space: nowrap; }
#l2act.off .lbl { opacity: 0; }
#l2tasksBtn { position: absolute; right: 2vw; top: 1.5vh; padding: 0 1.2vh; font-size: clamp(16px, 5.2vh, 25px); pointer-events: auto; }
#l2tasks { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 99vw; height: 99vh; box-sizing: border-box; padding: 0.8vh 2vh; background-color: #101448 !important; font-size: clamp(15px, 4.9vh, 23px); line-height: 1.3; display: none; pointer-events: auto; z-index: 5; }
#l2tasks.show { display: flex; gap: 2.4vw; }
#l2tasks .col { flex: 1 1 0; min-width: 0; overflow-y: auto; touch-action: pan-y; } #l2tasks .col.q { flex-grow: 1.35; }
#l2tasks b { color: #f8d868; font-weight: 400; display: block; margin-top: 0.6vh; }
#l2tasks .done { color: #7fce7a; }
#l2tasks small { font-size: 0.86em; color: #c0c8f0; display: block; line-height: 1.15; }
#l2tasks .bag { display: flex; gap: 2px 10px; flex-wrap: wrap; align-items: center; }
#l2tasks .bag span { display: inline-flex; align-items: center; gap: 3px; }
#l2tasks .bag img { width: 24px; height: 24px; image-rendering: pixelated; }
#l2tasks button { font-size: 0.9em; background: #2a3890; border: 2px solid #8890b8; border-radius: 3px; padding: 2px 8px; min-height: 34px; margin: 4px 4px 0 0; display: inline-flex; align-items: center; gap: 4px; text-shadow: inherit; }
#l2tasks button img { width: 20px; height: 20px; image-rendering: pixelated; }
#l2tasks .close { border-color: #f8d868; } #l2tasks .reset { opacity: 0.7; }
#l2top .lv { margin-left: 8px; } #l2top .xp { width: 54px; height: 9px; background: #100c18; outline: 2px solid #f8f0d8; border-radius: 2px; margin-left: 2px; } #l2top .xp i { display: block; height: 100%; background: #48a8f0; border-top: 2px solid #b8e8ff; box-sizing: border-box; }
#l2quest { max-width: 32vw; color: #ffe890; font-size: 0.92em; line-height: 1.05; }
#l2bar { position: relative; height: 34px; margin: 1.5vh 0 0.6vh; background: #100c18; border: 2px solid #8890b8; }
#l2bar i, #l2bar u { position: absolute; top: 0; bottom: 0; background: #48b848; } #l2bar u { background: #f8e060; }
#l2bar s { position: absolute; top: -8px; bottom: -8px; width: 6px; margin-left: -3px; background: #ffffff; border: 2px solid #100c18; }
#l2dlg { position: absolute; inset: 0; display: none; align-items: flex-end; justify-content: center; padding-bottom: 1.5vh; box-sizing: border-box; background: rgba(8, 6, 20, 0.35); pointer-events: auto; z-index: 4; }
#l2dlg.show { display: flex; }
#l2dlg .box { box-sizing: border-box; padding: 0.6vh 2.4vh 1.2vh; width: min(66vw, 720px); max-height: 94vh; overflow: auto; font-size: clamp(17px, 6vh, 29px); line-height: 1.25; text-align: left; white-space: pre-line; }
#l2dlg .opts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 1.4vh; }
#l2dlg .opts button { background: #2a3890; border: 2px solid #8890b8; border-radius: 3px; padding: 0.8vh 1.6vh; min-height: 40px; font-size: clamp(16px, 5.2vh, 25px); display: inline-flex; align-items: center; gap: 6px; text-shadow: inherit; }
#l2dlg .opts button.wide { flex-basis: 100%; }
#l2dlg .opts button:first-child { border-color: #f8d868; }
#l2dlg .opts button:active { background: #c08828; }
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
    this.g = game; this._queue = [];
    const st = document.createElement('style'); st.textContent = css(); document.head.appendChild(st);
    const ui = this.el = document.createElement('div');
    ui.id = 'l2ui';
    ui.innerHTML = `
      <div id="l2top"><div id="l2tube"><div id="l2en"></div></div><div>
        <div class="row t"></div>
        <div class="row" id="l2hearts">${'<img alt="">'.repeat(5)}</div>
        <div class="row"><img class="ic coin" alt=""><span class="coins"></span><span class="lv"></span><span class="xp"><i></i></span></div>
        <div id="l2quest"></div>
      </div></div>
      <div id="l2room" class="panel"></div>
      <button id="l2tasksBtn" class="panel">Opdrachten</button>
      <div id="l2tasks" class="panel"></div>
      <div id="l2msg" class="panel"></div>
      <div id="l2hot"></div>
      <div id="l2act" class="off"><button class="btn">A</button><div class="lbl panel"></div></div>
      <div id="l2dlg"><div class="box panel"><div class="q"></div><div class="opts"></div></div></div>
      <div id="l2fade"></div>`;
    this.$ = (s) => ui.querySelector(s);
    const coin = document.createElement('canvas'); coin.width = coin.height = 8;
    const c = coin.getContext('2d'); c.fillStyle = '#8a5a10'; c.fillRect(1, 0, 6, 8); c.fillRect(0, 1, 8, 6); c.fillStyle = '#f8c830'; c.fillRect(1, 1, 6, 6); c.fillStyle = '#fff0a0'; c.fillRect(2, 2, 2, 2); c.fillStyle = '#c89010'; c.fillRect(4, 3, 1, 3);
    this.$('#l2top .coin').src = coin.toDataURL();
    this.hearts = [0, 1, 2].map(heart);
    this.icons = {};
    for (const t of TOOLS) this.icons[t.id] = toolIcon(t.id).toDataURL();
    this.produce = {};
    for (const k of Object.keys(ITEMS)) this.produce[k] = itemIcon(k).toDataURL();
    const hot = this.$('#l2hot');
    TOOLS.forEach((t) => {
      const b = document.createElement('button'); b.className = 'slot'; b.dataset.tool = t.id;
      b.innerHTML = `<img alt="${t.name}" src="${this.icons[t.id]}"><span class="n"></span>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.g.selectTool(t.id, true); });
      hot.appendChild(b);
    });
    this.$('#l2msg').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.g.phase === 'awake') this.g._getUp(); else this.hideMsg(); }); // tik = wegklikken
    const act = this.$('#l2act .btn');
    act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.g.action(); });
    this.$('#l2tasksBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.book(true); });
    for (const id of ['#l2tasks', '#l2dlg', '#l2hot', '#l2act']) this.$(id).addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (this._tap) { this._tap(); return; } if (this._dlgOpen) return; this.g.action(); }
      const n = parseInt(e.key, 10); if (n >= 1 && n <= TOOLS.length) this.g.selectTool(TOOLS[n - 1].id, true);
    });
    this.setPlaying(false);
  }
  mount() { document.body.appendChild(this.el); }
  setPlaying(on) {
    for (const s of ['#l2top', '#l2tasksBtn', '#l2hot', '#l2act']) this.$(s).style.visibility = on ? 'visible' : 'hidden';
    if (!on) this.book(false);
  }
  update() {
    const g = this.g, s = g.state;
    const h = Math.floor(s.time / 60) % 24, m = Math.floor(s.time % 60 / 10) * 10;
    const days = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
    const txt = `${days[(s.day - 1) % 7]} · dag ${s.day}  ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (txt !== this._t) { this.$('#l2top .t').textContent = txt; this._t = txt; }
    this.$('#l2top .coins').textContent = s.coins;
    this.$('#l2top .lv').textContent = `Niv. ${s.level}`; this.$('#l2top .xp i').style.width = `${Math.round(g.prog.xpPart() * 100)}%`;
    const q = g.prog.quest, qt = q && g.phase === 'play' ? `► ${q.title}${q.n > 1 ? ` ${Math.min(s.quest.n, q.n)}/${q.n}` : ''}` : '';
    if (qt !== this._q) { this._q = qt; this.$('#l2quest').textContent = qt; }
    // berichten in de wachtrij komen pas als het venster vrij is
    if (this._queue.length && !this._dlgOpen && g.busy <= 0 && !g._sleeping && !g._switching && !this.$('#l2msg').classList.contains('show')) this.msg(this._queue.shift(), 6);
    const en = this.$('#l2en'); en.style.height = `${Math.max(0, s.energy)}%`; en.classList.toggle('low', s.energy < 25);
    const hp = Math.ceil(s.happy / 10);        // geluk in halve hartjes
    if (hp !== this._hp) { this._hp = hp; [...this.$('#l2hearts').children].forEach((im, i) => { im.src = this.hearts[Math.max(0, Math.min(2, hp - i * 2))]; }); }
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
  }
  // opdrachtenboek: verhaal en briefjes links, klusjes in het midden, rugzak rechts; het spel staat zolang stil
  book(on) {
    this.$('#l2tasks').classList.toggle('show', on); this._dlgOpen = on; this.g.input.enabled = !on;
    if (on) { this.hideMsg(); this.renderTasks(); }
  }
  renderTasks() {
    const g = this.g, s = g.state, pr = g.prog, q = pr.quest;
    const line = (done, label) => `<div class="${done ? 'done' : ''}">${done ? '✔' : '☐'} ${label}</div>`;
    const orders = s.orders.map((o) => `<div>${pr.ready(o) ? '★' : '☐'} ${o.title} (${pr.have(o)}/${o.n})<small>${o.who} · ${o.coins} munten${pr.ready(o) ? ' · breng naar het prikbord' : ''}</small></div>`).join('');
    const items = Object.keys(ITEMS).filter((k) => s.bag[k]);
    const bag = items.map((k) => `<span><img src="${this.produce[k]}">${ITEMS[k].name} ${s.bag[k]}</span>`).join('') + (s.wood ? `<span>Hout ${s.wood}</span>` : '');
    const eat = items.filter((k) => RECIPES[k]).map((k) => `<button data-eat="${k}"><img src="${this.produce[k]}">${RECIPES[k].name} eten</button>`).join('');
    this.$('#l2tasks').innerHTML = `
      <div class="col q"><b>Opdracht</b>${q ? `<div>${q.title}${q.n > 1 ? ` (${Math.min(s.quest.n, q.n)}/${q.n})` : ''}<small>${q.text}</small></div>` : '<div>Je hebt alle opdrachten van het verhaal gedaan!</div>'}<b>Briefjes van de buurt</b>${orders || '<div>Morgen hangen er nieuwe briefjes.</div>'}</div>
      <div class="col"><b>Klusjes van vandaag</b>${g.choreList().map((c) => line(c.done, c.label)).join('')}<small>Alles af? Dan krijg je 25 munten.</small></div>
      <div class="col"><button class="close">Sluiten</button><b>Niveau ${s.level}: ${levelTitle(s.level)}</b><b>Rugzak</b><div class="bag">${bag || 'Leeg'}</div>${eat}<div><button class="reset">Opnieuw beginnen</button></div></div>`;
    const on = (sel, fn) => this.$('#l2tasks').querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }));
    on('.close', () => this.book(false));
    on('[data-eat]', (b) => { this.book(false); g._eat(b.dataset.eat); });
    on('.reset', () => { this.book(false); this.dialog('Alles wissen en opnieuw beginnen?', [{ label: 'Ja, wissen', fn: () => g.resetSave() }, { label: 'Nee' }]); });
  }
  // bericht dat niet verloren mag gaan: wacht tot het vorige venster weg is
  say(text) { this._queue.push(text); }
  // kookspelletje: stop het streepje in het groen (1) of precies in het geel (2)
  timing(q, cb) {
    this.dialog(q, [{ label: 'Nu!', keep: true, fn: () => this._tap && this._tap() }]);
    const bar = document.createElement('div'); bar.id = 'l2bar'; const mid = 30 + Math.random() * 40;
    bar.innerHTML = `<i style="left:${mid - 14}%;width:28%"></i><u style="left:${mid - 4}%;width:8%"></u><s></s>`;
    this.$('#l2dlg .opts').before(bar);
    const t0 = performance.now(), mark = bar.querySelector('s'); let pos = 0, raf = 0;
    const run = () => { const t = ((performance.now() - t0) / 1100) % 2; pos = (t < 1 ? t : 2 - t) * 100; mark.style.left = `${pos}%`; raf = requestAnimationFrame(run); };
    run();
    this._tap = () => {
      if (performance.now() - t0 < 350) return;     // de tik waarmee je het gerecht koos telt niet mee
      this._tap = null; cancelAnimationFrame(raf); const d = Math.abs(pos - mid);
      setTimeout(() => { bar.remove(); this.closeDialog(); cb(d <= 4.5 ? 2 : d <= 14.5 ? 1 : 0); }, 450);
    };
    this.$('#l2dlg').onpointerdown = () => this._tap && this._tap();
  }
  // Korte aanwijzingen verschijnen klein boven de gereedschappen; de rest als groot tekstvenster onderin, letter voor letter.
  msg(text, sec = 0) {
    const el = this.$('#l2msg'), tip = sec > 0 && sec <= 2;
    this.hideMsg();
    el.className = `panel show${tip ? ' tip' : ''}`;
    if (tip) { el.textContent = text; this._msgT = setTimeout(() => this.hideMsg(), sec * 1000); return; }
    this.$('#l2hot').classList.add('under');
    const a = document.createElement('span'), b = document.createElement('span'); b.className = 'rest'; el.replaceChildren(a, b);
    let n = 0;
    const step = () => {
      n = Math.min(text.length, n + 1); a.textContent = text.slice(0, n); b.textContent = text.slice(n);
      if (n % 3 === 1 && text[n - 1] !== ' ' && this.g.sound) this.g.sound.sfx('type');
      if (n < text.length) return;
      clearInterval(this._typeT); el.classList.add('done');
      if (sec) this._msgT = setTimeout(() => this.hideMsg(), sec * 1000);
    };
    step(); this._typeT = setInterval(step, 26);
  }
  hideMsg() { clearTimeout(this._msgT); clearInterval(this._typeT); this.$('#l2msg').className = 'panel'; this.$('#l2hot').classList.remove('under'); }
  room(name) {
    const el = this.$('#l2room');
    if (!name) { el.classList.remove('show'); return; }
    el.textContent = name; el.classList.add('show');
    clearTimeout(this._roomT); this._roomT = setTimeout(() => el.classList.remove('show'), 2200);
  }
  fade(on) { this.$('#l2fade').style.opacity = on ? '1' : '0'; }
  dialog(q, opts) {
    this.hideMsg();
    const old = this.$('#l2bar'); if (old) old.remove();
    const d = this.$('#l2dlg'); this.$('#l2dlg .q').textContent = q;
    const box = this.$('#l2dlg .opts'); box.innerHTML = '';
    for (const o of opts) {
      const b = document.createElement('button');
      b.innerHTML = (o.icon ? `<img src="${o.icon}">` : '') + o.label;
      if (o.disabled) b.disabled = true; if (o.wide) b.className = 'wide';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (o.keep) { o.fn && o.fn(); return; } this.closeDialog(); o.fn && o.fn(); });
      box.appendChild(b);
    }
    d.classList.add('show'); this._dlgOpen = true; this.g.input.enabled = false;
  }
  closeDialog() { this.$('#l2dlg').classList.remove('show'); this._dlgOpen = false; this.g.input.enabled = true; }
}
