import type { Arena, Enemy } from './types';
import { cue, type Mob, type SimState } from './sim-model';
import { spit } from './sim-ballistics';

export const BOSS_RUSH_RANGE = 8.25;
export const BOSS_RUSH_SPEED = 11;
export const BOSS_SHOT_RANGE = 14;

const ring = (n: number, rotation = 0) =>
  Array.from({ length: n }, (_, i) => rotation + (i * 2 * Math.PI) / n);
const fan = (n: number, spacing: number) =>
  Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * spacing);

// Offsets are relative to the facing captured at the start of a tell.
// Recovery is measured from release, including any travel during a rush.
const patterns = {
  // Alternate lanes are deliberately empty. All shots use the same
  // locked angles for the preview and release.
  carillon: { offsets: [...ring(5), ...ring(5, 0.25)], speed: 7, windup: 0.92, recovery: 1.1 },
  stereo: {
    offsets: [-1.2, -1, -0.8, -0.6, 0.6, 0.8, 1, 1.2],
    speed: 8,
    windup: 0.8,
    recovery: 0.8,
  },
  undertow: {
    offsets: [-1.1, -0.9, -0.2, 0, 0.2, 0.9, 1.1],
    speed: 6.4,
    windup: 0.84,
    recovery: 1.1,
  },
  rupture: {
    offsets: [0, 0.24, -0.24, Math.PI / 2, -Math.PI / 2, Math.PI],
    speed: 7.5,
    windup: 0.81,
    recovery: 1,
  },
  needles: { offsets: [-0.45, -0.31, 0.31, 0.45], speed: 11, windup: 0.75, recovery: 0.85 },
  toll: { offsets: ring(8), speed: 6.6, windup: 0.8, recovery: 1.25 },
  echo: { offsets: ring(8, Math.PI / 8), speed: 7.2, windup: 0.7, recovery: 1.15 },
  midnight: { offsets: ring(12), speed: 7.4, windup: 0.82, recovery: 0.95 },
  left: { offsets: [-1.2, -0.9, -0.6, -0.3, 0], speed: 7.2, windup: 0.68, recovery: 1.1 },
  right: { offsets: [0, 0.3, 0.6, 0.9, 1.2], speed: 7.2, windup: 0.68, recovery: 1.1 },
  encore: { offsets: fan(9, 0.29), speed: 7, windup: 0.9, recovery: 1.2 },
  fork: {
    offsets: [-0.77, -0.52, -0.27, 0.27, 0.52, 0.77],
    speed: 5.6,
    windup: 0.8,
    recovery: 1.05,
  },
  trident: { offsets: [-0.5, 0, 0.5], speed: 8, windup: 0.68, recovery: 1.3 },
  tide: {
    offsets: [-1.15, -0.85, -0.55, -0.25, 0.25, 0.55, 0.85, 1.15],
    speed: 5.8,
    windup: 0.75,
    recovery: 0.6,
  },
  rush: { offsets: [0], speed: BOSS_RUSH_SPEED, windup: 0.95, recovery: 1.32 },
  shockwave: { offsets: fan(5, 0.38), speed: 7, windup: 0.72, recovery: 1.8 },
  lance: { offsets: [0], speed: 12.5, windup: 0.66, recovery: 0.85 },
  shards: { offsets: fan(3, 0.21), speed: 10.5, windup: 0.78, recovery: 1.24 },
};
type Pattern = keyof typeof patterns;
type Boss = {
  id: 'bellkeeper' | 'headliner' | 'undertow' | 'breaker' | 'mirage';
  name: string;
  hint: string;
  color: string;
  maps: string[];
  holdDistance: number;
  signature: Pattern;
  counter: string;
  first: Pattern[];
  second: Pattern[];
};

const bosses: Boss[] = [
  {
    id: 'bellkeeper',
    signature: 'carillon',
    counter: 'Double bells · Slip between pairs',
    name: 'Bellkeeper',
    hint: 'Step between the spokes. The second ring turns.',
    color: '#ffba46',
    maps: ['london', 'hollow', 'jaipur', 'paris', 'sydney', 'charminar', 'kyoto'],
    holdDistance: 3.6,
    first: ['toll', 'echo'],
    second: ['midnight', 'echo', 'toll'],
  },
  {
    id: 'headliner',
    signature: 'stereo',
    counter: 'Stereo · Hold the middle',
    name: 'Headliner',
    hint: 'Switch sides after each fan. Take cover for the encore.',
    color: '#ff438a',
    maps: ['moon', 'seoul', 'rio', 'wedding', 'filmcity', 'berlin'],
    holdDistance: 5.8,
    first: ['left', 'right'],
    second: ['encore', 'left', 'right'],
  },
  {
    id: 'undertow',
    signature: 'undertow',
    counter: 'Undertow · Step off centre',
    name: 'Undertow',
    hint: 'Hold the gap, then sidestep the fast centre shot.',
    color: '#33e7cc',
    maps: ['venice', 'farm', 'bali', 'miami', 'santorini', 'bangkok'],
    holdDistance: 5.2,
    first: ['fork', 'trident'],
    second: ['tide', 'trident', 'trident'],
  },
  {
    id: 'breaker',
    signature: 'rupture',
    counter: 'Rupture · Dodge diagonally',
    name: 'Breaker',
    hint: 'Dodge across the rush. Below half health it charges twice.',
    color: '#ff6239',
    maps: ['rome', 'base', 'cairo', 'depot', 'yard', 'mexico', 'antarctica'],
    holdDistance: 0,
    first: ['rush', 'shockwave'],
    second: ['rush', 'rush', 'shockwave'],
  },
  {
    id: 'mirage',
    signature: 'needles',
    counter: 'Needles · Hold the middle',
    name: 'Mirage',
    hint: 'Strafe the fast shots. Save a dodge for the late rush.',
    color: '#a5d7ff',
    maps: ['tokyo', 'ward', 'manhattan', 'reykjavik', 'dubai', 'vegas', 'singapore'],
    holdDistance: 7.4,
    first: ['lance', 'shards'],
    second: ['shards', 'rush', 'lance'],
  },
];

