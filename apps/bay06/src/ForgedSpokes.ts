import * as T from 'three';
import type { Car } from './model';

const sections = [
  [1, -0.38],
  [1, 0.12],
  [0.925, 0.76],
  [0.78, 0.97],
  [0.67, 1],
  [0.48, 0.8],
  [0, 0.74],
  [-0.48, 0.8],
  [-0.67, 1],
  [-0.78, 0.97],
  [-0.925, 0.76],
  [-1, 0.12],
  [-1, -0.38],
  [-0.77, -1],
  [0.77, -1],
];

// Sweep a rounded, fluted cross-section from a thick root through a
// narrow waist to a flared foot. Both ends terminate inside the casting.
export function forgeSpoke(style: Car['wheel'], radius: number) {
  const five = style === 'Five star',
    mesh = style === 'Mesh',
    fan = style === 'Turbine';
  const split = style === 'Split six';
  const count = five ? 5 : mesh ? 14 : fan ? 16 : split ? 6 : style === 'Track' ? 10 : 0;
  if (!count) return;
  const points: number[] = [],
    indices: number[] = [];
  const steps = 18,
    n = sections.length;
  for (const branch of mesh || split ? [-1, 1] : [0]) {
    const first = points.length / 3;
    for (let row = 0; row <= steps; row++) {
      const t = row / steps,
        reach = 0.202 + 0.729 * t,
        root = (1 - t) ** 4,
        foot = t ** 5;
      const sweep = fan
        ? -0.302 * t ** 1.7
        : mesh
          ? branch * (0.067 + 0.257 * t)
          : split
            ? branch * (0.078 + 0.139 * t * t)
            : 0;
      const half = five
        ? 0.084 + 0.051 * root + 0.057 * foot
        : fan
          ? 0.033 + 0.044 * t * t
          : mesh
            ? 0.02 + 0.008 * foot
            : split
              ? 0.037 + 0.023 * foot + 0.017 * root
              : 0.043 + 0.031 * root + 0.023 * foot;
      const lift = 0.01 + 0.007 * root - 0.004 * foot + 0.004 * Math.sin(t * Math.PI);
      for (const [x, height] of sections) {
        const local = half * x,
          angle = sweep + Math.atan2(local, reach);
        const d = radius * Math.hypot(local, reach);
        const deep = height < 0 ? 0.015 : 0.006;
        const camber = fan ? x * t * 0.009 : mesh ? branch * 0.003 * Math.sin(t * Math.PI) : 0;
        points.push(d * Math.cos(angle), d * Math.sin(angle), lift + height * deep + camber);
      }
      if (row === 0) continue;
      const prev = first + (row - 1) * n;
      for (let j = 0; j < n; j++) {
        const a = prev + j,
          b = prev + ((j + 1) % n);
        indices.push(a, b, a + n, b, b + n, a + n);
      }
    }
    const last = first + steps * n;
    for (let i = 1; i < n - 1; i++)
      indices.push(first, first + i + 1, first + i, last, last + i, last + i + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, count };
}

export const fixings = ['Five studs', 'Four studs', 'Six studs', 'Centre lock'] as const;
export function addFasteners(
  g: T.Group,
  r: number,
  mode: (typeof fixings)[number],
  metal: T.Material,
  shadow: T.Material,
  lip: T.Material,
) {
  const lock = mode === 'Centre lock',
    n = lock ? 1 : mode === 'Six studs' ? 6 : mode === 'Four studs' ? 4 : 5;
  const spacing = lock ? 0 : 0.205 * r;
  const width = lock ? 0.115 * r : 0.042 * r;
  const height = lock ? 0.031 : 0.024;
  const layer = (
    name: string,
    material: T.Material,
    size: number,
    z: number,
    depth: number,
    sides: number,
  ) => {
    const geometry = new T.CylinderGeometry(size * 0.93, size, depth, sides).rotateX(Math.PI / 2);
    geometry.translate(0, spacing, z);
    const batch = new T.InstancedMesh(geometry, material, n);
    batch.userData.tab = 'Wheels';
    batch.name = name;
    const turn = new T.Matrix4();
    for (let i = 0; i < n; i++)
      batch.setMatrixAt(i, turn.makeRotationZ(((2 * i + 1) * Math.PI) / n));
    g.add(batch);
  };
  layer('Recessed washer', shadow, width * 1.36, height - 0.002, 0.006, 24);
  layer('Machined seat', lip, width * 1.15, height + 0.001, 0.003, 24);
  layer(mode, metal, width, height + 0.006, 0.011, lock ? 12 : 6);
  layer('Socket', shadow, width * (lock ? 0.72 : 0.52), height + 0.0115, 0.0015, lock ? 24 : 6);
  layer('Stud end', lip, width * (lock ? 0.54 : 0.31), height + 0.012, 0.001, lock ? 24 : 12);
}
