// Embed the shared host and four independently mounted copies of PartyFloor.
// The existing offline packer enforces no network, login, storage or real mic.
const fs = require('node:fs');
const path = require('node:path');
const render = require('../tables-preview/render.cjs');
const read = (file) => fs.readFileSync(path.resolve(__dirname, file), 'utf8');
const modules = {
  'shared-party': 'party.ts',
  'shared-game': 'game.tsx',
  'shared-circles': 'circles.ts',
  'shared-tables': 'tables.ts',
  'table-checks': 'table-checks.ts',
  'group-checks': 'circle-checks.ts',
  relay: '../voice-preview/relay.ts',
};
function register(s, world) {
  s.onResolve({ filter: /^local:/ }, ({ path }) => {
    const name = path.slice(6);
    if (Object.hasOwn(modules, name)) return { namespace: 'shared', path: name };
  });
  s.onResolve({ filter: /\/party-voice-transport$/ }, () => ({
    namespace: 'shared',
    path: 'relay',
  }));
  s.onLoad({ filter: /.*/, namespace: 'shared' }, ({ path: name }) => ({
    loader: modules[name].endsWith('.tsx') ? 'tsx' : 'ts',
    contents: read(modules[name]),
    resolveDir: world,
  }));
  s.onLoad({ filter: /\/party-mic\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents:
      "import {sampleStream} from 'local:relay';\n" +
      read(path).replace('navigator.mediaDevices.getUserMedia', 'sampleStream'),
  }));
  s.onLoad({ filter: /\/party-camera\.ts$/ }, ({ path }) => ({
    loader: 'ts',
    contents:
      "import {sampleFace} from 'local:relay';\n" +
      read(path).replace(
        /navigator\.mediaDevices\.getUserMedia\([\s\S]*?\n  \}\);/,
        'sampleFace();',
      ),
  }));
  s.onLoad({ filter: /\/PartyVoice\.tsx$/ }, ({ path }) => ({
    loader: 'tsx',
    contents: read(path)
      .replace('Test microphone', 'Test simulated mic')
      .replace('Waiting for permission…', 'Starting tone…')
      .replace('Check my camera', 'Check simulated camera')
      .replace('I’m 18 or older', 'Play sample tones on this device')
      .replace(
        'Say a few words. This test stays on your device.',
        'A generated tone moves the meter. Your real mic stays off.',
      )
      .replace(
        'Hold the mic in the party header to speak. Your mic goes quiet on release or after 20 seconds.',
        'Hold the mic in the header to test a tone on this device.',
      )
      .replace(
        'You’re listening. Test your mic here before turning on push to talk.',
        'Each guest in voice plays a tune. This preview never opens your microphone.',
      )
      .replace(
        'Your circle can talk from anywhere in the party. You join with your mic off.',
        'Everyone in circle voice hears the same tunes across the room. Your real mic stays off.',
      )
      .replace(
        'Hear nearby friends as you walk around. You join with your mic off.',
        'Join with two players to hear their tunes change with distance. Your real mic stays off.',
      ),
  }));
}
render(null, null, {
  register,
  folder: __dirname,
  entry: read('preview.tsx'),
  css: read('preview.css') + read('game.css'),
  checks: read('checks.ts'),
}).catch((e) => {
  console.error(e.name, e.message.slice(0, 520));
  process.exitCode = 1;
});
