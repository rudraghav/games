import type { Anchor, Point } from './layout';

/**
 * Magnetic seats and places. Near a cushion, a diwan spot or a standing spot, moving slowly or
 * stopping draws you onto it with an eased pull and turns you to face the table. Pushing away
 * for a moment lets go. The release radius is larger than the capture radius, and the anchor
 * you just left cannot catch you again until you are past it, so nothing jitters at the edge.
 *
 * One person per anchor, decided by every browser alike from presence: the earlier claim
 * (`since`, the claimer's clock in Unix milliseconds; ties by id) keeps it, and the other
 * slides to the nearest free anchor. Sitting never joins a room.
 */

export const CAPTURE_RADIUS = 1.2;
export const RELEASE_RADIUS = 1.7;
/** Slower than this (units a second) counts as "moving slowly" for a capture. */
export const CAPTURE_SPEED = 1.1;
/** Input stronger than this, held for `RELEASE_MS`, lets go. */
export const RELEASE_PUSH = 0.35;
export const RELEASE_MS = 150;
/** The pull closes this fraction of the gap each second, exponentially. */
export const PULL_RATE = 7;
const ARRIVED = 0.04;
/** Walking past an open seat at a listed table slowly bends your path toward it a little. */
export const PASS_RADIUS = 1.9;
export const PASS_SPEED = 2.2;
const PASS_STRENGTH = 0.28;

export interface Claim {
  id: string;
  anchor: string;
  since: number;
}

export interface MagnetState {
  mode: 'free' | 'pulling' | 'seated';
  anchor: string | null;
  /** When you took the anchor (Unix ms), for claim races. */
  since: number;
  /** How long input has pushed away while pulling or seated. */
  pushMs: number;
  /** The anchor you just left; it cannot catch you until you are past `RELEASE_RADIUS`. */
  cooldown: string | null;
}

export const freeMagnet: MagnetState = { mode: 'free', anchor: null, since: 0, pushMs: 0, cooldown: null };

export interface MagnetInput {
  position: Point;
  speed: number;
  /** Wanted direction and strength, 0 to 1. */
  input: Point;
  anchors: readonly Anchor[];
  /** Anchors others hold, by anchor id. */
  taken: ReadonlyMap<string, Claim>;
  self: string;
  dt: number;
  /** Unix milliseconds. */
  now: number;
}

