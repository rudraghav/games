import type { Party, PartyPulse, Room } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { LoungeWorld } from '../lounge-world';
import { besideLandmark, layoutFor, nearLandmark, places } from './destinations';
import { firePoint } from './fireside';
import type { Point } from './layout';
import { doorPoints } from './party-spaces';
import { isVenue, stops } from './venues';
import { buildGrid, canWalkTo, findPath, isFree } from './navigation';
import { roundPosition } from './presence';

export type Guest = Party['people'][number];
export type Cue = NonNullable<PartyPulse['cue']>;
export type Self = Pick<Guest, 'id' | 'name' | 'avatar' | 'frame'> & Partial<Pick<Guest, 'photo'>>;

export function byObject(zone: Destination, world: LoungeWorld) {
  if (zone !== 'salon') return nearLandmark(world.position);
  const fire = firePoint(world.zone);
  return Math.hypot(world.position.x - fire.x, world.position.z - fire.z) <= 3.4;
}

export function goToObject(zone: Destination, world: LoungeWorld, instant: boolean) {
  const target =
    zone === 'salon'
      ? world.zone.anchors.find((a) => a.kind === 'hearth')
      : besideLandmark(world.position);
  if (target) world.walkTo(target, instant);
}

/** Stop beside someone, including when they're on a cushion. Never push them or move either avatar automatically. */
export function meet(world: LoungeWorld, person: Point, instant: boolean) {
  const angle = Math.atan2(world.position.z - person.z, world.position.x - person.x);
  for (let i = 0; i < 12; i++) {
    const a = angle + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6;
    const p = { x: person.x + 1.18 * Math.cos(a), z: person.z + 1.18 * Math.sin(a) };
    if (isFree(world.zone, p)) {
      world.walkTo(p, instant);
      return;
    }
  }
  world.walkTo(person, instant);
}

/** A party holds up to this many people. */
const PARTY = 50;
const arrivals = new Map<Destination, Point[]>();

/** One place each round the shared object. Where water, a wall or furniture is in the way, that
 * guest takes the nearest open floor instead, so nobody arrives standing inside a friend. */
export function arrivalPoints(zone: Destination) {
  const known = arrivals.get(zone);
  if (known) return known;
  const layout = layoutFor(zone);
  const wanted = Array.from({ length: PARTY }, (_, n) => {
    const angle = (2 * Math.PI * (n % 10)) / 10 + (n >= 10 ? 0.25 : 0);
    const r = 2.32 + Math.floor(n / 10) * 0.5;
    return zone === 'salon'
      ? { x: ((n % 5) - 2) * 1.08, z: -9.4 + Math.floor(n / 5) * 1.08 }
      : { x: r * Math.cos(angle), z: 0.5 + r * Math.sin(angle) };
  });
  const taken = wanted.filter((point) => isFree(layout, point));
  const grid = buildGrid(layout);
  const spare = () => {
    for (let r = 2.32; r < 18; r += 0.9)
      for (let i = 0, count = Math.floor((2 * Math.PI * r) / 0.95); i < count; i++) {
        const angle = (2 * Math.PI * i) / count;
        const point = { x: r * Math.cos(angle), z: 0.5 + r * Math.sin(angle) };
        if (
          isFree(layout, point) &&
          taken.every((other) => Math.hypot(other.x - point.x, other.z - point.z) > 0.85) &&
          findPath(grid, layout.spawn, point).length
        )
          return point;
      }
    return layout.spawn;
  };
  const points = wanted.map((point) => {
    if (isFree(layout, point)) return point;
    const other = spare();
    taken.push(other);
    return other;
  });
  arrivals.set(zone, points);
  return points;
}

/**
 * Where to go for a drink: the bar or the chai stall. A room without one has other places to
 * stand about: its landmark, the music, the tables. Never back beside the people you just left.
 */
