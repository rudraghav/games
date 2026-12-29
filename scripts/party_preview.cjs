// Local only. Next runs from a private copy of the build. Each preview window
// gets its own origin and a linked dev identity that never enters the browser.
const http = require('node:http');
const assert = require('node:assert/strict');
const host = '127.0.0.1';
const names = ['Mira', 'Ravi', 'Nila', 'Dev'];

async function seed(api) {
  const seats = [];
  let room;
  for (const [avatar, name] of names.entries()) {
    const { token } = await api('/dev/session?linked=true', 'POST');
    const { id } = await api('/profile', 'PUT', token, { name, avatar });
    if (!room) {
      room = await api('/rooms', 'POST', token, {
        name,
        game_id: 'uno',
        capacity: names.length,
        room_name: 'Garden party',
      });
      await api('/rooms/' + room.id + '/party', 'PUT', token, { zone: 'garden', locked: false });
    } else {
      await api('/rooms/join', 'POST', token, { name, invite: room.code });
    }
    seats.push({ name, token, id, path: '/party/' + room.id });
  }
  assert.equal(new Set(seats.map((seat) => seat.id)).size, names.length);
  return seats;
}

async function request(url, method = 'GET', token, body) {
  const response = await fetch(url, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Preview request failed');
  return response;
}

function gateway(handle, seat) {
  return (req, res) => {
    const address = host + ':' + req.socket.localPort;
    const h = req.headers;
    // Neither DNS rebinding nor a page loaded on another local origin should
    // be able to act as a seat. No proxy headers are trusted on these ports.
    if (
      h.host !== address ||
      (h.origin && h.origin !== 'http://' + address) ||
      (h['sec-fetch-site'] && !['same-origin', 'none'].includes(h['sec-fetch-site'])) ||
      !/^\/(?![\/\\])/.test(req.url)
    ) {
      res.writeHead(403).end();
      return;
    }
    for (const key of Object.keys(h)) {
      if (key.startsWith('x-forwarded-') || key === 'forwarded') delete h[key];
    }
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'microphone=(), camera=(self)');
    res.setHeader(
      'Content-Security-Policy',
      "connect-src 'self'; frame-ancestors 'none'; form-action 'self'",
    );
    if (seat) {
      // Cookies are shared between ports. Discard them before handing requests
      // to Next, and answer the local session bootstrap without setting one.
      delete h.cookie;
      delete h.authorization;
      if (req.url.split('?')[0] === '/api/dev-session') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end('{"ok":true}');
        return;
      }
      if (req.url.startsWith('/api/backend/')) h.cookie = 'games-player=' + seat.token;
    }
    return handle(req, res);
  };
}

async function listen(handle, seat) {
  const server = http.createServer(gateway(handle, seat));
  server.on('upgrade', (_, socket) => socket.destroy());
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, host, resolve));
  return 'http://' + host + ':' + server.address().port;
}

// Exercise the compiled server and the real Next proxy in memory. A synthetic
// API response keeps --check independent of databases, sockets and credentials.
async function checkBuild(handle) {
  const { Duplex } = require('node:stream');
  const { once } = require('node:events');
  const marker = 'preview-credential-test';
  const port = 31234;
  const forward = gateway(handle, { token: marker });
  global.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.url, process.env.BACKEND_INTERNAL_URL + '/v1/me');
    assert.equal(request.headers.get('authorization'), 'Bearer ' + marker);
    return Response.json({ profile: { id: 'preview-test-guest' }, anonymous: false });
  };
  for (const url of ['/api/backend/v1/me', '/party/00000000-0000-4000-8000-000000000000']) {
    const chunks = [];
    const socket = new Duplex({
      read() {},
      write(data, _, done) {
        chunks.push(Buffer.from(data));
        done();
      },
    });
    socket.server = http.createServer();
    socket.localPort = port;
    const req = new http.IncomingMessage(socket);
    req.url = url;
    req.method = 'GET';
    req.headers = { host: host + ':' + port, cookie: 'games-player=stale' };
    req.push(null);
    const res = new http.ServerResponse(req);
    res.assignSocket(socket);
    await Promise.all([once(res, 'finish'), forward(req, res)]);
    const response = Buffer.concat(chunks).toString();
    assert.equal(res.statusCode, 200);
    assert.ok(response.includes(url.startsWith('/api') ? 'preview-test-guest' : 'Private party'));
    assert.ok(!response.includes(marker));
    socket.destroy();
  }
}

async function main() {
  const api = process.env.BACKEND_INTERNAL_URL;
  const check = process.argv.includes('--check');
  if (!check && !/^http:\/\/127\.0\.0\.1:\d+$/.test(api)) throw new Error('Loopback API required');
  const app = require('next')({ dev: false, hostname: host, dir: process.cwd() });
  await app.prepare();
  if (check) {
    await checkBuild(app.getRequestHandler());
    await app.close();
    return;
  }
  const handle = app.getRequestHandler();
  if (process.argv.includes('--browser-tests')) {
    const origin = await listen(handle);
    await request(origin + '/');
    console.log('GAMES_TEST_URL=' + origin);
  } else {
    const seats = await seed(async (path, ...args) =>
      (await request(api + '/v1' + path, ...args)).json(),
    );
    const links = [];
    for (const seat of seats) {
      const origin = await listen(handle, seat);
      const self = await (await request(origin + '/api/backend/v1/me')).json();
      assert.equal(self.profile.id, seat.id);
      assert.equal(self.anonymous, false);
      await (await request(origin + seat.path)).text();
      links.push(seat.name + (seat === seats[0] ? ' (host)' : '') + '  ' + origin + seat.path);
    }
    console.log('Open two or more links in separate, visible windows on this Mac.');
    console.log('Each window controls a different guest. Keep these local links private.');
    console.log(links.join('\n'));
  }
  console.log('Press Ctrl+C here to stop the preview and discard the temporary game data.');
}

module.exports = { seed, gateway };
if (require.main === module) {
  main().catch(() => {
    // Raw HTTP and framework errors can include credentials.
    console.error('Unable to open the local party.');
    process.exit(1);
  });
}
