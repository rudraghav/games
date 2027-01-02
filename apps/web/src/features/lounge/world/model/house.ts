import type { Obstacle, Point } from './layout';

// The mezzanine and twin flights never overlap another walkable surface.
// This gives every visitor the same floor from the existing x,z presence data.
export const loftEdge = -5.5;
export const loftRise = 1.8;
export const stairsFoot = -1.5;
export const stairsX = 7.75;
export const stairWidth = 3;
export const backyard = { left: 2.97, right: 8.95, gate: 2.72 };
export const houseStair = (x: number) => Math.abs(Math.abs(x) - stairsX) <= stairWidth / 2;

export function houseHeight(x: number, z: number) {
  if (z <= loftEdge) return loftRise;
  return z < stairsFoot && houseStair(x)
    ? (loftRise * (stairsFoot - z)) / (stairsFoot - loftEdge)
    : 0;
}

export function houseRoom(x: number, z: number) {
  if (z <= loftEdge)
    return x < -2.95 ? 'Vinyl loft' : x > 2.95 ? 'Darts gallery' : 'Chapter library';
  if (z < stairsFoot && houseStair(x)) return 'Gallery stairs';
  if (z < 0 && x < -stairsX) return 'Drinks bar';
  if (z < 0 && x > stairsX) return 'Dance floor';
  if (z < stairsFoot) return 'Cup hall';
  if (z > backyard.gate) {
    if (x < -backyard.right) return 'West card room';
    if (x < -backyard.left) return 'Billiards room';
    if (x > backyard.right) return 'Arcade room';
    return x > backyard.left ? 'Backyard' : 'Card room';
  }
  return 'Trophy hall';
}

type XYZ = Point & { y: number };

// Pick against the raised floor first, then either stair slope, then ground.
// Targets on a riser resolve to the ramp centreline in the movement model.
export function houseFloorRay(origin: XYZ, direction: XYZ): Point | null {
  if (direction.y >= 0) return null;
  const at = (t: number) => ({ x: origin.x + t * direction.x, z: origin.z + t * direction.z });
  const deck = (loftRise - origin.y) / direction.y;
  if (deck >= 0) {
    const p = at(deck);
    if (p.z <= loftEdge) return p;
  }
  const slope = loftRise / (stairsFoot - loftEdge);
  const ramp = (slope * (stairsFoot - origin.z) - origin.y) / (direction.y + slope * direction.z);
  if (ramp >= 0 && Number.isFinite(ramp)) {
    const p = at(ramp);
    if (houseStair(p.x) && p.z >= loftEdge && p.z <= stairsFoot) return p;
  }
  const ground = -origin.y / direction.y;
  return ground >= 0 ? at(ground) : null;
}

/** The spaces whose floor is not all on one level. */
const raised: Partial<Record<string, { height: typeof houseHeight; ray: typeof houseFloorRay }>> = {
  frat: { height: houseHeight, ray: houseFloorRay },
};
export const floorHeight = (zone: string, x: number, z: number) => raised[zone]?.height(x, z) ?? 0;
/** Where a ray meets the floor; undefined when the floor is flat. */
export const raisedFloorRay = (zone: string) => raised[zone]?.ray;

// Thin cutaway walls share the same segments as navigation. Leave gaps at
// each staircase, at the portal and around the trophy's gathering circle.
export type Wall = {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'edge' | 'stair' | 'wood' | 'fence';
};
export const houseWalls: Wall[] = [];
function wall(x: number, z: number, w: number, d: number, kind: Wall['kind']) {
  houseWalls.push({ x, z, w, d, kind });
}
for (const side of [-1, 1]) {
  for (const x of [stairsX - stairWidth / 2, stairsX + stairWidth / 2]) {
    wall(side * x, (stairsFoot + loftEdge) / 2, 0.16, stairsFoot - loftEdge, 'stair');
  }
  const x = stairsX + stairWidth / 2;
  wall((side * (18 + x)) / 2, loftEdge, 18 - x, 0.23, 'edge');
  wall(side * backyard.left, 8.15, 0.18, 7.7, side > 0 ? 'fence' : 'wood');
  wall(side * 11.8, backyard.gate, 5.7, 0.2, 'wood');
  wall(side * 3.59, backyard.gate, 1.24, 0.2, side > 0 ? 'fence' : 'wood');
}
wall(0, loftEdge, 2 * stairsX - stairWidth, 0.23, 'edge');
wall(backyard.right, 7.36, 0.18, 9.28, 'fence');
wall(7.82, backyard.gate, 2.26, 0.2, 'fence');
wall(-7.65, backyard.gate, 2.6, 0.2, 'wood');
wall(-16.95, backyard.gate, 2.1, 0.2, 'wood');
wall(-8.98, 7.5, 0.18, 5.45, 'wood');
export const houseObstacles: Obstacle[] = houseWalls.map(({ x, z, w, d }) => ({
  kind: 'rect',
  rect: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 },
}));
