import type { Drink } from './drinks';
import type { Anchor, Point, TableSpot, Zone } from './layout';
import { levelBlend, levelOf, type ZoomLevel } from './camera';
import type { Claim } from './magnet';
import type { Gathering } from './party-groups';
import type { AnswerHalves } from './party-question';

/**
 * The scene descriptor. A pure function turns what the lounge knows (the zone, the people
 * the server confirmed, listed rooms, claims on anchors, bubbles, the zoom) into a `SceneSpec`,
 * and the renderer reads only that. Unit-tested without WebGL.
 */

export interface SpecPerson {
  id: string;
  name: string;
  avatar: number;
  frame: string | null;
  /** The id of their photo, if this viewer may see one. */
  photo?: string | null;
  x: number;
  z: number;
  /** Seated or standing on an anchor. */
  seated: boolean;
  self: boolean;
  lean: number;
  bob: number;
  speaking: boolean;
  /** What they hold from the tray (B7), drawn at their side. */
  held: Drink | null;
  /** At far zoom: hidden inside a cluster bubble. */
  clustered: boolean;
}

export interface ListedRoom {
  code: string;
  name: string;
  gameId: string;
  gameName: string;
  seatsTaken: number;
  seatsTotal: number;
  status: 'open' | 'playing';
  hostName: string;
  /** The table the server draws this room at; absent in older data (then: next free table). */
  spot?: string | null;
  /** Whether the host lets people in the lounge watch this table. */
  watchable?: boolean;
  /** The match this table just finished: its winners' names (none for no winner). */
  result?: { winners: string[] } | null;
}

/** A finished match in a few words: "Ada won", "Ada and Ben won", or "Just finished". */
export function resultLine(result: { winners: readonly string[] }) {
  const names = groupLabel(result.winners);
  return names ? `${names} won` : 'Just finished';
}

// Only the facts needed to light and dress a table. Private parties supply
// these directly, without constructing a public listing or sharing a code.
export type TableActivity = Pick<ListedRoom, 'gameId' | 'status' | 'seatsTaken' | 'seatsTotal'>;

export interface TableSign {
  spot: string;
  label: string;
  activity: TableActivity | null;
}

export interface SpecTable {
  spot: TableSpot;
  room: TableActivity | null;
  /** People on this table's cushions right now (from presence). */
  seatedNames: string[];
  /** "Uno · 2 of 6", or at far zoom just "2 of 6". Null for an unused spot. */
  label: string | null;
  /** "Kofi, Nia and 3 more": one label for a busy table instead of a tag each. */
  group: string | null;
  busy: boolean;
}

export interface SpecAnchor {
  anchor: Anchor;
  taken: boolean;
  mine: boolean;
  /** A free seat at a listed table, which the magnet's pass-by pull aims for. */
  open: boolean;
}

export interface SpecCluster {
  id: string;
  x: number;
  z: number;
  count: number;
}

export interface SpecTag {
  id: string;
  kind: 'person' | 'table' | 'cluster';
  /** Lower comes first when tags compete for room. */
  priority: number;
  /** Shown regardless of distance (you, the selection, someone speaking, close zoom). */
  always: boolean;
}

export interface SceneSpec {
  level: ZoomLevel;
  blend: { room: number; close: number };
  /** Back to front: drawn and layered in this order so nearer people cover farther ones. */
  people: SpecPerson[];
  tables: SpecTable[];
  anchors: SpecAnchor[];
  clusters: SpecCluster[];
  tags: SpecTag[];
  path: Point[];
  /** The guestbook's stand shows its lit page: someone signed today (B8). */
  guestbookLit: boolean;
  landmarkActive: boolean;
  /** A private party's light on the floor. */
  party?: PartyFloorLight;
}

/** Conversations as rings, and the room split in two while everyone walks their answer. */
export interface PartyFloorLight {
  gatherings: readonly Gathering[];
  halves: AnswerHalves | null;
}

export interface SpecInput {
  zone: Zone;
  selfId: string;
  people: Omit<SpecPerson, 'clustered'>[];
  rooms: readonly ListedRoom[];
  signs?: readonly TableSign[];
  claims: ReadonlyMap<string, Claim>;
  ppu: number;
  /** Below this zoom the view is the whole room (see `farEdge`). */
  edge: number;
  selectedId: string | null;
  hoverId: string | null;
  path: readonly Point[];
  /** Someone the viewer can see signed the guestbook today. */
  guestbookLit?: boolean;
  landmarkActive?: boolean;
  party?: PartyFloorLight;
}

/** People nearer than this to you get a name tag at the room level. */
export const NEARBY = 4;
/** Clusters form within this many screen pixels at the far level, from 4 people up. */
export const CLUSTER_PIXELS = 34;
export const CLUSTER_MIN = 4;

/** Back to front: farther (smaller z, up the screen) first; ties by id so order is stable. */
export function depthOrder<T extends { z: number; id: string }>(items: readonly T[]) {
  return [...items].sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
}

