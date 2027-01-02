// These vehicles have an exposed step with air above it. Measure
// its flange independently of the wheel track or a closed door skin.
type Point = [number, number, number];
type Section = {
  span: [number, number];
  top: number;
  rise?: number;
  taper?: number;
  reach: [number, number];
  drop: number;
  scale: number;
};
const rails: Partial<Record<string, Section>> = {
  // Fit the cab flange on each lorry. The gap between the cab and bed
  // has no rocker. On the M25 the front wheel runs below the doors.
  // The Isetta's shell tapers rapidly towards its inboard rear wheels.
  isetta57: {
    span: [-0.315, 0.477],
    top: 0.28,
    reach: [0.682, 0.686],
    taper: 0.066,
    drop: 0.081,
    scale: 0.34,
  },
  ram1500big23: {
    span: [-1.303, 0.906],
    top: 0.468,
    reach: [0.982, 0.982],
    drop: 0.109,
    scale: 0.54,
  },
  dmiipace: { span: [-0.963, 1.04], top: 0.532, reach: [0.95, 0.95], drop: 0.214, scale: 0.47 },
  che3100: { span: [-0.839, 0.705], top: 0.29, reach: [0.934, 0.934], drop: 0.091, scale: 0.4 },
  dmirx8: { span: [-0.978, 0.902], top: 0.334, reach: [0.89, 0.89], drop: 0.144, scale: 0.5 },
  // The Canter box rail is offset from the cab. Both sides have a flat
  // rolled flange at 705 mm but their outer faces differ by 75 mm.
  mitsfusocanter: {
    span: [-1.08, 0.852],
    top: 0.705,
    reach: [0.812, 0.887],
    drop: 0.091,
    scale: 0.44,
  },
  porterbox: { span: [-1.085, -0.84], top: 0.552, reach: [0.804, 0.804], drop: 0.122, scale: 0.46 },
  carry19: { span: [-0.245, 0.87], top: 0.73, reach: [0.891, 0.891], drop: 0.103, scale: 0.42 },
  zil130: { span: [-1.59, -0.886], top: 1.008, reach: [0.934, 0.936], drop: 0.101, scale: 0.43 },
  multim25: { span: [-1.475, -0.452], top: 0.831, reach: [0.75, 0.75], drop: 0.078, scale: 0.34 },
  // The F-1 steel edge climbs 30.7 mm per metre. The Phaeton's
  // horizontal section starts behind the side-mounted spare wheels.
  dmif1: {
    span: [-0.74, 0.74],
    top: 0.378,
    rise: 0.0454,
    reach: [0.894, 0.894],
    drop: 0.088,
    scale: 0.52,
  },
  dmipack: { span: [-0.264, 1.098], top: 0.393, reach: [0.91, 0.91], drop: 0.086, scale: 0.53 },
  // The two running boards are offset 27 mm from one another.
  cmu000588: { span: [-1.224, 0.82], top: 0.816, reach: [1.046, 1.019], drop: 0.113, scale: 0.6 },
  // F-600 twin running boards project over 20 cm past the lifted cab.
  cmu000959: { span: [-1.39, 0.84], top: 0.705, reach: [1.161, 1.175], drop: 0.108, scale: 0.52 },
  rangerxp: { span: [-0.661, 0.367], top: 0.347, reach: [0.846, 0.846], drop: 0.092, scale: 0.392 },
  rangerev: { span: [-0.604, 0.201], top: 0.365, reach: [0.692, 0.691], drop: 0.092, scale: 0.392 },
};

export function utilitySill(id: string) {
  const rail = rails[id];
  if (!rail) return;
  const { span, top, reach, drop, scale, rise = 0, taper = 0 } = rail;
  const [start, end] = span;
  const depth = (side: number, u: number) => {
    // The Isetta's engine cooling scoop projects from the left side only.
    const bulge =
      id === 'isetta57' && side < 0 ? 0.049 * Math.exp(-(((u - 0.825) / 0.118) ** 2)) : 0;
    return reach[side < 0 ? 0 : 1] - taper * u + bulge;
  };
  return {
    span,
    floor: top - drop,
    // Keep the mounting edge and both original end caps. Remove the
    // lower face of the step without cutting through the footwell.
    cuts: (side: number): [Point, Point][] => {
      // Step the lower cut along the rise. Each step stays below the
      // contact line and only the outside ends retain their end caps.
      const n = Math.max(1, Math.ceil(Math.max(rise, taper) / 0.01));
      const x = (i: number) => start + 0.011 + ((end - start - 0.022) * i) / n;
      return Array.from({ length: n }, (_, i) => [
        [x(i), top - drop + (i * rise) / n, side * (depth(side, (i + 1) / n) - 0.082)],
        [x(i + 1), top - 0.006 + (i * rise) / n, side * (depth(side, i / n) + 0.036)],
      ]);
    },
    surface: (
      side: number,
      u: number,
      v: number,
      d: number,
      flare: number,
      nominal: number,
      step: boolean,
    ): Point => {
      // Follow the mounting line along the cab. Sculpt the lower edge instead,
      // maintaining enough ground clearance for even the tallest duct.
      const y = top + rise * u - (drop + scale * (nominal - 0.091)) * (1 - v);
      const roll = 0.006 * (1 - (2 * v - 1) ** 6);
      const bevel = 0.006 * Math.max(0, 1 - 20 * Math.min(u, 1 - u));
      const z =
        depth(side, u) + (step ? 0.089 : 0) + roll + flare * (1 - v) * (1 - 0.34 * v) - bevel;
      return [start + (end - start) * u, y, side * (z + d)];
    },
  };
}
