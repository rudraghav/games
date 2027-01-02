// Standalone practice. No app server, network requests or asset folders required.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findEsbuild, inlineScript, licenceNotice, repoRoot } from '../lib/game-bundle.mjs';

const read = (file) => readFileSync(resolve(repoRoot, file), 'utf8');
const js = findEsbuild().buildSync({
  stdin: {
    resolveDir: resolve(repoRoot, 'apps/web/src/games/cinder-cross'),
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
export const html = `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,"><title>Cinder Cross</title>
<style>body{background:#090b12;color:#f6f2e7;margin:0}${['arcade-base', 'first-person', 'cinder-cross'].map((name) => read(`packages/ui/src/styles/${name}.css`)).join('\n')}</style>
</head><body><main id="stage">Loading Cinder Cross…</main>
<script>${licenceNotice()}
${inlineScript(js)}</script></body></html>`;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const destination = resolve(process.argv[2] ?? 'Cinder-Cross.html');
  writeFileSync(destination, html);
  console.log('Wrote', destination, Buffer.byteLength(html), 'bytes');
}
