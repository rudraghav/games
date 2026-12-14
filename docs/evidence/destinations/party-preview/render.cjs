// Run from the workspace root. Every browser dependency is embedded, including the
// original art, sounds and fonts. No local session, server or invitation is included.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { build } = require(path.resolve('node_modules/.pnpm/node_modules/esbuild'));
const world = path.resolve('apps/web/src/features/lounge/world');
const raw = (f) => fs.readFileSync(f, 'utf8');
const data = (f) => fs.readFileSync(f).toString('base64');
const imageDir = 'apps/web/public/lounge',
  soundDir = 'apps/web/public/sounds';
const assets = Object.fromEntries(
  fs
    .readdirSync(imageDir)
    .filter((n) => n.endsWith('.webp'))
    .map((n) => ['/lounge/' + n, 'data:image/webp;base64,' + data(imageDir + '/' + n)]),
);
const sounds = Object.fromEntries(
  fs
    .readdirSync(soundDir)
    .filter((n) => n.endsWith('.mp3'))
    .map((n) => ['/sounds/' + n, data(soundDir + '/' + n)]),
);
const source = (name) => raw(path.join(__dirname, name));
const settings = {
  tsconfig: 'apps/web/tsconfig.json',
  bundle: true,
  write: false,
  minify: true,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'offline',
      setup(s) {
        // The earlier, silent preview never has a voice door or loads media.
        for (const filter of [/\/PartyVoice$/, /\/party-voice-transport$/]) {
          s.onResolve({ filter }, () => ({ namespace: 'silent', path: 'silent' }));
        }
        s.onLoad({ namespace: 'silent', filter: /.*/ }, () => ({
          contents:
            'export const PartyVoice=()=>null; export function connectPartyVoice(){throw new Error("Silent preview")}',
        }));
        s.onResolve({ filter: /^local:visitors$/ }, () => ({
          namespace: 'local',
          path: 'visitors',
        }));
        s.onLoad({ filter: /.*/, namespace: 'local' }, () => ({
          loader: 'ts',
          contents: source('visitors.ts'),
          resolveDir: world,
        }));
        s.onResolve({ filter: /^\/lounge\// }, (args) => {
          assert(assets[args.path], 'Missing CSS asset ' + args.path);
          return { external: true, path: assets[args.path] };
        });
        s.onLoad({ filter: /SalonScene\.tsx$/ }, (args) => ({
          loader: 'tsx',
          contents: raw(args.path).replace(
            'this.atlas.load(`${ART}/portraits.webp`)',
            'this.atlas.load(assets["/lounge/portraits.webp"])',
          ),
        }));
        s.onLoad({ filter: /shared\/sound-player\.ts$/ }, (args) => ({
          loader: 'ts',
          contents: raw(args.path).replaceAll(
            'fetch(`${SOUNDS_PATH}',
            'localAudio(`${SOUNDS_PATH}',
          ),
        }));
        s.onLoad({ filter: /shared\/sound\.ts$/ }, (args) => ({
          loader: 'ts',
          contents: raw(args.path).replaceAll('window.localStorage', 'demoStorage'),
        }));
      },
    },
  ],
};

async function render() {
  const checked = await build({
    ...settings,
    stdin: { contents: source('checks.ts'), loader: 'ts', resolveDir: world },
    platform: 'node',
    format: 'esm',
  });
  await import(
    'data:text/javascript;base64,' + Buffer.from(checked.outputFiles[0].contents).toString('base64')
  );

  const result = await build({
    ...settings,
    stdin: { contents: source('preview.tsx'), loader: 'tsx', resolveDir: world },
    outdir: 'in-memory',
    platform: 'browser',
    metafile: true,
    legalComments: 'inline',
  });
  const entry = (suffix) => result.outputFiles.find((f) => f.path.endsWith(suffix)).text;
  const text = entry('.js');
  assert(text.includes('assets["/lounge/portraits.webp"]'));
  assert(text.includes('localAudio('));
  assert(!text.includes('fetch('));
  for (const file of Object.keys(result.metafile.inputs)) {
    assert(!file.includes('lib/session') && !file.includes('supabase'));
    if (file.includes('api-client/'))
      assert(
        [
          'packages/api-client/src/catalog.ts',
          'packages/api-client/src/generated/catalog.json',
        ].includes(file),
        file,
      );
  }
  const script =
    'const assets=' +
    JSON.stringify(assets) +
    ',sounds=' +
    JSON.stringify(sounds) +
    ';' +
    'const values=new Map(),demoStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};' +
    'function localAudio(path){return Promise.resolve(new Response(Uint8Array.from(atob(sounds[path]),c=>c.charCodeAt(0))))}' +
    text;
  new Function(script);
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
  const css = '@layer base,components;' + fonts + theme + entry('.css') + source('preview.css');
  assert(!/url\((?!['"]?data:)/.test(css));
  assert(!css.includes('@import'));
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="referrer" content="no-referrer">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; connect-src 'none'\">" +
    '<title>Games · Private party preview</title><style>' +
    css +
    '</style></head><body><div id="app"></div>' +
    '<script>' +
    script.replace(/<\/script/gi, '<\\/script') +
    '</script>' +
    '<!--' +
    licenses.replace(/--/g, '–') +
    '--></body></html>';
  assert(!html.includes('/Users/'));
  if (process.argv.includes('--stdout')) {
    process.stdout.write(html);
    return;
  }
  fs.writeFileSync(path.resolve(__dirname, '../private-party.html'), html);
  console.log(
    'Offline preview',
    Buffer.byteLength(html),
    'bytes;',
    Object.keys(assets).length,
    'images;',
    Object.keys(sounds).length,
    'sounds.',
  );
}
render().catch((error) => {
  console.error(error.message.slice(0, 440));
  process.exitCode = 1;
});
