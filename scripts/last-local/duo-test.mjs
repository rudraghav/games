// Real loopback sockets, an ephemeral port and the browser transport.
// The clock is advanced manually so a complete loss needs no timer or fixture HP.
import assert from 'node:assert/strict';
import { setImmediate as next } from 'node:timers/promises';
import { createRequire } from 'node:module';
import { startDuo } from './duo-server.mjs';
const require = createRequire(import.meta.url);
const { WebSocket: WS } = require(
  require.resolve('next/dist/compiled/ws', { paths: ['apps/web'] }),
);
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), process.cwd()] }),
);
const js = buildSync({
  stdin: {
    resolveDir: process.cwd() + '/apps/web/src/games/last-local',
    contents:
      'export * from "./duo-client";export * from "./duo-wire";export {guns} from "./weapons";',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const { connectDuo, guns, duoPath, validInvite, idle } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);
const game = await startDuo({
  port: 0,
  html: '<head></head>',
  manual: true,
  testSeed: 78,
  web: '',
});
const url = new URL('http://127.0.0.1:' + game.port);
globalThis.location = url;
// A controllable browser timer lets the test cover dead connections and long
// intentional pauses without changing Node's timers or the websocket clock.
const timers = new Map();
let nextTimer = 0;
globalThis.window = {
  setTimeout(run, ms) {
    timers.set(++nextTimer, { run, ms });
    return nextTimer;
  },
  clearTimeout(id) {
    timers.delete(id);
  },
};
function expiry(ms) {
  const current = [...timers.values()];
  assert.equal(current.length, 1);
  assert.equal(current[0].ms, ms);
  current[0].run();
}
let lastSocket;

globalThis.WebSocket = class extends WS {
  constructor(path) {
    super(path, { origin: url.origin });
    lastSocket = this;
  }
};
async function until(test) {
  const end = performance.now() + 3000;
  while (!test()) {
    if (performance.now() > end) throw new Error('Timed out waiting for ' + test);
    await next();
  }
}
const players = [];
function player(mode, code, gun = guns[0]) {
  const p = { paused: false };
  players.push(p);
  p.session = connectDuo({
    mode,
    code,
    gun,
    pace: mode === 'join' ? 'classic' : 'siege',
    onInvite: (c) => (p.invite = c),
    onStart: (s) => (p.s = s),
    onPause: (b) => (p.paused = b),
    onError: (e) => (p.error = e),
  });
  // Flush all preceding client packets before manually advancing the clock.
  const socket = lastSocket;
  p.flush = () =>
    new Promise((resolve) => {
      socket.once('pong', resolve);
      socket.ping();
    });
  p.sample = (input = idle) => p.session.sample(p.s, input, 1 / 60);
  return p;
}
async function run() {
  const res = await fetch(url);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /name="last-local-duo"/);
  assert.equal((await fetch(new URL('/api/backend/v1/games', url))).status, 404);
  const wrong = new WS('ws://' + url.host + duoPath, { origin: 'http://localhost:1' });
  await new Promise((resolve, reject) => {
    wrong.once('error', resolve);
    wrong.once('open', () => reject(new Error('Allowed unrelated origin')));
  });
  const waiting = player('host');
  await until(() => waiting.invite);
  game.advance(performance.now() + 600001);
  await until(() => waiting.error);
  assert.match(waiting.error, /expired/);
  assert.equal(game.count(), 0);
  const abandoned = player('host');
  await until(() => abandoned.invite);
  expiry(600000);
  assert.match(abandoned.error, /expired/);
  await until(() => !game.count());

  const host = player('host');
  await until(() => host.invite);
  assert.match(host.invite, validInvite);
  const mate = player('join', host.invite.toLowerCase(), guns[1]);
  await until(() => mate.s && host.s);
  assert.equal(host.s.partner.id, mate.s.player.id);
  assert.equal(mate.s.player.primary.gun.id, guns[1].id);
  assert.equal(mate.s.siege, true);
  const third = player('join', host.invite);
  await until(() => third.error);
  assert.match(third.error, /expired|used/);
  assert.equal(game.count(), 1);
  const initialX = host.s.player.x,
    initialY = mate.s.player.y;
  mate.sample();
  await mate.flush();
  for (let i = 0; i < 180; i++) game.advance();
  await mate.flush();
  mate.sample();
  assert.equal(mate.s.time, 0, 'Simulation started before the host returned.');
  host.sample({ ...idle, mx: -1, ax: -1, fire: true, pressed: true });
  host.sample({ ...idle, mx: -1, ax: -1 });
  mate.sample({ ...idle, my: 1, ay: 1, swap: true });
  await Promise.all([host.flush(), mate.flush()]);
  for (let i = 0; i < 12; i++) {
    game.advance();
    await next();
    host.sample({ ...idle, mx: -1, ax: -1 });
    mate.sample({ ...idle, my: 1, ay: 1 });
  }
  await until(() => {
    host.sample();
    mate.sample();
    return host.s.time === mate.s.time && host.s.time > 0.19;
  });
  assert.ok(host.s.player.x < initialX && mate.s.player.y > initialY);
  assert.equal(host.s.player.primary.ammo, guns[0].mag - 1);
  assert.equal(mate.s.player.sidearm, true);
  assert.equal(host.s.partner.sidearm, true);
  assert.equal(host.s.player.primary.ammo, mate.s.partner.primary.ammo);
  assert.equal(host.s.seed, mate.s.seed);
  assert.equal(host.s.toSpawn, 0);
  host.session.pause(true);
  await until(() => mate.paused);
  assert.equal(timers.size, 0, 'Paused clients should have no frame timeout.');
  game.advance(performance.now() + 120000);
  assert.equal(game.count(), 1);
  const freeze = mate.s.time;
  for (let i = 0; i < 45; i++) game.advance();
  mate.session.pause(true);
  await until(() => host.paused);
  host.session.pause(false);
  await until(() => !mate.paused);
  for (let i = 0; i < 18; i++) game.advance();
  mate.session.pause(false);
  await until(() => !host.paused);
  mate.sample();
  await mate.flush();
  for (let i = 0; i < 60; i++) game.advance();
  await mate.flush();
  mate.sample();
  assert.equal(mate.s.time, freeze, 'The client resumed without the second seat.');
  host.sample();
  await host.flush();
  for (let i = 0; i < 3; i++) game.advance();
  await until(() => {
    host.sample();
    return host.s.time > freeze;
  });
  assert.ok(Math.abs(host.s.time - freeze - 0.05) < 0.0001);
  host.sample({ ...idle, mx: 1, fire: true });
  await next();
  for (let i = 0; i < 3; i++) game.advance(performance.now() + 400);
  await until(() => {
    host.sample();
    return host.s.time > freeze + 0.09;
  });
  assert.equal(host.s.player.vx, 0, 'Stale movement survived without a heartbeat.');
  assert.equal(host.s.player.primary.ammo, guns[0].mag - 1);
  host.session.close();
  await until(() => mate.error);
  assert.match(mate.error, /left/);
  assert.equal(game.count(), 0);

  const delayed = player('bot');
  await until(() => delayed.s);
  expiry(22000);
  assert.match(delayed.error, /stopped responding/);
  await until(() => !game.count());

  const lost = player('bot');
  await until(() => lost.s);
  lost.sample();
  await lost.flush();
  for (let i = 0; i < 3; i++) game.advance();
  await lost.flush();
  lost.sample();
  assert.ok(lost.s.time > 0);
  expiry(8000);
  assert.match(lost.error, /Connection lost/);
  await until(() => !game.count());

  const silent = player('bot');
  await until(() => silent.s);
  game.advance(performance.now() + 21000);
  await until(() => silent.error);
  assert.match(silent.error, /stopped responding/);
  const bot = player('bot');
  await until(() => bot.s);
  bot.sample();
  await bot.flush();
  let ticks = 0;
  while (game.count() && ticks < 60 * 240) {
    game.advance();
    ticks++;
    if (ticks % 3 === 0) {
      await next();
      bot.sample();
    }
  }
  assert.equal(bot.error, undefined);
  assert.equal(game.count(), 0, 'Team wipe expected');
  await until(() => {
    bot.sample();
    return bot.s.over;
  });
  assert.equal(bot.s.player.hp, 0);
  assert.equal(bot.s.partner.hp, 0);
  assert.ok(bot.s.kills > 0);
  assert.equal(bot.error, undefined);
  assert.equal(timers.size, 0);
  console.log(
    'Passed two-client run, independent controls, shared pause, third seat and origin rejection, disconnect, and bot team wipe.',
    { ticks, kills: bot.s.kills },
  );
}
try {
  await run();
} finally {
  for (const p of players) p.session.close();
  await game.close();
}
