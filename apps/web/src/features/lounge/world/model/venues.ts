import { houseObstacles, houseRoom } from './house';
import { salon, type Point, type Zone } from './layout';
import { isTopDown, spotNear, type Outdoors, type Spot, type TopDownRoom } from './top-down';
import { topDown } from './top-down-rooms';

/** The two venues with the salon's outer walls. */
type Festival = 'dunes' | 'frat';
export type Venue = Festival | TopDownRoom;
export type HouseTable = 'pong' | 'flip' | 'pool' | 'darts';
export type HouseStop = 'bar' | 'dj' | 'dancefloor' | 'firepit' | 'loft';
export type Stop = {
  id: HouseTable | HouseStop | Outdoors | 'palace' | 'canopy' | 'camp' | 'chai';
  name: string;
  detail: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  approach: Point;
  /** What the button there says. Without one, being there is enough. */
  action?: string;
  /** How near counts as being there. */
  reach?: number;
};
export function isVenue(id: string): id is Venue {
  return id === 'dunes' || id === 'frat' || isTopDown(id);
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
/** A named place in a room seen from above, in the shape every venue uses. */
const fromSpot = ({ id, name, detail, action, reach, sign, x, z }: Spot): Stop => ({
  id,
  name,
  detail,
  action,
  reach,
  x: sign.x,
  z: sign.z,
  width: sign.w,
  depth: sign.d,
  approach: { x, z },
});
export const stops: Record<Venue, Stop[]> = {
  beach: topDown.beach.spots.map(fromSpot),
  fair: topDown.fair.spots.map(fromSpot),
  lodge: topDown.lodge.spots.map(fromSpot),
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
      4.15,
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
      9.3,
      2.3,
      2.3,
      0,
      -2.35,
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
      1.95,
    ),
  ],
  frat: [
    station('pong', 'Beer pong', 'Land a shot in every cup', -3.43, -3.9, 3.78, 1.86, 0, 2.1),
    station(
      'flip',
      'Flip cup',
      'Get three cups to land upside down',
      3.43,
      -3.9,
      3.65,
      1.76,
      0,
      2.1,
    ),
    station('pool', 'Pool', 'Race to sink four balls', -5.97, 6.2, 4.65, 2.7, 0, -2.48),
    station('darts', 'Darts', 'Score big with three throws', 5.4, -10.15, 3.05, 1.38, 0, 2.25),
    station(
      'bar',
      'Drinks bar',
      'Mix a drink at the downstairs bar',
      -13.1,
      -4.22,
      5.95,
      1.88,
      0,
      2.04,
    ),
    station(
      'dj',
      'DJ booth',
      'Pick a set for the dance floor',
      11.83,
      -4.22,
      4.47,
      1.88,
      -0.89,
      2.05,
    ),
    station(
      'dancefloor',
      'Dance floor',
      'Step onto the light tiles',
      15.66,
      -2.95,
      1.28,
      1.42,
      -2.54,
      1.72,
    ),
    station(
      'firepit',
      'Backyard bonfire',
      'Toast marshmallows and make s’mores',
      5.97,
      7.47,
      3.06,
      3.06,
      0,
      -2.39,
    ),
    station(
      'loft',
      'Vinyl loft',
      'Head upstairs and dig through the records',
      -5.35,
      -10.14,
      4.07,
      2.16,
      0,
      2.5,
    ),
  ],
};

