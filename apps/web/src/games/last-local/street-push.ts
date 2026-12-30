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
import { distance } from './sim-geometry';
import { type SimState } from './sim-model';
import { drop } from './sim-market';
import type { EnemyKind, Pickup, Point } from './types';

// Rounds on a 3D street. Nothing appears beside you. The gates light up, then the crowd pours
// through them together. Early rounds are one push. Later ones have more, each larger than the
// last, and the next is called as soon as this one starts to thin out.

export type Streets = Rush & {
  /** How many enemies each push of this round brings. */
  sizes: number[];
  /** Pushes announced so far this round. */
  push: number;
  tactic: Tactic;
  /** The next push is announced once `leave` or fewer are left, and at `latest` in any case. */
  leave: number;
  latest: number;
  /** What each push leaves at its gate, once `left` or fewer enemies are standing. */
  rewards: { at: Point; kind: Pickup['kind']; left: number }[];
  /** Where the player has been staying, and since when. */
  stay: Point & { since: number };
};

const CAMPING = 9;

export const streets = (): Streets => ({
  ...noRush(),
  sizes: [],
  push: 0,
  tactic: 'column',
  latest: 0,
  leave: 0,
  rewards: [],
  stay: { x: 0, y: 0, since: 0 },
});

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
  g.line = [];
  g.rewards = [];
  g.latest = s.time;
}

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
  if (s.forgeGuests > 0 && s.enemies.length < limit)
    trickle(s, Math.min(s.forgeGuests, limit - s.enemies.length), add);
  g.rewards = g.rewards.filter(({ at, kind, left }) => {
    if (s.enemies.length > left) return true;
    drop(s, at, kind);
    return false;
  });
  if (g.line.length) {
    // Anyone who does not fit under the limit follows as soon as there is room.
    if (!release(s, g, limit - s.enemies.length, add)) return;
    // Siege is dense enough. Its next push waits until half of this one is down.
    g.leave = Math.ceil(g.sizes[g.push - 1] * (s.siege ? 0.5 : 0.95));
    g.latest = s.time + (s.siege ? 8 : 4);
    // Something worth crossing the square for once this push is broken.
    g.rewards.push({
      at: doorstep(s.map.portals[g.gates[0]]),
      kind: (['health', 'ammo', 'gun', 'shield'] as const)[(s.wave + g.push) % 4],
      left: Math.ceil(g.sizes[g.push - 1] * 0.35),
    });
    return;
  }
  if (!s.toSpawn || s.intermission > 0) return;
  if (g.at) {
    if (s.time < g.at) return;
    const after = g.sizes.slice(g.push).reduce((a, b) => a + b, 0);
    lineUp(g, draw(s, s.toSpawn - after), g.tactic, s.time);
    g.at = 0;
    g.poured = s.time;
    return;
  }
  if (s.enemies.length > g.leave && s.time < g.latest) return;
  const { sends } = hordeOf(s.map)!;
  const camped = s.time - g.stay.since > CAMPING;
  const [name, tactic] = sends[(s.wave - 1 + g.push) % sends.length];
  // Someone who has settled in one spot gets a push from both sides of it.
  g.tactic = camped ? 'pincer' : tactic;
  g.gates = chooseGates(s, gateCount(s, g.tactic), g.gates, g.tactic);
  g.push++;
  announce(s, g, camped ? 'They found you' : name, 'message');
}
