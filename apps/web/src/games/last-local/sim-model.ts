import { pace as modePace } from './difficulty';
import type { Cue, Effect, Enemy, Gun, Player, Point, Shot, Slot, State } from './types';
import type { EliteKind } from './elites';
import type { Navigation } from './sim-geometry';
import { scoreHurt, type ScoreRun } from './score-run';
import type { Streets } from './street-push';
import { tuned } from './upgrades';

export type Mod =
  | 'dash'
  | 'reload'
  | 'siphon'
  | 'armor'
  | 'cadence'
  | 'reserve'
  | 'aftershock'
  | 'bulwark'
  | 'overdrive'
  | 'heavy'
  | 'glass'
  | 'thorns'
  | 'boots'
  | 'roll'
  | 'greed'
  | 'battery';
export type Mob = Enemy & {
  speed: number;
  special: number;
  charge: number;
  impulseX: number;
  impulseY: number;
  burnDps: number;
  elite?: EliteKind;
  champion?: boolean;
  secondSalvo?: boolean;
  wing?: -1 | 1;
  strain?: 'crawler' | 'sprinter' | 'armored';
  plate?: number;
  impactAngle?: number;
  // Set only by lethal damage. Never retain a live projectile or gun slot.
  finish?: { family?: string; color: string; effect: Effect };
  flank?: -1 | 1;
  mark?: Point;
  ralliedUntil?: number;
  gravityUntil?: number;
  // Laser hits in a row, and a Flame gun's fire that will spread.
  streak?: number;
  streakUntil?: number;
  wildfire?: boolean;
  gravityVolley?: number;
};
export type Bullet = Shot & {
  owner?: number;
  volley?: number;
  family?: string;
  extra: Effect;
  damage: number;
  range: number;
  hitId: number;
  bounce: boolean;
  delay: number;
};
export type SimState = Omit<State, 'shots' | 'enemies'> & {
  /** Everyone else in a co-op run. Missing in solo play, and empty when they have all left. */
  team?: Player[];
  doors?: (Point & { hp: number; repair: number })[];
  swarm: boolean;
  siege: boolean;
  /** Full 3D run on a street map: rounds come through the gates in pushes. */
  streets?: Streets;
  /** Solo Open Field played for a top score. Challenges and co-op keep their rounds. */
  score?: ScoreRun;
  tour?: { origin: string; stage: number; elapsed: number; modern?: boolean };
  stragglerTime: number;
  fieldTrail?: { distance: number; drops: number };
  fieldBrutes?: number;
  promoted?: number;
  supplyCache?: Point & { wave: number; opened: boolean };
  special: { usedAt: number; spent: number; x: number; y: number; aim: number };
  crowd?: { heads: Int16Array; next: Int16Array };
  seed: number;
  run: {
    mods: Mod[];
    /** Decides which upgrades this run offers. */
    luck: number;
    lastDecision: number;
    extracted: boolean;
    lastKillAt: number;
    streak: number;
    bestStreak: number;
    forged: number;
    bosses: number;
    elites?: number;
    quickLoads?: number;
    shatters?: number;
    collapses?: number;
    volleys: number;
    hits: number;
  };
  nextId: number;
  nav: Navigation;
  shots: Bullet[];
  enemies: Mob[];
  toSpawn: number;
  untilSpawn: number;
  portal: number;
  forgeGuests: number;
  gunBag: Record<number, Slot>;
};

/** The player who fired this shot or caused this effect. */
export const operatorOf = (s: Pick<SimState, 'player' | 'team'>, owner?: number) =>
  s.team?.find((p) => p.id === owner) ?? s.player;

export function random(s: SimState) {
  let n = s.seed;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  s.seed = n >>> 0;
  return s.seed / 4294967296;
}
export function cue(
  s: SimState,
  type: Cue['type'],
  at: Point | Mob,
  text?: string,
  color?: string,
  to?: Point,
) {
  const event: Cue = { type, x: at.x, y: at.y, text, color, to: to && { x: to.x, y: to.y } };
  if (
    s.team &&
    (type === 'shot' ||
      type === 'reload' ||
      type === 'pickup' ||
      type === 'dash' ||
      type === 'hurt')
  ) {
    event.owner = (s.team.find((p) => p === at) ?? s.player).id;
  }
  if (type === 'kill' && 'kind' in at) {
    const { angle, radius, kind, id, strain, plate, impactAngle, finish } = at;
    if (finish?.family) event.family = finish.family;
    event.fallen = { angle, radius, kind, id, strain, plate, impactAngle, finish };
  }
  s.cues.push(event);
  return event;
}
export function loadGun(gun: Gun): Slot {
  return { gun, upgraded: false, ammo: gun.mag, reserve: gun.reserve };
}
export function held(s: SimState): Slot {
  const p = s.player;
  return p.sidearm || !p.primary ? p.backup : p.primary;
}
export function hurt(s: SimState, damage: number, p = s.player, source?: Point) {
  if (p.invulnerable > 0 || p.hp <= 0) return;
  damage = Math.round(damage * tuned(s, 'taken'));
  p.hp = Math.max(0, p.hp - damage);
  p.hit = 0.21;
  p.impactAngle =
    source && (source.x !== p.x || source.y !== p.y)
      ? Math.atan2(p.y - source.y, p.x - source.x)
      : undefined;
  p.invulnerable = modePace(s).grace;
  if (s.score) scoreHurt(s.score);
  cue(s, 'hurt', p, '−' + damage, '#ff654a', source);
}
export function perk(s: SimState, kind: State['map']['perkKind']) {
  return s.player.perk && s.map.perkKind === kind;
}
