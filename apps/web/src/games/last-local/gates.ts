import { FOOT, clamp, distance } from './sim-geometry';
import { cue, random, type Mob, type SimState } from './sim-model';
import type { Tactic } from './hordes';
import type { EnemyKind, Point } from './types';

// Everything that comes into a walled map through its gates: which gates a horde picks, the order
// it lines up in and the walk through the wall. 3D rounds and 2D score runs both use it.

export type Rush = {
  /** Gates in use, as positions in the map's portal list. */
  gates: number[];
  /** When the announced horde comes through. Zero once it has. */
  at: number;
  /** When the last one started coming through. */
  poured: number;
  /** Who is still outside, and when each of them walks in. */
  line: { gate: number; kind: EnemyKind; at: number; leader: boolean }[];
};
export const noRush = (): Rush => ({ gates: [], at: 0, poured: -10, line: [] });

/** How long a gate glows before anyone comes through it. */
export const WARNING = 1.7;
const names = ['North', 'East', 'South', 'West'];

/** The way out of the square at a gate, as a unit step. */
export function outward(gate: Point): Point {
  const edges: [number, Point][] = [
    [gate.y, { x: 0, y: -1 }],
    [40 - gate.x, { x: 1, y: 0 }],
    [30 - gate.y, { x: 0, y: 1 }],
    [gate.x, { x: -1, y: 0 }],
  ];
  return edges.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}

export function gateNames(s: SimState, gates: number[]) {
  const which = gates.map((i) => {
    const out = outward(s.map.portals[i]);
    return names[out.y < 0 ? 0 : out.x > 0 ? 1 : out.y > 0 ? 2 : 3];
  });
  if (which.length === s.map.portals.length) return 'Every gate';
  return (
    which.map((w, i) => (i ? w.toLowerCase() : w)).join(' and ') +
    (which.length > 1 ? ' gates' : ' gate')
  );
}

/** Name a horde and light its gates. */
export function announce(s: SimState, rush: Rush, title: string, type: 'wave' | 'message') {
  rush.at = s.time + WARNING;
  cue(s, type, s.map.portals[rush.gates[0]], title + ' · ' + gateNames(s, rush.gates)).call = true;
}

const facing = (p: Point, a: Point, b: Point) =>
  ((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)) /
  Math.max(0.01, distance(a, p) * distance(b, p));

/** The best `count` gates for a horde: ahead of the player, or behind for an ambush. */
export function chooseGates(
  s: SimState,
  count: number,
  used: number[] = [],
  tactic?: Tactic,
): number[] {
  const p = s.player,
    speed = Math.hypot(p.vx, p.vy) || 1,
    sense = tactic === 'behind' ? -1.6 : 1;
  const ranked = s.map.portals
    .map((gate, i) => {
      const d = distance(gate, p) || 1;
      // Come from where the player is heading, not from where they just were.
      const ahead = ((gate.x - p.x) * p.vx + (gate.y - p.y) * p.vy) / (d * speed);
      const close = d < 7 ? 8 : 0;
      return {
        i,
        gate,
        score: sense * ahead + random(s) * 1.4 - close - (used.includes(i) ? 1.2 : 0),
      };
    })
    .sort((a, b) => b.score - a.score);
  const picked = [ranked[0]];
  while (picked.length < Math.min(count, ranked.length)) {
    const rest = ranked.filter((r) => !picked.includes(r));
    const [first] = picked;
    picked.push(
      tactic === 'pincer' && picked.length === 1
        ? rest.reduce((a, b) =>
            facing(p, first.gate, a.gate) < facing(p, first.gate, b.gate) ? a : b,
          )
        : rest[0],
    );
  }
  return picked.map((r) => r.i);
}

/** Gates a tactic asks for, with one more every few rounds. */
export function gateCount(s: SimState, tactic: Tactic) {
  if (tactic === 'flood') return s.map.portals.length;
  const base = tactic === 'column' || tactic === 'behind' ? 1 : 2;
  return Math.min(s.map.portals.length, base + Math.floor(s.wave / 4));
}

const rank: Record<EnemyKind, number> = {
  brute: 0,
  charger: 1,
  boss: 2,
  walker: 3,
  runner: 4,
  spitter: 5,
};
const ROW = 0.16;

/** Seconds after the first of them that this one sets off. */
function wait(tactic: Tactic, kind: EnemyKind, i: number) {
  if (tactic === 'tide') return (i % 3) * 1.9;
  if (tactic === 'fast') return kind === 'runner' ? 0 : 1.9;
  if (tactic === 'heavy') return rank[kind] < 3 ? 0 : 1.7;
  return 0;
}

