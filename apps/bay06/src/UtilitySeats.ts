import type { BumperEnds } from './BumperEnds';

type Point = [number, number, number];
type Beam = Pick<BumperEnds, 'roll'> & {
  floor: number;
  top: number;
  edge: number;
  inner: number;
  profile: (z: number) => number;
  brace?: (side: number, u: number, v: number) => Point;
};

// Distances are in metres, measured on the stock meshes in vehicle space.
// On the EV this seats the cosmetic tips on the guard, below the moving gate.
export function utilityOutlet(id: string): [number, number] | undefined {
  if (id === 'cmu000588') return [2.752, 1.116];
  if (id === 'cmu000959') return [2.931, 1.125];
  if (id === 'rangerev') return [1.352, 0.693];
  if (id === 'rangerxp') return [1.48, 0.715];
}

// The outer sheet is raised well above the tyres on this lifted truck.
// Use the cut line at the fender, including its offset from the hub and
// the flatter crown. The short return lands at the stock rocker.
export function suburbanArch(axle: number) {
  return axle < 0
    ? { centre: 1.004, shift: -0.032, radius: 0.449, drop: 0.016, rise: -0.018, power: 0.588 }
    : { centre: 1.041, shift: -0.075, radius: 0.455, drop: 0.014, rise: -0.046, power: 0.589 };
}

// Raised 1979 F-600. These are separate fits to the stamped front fenders
// and the rear dually box. The tyres are over 350 mm below the lip.
export function liftedArch(id: string, axle: number) {
  if (id === 'cmu000588') return suburbanArch(axle);
  if (id === 'cmu000959')
    return axle < 0
      ? { centre: 1.121, shift: -0.014, radius: 0.498, drop: 0.01, rise: -0.076, power: 0.768 }
      : { centre: 1.141, shift: 0.026, radius: 0.447, drop: 0.01, rise: -0.091, power: 1.111 };
}

function beam(
  front: boolean,
  floor: number,
  top: number,
  edge: number,
  inner: number,
  depth: (t: number) => number,
): Beam {
  const sign = front ? -1 : 1;
  return {
    floor,
    top,
    edge,
    inner,
    profile: (z) => depth(Math.min(1, Math.abs(z) / edge)),
    // A full-height, rolled end cap. Follow the face of the selected
    // bumper all the way back to the same flange as the top and bottom.
    roll: ([x, y, z], u) => {
      const angle = Math.PI * 0.5 * u;
      const end = Math.min(inner, Math.abs(x) - 0.052);
      return [x + (sign * end - x) * Math.sin(angle), y, z * (1 - 0.073 * (1 - Math.cos(angle)))];
    },
  };
}

// The factory carrier tubes leave with the removable rear guard. The XP
// has two low frame rails and the EV has a much higher centre crossmember.
// Both measured footprints fit a 36 mm tube. Mitre its far end to the
// slope of the upper return instead of stopping below the guard.
function carrier(start: Point, end: Point): NonNullable<Beam['brace']> {
  return (side, u, v) => {
    const angle = 2 * Math.PI * v;
    const rise = 0.018 * Math.sin(angle);
    return [
      start[0] + (end[0] - rise - start[0]) * u,
      start[1] + rise + (end[1] - start[1] - 1.15 * rise) * u,
      side * (start[2] + (end[2] - start[2]) * u + 0.018 * Math.cos(angle)),
    ];
  };
}

export function utilityBumper(id: string, front: boolean): Beam | undefined {
  if (id === 'cheblazerk5') {
    // The quarter panels run nearly straight across both ends. The
    // recessed undertray is much narrower than either unbolted beam.
    return front
      ? beam(true, 0.474, 0.777, 0.987, 2.152, (t) => 2.304 - 0.022 * t ** 6)
      : beam(false, 0.455, 0.715, 0.979, 2.15, (t) => 2.299 - 0.018 * t ** 6);
  }
  if (!front && id === 'zil130') {
    // Run 34 mm tubes from the last crossmember into the guard's upper
    // return, with 5 mm clearance under the lower corner of the lamp bar.
    return {
      ...beam(false, 0.348, 0.685, 1.122, 3.126, (t) => 3.266 - 0.078 * t ** 6),
      brace: (side, u, v) => {
        const angle = 2 * Math.PI * v;
        return [
          3.044 + 0.13 * u + 0.014 * Math.cos(angle),
          0.804 - 0.171 * u + 0.01 * Math.cos(angle),
          side * (0.32 + 0.017 * Math.sin(angle)),
        ];
      },
    };
  }
  if (front && id === 'cmu000222') {
    // The low point of the lifted Blazer is the skid plate. Fit the new
    // beam to its chrome crossmember above, with the corners swept back.
    return beam(
      true,
      0.588,
      0.929,
      0.819,
      1.897,
      (t) => 2.345 - 0.195 * t ** 1.72 - 0.19 * t ** 14,
    );
  }
  // These open-wheel noses have no stock apron outboard of the grille.
  // Terminate inside the steering envelope, directly below the lamp pods.
  if (id === 'rangerxp') {
    if (front) return beam(true, 0.422, 0.932, 0.541, 1.207, (t) => 1.451 - 0.023 * t ** 4);
    return {
      ...beam(false, 0.483, 0.782, 0.762, 1.329, (t) => 1.486 - 0.027 * t ** 6),
      brace: carrier([1.112, 0.47, 0.212], [1.388, 0.774, 0.3]),
    };
  }
  if (id === 'rangerev') {
    if (front) return beam(true, 0.369, 0.84, 0.445, 1.126, (t) => 1.342 - 0.069 * t ** 4);
    return {
      ...beam(false, 0.448, 0.752, 0.646, 1.175, (t) => 1.364 - 0.029 * t ** 6),
      brace: carrier([1.059, 0.664, 0.064], [1.245, 0.743, 0.266]),
    };
  }
}
