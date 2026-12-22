// Dedicated, ephemeral Open Field match server. No Games credentials or DB.
// Run from the repository root after building the standalone Arcade file.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const { WebSocketServer } = require(
  require.resolve('next/dist/compiled/ws', { paths: [resolve(root, 'apps/web')] }),
);
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), root] }),
);
const code = buildSync({
  stdin: {
    resolveDir: resolve(root, 'apps/web/src/games/last-local'),
    contents:
      'export * from "./duo-wire";export * from "./duo-sim";export {guns} from "./weapons";',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const {
  createDuo,
  stepDuo,
  botInput,
  guns,
  idle,
  decodeInput,
  duoPath,
  projectDuo,
  receiveDuo,
  validInvite,
} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const weapons = new Map(guns.map((g) => [g.id, g]));
const bots = new Map([['field', botInput]]);
const stepMs = 1000 / 60;
function invite() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(randomBytes(12), (n) => alphabet[n & 31]).join('');
}
function send(player, message) {
  if (player.ws.readyState === 1) player.ws.send(JSON.stringify(message));
}
function reject(player, message) {
  send(player, { type: 'error', message });
  player.ws.close();
}
function reset(player) {
  player.intent = idle;
  player.press = undefined;
}
function controls(seat, now) {
  if (now - seat.seen > 300) reset(seat);
  if (!seat.press) return seat.intent;
  const input = seat.press;
  seat.press = undefined;
  return input;
}
// Keep discrete actions through the next tick, even if a release packet
// arrives before it. At most one move and one action per tick per seat.
function request(seat, input, now) {
  seat.seen = now;
  if (input.pressed || input.dash || input.swap || input.interact || input.reload) {
    const old = seat.press ?? idle;
    seat.press = {
      ...input,
      dash: input.dash || old.dash,
      dashAngle: input.dashAngle ?? old.dashAngle,
      swap: input.swap || old.swap,
      reload: input.reload || old.reload,
      interact: input.interact || old.interact,
      fire: input.fire || old.fire,
    };
  }
  seat.intent = {
    ...input,
    dash: false,
    pressed: false,
    reload: false,
    swap: false,
    interact: false,
  };
}
function tick(room, now) {
  const { duo, seats } = room;
  const a = controls(seats[0], now);
  if (room.bot && room.tick % 6 === 0) {
    // Rebuild from a detached public DTO. No reference to the simulation
    // is ever passed into the bounded partner policy.
    const view = receiveDuo(projectDuo(duo.s, []), 1);
    request(room.bot, bots.get(view.map.id)(view), now);
  }
  stepDuo(duo, [a, controls(seats[1] ?? room.bot, now)], 1 / 60);
  room.events.push(...duo.s.cues);
  if (++room.tick % 3 && !duo.s.over) return;
  const frame = projectDuo(duo.s, room.events);
  room.events.length = 0;
  const wire = JSON.stringify({ type: 'frame', frame });
  for (const { ws } of seats) {
    if (ws.readyState === 1 && (ws.bufferedAmount < 65536 || frame.over)) ws.send(wire);
  }
}
function marked(html) {
  return html.replace('<head>', '<head><meta name="last-local-duo" content="enabled">');
}
// Only the selected public game page and its static chunks are in scope.
// Never relay cookies, arbitrary upstream URLs, redirects or API requests.
function pages(html, web) {
  if (!web) {
    const page = marked(
      html ??
        readFileSync(process.env.DUO_HTML ?? resolve(root, 'releases/Last-Local-V15.html'), 'utf8'),
    );
    return async (path, response) => {
      if (path !== '/' && path !== '/games/last-local') return response.writeHead(404).end();
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
    };
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(web))
    throw new Error('DUO_WEB_URL must be a loopback HTTP origin with a port.');
  return async (path, response) => {
    const game = path === '/' || path === '/games/last-local';
    if (!game && (!/^\/_next\/static\/[A-Za-z0-9_@.+/-]+$/.test(path) || path.includes('..')))
      return response.writeHead(404).end();
    const result = await fetch(web + (game ? '/games/last-local' : path), {
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
    if (!result.ok) return response.writeHead(502).end();
    const body = game ? marked(await result.text()) : Buffer.from(await result.arrayBuffer());
    response
      .writeHead(200, {
        'content-type': result.headers.get('content-type') ?? 'application/octet-stream',
      })
      .end(body);
  };
}

export async function startDuo({
  port = 3315,
  host = '127.0.0.1',
  web = process.env.DUO_WEB_URL,
  html,
  manual = false,
  testSeed,
} = {}) {
  const page = pages(html, web),
    games = new Set(),
    waiting = new Map();
  const allowed = new Set([
    'localhost',
    '127.0.0.1',
    '[::1]',
    ...Object.values(networkInterfaces())
      .flat()
      .filter(Boolean)
      .map((it) => (it.family === 'IPv6' ? '[' + it.address + ']' : it.address)),
  ]);
  const validHost = (req) =>
    allowed.has(req.headers.host?.split(':').slice(0, -1).join(':')) &&
    req.headers.host.endsWith(':' + server.address().port);
  const server = createServer((req, res) => {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-frame-options', 'DENY');
    if (!validHost(req) || req.method !== 'GET') return res.writeHead(403).end();
    page(req.url.split('?')[0], res).catch(() => res.writeHead(502).end());
  });
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 512,
    perMessageDeflate: false,
  });
  server.on('upgrade', (req, socket, head) => {
    if (
      req.url !== duoPath ||
      !validHost(req) ||
      req.headers.origin !== 'http://' + req.headers.host ||
      sockets.clients.size >= 32
    )
      return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws));
  });
  function finish(room, message) {
    if (!games.delete(room)) return;
    if (waiting.get(room.code) === room) waiting.delete(room.code);
    for (const peer of room.seats) {
      peer.room = undefined;
      if (message) reject(peer, message);
      else peer.ws.close();
    }
  }
  function join(player, msg, now) {
    const { type, pace, code, gun } = msg;
    if (
      !['host', 'join', 'bot'].includes(type) ||
      !weapons.has(gun) ||
      !['classic', 'swarm', 'siege'].includes(pace)
    )
      return reject(player, 'Invalid loadout.');
    player.gun = weapons.get(gun);
    let room;
    if (type === 'join') {
      if (typeof code !== 'string' || !validInvite.test(code) || !waiting.has(code))
        return reject(player, 'Invite expired or already used.');
      room = waiting.get(code);
      waiting.delete(code);
    } else {
      if (games.size >= 12) return reject(player, 'Co-op server is full.');
      room = { seats: [], pace, created: now, tick: 0, events: [], code: invite() };
      games.add(room);
    }
    player.room = room;
    room.seats.push(player);
    reset(player);
    if (type === 'host') {
      while (waiting.has(room.code)) room.code = invite();
      waiting.set(room.code, room);
      send(player, { type: 'invite', code: room.code });
      return;
    }
    if (type === 'bot') {
      room.bot = {};
      reset(room.bot);
    }
    for (const seat of room.seats) seat.seen = now;
    // Send the initial view before starting the simulation. Both browsers need
    // a chance to mount their playfields and return from any share sheet.
    room.next = undefined;
    room.duo = createDuo(
      room.seats[0].gun,
      room.seats[1]?.gun ?? guns[0],
      manual && testSeed !== undefined ? testSeed : randomInt(1, 2 ** 32),
      room.pace,
    );
    const frame = projectDuo(room.duo.s);
    room.seats.forEach((p, seat) => send(p, { type: 'start', seat, frame }));
  }
  sockets.on('connection', (ws) => {
    const born = performance.now();
    const p = { ws, alive: true, born, seen: born, budget: 110, creditAt: born, paused: false };
    ws.on('error', () => ws.terminate());
    ws.on('pong', () => {
      p.alive = true;
    });
    ws.on('close', () => {
      if (p.room) finish(p.room, 'Your teammate left the run.');
    });
    ws.on('message', (bytes, binary) => {
      if (ws.readyState !== 1) return;
      const now = performance.now();
      p.budget = Math.min(110, p.budget + (now - p.creditAt) * 0.09) - 1;
      p.creditAt = now;
      if (p.budget < 0 || binary) return ws.terminate();
      let msg;
      try {
        msg = JSON.parse(bytes.toString());
      } catch {
        return ws.terminate();
      }
      if (!msg || typeof msg !== 'object') return ws.terminate();
      const room = p.room;
      if (!room) return join(p, msg, now);
      if (!room.duo) return reject(p, 'Still waiting for a teammate.');
      if (msg.type === 'pause' && typeof msg.paused === 'boolean') {
        if (p.paused === msg.paused) return;
        p.paused = msg.paused;
        room.next = undefined;
        room.pauseSince = room.seats.some((x) => x.paused) ? now : undefined;
        for (const seat of room.seats) {
          reset(seat);
          seat.ready = false;
          seat.seen = now;
          if (seat !== p) send(seat, { type: 'pause', paused: p.paused });
        }
        return;
      }
      const input = decodeInput(msg);
      if (!input) return ws.terminate();
      if (!room.pauseSince) {
        request(p, input, now);
        p.ready = true;
        if (room.next === undefined && room.seats.every((peer) => peer.ready))
          room.next = now + stepMs;
      }
    });
    ws.pulse = (now) => {
      if (!p.alive || (!p.room && now - born > 10000)) return ws.terminate();
      p.alive = false;
      ws.ping();
    };
  });
  const pulse = setInterval(() => {
    for (const ws of sockets.clients) if (ws.readyState === 1) ws.pulse(performance.now());
  }, 10000);
  function advance(now = performance.now()) {
    for (const room of games) {
      if (!room.duo) {
        if (now - room.created > 600000) finish(room, 'Invite expired. Create another room.');
        continue;
      }
      if (room.pauseSince) {
        if (now - room.pauseSince > 300000) finish(room, 'The run timed out while paused.');
        continue;
      }
      if (room.seats.some((p) => now - p.seen > 20000)) {
        finish(room, 'One player stopped responding. Start a new run.');
        continue;
      }
      if (room.seats.some((p) => p.ws.bufferedAmount > 524288)) {
        finish(room, 'Connection too slow. Start another run.');
        continue;
      }
      if (room.next === undefined) continue;
      let due = manual ? 1 : Math.min(5, Math.floor((now - room.next) / stepMs) + 1);
      while (due-- > 0) {
        tick(room, now);
        room.next += stepMs;
        if (room.duo.s.over) {
          finish(room);
          break;
        }
      }
      if (room.next < now - 100) room.next = now + stepMs;
    }
  }
  await new Promise((ok, fail) => server.once('error', fail).listen(port, host, ok));
  const clock = manual ? null : setInterval(advance, 8);
  return {
    port: server.address().port,
    advance,
    count: () => games.size,
    close: async () => {
      clearInterval(pulse);
      clearInterval(clock);
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || '127.0.0.1';
  const session = await startDuo({ port: Number(process.env.PORT || 3315), host });
  console.log(
    'Last Local co-op listening on http://' + host + ':' + session.port + '/games/last-local',
  );
  const stop = () => void session.close();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
