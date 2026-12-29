import type { EnemyKind, Gun, Player } from './types';

/**
 * What each weapon family is for. A family beats some enemy types, is poor against others and has
 * one habit of its own, so a second gun is worth carrying.
 * `scripts/last-local/weapons.mjs --check` measures it: run it after changing a number here.
 */
interface Job {
  title: string;
  /** The habit, in the player's words. */
  habit: string;
  best: EnemyKind[];
  weak: EnemyKind[];
  /** Damage against the best types. The weak ones take `POOR`. */
  strength?: number;
  /** Damage against everything. */
  power?: number;
  /** Damage by distance: full strength up close, or from far away. */
  reach?: 'near' | 'far';
  /** Walking speed with the gun in hand, and while it fires. */
  carry?: number;
  brace?: number;
  /** Share of the normal time until the next dodge. */
  dodge?: number;
  /** Fire rate gained by holding the trigger. */
  spin?: number;
  /** Seconds a chill lasts. */
  chill?: number;
  /** How many enemies one electric hit jumps to. */
  leaps?: number;
  /** Extra width of the projectile, in world units. It also passes through the first enemy. */
  bulk?: number;
  /** Damage gained for each hit in a row on one enemy, up to ten. */
  focus?: number;
  /** Damage of every fifth trigger pull. */
  fifth?: number;
  /** Blast damage lost for each world unit from the centre. */
  falloff?: number;
  /** Share of a gravity shell's damage done to everything it pulls in. */
  crush?: number;
  /** A hit cancels an enemy's warning or rush. */
  stops?: boolean;
  /** An enemy that dies burning sets its neighbours alight. */
  spreads?: boolean;
}

const POOR = 0.72;
const NEAR = 3;
const FAR = 9;

export const jobs: Record<string, Job> = {
  Rifle: {
    title: 'All-rounder',
    habit: 'No weak spot. A safe first gun.',
    best: [],
    weak: [],
  },
  SMG: {
    title: 'Run and gun',
    habit: 'You move faster with it.',
    best: ['runner'],
    weak: ['brute', 'boss'],
    strength: 1.5,
    carry: 1.12,
  },
  Shotgun: {
    title: 'Point blank',
    habit: 'Hits hardest within three steps.',
    best: ['charger', 'brute'],
    weak: ['spitter'],
    strength: 1.25,
    reach: 'near',
  },
  Marksman: {
    title: 'Long shot',
    habit: 'Hits harder the further away the enemy is.',
    best: ['spitter'],
    weak: ['walker', 'runner'],
    reach: 'far',
  },
  LMG: {
    title: 'Hold the line',
    habit: 'Fires faster the longer you hold the trigger. You walk slower.',
    best: ['walker'],
    weak: ['spitter'],
    strength: 1.1,
    spin: 0.45,
    brace: 0.8,
  },
  Revolver: {
    title: 'Rush stopper',
    habit: 'A hit stops a charge.',
    best: ['charger'],
    weak: ['runner'],
    strength: 1.5,
    stops: true,
  },
  Launcher: {
    title: 'Crowd breaker',
    habit: 'The blast keeps its force to the edge.',
    best: ['walker'],
    weak: ['boss', 'spitter'],
    falloff: 0.06,
    crush: 0.1,
  },
  Arc: {
    title: 'Chain lightning',
    habit: 'Each hit jumps to three more enemies.',
    best: ['walker', 'runner'],
    weak: ['brute', 'boss'],
    strength: 1,
    leaps: 3,
  },
  Frost: {
    title: 'Crowd control',
    habit: 'Enemies stay slow twice as long.',
    best: [],
    weak: ['boss'],
    power: 1.2,
    chill: 2.6,
  },
  Flame: {
    title: 'Wildfire',
    habit: 'An enemy that dies burning lights the next one.',
    best: ['walker'],
    weak: ['spitter'],
    spreads: true,
  },
  Rail: {
    title: 'Armour breaker',
    habit: 'Goes through plates and shields.',
    best: ['brute', 'boss'],
    weak: ['walker', 'runner'],
  },
  Scatter: {
    title: 'Wide sweep',
    habit: 'Covers the whole width of a lane.',
    best: ['walker', 'runner'],
    weak: ['brute'],
    strength: 1.6,
  },
  Pistol: {
    title: 'Light and quick',
    habit: 'You can dodge again sooner.',
    best: ['charger'],
    weak: ['brute'],
    strength: 1.6,
    dodge: 0.7,
    carry: 1.06,
  },
  Laser: {
    title: 'Boss melter',
    habit: 'Each hit in a row on one enemy hurts more.',
    best: ['boss'],
    weak: ['walker'],
    strength: 1,
    focus: 0.05,
  },
  Ray: {
    title: 'Hard to miss',
    habit: 'Big, slow orbs that pass through the first enemy.',
    best: ['runner'],
    weak: ['spitter'],
    bulk: 0.34,
  },
  Oddity: {
    title: 'Wild card',
    habit: 'Every fifth shot hits three times as hard.',
    best: [],
    weak: [],
    fifth: 3,
  },
};

const plain: Job = jobs.Rifle;
export const jobOf = (family?: string) => (family && jobs[family]) || plain;

/** Damage multiplier for one hit. `gap` is the distance between you and the enemy. */
export function suited(family: string | undefined, kind: EnemyKind, gap: number) {
  const job = jobOf(family);
  let power = job.power ?? 1;
  if (job.best.includes(kind)) power *= job.strength ?? 1.35;
  else if (job.weak.includes(kind)) power *= POOR;
  if (job.reach === 'near') power *= gap <= NEAR ? 1.5 : Math.max(0.8, 1.5 - 0.18 * (gap - NEAR));
  if (job.reach === 'far') power *= Math.min(1.5, Math.max(0.7, 0.7 + (0.6 * gap) / FAR));
  return power;
}

/** The gun in hand decides how fast you walk and how soon you can dodge. */
export function handling(p: Player, firing: boolean) {
  const gun: Gun = (p.sidearm || !p.primary ? p.backup : p.primary).gun;
  const job = jobOf(gun.family);
  return { walk: firing ? (job.brace ?? job.carry ?? 1) : (job.carry ?? 1), dodge: job.dodge ?? 1 };
}
