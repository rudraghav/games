// The state of one game, its tuning numbers, and the events a step reports.
import { ENTRIES, type Entry, type EntryId, type FloorPoint, type Vec3 } from './room';

export const GUN = {
  mag: 24,
  reserve: 96,
  /** Seconds between shots. */
  gap: 0.145,
  damage: 34,
  /** Damage multipliers by body part. */
  head: 3.2,
  legs: 0.6,
  /** Seconds to reload. */
  reload: 2.1,
  /** Zombies one round can pass into. */
  pierce: 2,
};

export const RULES = {
  /** Seconds of rest before the first wave, and between later ones. */
  first: 6,
  rest: 15,
  /** Seconds between boards torn from one entry. */
  board: 1.2,
  /** Seconds of holding the use key per board. */
  repair: 0.75,
  ammoCost: 180,
  /** Seconds without being hurt before healing starts. */
  heal: 5,
  walk: 3.6,
  sprint: 5.4,
  /** Seconds of sprint in a full breath. */
  sprintFor: 4,
  /** How close a zombie gets before it lunges. */
  reach: 1.02,
};

/** Eye height, where shots start. */
export const EYE = 1.6;

export type Input = {
  yaw: number;
  pitch: number;
  /** Right and forward, each from -1 to 1. */
  mx?: number;
  mz?: number;
  sprint?: boolean;
  ads?: boolean;
  fire?: boolean;
  reload?: boolean;
  use?: boolean;
};

export type Part = 'head' | 'body' | 'legs';

export type ZombieState = 'approach' | 'break' | 'climb' | 'hunt' | 'attack' | 'stagger' | 'dead';

export type Zombie = {
  id: number;
  /** Which of the four figures it wears. */
  kind: number;
  size: number;
  x: number;
  z: number;
  y: number;
  yaw: number;
  hp: number;
  max: number;
  state: ZombieState;
  /** Seconds in the current state. */
  t: number;
  speed: number;
  entry: EntryId;
  /** Index into the lanes of its entry. */
  lane: number;
  /** Metres walked, which drives the gait. */
  walk: number;
  /** Current speed over the ground. */
  moving: number;
  /** Recent damage, which fades; enough of it staggers. */
  pain: number;
  /** Total damage to the legs; enough of it makes a crawler. */
  legs: number;
  /** 1 when just hit, fading to 0. */
  flinch: number;
  crawl: boolean;
  headless: boolean;
  /** Seconds to the next groan. */
  groanT: number;
  flinchPart?: Part;
  /** Game time of the last blow at the boards. */
  swing?: number;
  /** Progress over the sill, 0 to 1. */
  climb?: number;
  /** Whether the current lunge has already been resolved. */
  landed?: boolean;
  /** Direction of the shot that staggered it. */
  push?: FloorPoint;
  /** State it died in, and the direction of the shot that killed it. */
  from?: ZombieState;
  fall?: FloorPoint;
};

export type Player = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  hp: number;
  /** Game time of the last wound. */
  hurtAt: number;
  /** Breath left for sprinting, 0 to 1. */
  stam: number;
  /** Out of breath: no sprint until it has partly recovered. */
  winded: boolean;
  sprinting: boolean;
  /** Speed as a share of walking speed. */
  moving: number;
  mag: number;
  reserve: number;
  /** Seconds of reload left; 0 when not reloading. */
  reload: number;
  /** Seconds until the next shot. */
  cool: number;
  ads: boolean;
  cash: number;
  /** Seconds left in a zombie's grip. */
  held: number;
  /** Seconds the use key has been held on the current offer. */
  useT: number;
  fireWas: boolean;
};

/** An entry with its boards in the current game. */
export type GameEntry = Entry & {
  boards: number;
  /** Seconds until another board can be torn off. */
  hitT: number;
};

export type GameEvent =
  | { type: 'shot'; end: Vec3; wall: boolean; dir: Vec3 }
  | { type: 'hit'; id: number; part: Part; at: Vec3; dir: Vec3 }
  | { type: 'kill'; id: number; part: Part; at: Vec3; dir: Vec3 }
  | { type: 'legs'; id: number; at: Vec3 }
  | { type: 'loaded' }
  | { type: 'reload' }
  | { type: 'dry' }
  | { type: 'spawn'; id: number }
  | { type: 'groan'; id: number }
  | { type: 'lunge'; id: number }
  | { type: 'miss'; id: number }
  | { type: 'hurt'; from: FloorPoint; grab: boolean }
  | { type: 'board'; entry: EntryId; left: number; at: FloorPoint }
  | { type: 'repair'; entry: EntryId; left: number }
  | { type: 'ammo' }
  | { type: 'wave'; wave: number }
  | { type: 'cleared'; wave: number }
  | { type: 'over' };

export type Game = {
  seed: number;
  /** Most zombies alive at once. */
  cap: number;
  time: number;
  over: boolean;
  wave: number;
  phase: 'rest' | 'fight';
  /** Seconds of rest left. */
  timer: number;
  toSpawn: number;
  /** Seconds to the next spawn. */
  spawnT: number;
  /** Seconds left of the let-up in spawning, given once a wave to a badly hurt player. */
  mercy: number;
  mercyUsed: boolean;
  nextId: number;
  kills: number;
  heads: number;
  /** What happened in the latest step. */
  events: GameEvent[];
  zombies: Zombie[];
  entries: GameEntry[];
  /** Steps to the player from every floor cell, and seconds until it is refreshed. */
  field: Float32Array | null;
  fieldT: number;
  /** The player. */
  p: Player;
};

export type GameOptions = { seed?: number; cap?: number };

export function createGame({ seed = 7, cap = 24 }: GameOptions = {}): Game {
  return {
    seed,
    cap,
    time: 0,
    over: false,
    wave: 0,
    phase: 'rest',
    timer: RULES.first,
    toSpawn: 0,
    spawnT: 0,
    mercy: 0,
    mercyUsed: false,
    nextId: 1,
    kills: 0,
    heads: 0,
    events: [],
    zombies: [],
    entries: ENTRIES.map((entry) => ({ ...entry, boards: entry.full, hitT: 0 })),
    field: null,
    fieldT: 0,
    p: {
      x: 0.2,
      z: -0.3,
      vx: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      hp: 100,
      hurtAt: -99,
      stam: 1,
      winded: false,
      sprinting: false,
      moving: 0,
      mag: GUN.mag,
      reserve: GUN.reserve,
      reload: 0,
      cool: 0,
      ads: false,
      cash: 100,
      held: 0,
      useT: 0,
      fireWas: false,
    },
  };
}

export function emit(game: Game, event: GameEvent) {
  game.events.push(event);
}

/** The next number from 0 to 1 in this game's own repeatable sequence. */
export function random(game: Game) {
  game.seed = (game.seed * 48271) % 2147483647;
  return game.seed / 2147483647;
}

export const randomBetween = (game: Game, min: number, max: number) =>
  min + (max - min) * random(game);
