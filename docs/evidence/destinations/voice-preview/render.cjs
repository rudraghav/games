// Standalone variant of ../party-preview/render.cjs. Reuse the real floor, the
// earlier preview's cast and styles, and substitute only local test media.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { gzipSync, gunzipSync } = require('node:zlib');
const { build } = require(path.resolve('node_modules/.pnpm/node_modules/esbuild'));
const world = path.resolve('apps/web/src/features/lounge/world');
const raw = (f) => fs.readFileSync(f, 'utf8');
const data = (f) => fs.readFileSync(f).toString('base64');
const source = (name) => raw(path.join(__dirname, name));
const original = (name) => source('../party-preview/' + name);

function media(folder, suffix, prefix) {
  const base = path.join('apps/web/public', folder);
  return Object.fromEntries(
    fs
      .readdirSync(base)
      .filter((name) => name.endsWith(suffix))
      .map((name) => ['/' + folder + '/' + name, prefix + data(path.join(base, name))]),
  );
}
const assets = {
  ...media('lounge', '.webp', 'data:image/webp;base64,'),
  ...media('game-art', 'last-local.webp', 'data:image/webp;base64,'),
};
const sounds = media('sounds', '.mp3', '');

function fixture(s) {
  s.onResolve({ filter: /^local:(visitors|cast|relay)$/ }, ({ path }) => ({
    namespace: 'local',
    path: path.slice(6),
  }));
  s.onResolve({ filter: /\/party-voice-transport$/ }, () => ({
    namespace: 'local',
    path: 'relay',
  }));
  s.onLoad({ filter: /.*/, namespace: 'local' }, ({ path }) => ({
    loader: 'ts',
    contents: path === 'visitors' ? original('visitors.ts') : source(path + '.ts'),
    resolveDir: world,
  }));
  s.onLoad({ filter: /\/party-mic\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents:
      "import {sampleStream} from 'local:relay';\n" +
      raw(path).replace('navigator.mediaDevices.getUserMedia', 'sampleStream'),
  }));
  s.onLoad({ filter: /\/party-camera\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents:
      "import {sampleFace} from 'local:relay';\n" +
      raw(path).replace(
        /navigator\.mediaDevices\.getUserMedia\([\s\S]*?\n  \}\);/,
        'sampleFace();',
      ),
  }));
  // Keep the real state machine. Label each local substitute in its own dialog.
  s.onLoad({ filter: /\/PartyVoice\.tsx$/ }, ({ path }) => ({
    loader: 'tsx',
    contents: raw(path)
      .replace('Test microphone', 'Test simulated mic')
      .replace('Waiting for permission…', 'Preparing tone…')
      .replace('Check my camera', 'Check simulated camera')
      .replace(
        'Hold the mic in the party header to speak. Your mic goes quiet on release or after 20 seconds.',
        'Hold the mic in the header to add a note. Release to go quiet.',
      )
      .replace(
        'Say a few words. This test stays on your device.',
        'A test tone moves the meter. Your real mic stays off.',
      )
      .replace(
        'You’re listening. Test your mic here before turning on push to talk.',
        'You’re listening to simulated guests. Try the test tone to play along.',
      )
      .replace(
        'Hear nearby friends as you walk around. You join with your mic off.',
        'Offline rehearsal. Walk closer to hear each guest’s tune. Your real mic stays off.',
      ),
  }));
  // The arcade cabinet and the venues' own music are not part of this offline rehearsal.
  s.onResolve({ filter: /^\.\/Arcade$/ }, () => ({ namespace: 'silent-arcade', path: 'Arcade' }));
  s.onLoad({ filter: /.*/, namespace: 'silent-arcade' }, () => ({
    contents: 'export const Arcade=()=>null',
  }));
  s.onLoad({ filter: /world\/venue-audio\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents: raw(path).replace('await fetch(stage.url, options)', 'await localAudio(stage.url)'),
    resolveDir: world,
  }));
  s.onResolve({ filter: /^\/(lounge|game-art)\// }, ({ path }) => {
    assert(assets[path], 'Missing CSS asset ' + path);
    return { external: true, path: assets[path] };
  });
  s.onLoad({ filter: /SalonScene\.tsx$/ }, ({ path }) => ({
    loader: 'tsx',
    contents: raw(path).replace(
      'this.atlas.load(`${ART}/portraits.webp`)',
      'this.atlas.load(assets["/lounge/portraits.webp"])',
    ),
  }));
  s.onLoad({ filter: /shared\/sound-player\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents: raw(path).replaceAll('fetch(`${SOUNDS_PATH}', 'localAudio(`${SOUNDS_PATH}'),
  }));
  s.onLoad({ filter: /shared\/sound\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents: raw(path).replaceAll('window.localStorage', 'demoStorage'),
  }));
}
const settings = {
  tsconfig: 'apps/web/tsconfig.json',
  bundle: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'rehearsal', setup: fixture }],
};

