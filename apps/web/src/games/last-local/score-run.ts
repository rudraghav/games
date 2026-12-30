import { bringIn, scatterAhead } from './field';
import {
  announce,
  chooseGates,
  doorstep,
  gateCount,
  lineUp,
  noRush,
  release,
  trickle,
  type Add,
  type Rush,
} from './gates';
import { hordeOf, type Tactic } from './hordes';
import { bossFor } from './bosses';
import { promote } from './elites';
import { roaming } from './sim-geometry';
import { cue, random, type Mob, type SimState } from './sim-model';
import { drop } from './sim-market';
import { MAX_CROWD } from './pressure';
import type { EnemyKind } from './types';

// Any single 2D map, alone: one long run for a top score. The crowd never stops coming, grows every
// minute and arrives in pulses. Kills in a row raise a multiplier. A bite lowers it. On Open Field
// the crowd comes over the horizon. Everywhere else it comes through the gates.

export type ScoreRun = {
  points: number;
  /** Kills that count towards the multiplier, and when it runs out. */
  chain: number;
  until: number;
  best: number;
  /** Part of the next enemy that is already due. */
  due: number;
  arrived: number;
  /** The next surprise, and how many there have been. */
  next: number;
  surprises: number;
  /** The horde at the gates, on a map that has them. */
  rush: Rush;
  tactic: Tactic;
};

const steps = [0, 15, 40, 80, 140, 220, 320, 450];
export const multiplier = (r: Pick<ScoreRun, 'chain'>) => {
  let n = steps.length;
  while (r.chain < steps[n - 1]) n--;
  return n;
};
/** Seconds to find the next kill. High multipliers leave less time. */
export const chainTime = (r: ScoreRun) => 3.4 - 0.2 * multiplier(r);
export const minutes = (s: SimState) => s.time / 60;

/** The first surprise, how often they come, and the third of them: a boss. */
const FIRST = 40,
  EVERY = 32;
export const firstBoss = FIRST + 2 * EVERY;

export const scoreRun = (): ScoreRun => ({
  points: 0,
  chain: 0,
  until: 0,
  best: 1,
  due: 0,
  arrived: 0,
  next: FIRST,
  surprises: 0,
  rush: noRush(),
  tactic: 'column',
});

const worth: Record<EnemyKind, number> = {
  walker: 10,
  runner: 15,
  spitter: 25,
  charger: 30,
  brute: 80,
  boss: 500,
};

export function scoreKill(s: SimState, e: Mob) {
  const r = s.score!;
  const base =
    worth[e.kind] + (e.strain === 'armored' ? 15 : e.strain ? 5 : 0) + (e.elite ? 60 : 0);
  const before = multiplier(r);
  r.chain++;
  const now = multiplier(r);
  const gained = base * now;
  r.points += gained;
  r.until = s.time + chainTime(r);
  r.best = Math.max(r.best, now);
  cue(s, 'kill', e, '+' + gained, now > 4 ? '#ff9a52' : '#ffce65');
  if (now > before) cue(s, 'message', s.player, 'Score ×' + now);
}

/** A bite costs one step of the multiplier. */
export function scoreHurt(r: ScoreRun) {
  r.chain = steps[Math.max(0, multiplier(r) - 2)];
}

// Walls take away half of the ways out, so a Swarm there is a little smaller than on open grass.
const size = (s: SimState) => (s.siege ? 1.45 : s.swarm ? (roaming(s) ? 1 : 0.84) : 0.24);

/** Enemies each second. It climbs with the clock and swells and eases every 22 seconds. */
export function arrivals(s: SimState) {
  const pulse = 0.72 + 0.62 * Math.max(0, Math.sin((s.time * Math.PI * 2) / 22 - 0.9));
  const growth = roaming(s) ? 1 : 2.4;
  return (8.4 + growth * minutes(s)) * pulse * size(s);
}
export function crowd(s: SimState) {
  return Math.round(Math.min(125, (74 + 19 * minutes(s)) * Math.min(1.25, size(s))));
}

type Surprise = { name: string; run(s: SimState, n: number, add: Add): void };
// Each one asks for a different move, and none of them can be stood still through.
const surprises: Surprise[] = [
  {
    name: 'Runners · Turn and fire',
    run: (s, n, add) => bringIn(s, 12 + 3 * n, 0.8, (at) => add(s, at, 'runner')),
  },
  {
    name: 'The wall · Find the gap',
    run(s, n, add) {
      const gap = Math.floor(random(s) * 8) + 4;
      for (let i = 0; i < 20 + 2 * n; i++) {
        const at = i % 20;
        if (at === gap || at === gap + 1) continue;
        scatterAhead(s, (at - 9.5) * 1.5, Math.floor(i / 20) * 1.4, (spot) =>
          add(s, spot, 'walker'),
        );
      }
    },
  },
  {
    name: 'Heavies · Sidestep the charge',
    run(s, n, add) {
      bringIn(s, Math.min(7, 2 + n), 2.2, (at) => {
        add(s, at, 'brute');
        s.enemies[s.enemies.length - 1].shoulder = 'ready';
      });
    },
  },
  {
    name: 'The ring · Break out',
    run(s, n, add) {
      const count = Math.min(56, 30 + 4 * n),
        open = random(s) * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = open + 0.6 + (i / count) * (Math.PI * 2 - 1.2);
        add(s, { x: s.player.x + Math.cos(a) * 20, y: s.player.y + Math.sin(a) * 20 }, 'walker');
      }
    },
  },
];

