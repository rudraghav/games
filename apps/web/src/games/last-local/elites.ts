import { clear, distance } from './sim-geometry';
import { cue, hurt, type Mob, type SimState } from './sim-model';
import type { Arena, EliteKind } from './types';

export type { EliteKind } from './types';
export const elites = {
  mortar: {
    kind: 'mortar',
    name: 'Mortar',
    hint: 'Step out of the red target before it fills.',
    color: '#ff805e',
    windup: 1.25,
    reach: 9,
  },
  guard: {
    kind: 'guard',
    name: 'Guard',
    hint: 'Flank the blue shield or shoot through it with piercing rounds.',
    color: '#72cfff',
    windup: 1.7,
    reach: 6.5,
  },
  caller: {
    kind: 'caller',
    name: 'Caller',
    hint: 'Take out the horn before it speeds up nearby enemies.',
    color: '#ffcc67',
    windup: 1,
    reach: 8,
  },
} as const;

// Locals match the terrain. Guard the narrow bridges and shop aisles,
// bombard the open squares and rally crowds on the dance floors.
const locals: Record<string, EliteKind> = {
  wedding: 'caller',
  dubai: 'guard',
  bali: 'mortar',
  moon: 'caller',
  tokyo: 'guard',
  paris: 'mortar',
  rome: 'guard',
  london: 'mortar',
  venice: 'guard',
  ward: 'caller',
  base: 'mortar',
  farm: 'guard',
  hollow: 'caller',
  yard: 'guard',
  depot: 'guard',
  seoul: 'caller',
  miami: 'mortar',
  cairo: 'mortar',
  rio: 'caller',
  manhattan: 'guard',
  santorini: 'mortar',
  jaipur: 'caller',
  reykjavik: 'mortar',
  sydney: 'caller',
  mexico: 'caller',
  charminar: 'mortar',
  bangkok: 'guard',
  vegas: 'caller',
  antarctica: 'mortar',
  filmcity: 'guard',
  singapore: 'caller',
  berlin: 'caller',
  kyoto: 'guard',
};
export function eliteFor(map: Arena) {
  return elites[locals[map.id]];
}

// Promote walkers in place. Skip scripted enemies and forge guests, use
// spawn order instead of a random draw, and leave every wave total intact.
export function promote(s: SimState, e: Mob, size: number) {
  const quota = (s.siege ? 3 : s.swarm ? 2 : 1) + (s.wave >= 5 ? 1 : 0) + (s.wave >= 10 ? 1 : 0);
  const count = s.promoted ?? 0;
  if (count >= quota || size - s.toSpawn < Math.floor((size * count) / quota)) return;
  e.elite = eliteFor(s.map).kind;
  e.maxHp = e.hp = Math.round(e.hp * (s.swarm ? 2.5 : 1.7));
  // A single marked leader takes one normal elite slot. Keep the tour's
  // curated three-stop difficulty and the field's no-specials rule intact.
  if (!s.tour && count === 0 && s.wave % 5 === 3) {
    e.champion = true;
    e.maxHp = e.hp = 2 * e.hp;
    const warnings = {
      caller: 'Bandmaster · Break the pincer',
      mortar: 'Gunner · Dodge two marks',
      guard: 'Warden · Flank the moving shield',
    };
    cue(s, 'message', e, warnings[e.elite]);
  }
  s.promoted = count + 1;
}

export const mortarRadius = 2.15;
export const rallyRadius = 4.5;

function rally(s: SimState, caller: Mob) {
  let count = 0;
  // Scan only at release. Boss rushes and other special attacks retain
  // their telegraphed speed, even in a packed Siege formation.
  for (const ally of s.enemies) {
    if (
      ally.elite ||
      (ally.kind !== 'walker' && ally.kind !== 'runner') ||
      ally.hp <= 0 ||
      ally.frozen > 0 ||
      distance(ally, caller) > rallyRadius ||
      !clear(ally, caller, s.nav.walls)
    )
      continue;
    ally.ralliedUntil = s.time + 1.8;
    if (caller.champion && !ally.strain) ally.wing = count % 2 === 0 ? -1 : 1;
    cue(s, 'link', caller, undefined, elites.caller.color, ally);
    if (++count === 5) break;
  }
}

// Return true while the elite is committed to a fixed facing / target.
export function holdForElite(s: SimState, e: Mob, dt: number, range: number, blinded: boolean) {
  if (!e.elite) return false;
  if (blinded || e.frozen > 0) {
    e.windup = 0;
    e.secondSalvo = false;
    e.mark = undefined;
    return false;
  }
  const spec = elites[e.elite];
  const p = s.player;
  if (e.windup <= 0) {
    if (
      e.special > 0 ||
      range < 1.65 ||
      range > spec.reach ||
      (e.elite === 'caller' && s.enemies.length === 1) ||
      !clear(e, p, s.nav.walls)
    )
      return false;
    e.angle = Math.atan2(p.y - e.y, p.x - e.x);
    if (e.elite === 'mortar') e.mark = { x: p.x, y: p.y };
    e.windup = spec.windup;
    e.special = spec.windup + 2.8;
    s.cues.push({ type: 'message', signal: e.elite, x: e.x, y: e.y });
    return true;
  }

  e.windup = Math.max(0, e.windup - dt);
  if (e.windup > 0) return true;
  if (e.mark) {
    cue(s, 'blast', e.mark, undefined, spec.color);
    if (distance(p, e.mark) <= mortarRadius && clear(p, e.mark, s.nav.walls))
      hurt(s, s.swarm ? 9 : 14);
    // A second shell has its own full warning at the new location. Breaking
    // sight or freezing the gunner prevents the follow-up entirely.
    if (e.champion && !e.secondSalvo && range <= spec.reach && clear(e, p, s.nav.walls)) {
      e.secondSalvo = true;
      e.mark = { x: p.x, y: p.y };
      e.windup = spec.windup;
      e.special = spec.windup + 2.8;
      s.cues.push({ type: 'message', signal: e.elite, x: e.x, y: e.y });
      return true;
    }
    e.secondSalvo = false;
    e.mark = undefined;
  } else if (e.elite === 'caller') rally(s, e);
  return true;
}
