import type { PartyCircle, PartyCircleGroup } from '@games/api-client';
import { wallBetween } from './hearing';
import type { Point, Zone } from './layout';
import { canWalkTo, isFree } from './navigation';

/**
 * Conversations as shapes on the floor. The server says who is talking with whom; where the
 * circle lies comes from where those people stand, so the ring is true from across the room.
 */

/** The most people in one circle, as the server holds it (a test keeps the two equal). */
export const CIRCLE_MEMBERS = 8;
/**
 * Between neighbours on the ring: an arm's length, and enough that the name under one face still
 * shows above the next face, seen from the slanted camera.
 */
const ELBOW = 2.2;
/** Shoulder to shoulder, for a narrow deck or a small room. */
const CLOSE = 1.65;
/**
 * Room beside a wall, best first. The camera looks down at a slant, so two faces this far apart
 * still clear each other when one stands behind the other. Less only where the floor runs out.
 */
const ROOM_BESIDE = [1.5, 1.3, 1.15] as const;

/** The private relay a circle talks in. An open circle talks on the floor, like everyone else. */
export function voiceScope(circle: Pick<PartyCircle, 'id' | 'open'> | null | undefined) {
  return circle?.id && !circle.open ? circle.id : null;
}

export interface GatheringMember {
  id: string;
  x: number;
  z: number;
  /** Where they stand on the ring, seen from its middle (radians). */
  angle: number;
  speaking: boolean;
}

export interface Gathering {
  /** The host's id: outsiders know a circle only by the person hosting it. */
  id: string;
  x: number;
  z: number;
  radius: number;
  count: number;
  open: boolean;
  mine: boolean;
  /** The widest space between two members, where one more person fits (radians). */
  gap: number;
  members: GatheringMember[];
}

export function ringRadius(count: number, elbow = ELBOW) {
  return Math.max(1.3, (count * elbow) / (2 * Math.PI));
}

/**
 * Members farther than this from the rest have wandered off: they belong, but not to the ring.
 * Beyond the ring's own width there is room for people a wall pushed outwards.
 */
const reachOf = (count: number) => 2 * ringRadius(count) + 1.6;

const turn = (angle: number) => ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/** The middle of the widest space. Equal spaces go to the one nearest the front of the screen. */
export function widestGap(angles: readonly number[], front = Math.PI / 2) {
  const around = angles.map(turn).sort((a, b) => a - b);
  let best = { middle: front, width: -1, off: Infinity };
  around.forEach((from, index) => {
    const next = around[(index + 1) % around.length];
    const width = around.length === 1 ? 2 * Math.PI : turn(next - from);
    const middle = turn(from + width / 2);
    const off = Math.abs(turn(middle - front + Math.PI) - Math.PI);
    const wider = width - best.width;
    if (wider > 0.05 || (wider > -0.05 && off < best.off)) best = { middle, width, off };
  });
  return best.middle;
}

/** The people of one circle who are actually standing together: everyone near the best-placed one. */
function together(members: readonly { id: string; x: number; z: number }[], reach: number) {
  let best: typeof members = [];
  for (const seed of members) {
    const near = members.filter((m) => Math.hypot(m.x - seed.x, m.z - seed.z) <= reach);
    if (near.length > best.length) best = near;
  }
  return best;
}

export function gatherings(
  groups: readonly PartyCircleGroup[],
  people: ReadonlyMap<string, Point>,
  selfId: string,
  speaking: ReadonlySet<string> = new Set(),
  yaw = 0,
): Gathering[] {
  return groups.flatMap((group) => {
    const here = together(
      group.memberIds.flatMap((id) => {
        const at = people.get(id);
        return at ? [{ id, x: at.x, z: at.z }] : [];
      }),
      reachOf(group.memberIds.length),
    );
    if (here.length < 2) return [];
    const x = here.reduce((sum, m) => sum + m.x, 0) / here.length;
    const z = here.reduce((sum, m) => sum + m.z, 0) / here.length;
    const reach = here.reduce((sum, m) => sum + Math.hypot(m.x - x, m.z - z), 0) / here.length;
    const members = here.map((m) => ({
      ...m,
      angle: Math.atan2(m.z - z, m.x - x),
      speaking: speaking.has(m.id),
    }));
    return [
      {
        id: group.hostId,
        x,
        z,
        radius: Math.min(3.2, Math.max(1, reach)),
        count: group.memberIds.length,
        open: group.open && group.memberIds.length < CIRCLE_MEMBERS,
        mine: group.memberIds.includes(selfId),
        gap: widestGap(
          members.map((m) => m.angle),
          Math.PI / 2 - yaw,
        ),
        members,
      },
    ];
  });
}

