import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Versie van deze publicatie. De pagina vergelijkt hem met version.txt op de server (zie index.html).
const VERSION = (process.env.GITHUB_SHA || String(Date.now())).slice(0, 10);

// Vingerafdruk per bestand uit public/. Die komt achter het adres te staan (engine/fresh.js), zodat een
// telefoon een gewijzigd bestand meteen ophaalt en een ongewijzigd bestand niet opnieuw hoeft te laden.
const files = {};
for (const e of readdirSync('public', { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const p = join(e.parentPath, e.name);
  files[p.replace(/\\/g, '/').replace(/^public\//, '')] = createHash('md5').update(readFileSync(p)).digest('hex').slice(0, 8);
}

const version = {
  name: 'versie',
  transformIndexHtml: (html) => html.replaceAll('__VERSION__', VERSION),
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.txt', source: VERSION }); },
};

// base './' zodat het op GitHub Pages in een submap werkt
export default defineConfig({
  base: './',
  define: { __FILES__: JSON.stringify(files) },
  plugins: [version],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
