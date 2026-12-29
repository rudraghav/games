// How hard is each mode? Plays the real 60 Hz rules with three simple players and prints a table.
// Add --check to fail unless Classic is easier than Swarm, and Swarm than Siege. From the root:
// node scripts/last-local/balance.mjs [--seeds 2] [--maps wedding,ward] [--modes classic,swarm,siege] [--gun 0] [--detail] [--check]
//   [--tour]        a World Tour of three maps instead of one
//   [--with armor]  start with this upgrade, to compare it with none
//   [--style street]  the 3D rounds of a street map, `score` for the endless Open Field run, or
//                     `rounds` for the ordinary rules. Also prints how busy the first minute was
//   [--source DIR]  another copy of the rules, to compare before and after
//   still   stands in one place with perfect aim
//   circle  runs in a circle with perfect aim
//   player  slow, unsteady aim; backs away from the crowd; dodges when boxed in; takes powers
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const LIMIT = 12 * 60;
const LAST_ROUND = 15;
const LOOK = 60;
const priorities = ['siphon', 'armor', 'heavy', 'bulwark', 'glass', 'cadence', 'thorns', 'reserve'];

const list = (name, fallback) => {
  const at = process.argv.indexOf('--' + name);
  return at < 0 ? fallback : process.argv[at + 1].split(',');
};

function bundle() {
  const require = createRequire(import.meta.url);
  const { buildSync } = require(
    require.resolve('esbuild', { paths: [require.resolve('vitest'), process.cwd()] }),
  );
  return buildSync({
    stdin: {
      resolveDir: resolve(list('source', ['apps/web/src/games/last-local'])[0]),
      contents: ['maps', 'simulation', 'sim-geometry', 'weapons', 'survival', 'special', 'tour']
        .map((f) => "export * from './" + f + "'")
        .join(';'),
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  }).outputFiles[0].text;
}

function noise(seed) {
  let n = seed >>> 0 || 1;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}

function play(game, { map, mode, bot, seed, gun, tour, extra, style }) {
  const { maps, arcadeMaps, createState, guns, step, decision, resolveChoice, clear, ready } = game;
  const arena = arcadeMaps.find((m) => m.id === map) ?? maps.find((m) => m.id === map);
  const s = createState(arena, guns[gun], seed, mode !== 'classic', mode === 'siege', style);
  if (tour) s.tour = { origin: map, stage: 1, elapsed: 0 };
  if (extra) game.grant(s, extra);
  const random = noise(seed * 7919 + 17);
  let aim = 0;
  let wobble = 0;
  let drift = 1;
  let boss = 0;
  const bossTimes = [];
  const wounds = {};
  let seconds = 0;
  // Over the first minute: enemies within a screen of the player, and time with almost none.
  let ticks = 0;
  let crowd = 0;
  let quiet = 0;
  while (!s.over && seconds < LIMIT && s.wave <= LAST_ROUND) {
    seconds += 1 / 60;
    const d = decision(s);
    if (d?.kind === 'exit') resolveChoice(s, tour && s.wave === LAST_ROUND ? 'leave' : 'continue');
    if (s.over) break;
    if (d?.kind === 'mods')
      resolveChoice(s, priorities.find((k) => d.options.includes(k)) ?? d.options[0]);
    const p = s.player;
    let target;
    let near = Infinity;
    let close = 0;
    let px = 0;
    let py = 0;
    for (const e of s.enemies) {
      const x = p.x - e.x;
      const y = p.y - e.y;
      const r = x * x + y * y;
      if (r < 36) {
        const w = 1 / (r + 0.4);
        px += x * w;
        py += y * w;
        if (r < 3) close++;
      }
      if (r < near && clear(p, e, s.nav.walls)) {
        near = r;
        target = e;
      }
    }
    const want = target ? Math.atan2(target.y - p.y, target.x - p.x) : aim;
    let mx = 0;
    let my = 0;
    let fire = !!target;
    let dash = false;
    if (bot === 'circle') {
      mx = Math.cos(0.8 * s.time);
      my = Math.sin(0.8 * s.time);
      aim = want;
    } else if (bot === 'still') aim = want;
    else {
      // About a quarter of a second to swing round, never quite steady, and firing when roughly on.
      if (random() < 0.05) wobble = (random() - 0.5) * 0.3;
      if (random() < 0.006) drift = -drift;
      const gap = Math.atan2(Math.sin(want + wobble - aim), Math.cos(want + wobble - aim));
      aim += Math.max(-0.11, Math.min(0.11, gap));
      fire &&= Math.abs(gap) < 0.35;
      // Away from the crowd, round it, and off the walls.
      px += drift * -py * 0.7 + Math.max(0, 5 - p.x) * 0.5 - Math.max(0, p.x - 35) * 0.5;
      py += drift * px * 0.7 + Math.max(0, 5 - p.y) * 0.5 - Math.max(0, p.y - 25) * 0.5;
      const size = Math.hypot(px, py);
      if (size > 0.05) {
        mx = px / size;
        my = py / size;
      }
      dash = close >= 3 && p.dashCooldown === 0 && random() < 0.2;
    }
    step(
      s,
      {
        mx,
        my,
        ax: Math.cos(aim),
        ay: Math.sin(aim),
        fire,
        dash,
        reload: false,
        swap: false,
        interact: false,
        special: bot !== 'still' && ready(s) && s.enemies.length > 7,
      },
      1 / 60,
    );
    if (seconds < LOOK) {
      const around = s.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 12).length;
      ticks++;
      crowd += around;
      if (around < 4) quiet++;
    }
    // Health lost in the first five rounds, by what did it.
    if (s.wave <= 5)
      for (const c of s.cues)
        if (c.type === 'hurt') {
          const from = c.to && s.enemies.find((e) => Math.hypot(e.x - c.to.x, e.y - c.to.y) < 0.3);
          const by = from?.kind ?? (c.to ? 'shot' : 'ground');
          wounds[by] = (wounds[by] ?? 0) + Number(c.text.slice(1));
        }
    const bosses = s.enemies.filter((e) => e.kind === 'boss').length;
    if (bosses) boss += 1 / 60;
    else if (boss) {
      bossTimes.push(boss);
      boss = 0;
    }
  }
  return {
    mode,
    bot,
    round: s.wave,
    died: s.player.hp <= 0,
    cleared5: s.wave > 5,
    seconds,
    kills: s.kills,
    points: s.score?.points,
    crowd: crowd / ticks,
    quiet: (100 * quiet) / ticks,
    bossSeconds: bossTimes[0],
    wounds,
  };
}

