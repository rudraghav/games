import { salon, type Point, type Zone } from './layout';

export type Venue = 'dunes' | 'frat';
export type HouseTable = 'pong' | 'flip' | 'pool' | 'darts';
export type Stop = {
  id: HouseTable | 'palace' | 'canopy' | 'camp' | 'chai';
  name: string;
  detail: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  approach: Point;
};
export function isVenue(id: string): id is Venue {
  return id === 'dunes' || id === 'frat';
}

function station(
  id: Stop['id'],
  name: string,
  detail: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  dx: number,
  dz: number,
): Stop {
  return { id, name, detail, x, z, width, depth, approach: { x: x + dx, z: z + dz } };
}
export const stops: Record<Venue, Stop[]> = {
  dunes: [
    station(
      'palace',
      'Palace stage',
      'Dholak and bass under the arches',
      0,
      -9.98,
      9.8,
      3.9,
      0,
      3.42,
    ),
    station(
      'canopy',
      'Afterglow tent',
      'A late electronic set under canvas',
      -14.85,
      -4.6,
      5.85,
      4.95,
      0,
      3.65,
    ),
    station(
      'camp',
      'Desert camp',
      'Rest beside the fire and count the stars',
      -4.2,
      9.75,
      5.7,
      3.65,
      0,
      -2.94,
    ),
    station(
      'chai',
      'Chai stall',
      'Pick a hot drink for the walk back',
      14.9,
      8.6,
      4.3,
      2.3,
      0,
      -2.35,
    ),
  ],
  frat: [
    station('pong', 'Beer pong', 'Land a shot in every cup', -5.3, -4.45, 3.78, 1.86, 0, 2.1),
    station(
      'flip',
      'Flip cup',
      'Get three cups to land upside down',
      6.2,
      5.3,
      3.65,
      1.76,
      0,
      -2.1,
    ),
    station('pool', 'Pool', 'Race to sink four balls', -6.1, 5.4, 4.65, 2.7, 0, -2.48),
    station('darts', 'Darts', 'Score big with three throws', 5.4, -8.65, 3.05, 1.38, 0, 2.25),
  ],
};

// Preserve the stable table ids, seat indices and voice/party coordinates.
// Decorations, navigation, seating and the list read the same positions.
const seats: Record<Venue, [number, number][]> = {
  dunes: [
    [12, -7],
    [9.1, 6],
    [5.65, -3.77],
    [0.6, 6.55],
    [-7.35, -5.6],
    [-12, 6.5],
  ],
  frat: [
    [12.15, -6.35],
    [12.25, 6.5],
    [0, -7.2],
    [0, 7.05],
    [-12, -6.4],
    [-12.35, 5.65],
  ],
};
export function venueLayout(id: Venue, name: string): Zone {
  const spots = salon.spots.map((spot, i) => {
    const [x, z] = seats[id][i];
    return {
      ...spot,
      x,
      z,
      seats: spot.seats.map((p) => ({ x: x + p.x - spot.x, z: z + p.z - spot.z })),
    };
  });
  const anchors = salon.anchors
    .filter((a) => a.spot)
    .map((a) => {
      const idx = salon.spots.findIndex((s) => s.id === a.spot);
      return {
        ...a,
        x: a.x + spots[idx].x - salon.spots[idx].x,
        z: a.z + spots[idx].z - salon.spots[idx].z,
      };
    });
  const props = salon.props.filter((p) => p.kind === 'lamp');
  for (const [i, s] of spots.entries()) {
    props.push({ kind: 'table', x: s.x, z: s.z, size: 2.47, turn: 0 });
    for (const [j, p] of s.seats.entries()) {
      props.push({
        ...p,
        kind: (['cushion-indigo', 'cushion-red', 'cushion-saffron', 'cushion-turquoise'] as const)[
          (i + j) % 4
        ],
        size: 1.02,
        turn: Math.atan2(s.x - p.x, s.z - p.z),
      });
    }
  }
  const edges = salon.obstacles.filter((o) => o.kind === 'rect' && o.rect.minX >= 16.7);
  const obstacles: Zone['obstacles'] = [
    ...edges,
    ...salon.lamps.map((l) => ({ kind: 'circle' as const, ...l, r: 0.35 })),
    ...spots.map((s) => ({ kind: 'circle' as const, x: s.x, z: s.z, r: 1.15 })),
    { kind: 'circle', x: 0, z: 0.5, r: 1.35 },
    ...stops[id].map((s) => ({
      kind: 'rect' as const,
      rect: {
        minX: s.x - s.width / 2,
        maxX: s.x + s.width / 2,
        minZ: s.z - s.depth / 2,
        maxZ: s.z + s.depth / 2,
      },
    })),
  ];
  return {
    ...salon,
    id,
    name,
    spots,
    anchors,
    props,
    obstacles,
    diwans: [],
    spawn: { x: 3.1, z: 0.5 },
    rugSize: 5.4,
  };
}
export const nearStop = (point: Point, s: Stop) =>
  Math.hypot(point.x - s.approach.x, point.z - s.approach.z) < 2.1;
// Paint on the camera-facing apron to keep the sign visible below the roof
// or table. The camp sits against the south wall, so its sign faces the fire.
export const signZ = (s: Stop) => (s.id === 'camp' ? s.z - 3.24 : s.z + s.depth / 2 + 0.6);

export function atStop(zone: Venue, p: Point) {
  return stops[zone].find(
    (s) =>
      (Math.abs(p.x - s.x) <= s.width / 2 + 0.1 && Math.abs(p.z - s.z) <= s.depth / 2 + 0.2) ||
      (Math.abs(p.x - s.x) <= 2.35 && Math.abs(p.z - signZ(s)) <= 0.4),
  );
}
