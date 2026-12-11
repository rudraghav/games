import type { Point, Zone } from './layout';

/**
 * The fire's crackle (house-party B5), as loud as you are close: pure, so the sound player only
 * ever hears a level from 0 (silent: it stops) to 1. Full on the hearth's cushions, fading with
 * the square of the distance, gone halfway across the room.
 */

/** Closer than this to the firebox, the crackle is at its full (still quiet) level. */
export const NEAR = 2.5;
/** Farther than this, it is silent and stops. */
export const FAR = 10;

/** Where the fire burns: the painted firebox at the middle of the north wall's nook. */
export function firePoint(zone: Zone): Point {
  return { x: zone.nook.x, z: zone.bounds.minZ + 0.6 };
}

/** The crackle's level for someone standing `distance` units from the fire. */
export function crackleLevel(distance: number): number {
  if (!Number.isFinite(distance) || distance >= FAR) return 0;
  if (distance <= NEAR) return 1;
  const far = (distance - NEAR) / (FAR - NEAR);
  return (1 - far) ** 2;
}

/** The level for a position; 0 when the page is hidden, so a background tab is quiet. */
export function crackleAt(zone: Zone, at: Point, hidden: boolean): number {
  if (hidden) return 0;
  const fire = firePoint(zone);
  return crackleLevel(Math.hypot(at.x - fire.x, at.z - fire.z));
}
