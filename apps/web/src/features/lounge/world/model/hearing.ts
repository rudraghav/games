import { houseWalls, type Wall } from './house';
import type { Point } from './layout';
import { withinEarshot } from './presence';

/**
 * Who can hear whom: close by, with no wall in between. The server decides the voice audience
 * with the same walls (`backend/app/rooms/party_walls.py`); a test keeps the two lists equal.
 */
export const soundWalls: Partial<Record<string, readonly Wall[]>> = { frat: houseWalls };

/** Whether the straight line from a to b passes through this wall's rectangle. */
function crosses(a: Point, b: Point, wall: Wall) {
  let enter = 0;
  let leave = 1;
  for (const [start, step, low, high] of [
    [a.x, b.x - a.x, wall.x - wall.w / 2, wall.x + wall.w / 2],
    [a.z, b.z - a.z, wall.z - wall.d / 2, wall.z + wall.d / 2],
  ]) {
    if (step === 0) {
      if (start < low || start > high) return false;
      continue;
    }
    const first = (low - start) / step;
    const second = (high - start) / step;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
    if (enter > leave) return false;
  }
  return true;
}

export function wallBetween(zone: string, a: Point, b: Point) {
  return Boolean(soundWalls[zone]?.some((wall) => crosses(a, b, wall)));
}

export function canHear(zone: string, a: Point, b: Point) {
  return withinEarshot(a, b) && !wallBetween(zone, a, b);
}
