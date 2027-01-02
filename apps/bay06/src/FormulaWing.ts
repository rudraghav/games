import type { AeroKey } from './AeroFields';
import type { Group } from 'three';
import { removeReviewedParts } from './FactorySpoiler';
import { formulaSeats } from './FormulaSeats';
import { postSeat } from './FormulaBumperFit';
import type { Car } from './model';

type Point = [number, number, number];
type Skin = 'bumper' | 'aero' | 'trim' | 'alloy';
type Surface = (u: number, v: number) => Point;
type Panels = {
  part: AeroKey;
  patch: (finish: Skin, nx: number, ny: number, surface: Surface) => void;
};
type Seat = NonNullable<(typeof formulaSeats)[string]>;
type Wing = Pick<Car, 'model' | 'frontBumper' | 'grilleStyle' | 'splitter'>;

// Preserve the wire format. A competition wing uses the two existing nose
// slots for the airfoil pack and its optional turning vanes respectively.
export function usesWing(c: Wing) {
  return (
    !!formulaSeats[c.model] &&
    (c.frontBumper !== 'Stock' || c.grilleStyle !== 'Stock' || c.splitter > 0)
  );
}

export function detachFormulaWing(body: Group, c: Wing) {
  const seat = formulaSeats[c.model];
  if (!seat || !usesWing(c)) return 0;
  // Signatures refer to the original index, before surface smoothing or
  // clipping for lamps. Validate every constituent before replacing any.
  const removed = removeReviewedParts(body, seat.cuts);
  if (!removed && seat.afterRearWing) return removeReviewedParts(body, seat.afterRearWing);
  return removed;
}

