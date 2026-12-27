// Instellingen van de speler (startmenu > Opties), bewaard op het toestel.
const KEY = 'flat-opties';
const DEFAULTS = { volume: 1, look: 1, bright: 1, vibrate: true, camcorder: true, tape: true, fps: false };
// grenzen van de schuiven
export const RANGES = { volume: [0, 1], look: [0.4, 2], bright: [0.6, 1.6] };

function load() {
  const out = { ...DEFAULTS };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* geen of kapotte opslag: standaard */ }
  if (saved && typeof saved === 'object') for (const k of Object.keys(DEFAULTS)) {
    if (typeof saved[k] !== typeof DEFAULTS[k]) continue;
    out[k] = RANGES[k] ? Math.max(RANGES[k][0], Math.min(RANGES[k][1], saved[k])) : saved[k];
  }
  return out;
}

export const settings = load();

export function setSetting(key, value) {
  settings[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privévenster: geldt dan alleen nu */ }
}
