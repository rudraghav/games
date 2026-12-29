// Embed the current party UI, table directory, art, fonts and both simulated games.
// Reuse the private-preview cast and styles. No session, signing keys or server.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { gzipSync, gunzipSync } = require('node:zlib');
// Playwright runs from a disposable folder. Resolve all inputs from this
// renderer, including when the caller reaches it through the docs symlink.
const root = path.resolve(__dirname, '../../../..');
const { build } = require(path.join(root, 'node_modules/.pnpm/node_modules/esbuild'));
const world = path.join(root, 'apps/web/src/features/lounge/world');
const raw = (f) => fs.readFileSync(path.resolve(root, f), 'utf8');
const data = (f) => fs.readFileSync(path.resolve(root, f)).toString('base64');
const source = (name) => raw(path.join(__dirname, name));
const original = (name) => source('../party-preview/' + name);

function media(folder, suffix, prefix) {
  const base = path.join(root, 'apps/web/public', folder);
  return Object.fromEntries(
    fs
      .readdirSync(base)
      .filter((name) => name.endsWith(suffix))
      .map((name) => ['/' + folder + '/' + name, prefix + data(path.join(base, name))]),
  );
}
const assets = {
  ...media('lounge', '.webp', 'data:image/webp;base64,'),
  // The arcade cabinet's cover, used by arcade.css.
  ...media('game-art', 'last-local.webp', 'data:image/webp;base64,'),
};
const sounds = media('sounds', '.mp3', '');

// Rehearsals layer scripted people and guides onto the same offline party.
function fixture(s, rehearsal, circles, shared) {
  const extensions = {
    rehearsal: [rehearsal, 'preview.tsx', 'dance'],
    choreography: [rehearsal, 'choreography.ts'],
    'dance-checks': [rehearsal, 'checks.ts'],
    circles: [circles, 'preview.tsx', 'conversation'],
    'circle-cast': [circles, 'cast.ts'],
    'circle-checks': [circles, 'checks.ts'],
  };
  s.onResolve({ filter: /^local:/ }, ({ path }) => {
    const name = path.slice(6);
    if (Object.hasOwn(extensions, name)) return { namespace: 'extension', path: name };
  });
  s.onLoad({ filter: /.*/, namespace: 'extension' }, ({ path: name }) => {
    const [folder, file, binding] = extensions[name];
    if (!folder && binding) return { contents: 'export const ' + binding + ' = undefined' };
    return {
      loader: file.endsWith('tsx') ? 'tsx' : 'ts',
      contents: raw(path.join(folder, file)),
      resolveDir: world,
    };
  });
  s.onResolve({ filter: /^local:(visitors|tables)$/ }, ({ path }) => ({
    namespace: 'demo',
    path: path.slice(6),
  }));
  s.onLoad({ filter: /.*/, namespace: 'demo' }, ({ path }) => ({
    loader: 'ts',
    contents: path === 'visitors' ? original('visitors.ts') : source('tables.ts'),
    resolveDir: world,
  }));
  if (!shared)
    for (const filter of [/\/PartyVoice$/, /\/party-voice-transport$/]) {
      s.onResolve({ filter }, () => ({ namespace: 'silent', path: 'silent' }));
    }
  s.onLoad({ filter: /.*/, namespace: 'silent' }, () => ({
    contents:
      'export const PartyVoice=()=>null;export function connectPartyVoice(){throw new Error("Silent preview")}',
  }));
  // The arcade cabinet plays a whole game and the venues stream their own music: neither is
  // part of these offline rehearsals, which must stay off the network.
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
  absWorkingDir: root,
  tsconfig: path.join(root, 'apps/web/tsconfig.json'),
  bundle: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
};

