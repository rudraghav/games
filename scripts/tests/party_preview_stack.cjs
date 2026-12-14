// The compiled gateway and the normal API handler run unchanged. Bridge only the
// HTTP transport to the Python TestClient over private pipes, one request at a time.
const { gateway, seed } = require('./party_preview.cjs');
const http = require('node:http');
const { Duplex } = require('node:stream');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const input = require('node:readline')
  .createInterface({ input: process.stdin })
  [Symbol.asyncIterator]();

async function call(method, path, auth, body) {
  process.stdout.write('API ' + JSON.stringify([method, path, auth, body]) + '\n');
  const line = await input.next();
  return JSON.parse(line.value);
}

async function main() {
  const next = require('next')({ dev: false, hostname: '127.0.0.1', dir: process.cwd() });
  await next.prepare();
  const seats = await seed((p, m, t, b) => call(m, '/v1' + p, t ? 'Bearer ' + t : null, b));
  global.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, process.env.BACKEND_INTERNAL_URL);
    const text = await req.text();
    return Response.json(
      await call(
        req.method,
        url.pathname + url.search,
        req.headers.get('authorization'),
        text ? JSON.parse(text) : null,
      ),
    );
  };
  const handlers = seats.map((seat) => gateway(next.getRequestHandler(), seat));
  async function send(i, path, body) {
    const socket = new Duplex({
      read() {},
      write(data, enc, cb) {
        cb();
      },
    });
    socket.server = http.createServer();
    socket.localPort = 31000 + i;
    const host = '127.0.0.1:' + socket.localPort;
    const req = new http.IncomingMessage(socket);
    req.url = '/api/backend/v1/' + path;
    req.method = body ? 'POST' : 'GET';
    req.headers = {
      host,
      origin: 'http://' + host,
      cookie: 'games-player=unrelated',
      'sec-fetch-site': 'same-origin',
    };
    if (body) {
      const bytes = Buffer.from(JSON.stringify(body));
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(bytes.length);
      req.push(bytes);
    }
    req.complete = true;
    req.push(null);
    const res = new http.ServerResponse(req);
    res.assignSocket(socket);
    const parts = [];
    for (const fn of ['write', 'end']) {
      const original = res[fn];
      res[fn] = function (chunk, ...rest) {
        if (chunk && typeof chunk !== 'function') parts.push(Buffer.from(chunk));
        return original.call(this, chunk, ...rest);
      };
    }
    const watchdog = setTimeout(() => process.exit(res.writableFinished ? 3 : 4), 5000);
    await Promise.all([once(res, 'finish'), handlers[i](req, res)]);
    clearTimeout(watchdog);
    socket.destroy();
    assert.equal(res.statusCode, 200);
    const text = Buffer.concat(parts).toString();
    for (const seat of seats) assert(!text.includes(seat.token));
    return JSON.parse(text);
  }
  const zone = 'garden';
  const base = 'rooms/' + seats[0].path.split('/').at(-1) + '/party/';
  const pulse = (i) =>
    send(i, base + 'pulse', { zone, x: i, z: 1, dance: i === 0 ? 'spin' : null });
  const action = (i, cmd) => send(i, base + 'circle', { zone, ...cmd });
  for (const [i, seat] of seats.entries()) {
    const me = await send(i, 'me');
    assert(!me.anonymous && me.profile.id === seat.id);
    await pulse(i);
  }
  const floor = await pulse(1);
  assert.equal(floor.people.length, 4);
  assert.equal(floor.people.find((p) => p.id === seats[0].id).dance, 'spin');
  await action(0, { action: 'invite', target_id: seats[1].id });
  const { offer } = (await pulse(1)).circle;
  const audience = await action(1, { action: 'accept', offer_id: offer.id });
  await action(0, { action: 'send', circle_id: audience.id, text: 'Test note' });
  assert.equal((await pulse(1)).circle.notes.length, 1);
  for (const i of [2, 3]) assert.deepEqual((await pulse(i)).circle.notes, []);
  await next.close();
}
const watchdog = setTimeout(() => process.exit(1), 60000);
main()
  .then(() => {
    clearTimeout(watchdog);
    process.exit(0);
  })
  .catch(() => process.exit(1));
