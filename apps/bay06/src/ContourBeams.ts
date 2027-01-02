import type { Contour } from './LensSurface';

export const beamStyles = [
  'Halo',
  'Projector',
  'Matrix LED',
  'Blackout',
  'Sealed beam',
  'Le Mans',
  'Prism',
  'C signature',
  'Quad sport',
] as const;
type Beam = (typeof beamStyles)[number];
export function formedBeam(id: string, style: string) {
  if (id === 'r34') return beamStyles.find((s) => s === style);
}
type Finish = 'metal' | 'signal' | 'low' | 'trim' | 'amber' | 'housing';
type Point = Contour['point'];
type Grid = (
  key: Finish,
  nx: number,
  ny: number,
  at: (u: number, v: number) => ReturnType<Point>,
) => void;
type Rail = (
  key: Finish,
  start: number,
  end: number,
  centre: (u: number) => number,
  size: number,
  depth: number,
  slant?: number,
  res?: number,
) => void;

// Express the emitter and its retaining hardware on the same surface as the
// lens. Constant-height rectangles cut the bonnet or miss the outboard end.
export function contourBeams(
  style: Beam,
  width: number,
  point: Point,
  bed: number,
  sample: Grid,
  rail: Rail,
) {
  const strip = (key: Finish, start: number, end: number, y: number, size: number, depth: number) =>
    rail(key, start, end, () => y, size, depth);
  if (style === 'Matrix LED') {
    const cols = 9;
    for (const level of [0.335, 0.619]) {
      for (let i = 0; i < cols; i++) {
        const u = 0.5 + (i - 4) * 0.094;
        for (const [key, half, height, depth] of [
          ['metal', 0.044, 0.254, 0.0015],
          ['housing', 0.04, 0.22, 0.003],
          ['low', 0.036, 0.189, 0.004],
          ['signal', 0.031, 0.154, 0.006],
        ] as const)
          rail(key, u - half, u + half, () => level, height, depth, 0.011, 5);
      }
    }
    strip('signal', 0.102, 0.907, 0.852, 0.056, 0.005);
    return;
  }
  if (style === 'Blackout') {
    strip('metal', 0.105, 0.899, 0.306, 0.022, 0.002);
    strip('signal', 0.12, 0.88, 0.359, 0.046, 0.004);
    return;
  }
  if (style === 'Prism') {
    for (let i = 0; i < 5; i++) {
      const u = 0.5 + (i - 2) * 0.172;
      // Four flat facets meet at the front vertex of each jewel.
      for (const side of [-1, 1])
        for (const up of [-1, 1])
          sample(i === 4 ? 'amber' : 'signal', 1, 1, (a, b) =>
            point(
              u + side * 0.075 * a,
              0.5 + up * (i % 2 ? 0.204 : 0.306) * b * (1 - a),
              bed + 0.002 + 0.006 * (1 - a) * (1 - b),
            ),
          );
    }
    for (const y of [0.15, 0.85]) strip('metal', 0.17, 0.83, y, 0.034, 0.002);
    return;
  }
  const count =
    style === 'Quad sport' ? 4 : style === 'C signature' || style === 'Projector' ? 1 : 2;
  for (let i = 0; i < count; i++) {
    const u =
      count === 1
        ? style === 'Projector'
          ? 0.71
          : 0.44
        : 0.5 + (i - (count - 1) / 2) * (0.864 / count);
    const [, bottom] = point(u, 0, 0),
      [, top] = point(u, 1, 0);
    const ry =
      count === 4
        ? 0.285
        : style === 'C signature'
          ? 0.226
          : style === 'Projector' || (style === 'Sealed beam' && !i)
            ? 0.331
            : 0.393;
    // Project the horizontal tangent perpendicular to the rising glass.
    // The contour's v axis also shifts with the height of the two lips.
    const [left, low] = point(u - 0.04, 0.5, 0);
    const [right, high] = point(u + 0.04, 0.5, 0);
    const rake = (point(u, 1, 0)[0] - point(u, 0, 0)[0]) / (top - bottom);
    const gradient = (right - left - rake * (high - low)) / (width * 0.08 * (1 + rake * rake));
    const aspect = Math.hypot(1, rake) / Math.hypot(1, gradient, rake * gradient);
    const rx = Math.min(0.382 / count, (ry * (top - bottom) * aspect) / width);
    const centreLine = (x: number) => {
      const y = (top + bottom) * 0.5 - (x - u) * width * rake * gradient;
      const base = point(x, 0, 0)[1];
      return (y - base) / (point(x, 1, 0)[1] - base);
    };
    const arc = (key: Finish, inner: number, outer: number, depth: number, dome = 0.001) =>
      sample(key, 48, 4, (a, b) => {
        const t = Math.PI * 2 * a,
          r = inner + (outer - inner) * b;
        return point(
          u + rx * r * Math.cos(t),
          centreLine(u + rx * r * Math.cos(t)) + ry * r * Math.sin(t),
          bed + depth + dome * Math.sin(Math.PI * b),
        );
      });
    arc('metal', 0.902, 1, 0.002);
    arc('trim', 0.02, 0.914, 0.002);
    if (style === 'Le Mans' || style === 'Sealed beam') {
      arc(style === 'Le Mans' ? 'amber' : i ? 'low' : 'signal', 0, 0.873, 0.004);
      if (style === 'Le Mans') {
        for (const angle of [-1, 1])
          rail(
            'housing',
            u - rx * 0.626,
            u + rx * 0.626,
            (x) => centreLine(x) + (angle * (x - u) * ry) / rx,
            ry * 0.185,
            0.006 + angle * 0.0006,
            0,
            14,
          );
      } else {
        for (let j = -5; j <= 5; j++) {
          const centre = u + j * rx * 0.146;
          rail(
            'metal',
            centre - rx * 0.012,
            centre + rx * 0.012,
            centreLine,
            2 * ry * Math.sqrt(0.71 - (j * 0.146) ** 2),
            0.006,
            0,
            2,
          );
        }
      }
    } else {
      arc(style === 'Halo' ? 'signal' : 'metal', 0.645, 0.821, 0.004);
      arc('metal', 0.426, 0.515, 0.003);
      arc(style === 'Halo' ? 'low' : 'signal', 0, 0.401, 0.006, 0.002);
    }
  }
  if (style === 'Projector') {
    for (const y of [0.34, 0.47, 0.6]) strip('signal', 0.126, 0.447, y, 0.066, 0.004);
    strip('signal', 0.103, 0.873, 0.886, 0.047, 0.005);
  }
  if (style === 'C signature') {
    for (const sign of [-1, 1]) strip('signal', 0.11, 0.72, 0.5 + sign * 0.334, 0.093, 0.005);
    sample('signal', 32, 4, (a, b) => {
      const theta = Math.PI * (a - 0.5);
      return point(
        0.72 + (0.107 + 0.026 * b) * Math.cos(theta),
        0.5 + (0.2875 + 0.093 * b) * Math.sin(theta),
        bed + 0.005 + 0.008 * b * (1 - b),
      );
    });
    rail('amber', 0.093, 0.116, () => 0.5, 0.307, 0.004, 0, 5);
  }
}
