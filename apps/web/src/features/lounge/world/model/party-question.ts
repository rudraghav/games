import type { PartyAnswer, PartyQuestion, QuestionRound } from '@games/api-client';
import { wallBetween } from './hearing';
import type { Point, Zone } from './layout';
import { canWalkTo, isFree } from './navigation';
import { rideAt } from './surfaces';

/**
 * Walk your answer, as one guest sees it. The server holds the question and the clock. This
 * keeps the countdown honest on the device and works out which side you are standing on.
 */

export type Side = 0 | 1;
/** The floor splits down the middle of the room, for everyone alike. */
export const DIVIDE = 0;
/** How far from the line people gather for an answer. */
const STAND = 5;
/** Far enough apart that no face hides another. */
const ELBOWS = 2;
/** Standing on the line itself is no answer yet. */
const LINE = 0.5;
/** Someone who has not touched the party for this long is away, and is left out quietly. */
const AWAY_MS = 60_000;

export function sideAt(point: Point): Side | null {
  const x = point.x - DIVIDE;
  return x < -LINE ? 0 : x > LINE ? 1 : null;
}

/** The same guest leans the same way, so a crowd that answers at once still spreads out. */
function lean(id: string, x: number, z: number) {
  let hash = 2166136261;
  for (const letter of id + Math.round(x * 10) + ',' + Math.round(z * 10))
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
}

/** Somewhere free to stand for this answer: in front of its words, beside whoever is there. */
export function answerSpot(
  zone: Zone,
  side: Side,
  from: Point,
  others: readonly Point[],
  id = '',
) {
  const way = side ? 1 : -1;
  const middle = { x: DIVIDE + way * STAND, z: (zone.bounds.minZ + zone.bounds.maxZ) / 2 };
  // Where a face would stand in front of the words, seen from a wide screen or a turned phone.
  const [wide, turned] = [wordSpots(zone, false)[side], wordSpots(zone, true)[side]];
  const hides = [
    { x: wide.x, z: wide.z + 0.4, across: WORDS.width / 2, deep: WORDS.depth / 2 + 0.6 },
    { x: turned.x - 0.4, z: turned.z, across: WORDS.depth / 2 + 0.6, deep: WORDS.width / 2 },
  ];
  let best: { point: Point; cost: number } | null = null;
  for (let r = 0; r <= 7; r += 1.15)
    for (let i = 0, count = Math.max(1, Math.round((2 * Math.PI * r) / 1.15)); i < count; i++) {
      const angle = (2 * Math.PI * i) / count;
      const point = { x: middle.x + r * Math.cos(angle), z: middle.z + r * Math.sin(angle) };
      if (
        sideAt(point) !== side ||
        Math.abs(point.x - DIVIDE) < 1.4 ||
        !canWalkTo(zone, point) ||
        // A ride would carry you over to the other answer.
        rideAt(zone, point) ||
        wallBetween(zone.id, middle, point) ||
        zone.anchors.some((a) => Math.hypot(a.x - point.x, a.z - point.z) < 0.9) ||
        others.some((o) => Math.hypot(o.x - point.x, o.z - point.z) < 1.1)
      )
        continue;
      const nearest = Math.min(
        ...others.map((o) => Math.hypot(o.x - point.x, o.z - point.z)),
        ELBOWS,
      );
      // Close to the words, with elbow room while there is any, then the shorter walk.
      const cost =
        r +
        0.12 * Math.hypot(point.x - from.x, point.z - from.z) +
        2.6 * lean(id, point.x, point.z) +
        (hides.some((h) => Math.abs(h.x - point.x) < h.across && Math.abs(h.z - point.z) < h.deep)
          ? 3
          : 0) +
        4 * (ELBOWS - nearest);
      if (!best || cost < best.cost) best = { point, cost };
    }
  return best?.point ?? middle;
}

export type LiveRound = QuestionRound & { endsAt: number };
type Snapshot = { guestsMayStart: boolean; round: LiveRound | null };
const nothing: Snapshot = { guestsMayStart: false, round: null };
const keyOf = (round: QuestionRound) => [round.id, round.phase, round.index].join('/');

export class QuestionSession {
  private state = nothing;
  private listeners = new Set<() => void>();
  private pressed: { key: string; side: Side } | null = null;
  private touchedAt = -Infinity;
  private settledAt = -Infinity;
  private closed = '';

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  snapshot = () => this.state;

  /** Any tap, key or step. */
  touch(now: number) {
    this.touchedAt = now;
  }

  /** The answer to a start, skip or stop. A pulse that left before it knows less. */
  settle(next: PartyQuestion, sent: number, received: number) {
    this.accept(next, sent, received);
    this.settledAt = received;
  }

  /** `sent` and `received` bracket the moment the server read its clock. */
  accept(next: PartyQuestion | null | undefined, sent: number, received: number) {
    if (sent < this.settledAt) return;
    const before = this.state.round;
    const view = next?.round ?? null;
    let round: LiveRound | null = null;
    if (view) {
      const endsAt = (sent + received) / 2 + view.endsInMs;
      // A slow answer must not make the countdown jump about.
      const steady =
        before && keyOf(before) === keyOf(view) && Math.abs(before.endsAt - endsAt) < 700;
      round = { ...view, endsAt: steady ? before.endsAt : endsAt };
    }
    const guestsMayStart = next?.guestsMayStart ?? false;
    if (!round && !before && guestsMayStart === this.state.guestsMayStart) return;
    this.state = { guestsMayStart, round };
    for (const listener of this.listeners) listener();
  }