export function scoreWaves(s: SimState, dt: number, limit: number, add: Add) {
  const r = s.score!;
  if (r.chain && s.time > r.until) r.chain = 0;
  // Enemies toughen every half minute. Nothing ever clears, so there is always someone left.
  const level = 1 + Math.floor(s.time / 30);
  if (level !== s.wave) s.promoted = 0;
  s.wave = level;
  s.remaining = s.toSpawn = 999;
  // Stop short of the limit, so a surprise always has room to arrive.
  const room = Math.min(Math.round(limit * 0.78), crowd(s)) - s.enemies.length;
  r.due = Math.min(Math.max(12, r.due), r.due + arrivals(s) * dt);
  if (!roaming(s)) return gated(s, room, limit, add);
  const count = Math.min(room, Math.floor(r.due));
  if (count > 0) {
    r.due -= count;
    // Half of them come from ahead, so running in a straight line is never free.
    const ahead = s.player.vx || s.player.vy ? Math.ceil(count / 2) : 0;
    if (ahead) bringIn(s, ahead, 1.9, (at) => add(s, at));
    if (count > ahead) bringIn(s, count - ahead, Math.PI * 2, (at) => add(s, at));
  }
  if (s.time < r.next) return;
  const surprise = surprises[r.surprises % surprises.length];
  r.next = s.time + EVERY;
  cue(s, 'wave', s.player, surprise.name).call = true;
  surprise.run(s, Math.floor(r.surprises / 2) + 1, (...one) => {
    if (s.enemies.length < MAX_CROWD) add(...one);
  });
  r.surprises++;
  // Something to run for on the far side of it.
  scatterAhead(s, 0, 3.5, (at) => drop(s, at, 'gun'));
  scatterAhead(s, 2.2, 4.5, (at) => drop(s, at, 'ammo'));
}

/** Who a horde is made of. Its size grows with every one that came before. */
function muster(s: SimState, tactic: Tactic, n: number): EnemyKind[] {
  const count = Math.round((16 + 5 * n) * Math.min(1.3, Math.max(0.5, size(s))));
  const { local } = hordeOf(s.map)!;
  const heavies = 2 + n;
  return Array.from({ length: count }, (_, i) => {
    if (tactic === 'heavy' && i < heavies) return i % 3 === 2 ? 'charger' : 'brute';
    if (tactic === 'fast') return i % 4 === 3 ? 'walker' : 'runner';
    if (i % 9 === 4) return local;
    return i % 4 === 1 ? 'runner' : 'walker';
  });
}

/** The same run on a map with walls: a steady stream through the gates, then a horde with a name. */
function gated(s: SimState, room: number, limit: number, add: Add) {
  const r = s.score!,
    { rush } = r;
  // Small groups, not single file. Each picks a gate the player is heading for.
  const group = s.forgeGuests || (s.swarm ? 6 : 2);
  const count = Math.min(room, Math.floor(r.due));
  if (count >= group || (s.forgeGuests && room > 0)) {
    r.due = Math.max(0, r.due - group);
    trickle(s, Math.min(room, group), add);
  }
  if (rush.line.length) {
    release(s, rush, limit - s.enemies.length, add, (e) => promote(s, e, s.toSpawn + 1));
    return;
  }
  const boss = r.surprises % 3 === 2,
    n = Math.floor(r.surprises / 3) + 1;
  if (rush.at) {
    if (s.time < rush.at) return;
    const kinds = muster(s, r.tactic, n);
    if (boss) kinds[0] = 'boss';
    s.promoted = 0;
    lineUp(rush, kinds, r.tactic, s.time, !boss);
    rush.at = 0;
    rush.poured = s.time;
    r.surprises++;
    // Something to run for, away from where they are coming in.
    const far = s.map.portals.filter((_, i) => !rush.gates.includes(i));
    const spots = far.length ? far : s.map.portals;
    drop(s, doorstep(spots[r.surprises % spots.length]), 'gun');
    drop(s, doorstep(spots[(r.surprises + 1) % spots.length]), 'ammo');
    return;
  }
  if (s.time < r.next) return;
  r.next = s.time + EVERY;
  const { sends } = hordeOf(s.map)!;
  const [name, tactic] = sends[(r.surprises - Math.floor(r.surprises / 3)) % sends.length];
  r.tactic = boss ? 'column' : tactic;
  rush.gates = chooseGates(s, gateCount(s, r.tactic), rush.gates, r.tactic);
  announce(s, rush, boss ? bossFor(s.map).name : name, 'wave');
}

export const clock = (t: number) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
export const points = (n: number) => n.toLocaleString('en-US');