export function goForDrink(
  zone: Destination,
  world: LoungeWorld,
  instant: boolean,
  leaving: readonly Point[] = [],
) {
  const { jukebox, spots, bounds } = world.zone;
  const bar = isVenue(zone) && stops[zone].find((s) => s.id === 'bar' || s.id === 'chai');
  const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const places = bar
    ? [bar.approach]
    : [
        besideLandmark(world.position),
        { x: bounds.maxX - 2.2, z: jukebox.z },
        ...spots.map((s) => ({ x: s.x, z: s.z + (s.z < 0 ? 3 : -3) })),
      ]
        .filter((p) => canWalkTo(world.zone, p) && leaving.every((mate) => apart(mate, p) > 5))
        .sort((a, b) => apart(a, world.position) - apart(b, world.position));
  const [spot] = places;
  if (spot) world.walkTo(spot, instant);
  else goToObject(zone, world, instant);
}

/** Guests come in by the door (`byDoor`). A rehearsal's cast may already stand round the shared
 * object. No other room data enters the world. */
export function partyWorld(zone: Destination, self: Self, index: number, byDoor = false) {
  const world = new LoungeWorld(layoutFor(zone));
  world.setProfile(self);
  const points = byDoor ? doorPoints(zone) : arrivalPoints(zone);
  const point = points[Math.max(0, index) % points.length];
  if (point) world.walkTo(point, true);
  return world;
}

export function position(world: LoungeWorld, zone: Destination, cue: Cue | null): PartyPulse {
  const { x, z } = world.standing;
  return {
    zone,
    x: roundPosition(x),
    z: roundPosition(z),
    held: world.held,
    cue,
  };
}

export function words(cue: Cue, zone: Destination) {
  return cue === 'landmark'
    ? places[zone].token
    : cue === 'gather'
      ? 'Come over!'
      : cue === 'wave'
        ? '/wave'
        : '/cheer';
}

export function actionText(guest: Guest, zone: Destination) {
  if (!guest.cue) return '';
  if (guest.cueForYou) return guest.name + ' waved at you';
  const action =
    guest.cue === 'landmark'
      ? places[zone].result
      : guest.cue === 'wave'
        ? 'waves'
        : guest.cue === 'cheer'
          ? 'cheers'
          : 'calls everyone over';
  return guest.name + ' ' + action;
}

/** A repeated heartbeat must not keep replaying a wave or a host's invitation. */
export class Visit {
  private seen = new Map<string, string>();
  constructor(
    readonly world: LoungeWorld,
    readonly zone: Destination,
  ) {}
  accept(data: Party, now: number) {
    const w = this.world;
    if (data.zone !== this.zone || !data.people.some((p) => p.id === w.selfId))
      throw new Error('Rejoin the party from your game.');
    const ids = data.people.map((p) => p.id);
    for (const id of w.server.keys()) if (!ids.includes(id)) w.forget(id);
    w.setPresenceKeys(ids);
    w.setPeople(
      data.people.map(({ id, name, avatar, frame, photo }) => ({ id, name, avatar, frame, photo })),
      false,
    );
    for (const id of this.seen.keys()) if (!ids.includes(id)) this.seen.delete(id);
    const events: Guest[] = [];
    for (const person of data.people) {
      if (person.id === w.selfId) continue;
      const { x, z, held, id, cue, cueId } = person;
      w.receive(id, { x, z, held, seat: null }, now);
      if (!cue || !cueId || cueId === this.seen.get(id)) continue;
      this.seen.set(id, cueId);
      if (cue === 'gather' && id !== data.ownerId) continue;
      const heard = w.hear(
        { id: cueId, userId: id, body: words(cue, this.zone), sentAt: now },
        now,
      );
      if (heard || cue === 'gather' || cue === 'wave') events.push(person);
    }
    return events;
  }
}

/** Keep a seated guest aware of their game without copying the game into the stage. */
export function tableSignal(status: Room['status'], countdown: number | null, turn: boolean) {
  if (countdown !== null) return 'Starting soon';
  if (status === 'playing') return turn ? 'Your turn' : 'Game in progress';
  if (status === 'finished') return 'Round finished';
  return 'Your game';
}