  clear = () => {
    this.pressed = null;
    if (this.state === nothing) return;
    this.state = nothing;
    for (const listener of this.listeners) listener();
  };

  /** The round is over: who agreed with you most, handed over once. */
  takeEnd() {
    const { round } = this.state;
    if (round?.phase !== 'end' || this.closed === round.id) return;
    this.closed = round.id;
    return { match: round.match };
  }

  /** A button or a key. Your feet follow, and they have the last word. */
  press(side: Side) {
    const { round } = this.state;
    if (round?.phase === 'ask') this.pressed = { key: keyOf(round), side };
  }

  /** The side you are on: where you stand, or where the button is taking you. */
  side(at: Point, walking: boolean): Side | null {
    const { round } = this.state;
    if (!round) return null;
    const pressed = this.pressed?.key === keyOf(round) ? this.pressed.side : null;
    if (pressed !== null && walking) return pressed;
    return sideAt(at) ?? pressed;
  }

  /** What to tell the server now, if you are here and the question is still open. */
  answer(now: number, at: Point, walking: boolean): PartyAnswer | undefined {
    const { round } = this.state;
    if (round?.phase !== 'ask' || now >= round.endsAt || now - this.touchedAt > AWAY_MS) return;
    const side = this.side(at, walking);
    return side === null ? undefined : { roundId: round.id, index: round.index, side };
  }
}

export const secondsLeft = (round: LiveRound, now: number) =>
  Math.max(0, Math.ceil((round.endsAt - now) / 1000));

/** "Mountains 4, Beach 3", for a screen reader and the list. */
export const tally = (round: QuestionRound) =>
  round.options.map((option, side) => option + ' ' + round.sides[side].length).join(', ');

/** The two halves of the floor while a question is on, ready to draw. */
export interface AnswerHalves {
  /** Changes when the words on the floor must be painted again. */
  key: string;
  words: readonly [string, string];
  /** How many stood on each side, once the question is over. */
  counts: readonly [number, number] | null;
  mine: Side | null;
  /** Everyone whose answer is known, lit in their side's colour. */
  lit: readonly { x: number; z: number; side: Side }[];
  /** Where each answer is written. */
  at: readonly [Point, Point];
}

const written = new Map<string, readonly [Point, Point]>();

/**
 * Where the two answers are written: level with each other, one in each half, a step behind the
 * people who come to stand there. `turned` when the view is a quarter round (a phone), so the
 * words run the other way across the floor. Furniture nudges the pair, never one of them alone.
 */
export function wordSpots(zone: Zone, turned: boolean) {
  const key = zone.id + (turned ? '/turned' : '');
  const known = written.get(key);
  if (known) return known;
  const { minX, maxX, minZ, maxZ } = zone.bounds;
  const middle = (minZ + maxZ) / 2;
  const half = turned
    ? { x: WORDS.depth / 2, z: WORDS.width / 2 }
    : { x: WORDS.width / 2, z: WORDS.depth / 2 };
  const covered = (at: Point) => {
    let blocked = 0;
    for (let i = -2; i <= 2; i++)
      for (let j = -1; j <= 1; j++)
        if (!isFree(zone, { x: at.x + (i / 2) * half.x, z: at.z + j * half.z }, 0.1)) blocked++;
    return blocked;
  };
  let best: { spots: readonly [Point, Point]; cost: number } | null = null;
  for (let aside = -2.5; aside <= 2.5; aside += 0.5)
    for (let back = 0; back <= 3; back += 0.5) {
      // Up the screen is north on a wide view and east on a turned one.
      const spots = ([-1, 1] as const).map((way) =>
        turned
          ? { x: DIVIDE + way * STAND + back, z: middle + aside }
          : { x: DIVIDE + way * (STAND + aside / 2), z: middle - back },
      ) as [Point, Point];
      const inside = spots.every(
        (at, side) =>
          (side ? at.x - half.x > DIVIDE + 0.5 : at.x + half.x < DIVIDE - 0.5) &&
          at.x - half.x > minX &&
          at.x + half.x < maxX &&
          at.z - half.z > minZ &&
          at.z + half.z < maxZ,
      );
      if (!inside) continue;
      const cost =
        0.45 * (covered(spots[0]) + covered(spots[1])) +
        1.2 * Math.abs(back - 2.5) +
        0.8 * Math.abs(aside);
      if (!best || cost < best.cost) best = { spots, cost };
    }
  const spots = best!.spots;
  written.set(key, spots);
  return spots;
}

/** The size of an answer written on the floor, in world units. */
export const WORDS = { width: 6.4, depth: 2 };

export function answerHalves(
  round: LiveRound,
  zone: Zone,
  yaw: number,
  mine: Side | null,
  people: ReadonlyMap<string, Point>,
): AnswerHalves | null {
  if (round.phase === 'end') return null;
  const result = round.phase === 'result';
  return {
    key: [round.id, round.index, round.phase].join('/'),
    words: round.options,
    counts: result ? [round.sides[0].length, round.sides[1].length] : null,
    mine,
    lit: result
      ? ([0, 1] as const).flatMap((side) =>
          round.sides[side].flatMap((id) => {
            const at = people.get(id);
            return at ? [{ x: at.x, z: at.z, side }] : [];
          }),
        )
      : [],
    at: wordSpots(zone, Math.abs(Math.sin(yaw)) > 0.7),
  };
}
