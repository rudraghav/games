import type { Mod, SimState } from './sim-model';

/** Numbers an upgrade can turn. All start at 1 and multiply, except the last three, which add. */
interface Dials {
  damage?: number;
  /** Trigger pulls per second. */
  cadence?: number;
  /** Reload time. */
  reload?: number;
  /** Damage you take. */
  taken?: number;
  /** Walking speed. */
  speed?: number;
  /** Health from a pack, rounds from a crate and scrap from an enemy. */
  heal?: number;
  ammo?: number;
  scrap?: number;
  /** Kills needed for the local power. */
  charge?: number;
  /** Health of new enemies. */
  foe?: number;
  /** Radians added to the cone of fire. */
  spread?: number;
  /** Seconds added between dodges. */
  dodge?: number;
  /** Health added to the maximum. */
  health?: number;
}
type Group = 'attack' | 'defence' | 'movement' | 'supply';
interface Upgrade {
  title: string;
  group: Group;
  icon:
    | 'Zap'
    | 'Repeat2'
    | 'Heart'
    | 'Shield'
    | 'ChevronsRight'
    | 'Crosshair'
    | 'Aperture'
    | 'Radar'
    | 'Skull'
    | 'Hammer'
    | 'Coins'
    | 'RotateCcw'
    | 'CircleDot'
    | 'MoveRight'
    | 'Trophy'
    | 'Volume2';
  gain: string;
  cost: string;
  dials?: Dials;
}

/** Kills for one dose of Second wind. Large crowds would otherwise make it the only good pick. */
export const windKills = (swarm: boolean) => (swarm ? 20 : 5);

// Every upgrade gives something up. The ones without a dial for their gain are rules of their own,
// in the file that uses them.
export const MODS: Record<Mod, Upgrade> = {
  cadence: {
    title: 'Hair trigger',
    group: 'attack',
    icon: 'Zap',
    gain: 'Fire 35% faster.',
    cost: 'Shots spread wider.',
    dials: { cadence: 1.35, spread: 0.07 },
  },
  heavy: {
    title: 'Heavy rounds',
    group: 'attack',
    icon: 'Hammer',
    gain: 'Every shot does 40% more damage.',
    cost: 'Fire 10% slower.',
    dials: { damage: 1.4, cadence: 0.9 },
  },
  glass: {
    title: 'Glass cannon',
    group: 'attack',
    icon: 'Crosshair',
    gain: 'Every shot does 65% more damage.',
    cost: 'Every hit on you hurts 30% more.',
    dials: { damage: 1.65, taken: 1.3 },
  },
  overdrive: {
    title: 'Last stand',
    group: 'attack',
    icon: 'Skull',
    gain: '80% more damage at half health or less.',
    cost: '5% less damage above half health.',
  },
  armor: {
    title: 'Plate carrier',
    group: 'defence',
    icon: 'Shield',
    gain: 'Add 60 to your current and maximum health.',
    cost: 'Move 6% slower.',
    dials: { health: 60, speed: 0.94 },
  },
  siphon: {
    title: 'Second wind',
    group: 'defence',
    icon: 'Heart',
    gain: 'Recover 6 health for every 5 kills.',
    cost: 'Health packs heal half as much.',
    dials: { heal: 0.5 },
  },
  bulwark: {
    title: 'Safe landing',
    group: 'defence',
    icon: 'Radar',
    gain: 'Start each round with a five-second shield.',
    cost: '10 less maximum health.',
    dials: { health: -10 },
  },
  thorns: {
    title: 'Hot coat',
    group: 'defence',
    icon: 'Volume2',
    gain: 'Anything that touches you catches fire.',
    cost: 'Your local power needs a quarter more kills.',
    dials: { charge: 1.25 },
  },
  dash: {
    title: 'Quickstep',
    group: 'movement',
    icon: 'ChevronsRight',
    gain: 'Dodge again 1.2 seconds sooner.',
    cost: '10 less maximum health.',
    dials: { dodge: -1.2, health: -10 },
  },
  aftershock: {
    title: 'Cold snap',
    group: 'movement',
    icon: 'Aperture',
    gain: 'Your dodge chills and pushes away nearby enemies.',
    cost: 'Wait half a second longer to dodge again.',
    dials: { dodge: 0.5 },
  },
  boots: {
    title: 'Light boots',
    group: 'movement',
    icon: 'MoveRight',
    gain: 'Move 18% faster.',
    cost: 'Ammo crates give a fifth less.',
    dials: { speed: 1.18, ammo: 0.8 },
  },
  roll: {
    title: 'Reload roll',
    group: 'movement',
    icon: 'RotateCcw',
    gain: 'A dodge reloads your gun at once.',
    cost: 'Normal reloads take 15% longer.',
    dials: { reload: 1.15 },
  },
  reload: {
    title: 'Fast hands',
    group: 'supply',
    icon: 'Repeat2',
    gain: 'Reload 40% faster.',
    cost: 'Ammo crates give a tenth less.',
    dials: { reload: 0.6, ammo: 0.9 },
  },
  reserve: {
    title: 'Scavenger',
    group: 'supply',
    icon: 'CircleDot',
    gain: 'Every third shot is free.',
    cost: 'Enemies drop a third less scrap.',
    dials: { scrap: 0.67 },
  },
  greed: {
    title: 'Salvage',
    group: 'supply',
    icon: 'Coins',
    gain: 'Enemies drop twice the scrap.',
    cost: 'New enemies have 5% more health.',
    dials: { scrap: 2, foe: 1.05 },
  },
  battery: {
    title: 'Overcharge',
    group: 'supply',
    icon: 'Trophy',
    gain: 'Your local power needs half the kills.',
    cost: 'Every shot does 5% less damage.',
    dials: { charge: 0.5, damage: 0.95 },
  },
};

export const gainOf = (id: Mod, swarm: boolean) =>
  id === 'siphon' ? `Recover 6 health for every ${windKills(swarm)} kills.` : MODS[id].gain;

type Run = Pick<SimState, 'run'>;
export function tuned(s: Run, dial: Exclude<keyof Dials, 'spread' | 'dodge' | 'health'>) {
  let value = 1;
  for (const id of s.run.mods) value *= MODS[id].dials?.[dial] ?? 1;
  return value;
}
export function added(s: Run, dial: 'spread' | 'dodge' | 'health') {
  let value = 0;
  for (const id of s.run.mods) value += MODS[id].dials?.[dial] ?? 0;
  return value;
}

/** Three upgrades of different kinds. The same run and round always offer the same three. */
export function offer(s: Pick<SimState, 'run' | 'wave'>): Mod[] {
  let n = (s.run.luck ^ Math.imul(s.wave + 1, 0x9e3779b1)) >>> 0 || 1;
  const pick = <T>(from: T[]) => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return from.splice((n >>> 0) % from.length, 1)[0];
  };
  const groups: Group[] = ['attack', 'defence', 'movement', 'supply'];
  const options: Mod[] = [];
  while (groups.length && options.length < 3) {
    const group = pick(groups);
    const left = (Object.keys(MODS) as Mod[]).filter(
      (id) => MODS[id].group === group && !s.run.mods.includes(id),
    );
    if (left.length) options.push(pick(left));
  }
  return options;
}
