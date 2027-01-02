import * as T from 'three';
import profile from './alloyProfile.json';

// The donor's spokes taper from the centre toward the barrel. Use its
// measured arc lengths and depth, extending both ends into our own hardware.
export const alloys = ['Twenty', 'Backsweep', 'Parasol', 'Chisel'] as const;
type Alloy = (typeof alloys)[number];
const count: Record<Alloy, number> = {
  Twenty: profile.count,
  Backsweep: 13,
  Parasol: 9,
  Chisel: 6,
};
const stations = [
  [0.096, 0.088, 0.046],
  [0.225, 0.085, 0.051],
  [0.34, 0.077, 0.055],
  ...profile.stations,
  [0.785, 0.043, 0.054],
  [0.808, 0.047, 0.053],
];
function section(style: Alloy, [at, width, depth]: number[]) {
  const t = T.MathUtils.clamp((at - 0.096) / (0.808 - 0.096), 0, 1);
  const r = at * 1.14;
  const w =
    style === 'Chisel'
      ? 3.13 - 0.58 * Math.cos(Math.PI * t * 2)
      : style === 'Parasol'
        ? 1.25 + 4.5 * t ** 4
        : style === 'Backsweep'
          ? 1.04 + 0.81 * t
          : 1;
  const angle =
    style === 'Backsweep' ? -0.395 * t * t : style === 'Chisel' ? 0.142 * Math.sin(t * Math.PI) : 0;
  const half = Math.min(width * 0.56 * w, r * Math.sin(Math.PI / count[style]) * 0.965);
  const xy = (q: number) => {
    const a = angle + (q * half) / r;
    return [r * Math.sin(a), r * Math.cos(a)];
  };
  return { xy, depth, t };
}

export function drawing(style: Alloy) {
  const sections = stations.map((row) => section(style, row));
  const edge = (sign: number) =>
    sections.map(({ xy }) =>
      xy(sign)
        .map((x) => +(100 * x).toFixed(2))
        .join(' '),
    );
  return { count: count[style], path: 'M' + edge(-1).concat(edge(1).reverse()).join(' L') + ' Z' };
}

export function alloySpoke(style: Alloy, radius: number) {
  // Rounded edges and a shallow centre recess catch the softboxes while
  // keeping the back face in front of the brake caliper on both axles.
  const points: number[] = [],
    indices: number[] = [];
  const sectionRing = [
    [-0.8, -1],
    [0.8, -1],
    [0.97, -0.85],
    [1, -0.62],
    [1, 0.62],
    [0.97, 0.85],
    [0.8, 1],
    [0.44, 1],
    [0.31, 0.96],
    [0, 0.94],
    [-0.31, 0.96],
    [-0.44, 1],
    [-0.8, 1],
    [-0.97, 0.85],
    [-1, 0.62],
    [-1, -0.62],
    [-0.97, -0.85],
  ];
  const n = sectionRing.length;
  for (const [i, row] of stations.entries()) {
    const { xy, t, depth } = section(style, row);
    const rise = Math.sin(Math.PI * t);
    const centre =
      0.004 +
      (style === 'Parasol'
        ? 0.008 * t * t
        : style === 'Backsweep'
          ? 0.008 * rise
          : style === 'Chisel'
            ? 0.006 * (1 - t)
            : 0.004 * rise);
    const thickness = Math.min(0.009, depth * radius * 0.69);
    for (const [j, [s, z]] of sectionRing.entries()) {
      const [x, y] = xy(s);
      const groove = z > 0 && style === 'Chisel' ? 0.54 * Math.max(0, 1 - Math.abs(s) / 0.44) : 0;
      points.push(x * radius, y * radius, centre + (z - groove) * thickness);
      if (!i) continue;
      const a = (i - 1) * n + j,
        b = (i - 1) * n + ((j + 1) % n);
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  }
  // Use a separate cap centre so the inset on the front never self-crosses.
  for (const end of [0, stations.length - 1]) {
    const base = end * n,
      mid = points.length / 3;
    const centre = new T.Vector3();
    for (let j = 0; j < n; j++) centre.add(new T.Vector3().fromArray(points, (base + j) * 3));
    points.push(...centre.multiplyScalar(1 / n).toArray());
    for (let j = 0; j < n; j++) {
      const a = base + j,
        b = base + ((j + 1) % n);
      if (end) indices.push(mid, b, a);
      else indices.push(mid, a, b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
