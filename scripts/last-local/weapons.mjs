// What is each weapon family good at? Fires every gun at six fixed targets, using the real 60 Hz
// rules, and prints the average seconds each family needs. From the repository root:
// node scripts/last-local/weapons.mjs [--mode classic|swarm] [--guns] [--source DIR] [--check]
//   --guns    one row for each gun instead of each family
//   --check   fail unless every family is among the quickest at the job it claims
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const option = (name, fallback) => {
  const at = process.argv.indexOf('--' + name);
  return at < 0 ? fallback : process.argv[at + 1];
};
const swarm = option('mode', 'classic') === 'swarm';
const source = resolve(option('source', 'apps/web/src/games/last-local'));
const require = createRequire(import.meta.url);
const { buildSync } = require(
  require.resolve('esbuild', { paths: [require.resolve('vitest'), process.cwd()] }),
);
const code = buildSync({
  stdin: {
    resolveDir: source,
    contents: ['maps', 'simulation', 'sim-geometry', 'sim-horde', 'weapons']
      .concat(process.argv.includes('--check') ? 'weapon-jobs' : [])
      .map((f) => `export * from './${f}'`)
      .join(';'),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
}).outputFiles[0].text;
const game = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const { maps, guns, createState, step, spawn, buildNav } = game;

/** Each scene lists its enemies and how far away they start. The player walks backwards. */
const scenes = {
  crowd: (s) => {
    for (let i = 0; i < 24; i++)
      spawn(s, 'walker', { x: 27 + (i % 6) * 0.9, y: 13 + Math.floor(i / 6) * 1.2 });
  },
  runners: (s) => {
    for (let i = 0; i < 9; i++) spawn(s, 'runner', { x: 28 + (i % 3) * 1.6, y: 8 + i * 1.7 });
  },
  spitter: (s) => spawn(s, 'spitter', { x: 33, y: 15 }),
  charger: (s) => spawn(s, 'charger', { x: 22, y: 15 }),
  brute: (s) => spawn(s, 'brute', { x: 22, y: 15 }),
  boss: (s) => spawn(s, 'boss', { x: 27, y: 15 }),
};
const LIMIT = 60;

function seconds(gun, scene, seed) {
  const s = createState(maps[0], gun, seed, swarm, false);
  s.nav = buildNav([]);
  s.map = { ...s.map, blocks: [], hazards: [] };
  Object.assign(s, { enemies: [], pickups: [], toSpawn: 0, wave: 6, supplyCache: undefined });
  Object.assign(s.player, { x: 18, y: 15 });
  scene(s);
  s.remaining = s.enemies.length + 1;
  const p = s.player;
  while (s.time < LIMIT) {
    let target;
    let near = Infinity;
    for (const e of s.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (e.hp > 0 && d < near) {
        near = d;
        target = e;
      }
    }
    if (!target) return s.time;
    p.hp = p.maxHp;
    p.primary.reserve = gun.reserve;
    p.sidearm = false;
    // Short guns are used up close.
    const range = Math.max(2.4, Math.min(gun.range * 0.45, 7));
    const x = (target.x - p.x) / near;
    const y = (target.y - p.y) / near;
    // Keep a few steps of space, circling when the wall is close.
    const go = near > gun.range * 0.9 ? 1 : near < range ? -1 : 0;
    const wall = p.x < 4 || p.x > 36 || p.y < 4 || p.y > 26;
    step(
      s,
      {
        mx: wall ? (20 - p.x) / 20 - y : go * x,
        my: wall ? (15 - p.y) / 15 + x : go * y,
        ax: x,
        ay: y,
        fire: near <= gun.range,
        swap: false,
        interact: false,
        reload: false,
      },
      1 / 60,
    );
  }
  return LIMIT;
}

const each = guns.map((gun) => ({
  gun,
  times: Object.fromEntries(
    Object.entries(scenes).map(([name, scene]) => [
      name,
      [3, 71, 224].reduce((sum, seed) => sum + seconds(gun, scene, seed) / 3, 0),
    ]),
  ),
}));
const names = Object.keys(scenes);
const families = [...new Set(guns.map((g) => g.family))];
const rows = process.argv.includes('--guns')
  ? each.map(({ gun, times }) => ({ name: gun.name, times }))
  : families.map((name) => {
      const own = each.filter((e) => e.gun.family === name);
      return {
        name,
        times: Object.fromEntries(
          names.map((n) => [n, own.reduce((sum, e) => sum + e.times[n] / own.length, 0)]),
        ),
      };
    });
const rank = (n, name) =>
  [...rows].sort((a, b) => a.times[n] - b.times[n]).findIndex((r) => r.name === name) + 1;
console.log(`Seconds to clear, ${swarm ? 'Swarm' : 'Classic'} (place among ${rows.length})`);
console.log(''.padEnd(15) + names.map((n) => n.padStart(12)).join(''));
for (const row of rows)
  console.log(
    row.name.padEnd(15) +
      names.map((n) => `${row.times[n].toFixed(1)} (${rank(n, row.name)})`.padStart(12)).join(''),
  );
const spread = (n) => {
  const t = rows.map((r) => r.times[n]).sort((a, b) => a - b);
  return (t.at(-1) / t[0]).toFixed(1) + '×';
};
console.log('slowest/fastest' + names.map((n) => spread(n).padStart(12)).join(''));

if (process.argv.includes('--check')) {
  const faults = [];
  for (const name of families)
    for (const kind of game.jobs[name].best) {
      const scene = kind === 'walker' ? 'crowd' : kind === 'runner' ? 'runners' : kind;
      const place = rank(scene, name);
      if (place > 6) faults.push(`${name} claims ${scene} but is number ${place}`);
    }
  if (faults.length) {
    console.error(faults.join('\n'));
    process.exit(1);
  }
  console.log('Every family is among the six quickest at the job it claims.');
}
