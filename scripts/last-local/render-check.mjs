// Bundle a local, fixed workload for browser comparisons. No game bundle
// imports this file. Usage: node scripts/last-local/render-check.mjs OUT.html
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { buildSync } = require(require.resolve('esbuild', { paths: [require.resolve('vitest')] }));
const path = process.argv[2];
if (!path?.endsWith('.html')) throw new Error('Specify a new local .html file');
const source = resolve(process.argv[3] ?? '.', 'scripts/last-local');
const { outputFiles } = buildSync({
  stdin: {
    contents: readFileSync(new URL('render-scene.ts', import.meta.url), 'utf8'),
    resolveDir: source,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  minify: true,
  target: 'es2022',
  nodePaths: [resolve('apps/web/node_modules')],
  legalComments: 'inline',
});
writeFileSync(
  path,
  `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><title>Last Local render check</title>
<style>body{background:#10131a;color:#fff;margin:0}
canvas{position:fixed;inset:0;width:100%;height:100%}
output{position:fixed;bottom:0;left:0;max-width:100%;overflow-wrap:anywhere;font:12px/1.4 monospace;color:#fff;background:#090d14de;padding:5px}</style>
<canvas id="art"></canvas><canvas id="fx"></canvas><output>Rendering</output>
<script>
window.addEventListener('error',e=>{
  document.title='Render failed';
  document.querySelector('output').textContent='Failed · '+e.message;
});
</script>
<script>
if (!window.__graphicsGuardInstalled) {
  document.title = 'Render blocked';
  document.querySelector('output').textContent = 'Use node scripts/graphics-browser.cjs with this local URL.';
} else {
${outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}
}
</script>`,
  { flag: 'wx' },
);
