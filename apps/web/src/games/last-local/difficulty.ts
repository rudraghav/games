import type { Mob, SimState } from './sim-model';
import type { EnemyKind } from './types';

/**
 * What each mode asks of you, in one place. Classic is where you learn, Swarm is the busy
 * middle and Siege is the hardest. `scripts/last-local/balance.mjs` measures the result: run it
 * after changing a number here.
 */
interface Pace {
  /** Health an enemy gains each round, as a share of its first-round health. */
  growth: number;
  /** Share of an enemy's full bite that one attacker deals. */
  bite: number;
  /** Extra share for each further attacker touching you, up to `PRESS` of them. */
  crowd: number;
  /** Seconds before you can be hurt again. */
  grace: number;
  /** Damage of one spitter's shot, and of one boss shot. */
  spit: number;
  volley: number;
  /** Boss health, against the original. */
  boss: number;
  /** Chance that a Swarm enemy shoots or charges, and how much that grows each round. */
  special: number;
  rising: number;
}

const paces = {
  classic: {
    growth: 0.025,
    bite: 0.45,
    crowd: 0,
    grace: 1.3,
    spit: 4,
    volley: 4,
    boss: 1,
    special: 0,
    rising: 0,
  },
  swarm: {
    growth: 0.13,
    bite: 0.65,
    crowd: 0.14,
    grace: 0.62,
    spit: 7,
    volley: 8,
    boss: 2.6,
    special: 0.1,
    rising: 0.022,
  },
  siege: {
    growth: 0.12,
    bite: 0.75,
    crowd: 0.14,
    grace: 0.58,
    spit: 7,
    volley: 8,
    boss: 2,
    special: 0,
    rising: 0,
  },
} satisfies Record<string, Pace>;

// Open Field has no bosses, upgrades or healing, and its three horde sizes were already in order.
const field = {
  few: { ...paces.classic, growth: 0.085, bite: 1, grace: 0.68, spit: 13 },
  many: { ...paces.swarm, growth: 0.055, bite: 0.5, crowd: 0, grace: 0.68, spit: 7 },
  // A map with walls also has a shop, a forge, a power and first aid, so its crowd toughens faster.
  gated: { ...paces.swarm, growth: 0.1, bite: 0.55, crowd: 0.03, grace: 0.66, spit: 7 },
  gatedFew: { ...paces.classic, growth: 0.05, bite: 0.4, grace: 0.8 },
} satisfies Record<string, Pace>;

const PRESS = 5;
/** Rounds until a crowd bites at full strength. The first ones leave time to learn the controls. */
const WARM_UP = 5;

export function pace(s: Pick<SimState, 'swarm' | 'siege' | 'map' | 'score'>): Pace {
  // A score run never pauses, so its bites stay small. Classic already gets a thinner crowd.
  if (s.map.id === 'field') return s.swarm || s.score ? field.many : field.few;
  if (s.score) return s.swarm ? field.gated : field.gatedFew;
  return s.siege ? paces.siege : s.swarm ? paces.swarm : paces.classic;
}

/**
 * Three or four players bring more guns than the waves were made for, so enemies get tougher.
 * With these numbers scripted teams of two, three and four last about as many rounds.
 */
const toughness = [1, 1, 1.6, 2.6];
export const teamToughness = (s: Pick<SimState, 'team'>) => toughness[s.team?.length ?? 0];

/** Contact damage. Alone, an enemy nips. Surrounded, you lose health fast, so keep a way out. */
export function bite(s: SimState, e: Mob, full: number, p = s.player) {
  const { bite: alone, crowd } = pace(s);
  if (e.kind === 'boss') return s.swarm ? full : Math.ceil(full * alone);
  let near = 0;
  if (crowd)
    for (const other of s.enemies) {
      if (other === e || other.hp <= 0) continue;
      const reach = p.radius + other.radius + 0.35;
      if ((other.x - p.x) ** 2 + (other.y - p.y) ** 2 < reach * reach && ++near === PRESS) break;
    }
  const strength = crowd ? 0.05 + 0.95 * Math.min(1, s.wave / WARM_UP) : 1;
  return Math.ceil(full * (alone + crowd * near) * strength);
}

/** The special enemy for this roll in Swarm, or undefined for a walker or runner. */
export function swarmSpecial(s: SimState, n: number): EnemyKind | undefined {
  if (s.wave < 2) return;
  const { special, rising } = pace(s);
  const share = Math.min(0.16, special + rising * (s.wave - 1));
  if (n >= share) return;
  const slot = n / share;
  if (slot < 0.2) return s.wave >= 4 ? 'brute' : undefined;
  if (slot < 0.6) return s.wave >= 3 ? 'spitter' : undefined;
  return 'charger';
}
