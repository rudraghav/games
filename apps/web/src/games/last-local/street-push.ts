import { distance } from './sim-geometry';
import { cue, random, type Mob, type SimState } from './sim-model';
import { drop } from './sim-market';
import type { EnemyKind, Pickup, Point } from './types';

// Rounds on the 3D street. Nothing appears beside you. The gates light up, then the crowd pours
// through them together. Early rounds are one push. Later ones have more, each larger than the
// last, and the next is called as soon as this one starts to thin out.

export type Streets = {
  /** How many enemies each push of this round brings. */
  sizes: number[];
  /** Pushes announced so far this round. */
  push: number;
  /** Gates the current push uses, as positions in the map's portal list. */
  gates: number[];
  /** When the announced push comes through. Zero once it has. */
  at: number;
  /** When the last push finished coming through. */
  poured: number;
  /** The next push is announced once `leave` or fewer are left, and at `latest` in any case. */
  leave: number;
  latest: number;
  /** What each push leaves at its gate, once `left` or fewer enemies are standing. */
  rewards: { at: Point; kind: Pickup['kind']; left: number }[];
  /** Where the player has been staying, and since when. */
  stay: Point & { since: number };
};

const WARNING = 1.7;
const CAMPING = 9;
const names = ['North', 'East', 'South', 'West'];

export const streets = (): Streets => ({
  sizes: [],
  push: 0,
  gates: [],
  at: 0,
  poured: -10,
  latest: 0,
  leave: 0,
  rewards: [],
  stay: { x: 0, y: 0, since: 0 },
});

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

export function beginRound(s: SimState) {
  const g = s.streets!;
  const count = s.wave < 3 ? 1 : s.wave < 6 ? 2 : 3;
  const total = (count * (count + 3)) / 2;
  let left = s.toSpawn;
  g.sizes = Array.from({ length: count }, (_, i) => {
    const n = i === count - 1 ? left : Math.round((s.toSpawn * (i + 2)) / total);
    left -= n;
    return n;
  });
  g.push = g.at = g.leave = 0;
  g.gates = [];
  g.rewards = [];
  g.latest = s.time;
}

/** Two gates to start with, more in later rounds and one extra for the last push. */
function gateCount(s: SimState, last: boolean) {
  return Math.min(s.map.portals.length, 2 + Math.floor(s.wave / 3) + (last ? 1 : 0));
}

function chooseGates(s: SimState, count: number, camped: boolean) {
  const p = s.player,
    g = s.streets!,
    speed = Math.hypot(p.vx, p.vy) || 1;
  const ranked = s.map.portals
    .map((gate, i) => {
      const d = distance(gate, p) || 1;
      // Come from where the player is heading, not from where they just were.
      const ahead = ((gate.x - p.x) * p.vx + (gate.y - p.y) * p.vy) / (d * speed);
      const close = d < 7 ? 8 : 0;
      return { i, gate, score: ahead + random(s) * 1.4 - close - (g.gates.includes(i) ? 1.2 : 0) };
    })
    .sort((a, b) => b.score - a.score);
  const picked = [ranked[0]];
  while (picked.length < count) {
    const rest = ranked.filter((r) => !picked.includes(r));
    const [first] = picked;
    // Someone who has settled in one spot gets a push from both sides of it.
    const next =
      camped && picked.length === 1
        ? rest.reduce((a, b) =>
            facing(p, first.gate, a.gate) < facing(p, first.gate, b.gate) ? a : b,
          )
        : rest[0];
    picked.push(next);
  }
  return picked.map((r) => r.i);
}
const facing = (p: Point, a: Point, b: Point) =>
  ((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)) /
  Math.max(0.01, distance(a, p) * distance(b, p));

export function gateNames(s: SimState, gates = s.streets!.gates) {
  const which = gates.map((i) => {
    const out = outward(s.map.portals[i]);
    return names[out.y < 0 ? 0 : out.x > 0 ? 1 : out.y > 0 ? 2 : 3];
  });
  if (which.length === s.map.portals.length) return 'Every gate';
  return which.join(' and ') + (which.length > 1 ? ' gates' : ' gate');
}

const rank: Record<EnemyKind, number> = {
  brute: 0,
  charger: 1,
  boss: 2,
  walker: 3,
  runner: 4,
  spitter: 5,
};

