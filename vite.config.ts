import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// npm run build → dist/（GitHub Pages）；npm run build:single → 單一 HTML
export default defineConfig(({ mode }) => ({ base: './', plugins: mode === 'single' ? [viteSingleFile()] : [], build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022', chunkSizeWarningLimit: 3000, ...(mode === 'single' ? { assetsInlineLimit: 1e8 } : {}) } }));