/**
 * Greedy clusters of nearby points: each point joins the first cluster whose seed is within
 * `radius`; clusters with fewer than `minimum` members are dissolved.
 */
export function cluster(points: readonly { id: string; x: number; z: number }[], radius: number, minimum = CLUSTER_MIN) {
  const groups: { seed: Point; members: { id: string; x: number; z: number }[] }[] = [];
  for (const point of [...points].sort((a, b) => a.id.localeCompare(b.id))) {
    const group = groups.find((entry) => Math.hypot(entry.seed.x - point.x, entry.seed.z - point.z) <= radius);
    if (group) group.members.push(point);
    else groups.push({ seed: { x: point.x, z: point.z }, members: [point] });
  }
  return groups
    .filter((group) => group.members.length >= minimum)
    .map((group) => ({
      id: `cluster:${group.members[0].id}`,
      x: group.members.reduce((sum, member) => sum + member.x, 0) / group.members.length,
      z: group.members.reduce((sum, member) => sum + member.z, 0) / group.members.length,
      count: group.members.length,
      members: group.members.map((member) => member.id),
    }));
}

/** Half a count's width on screen, and that plus a face and a little air, in pixels. */
const COUNT_HALF = 24;
const COUNT_CLEAR = COUNT_HALF + 25;

type Placed = { id: string; x: number; z: number };

/**
 * The crowds of the whole-room view, laid out so that no count hides anyone. A count includes
 * everybody it would cover, two counts that would touch become one, and a count moves off the
 * people in `keep`: you, and those in a conversation with a ring of its own.
 */
export function crowds(points: readonly Placed[], keep: readonly Point[], ppu: number) {
  const scale = Math.max(1, ppu);
  const covers = (at: Point, other: Point, pixels: number) =>
    Math.abs(at.x - other.x) * scale < pixels && Math.abs(at.z - other.z) * scale < pixels;
  const at = new Map(points.map((point) => [point.id, point]));
  let found = cluster(points, CLUSTER_PIXELS / scale);
  /** The nearest place for a count that is clear of everyone in `keep`. */
  const aside = (from: Point) => {
    const near = keep.filter((one) => covers(from, one, COUNT_CLEAR * 2));
    const step = COUNT_CLEAR / scale + 0.001;
    const tries = [from, ...near.flatMap((one) => [
      { x: from.x, z: one.z - step },
      { x: from.x, z: one.z + step },
      { x: one.x - step, z: from.z },
      { x: one.x + step, z: from.z },
    ])];
    return tries
      .filter((one) => !near.some((other) => covers(one, other, COUNT_CLEAR)))
      .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0] ?? from;
  };
  const settle = (members: readonly string[]) => {
    const all = members.map((id) => at.get(id)!);
    const middle = (axis: 'x' | 'z') => all.reduce((sum, one) => sum + one[axis], 0) / all.length;
    return { id: `cluster:${members[0]}`, ...aside({ x: middle('x'), z: middle('z') }), count: members.length, members: [...members] };
  };
  found = found.map((entry) => settle(entry.members));
  for (let i = 0; i < found.length; i += 1)
    for (let j = i + 1; j < found.length; j += 1)
      if (covers(found[i], found[j], COUNT_HALF * 2 + 8)) {
        found[i] = settle([...found[i].members, ...found[j].members]);
        found.splice(j, 1);
        // It has moved, so look at every pair again.
        i = -1;
        break;
      }
  const taken = new Set(found.flatMap((entry) => entry.members));
  for (const point of points) {
    const entry = taken.has(point.id) ? null : found.find((one) => covers(one, point, COUNT_CLEAR));
    if (!entry) continue;
    entry.members.push(point.id);
    entry.count += 1;
  }
  return found;
}

