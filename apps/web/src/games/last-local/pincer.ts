import { clear } from './sim-geometry';
import type { Mob, SimState } from './sim-model';
import { eliteFor } from './elites';

// Pick a few runners from each rank without changing spawns or seeded drops.
// Each side has its own approach. The rest still press straight through.
export function assignWing(s: SimState, e: Mob, ordinal: number) {
  if (
    s.wave < 2 ||
    s.tour ||
    s.map.id === 'field' ||
    e.kind !== 'runner' ||
    e.strain ||
    e.flank ||
    ordinal % 3 === 0
  )
    return;
  e.wing = ordinal % 3 === 1 ? -1 : 1;
}

export function cutOff(s: SimState, e: Mob, d: number) {
  if (!e.wing || d <= 2.6 || d > 10 || s.remaining <= 1 || e.frozen > 0) return e.angle;
  const p = s.player;
  const local = eliteFor(s.map).kind;
  // The long aisles favour leading the player's motion. Dance floors open
  // into a wider fork on the beat, and artillery packs circle the blast.
  const lead = local === 'guard' ? 0.42 : local === 'mortar' ? 0.15 : 0.24;
  const width =
    local === 'guard'
      ? 0.22
      : local === 'mortar'
        ? 0.68
        : e.ralliedUntil && e.ralliedUntil > s.time
          ? 0.84
          : 0.46;
  const cross = ((p.x - e.x) * p.vy - (p.y - e.y) * p.vx) / (d * d);
  const angle =
    e.angle +
    Math.max(-0.92, Math.min(0.92, lead * cross + width * e.wing)) * Math.min(1, (d - 2.6) / 2);
  const x = e.x + Math.cos(angle) * 1.25;
  const y = e.y + Math.sin(angle) * 1.25;
  if (x < 0.42 || x > 39.58 || y < 0.42 || y > 29.58) return e.angle;
  return clear(e, { x, y }, s.nav.walls, 0.42) ? angle : e.angle;
}
