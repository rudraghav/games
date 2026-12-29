import type { Blast } from './blast';
import type { Mob } from './sim-model';

// All positions on the ground use x -> world X, y -> world Z. Rects are centred.
// Time is measured in seconds and headings in radians from +X towards +Z.
export type Point = { x: number; y: number };
export type Rect = Point & { w: number; h: number };
export type Block = Rect & { prop: 0 | 1 | 2 };
export type Hazard = Rect & {
  kind: 'shock' | 'burn' | 'frost' | 'push' | 'heal' | 'haste' | 'blast' | 'slow' | 'lure' | 'fog';
  period: number;
  duration: number;
  offset: number;
};
export type Arena = {
  overhead?: boolean;
  /** In 3D, the low street camera and hordes that come through the gates. */
  street?: boolean;
  id: string;
  name: string;
  location: string;
  description: string;
  accent: string;
  floor: string;
  trim: string;
  blocks: Block[];
  spawn: Point;
  portals: Point[];
  press: Point;
  shop: Point;
  gate: Rect;
  eventName: string;
  eventHint: string;
  hazards: Hazard[];
  perk: string;
  perkKind: 'speed' | 'health' | 'reload' | 'damage';
};
export type Effect =
  | 'plain'
  | 'pierce'
  | 'chain'
  | 'burn'
  | 'frost'
  | 'splash'
  | 'shove'
  | 'split'
  | 'seek'
  | 'bounce'
  | 'drain'
  | 'vortex'
  | 'reap'
  | 'nova'
  | 'burst';
export type Gun = {
  id: string;
  name: string;
  family: string;
  color: string;
  damage: number;
  rate: number;
  speed: number;
  range: number;
  mag: number;
  reserve: number;
  reload: number;
  pellets: number;
  spread: number;
  effect: Effect;
  evo: string;
  evoEffect: Effect;
  description: string;
  upgrade: string;
};
export type Body = Point & {
  id: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  hit: number; // seconds left in hit flash
};
export type EnemyKind = 'walker' | 'runner' | 'brute' | 'charger' | 'spitter' | 'boss';
export type Enemy = Body & {
  kind: EnemyKind;
  // A windup commits the attack. Only its release can expose the boss.
  counter?: 'pending' | { bonus: 45 | 75; until: number; duration: number };
  windup: number;
  frozen: number;
  burn: number;
  shoulder?: 'ready' | 'recover';
};
export type Slot = { primed?: boolean; gun: Gun; upgraded: boolean; ammo: number; reserve: number };
export type Player = Body & {
  impactAngle?: number;
  lastShotAt?: number;
  lastShotGun?: string;
  dashTime: number;
  dashPeriod: number;
  dashCooldown: number;
  dashAngle: number;
  primary: Slot | null;
  // Solo only. Each distinct primary keeps its magazine, reserve and forge state.
  stowed?: Slot[];
  autoGuns?: boolean;
  autoAmmo?: boolean;
  backup: Slot;
  sidearm: boolean;
  cooldown: number;
  spin?: number; // 0 to 1, how far a machine gun has wound up
  reload: number;
  reloadTotal?: number;
  reloadTried?: boolean;
  scrap: number;
  perk: boolean;
  invulnerable: number;
  /** Co-op only. How far a teammate has got with helping this player up, 0 to 1. */
  revive?: number;
  /** Co-op only. Shown above a teammate. Set on this screen, never sent between players. */
  name?: string;
};
export type Pickup = Point & {
  id: number;
  kind: 'ammo' | 'health' | 'gun' | 'shield' | 'scrap';
  gun?: Gun;
  ttl: number;
};
export type Shot = Point & {
  vx: number;
  vy: number;
  color: string;
  hostile: boolean;
  effect: Effect;
};
export type EliteKind = 'mortar' | 'guard' | 'caller';
export type Contact = 'plate' | 'breach' | 'guard' | 'ice' | 'cache' | 'ricochet';
export type Cue = Point & {
  blast?: Blast;
  collapsed?: number;
  contact?: Contact;
  angle?: number;
  family?: string;
  owner?: number;
  fallen?: Pick<
    Mob,
    'angle' | 'radius' | 'kind' | 'id' | 'strain' | 'plate' | 'impactAngle' | 'finish'
  >;
  signal?: EliteKind | 'contract' | 'quick';
  /** News about the team itself, which no other message may cover. Only for this screen. */
  team?: true;
  type:
    | 'dash'
    | 'mod'
    | 'extract'
    | 'shot'
    | 'hit'
    | 'kill'
    | 'blast'
    | 'pickup'
    | 'link'
    | 'wave'
    | 'hurt'
    | 'reload'
    | 'upgrade'
    | 'buy'
    | 'message'
    | 'over';
  to?: Point;
  color?: string;
  text?: string;
};
export type Input = {
  cycle?: -1 | 1;
  special?: boolean;
  dash?: boolean;
  dashAngle?: number;
  pressed?: boolean;
  assist?: boolean;
  mx: number;
  my: number;
  ax: number;
  ay: number;
  fire: boolean;
  interact: boolean;
  swap: boolean;
  reload: boolean;
};
export type State = {
  map: Arena;
  player: Player;
  enemies: Enemy[];
  shots: Shot[];
  pickups: Pickup[];
  time: number;
  wave: number;
  kills: number;
  remaining: number;
  intermission: number;
  over: boolean;
  gateOpen: boolean;
  forging: Slot | null;
  forgeTime: number;
  cues: Cue[];
};
