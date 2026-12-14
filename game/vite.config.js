import { defineConfig } from 'vite';
// base './' zodat het op GitHub Pages in een submap werkt
export default defineConfig({ base: './', build: { outDir: 'dist', chunkSizeWarningLimit: 1500 } });
