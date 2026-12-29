import { clear, clamp, roaming } from './sim-geometry';
import type { Mob, SimState } from './sim-model';

const share = 0.6180339887;

/**
 * Every body keeps its own side of you, so a crowd opens into a crescent and closes round you.
 * Runners also aim at where you are going. Used by street pushes and score runs.
 */
export function closeIn(s: SimState, e: Mob, d: number) {
  if (d <= 2.1 || d > 16 || e.frozen > 0) return e.angle;
  const p = s.player;
  const near = Math.min(1, (d - 2.1) / 3);
  const side = ((e.id * share) % 1) * 2 - 1;
  const cross = ((p.x - e.x) * p.vy - (p.y - e.y) * p.vx) / (d * d);
  const lead = clamp(cross * (e.kind === 'runner' ? 1.1 : 0.45), -0.7, 0.7);
  // Enough to block a straight line, never so much that there is no way out. A street has fewer.
  const open = s.streets ? 0.35 : 0.6;
  const wide = e.kind === 'brute' || e.kind === 'boss' ? 0.3 : e.kind === 'runner' ? 1.05 : open;
  // Try the full swing, then half of it, before walking straight in.
  for (const bend of [1, 0.5]) {
    const angle = e.angle + (side * wide + lead) * near * bend;
    const x = e.x + Math.cos(angle) * 1.3,
      y = e.y + Math.sin(angle) * 1.3;
    if (roaming(s)) return angle;
    if (x < 0.5 || y < 0.5 || x > 39.5 || y > 29.5) continue;
    if (clear(e, { x, y }, s.nav.walls, 0.42)) return angle;
  }
  return e.angle;
}
