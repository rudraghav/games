import { roaming, clear } from './sim-geometry';
import type { Mob, SimState } from './sim-model';

export const MAX_CROWD = 160;
/**
 * A modelled body fills more of the screen than a painted one. A 3D round brings fewer and gives
 * each more room, so you can tell them apart and it is about as hard as before.
 */
export const roundShare = (s: SimState) => (!s.streets ? 1 : s.swarm && !s.siege ? 0.7 : 0.8);
export const roundSize = (s: SimState, size: number) => Math.round(size * roundShare(s));

export function crowdLimit(s: SimState) {
  if (!s.swarm) return 65;
  if (!s.siege || !s.map.overhead) return 125;
  return Math.min(MAX_CROWD, 125 + 7 * Math.max(0, s.wave - 3));
}

// Assign by position in the wave, not by drawing more random numbers. The
// underlying formation, supply drops and seeded layout stay reproducible.
export function assignRole(s: SimState, e: Mob, ordinal: number) {
  if (e.kind === 'brute' && roaming(s) && s.wave >= 3) {
    // Brutes are rare in the early rounds. Show the new silhouette at the
    // first encounter and then once in every three, even across wave breaks.
    const n = s.fieldBrutes ?? 0;
    s.fieldBrutes = n + 1;
    if (n % 3 === 0) e.shoulder = 'ready';
    return;
  }
  if (e.elite || (e.kind !== 'walker' && e.kind !== 'runner')) return;
  const slot = (ordinal + 3 * s.wave) % 17;
  if (slot === 4 || slot === 12) {
    e.strain = 'crawler';
    e.radius = 0.34;
    if (e.kind === 'runner') e.speed *= 0.6;
  } else if (s.wave >= 2 && slot === 7) {
    e.strain = 'sprinter';
    if (e.kind === 'walker') e.speed *= 1.38;
  } else if (s.wave >= 3 && slot === 15) {
    e.strain = 'armored';
    e.plate = s.swarm ? 24 : 45;
    e.speed *= e.kind === 'runner' ? 0.45 : 0.83;
  } else if (s.wave >= 2 && ordinal % 12 < 3) {
    // Short groups sweep in alternate directions. Most of each rank still
    // takes the direct approach, leaving gaps behind the turning packs.
    e.flank = ordinal % 24 < 12 ? 1 : -1;
  }
}

export function flankAngle(s: SimState, e: Mob, distance: number) {
  if (!e.flank || distance <= 3 || s.remaining === 1) return e.angle;
  const angle = e.angle + e.flank * 0.56 * Math.min(1, (distance - 3) / 3);
  const x = e.x + 1.5 * Math.cos(angle);
  const y = e.y + 1.5 * Math.sin(angle);
  if (!roaming(s) && (x < 0.42 || y < 0.42 || x > 39.58 || y > 29.58)) return e.angle;
  return clear(e, { x, y }, s.nav.walls, 0.42) ? angle : e.angle;
}
