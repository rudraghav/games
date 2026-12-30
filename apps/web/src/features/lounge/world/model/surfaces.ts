import type { Point } from './layout';
import { within, type Line } from './top-down';

/**
 * Floors that change how you move. Ice and a bumper car rink let you slide. A ride turns, and
 * whoever stands still on it goes round with it. Plain numbers, no drawing.
 */
export interface Ride extends Point {
  kind: 'ride';
  r: number;
  /** Radians a second. A clock that everyone shares is not needed: each person is carried from
   * where they stopped, at the same speed as the floor under them. */
  speed: number;
}
export type Surface = Ride | { kind: 'ice' | 'rink'; points: Line };

export interface Floored {
  surfaces?: readonly Surface[];
}

/** How much of your usual start and stop each floor allows. */
export const GRIP = { ice: 0.13, rink: 0.3, floor: 1 } as const;
/** A walk you tapped keeps more of it, so that you still stop where you tapped. */
const STEADY = 0.55;

export function surfaceAt(zone: Floored, at: Point): Surface | null {
  for (const surface of zone.surfaces ?? [])
    if (
      surface.kind === 'ride'
        ? Math.hypot(at.x - surface.x, at.z - surface.z) <= surface.r
        : within(surface.points, at.x, at.z)
    )
      return surface;
  return null;
}

export function rideAt(zone: Floored, at: Point): Ride | null {
  const surface = surfaceAt(zone, at);
  return surface?.kind === 'ride' ? surface : null;
}

export function gripAt(zone: Floored, at: Point, walking: boolean) {
  const surface = surfaceAt(zone, at);
  if (!surface || surface.kind === 'ride') return GRIP.floor;
  return walking ? Math.max(STEADY, GRIP[surface.kind]) : GRIP[surface.kind];
}

/** Where a ride has carried someone after this many seconds. */
export function carried(ride: Ride, { x, z }: Point, seconds: number): Point {
  const turn = ride.speed * seconds;
  const dx = x - ride.x;
  const dz = z - ride.z;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { x: ride.x + dx * c - dz * s, z: ride.z + dx * s + dz * c };
}

/** How near two bumper cars come before they bounce, and how hard. Slower than a run, so that
 * other people's devices still believe the move. */
export const BUMP = 1.5;
const BOUNCE = 3.3;

/** The push from the nearest car you just hit, or null. */
export function bump(self: Point, others: readonly Point[]): Point | null {
  let best = BUMP;
  let push: Point | null = null;
  for (const other of others) {
    const dx = self.x - other.x;
    const dz = self.z - other.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= best) continue;
    best = distance;
    push = distance < 1e-4 ? { x: BOUNCE, z: 0 } : { x: (dx / distance) * BOUNCE, z: (dz / distance) * BOUNCE };
  }
  return push;
}
