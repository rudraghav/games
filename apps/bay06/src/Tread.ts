import * as T from 'three';
import type { treads } from './WheelStyles';

// One indexed surface for the whole casing, one for a repeating tread sector.
// Distances in each section are fractions of the axle's radius and half-width.
const tau = 2 * Math.PI;
type Section = [radius: number, lateral: number];

function surface() {
  const positions: number[] = [],
    indices: number[] = [];
  function point(angle: number, radius: number, z: number) {
    positions.push(radius * Math.cos(angle), radius * Math.sin(angle), z);
  }
  function quad(a: number, b: number, c: number, d: number, reverse = false) {
    if (reverse) indices.push(a, d, b, b, d, c);
    else indices.push(a, b, d, b, c, d);
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return { positions, point, quad, geometry };
}

// The shoulder rolls off much faster than the contact patch. Use this same
// curve for the groove bottoms and every slice of the lugs, even at the tips.
function crown(z: number) {
  return 1 - 0.009 * z * z - 0.029 * (Math.max(0, Math.abs(z) - 0.72) / 0.2) ** 2;
}

function halfProfile(bead: number, depth: number): Section[] {
  const shoulder = crown(0.92) - depth;
  return [
    ...[0.24, 0.48, 0.66, 0.72, 0.77, 0.82, 0.87, 0.92].map((z): Section => [crown(z) - depth, z]),
    [shoulder - 0.013, 0.963],
    [shoulder - 0.029, 0.987],
    [0.868, 1],
    [bead + 0.022, 0.968],
    [bead + 0.009, 0.934],
    [bead, 0.86],
  ];
}

// Both input radius and returned half-width are ratios. An imported tyre
// has no common section, so it retains its measured planar face.
export function sidewallFace(mode: (typeof treads)[number], bead: number) {
  if (mode === 'Stock') return (_radius: number) => 1;
  const depth = designs[mode][1];
  const half: Section[] = [[1 - depth, 0], ...halfProfile(bead, depth)];
  return (radius: number) => {
    for (let i = 1; i < half.length; i++) {
      const [a, x] = half[i - 1],
        [b, y] = half[i];
      if (radius >= b) return x + (y - x) * Math.max(0, (a - radius) / (a - b));
    }
    return half[half.length - 1][1];
  };
}

function casing(r: number, w: number, bead: number, depth: number) {
  const half = halfProfile(bead, depth);
  const profile: Section[] = [
    ...half
      .slice()
      .reverse()
      .map(([a, b]): Section => [a, -b]),
    [1 - depth, 0],
    ...half,
  ];
  const mesh = surface();
  const around = 112,
    n = profile.length;
  // Wrap both seams by sharing their vertices, so the sidewall highlight
  // doesn't restart at the valve and the bead is closed behind the rim.
  for (let i = 0; i < around; i++) {
    for (let j = 0; j < n; j++) {
      const [a, b] = profile[j];
      mesh.point((tau * i) / around, r * a, w * b);
      const k = (j + 1) % n,
        p = i * n,
        q = ((i + 1) % around) * n;
      mesh.quad(p + j, q + j, q + k, p + k);
    }
  }
  return mesh.geometry();
}

type Pad = {
  // Start/end of a band, circumferential offset and fraction of pitch occupied.
  a: number;
  b: number;
  start: number;
  fill: number;
  lead?: number;
  bow?: number;
  wave?: number;
  zigzag?: number;
};

function pitch(count: number, depth: number, r: number, w: number, sign: number) {
  const mesh = surface();
  const lands: [start: number, end: number][] = [];
  return {
    geometry() {
      const g = mesh.geometry();
      const { position, normal } = g.attributes;
      const n = new T.Vector3();
      // Give every road face the tangent of the shared crown. In particular,
      // an uncut rib needs the same highlight at each adjoining sector.
      for (const [start, end] of lands)
        for (let i = start; i < end; i++) {
          const z = position.getZ(i) / w;
          const slope = ((crown(z + 0.0001) - crown(z - 0.0001)) * r) / (0.0002 * w);
          n.set(position.getX(i), position.getY(i), 0).normalize();
          n.z = -slope;
          n.normalize();
          normal.setXYZ(i, n.x, n.y, n.z);
        }
      return g;
    },
    pad({ a, b, start, fill, lead = 0, bow = 0, wave = 0, zigzag = 0 }: Pad) {
      const reverse = (b - a) * sign < 0;
      const rib = fill === 1;
      // Sample across grooves as well as around the wheel. A long curved
      // shoulder needs more stations than a short centre block.
      const across = wave
        ? 6
        : Math.max(Math.abs(a) > 0.8 || Math.abs(b) > 0.8 ? 5 : 2, Math.ceil(Math.abs(lead) * 3));
      const along = zigzag ? 4 : Math.max(1, Math.ceil((108 * fill) / count));
      const inset = Math.min(0.007 / Math.abs(b - a), 0.06);
      const lip = rib ? 0 : Math.min(0.014 / fill, 0.075);
      const bevel = Math.min(0.0027, depth * 0.24);
      function sample(u: number, v: number, level: number) {
        if (level === 2) {
          u = lip + u * (1 - 2 * lip);
          v = inset + v * (1 - 2 * inset);
        }
        const phase =
          start + fill * u + lead * v + bow * 4 * v * (1 - v) + wave * Math.sin(3 * Math.PI * v);
        const z = a + (b - a) * v + zigzag * (1 - 4 * Math.abs(u - 0.5));
        // Bury the root under the faceted casing, not on its tangent plane.
        const drop = level === 0 ? depth + 0.004 : level === 1 ? bevel : 0;
        mesh.point((tau * phase) / count, r * (crown(z) - drop), w * sign * z);
      }
      function grid(nx: number, ny: number, add: (u: number, v: number) => void) {
        for (let j = 0; j <= ny; j++)
          for (let i = 0; i <= nx; i++) {
            const p = mesh.positions.length / 3;
            add(i / nx, j / ny);
            if (i < nx && j < ny) mesh.quad(p, p + 1, p + nx + 2, p + nx + 1, reverse);
          }
      }
      const first = mesh.positions.length / 3;
      grid(along, across, (u, v) => sample(u, v, 2));
      lands.push([first, mesh.positions.length / 3]);
      // Moulded bevels on the four exposed edges. An unbroken circumferential
      // rib shares its ends with the next sector and has no transverse walls.
      grid(along, 2, (u, t) => sample(u, 0, t * 2));
      grid(along, 2, (u, t) => sample(1 - u, 1, t * 2));
      if (!rib) {
        grid(across, 2, (v, t) => sample(1, v, t * 2));
        grid(across, 2, (v, t) => sample(0, 1 - v, t * 2));
      }
    },
  };
}

// Pitches per revolution, groove depth / rolling radius. The lower-void
// competition tyres keep a continuous central land. Loose-surface patterns
// trade that for large self-clearing channels and alternating shoulder lugs.
const designs = {
  Sport: [60, 0.021],
  Rain: [52, 0.026],
  'Semi slick': [32, 0.012],
  Slick: [0, 0],
  Rally: [44, 0.031],
  Gravel: [34, 0.036],
  Mud: [24, 0.041],
  Zigzag: [48, 0.022],
  Asymmetric: [56, 0.019],
  Winter: [44, 0.028],
} as const;

export function treadGeometry(
  mode: (typeof treads)[number],
  r: number,
  w: number,
  bead: number,
  sign: number,
) {
  if (mode === 'Stock') throw new Error('Factory tyres retain their source geometry');
  const [count, depth] = designs[mode];
  const carcass = casing(r, w, bead, depth);
  if (mode === 'Slick') return { carcass, blocks: undefined, count };
  const { pad, geometry } = pitch(count, depth, r, w, sign);
  const rib = (a: number, b: number, zigzag = 0) => pad({ a, b, start: 0, fill: 1, zigzag });
  if (mode === 'Asymmetric') {
    // Three wet channels inboard, a wider shoulder on the visible side.
    pad({ a: -0.91, b: -0.62, start: 0.37, fill: 0.81, lead: 0.26, bow: 0.06 });
    pad({ a: -0.55, b: -0.32, start: 0, fill: 0.87, lead: 0.31 });
    rib(-0.25, 0.07);
    pad({ a: 0.14, b: 0.43, start: 0.27, fill: 0.92, lead: -0.38 });
    pad({ a: 0.48, b: 0.91, start: 0.58, fill: 0.93, lead: -0.16, bow: 0.09 });
  } else {
    if (mode === 'Sport') rib(-0.135, 0.135);
    if (mode === 'Semi slick') rib(-0.34, 0.34);
    if (mode === 'Rally') pad({ a: -0.154, b: 0.154, start: 0, fill: 0.74, bow: 0.16 });
    if (mode === 'Zigzag') rib(-0.121, 0.121, 0.047);
    for (const s of [-1, 1]) {
      const offset = s < 0 ? 0.5 : 0;
      switch (mode) {
        case 'Sport':
          pad({ a: s * 0.193, b: s * 0.488, start: offset, fill: 0.86, lead: 0.45, bow: 0.07 });
          pad({
            a: s * 0.553,
            b: s * 0.906,
            start: offset + 0.34,
            fill: 0.9,
            lead: 0.21,
            bow: -0.058,
          });
          break;
        case 'Rain':
          // Paired swept channels open out towards both shoulders.
          pad({ a: s * 0.018, b: s * 0.422, start: 0, fill: 0.77, lead: 1.11, bow: 0.08 });
          pad({ a: s * 0.49, b: s * 0.918, start: 1.22, fill: 0.76, lead: 0.54, bow: 0.09 });
          break;
        case 'Semi slick':
          pad({ a: s * 0.385, b: s * 0.9, start: offset, fill: 0.95, lead: 0.23, bow: 0.075 });
          break;
        case 'Rally':
          pad({ a: s * 0.215, b: s * 0.519, start: offset + 0.1, fill: 0.76, lead: -0.29 });
          pad({ a: s * 0.578, b: s * 0.912, start: offset + 0.34, fill: 0.71, lead: 0.12 });
          break;
        case 'Gravel':
          pad({ a: s * 0.033, b: s * 0.261, start: offset, fill: 0.65, lead: 0.15 });
          pad({ a: s * 0.326, b: s * 0.563, start: offset + 0.41, fill: 0.66, lead: -0.19 });
          pad({
            a: s * 0.62,
            b: s * 0.92,
            start: offset + 0.14,
            fill: 0.62,
            lead: -0.29,
            bow: 0.067,
          });
          break;
        case 'Mud':
          pad({ a: s * 0.029, b: s * 0.526, start: offset, fill: 0.59, lead: 0.39, bow: -0.089 });
          pad({ a: s * 0.589, b: s * 0.92, start: offset + 0.32, fill: 0.55, lead: 0.116 });
          break;
        case 'Zigzag':
          rib(s * 0.177, s * 0.386, 0.047);
          rib(s * 0.443, s * 0.597, 0.047);
          pad({ a: s * 0.68, b: s * 0.875, start: offset, fill: 0.84, lead: 0.09 });
          break;
        case 'Winter':
          // Two halves around a real s-shaped sipe in each block.
          for (const start of [0, 0.43]) {
            pad({ a: s * 0.023, b: s * 0.41, start, fill: 0.397, lead: 0.55, wave: 0.069 });
            pad({
              a: s * 0.47,
              b: s * 0.915,
              start: start + 0.57,
              fill: 0.397,
              lead: 0.27,
              wave: 0.054,
            });
          }
          break;
      }
    }
  }
  return { carcass, blocks: geometry(), count };
}
