// One ephemeral run for friends on a trusted network. Only the selected
// offline game and its control socket are exposed. No Games account or DB.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { isIPv4 } from 'node:net';
import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
const { WebSocketServer } = require(require.resolve('next/dist/compiled/ws', { paths: [web] }));
const { buildSync } = require(require.resolve('esbuild', { paths: [require.resolve('vitest')] }));

export async function loadModule(contents) {
  const js = buildSync({
    stdin: { resolveDir: web + 'src/games/cinder-cross', contents },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  }).outputFiles[0].contents;
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}

const { createGame, stepGame, decodeInput, inputBuffer, lanPath, maxPlayers } = await loadModule(
  'export * from "./engine"; export * from "./network-wire";',
);

const tickMs = 1000 / 60;

export async function startCinder({ html, port = 3316, host = '127.0.0.1', manual = false }) {
  if (
    !isIPv4(host) ||
    !/^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)[\d.]+$/.test(host)
  ) {
    throw new Error('Use a private LAN IPv4 address or 127.0.0.1.');
  }
  if (!html.includes('<head>')) throw new Error('Expected the standalone Cinder Cross HTML.');
  const page = html.replace('<head>', '<head><meta name="cinder-lan" content="enabled">');
  const allowed = (req) =>
    req.headers.host === host + ':' + server.address().port ||
    (host === '127.0.0.1' && req.headers.host === 'localhost:' + server.address().port);
  const server = createServer((req, res) => {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-frame-options', 'DENY');
    if (!allowed(req) || req.method !== 'GET') return res.writeHead(403).end();
    if (req.url !== '/') return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
  });
  server.maxConnections = 32;
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 256,
    perMessageDeflate: false,
  });
  let seats = [];
  let game;
  let created;
  let next;
  let ticks;

  function finish(reason) {
    const previous = seats;
    seats = [];
    game = undefined;
    next = undefined;
    for (const { ws } of previous) {
      if (ws.readyState !== 1) continue;
      if (reason) ws.send(JSON.stringify({ type: 'end', left: reason === 'left' }));
      ws.close();
    }
  }

  function publish() {
    const frame = JSON.stringify(game.world);
    for (const { ws } of seats) {
      if (ws.readyState === 1 && (ws.bufferedAmount < 65536 || game.world.over)) ws.send(frame);
    }
    if (game.world.over) finish();
  }

  function join(ws) {
    const now = performance.now();
    if (!seats.length) created = now;
    const peer = { ws, controls: inputBuffer(), seen: now, ready: false, budget: 90 };
    seats.push(peer);
    seats.forEach(({ ws }, seat) =>
      ws.send(JSON.stringify({ type: 'waiting', seat, count: seats.length })),
    );
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      if (seats.includes(peer)) finish('left');
    });
    ws.on('message', (data, binary) => {
      if (!seats.includes(peer)) return;
      const now = performance.now();
      peer.budget = Math.min(90, peer.budget + 0.09 * (now - peer.seen)) - 1;
      peer.seen = now;
      if (binary || peer.budget < 0) return ws.terminate();
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return ws.terminate();
      }
      if (message === 'start') {
        if (!game && seats.length >= 2 && seats[0] === peer) {
          game = createGame(seats.length, randomInt(1, 2 ** 32));
          ticks = 0;
          for (const seat of seats) seat.seen = now;
          publish();
        }
        return;
      }
      const input = decodeInput(message);
      if (!game || !input) return ws.terminate();
      peer.controls.push(input);
      peer.ready = true;
      if (next === undefined && seats.every((s) => s.ready)) next = now + tickMs;
    });
  }

  server.on('upgrade', (req, socket, head) => {
    if (
      !allowed(req) ||
      req.url !== lanPath ||
      req.headers.origin !== 'http://' + req.headers.host ||
      game ||
      seats.length >= maxPlayers ||
      sockets.clients.size >= 12
    ) {
      return socket.destroy();
    }
    sockets.handleUpgrade(req, socket, head, join);
  });

  function advance(now = performance.now()) {
    if (!seats.length) return;
    if (!game) {
      if (now - created > 600000) finish('timeout');
      return;
    }
    if (seats.some((p) => now - p.seen > 20000 || p.ws.bufferedAmount > 524288))
      return finish('timeout');
    if (next === undefined) return;
    let due = manual ? 1 : Math.min(5, Math.floor((now - next) / tickMs) + 1);
    while (game && due-- > 0) {
      const inputs = seats.map(({ controls, seen }) => {
        if (now - seen > 300) controls.stop();
        return controls.take();
      });
      stepGame(game, inputs, 1 / 60);
      next += tickMs;
      if (++ticks % 2 === 0 || game.world.over) publish();
    }
    if (game && next < now - 100) next = now + tickMs;
  }

  await new Promise((ok, fail) => server.once('error', fail).listen(port, host, ok));
  const clock = manual ? undefined : setInterval(advance, 8);
  return {
    port: server.address().port,
    advance,
    close: async () => {
      clearInterval(clock);
      for (const ws of sockets.clients) ws.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || '127.0.0.1';
  const session = await startCinder({
    host,
    port: Number(process.env.PORT || 3316),
    html: process.argv[2]
      ? readFileSync(process.argv[2], 'utf8')
      : (await import('./build.mjs')).html,
  });
  console.log('Cinder Cross on http://' + host + ':' + session.port + '/ · trusted networks only');
  const stop = () => void session.close();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