export interface MagnetStep {
  state: MagnetState;
  /** Where you stand after the pull (unchanged when free). */
  position: Point;
  /** The direction to face while seated, else null. */
  facing: number | null;
  events: ('snap' | 'release')[];
  /**
   * You gave way: the free cushion at the same table to walk to (the world walks there and
   * the magnet settles you on arrival). A pull alone would be released at once, since the
   * next cushion is further than `RELEASE_RADIUS`.
   */
  moveTo?: string;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Whether another person's claim beats yours on the same anchor. */
export function beats(other: Claim, mine: Claim) {
  return other.since < mine.since || (other.since === mine.since && other.id < mine.id);
}

/** Anchors others hold: per anchor, the claim that wins the race. */
export function claims(others: readonly Claim[]) {
  const winners = new Map<string, Claim>();
  for (const claim of others) {
    const current = winners.get(claim.anchor);
    if (!current || beats(claim, current)) winners.set(claim.anchor, claim);
  }
  return winners;
}

/** The nearest anchor nobody holds, preferring the same table's seats. */
export function nearestFree(
  anchors: readonly Anchor[],
  from: Point,
  taken: ReadonlyMap<string, Claim>,
  options: { exclude?: string | null; spot?: string | null; reach?: number } = {},
) {
  let best: Anchor | null = null;
  let bestScore = options.reach ?? Infinity;
  for (const anchor of anchors) {
    if (anchor.id === options.exclude || taken.has(anchor.id)) continue;
    const score = distance(anchor, from) + (options.spot && anchor.spot !== options.spot ? 3 : 0);
    if (score <= bestScore) {
      best = anchor;
      bestScore = score;
    }
  }
  return best;
}

/**
 * You were walking to a cushion and someone else now holds it: the nearest free cushion at
 * the same table to walk to instead (the same give-way as two claims at once), or null.
 */
export function giveWay(target: string, anchors: readonly Anchor[], taken: ReadonlyMap<string, Claim>) {
  const anchor = anchors.find((entry) => entry.id === target);
  if (!anchor || !taken.has(anchor.id)) return null;
  return nearestFree(anchors, anchor, taken, { exclude: anchor.id, spot: anchor.spot, reach: 4 });
}

function towards(position: Point, input: Point, target: Point) {
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const length = Math.hypot(dx, dz) * Math.hypot(input.x, input.z);
  return length > 1e-6 ? (dx * input.x + dz * input.z) / length : 0;
}

/** One step of the magnet. */
export function magnetStep(state: MagnetState, input: MagnetInput): MagnetStep {
  const { position, anchors, taken, dt, now } = input;
  const strength = Math.hypot(input.input.x, input.input.z);
  const byId = (id: string | null) => (id ? (anchors.find((anchor) => anchor.id === id) ?? null) : null);
  let next: MagnetState = { ...state };
  let at = position;
  const events: MagnetStep['events'] = [];

  // The anchor you left stops cooling down once you are clear of it.
  const cooled = byId(next.cooldown);
  if (cooled && distance(position, cooled) > RELEASE_RADIUS) next.cooldown = null;

  const current = byId(next.anchor);
  // Someone with an earlier claim holds it: give way and slide to the nearest free one.
  if (current && next.mode !== 'free') {
    const holder = taken.get(current.id);
    if (holder && holder.id !== input.self && beats(holder, { id: input.self, anchor: current.id, since: next.since || now })) {
      const other = nearestFree(anchors, current, taken, { exclude: current.id, spot: current.spot, reach: 4 });
      return { state: { ...freeMagnet, cooldown: current.id }, position, facing: null, events, ...(other ? { moveTo: other.id } : {}) };
    }
  }

  if (next.mode === 'free') {
    if (input.speed < CAPTURE_SPEED) {
      const candidate = nearestFree(anchors, position, taken, { exclude: next.cooldown, reach: CAPTURE_RADIUS });
      if (candidate && (strength < RELEASE_PUSH || towards(position, input.input, candidate) > 0.3)) {
        next = { mode: 'pulling', anchor: candidate.id, since: now, pushMs: 0, cooldown: next.cooldown };
      }
    }
  }

  const anchor = byId(next.anchor);
  if (next.mode !== 'free' && anchor) {
    const pushing =
      strength > RELEASE_PUSH && (next.mode === 'seated' || towards(position, input.input, anchor) < 0);
    next.pushMs = pushing ? next.pushMs + dt * 1000 : 0;
    if (next.pushMs >= RELEASE_MS || distance(position, anchor) > RELEASE_RADIUS) {
      if (next.mode === 'seated') events.push('release');
      return { state: { ...freeMagnet, cooldown: anchor.id }, position, facing: null, events };
    }
    if (next.mode === 'pulling') {
      const k = 1 - Math.exp(-PULL_RATE * dt);
      at = { x: position.x + (anchor.x - position.x) * k, z: position.z + (anchor.z - position.z) * k };
      if (distance(at, anchor) < ARRIVED) {
        at = { x: anchor.x, z: anchor.z };
        next.mode = 'seated';
        events.push('snap');
      }
    } else {
      at = { x: anchor.x, z: anchor.z };
    }
    return { state: next, position: at, facing: next.mode === 'seated' ? anchor.facing : null, events };
  }
  return { state: next, position: at, facing: null, events };
}

/**
 * Walking past an open seat at a listed table, slowly: a small push toward it, to add to your
 * input. Nothing at speed, nothing once you are on an anchor.
 */
export function passPull(
  position: Point,
  speed: number,
  seats: readonly Anchor[],
  taken: ReadonlyMap<string, Claim>,
  cooldown: string | null,
): Point {
  if (speed < 0.3 || speed > PASS_SPEED) return { x: 0, z: 0 };
  const seat = nearestFree(seats, position, taken, { exclude: cooldown, reach: PASS_RADIUS });
  if (!seat) return { x: 0, z: 0 };
  const gap = distance(position, seat);
  if (gap < 1e-6) return { x: 0, z: 0 };
  const strength = PASS_STRENGTH * (1 - gap / PASS_RADIUS);
  return { x: ((seat.x - position.x) / gap) * strength, z: ((seat.z - position.z) / gap) * strength };
}