/** Line a horde up behind its gates. Heavies lead, spitters follow, runners take the side gate. */
export function lineUp(rush: Rush, kinds: EnemyKind[], tactic: Tactic, now: number, led = false) {
  const { gates } = rush;
  const rows = gates.map(() => new Map<number, number>());
  const sizes = gates.map(() => 0);
  let leader = led;
  [...kinds]
    .sort((a, b) => rank[a] - rank[b])
    .forEach((kind, i) => {
      const from = kind === 'runner' && gates.length > 1 && tactic !== 'fast' ? 1 : 0;
      let n = from;
      for (let j = from; j < gates.length; j++) if (sizes[j] < sizes[n]) n = j;
      sizes[n]++;
      // Three abreast. Each part of a tide starts its own column.
      const late = wait(tactic, kind, i),
        place = rows[n].get(late) ?? 0;
      rows[n].set(late, place + 1);
      const leads = leader && kind === 'walker';
      if (leads) leader = false;
      rush.line.push({
        gate: gates[n],
        kind,
        at: now + late + Math.floor(place / 3) * ROW,
        leader: leads,
      });
    });
  rush.line.sort((a, b) => a.at - b.at);
}

export type Add = (s: SimState, at: Point, kind?: EnemyKind) => void;

/** A place in the passage behind a gate, one of three abreast. */
function threshold(s: SimState, gate: Point, i: number): Point {
  const out = outward(gate),
    deep = 2.2 + random(s) * 0.5,
    side = ((i % 3) - 1) * 1.02 + (random(s) - 0.5) * 0.3;
  return { x: gate.x + out.x * deep - out.y * side, y: gate.y + out.y * deep + out.x * side };
}

/** Send in whoever is due, while there is room. Returns true once nobody is waiting. */
export function release(s: SimState, rush: Rush, room: number, add: Add, lead?: (e: Mob) => void) {
  let i = 0;
  while (i < rush.line.length && i < room && rush.line[i].at <= s.time) {
    const next = rush.line[i];
    add(s, threshold(s, s.map.portals[next.gate], i), next.kind);
    if (next.leader) lead?.(s.enemies[s.enemies.length - 1]);
    i++;
  }
  rush.line.splice(0, i);
  return !rush.line.length;
}

/** A few more through one gate, with no warning: the crowd that never stops in a score run. */
export function trickle(s: SimState, count: number, add: Add) {
  const [gate] = chooseGates(s, 1);
  for (let i = 0; i < count; i++) {
    const at = threshold(s, s.map.portals[gate], i),
      out = outward(s.map.portals[gate]),
      row = Math.floor(i / 3) * 0.95;
    add(s, { x: at.x + out.x * row, y: at.y + out.y * row });
  }
}

/** Just inside a gate: where a horde leaves something behind. */
export function doorstep(gate: Point): Point {
  const out = outward(gate);
  return { x: gate.x - out.x * 1.6, y: gate.y - out.y * 1.6 };
}

/** How bright a gate's warning is: pulsing while a horde is on its way, then fading behind it. */
export function warningLight(g: Pick<Rush, 'at' | 'poured'>, time: number, still: boolean) {
  if (g.at) return still ? 1 : 0.72 + 0.28 * Math.sin(time * 11);
  return clamp(1 - (time - g.poured) / 2.5, 0, 1);
}

/** Still in the passage behind a gate, outside the square. */
export const inPassage = (e: Point) =>
  e.x < FOOT - 1e-6 || e.x > 40 - FOOT + 1e-6 || e.y < FOOT - 1e-6 || e.y > 30 - FOOT + 1e-6;

export function marchIn(s: SimState, e: Mob, dt: number) {
  const gate = s.map.portals.reduce((a, b) => (distance(e, b) < distance(e, a) ? b : a)),
    out = outward(gate);
  const pace = 5.2 + e.speed * 0.5;
  // Close up toward the middle of the gate on the way.
  const off = (e.x - gate.x) * -out.y + (e.y - gate.y) * out.x;
  const drift = Math.abs(off) > 1.1 ? -Math.sign(off) * 2 : 0;
  e.vx = -out.x * pace - out.y * drift;
  e.vy = -out.y * pace + out.x * drift;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.angle = Math.atan2(-out.y, -out.x);
}