/**
 * Where everyone in a circle stands: evenly spaced and facing in, the host on the first place.
 * The host never moves, so every device works out the same circle from the same spot.
 */
export function formation(zone: Zone, host: Point, count: number): Point[] {
  const { minX, maxX, minZ, maxZ } = zone.bounds;
  const inward = Math.atan2((minZ + maxZ) / 2 - host.z, (minX + maxX) / 2 - host.x);
  const clear = (p: Point) =>
    canWalkTo(zone, p) &&
    !wallBetween(zone.id, host, p) &&
    zone.anchors.every((a) => Math.hypot(a.x - p.x, a.z - p.z) > 0.8);
  let best = { points: [] as Point[], middle: host, radius: 0, free: -1 };
  for (let i = 0; i < 32 && best.free < count - 1; i++) {
    // Every way round for the roomy ring first, then for the close one.
    const radius = ringRadius(count, i < 16 ? ELBOW : CLOSE);
    const way = i % 16;
    const angle = inward + ((way % 2 ? 1 : -1) * Math.ceil(way / 2) * Math.PI) / 8;
    const middle = {
      x: host.x + radius * Math.cos(angle),
      z: host.z + radius * Math.sin(angle),
    };
    const points = Array.from({ length: count }, (_, place) => {
      const at = angle + Math.PI + (2 * Math.PI * place) / count;
      return place
        ? { x: middle.x + radius * Math.cos(at), z: middle.z + radius * Math.sin(at) }
        : { ...host };
    });
    const free = points.slice(1).filter(clear).length;
    if (free > best.free) best = { points, middle, radius, free };
  }
  // On a narrow deck or beside a wall the ring gives way, but nobody ends up in the middle of it.
  const { points, middle, radius } = best;
  const taken = points.filter((point, place) => !place || clear(point));
  return points.map((point) => {
    if (taken.includes(point)) return point;
    const spot = beside(point, middle, radius, taken, clear);
    taken.push(spot);
    return spot;
  });
}

/** The nearest place to `wanted` where one more person can stand, with their face in full view. */
function beside(
  wanted: Point,
  middle: Point,
  radius: number,
  taken: readonly Point[],
  clear: (p: Point) => boolean,
) {
  const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const outward = Math.atan2(wanted.z - middle.z, wanted.x - middle.x);
  for (const room of ROOM_BESIDE)
    for (let away = 0.4; away <= 3.6; away += 0.4)
      for (let i = 0; i < 24; i++) {
        const at = outward + (i * Math.PI) / 12;
        const point = { x: wanted.x + away * Math.cos(at), z: wanted.z + away * Math.sin(at) };
        if (apart(point, middle) < radius * 0.85 || !clear(point)) continue;
        if (taken.every((other) => apart(other, point) > room)) return point;
      }
  return wanted;
}

/** A free place a few steps off, for someone starting a circle of their own. */
export function stepAside(zone: Zone, from: Point, others: readonly Point[]) {
  let best: { point: Point; room: number } | null = null;
  for (const distance of [5, 6.2, 4])
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const point = {
        x: from.x + distance * Math.cos(angle),
        z: from.z + distance * Math.sin(angle),
      };
      if (!isFree(zone, point, 1.2) || !canWalkTo(zone, point) || wallBetween(zone.id, from, point))
        continue;
      const room = Math.min(9, ...others.map((o) => Math.hypot(o.x - point.x, o.z - point.z)));
      if (!best || room > best.room) best = { point, room };
    }
  return best?.point ?? null;
}

const GOODBYE_MS = 8000;

/**
 * Who has just stepped out of a conversation. A wave from them in the next few seconds is a
 * goodbye to the people they were with, and nobody else needs to be told about it.
 */
export class Goodbyes {
  private before: readonly PartyCircleGroup[] = [];
  private left = new Map<string, { mates: readonly string[]; until: number }>();

  accept(groups: readonly PartyCircleGroup[], now: number) {
    const talking = new Set(groups.flatMap((g) => g.memberIds));
    for (const group of this.before)
      for (const id of group.memberIds)
        if (!talking.has(id))
          this.left.set(id, { mates: group.memberIds, until: now + GOODBYE_MS });
    for (const [id, entry] of this.left)
      if (talking.has(id) || now >= entry.until) this.left.delete(id);
    this.before = groups;
  }

  /** The people this guest was talking with, if this wave is their goodbye. */
  from(id: string) {
    return this.left.get(id)?.mates;
  }
}
