// Local WebGL checks. Run with node scripts/last-local/lounge-check.mjs OUT.html.
// Serve the result with apps/web/public/lounge at /lounge. No account or server API.
// Examples: ?zone=frat&view=dj&zoom=85, ?zone=dunes&view=palace, ?zone=reef&view=t2
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { build } = require(require.resolve('esbuild', { paths: [require.resolve('vitest')] }));
const path = process.argv[2];
if (!path?.endsWith('.html')) throw new Error('Specify a new local .html file');
const { outputFiles } = await build({
  entryPoints: [resolve('scripts/last-local/lounge-scene.ts')],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  minify: true,
  target: 'es2022',
  nodePaths: [resolve('apps/web/node_modules')],
  tsconfig: resolve('apps/web/tsconfig.json'),
  legalComments: 'inline',
  plugins: [
    {
      name: 'local-scene-access',
      setup(builder) {
        // Expose the private frame loop only in this disposable test bundle.
        builder.onLoad({ filter: /\/SalonScene\.tsx$/ }, ({ path }) => ({
          contents: readFileSync(path, 'utf8') + '\nexport { SalonRenderer };',
          loader: 'tsx',
        }));
      },
    },
  ],
});
writeFileSync(
  path,
  `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><title>Lounge render check</title>
<style>body{background:#10131a;color:#fff;margin:0}main,canvas{position:fixed;inset:0}
output{position:fixed;bottom:0;left:0;max-width:100%;overflow-wrap:anywhere;font:12px/1.4 monospace;color:#fff;background:#090d14de;padding:5px}</style>
<main></main><output>Loading textures</output>
<script>
function fail(why) {
  document.title = 'Render failed';
  document.querySelector('output').textContent = 'Failed · '+why;
}
window.addEventListener('error',e=>fail(e.message));
window.addEventListener('unhandledrejection',e=>fail(e.reason?.message??'Unhandled rejection'));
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