/** Line a push up in the passages. Heavies lead, spitters follow, runners take the side gate. */
function pour(s: SimState, kinds: EnemyKind[], add: Add) {
  const { gates } = s.streets!;
  const lines: EnemyKind[][] = gates.map(() => []);
  for (const kind of [...kinds].sort((a, b) => rank[a] - rank[b])) {
    const from = kind === 'runner' && gates.length > 1 ? lines.slice(1) : lines;
    from.reduce((a, b) => (b.length < a.length ? b : a)).push(kind);
  }
  lines.forEach((line, n) => {
    const gate = s.map.portals[gates[n]],
      out = outward(gate);
    line.forEach((kind, i) => {
      const deep = 2.2 + Math.floor(i / 3) * 0.95 + random(s) * 0.35,
        side = ((i % 3) - 1) * 1.02 + (random(s) - 0.5) * 0.3;
      add(
        s,
        { x: gate.x + out.x * deep - out.y * side, y: gate.y + out.y * deep + out.x * side },
        kind,
      );
    });
  });
}

type Add = (s: SimState, at: Point, kind: EnemyKind) => void;

export function streetPushes(
  s: SimState,
  dt: number,
  limit: number,
  draw: (s: SimState, count: number) => EnemyKind[],
  add: Add,
) {
  const g = s.streets!,
    p = s.player;
  if (distance(p, g.stay) > 4) g.stay = { x: p.x, y: p.y, since: s.time };
  if (s.forgeGuests > 0 && s.enemies.length < limit) {
    if (!g.gates.length) g.gates = chooseGates(s, 1, false);
    pour(s, draw(s, Math.min(s.forgeGuests, limit - s.enemies.length)), add);
  }
  g.rewards = g.rewards.filter(({ at, kind, left }) => {
    if (s.enemies.length > left) return true;
    drop(s, at, kind);
    return false;
  });
  if (!s.toSpawn || s.intermission > 0) return;
  if (g.at) {
    if (s.time < g.at) return;
    // Anyone who does not fit under the limit follows as soon as there is room.
    const after = g.sizes.slice(g.push).reduce((a, b) => a + b, 0);
    const count = Math.min(s.toSpawn - after, limit - s.enemies.length);
    if (count > 0) pour(s, draw(s, count), add);
    if (s.toSpawn > after) return;
    g.at = 0;
    g.leave = Math.ceil(g.sizes[g.push - 1] * 0.95);
    g.poured = s.time;
    g.latest = s.time + 4;
    // Something worth crossing the square for once this push is broken.
    const gate = s.map.portals[g.gates[0]],
      out = outward(gate);
    g.rewards.push({
      at: { x: gate.x - out.x * 1.6, y: gate.y - out.y * 1.6 },
      kind: (['health', 'ammo', 'gun', 'shield'] as const)[(s.wave + g.push) % 4],
      left: Math.ceil(g.sizes[g.push - 1] * 0.35),
    });
    return;
  }
  if (s.enemies.length > g.leave && s.time < g.latest) return;
  const last = g.push === g.sizes.length - 1,
    camped = s.time - g.stay.since > CAMPING;
  g.gates = chooseGates(s, Math.max(camped ? 2 : 1, gateCount(s, last)), camped);
  g.push++;
  g.at = s.time + WARNING;
  const only = g.sizes.length === 1;
  const title = camped
    ? 'They found you'
    : only
      ? 'Round ' + s.wave
      : last
        ? 'Last push'
        : 'Push ' + g.push;
  cue(s, 'message', s.map.portals[g.gates[0]], title + ' · ' + gateNames(s));
}

/** How bright a gate's warning is: pulsing while a push is on its way, then fading behind it. */
export function warningLight(g: Streets, time: number, still: boolean) {
  if (g.at) return still ? 1 : 0.72 + 0.28 * Math.sin(time * 11);
  return Math.max(0, 1 - (time - g.poured) / 2.5);
}

/** Still in the passage behind an arch, outside the square. */
export const inPassage = (e: Point) =>
  e.x < 0.42 - 1e-6 || e.x > 39.58 + 1e-6 || e.y < 0.42 - 1e-6 || e.y > 29.58 + 1e-6;

export function marchIn(s: SimState, e: Mob, dt: number) {
  const gate = s.map.portals.reduce((a, b) => (distance(e, b) < distance(e, a) ? b : a)),
    out = outward(gate);
  const pace = 5.2 + e.speed * 0.5;
  // Close up toward the middle of the arch on the way.
  const off = (e.x - gate.x) * -out.y + (e.y - gate.y) * out.x;
  const drift = Math.abs(off) > 1.1 ? -Math.sign(off) * 2 : 0;
  e.vx = -out.x * pace - out.y * drift;
  e.vy = -out.y * pace + out.x * drift;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.angle = Math.atan2(-out.y, -out.x);
}
