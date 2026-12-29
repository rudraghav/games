// In-process, fixed-step Siege playthrough. Rendering, audio and touch latency
// need their own device tests. Run from the project root.
// node scripts/last-local/sweep.mjs [--all | <map-id> ...]
// The per-gun opening matrix lives in last-local-v18.test.tsx.
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const { buildSync } = req(
  req.resolve('esbuild', { paths: [req.resolve('vitest'), process.cwd()] }),
);
const code = buildSync({
  stdin: {
    resolveDir: resolve('apps/web/src/games/last-local'),
    contents: [
      'maps',
      'simulation',
      'sim-geometry',
      'weapons',
      'survival',
      'special',
      'sim-ballistics',
    ]
      .map((f) => "export * from './" + f + "'")
      .join(';'),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const { arcadeMaps, createState, guns, step, decision, choose, clear, ready, reloadMeter } =
  await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const requested = process.argv.slice(2);
const arenas =
  requested.length === 1 && requested[0] === '--all'
    ? arcadeMaps
    : (requested.length ? requested : ['field', 'wedding', 'ward']).map((id) => {
        const arena = arcadeMaps.find((m) => m.id === id);
        assert(arena, 'Unknown map ' + id);
        return arena;
      });

for (const map of arenas) {
  const s = createState(map, guns[0], 224, true, true);
  // This checks counts and a clean finish. balance.mjs measures how hard the modes are.
  if (map.id !== 'field') s.player.hp = s.player.maxHp = 2000;
  let peak = 0;
  const leaders = new Set();
  for (let frame = 0; frame < 360 * 60 && !s.over; frame++) {
    const d = decision(s);
    if (d?.kind === 'exit') {
      assert(choose(s, 'leave'));
      break;
    }
    if (d?.kind === 'mods') {
      const pick =
        ['siphon', 'armor', 'heavy', 'bulwark', 'glass', 'cadence', 'thorns', 'reserve'].find((a) =>
          d.options.includes(a),
        ) ?? d.options[0];
      assert(choose(s, pick));
    }
    const p = s.player;
    let target,
      nearest = Infinity;
    for (const e of s.enemies) {
      if (e.champion) leaders.add(e.id);
      const distance = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
      if (distance < nearest && clear(p, e, s.nav.walls)) {
        nearest = distance;
        target = e;
      }
    }
    step(
      s,
      {
        mx: Math.cos(s.time * 0.8),
        my: Math.sin(s.time * 0.8),
        ax: target ? target.x - p.x : 1,
        ay: target ? target.y - p.y : 0,
        fire: !!target,
        reload: p.reload > 0 && reloadMeter(s).ready,
        swap: false,
        special: s.map.id !== 'field' && ready(s) && s.enemies.length > 7,
        interact: false,
      },
      1 / 60,
    );
    peak = Math.max(peak, s.enemies.length);
    assert.equal(s.remaining, s.toSpawn + s.forgeGuests + s.enemies.length, map.id);
    assert(Number.isFinite(s.player.hp + s.player.x + s.player.y + s.time), map.id);
    assert(peak <= (map.overhead ? 160 : 125), map.id);
  }
  const result = {
    map: map.id,
    seconds: Math.round(s.time),
    round: s.wave,
    kills: s.kills,
    bosses: s.run.bosses,
    quickLoads: s.run.quickLoads ?? 0,
    champions: leaders.size,
    peak,
    extracted: s.run.extracted,
    hp: s.player.hp,
  };
  console.log(JSON.stringify(result));
  if (map.id === 'field') {
    // The field is endless. A wipe or surviving the time limit is expected.
    assert(s.wave >= 2 && !s.run.extracted && !s.run.bosses && !leaders.size, map.id);
  } else {
    assert(
      s.run.extracted &&
        s.wave === 5 &&
        s.kills === 1000 &&
        s.run.bosses === 2 &&
        leaders.size === 1,
      map.id,
    );
  }
}