async function render() {
  const check = await build({
    ...settings,
    stdin: { contents: source('checks.ts'), loader: 'ts', resolveDir: world },
    platform: 'node',
    format: 'esm',
  });
  await import(
    'data:text/javascript;base64,' + Buffer.from(check.outputFiles[0].contents).toString('base64')
  );
  const result = await build({
    ...settings,
    stdin: { contents: source('preview.tsx'), loader: 'tsx', resolveDir: world },
    outdir: 'in-memory',
    platform: 'browser',
    metafile: true,
    minify: true,
    legalComments: 'inline',
  });
  const entry = (suffix) => result.outputFiles.find((f) => f.path.endsWith(suffix)).text;
  const script = entry('.js');
  assert(script.includes('assets["/lounge/portraits.webp"]') && script.includes('localAudio('));
  assert(script.includes('Check simulated camera'));
  assert(script.includes('Test simulated mic') && script.includes('Hold to talk'));
  assert(
    script.includes('A test tone moves the meter') &&
      script.includes('Walk closer to hear each guest'),
  );
  assert(
    !/getUserMedia|mediaDevices|getDisplayMedia|MediaRecorder|RTCPeerConnection|LiveKit|WebSocket|\bfetch\(|XMLHttpRequest|sendBeacon/.test(
      script,
    ),
  );
  for (const file of Object.keys(result.metafile.inputs)) {
    assert(!/lib\/session|supabase|livekit|party-voice-transport/.test(file), file);
    if (file.includes('api-client/')) assert(/\/(catalog.ts|catalog.json)$/.test(file), file);
  }
  const body =
    'const values=new Map(),demoStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};' +
    'function localAudio(path){return Promise.resolve(!sounds[path]?new Response(null,{status:404}):new Response(Uint8Array.from(atob(sounds[path]),c=>c.charCodeAt(0))))}' +
    script;
  new Function(body);
  const packed = gzipSync(body, { level: 9 }).toString('base64');
  assert.equal(gunzipSync(Buffer.from(packed, 'base64')).toString(), body);
  const typefaces = ['DMSans', 'Fraunces'];
  const fonts = typefaces
    .map(
      (f) =>
        '@font-face{font-family:' +
        f +
        ';src:url(data:font/ttf;base64,' +
        data('apps/web/assets/fonts/' + f + '-Medium.ttf') +
        ')}',
    )
    .join('');
  const licenses = typefaces.map((f) => raw('apps/web/assets/fonts/' + f + '-OFL.txt')).join('\n');
  const theme = raw('packages/ui/src/styles/theme.css')
    .replace(/^@import.*$/gm, '')
    .replace('@theme static', ':root');
  const css = '@layer base,components;' + fonts + theme + entry('.css') + original('preview.css');
  assert(!/url\((?!['"]?data:)/.test(css) && !css.includes('@import'));
  const loader =
    'const assets=' +
    JSON.stringify(assets) +
    ',sounds=' +
    JSON.stringify(sounds) +
    ';' +
    'async function start(){' +
    'const bytes=Uint8Array.from(atob("' +
    packed +
    '"),ch=>ch.charCodeAt(0));' +
    'const source=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));' +
    'const app=document.createElement("script");app.textContent=await new Response(source).text();' +
    'document.body.append(app);}' +
    'start().catch(()=>document.querySelector("#app").textContent="Open this file in a current browser with gzip support.");';
  new Function(loader);
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="referrer" content="no-referrer">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; connect-src 'none'\">" +
    '<title>Games · Voice rehearsal</title><style>' +
    css +
    '</style></head><body><div id="app">Opening the offline rehearsal…</div>' +
    '<script>' +
    loader +
    '</script><!--' +
    licenses.replace(/--/g, '–') +
    '--></body></html>';
  assert(!html.includes('/Users/') && Buffer.byteLength(html) < 3000000);
  if (process.argv.includes('--stdout')) {
    process.stdout.write(html);
    return;
  }
  fs.writeFileSync(path.join(__dirname, 'voice-rehearsal.html'), html);
  console.log('Voice rehearsal', Buffer.byteLength(html), 'bytes. Local test media only.');
}
render().catch((error) => {
  console.error(error.message.slice(0, 500));
  process.exitCode = 1;
});
