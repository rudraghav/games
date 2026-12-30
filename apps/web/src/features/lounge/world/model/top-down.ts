import type { Point, Rect } from './layout';

/**
 * A room seen from straight above. Its plan is flat data: areas of ground laid over each other,
 * painted objects placed on them, and named places to go. `top-down/room.ts` draws any plan.
 */

/** The rooms the camera looks straight down on. */
export const topDownRooms = ['beach', 'fair', 'lodge'] as const;
export type TopDownRoom = (typeof topDownRooms)[number];
/** What shows round each room until its ground has loaded: sea, dark grass, snow. */
export const around: Record<TopDownRoom, string> = {
  beach: '#2f9fae',
  fair: '#22332f',
  lodge: '#a9bdd2',
};
/** A small picture of the whole room, for the maps and the room picker. */
export const roomMap = (id: TopDownRoom) => '/lounge-top-down/' + id + '-map.webp';
export const isTopDown = (id: string): id is TopDownRoom =>
  (topDownRooms as readonly string[]).includes(id);

export type Line = readonly (readonly [number, number])[];
export type Ground = 'sand' | 'grass' | 'deck' | 'stone' | 'snow' | 'ice' | 'cobble';

/** An area of one ground. Areas that share a ground join without a seam where they touch. */
export interface Area {
  ground: Ground;
  points: Line;
  /** The border around it: its colour and how wide it is. */
  rim?: { colour: string; width: number };
  /** A colour laid over the painted ground, for a paler or a warmer version of it. */
  tint?: string;
  /** Feet wore this into the ground: a soft shade of this colour, with no edge of its own. */
  worn?: string;
}

/** A painted object. `size` is its painted width, before it is turned. */
export interface Item<Art extends string = string> extends Point {
  art: Art;
  size: number;
  turn?: number;
  /** Round things keep facing the viewer when a phone turns the map, so the light stays put. */
  upright?: boolean;
  /** How far it stands off the ground: the length of its shadow. */
  lift?: number;
  /** Above people's heads, such as a palm's crown. It fades while you are under it. */
  over?: boolean;
  /** Something that moves, by name. */
  live?: string;
}

/** Places in these rooms where being there is the point: you swim, you skate, you ride. */
export type Outdoors =
  | 'swim' | 'telescope' | 'trampoline' | 'hottub' | 'ball'
  | 'carousel' | 'bumpers' | 'teacups' | 'castle' | 'ducks'
  | 'lake' | 'spring' | 'igloo' | 'snowball';

/** Somewhere to go, with its name on the map and one thing to do there. */
export interface Spot extends Point {
  id: Outdoors | 'pong' | 'flip' | 'pool' | 'darts' | 'bar' | 'dj' | 'dancefloor' | 'firepit';
  name: string;
  /** What it is, in one line, for the list of places. */
  detail: string;
  /** The button there. Without one, being there is enough: you swim, you bounce, you kick. */
  action?: string;
  /** The object the name belongs to. The name stands just above it on screen. */
  sign: Point & { w: number; d: number };
  /** How near counts as being there. */
  reach: number;
}

/** Water to walk into: it ripples round everyone in it. */
export interface Pool {
  points: Line;
  /** Already in a painted object, such as a hot tub. Only the ripples are drawn. */
  painted?: boolean;
}

/** Evening: the ground and what stands on it darken to `shade`, but not near a lamp. */
export interface Evening {
  shade: string;
  lamps: readonly (Point & { r: number; colour?: string; strength?: number })[];
  /** Bulbs on a wire from one point to the next. */
  strings: readonly Line[];
}

export interface TopDownPlan<Art extends string = string> {
  /** What lies around the room: the sea, or more of one ground. */
  beyond: 'sea' | { ground: Ground; tint?: string };
  areas: readonly Area[];
  pools: readonly Pool[];
  walls: readonly Rect[];
  dance: { rect: Rect; tile: number } | null;
  items: readonly Item<Art>[];
  /** Step on it and you bounce. */
  springs: readonly (Point & { r: number })[];
  /** Small finds, hidden around the map. */
  finds: readonly (Point & { art: Art })[];
  /** Where the sand meets the sea. */
  coast?: Line;
  evening?: Evening;
  /** Snow falls, and people leave footprints in it. */
  snowfall?: boolean;
  /** Where a puck scores, and where it starts again. */
  goals?: readonly Rect[];
}

const round = (value: number) => Number(value.toFixed(3));

/** A soft closed shape: how far its edge is from its middle, in each direction. */
export function blob(
  { x, z }: Point,
  a: number,
  b: number,
  { square = 2, wobble = 0, seed = 0, steps = 96 } = {},
): Line {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i / steps) * Math.PI * 2;
    const r = (Math.abs(Math.cos(t) / a) ** square + Math.abs(Math.sin(t) / b) ** square) ** (-1 / square);
    const bend =
      1 +
      wobble *
        (0.5 * Math.sin(3 * t + seed) + 0.32 * Math.sin(5 * t + seed * 2.3) + 0.18 * Math.sin(9 * t + seed * 4.1));
    return [round(x + Math.cos(t) * r * bend), round(z + Math.sin(t) * r * bend)] as const;
  });
}

/** A rectangle with rounded corners. */
export function slab({ minX, minZ, maxX, maxZ }: Rect, radius = 0.5): Line {
  const corners = [
    [maxX - radius, maxZ - radius, 0],
    [minX + radius, maxZ - radius, 1],
    [minX + radius, minZ + radius, 2],
    [maxX - radius, minZ + radius, 3],
  ] as const;
  return corners.flatMap(([x, z, quarter]) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = (quarter + i / 12) * (Math.PI / 2);
      return [round(x + Math.cos(t) * radius), round(z + Math.sin(t) * radius)] as const;
    }),
  );
}

/** Whether a point is inside a closed shape. */
export function within(points: Line, x: number, z: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** The place someone is standing at: the nearest one in reach. */
export function spotNear(spots: readonly Spot[], at: Point) {
  let best: Spot | null = null;
  let near = Infinity;
  for (const spot of spots) {
    const distance = Math.hypot(spot.x - at.x, spot.z - at.z);
    if (distance <= spot.reach && distance < near) {
      best = spot;
      near = distance;
    }
  }
  return best;
}
