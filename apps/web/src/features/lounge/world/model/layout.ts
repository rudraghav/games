/**
 * The Persian salon zone, laid out in world units (about a metre each). x runs east, z runs
 * south, the floor is y = 0. Everything here is data: the scene draws it, movement walks around
 * it, the magnet seats people on its anchors and the list view reads it.
 *
 * A table here is a place, not a room. Listed rooms (`GET /zones/salon/tables`) are given the
 * table spots in order; an unused spot is furniture with no label.
 */

import type { Surface } from './surfaces';

export interface Point {
  x: number;
  z: number;
}

export interface Rect {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export type Obstacle =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'rect'; rect: Rect };

export type PropKind =
  | 'table'
  | 'tray'
  | 'lamp'
  | 'dates'
  | 'cushion-red'
  | 'cushion-indigo'
  | 'cushion-saffron'
  | 'cushion-turquoise';

/** Each cushion's colour, for its puffed sides (the art is on top). */
export const cushionColour: Record<string, string> = {
  'cushion-red': '#9c3a2e',
  'cushion-indigo': '#2f3f6e',
  'cushion-saffron': '#c98a2b',
  'cushion-turquoise': '#2f7f7a',
};

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  size: number;
  /** Turn around the vertical axis, in radians. */
  turn: number;
}

export interface TableSpot {
  id: string;
  x: number;
  z: number;
  /** Where each cushion (seat) sits. */
  seats: Point[];
}

export interface Diwan {
  kind: 'straight' | 'corner';
  x: number;
  z: number;
  width: number;
  depth: number;
  turn: number;
}

/** A place the magnet can seat or stand you on. A hearth seat is the fireplace's cushion. */
export interface Anchor {
  id: string;
  kind: 'seat' | 'diwan' | 'stand' | 'hearth';
  x: number;
  z: number;
  /** The direction you face there, in radians (atan2 of z, x). */
  facing: number;
  /** The table spot a seat belongs to. */
  spot: string | null;
}

export interface Zone {
  id: string;
  name: string;
  bounds: Rect;
  spots: TableSpot[];
  diwans: Diwan[];
  props: Prop[];
  obstacles: Obstacle[];
  anchors: Anchor[];
  lamps: Point[];
  rugSize: number;
  runner: Rect;
  portal: { x: number; z: number; width: number; label: string };
  spawn: Point;
  /**
   * The fireplace nook (house-party B5), painted flat against the north wall facing into the
   * room: its centre `x` along the wall and its painting's width (it is as tall as it is wide).
   * The house cat's bed lies on the hearth between its two cushions.
   */
  nook: { x: number; width: number; bed: Point };
  /** The jukebox (B6) against the east wall, facing west: its centre `z` and its size. */
  jukebox: { z: number; width: number; height: number };
  /**
   * The guestbook's stand (B8) against the east wall just south of the door, facing west: its
   * centre `z` and its size. Tapping it opens the guestbook.
   */
  guestbook: { x?: number; z: number; width: number; height: number };
  /** Where you stand to play the arcade cabinet, when it is not against the east wall. */
  arcade?: Point;
  /** Ice, a bumper car rink or a ride: floors that change how you move. */
  surfaces?: readonly Surface[];
}

/** The fireplace painting's width, in world units: it fits between the two north diwans. */
export const NOOK_WIDTH = 5.4;
/** How far the hearth stands out from the north wall. */
export const HEARTH_DEPTH = 1;

/** A person's medallion, in world units across. */
export const PERSON_DIAMETER = 1;
export const TABLE_RADIUS = 1.15;
export const SEAT_DISTANCE = 2.15;
const cushions: PropKind[] = ['cushion-red', 'cushion-indigo', 'cushion-saffron', 'cushion-turquoise'];
const round = (value: number) => Number(value.toFixed(3));

function spot(id: string, x: number, z: number, count: number): TableSpot {
  const seats = Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return { x: round(x + Math.cos(angle) * SEAT_DISTANCE), z: round(z + Math.sin(angle) * SEAT_DISTANCE) };
  });
  return { id, x, z, seats };
}

/** The footprint a diwan blocks: the whole straight seat, or the two arms of a corner seat. */
export function diwanObstacles(diwan: Diwan): Obstacle[] {
  const halfW = diwan.width / 2;
  const halfD = diwan.depth / 2;
  const flip = Math.abs(diwan.turn) > 1 ? -1 : 1;
  if (diwan.kind === 'straight') {
    return [
      {
        kind: 'rect',
        rect: { minX: diwan.x - halfW, minZ: diwan.z - halfD, maxX: diwan.x + halfW, maxZ: diwan.z + halfD },
      },
    ];
  }
  const arm = 1.9;
  const top = diwan.z - flip * halfD;
  const side = diwan.x + flip * halfW;
  return [
    {
      kind: 'rect',
      rect: {
        minX: diwan.x - halfW,
        maxX: diwan.x + halfW,
        minZ: Math.min(top, top + flip * arm),
        maxZ: Math.max(top, top + flip * arm),
      },
    },
    {
      kind: 'rect',
      rect: {
        minX: Math.min(side, side - flip * 1.2),
        maxX: Math.max(side, side - flip * 1.2),
        minZ: diwan.z - halfD,
        maxZ: diwan.z + halfD,
      },
    },
  ];
}

