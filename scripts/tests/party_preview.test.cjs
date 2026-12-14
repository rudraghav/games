const assert = require('node:assert/strict');
const { test } = require('node:test');
const { seed, gateway } = require('../party_preview.cjs');

const port = 17652;
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;

function simulate(headers, path = '/api/backend/v1/me', seat = { token: 'sample' }) {
  const res = {
    setHeader() {},
    writeHead(status) {
      this.status = status;
      return this;
    },
    end(body) {
      this.body = body;
    },
  };
  const handler = gateway((req) => {
    res.forward = req.headers;
  }, seat);
  handler({ url: path, headers: { host, ...headers }, socket: { localPort: port } }, res);
  return res;
}

test('each seat receives its own linked session and joins the same garden', async () => {
  let index = 0;
  const sent = [];
  const seats = await seed(async (path, method, token, body) => {
    if (path === '/dev/session?linked=true') {
      assert.equal(method, 'POST');
      return { token: 'guest-' + ++index };
    }
    assert.equal(token, 'guest-' + index);
    if (path === '/profile') return { id: 'id-' + index };
    sent.push({ path, method, body });
    if (path === '/rooms') return { id: 'garden', code: 'test-code' };
    return {};
  });
  assert.deepEqual(
    seats.map((s) => s.name),
    ['Mira', 'Ravi', 'Nila', 'Dev'],
  );
  assert.equal(new Set(seats.map((s) => s.path)).size, 1);
  assert.deepEqual(
    sent.map((a) => a.path),
    ['/rooms', '/rooms/garden/party', '/rooms/join', '/rooms/join', '/rooms/join'],
  );
  assert.deepEqual(sent[1].body, { zone: 'garden', locked: false });
  for (const join of sent.slice(2)) assert.equal(join.body.invite, 'test-code');
});

test('reject unexpected hosts, scripted cross-port access and absolute targets', () => {
  for (const headers of [
    { host: 'elsewhere.invalid' },
    { origin: 'https://elsewhere.invalid' },
    { origin: 'http://127.0.0.1:1234' },
    { 'sec-fetch-site': 'same-site' },
    { 'sec-fetch-site': 'cross-site' },
  ])
    assert.equal(simulate(headers).status, 403);
  for (const path of ['//elsewhere.invalid', 'https://elsewhere.invalid']) {
    assert.equal(simulate({}, path).status, 403);
  }
});

test('the seat overrides ambient credentials only for the local Next API proxy', () => {
  const ambient = {
    cookie: 'other-cookie=test',
    authorization: 'Bearer unrelated',
    origin,
    'x-forwarded-host': 'elsewhere.invalid',
    forwarded: 'host=elsewhere.invalid',
  };
  assert.deepEqual(simulate(ambient).forward, { host, origin, cookie: 'games-player=sample' });
  assert.deepEqual(simulate(ambient, '/party/test').forward, { host, origin });
  const session = simulate(ambient, '/api/dev-session?linked=1');
  assert.equal(session.forward, undefined);
  assert.equal(session.status, 200);
  assert.deepEqual(JSON.parse(session.body), { ok: true });
});

test('browser automation mode uses real per-context dev sessions', () => {
  const h = { cookie: 'games-player=browser-test' };
  assert.deepEqual(simulate(h, '/api/dev-session?linked=1', null).forward, { host, ...h });
});