export function bossFor(map: Arena): Boss {
  return bosses.find((b) => b.maps.includes(map.id)) ?? bosses[0];
}

export function bossPhase(enemy: Enemy) {
  return enemy.kind === 'boss' && enemy.hp <= enemy.maxHp / 2 ? 2 : 1;
}

// Each live boss owns its sequence. A phase change can change the next attack,
// never the directions the player has already seen during this windup.
type BossEnemy = Enemy & { pattern?: Pattern; charge?: number };
type BossMob = Mob & BossEnemy & { enraged?: boolean; turn?: number };
function patternFor(map: Arena, e: BossEnemy) {
  return e.pattern ?? bossFor(map)[bossPhase(e) === 2 ? 'second' : 'first'][0];
}

function angles(e: Enemy, pattern: Pattern) {
  return patterns[pattern].offsets.map((a) => a + e.angle);
}

export function bossWarnings(map: Arena, e: Enemy): number[] {
  if (e.kind !== 'boss' || e.hp <= 0 || e.windup <= 0) return [];
  return angles(e, patternFor(map, e));
}

export function bossRushing(map: Arena, e: BossEnemy) {
  return (
    e.kind === 'boss' &&
    e.hp > 0 &&
    ((e.charge ?? 0) > 0 || (e.windup > 0 && patternFor(map, e) === 'rush'))
  );
}

export function checkBossPhase(s: SimState, e: BossMob) {
  if (e.counter === 'pending' ? !e.windup : e.counter && s.time >= e.counter.until)
    e.counter = undefined;
  if (e.enraged || bossPhase(e) === 1) return;
  e.enraged = true;
  e.turn = 0;
  cue(s, 'message', e, 'Boss phase 2');
}

export function windUpBoss(s: SimState, e: BossMob) {
  const boss = bossFor(s.map);
  const loop = e.enraged ? boss.second : boss.first;
  // In dense waves the signature opens phase II. On Classic, allow one
  // pass through the familiar pattern before adding the extra volley.
  const signature = !!e.enraged && !s.tour;
  const index = e.turn ?? 0;
  const first = signature && (s.swarm || s.map.overhead);
  const slot = index - (first ? 1 : 0);
  e.pattern = loop[slot] ?? boss.signature;
  // Lock the opening to the same attack as the warning. A phase transition
  // during windup resets turn, so deciding at release can reward the wrong shot.
  const finisher = slot === loop.length - 1 || e.pattern === boss.signature;
  e.counter = finisher && !s.partner && s.map.id !== 'field' ? 'pending' : undefined;
  e.turn = (index + 1) % (loop.length + Number(signature));
  const attack = patterns[e.pattern];
  e.windup = attack.windup;
  e.special = attack.windup + attack.recovery;
  cue(s, 'message', e, e.pattern === 'rush' ? 'Boss rush' : 'Boss volley');
  if (e.pattern === boss.signature) cue(s, 'message', e, boss.counter);
}

// A wall stops the rush early, earning a longer opening than a sidestep.
export function bossCrash(s: SimState, e: Mob) {
  if (s.partner || s.map.id === 'field' || e.kind !== 'boss') return;
  const duration = 1.1;
  e.special = Math.max(e.special, duration);
  e.counter = { bonus: 75, until: s.time + duration, duration };
}

export function releaseBoss(s: SimState, e: BossMob) {
  const pattern = patternFor(s.map, e);
  if (pattern === 'rush') e.charge = BOSS_RUSH_RANGE / BOSS_RUSH_SPEED;
  else {
    spit(s, e, angles(e, pattern), patterns[pattern].speed);
    if (e.counter === 'pending') {
      const duration = Math.min(0.85, patterns[pattern].recovery);
      e.counter = { bonus: 45, until: s.time + duration, duration };
    }
  }
}
