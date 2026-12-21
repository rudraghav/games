// From the checkout, run node scripts/last-local/benchmark.mjs [--profile].
// Only step() enters the timed interval. No render, input generation, audio or I/O.
// Optional instrumentation runs separately, after all measured samples.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hrtime } from 'node:process';
import { strict as assert } from 'node:assert';
import { Session } from 'node:inspector/promises';
const root = resolve(process.argv.find((x) => x.startsWith('--root='))?.slice(7) || process.cwd());
const require = createRequire(pathToFileURL(resolve(root, 'package.json')));
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), root] }),
);
const js = buildSync({
  stdin: {
    resolveDir: resolve(root, 'apps/web/src/games/last-local'),
    contents: ['maps', 'simulation', 'sim-horde', 'weapons']
      .map((name) => 'export * from "./' + name + '"')
      .join(';'),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const { maps, createArena, step, guns, startWave } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);
const seed = 224;
const ticks = 720;
const scenarios = ['charminar', 'bangkok', 'vegas'];
const dt = 1 / 60;
// Put the player under continuous pressure. The enlarged health pool avoids
// early termination without stopping knockback or suppressing damage checks.
const inputs = Array.from({ length: ticks }, (_, i) => ({
  mx: Math.cos(i * dt * 0.8),
  my: Math.sin(i * dt * 0.8),
  ax: Math.cos(i * dt * 2),
  ay: Math.sin(i * dt * 2),
  fire: true,
  assist: true,
  dash: i % 180 === 90,
  interact: false,
  reload: false,
  swap: false,
}));
function cycle() {
  const measured = new Float64Array(ticks * scenarios.length);
  const dense = [];
  let i = 0;
  const checks = [];
  for (const id of scenarios) {
    const map = maps.find((x) => x.id === id);
    assert(map);
    const s = createArena(map, guns[0], seed, true, true);
    s.wave = 14;
    s.player.hp = s.player.maxHp = 10000;
    startWave(s);
    let sum = 0,
      peak = 0,
      movement = 0;
    for (const input of inputs) {
      const live = s.enemies.length;
      const before = hrtime.bigint();
      step(s, input, dt);
      const us = Number(hrtime.bigint() - before) / 1000;
      measured[i++] = us;
      if (live >= 100) dense.push(us);
      sum += live;
      peak = Math.max(peak, live);
      movement += Math.hypot(s.player.vx, s.player.vy) * dt;
      assert(!s.over && live <= 125);
      assert.equal(s.remaining, s.enemies.length + s.toSpawn + s.forgeGuests);
    }
    checks.push({
      id,
      avgLive: +(sum / ticks).toFixed(2),
      peak,
      moved: +movement.toFixed(2),
      kills: s.kills,
      elites: s.run.elites ?? 0,
      volleys: s.run.volleys,
      hits: s.run.hits,
      hp: s.player.hp,
      seed: s.seed,
      enemies: s.enemies.length,
    });
  }
  return { measured, dense, checks };
}
function summarize(values) {
  const sorted = Array.from(values).sort((a, b) => a - b);
  const percentile = (p) => +sorted[Math.ceil(sorted.length * p) - 1].toFixed(2);
  return {
    n: sorted.length,
    elapsedMs: +(sorted.reduce((a, b) => a + b, 0) / 1000).toFixed(2),
    medianUs: percentile(0.5),
    p95Us: percentile(0.95),
  };
}
console.log({
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  seed,
  mode: 'Siege round 15',
  ticksPerMap: ticks,
});
const warm = cycle();
console.table(warm.checks);
const out = [];
for (let run = 1; run <= 3; run++) {
  const result = cycle();
  assert.deepEqual(result.checks, warm.checks);
  const busy = summarize(result.dense);
  out.push({
    run,
    ...summarize(result.measured),
    busyN: busy.n,
    busyMedianUs: busy.medianUs,
    busyP95Us: busy.p95Us,
  });
}
console.table(out);
const median = Object.fromEntries(
  Object.keys(out[0])
    .slice(1)
    .map((key) => [key, out.map((row) => row[key]).sort((a, b) => a - b)[1]]),
);
console.log('Median of three runs', median);
if (process.argv.includes('--profile')) {
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.setSamplingInterval', { interval: 500 });
  await session.post('Profiler.start');
  const extra = cycle();
  const { profile } = await session.post('Profiler.stop');
  session.disconnect();
  assert.deepEqual(extra.checks, warm.checks);
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parents = new Map(profile.nodes.flatMap((n) => (n.children || []).map((id) => [id, n.id])));
  const timings = new Map();
  let count = 0;
  for (const sample of profile.samples) {
    const stack = [];
    for (let id = sample; id; id = parents.get(id)) {
      const name = nodes.get(id).callFrame.functionName;
      stack.push(name || '(anon)');
      if (name === 'step') break;
    }
    if (stack.at(-1) !== 'step') continue;
    count++;
    for (const label of new Set(stack)) {
      const row = timings.get(label) || { name: label, own: 0, tree: 0 };
      row.tree++;
      if (label === stack[0]) row.own++;
      timings.set(label, row);
    }
  }
  console.log('V8 CPU samples under step() only', count);
  console.table(
    [...timings.values()]
      .sort((a, b) => b.own - a.own)
      .slice(0, 15)
      .map((r) => ({
        function: r.name,
        selfPct: +((100 * r.own) / count).toFixed(1),
        inclusivePct: +((100 * r.tree) / count).toFixed(1),
      })),
  );
}
