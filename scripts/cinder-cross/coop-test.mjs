// Exercise the browser transport and real loopback sockets. One server,
// concrete inputs and the real game simulation, with a manually stepped clock.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as wait, setImmediate as next } from 'node:timers/promises';
import { startCinder, loadModule } from './server.mjs';

const require = createRequire(import.meta.url);
const { WebSocket: WS } = require(
  require.resolve('next/dist/compiled/ws', { paths: ['apps/web'] }),
);
const { connect, idle, lanPath } = await loadModule(
  'export * from "./network"; export * from "./model"; export * from "./network-wire";',
);
const server = await startCinder({ port: 0, manual: true, html: '<head></head>' });
const url = new URL('http://127.0.0.1:' + server.port);
globalThis.location = url;
globalThis.window = globalThis;

let last;
globalThis.WebSocket = class extends WS {
  constructor(path) {
    super(path, { origin: url.origin });
    last = this;
  }
};
const clients = [];
function join() {
  const player = {};
  clients.push(player);
  player.session = connect({
    waiting: (seat, count) => Object.assign(player, { seat, count }),
    frame: (world) => (player.world = world),
    closed: (reason) => (player.error = reason),
  });
  const socket = last;
  player.flush = () =>
    new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(new Error('Client did not flush')), 2000);
      socket.once('pong', () => {
        clearTimeout(timer);
        ok();
      });
      socket.ping();
    });
  return player;
}
async function until(condition) {
  const end = performance.now() + 3000;
  while (!condition()) {
    if (performance.now() > end) throw new Error('Timed out waiting for ' + condition);
    await wait(5);
  }
}
async function rejected(origin) {
  const socket = new WS('ws://' + url.host + lanPath, { origin, handshakeTimeout: 2000 });
  try {
    await new Promise((ok, fail) => {
      socket.once('error', ok);
      socket.once('open', () => fail(new Error('Expected connection rejection.')));
    });
  } finally {
    socket.terminate();
  }
}

try {
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /name="cinder-lan"/);
  assert.equal((await fetch(new URL('/api', url))).status, 404);
  await rejected('http://localhost:1');

  const waiting = join();
  await until(() => waiting.count === 1);
  server.advance(performance.now() + 600001);
  await until(() => waiting.error);
  assert.match(waiting.error, /expired/);

  const party = [];
  for (let n = 1; n <= 4; n++) {
    party.push(join());
    await until(() => party.every((p) => p.count === n));
  }
  assert.deepEqual(
    party.map((p) => p.seat),
    [0, 1, 2, 3],
  );
  await rejected(url.origin);
  party[1].session.start();
  await party[1].flush();
  assert.ok(
    party.every((p) => !p.world),
    'Guests must wait for the host to start',
  );
  party[0].session.start();
  await until(() => party.every((p) => p.world));
  assert.ok(party.every((p) => p.world.players.length === 4));
  party[3].session.close();
  await until(() => party.slice(0, 3).every((p) => p.error?.includes('left')));

  const host = join();
  await until(() => host.seat === 0);
  const guest = join();
  await until(() => host.count === 2 && guest.seat === 1);
  host.session.start();
  await until(() => guest.world && host.world);
  await rejected(url.origin);
  assert.deepEqual(host.world, guest.world);
  assert.ok(!('seed' in host.world || 'heading' in host.world || 'spawn' in host.world));
  host.session.send({ ...idle(), forward: 1, fire: true });
  await host.flush();
  for (let i = 0; i < 60; i++) server.advance();
  await host.flush();
  assert.equal(host.world.time, 0, 'Wait for both controls before stepping');
  const [a, b] = host.world.players;
  guest.session.send({ ...idle(), right: 1, swap: true });
  await guest.flush();
  for (let i = 0; i < 6; i++) server.advance();
  await until(() => host.world.time > 0.09 && guest.world.time > 0.09);
  assert.deepEqual(host.world, guest.world);
  const [moved, traded] = host.world.players;
  assert.ok(moved.z < a.z && traded.x > b.x);
  assert.equal(moved.mag, a.mag - 1);
  assert.equal(traded.mag, b.mag);
  assert.equal(traded.gun, 'pistol');
  for (let i = 0; i < 10; i++) server.advance(performance.now() + 400);
  await until(() => host.world.time > 0.24);
  assert.equal(host.world.players[0].z, moved.z, 'Drop stale motion');
  assert.equal(host.world.players[0].mag, moved.mag, 'Drop stale firing');

  // Let the horde finish the match. The final frame must reach both players
  // even when the server closes immediately after publishing it.
  for (let i = 0; i < 60 * 90 && !host.world.over; i++) {
    server.advance(performance.now() + 500);
    if (i % 4 === 0) await next();
  }
  await until(() => host.world.over && guest.world.over);
  assert.deepEqual(guest.world, host.world);
  assert.equal(host.error, undefined);
  assert.equal(guest.error, undefined);
  console.log(
    'Passed Cinder Cross co-op: host start, 4 seats, shared 2-player wipe, separate controls and ammo, stale inputs, disconnect and expiry.',
  );
} finally {
  for (const player of clients) player.session.close();
  await server.close();
}