/** Spots along a diwan's open edge, just off its cushions, facing into the room. */
function diwanAnchors(diwan: Diwan, index: number): Anchor[] {
  const flip = Math.abs(diwan.turn) > 1 ? -1 : 1;
  const edge = diwan.z + flip * (diwan.kind === 'straight' ? diwan.depth / 2 : -diwan.depth / 2 + 1.9) + flip * 0.45;
  const facing = flip > 0 ? Math.PI / 2 : -Math.PI / 2;
  const across = diwan.kind === 'straight' ? [-1.8, 0, 1.8] : [-2, -0.6];
  return across.map((offset, spotIndex) => ({
    id: `diwan:${index}:${spotIndex}`,
    kind: 'diwan',
    x: round(diwan.x + offset * flip),
    z: round(edge),
    facing,
    spot: null,
  }));
}

function buildSalon(): Zone {
  // In the order listed rooms take them: nearest the doorway first, so newcomers find the
  // newest tables by the door.
  const spots = [
    spot('t3', 12, -5, 6),
    spot('t6', 12, 6, 4),
    spot('t2', 0, -5, 6),
    spot('t5', 0, 6, 5),
    spot('t1', -12, -5, 6),
    spot('t4', -12, 6, 4),
  ];
  const straightDepth = 6 * (320 / 1024);
  const cornerDepth = 6 * (608 / 1024);
  const diwans: Diwan[] = [
    { kind: 'straight', x: -6, z: -12 + straightDepth / 2, width: 6, depth: straightDepth, turn: 0 },
    { kind: 'straight', x: 6, z: -12 + straightDepth / 2, width: 6, depth: straightDepth, turn: 0 },
    { kind: 'straight', x: -6, z: 12 - straightDepth / 2, width: 6, depth: straightDepth, turn: Math.PI },
    { kind: 'straight', x: 6, z: 12 - straightDepth / 2, width: 6, depth: straightDepth, turn: Math.PI },
    { kind: 'corner', x: 15, z: -12 + cornerDepth / 2, width: 6, depth: cornerDepth, turn: 0 },
    { kind: 'corner', x: -15, z: 12 - cornerDepth / 2, width: 6, depth: cornerDepth, turn: Math.PI },
  ];
  const props: Prop[] = [];
  const anchors: Anchor[] = [];
  spots.forEach((entry, spotIndex) => {
    props.push({ kind: 'table', x: entry.x, z: entry.z, size: TABLE_RADIUS * 2.15, turn: 0 });
    props.push({
      kind: spotIndex % 2 ? 'dates' : 'tray',
      x: entry.x,
      z: entry.z,
      size: spotIndex % 2 ? 0.9 : 1.15,
      turn: spotIndex * 0.7,
    });
    entry.seats.forEach((seat, seatIndex) => {
      props.push({
        kind: cushions[(seatIndex + spotIndex) % cushions.length],
        x: seat.x,
        z: seat.z,
        size: 1.1,
        turn: Math.atan2(entry.x - seat.x, entry.z - seat.z),
      });
      anchors.push({
        id: `seat:${entry.id}:${seatIndex}`,
        kind: 'seat',
        x: seat.x,
        z: seat.z,
        facing: Math.atan2(entry.z - seat.z, entry.x - seat.x),
        spot: entry.id,
      });
    });
  });
  diwans.forEach((diwan, index) => anchors.push(...diwanAnchors(diwan, index)));
  // The fireplace nook between the two north diwans: its painted hearth cushions are two seats
  // facing into the room, with the cat's bed between them. The fire lights this end of the
  // room, so it has no lamp of its own.
  const nook = { x: 0, width: NOOK_WIDTH, bed: { x: 0, z: -10.55 } };
  [-1.6, 1.6].forEach((offset, index) =>
    anchors.push({
      id: `hearth:${index}`,
      kind: 'hearth',
      x: nook.x + offset,
      z: -10.5,
      facing: Math.PI / 2,
      spot: null,
    }),
  );
  const jukebox = { z: -4.6, width: 1.5, height: 2.25 };
  const guestbook = { z: 3.4, width: 1.35, height: 1.35 };
  const lamps: Point[] = [
    { x: -17.3, z: -11.3 },
    { x: -17.3, z: 0.5 },
    { x: 17.3, z: 11.3 },
    { x: 0, z: 11.2 },
  ];
  for (const lamp of lamps) props.push({ kind: 'lamp', x: lamp.x, z: lamp.z, size: 0.95, turn: 0 });
  props.push({ kind: 'dates', x: -6, z: -11.1, size: 0.7, turn: 0.3 });
  props.push({ kind: 'dates', x: 6, z: 11.1, size: 0.7, turn: 1.2 });
  // Standing spots by the lamps, the fire and the doorway, for chatting without sitting.
  const stands: Point[] = [
    { x: -16.2, z: 0.5 },
    { x: 2.95, z: -9.25 },
    { x: -1.4, z: 9.6 },
    { x: 16.4, z: -1.6 },
  ];
  stands.forEach((stand, index) =>
    anchors.push({
      id: `stand:${index}`,
      kind: 'stand',
      x: stand.x,
      z: stand.z,
      facing: Math.atan2(-stand.z, -stand.x),
      spot: null,
    }),
  );
  const obstacles: Obstacle[] = [
    ...spots.map((entry): Obstacle => ({ kind: 'circle', x: entry.x, z: entry.z, r: TABLE_RADIUS })),
    ...diwans.flatMap(diwanObstacles),
    ...lamps.map((lamp): Obstacle => ({ kind: 'circle', x: lamp.x, z: lamp.z, r: 0.35 })),
    // The hearth's slab, and the jukebox's cabinet against the east wall.
    { kind: 'rect', rect: { minX: nook.x - 2.65, maxX: nook.x + 2.65, minZ: -12, maxZ: -12 + HEARTH_DEPTH } },
    { kind: 'rect', rect: { minX: 17.3, maxX: 18, minZ: jukebox.z - 0.75, maxZ: jukebox.z + 0.75 } },
    // East-wall arcade, south of the guestbook. Keep the approach outside the table rug.
    { kind: 'rect', rect: { minX: 16.75, maxX: 18, minZ: 5.36, maxZ: 6.90 } },
    // The guestbook's stand, just south of the door.
    { kind: 'rect', rect: { minX: 17.3, maxX: 18, minZ: guestbook.z - 0.55, maxZ: guestbook.z + 0.55 } },
  ];
  return {
    id: 'salon',
    name: 'Persian salon',
    bounds: { minX: -18, minZ: -12, maxX: 18, maxZ: 12 },
    spots,
    diwans,
    props,
    obstacles,
    anchors,
    lamps,
    rugSize: 6.4,
    runner: { minX: -18, minZ: -0.9, maxX: 18, maxZ: 1.9 },
    portal: { x: 18, z: 0.5, width: 3.6, label: 'Explore the other lounges' },
    spawn: { x: 14.6, z: 0.5 },
    nook,
    jukebox,
    guestbook,
  };
}

