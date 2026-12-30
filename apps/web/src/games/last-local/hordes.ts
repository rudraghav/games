import type { Arena, EnemyKind } from './types';

/**
 * How a horde arrives. Every one asks for a different move:
 * - `column`  all through one gate, heavies in front. Get out of its way, then hit its side.
 * - `pincer`  through two gates that face each other. Leave the line between them.
 * - `flood`   through every gate at once. Find the thin side.
 * - `tide`    three quick waves. Do not spend the whole magazine on the first.
 * - `fast`    runners first, the rest behind them. Turn and fire.
 * - `heavy`   brutes and chargers first. Sidestep, then deal with the crowd.
 * - `behind`  through the gate you just left. Look over your shoulder.
 */
export type Tactic = 'column' | 'pincer' | 'flood' | 'tide' | 'fast' | 'heavy' | 'behind';

export interface Horde {
  /** What this place sends, in order. The first one is the gentlest. */
  sends: [name: string, tactic: Tactic][];
  /** The special enemy you meet here more than anywhere else. */
  local: EnemyKind;
}

const horde = (local: EnemyKind, ...sends: Horde['sends']): Horde => ({ local, sends });

const hordes: Record<string, Horde> = {
  wedding: horde(
    'runner',
    ['The baraat', 'column'],
    ['Drumroll', 'tide'],
    ['Both families', 'pincer'],
  ),
  dubai: horde('charger', ['Sale rush', 'fast'], ['Escalators', 'pincer'], ['Security', 'heavy']),
  bali: horde('spitter', ['Low tide', 'tide'], ['Fishing fleet', 'column'], ['Undertow', 'behind']),
  moon: horde('runner', ['First drop', 'tide'], ['Stage dive', 'fast'], ['Full floor', 'flood']),
  tokyo: horde(
    'runner',
    ['Night shift', 'column'],
    ['Alley cats', 'behind'],
    ['Scramble crossing', 'flood'],
  ),
  paris: horde(
    'brute',
    ['The parade', 'column'],
    ['Left and right bank', 'pincer'],
    ['The guard', 'heavy'],
  ),
  rome: horde('brute', ['The legion', 'column'], ['Lions first', 'fast'], ['Gladiators', 'heavy']),
  london: horde(
    'spitter',
    ['Rush hour', 'tide'],
    ['Out of the fog', 'behind'],
    ['Last orders', 'flood'],
  ),
  venice: horde(
    'spitter',
    ['High water', 'tide'],
    ['Two bridges', 'pincer'],
    ['Masquerade', 'behind'],
  ),
  depot: horde(
    'charger',
    ['Now arriving', 'column'],
    ['Two platforms', 'pincer'],
    ['Freight', 'heavy'],
  ),
  seoul: horde('runner', ['Fan line', 'column'], ['Encore', 'tide'], ['Stage rush', 'fast']),
  miami: horde(
    'charger',
    ['Beach patrol', 'fast'],
    ['Drag race', 'heavy'],
    ['Spring break', 'flood'],
  ),
  cairo: horde('spitter', ['The caravan', 'column'], ['Sandstorm', 'behind'], ['The dig', 'tide']),
  rio: horde('runner', ['First float', 'column'], ['Samba line', 'tide'], ['Carnival', 'flood']),
  manhattan: horde(
    'charger',
    ['Uptown train', 'fast'],
    ['Crosstown', 'pincer'],
    ['Gridlock', 'flood'],
  ),
  santorini: horde(
    'spitter',
    ['Cliff steps', 'column'],
    ['Tailwind', 'behind'],
    ['Harbour tide', 'tide'],
  ),
  jaipur: horde(
    'brute',
    ['Royal escort', 'column'],
    ['Palace gates', 'pincer'],
    ['Elephants', 'heavy'],
  ),
  reykjavik: horde(
    'brute',
    ['The thaw', 'tide'],
    ['Snow blind', 'behind'],
    ['Ice giants', 'heavy'],
  ),
  sydney: horde(
    'spitter',
    ['Ferry landing', 'column'],
    ['Harbour swell', 'tide'],
    ['Bridge climb', 'pincer'],
  ),
  mexico: horde(
    'runner',
    ['Candlelight', 'column'],
    ['Midnight run', 'fast'],
    ['All souls', 'flood'],
  ),
  charminar: horde(
    'charger',
    ['The baraat', 'column'],
    ['Bangle rush', 'fast'],
    ['Four lanes', 'flood'],
  ),
  bangkok: horde('charger', ['Tuk-tuks', 'fast'], ['River taxi', 'tide'], ['Both piers', 'pincer']),
  vegas: horde(
    'runner',
    ['Lucky streak', 'fast'],
    ['Double down', 'pincer'],
    ['High rollers', 'heavy'],
  ),
  antarctica: horde(
    'brute',
    ['Drift line', 'column'],
    ['Whiteout', 'behind'],
    ['The herd', 'heavy'],
  ),
  filmcity: horde('charger', ['Extras', 'column'], ['Stunt team', 'heavy'], ['Take two', 'tide']),
  singapore: horde(
    'spitter',
    ['Night safari', 'fast'],
    ['Monsoon', 'tide'],
    ['Overgrowth', 'flood'],
  ),
  berlin: horde('runner', ['Door queue', 'column'], ['The drop', 'tide'], ['Blackout', 'behind']),
  kyoto: horde(
    'spitter',
    ['Lantern walk', 'column'],
    ['Foxfire', 'behind'],
    ['Temple gates', 'pincer'],
  ),
  yard: horde(
    'brute',
    ['Shift change', 'pincer'],
    ['Night freight', 'heavy'],
    ['Signal down', 'flood'],
  ),
  ward: horde(
    'spitter',
    ['Visiting hours', 'column'],
    ['Code red', 'fast'],
    ['Quarantine', 'flood'],
  ),
  base: horde(
    'charger',
    ['First squad', 'column'],
    ['Flanking fire', 'pincer'],
    ['Armour', 'heavy'],
  ),
  farm: horde(
    'brute',
    ['Harvest line', 'column'],
    ['The stampede', 'fast'],
    ['Out of the corn', 'behind'],
  ),
  hollow: horde(
    'spitter',
    ['Funeral march', 'column'],
    ['The restless', 'behind'],
    ['Every grave', 'flood'],
  ),
};

/** Open Field has its own surprises, because it has no gates. */
export const hordeOf = (a: Arena): Horde | undefined => hordes[a.id];
