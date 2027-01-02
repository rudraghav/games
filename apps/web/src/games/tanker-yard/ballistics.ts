// Where a shot goes: rays against the walls, the furniture and the bodies of zombies.
import { BOXES, WALL, type Entry, type EntryWall, type Vec3 } from './room';
import type { Part, Player, Zombie } from './state';

/** How far a shot flies when nothing stops it. */
const RANGE = 60;
const ROOF = 3.05;

export type Shape = { c: Vec3; r: number; part: Part };

/** Hit shapes follow the body: balls for the head, chest, belly, hips and legs. */
export function shapes(zombie: Pick<Zombie, 'x' | 'y' | 'z' | 'yaw' | 'size' | 'crawl'>): Shape[] {
  const facingX = Math.sin(zombie.yaw);
  const facingZ = Math.cos(zombie.yaw);
  const { size } = zombie;
  const ball = (forward: number, height: number, radius: number, part: Part): Shape => ({
    c: [zombie.x + facingX * forward, zombie.y + height * size, zombie.z + facingZ * forward],
    r: radius * size,
    part,
  });
  if (zombie.crawl) {
    return [
      ball(0.72, 0.42, 0.17, 'head'),
      ball(0.4, 0.28, 0.24, 'body'),
      ball(0, 0.2, 0.22, 'body'),
    ];
  }
  return [
    ball(0.27, 1.69, 0.15, 'head'),
    ball(0.17, 1.38, 0.25, 'body'),
    ball(0.08, 1.12, 0.22, 'body'),
    ball(0, 0.88, 0.21, 'body'),
    ball(0.03, 0.58, 0.19, 'legs'),
    ball(0.03, 0.25, 0.18, 'legs'),
  ];
}

/** The unit direction the player is aiming in. */
export function aimRay(player: Pick<Player, 'yaw' | 'pitch'>, spreadX = 0, spreadY = 0): Vec3 {
  const yaw = player.yaw + spreadX;
  const pitch = player.pitch + spreadY;
  const level = Math.cos(pitch);
  return [-Math.sin(yaw) * level, Math.sin(pitch), -Math.cos(yaw) * level];
}

export const pointAlong = (origin: Vec3, dir: Vec3, distance: number): Vec3 => [
  origin[0] + dir[0] * distance,
  origin[1] + dir[1] * distance,
  origin[2] + dir[2] * distance,
];

/** Distance to a ball, or Infinity when the ray misses it or starts inside it. */
export function ballDistance(origin: Vec3, dir: Vec3, centre: Vec3, radius: number) {
  const x = origin[0] - centre[0];
  const y = origin[1] - centre[1];
  const z = origin[2] - centre[2];
  const b = x * dir[0] + y * dir[1] + z * dir[2];
  const q = b * b - (x * x + y * y + z * z - radius * radius);
  if (q < 0) return Infinity;
  const distance = -b - Math.sqrt(q);
  return distance > 0 ? distance : Infinity;
}

type Surface = EntryWall | 'left' | 'floor' | 'roof';

function throughOpening(entries: readonly Entry[], surface: Surface, [x, y, z]: Vec3) {
  return entries.some((entry) => {
    if (entry.wall !== surface) return false;
    const along = entry.wall === 'side' ? z : x;
    const [along0, along1, y0, y1] = entry.hole;
    return along > along0 && along < along1 && y > y0 && y < y1;
  });
}

/** Distance to the first wall or piece of furniture. Openings let the shot through. */
export function wallDistance(entries: readonly Entry[], origin: Vec3, dir: Vec3) {
  let nearest = RANGE;

  const testPlane = (axis: 0 | 1 | 2, plane: number, surface: Surface) => {
    if (Math.abs(dir[axis]) < 1e-6) return;
    const distance = (plane - origin[axis]) / dir[axis];
    if (distance <= 0 || distance >= nearest) return;
    if (throughOpening(entries, surface, pointAlong(origin, dir, distance))) return;
    nearest = distance;
  };
  testPlane(2, WALL.front + 0.12, 'front');
  testPlane(2, WALL.back - 0.1, 'back');
  testPlane(0, WALL.side - 0.1, 'side');
  testPlane(0, -WALL.side + 0.1, 'left');
  testPlane(1, 0, 'floor');
  testPlane(1, ROOF, 'roof');

  for (const [x0, x1, z0, z1, height] of BOXES) {
    const slabs = [
      [x0, x1],
      [0, height],
      [z0, z1],
    ];
    let enter = 0;
    let leave = nearest;
    let hit = true;
    slabs.forEach(([low, high], axis) => {
      if (Math.abs(dir[axis]) < 1e-9) {
        if (origin[axis] < low || origin[axis] > high) hit = false;
        return;
      }
      const toLow = (low - origin[axis]) / dir[axis];
      const toHigh = (high - origin[axis]) / dir[axis];
      enter = Math.max(enter, Math.min(toLow, toHigh));
      leave = Math.min(leave, Math.max(toLow, toHigh));
    });
    if (hit && enter < leave && enter > 0) nearest = enter;
  }
  return nearest;
}