export const salon = buildSalon();

/** The table spot whose rug contains a point, if any. */
export function spotAt(zone: Zone, point: Point) {
  const half = zone.rugSize / 2;
  return zone.spots.find((entry) => Math.abs(point.x - entry.x) <= half && Math.abs(point.z - entry.z) <= half) ?? null;
}

/** The nearest table spot within `reach` of a point, if any. */
export function nearestSpot(zone: Zone, point: Point, reach: number) {
  let best: TableSpot | null = null;
  let bestDistance = reach;
  for (const entry of zone.spots) {
    const distance = Math.hypot(point.x - entry.x, point.z - entry.z);
    if (distance <= bestDistance) {
      best = entry;
      bestDistance = distance;
    }
  }
  return best;
}

/** The anchor under a point (a tap on a cushion), within `reach`. */
export function anchorAt(zone: Zone, point: Point, reach = 0.6) {
  let best: Anchor | null = null;
  let bestDistance = reach;
  for (const anchor of zone.anchors) {
    const distance = Math.hypot(point.x - anchor.x, point.z - anchor.z);
    if (distance <= bestDistance) {
      best = anchor;
      bestDistance = distance;
    }
  }
  return best;
}

/** Where you stand in front of the door or the guestbook. Most rooms have both in the east wall;
 * a room seen from above has its gate in the south, and its guestbook on a stand beside it. */
export function inFrontOf(zone: Zone, thing: 'portal' | 'guestbook', out = 2): Point {
  const { bounds, portal, guestbook } = zone;
  if (portal.x === bounds.maxX) return { x: bounds.maxX - out, z: zone[thing].z };
  return thing === 'portal'
    ? { x: portal.x, z: portal.z - out }
    : { x: (guestbook.x ?? portal.x) - 1.3, z: guestbook.z };
}