// Preserve the stable table ids, seat indices and voice/party coordinates.
// Decorations, navigation, seating and the list read the same positions.
const seats: Record<Festival, [number, number][]> = {
  dunes: [
    [12, -7],
    [9.1, 6],
    [7.25, -3.6],
    [2.95, 7],
    [-7.35, -5.6],
    [-12, 6.5],
  ],
  frat: [
    [12.15, -8.76],
    [12.25, 6.5],
    [0, -8.78],
    [0, 7.05],
    [-12, -8.76],
    [-12.35, 6.45],
  ],
};
/** The procession: from the door to the stage, the Afterglow sail, the camp and the chai cart. */
export const route: [number, number][][] = [
  [
    [0, 0.5],
    [-1.2, 3.2],
    [-3.2, 5.4],
    [-4.2, 7.4],
  ],
  [
    [2, 1.6],
    [6, 3.2],
    [11.7, 3.6],
    [12, 7],
    [12, 9.8],
    [14.4, 10.6],
  ],
  [
    [-12, 0.6],
    [-13.4, 0.9],
    [-14.6, 0.5],
    [-14.85, -1],
  ],
];
/** The camp's two tents. Each opens toward the fire and the camera. */
export const campTents = [
  { x: -7.4, z: 8.95, yaw: 0.5 },
  { x: -1, z: 8.95, yaw: -0.5 },
];
/** Somewhere to sit by each venue's fire. They are nobody's table: no game starts from them. */
export const fireSeats: Record<Festival, Point[]> = {
  dunes: [
    { x: -5.65, z: 7.7 },
    { x: -2.75, z: 7.7 },
    { x: -6.3, z: 11 },
    { x: -2.1, z: 11 },
  ],
  frat: [
    { x: 3.72, z: 7.3 },
    { x: 8.22, z: 7.3 },
    { x: 4.5, z: 9.62 },
    { x: 7.44, z: 9.62 },
  ],
};
export function venueLayout(id: Festival, name: string): Zone {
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
  const hearth = stops[id].find((s) => s.id === 'firepit' || s.id === 'camp')!;
  for (const [i, p] of fireSeats[id].entries())
    anchors.push({
      ...p,
      id: `hearth:${i}`,
      kind: 'hearth',
      facing: Math.atan2(hearth.z - p.z, hearth.x - p.x),
      spot: null,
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
    ...(id === 'frat' ? houseObstacles : []),
    ...salon.lamps.map((l) => ({ kind: 'circle' as const, ...l, r: 0.35 })),
    ...spots.map((s) => ({ kind: 'circle' as const, x: s.x, z: s.z, r: 1.15 })),
    { kind: 'circle', x: 0, z: 0.5, r: 1.35 },
    ...(id === 'dunes' ? campTents : []).map((t) => ({ kind: 'circle' as const, ...t, r: 1.56 })),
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
  Math.hypot(point.x - s.approach.x, point.z - s.approach.z) < (s.reach ?? 2.1);
/** Where you are when you are at no place in particular. */
const between: Record<TopDownRoom, string> = {
  beach: 'On the island',
  fair: 'In the park',
  lodge: 'In the snow',
};
/** The name of the place someone is standing in, in the words the guide and the signs use. */
export function placeAt(zone: Venue, at: Point) {
  if (zone === 'frat') return houseRoom(at.x, at.z);
  if (isTopDown(zone)) return spotNear(topDown[zone].spots, at)?.name ?? between[zone];
  const stop = atStop(zone, at) ?? stops.dunes.find((s) => nearStop(at, s));
  if (stop) return stop.name;
  if (Math.hypot(at.x, at.z - 0.5) < 3.4) return 'Fountain court';
  return at.x > 14 && Math.abs(at.z - 0.5) < 2.5 ? 'Palace gate' : 'Open sand';
}
export function atStop(zone: Venue, p: Point) {
  // From above you tap the floor or a name. Whatever stands there is walked to, not opened.
  if (isTopDown(zone)) return undefined;
  // The luminous tiles are part of the dance-floor stop, just like its speaker.
  if (zone === 'frat' && p.x >= 9.76 && p.x <= 14.8 && p.z >= -3.02 && p.z <= -0.14)
    return stops.frat.find((s) => s.id === 'dancefloor');
  return stops[zone].find(
    (s) =>
      Math.abs(p.x - s.x) <= s.width / 2 + 0.1 && Math.abs(p.z - s.z) <= s.depth / 2 + 0.2,
  );
}