export function groupLabel(names: readonly string[]) {
  if (names.length <= 1) return names[0] ?? null;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export function tableLabel(room: ListedRoom | null, level: ZoomLevel) {
  if (!room) return null;
  const seats = `${room.seatsTaken} of ${room.seatsTotal}`;
  if (level === 'far') return seats;
  // A table that just finished says who won until the next round starts.
  const middle = room.result ? resultLine(room.result) : seats;
  if (level === 'close') return `${room.gameName} · ${middle} · ${room.hostName}’s table`;
  return `${room.gameName} · ${middle}`;
}

/**
 * Which room is drawn at which table. The server says (`spot`); a room without one takes
 * the next free table in the zone's order, as listed (newest first).
 */
export function assignRooms<T extends { spot?: string | null }>(spots: readonly TableSpot[], rooms: readonly T[]) {
  const known = new Set(spots.map((spot) => spot.id));
  const bySpot = new Map<string, T>();
  const loose: T[] = [];
  for (const room of rooms) {
    if (room.spot && known.has(room.spot) && !bySpot.has(room.spot)) bySpot.set(room.spot, room);
    else if (!room.spot) loose.push(room);
  }
  return spots.map((spot) => ({ spot, room: bySpot.get(spot.id) ?? (bySpot.has(spot.id) ? null : (loose.shift() ?? null)) }));
}

export function buildSceneSpec(input: SpecInput): SceneSpec {
  // While everyone walks their answer the camera stands back, but who stands where is the whole
  // point: people keep their faces and are never counted into a crowd.
  const faces = Boolean(input.party?.halves) && levelOf(input.ppu, input.edge) === 'far';
  const level = faces ? 'room' : levelOf(input.ppu, input.edge);
  const self = input.people.find((person) => person.id === input.selfId);
  const anchorOf = new Map(input.zone.anchors.map((anchor) => [anchor.id, anchor]));
  const seatedAt = new Map<string, string[]>();
  for (const person of input.people) {
    if (!person.seated) continue;
    const claim = [...input.claims.values()].find((entry) => entry.id === person.id);
    const spot = claim ? anchorOf.get(claim.anchor)?.spot : null;
    if (!spot) continue;
    seatedAt.set(spot, [...(seatedAt.get(spot) ?? []), person.self ? 'You' : person.name]);
  }
  const tables: SpecTable[] = assignRooms(input.zone.spots, input.rooms).map(({ spot, room }) => {
    const names = seatedAt.get(spot.id) ?? [];
    const sign = input.signs?.find((entry) => entry.spot === spot.id);
    const activity = sign ? sign.activity : room;
    return {
      spot,
      room: activity,
      seatedNames: names,
      label: sign ? sign.label : tableLabel(room, level),
      group: !sign && level === 'room' && names.length >= 3 ? groupLabel(names) : null,
      busy: Boolean(activity && (activity.status === 'playing' || activity.seatsTaken > 0)),
    };
  });
  // Only a table whose game still has a free place invites you to sit (gold rings, the magnet).
  const listedSpots = new Set(
    tables.filter((table) => table.room && table.room.seatsTaken < table.room.seatsTotal).map((table) => table.spot.id),
  );
  const anchors: SpecAnchor[] = input.zone.anchors.map((anchor) => {
    const claim = input.claims.get(anchor.id);
    return {
      anchor,
      taken: Boolean(claim),
      mine: claim?.id === input.selfId,
      open: !claim && anchor.kind === 'seat' && listedSpots.has(anchor.spot ?? ''),
    };
  });
  // A conversation has a ring and a count of its own, so it is never folded into a crowd.
  const talking = new Set(input.party?.gatherings.flatMap((group) => group.members.map((member) => member.id)));
  const apart = (person: { self: boolean; id: string }) => person.self || talking.has(person.id);
  const clusters =
    level === 'far'
      ? crowds(input.people.filter((person) => !apart(person)), input.people.filter(apart), input.ppu)
      : [];
  const clustered = new Set(clusters.flatMap((entry) => entry.members));
  const people = depthOrder(input.people.map((person) => ({ ...person, clustered: clustered.has(person.id) })));
  // Busy tables carry one group label; their sitters' own tags give way to it.
  const grouped = new Set(
    tables.filter((table) => table.group).flatMap((table) => {
      const spot = table.spot.id;
      return [...input.claims.values()]
        .filter((claim) => anchorOf.get(claim.anchor)?.spot === spot && claim.id !== input.selfId)
        .map((claim) => claim.id);
    }),
  );
  const tags: SpecTag[] = [];
  // On the whole-room view only you are named, like the mark on a map that says you are here.
  if (level === 'far') {
    if (self) tags.push({ id: self.id, kind: 'person', priority: 0, always: true });
  } else {
    for (const person of people) {
      const distance = self ? Math.hypot(person.x - self.x, person.z - self.z) : 99;
      const picked = person.id === input.selectedId || person.id === input.hoverId;
      const always = person.self || picked || person.speaking || level === 'close';
      if (!always && (grouped.has(person.id) || distance > NEARBY)) continue;
      tags.push({
        id: person.id,
        kind: 'person',
        priority: person.self ? 0 : picked ? 1 : person.speaking ? 2 : 10 + distance,
        always,
      });
    }
  }
  for (const table of tables) {
    if (!table.label && !table.group) continue;
    const distance = self ? Math.hypot(table.spot.x - self.x, table.spot.z - self.z) : 0;
    tags.push({ id: `table:${table.spot.id}`, kind: 'table', priority: 30 + distance, always: true });
  }
  for (const entry of clusters) tags.push({ id: entry.id, kind: 'cluster', priority: 20, always: true });
  return {
    level,
    blend: faces ? { room: 1, close: 0 } : levelBlend(input.ppu, input.edge),
    people,
    tables,
    anchors,
    clusters: clusters.map(({ id, x, z, count }) => ({ id, x, z, count })),
    tags,
    path: [...input.path],
    guestbookLit: input.guestbookLit ?? false,
    landmarkActive: input.landmarkActive ?? false,
    party: input.party,
  };
}
