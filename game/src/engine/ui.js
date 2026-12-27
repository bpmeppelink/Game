// Tekst op het scherm en trillen.
import { settings } from './settings.js';

const msgEl = () => document.getElementById('message');
let hideTimer = null;

export function showMessage(text, seconds = 0) {
  const el = msgEl();
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(hideTimer);
  if (seconds > 0) hideTimer = setTimeout(hideMessage, seconds * 1000);
}

export function hideMessage() {
  msgEl().classList.remove('show');
}

export function vibrate(pattern) {
  if (settings.vibrate && navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch { /* sommige browsers staan het niet toe */ }
  }
}

export async function goFullscreenLandscape() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
  } catch { /* niet elke browser ondersteunt dit; dan speelt het gewoon in het venster */ }
}