const detail = process.argv.includes('--detail');
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : NaN;
};
const load = (code) =>
  import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

if (isMainThread) {
  const code = bundle();
  const game = await load(code);
  const maps = list(
    'maps',
    game.maps.map((m) => m.id),
  );
  const seeds = Number(list('seeds', ['2'])[0]);
  const gun = Number(list('gun', ['0'])[0]);
  const tour = process.argv.includes('--tour');
  const extra = list('with', [''])[0];
  const style = list('style', [undefined])[0];
  const jobs = [];
  for (const mode of list('modes', ['classic', 'swarm', 'siege']))
    for (const bot of list('bots', ['still', 'circle', 'player']))
      for (const map of maps)
        for (let i = 0; i < seeds; i++)
          jobs.push({ map, mode, bot, gun, tour, extra, style, seed: 224 + 97 * i });
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, async () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: code });
      const answers = [];
      worker.on('message', (m) => answers.shift()(m));
      const ask = (job) =>
        new Promise((done, fail) => {
          answers.push(done);
          worker.removeAllListeners('error').once('error', fail);
          worker.postMessage(job);
        });
      while (next < jobs.length) results.push(await ask(jobs[next++]));
      await worker.terminate();
    }),
  );
  console.log(jobs.length + ' runs, ' + maps.length + ' maps, gun ' + game.guns[gun].name);
  console.log('mode     player   past 5  died  median round  first boss');
  for (const mode of new Set(jobs.map((j) => j.mode)))
    for (const bot of new Set(jobs.map((j) => j.bot))) {
      const rows = results.filter((r) => r.mode === mode && r.bot === bot);
      const share = (key) =>
        (Math.round((100 * rows.filter((r) => r[key]).length) / rows.length) + '%').padStart(5);
      const seconds = median(rows.map((r) => r.bossSeconds).filter(Boolean));
      console.log(
        mode.padEnd(8),
        bot.padEnd(7),
        share('cleared5').padStart(7),
        share('died'),
        String(median(rows.map((r) => r.round))).padStart(13),
        (Number.isNaN(seconds) ? '-' : seconds.toFixed(1) + ' s').padStart(11),
        style
          ? '  lasted ' +
              Math.round(median(rows.map((r) => r.seconds))) +
              ' s, ' +
              median(rows.map((r) => r.kills)) +
              ' kills, ' +
              Math.round(median(rows.map((r) => r.crowd))) +
              ' near, quiet ' +
              Math.round(median(rows.map((r) => r.quiet))) +
              '%' +
              (style === 'score' ? ', ' + median(rows.map((r) => r.points)) + ' points' : '')
          : '',
        detail
          ? '  rounds 1-6 lost ' +
              [1, 2, 3, 4, 5, 6]
                .map((n) => rows.filter((r) => r.died && r.round === n).length)
                .join('/') +
              '  hurt by ' +
              ['walker', 'runner', 'charger', 'brute', 'spitter', 'boss', 'shot', 'ground']
                .map((k) => [
                  k,
                  Math.round(rows.reduce((sum, r) => sum + (r.wounds[k] ?? 0), 0) / rows.length),
                ])
                .filter(([, n]) => n)
                .map((pair) => pair.join(' '))
                .join(', ')
          : '',
      );
    }
  if (process.argv.includes('--check')) {
    // How far each player gets, and how long the first boss of a Swarm lasts.
    const rounds = (mode, bot) =>
      results
        .filter((r) => r.mode === mode && r.bot === bot)
        .reduce((sum, r, _, all) => sum + r.round / all.length, 0);
    const faults = [];
    for (const bot of new Set(jobs.map((j) => j.bot)))
      for (const [easy, hard] of [
        ['classic', 'swarm'],
        ['swarm', 'siege'],
      ])
        if (rounds(easy, bot) <= rounds(hard, bot))
          faults.push(`${bot} gets no further in ${easy} than in ${hard}`);
    const boss = median(
      results
        .filter((r) => r.mode === 'swarm')
        .map((r) => r.bossSeconds)
        .filter(Boolean),
    );
    if (!(boss >= 20)) faults.push('the first Swarm boss lasts ' + boss.toFixed(1) + ' s, not 20');
    if (faults.length) {
      console.error('Out of order: ' + faults.join('; '));
      process.exit(1);
    }
    console.log('In order: Classic, Swarm, Siege.');
  }
} else {
  const game = await load(workerData);
  parentPort.on('message', (job) => parentPort.postMessage(play(game, job)));
}
