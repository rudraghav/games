// The team waiting room and game for tests, without the party, the server or the relay.
// Prints one HTML page. Open it twice in the same browser as ?me=asha and ?me=bo: the two tabs
// find each other through a BroadcastChannel. Asha hosts. Nothing leaves the computer.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { build } = require(require.resolve('esbuild', { paths: [require.resolve('vitest')] }));
const page = `
import { mount } from './apps/web/src/games/last-local/arcade-entry';
const names = { asha: 'Asha', bo: 'Bo', chi: 'Chi', dev: 'Dev' };
const self = new URLSearchParams(location.search).get('me');
const channel = new BroadcastChannel('crew');
const here = [self];
const listeners = { data: new Set(), leave: new Set(), lost: new Set(), change: new Set() };
const listen = (kind) => (f) => (listeners[kind].add(f), () => listeners[kind].delete(f));
const tell = (kind, ...args) => listeners[kind].forEach((f) => f(...args));
let busy = false;
channel.onmessage = ({ data: [kind, from, value] }) => {
  if (kind === 'data') return tell('data', from, value);
  if (kind === 'busy') busy = value;
  if (kind === 'here' && !here.includes(from)) {
    here.push(from);
    here.sort();
    channel.postMessage(['here', self]);
  }
  if (kind === 'gone' && here.includes(from)) {
    here.splice(here.indexOf(from), 1);
    tell('leave', from);
  }
  tell('change');
};
channel.postMessage(['here', self]);
const leave = () => channel.postMessage(['gone', self]);
addEventListener('pagehide', leave);
mount(document.querySelector('main'), {
  soundsOn: () => false,
  setSounds() {},
  back() {
    leave();
    document.title = 'Back at the party';
  },
  crew: {
    link: {
      self,
      send: (bytes) => channel.postMessage(['data', self, bytes]),
      onData: listen('data'),
      onLeave: listen('leave'),
      onLost: listen('lost'),
    },
    host: 'asha',
    members: () => here.map((link) => ({ link, name: names[link] })),
    subscribe: listen('change'),
    busy: () => busy,
    playing(on) {
      busy = on;
      channel.postMessage(['busy', self, on]);
    },
  },
});`;
const { outputFiles } = await build({
  stdin: { contents: page, resolveDir: resolve('.'), loader: 'js' },
  bundle: true,
  write: false,
  outdir: 'crew',
  platform: 'browser',
  format: 'iife',
  minify: true,
  target: 'es2022',
  nodePaths: [resolve('apps/web/node_modules')],
  tsconfig: resolve('apps/web/tsconfig.json'),
  legalComments: 'none',
});
const text = (kind) => outputFiles.find((file) => file.path.endsWith(kind))?.text ?? '';
process.stdout.write(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<title>Team run check</title>
<style>body{margin:0;background:#121519}main{position:fixed;inset:0}${text('.css')}</style><main></main>
<script>${text('.js').replace(/<\/script/gi, '<\\/script')}</script></html>`);
