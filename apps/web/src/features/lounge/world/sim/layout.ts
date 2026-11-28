/**
 * The Persian salon zone: one room of the lounge, laid out in world units (about a metre each).
 * x runs east, z runs south, the floor is y = 0. Everything here is data; the scene draws it,
 * the simulation walks around it and the list view reads it.
 */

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

export type Obstacle = { kind: 'circle'; x: number; z: number; r: number } | { kind: 'rect'; rect: Rect };

export type PropKind = 'table' | 'tray' | 'lamp' | 'dates' | 'cushion-red' | 'cushion-indigo' | 'cushion-saffron' | 'cushion-turquoise';

/** Cells of `props-atlas.webp` (four across, two down). */
export const propCell: Record<PropKind, number> = {
  'cushion-red': 0,
  'cushion-indigo': 1,
  'cushion-saffron': 2,
  'cushion-turquoise': 3,
  table: 4,
  tray: 5,
  lamp: 6,
  dates: 7,
};

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  size: number;
  /** Turn around the vertical axis, in radians. */
  turn: number;
}

export interface SalonTable {
  id: string;
  gameId: string;
  x: number;
  z: number;
  /** Where each cushion (seat) sits, in world units. */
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

export interface Zone {
  id: string;
  name: string;
  bounds: Rect;
  tables: SalonTable[];
  diwans: Diwan[];
  props: Prop[];
  obstacles: Obstacle[];
  rugSize: number;
  runner: Rect;
  portal: { x: number; z: number; width: number; label: string };
  spawn: Point;
}

export const TABLE_RADIUS = 1.15;
export const SEAT_DISTANCE = 2.05;
const cushions: PropKind[] = ['cushion-red', 'cushion-indigo', 'cushion-saffron', 'cushion-turquoise'];

function table(id: string, gameId: string, x: number, z: number, count: number): SalonTable {
  const seats = Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return {
      x: Number((x + Math.cos(angle) * SEAT_DISTANCE).toFixed(3)),
      z: Number((z + Math.sin(angle) * SEAT_DISTANCE).toFixed(3)),
    };
  });
  return { id, gameId, x, z, seats };
}

/** The footprint a diwan blocks: the whole straight seat, or the two arms of a corner seat. */
function diwanObstacles(diwan: Diwan): Obstacle[] {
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
  // A corner seat: a full-width arm along one wall and a narrow arm down the other.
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

function buildSalon(): Zone {
  const tables = [
    table('uno', 'uno', -12, -5, 6),
    table('holdem', 'holdem', 0, -5, 6),
    table('teen-patti', 'teen-patti', 12, -5, 6),
    table('rummy', 'rummy', -12, 6, 4),
    table('bluff', 'bluff', 0, 6, 5),
    table('shithead', 'shithead', 12, 6, 4),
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
  tables.forEach((entry, tableIndex) => {
    props.push({ kind: 'table', x: entry.x, z: entry.z, size: TABLE_RADIUS * 2.15, turn: 0 });
    props.push({
      kind: tableIndex % 2 ? 'dates' : 'tray',
      x: entry.x,
      z: entry.z,
      size: tableIndex % 2 ? 0.9 : 1.15,
      turn: tableIndex * 0.7,
    });
    entry.seats.forEach((seat, seatIndex) => {
      props.push({
        kind: cushions[(seatIndex + tableIndex) % cushions.length],
        x: seat.x,
        z: seat.z,
        size: 1.05,
        turn: Math.atan2(entry.x - seat.x, entry.z - seat.z),
      });
    });
  });
  const lamps: Point[] = [
    { x: -17.3, z: -11.3 },
    { x: -17.3, z: 0.5 },
    { x: 17.3, z: 11.3 },
    { x: 0, z: -11.2 },
    { x: 0, z: 11.2 },
  ];
  for (const lamp of lamps) props.push({ kind: 'lamp', x: lamp.x, z: lamp.z, size: 0.95, turn: 0 });
  props.push({ kind: 'dates', x: -6, z: -11.1, size: 0.7, turn: 0.3 });
  props.push({ kind: 'dates', x: 6, z: 11.1, size: 0.7, turn: 1.2 });

  const obstacles: Obstacle[] = [
    ...tables.map((entry): Obstacle => ({ kind: 'circle', x: entry.x, z: entry.z, r: TABLE_RADIUS })),
    ...diwans.flatMap(diwanObstacles),
    ...lamps.map((lamp): Obstacle => ({ kind: 'circle', x: lamp.x, z: lamp.z, r: 0.35 })),
  ];
  return {
    id: 'persian-salon',
    name: 'Persian salon',
    bounds: { minX: -18, minZ: -12, maxX: 18, maxZ: 12 },
    tables,
    diwans,
    props,
    obstacles,
    rugSize: 6.4,
    runner: { minX: -18, minZ: -0.9, maxX: 18, maxZ: 1.9 },
    portal: { x: 18, z: 0.5, width: 3.6, label: 'To the tarot tent, quiz hall and party pit' },
    spawn: { x: 15.5, z: 0.5 },
  };
}

export const salon = buildSalon();

/** The table whose rug contains a point, if any. */
export function tableAt(zone: Zone, point: Point) {
  const half = zone.rugSize / 2;
  return zone.tables.find((entry) => Math.abs(point.x - entry.x) <= half && Math.abs(point.z - entry.z) <= half) ?? null;
}

/** The nearest table within `reach` of a point, if any. */
export function nearestTable(zone: Zone, point: Point, reach: number) {
  let best: SalonTable | null = null;
  let bestDistance = reach;
  for (const entry of zone.tables) {
    const distance = Math.hypot(point.x - entry.x, point.z - entry.z);
    if (distance <= bestDistance) {
      best = entry;
      bestDistance = distance;
    }
  }
  return best;
}
