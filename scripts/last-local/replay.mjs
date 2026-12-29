// Deterministic in-process replay of the same 60 Hz game code used in the exports.
// Run from the project root. Pass a starting map ID followed by optional integer seeds.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
const require = createRequire(import.meta.url);
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), process.cwd()] }),
);
const code = buildSync({
  stdin: {
    resolveDir: resolve('apps/web/src/games/last-local'),
    contents: ['maps', 'simulation', 'sim-geometry', 'weapons', 'tour', 'survival', 'special']
      .map((file) => "export * from './" + file + "'")
      .join(';'),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const game = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const { maps, createState, step, guns, decision, resolveChoice, clear, distance, ready } = game;
const [origin = 'charminar', ...seeds] = process.argv.slice(2);
const start = maps.find((a) => a.id === origin);
assert(start, 'Use a map ID from maps.ts');
const priorities = ['siphon', 'armor', 'heavy', 'bulwark', 'glass', 'cadence', 'thorns', 'reserve'];
for (const seed of (seeds.length ? seeds : [224]).map(Number)) {
  assert(Number.isSafeInteger(seed), 'Use integer seeds');
  const s = createState(start, guns[0], seed, true, true);
  s.tour = { origin, stage: 1, elapsed: 0 };
  // This checks counts and a clean finish. balance.mjs measures how hard the modes are.
  const sturdy = () => (s.player.hp = s.player.maxHp = 5000);
  sturdy();
  let peak = 0;
  const cleared = [];
  for (let frame = 0; !s.over && frame < 60 * 900; frame++) {
    const d = decision(s);
    if (d?.kind === 'mods') {
      const pick = priorities.find((k) => d.options.includes(k));
      assert(pick && resolveChoice(s, pick), 'Expected a valid upgrade');
    }
    if (d?.kind === 'exit') {
      cleared.push(s.map.name);
      assert(resolveChoice(s, s.wave === 15 ? 'leave' : 'continue'));
      if (s.over) break;
      sturdy();
    }
    const p = s.player;
    let range = Infinity,
      target;
    for (const enemy of s.enemies) {
      const r = distance(p, enemy);
      if (r >= range || !clear(p, enemy, s.nav.walls)) continue;
      target = enemy;
      range = r;
    }
    const a = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
    step(
      s,
      {
        mx: Math.cos(0.8 * s.time),
        my: Math.sin(0.8 * s.time),
        ax: Math.cos(a),
        ay: Math.sin(a),
        fire: !!target,
        swap: false,
        interact: false,
        reload: false,
        dash: false,
        special: ready(s) && s.enemies.length > 7,
      },
      1 / 60,
    );
    assert.equal(s.remaining, s.enemies.length + s.toSpawn + s.forgeGuests);
    peak = Math.max(peak, s.enemies.length);
    assert(peak <= 125);
  }
  if (s.run.extracted) {
    assert.equal(s.kills, 4316);
    assert.equal(s.run.bosses, 6);
    assert.equal(cleared.length, 3);
  }
  console.log(
    JSON.stringify({
      seed,
      cleared,
      extracted: s.run.extracted,
      round: s.wave,
      kills: s.kills,
      bosses: s.run.bosses,
      peak,
      seconds: Math.round(s.tour.elapsed + s.time),
    }),
  );
  if (!s.over) throw Error('Replay timed out');
}
