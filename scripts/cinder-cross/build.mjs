// Standalone practice. No app server, network requests or asset folders required.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const { buildSync } = require(require.resolve('esbuild', { paths: [require.resolve('vitest')] }));
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const js = buildSync({
  stdin: {
    resolveDir: resolve(root, 'apps/web/src/games/cinder-cross'),
    contents: "import {startTown} from './start'; startTown(document.getElementById('stage'));",
  },
  bundle: true,
  target: 'es2022',
  platform: 'browser',
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'inline',
}).outputFiles[0].text;
const licenses = ['three', 'lucide-react']
  .map((pkg) => read('apps/web/node_modules/' + pkg + '/LICENSE'))
  .join('\n');
export const html = `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,"><title>Cinder Cross</title>
<style>body{background:#090b12;color:#f6f2e7;margin:0}${['arcade-base', 'first-person', 'cinder-cross'].map((name) => read(`packages/ui/src/styles/${name}.css`)).join('\n')}</style>
</head><body><main id="stage">Loading Cinder Cross…</main>
<script>/* ${licenses.replaceAll('*/', '* /')} */
${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const destination = resolve(process.argv[2] ?? 'Cinder-Cross.html');
  writeFileSync(destination, html);
  console.log('Wrote', destination, Buffer.byteLength(html), 'bytes');
}
