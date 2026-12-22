import { cue, random, type Mob, type SimState } from './sim-model';
import { drop } from './sim-market';
import type { EnemyKind, Point } from './types';

// The field has no ranged enemies or upgrades. Vary the pressure by mixing
// fast pursuers with slower, heavier bodies that catch a circling player.
export function fieldKind(s: SimState): EnemyKind {
  const n = random(s);
  if (s.wave >= 3 && n < Math.min(0.055, 0.012 * (s.wave - 2))) return 'brute';
  return n < Math.min(0.35, (s.siege ? 0.16 : 0.08) + 0.025 * s.wave) ? 'runner' : 'walker';
}

// Open with loose groups separated by three escape lanes. Offset the
// next line of attackers slightly, keeping a gap all the way through.
// The rings extend far enough to fit a full wave even at a corner.
export function fieldOpening(s: SimState, count: number, place: (s: SimState, q: Point) => void) {
  const center = !s.player.hp && s.partner ? s.partner : s.player;
  const second = center === s.player ? s.partner : s.player;
  const start = random(s) * Math.PI * 2;
  for (let r = s.wave === 1 ? 6.4 : 8; count && r < 29; r += 1.25) {
    const slots = Math.floor((2 * Math.PI * r) / 1.25);
    for (let i = 0; i < slots && count; i++) {
      // Visit all three groups in turn, even for small Classic openings.
      const lane = i % 3;
      const t = (Math.floor(i / 3) + random(s) * 0.91) / slots;
      if (t > 0.242) continue;
      const a = start + 2 * Math.PI * (lane / 3 + t);
      // A staggered leading edge reads as a crowd even before they move.
      const d = r + random(s) * 1.65 + 0.44 * (1 + Math.cos(7 * a));
      const x = center.x + Math.cos(a) * d,
        y = center.y + Math.sin(a) * d;
      if (x < 0.7 || y < 0.7 || x > 39.3 || y > 29.3) continue;
      if (second && Math.hypot(x - second.x, y - second.y) < 6.4) continue;
      if (s.enemies.some((e) => (x - e.x) ** 2 + (y - e.y) ** 2 < 0.93)) continue;
      place(s, { x, y });
      count--;
    }
  }
}

// Reinforcements walk in from different edges, never materializing on
// top of a player skirting the boundary. Retry a blocked slot next beat.
export function fieldReinforcements(
  s: SimState,
  cap: number,
  place: (s: SimState, q: Point) => void,
) {
  const batch = s.siege ? 8 : s.swarm ? 5 : 1;
  let count = Math.min(batch, s.toSpawn, cap - s.enemies.length);
  for (let i = 0; count > 0 && i < batch * 6; i++) {
    const side = s.portal++ % 4;
    const x = side % 2 ? (side === 1 ? 39.3 : 0.7) : 0.7 + random(s) * 38.6;
    const y = side % 2 ? 0.7 + random(s) * 28.6 : side === 0 ? 0.7 : 29.3;
    if (Math.hypot(x - s.player.x, y - s.player.y) < 8) continue;
    if (s.partner && Math.hypot(x - s.partner.x, y - s.partner.y) < 8) continue;
    if (s.enemies.some((e) => Math.abs(x - e.x) < 1.1 && Math.abs(y - e.y) < 1.1)) continue;
    place(s, { x, y });
    count--;
  }
  s.untilSpawn = Math.max(0.34, 0.65 - 0.03 * s.wave);
}

export function fieldLoot(s: SimState, at: Mob) {
  cue(s, 'kill', at);
  const gun = s.kills % (s.swarm ? 19 : 7) === 0;
  if (!gun && s.kills % (s.swarm ? 8 : 4)) return;
  // Suppress stacked icons and keep space for replacements at the next pack.
  if (s.pickups.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 1.6)) return;
  const kind = gun ? 'gun' : 'ammo';
  if (s.pickups.filter((p) => p.kind === kind).length < (gun ? 6 : 8)) drop(s, at, kind);
}
