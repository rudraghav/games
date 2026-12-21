// Run from the project root. Optional --baseline <checkout> for a second build.
// Only serve in-memory rehearsal pages on loopback. No account, API or WebSocket.
const { execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const { resolve } = require('node:path');

function build(cwd) {
  return execFileSync(
    process.execPath,
    ['docs/evidence/destinations/shared-preview/render.cjs', '--stdout'],
    {
      cwd,
      maxBuffer: 4_000_000,
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
}

const views = new Map([['/current', build(resolve(__dirname, '../../..'))]]);
if (process.argv[2] === '--baseline') views.set('/baseline', build(resolve(process.argv[3])));

// This function runs in the parent page. Two real renderers share four simulated
// guests and an in-memory party. It excludes network, server and display scanout.
async function measure() {
  const frame = document.querySelector('iframe');
  const report = document.querySelector('pre');
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const now = () => performance.now();
  const start = now();
  let players;
  while (true) {
    players = [
      ...frame.contentDocument.querySelectorAll('.seat-frame[data-visible="true"] iframe'),
    ].map((el) => el.contentWindow);
    for (const win of players) win.__lounge ??= {};
    if (players.length === 2 && players.every((win) => win.__lounge.spec?.people.length === 4))
      break;
    if (now() - start > 18000) throw Error('Two WebGL scenes with four guests did not initialise.');
    await pause(100);
  }
  report.textContent = 'Warming two garden views with four guests…';
  const [sender, peer] = players;
  const stats = sender.__lounge;
  const seat = sender.document.querySelector('.party-stage');
  const id = stats.spec.people.find((p) => p.self).id;
  const person = (win) => win.__lounge.spec.people.find((p) => p.id === id);
  const projected = (win, p) => win.__lounge.project(p.x, 0, p.z).x;
  const gaps = [],
    first = [],
    visible = [],
    remote = [];
  const p95 = (values) =>
    [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]?.toFixed(1) ?? 'n/a';
  let hidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    hidden ||= document.hidden;
  });
  await pause(2500);
  let last = 0;
  let probe;
  function sample(t) {
    if (last) gaps.push(t - last);
    last = t;
    if (probe) {
      const elapsed = now() - probe.time;
      const delta = (w, origin) => (projected(w, person(w)) - projected(w, origin)) * probe.sign;
      const dx = delta(sender, probe.from);
      if (first.length === probe.index && dx > 0.0001) first.push(elapsed);
      if (visible.length === probe.index && dx >= 1) visible.push(elapsed);
      if (!probe.seen && delta(peer, probe.other) >= 1) {
        probe.seen = true;
        remote.push(elapsed);
      }
    }
    sender.requestAnimationFrame(sample);
  }
  sender.requestAnimationFrame(sample);
  const rounds = 6;
  for (let i = 0; i < rounds; i++) {
    report.textContent = 'Walking in the garden · ' + (i + 1) + ' of ' + rounds;
    const key = i % 2 ? 'ArrowLeft' : 'ArrowRight';
    const press = (type) =>
      seat.dispatchEvent(new sender.KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
    probe = {
      index: i,
      from: person(sender),
      other: person(peer),
      sign: i % 2 ? -1 : 1,
      time: now(),
      seen: false,
    };
    press('keydown');
    await pause(350);
    press('keyup');
    await pause(3450);
    if (hidden) throw Error('Tab was hidden during measurement. Keep this tab foregrounded.');
    if (visible.length !== i + 1) throw Error('No visible displacement for movement ' + (i + 1));
  }
  const print = (a) => a.map(Math.round).join(', ') || 'none';
  report.textContent = [
    'Finished · Four guests, two views, scripted keyboard · ' +
      (location.search === '?rtt=80' ? '80 ms simulated round trip' : 'no network'),
    'Frame p95 ' +
      p95(gaps) +
      ' ms · ' +
      gaps.filter((t) => t > 50).length +
      '/' +
      gaps.length +
      ' gaps over 50 ms',
    'Local first changed scene (ms)  ' + print(first),
    'Local one-pixel displacement (ms)  ' + print(visible),
    'Peer one-pixel displacement (ms)  ' +
      print(remote) +
      ' · ' +
      remote.length +
      '/' +
      rounds +
      ' seen in 3.8 s',
  ].join('\n');
}

function page(route, query) {
  return `<!doctype html><meta charset="utf-8"><title>Party motion · ${route.slice(1)}</title>
  <style>body{background:#172423;color:white;font:16px/1.4 system-ui}pre{white-space:pre-wrap}iframe{border:0;transform-origin:top left}</style>
  <pre role="status">Loading ${route.slice(1)}…</pre><iframe src="${route}/scene${query}" width="1100" height="760"></iframe>
  <script>
    const frame=document.querySelector('iframe');
    frame.style.transform='scale('+Math.min(1,(innerWidth-16)/1100)+')';
    (${measure.toString()})().catch(e=>document.querySelector('pre').textContent='Measurement stopped · '+e.message).finally(()=>frame.remove());
  </script>`;
}

const server = createServer((req, res) => {
  const [pathname, options] = req.url.split('?');
  const route = pathname.replace(/\/scene$/, '');
  const query = options === 'rtt=80' && route === '/current' ? '?rtt=80' : '';
  if (
    req.method !== 'GET' ||
    req.headers.host !== '127.0.0.1:' + server.address().port ||
    !views.has(route)
  ) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(pathname === route ? page(route, query) : views.get(route));
});
server.listen(0, '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/current?rtt=80');
  for (const name of views.keys()) console.log('http://127.0.0.1:' + server.address().port + name);
});