async function render(rehearsal, circles, shared) {
  const plugins = [
    {
      name: 'tables',
      setup: (s) => {
        shared?.register(s, world);
        fixture(s, rehearsal, circles, shared);
      },
    },
  ];
  const title = shared
    ? 'House party'
    : circles
      ? 'Conversation circles'
      : rehearsal
        ? 'Dance together'
        : 'Private party tables';
  const checks = shared
    ? shared.checks
    : source('checks.ts') +
      (rehearsal ? "\nimport 'local:dance-checks';" : '') +
      (circles ? "\nimport 'local:circle-checks';" : '');
  const storage =
    'const values=new Map(),demoStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};';
  const check = await build({
    banner: { js: storage },
    ...settings,
    plugins,
    stdin: { contents: checks, loader: 'ts', resolveDir: world },
    platform: 'node',
    format: 'esm',
  });
  await import(
    'data:text/javascript;base64,' + Buffer.from(check.outputFiles[0].contents).toString('base64')
  );
  const result = await build({
    ...settings,
    plugins,
    stdin: { contents: shared?.entry ?? source('preview.tsx'), loader: 'tsx', resolveDir: world },
    outdir: 'in-memory',
    platform: 'browser',
    metafile: true,
    minify: true,
    legalComments: 'inline',
  });
  const entry = (suffix) => result.outputFiles.find((f) => f.path.endsWith(suffix)).text;
  const script = entry('.js');
  assert(script.includes('assets["/lounge/portraits.webp"]') && script.includes('localAudio('));
  assert(
    script.includes(shared ? 'Match the lounges' : 'Lobby warm-up') &&
      script.includes('Go to party'),
  );
  assert(Object.keys(result.metafile.inputs).some((name) => name.endsWith('/PartyStage.tsx')));
  assert(
    !/getUserMedia|mediaDevices|getDisplayMedia|MediaRecorder|RTCPeerConnection|LiveKit|WebSocket|\bfetch\(|XMLHttpRequest|sendBeacon/.test(
      script,
    ),
  );
  for (const file of Object.keys(result.metafile.inputs)) {
    assert(!/lib\/session|supabase|livekit|party-voice-transport/.test(file), file);
    if (file.includes('api-client/')) assert(/\/(catalog.ts|catalog.json)$/.test(file), file);
  }
  assert(
    script.includes('Game tables') &&
      script.includes('Open table') &&
      script.includes('Visit table'),
  );
  assert(Object.keys(result.metafile.inputs).some((name) => name.endsWith('/PartyTables.tsx')));
  if (rehearsal) {
    assert(script.includes('Tara') && script.includes('games.sounds'));
    assert(!script.includes('window.localStorage'));
    assert(Object.keys(result.metafile.inputs).some((name) => name.endsWith('/dance-audio.ts')));
  }
  if (shared) {
    assert(script.includes('Test simulated mic') && script.includes('Split screen'));
    assert(Object.keys(result.metafile.inputs).some((f) => f.endsWith('/PartyVoice.tsx')));
  }
  if (circles || shared) {
    assert(Object.keys(result.metafile.inputs).some((file) => file.endsWith('/PartyCircles.tsx')));
    assert(
      script.includes('Conversation circle') &&
        !/localStorage|indexedDB|sessionStorage/.test(script),
    );
  }
  const body =
    storage +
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
  const css =
    '@layer base,components;' +
    fonts +
    theme +
    entry('.css') +
    original('preview.css') +
    (shared?.css ?? source('sample.css'));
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
    '<title>Games · ' +
    title +
    '</title><style>' +
    css +
    '</style></head><body><div id="app">Opening the offline party…</div>' +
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
  const filename = shared
    ? 'house-party.html'
    : circles
      ? 'party-circles.html'
      : rehearsal
        ? 'party-dance.html'
        : 'party-tables.html';
  fs.writeFileSync(path.join(shared?.folder || circles || rehearsal || __dirname, filename), html);
  console.log(
    title,
    Buffer.byteLength(html),
    shared
      ? 'bytes. Four local players, shared floor and lobby games.'
      : 'bytes. Simulated visitors and games.',
  );
}
module.exports = render;
if (require.main === module)
  render().catch((error) => {
    console.error(error.message.slice(0, 500));
    process.exitCode = 1;
  });
