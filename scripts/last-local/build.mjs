// Run from the workspace root. No CDN or runtime project checkout needed by the HTML.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), process.cwd()] }),
);
const {
  outputFiles: [output],
} = buildSync({
  stdin: {
    contents:
      "import {mount} from './apps/web/src/games/last-local/mount';mount(document.getElementById('stage'));",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'iife',
  platform: 'browser',
  minify: true,
  write: false,
  target: 'es2022',
  legalComments: 'inline',
});
const read = (path) => readFileSync(path, 'utf8');
const css = read('packages/ui/src/styles/last-local.css');
const modules = existsSync('apps/web/node_modules/three/LICENSE')
  ? 'apps/web/node_modules/'
  : 'node_modules/';
const licenses = ['three', 'lucide-react'].map((pkg) => read(modules + pkg + '/LICENSE')).join('\n');
const edition = process.argv[3] ?? 'modern';
if (!['modern', 'arcade', 'siege'].includes(edition)) throw new Error('Choose modern, arcade or siege');
// Optional diagnostics stay out of production, ordinary exports and LAN builds.
const diagnostic =
  process.argv[4] === '--check-clock'
    ? readFileSync(new URL('./clock-check.js', import.meta.url), 'utf8')
    : '';
// Guard the whole diagnostic page, including the game boot. Ordinary exports
// remain independent of the test runner.
const game = output.text.replace(/<\/script/gi, '<\\/script');
const boot = diagnostic
  ? `if (window.__graphicsGuardInstalled) {
${game}
${diagnostic}
} else {
  document.getElementById('stage').textContent = 'Use the guarded Chrome test runner.';
}`
  : game;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#090b10"><title>Last Local · ${edition === 'siege' ? 'Siege · World Tour' : edition === 'arcade' ? 'Arcade 2D' : 'Modern 3D'}</title>
<link rel="icon" href="data:,">
<style>html,body{margin:0;background:#090b10;color:white} ${css}</style>
</head><body><main id="stage" data-edition="${edition}">Loading Last Local…</main>
<script>/* ${licenses.replaceAll('*/', '* /')} */
${boot}</script>
</body></html>`;
const path = resolve(
  process.argv[2] ??
    (edition === 'siege'
      ? 'Last-Local-Siege.html'
      : edition === 'arcade'
        ? 'Last-Local-Arcade.html'
        : 'Last-Local-Modern.html'),
);
writeFileSync(path, html);
console.log('Wrote', path, Buffer.byteLength(html), 'bytes');
