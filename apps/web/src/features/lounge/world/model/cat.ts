import { findPath, type NavGrid } from './navigation';
import { seeded } from './random';
import type { Point, Zone } from './layout';

/**
 * The house cat (house-party plan B5): it naps on an empty cushion, then gets up and walks to
 * another, crossing the runner, and now and then curls up in its bed on the hearth.
 *
 * Where it is comes from the clock alone: time is cut into cycles counted from a fixed day,
 * each cycle a walk and then a nap, and each nap's spot comes from the cycle's number. Every
 * browser works out the same cat in the same place, with no messages at all. Who is sitting
 * where also comes from presence, which everyone shares: a cushion someone sits on sends the
 * cat to its bed instead. Under reduced motion it only sleeps, in its bed, without breathing.
 */

/** One walk and one nap. */
export const CAT_CYCLE_MS = 80_000;
/** An unhurried amble, in world units a second (people walk at 1.5). */
export const CAT_SPEED = 0.8;
/** Codex's two breathing poses and four walking poses, by frame time. */
export const CAT_SLEEP_FRAME_MS = 820;
export const CAT_WALK_FRAME_MS = 120;
/** Cycles count from 1 December 2026, the same for everyone. */
const EPOCH = Date.UTC(2026, 11, 1);

export interface CatSpot {
  /** A seat anchor's id, or `bed` for its bed on the hearth. */
  id: string;
  x: number;
  z: number;
}

export interface CatPose {
  x: number;
  z: number;
  mode: 'sleep' | 'walk';
  /** The cell in `cat.webp`: 0–1 asleep, 2–5 walking. */
  frame: number;
  /** While walking, the direction of travel on the floor (for facing left or right). */
  dx: number;
  dz: number;
  /** Where it naps (or is walking to). */
  spot: string;
}

/** Where the cat may nap: its bed and the tables' cushions, either side of the runner. */
export function catSpots(zone: Zone): { north: CatSpot[]; south: CatSpot[] } {
  const middle = (zone.runner.minZ + zone.runner.maxZ) / 2;
  const cushions = zone.anchors
    .filter((anchor) => anchor.kind === 'seat')
    .map((anchor) => ({ id: anchor.id, x: anchor.x, z: anchor.z }));
  return {
    north: [{ id: 'bed', ...zone.nook.bed }, ...cushions.filter((cushion) => cushion.z < middle)],
    south: cushions.filter((cushion) => cushion.z > middle),
  };
}

/**
 * The nap spot of cycle `cycle`: even cycles north of the runner, odd ones south, so every walk
 * crosses it. Every third north nap is in its bed.
 */
export function catSpot(spots: { north: CatSpot[]; south: CatSpot[] }, cycle: number): CatSpot {
  const random = seeded((cycle * 7919 + 17) >>> 0);
  if (cycle % 2 === 0) {
    if (cycle % 6 === 0) return spots.north[0];
    return spots.north[1 + Math.floor(random() * (spots.north.length - 1))];
  }
  return spots.south[Math.floor(random() * spots.south.length)];
}

function length(points: readonly Point[]) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1)
    total += Math.hypot(points[index].x - points[index - 1].x, points[index].z - points[index - 1].z);
  return total;
}

/** Walks already worked out, by cycle (a path is found once, not every frame). */
export type CatPaths = Map<number, Point[]>;

function walkOf(grid: NavGrid, from: CatSpot, to: CatSpot, cycle: number, paths: CatPaths): Point[] {
  let route = paths.get(cycle);
  if (!route) {
    const found = findPath(grid, from, to);
    route = [{ x: from.x, z: from.z }, ...(found.length ? found : [{ x: to.x, z: to.z }])];
    paths.set(cycle, route);
    // Keep only the walks around now.
    for (const key of paths.keys()) if (key < cycle - 2 || key > cycle + 2) paths.delete(key);
  }
  return route;
}

/** Where the cat is at `now` (milliseconds of wall-clock time): the same in every browser. */
export function catAt(
  now: number,
  zone: Zone,
  grid: NavGrid,
  options: { reducedMotion: boolean; occupied: ReadonlySet<string>; paths: CatPaths },
): CatPose {
  const bed = zone.nook.bed;
  if (options.reducedMotion) return { x: bed.x, z: bed.z, mode: 'sleep', frame: 0, dx: 0, dz: 0, spot: 'bed' };
  const spots = catSpots(zone);
  const cycle = Math.floor((now - EPOCH) / CAT_CYCLE_MS);
  const into = now - EPOCH - cycle * CAT_CYCLE_MS;
  const from = catSpot(spots, cycle - 1);
  const to = catSpot(spots, cycle);
  const route = walkOf(grid, from, to, cycle, options.paths);
  let left = (into / 1000) * CAT_SPEED;
  if (left < length(route)) {
    for (let index = 1; index < route.length; index += 1) {
      const a = route[index - 1];
      const b = route[index];
      const leg = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= leg || index === route.length - 1) {
        const k = leg > 0 ? Math.min(1, left / leg) : 1;
        return {
          x: a.x + (b.x - a.x) * k,
          z: a.z + (b.z - a.z) * k,
          mode: 'walk',
          frame: 2 + (Math.floor(into / CAT_WALK_FRAME_MS) % 4),
          dx: b.x - a.x,
          dz: b.z - a.z,
          spot: to.id,
        };
      }
      left -= leg;
    }
  }
  // Asleep where it arrived, unless someone has sat there: then in its bed.
  const taken = to.id !== 'bed' && options.occupied.has(to.id);
  const at = taken ? bed : to;
  return { x: at.x, z: at.z, mode: 'sleep', frame: Math.floor(into / CAT_SLEEP_FRAME_MS) % 2, dx: 0, dz: 0, spot: taken ? 'bed' : to.id };
}
