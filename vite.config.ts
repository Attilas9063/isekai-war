import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string;
/** 檔名固定，只用 ?v= 區分版本：舊網頁仍找得到檔案，不會因更新而破圖。另輸出 version.json 供遊戲檢查新版。 */
const stable = (): Plugin => ({
  name: 'stable-names', transformIndexHtml: { order: 'post', handler: (h) => h.replace(/(assets\/[\w.-]+\.(?:js|css))"/g, `$1?v=${version}"`) },
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }); }
});
// npm run build → dist/（GitHub Pages）；npm run build:single → 單一 HTML
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return { base: './', define: { __VERSION__: JSON.stringify(version) }, plugins: [single ? viteSingleFile() : stable()],
    build: { outDir: single ? 'dist-single' : 'dist', target: 'es2022', chunkSizeWarningLimit: 3000, assetsInlineLimit: single ? 1e8 : 0,
      ...(single ? {} : { rollupOptions: { output: { inlineDynamicImports: true, entryFileNames: 'assets/game.js', assetFileNames: 'assets/[name][extname]' } } }) } };
});
