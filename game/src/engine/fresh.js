import { DefaultLoadingManager } from 'three';

// Zet de vingerafdruk van een bestand uit public/ achter het adres (zie vite.config.js).
// Zonder dit kan een telefoon na een update nieuwe code met oude modellen of oud licht mengen.
/* global __FILES__ */
const FILES = __FILES__;

export function fresh(url) {
  if (/^(data|blob):|\?/.test(url)) return url;
  const hash = FILES[url.replace(/^\.?\//, '')];
  return hash ? `${url}?${hash}` : url;
}

// geldt voor alles wat via three.js geladen wordt; losse fetch-aanroepen gebruiken fresh() zelf
DefaultLoadingManager.setURLModifier(fresh);
