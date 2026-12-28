import { clear } from './sim-geometry';
import type { Effect, Gun } from './types';
import type { Mob, SimState } from './sim-model';

export const shatterRadius = 2.1;
export const heavyRound = (family?: string) =>
  family === 'Shotgun' || family === 'Revolver' || family === 'Rail' || family === 'Marksman';

// Cold ammunition never primes and detonates a target in the same volley.
export function canShatter(round: { family?: string; effect: Effect; extra?: Effect }) {
  return heavyRound(round.family) && round.effect !== 'frost' && round.extra !== 'frost';
}

export function cold(gun: Gun, forged = false) {
  return gun.effect === 'frost' || (forged && gun.evoEffect === 'frost');
}

// One fracture per chill. Shards don't bypass walls, consume another freeze,
// increment hit accuracy or keep spreading through a crowd.
export function fracture(s: SimState, e: Mob, family?: string) {
  e.frozen = 0;
  e.hp -= 32;
  s.run.shatters = (s.run.shatters ?? 0) + 1;
  for (const next of s.enemies) {
    if (next === e || next.hp <= 0) continue;
    const dx = next.x - e.x,
      dy = next.y - e.y;
    if (dx * dx + dy * dy > shatterRadius ** 2 || !clear(e, next, s.nav.walls)) continue;
    next.impactAngle = Math.atan2(dy, dx);
    next.hp -= 12;
    if (next.hp <= 0) next.finish = { family, color: '#b8f2ff', effect: 'frost' };
    next.hit = 0.11;
  }
}