// Number of adjustable flaps, relative rise, sweep and centre droop.
export const sections: Record<Car['frontBumper'], [number, number, number, number]> = {
  Stock: [2, 0.66, 0.12, 0.16],
  Street: [2, 0.73, 0.19, 0.25],
  Circuit: [4, 0.87, 0.17, 0.32],
  Rally: [1, 0.69, 0.1, 0.12],
  Touring: [2, 0.62, 0.25, 0.1],
  Sprint: [3, 0.77, 0.1, 0.35],
  GT: [3, 0.94, 0.23, 0.2],
  Drift: [2, 0.88, 0.28, 0.3],
  Heritage: [1, 0.5, 0.035, 0.03],
};
// Number, height, outwash and profile of the fences on each half.
export const vanes: Record<Car['grilleStyle'], [number, number, number, number]> = {
  Stock: [0, 0, 0, 0],
  Slats: [3, 0.39, 0.012, 0.2],
  Mesh: [5, 0.49, 0.026, 0.6],
  Vertical: [3, 0.68, 0, 0],
  Honeycomb: [4, 0.53, 0.035, 0.6],
  Crossbar: [2, 0.45, 0.03, 0.25],
  Intercooler: [6, 0.32, 0.01, 0.15],
  Split: [2, 0.65, -0.034, 0.45],
  Vane: [1, 0.66, 0.055, 0.2],
  Billet: [4, 0.41, 0, 0.05],
  Eggcrate: [5, 0.58, 0, 0],
  Chevron: [3, 0.52, -0.038, 0.6],
  Cascade: [4, 0.7, 0.024, 0.95],
  'Twin ports': [2, 0.57, 0.017, 0.05],
  Portholes: [3, 0.45, 0.02, 0.94],
  Fangs: [2, 0.77, 0.049, 0.86],
  Scales: [5, 0.54, 0.034, 0.92],
  Turbines: [6, 0.59, 0.028, 0.68],
};
export const finTitles: Record<Car['grilleStyle'], string> = {
  Stock: 'Stock',
  Slats: 'Slats',
  Mesh: 'Fan',
  Vertical: 'Upright',
  Honeycomb: 'Sweep',
  Crossbar: 'Twin',
  Intercooler: 'Fine',
  Split: 'Split',
  Vane: 'Single',
  Billet: 'Straight',
  Eggcrate: 'Stack',
  Chevron: 'Chevron',
  Cascade: 'Cascade',
  'Twin ports': 'Parallel',
  Portholes: 'Arched',
  Fangs: 'Fangs',
  Scales: 'Scales',
  Turbines: 'Turbines',
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const curve = (x: number) => Math.sin(Math.PI * x);

// A plate has two skins and four returns. Keeping separate patch boundaries
// gives the thin rolled edges crisp normals even at close camera distances.
function plate(
  p: Panels,
  finish: Skin,
  depth: number,
  n: number,
  s: Surface,
  seat?: (u: number, edge: number) => number,
) {
  const face =
    (d: number) =>
    (u: number, v: number): Point => {
      const [x, y, z] = s(u, v);
      return [x, v === 1 && seat ? seat(u, d) : y, z + (d * depth) / 2];
    };
  p.patch(finish, n, 2, face(1));
  p.patch(finish, n, 2, (u, v) => face(-1)(u, 1 - v));
  const width = seat ? 2 : 1;
  for (const h of [0, 1]) {
    p.patch(finish, n, width, (u, v) => face((v * 2 - 1) * (h ? 1 : -1))(u, h));
    p.patch(finish, 2, width, (u, v) => face((v * 2 - 1) * (h ? -1 : 1))(h, u));
  }
}

// Closed cambered section with a rounded leading edge and a fine trailing
// edge. Span, chord and incidence vary continuously along each plane.
function foil(p: Panels, finish: Skin, thickness: number, span: number, s: Surface) {
  const skin = (v: number, t: number, sign: number): Point => {
    const u = (1 - Math.cos(Math.PI * t)) / 2;
    const [x, y, z] = s(u, v);
    return [x, y + thickness * (sign * Math.sqrt(u) * (1 - u) * 1.3 - 0.28 * curve(u)), z];
  };
  for (const dir of [-1, 1]) {
    p.patch(finish, 12, span, (u, v) => skin(dir < 0 ? v : 1 - v, u, dir));
    p.patch(finish, 12, 1, (u, v) => skin(dir < 0 ? 0 : 1, u, dir * (1 - 2 * v)));
  }
}

// Include the full corner of the widened tyre at every steering angle.
// Size once so that the end plate does not move as the driver steers.
export function wingLimit(s: Seat) {
  const [axle, radius, halfWidth] = s.frontTyre;
  return Math.min(s.trailing, axle - Math.hypot(radius, halfWidth * 1.25) - 0.012);
}

export function formulaWing(p: Panels, c: Car, s: Seat, body: Group) {
  const [count, rise, sweep, droop] = sections[c.frontBumper];
  const h = s.height,
    span = s.halfSpan;
  const lead =
    s.lead - (c.frontBumper === 'Stock' ? 0 : c.shaping.frontBumper * 0.001) - 0.00072 * c.splitter;
  const trailing = wingLimit(s);
  const chord = trailing - lead;
  const nose = (r: number) => lead + sweep * chord * r * r;
  const aft = (r: number) => trailing - chord * (0.075 - 0.046 * r);
  const root = (r: number) => s.floor + h * (0.12 + droop * (r * r + 0.12 * curve(r * 2)));
  const section = (u: number, r: number): Point => [
    mix(nose(r), aft(r), u * 0.56),
    root(r) + h * u * 0.12,
    r * span,
  ];
  p.part = 'frontBumper';
  foil(p, 'bumper', 0.028, 48, (u, v) => section(u, 2 * v - 1));
  const seat = postSeat(body, s);
  for (const side of [-1, 1]) {
    const r = s.postZ / span;
    const foot = Math.min(0.84, Math.max(0.18, (s.postX - nose(r)) / ((aft(r) - nose(r)) * 0.56)));
    const [x, y] = section(foot, r);
    const dir = s.postY < y ? -1 : 1;
    plate(
      p,
      'aero',
      0.042,
      8,
      (u, v) => [
        mix(x, s.postX, v) + (u - 0.5) * mix(0.11, 0.075, v),
        mix(y - 0.006 * dir, s.postY, v),
        s.postZ * side,
      ],
      (u, d) => seat(side, d, u),
    );
    // The end plate follows the measured tyre-side limit. A small foot
    // wraps under the outer end of the main plane.
    const end = span - 0.005;
    const front = Math.max(lead, nose(1) - 0.018);
    const high = Math.min(1, rise + 0.118);
    plate(p, 'bumper', 0.014, 20, (u, v) => [
      mix(front, trailing, u) + v * chord * 0.03 * (1 - u) ** 6,
      s.floor +
        h *
          (0.025 + 0.046 * curve(u) + v * (high - 0.105 - 0.22 * (1 - u) ** 4 + 0.062 * curve(u))),
      end * side,
    ]);
    foil(p, 'aero', 0.013, 3, (u, v) => [
      mix(front, trailing, u),
      s.floor + h * (0.025 + 0.046 * curve(u)),
      (end - 0.052 + 0.059 * v) * side,
    ]);
    const start = 0.27;
    for (let i = 0; i < count; i++) {
      const a = i / count,
        b = (i + 1) / count;
      const flap = (u: number, q: number): Point => {
        const r = mix(start, 1, q);
        const t = mix(a, b, u);
        return [
          mix(nose(r), aft(r), 0.506 + 0.47 * t + 0.017 * (2 * u - 1)),
          mix(root(r) + 0.15 * h, s.floor + rise * h, t) +
            h * (0.022 * curve(u) + 0.023 * curve(q) - 0.043 * t * q ** 6),
          side * span * r,
        ];
      };
      foil(p, i === count - 1 ? 'bumper' : 'aero', 0.013, 20, flap);
    }
    // Two thin stays bridge all flap roots to the main plane.
    for (const r of [start + 0.01, 0.793]) {
      const lo = root(r) + 0.039 * h;
      plate(p, 'alloy', 0.007, 6, (u, v) => [
        mix(nose(r), aft(r), 0.385 + v * 0.45 + u * 0.144),
        mix(lo, s.floor + rise * h - 0.013, v),
        r * side * span,
      ]);
    }
  }
  if (c.grilleStyle === 'Stock') return;
  p.part = 'grilleStyle';
  const [n, size, bend, arc] = vanes[c.grilleStyle];
  for (const side of [-1, 1])
    for (let i = 0; i < n; i++) {
      const r = 0.425 + 0.454 * ((i + 0.5) / n);
      const extent = (h * size * (1 - (0.52 * arc * i) / n) * c.shaping.grilleStyle) / 100;
      plate(p, 'trim', 0.009, 16, (u, v) => {
        const [x, y, z] = section(0.081 + 0.731 * u, r + bend * u * u);
        return [
          x + v * 0.033 * (1 - u) ** 2,
          y - 0.006 + v * (0.009 + extent * (0.35 + 0.54 * u + 0.47 * arc * curve(u))),
          side * z,
        ];
      });
    }
}
