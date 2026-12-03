// Single-file demo build (used for the in-browser PayZeus demo with mock-api.js)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  build: { outDir: 'dist-demo', assetsInlineLimit: 100000000 },
});
