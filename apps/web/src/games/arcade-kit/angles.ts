/** An angle brought into the half turn either side of zero. */
export const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

/** The arrow that points the way: 0 is ahead, and angles grow to the right. */
export const compassArrow = (angle: number) =>
  arrows[((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8];

/** How far a target is from the crosshair, in radians. */
export type Offset = { across: number; up: number };

/** The target nearest the crosshair inside a cone. Callers leave out those behind cover. */
export function nearestToSight(targets: Iterable<Offset>, cone: number) {
  let best: Offset | undefined;
  let closest = cone;
  for (const target of targets) {
    const off = Math.hypot(target.across, target.up);
    if (off >= closest) continue;
    closest = off;
    best = target;
  }
  return best;
}
