import type { DanceStep } from './party-dance';

const TAU = Math.PI * 2;

/**
 * Screen-relative offsets for the painted medallion, in world units. Contact
 * points, names, pick targets and positional sound all stay on the actual feet.
 * The 16-beat clock can wrap or skip frames without resetting anyone's step.
 */
export function dancePose(step: DanceStep, beat: number, seated: boolean, reduced: boolean) {
  if (reduced || !Number.isFinite(beat))
    return { side: 0, rise: 0, lean: 0, turn: 0, ornament: 0.45, size: 1 };

  const half = Math.PI * beat;
  const swing = Math.sin(half);
  const pulse = Math.cos(TAU * beat);
  const accent = (1 + Math.cos(half / 2)) / 2;
  // Feet alternate. A short grounded interval separates the take-offs.
  const flight = Math.max(0, (1 - pulse) * 0.625 - 0.25);
  const jump = flight * (2 - flight);
  const reach = seated ? 0 : 1;
  const size = 1 + ((0.045 + 0.025 * accent) * (1 + pulse)) / 2;

  switch (step) {
    case 'sway':
      return {
        side: reach * 0.125 * swing,
        rise: reach * 0.052 * (1 - swing * swing),
        lean: -0.18 * Math.sin(half - 0.38),
        turn: 0.12 * swing,
        ornament: 0.45 - 0.5 * swing,
        size,
      };
    case 'bounce':
      return {
        side: reach * 0.06 * swing,
        rise: reach * (0.165 + 0.075 * accent) * jump,
        lean: 0.14 * swing,
        turn: -0.08 * swing,
        ornament: 0.45 + 0.28 * pulse,
        size,
      };
    case 'spin': {
      // The glints take the full turn while the face banks, still readable.
      const angle = half - 0.52 * swing;
      return {
        side: reach * 0.11 * Math.sin(angle),
        rise: reach * 0.065 * (1 - Math.cos(angle)),
        lean: 0.21 * Math.sin(angle),
        turn: -0.29 * Math.cos(angle),
        ornament: 0.45 - angle,
        size,
      };
    }
  }
}
