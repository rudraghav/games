import { planZone, type FloorPlan } from './floor-plan';
import type { Obstacle, Point, Rect, Zone } from './layout';
import type { Line, Spot, TopDownRoom } from './top-down';

export const middle = { x: 0, z: 0.5 };
export const box = (x: number, z: number, w: number, d: number): Obstacle => ({
  kind: 'rect',
  rect: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 },
});
export const round = (x: number, z: number, r: number): Obstacle => ({ kind: 'circle', x, z, r });
export const solid = (rect: Rect): Obstacle => ({ kind: 'rect', rect });

/** The paving round a rectangle, as walls around a rink: each side, with a gap where you go in. */
export function rails({ minX, minZ, maxX, maxZ }: Rect, gap: { side: 'west' | 'east'; from: number; to: number }, wide = 0.3): Rect[] {
  const x = gap.side === 'west' ? { minX, maxX: minX + wide } : { minX: maxX - wide, maxX };
  const other = gap.side === 'west' ? { minX: maxX - wide, maxX } : { minX, maxX: minX + wide };
  return [
    { minX, maxX, minZ, maxZ: minZ + wide },
    { minX, maxX, minZ: maxZ - wide, maxZ },
    { ...other, minZ, maxZ },
    { ...x, minZ, maxZ: gap.from },
    { ...x, minZ: gap.to, maxZ },
  ];
}

/** The part of a room its layout needs at once. Its scenery loads with its paintings. */
export interface TopDownLayout {
  id: TopDownRoom;
  spots: readonly Spot[];
  zone: () => Zone;
}

type Extra = Pick<Zone, 'bounds' | 'portal' | 'arcade' | 'surfaces'> & {
  guestbook: Point;
  solid: readonly Obstacle[];
};

/**
 * A room seen from above, from its floor plan. The salon's own fixtures are not in it. Whatever
 * stands in the middle takes the same room as every landmark.
 */
export function topDownZone(plan: FloorPlan, extra: Extra): Zone {
  const zone = planZone(plan);
  return {
    ...zone,
    ...extra,
    nook: { ...zone.nook, x: 0 },
    guestbook: { ...zone.guestbook, ...extra.guestbook },
    obstacles: [
      ...zone.spots.map((s) => round(s.x, s.z, 1.15)),
      // Only the back of a bench is solid, so its seat stays open.
      ...plan.benches.map((b): Obstacle => {
        const along = b.facing === 'north' || b.facing === 'south';
        const back = b.facing === 'east' || b.facing === 'south' ? -1 : 1;
        return along
          ? box(b.x, b.z + back * 0.3, b.length, 1)
          : box(b.x + back * 0.5, b.z, 0.5, b.length);
      }),
      round(middle.x, middle.z, 1.35),
      ...extra.solid,
    ],
  };
}

/** Keep a value until it is wanted, then keep it for good. */
export function once<T>(make: () => T) {
  let made: { value: T } | null = null;
  return () => (made ??= { value: make() }).value;
}

export const outline = ({ minX, minZ, maxX, maxZ }: Rect): Line => [
  [minX, minZ],
  [maxX, minZ],
  [maxX, maxZ],
  [minX, maxZ],
];
