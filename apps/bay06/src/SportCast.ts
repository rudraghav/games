import * as T from 'three';
import type { Car } from './model';
import { splitReviewedParts } from './FactorySpoiler';

// The Lada has 338 triangles of rim per corner painted as bodywork.
// Restore wheel ownership before assigning paint, cuts, camber or steering.
export function freeLadaHubs(body: T.Group, id: string) {
  if (id !== 'lada2111standard') return;
  const corners = ['rr', 'fr', 'rl', 'fl'];
  const hubs = corners.map((key) => body.getObjectByName('wheel_' + key));
  if (hubs.some((h) => !h)) return;
  const groups = Object.fromEntries(
    corners.map((key, i) => ['rim_cast_' + key, [337 * i, 337 * (i + 1), 2450 - i, 2451 - i]]),
  );
  if (!splitReviewedParts(body, [['body_0', 2220, 2451, 790407101, groups]])) return;
  for (const [i, hub] of hubs.entries()) {
    const rim = body.getObjectByName('rim_cast_' + corners[i]) as T.Mesh;
    hub!.attach(rim);
    rim.geometry.applyMatrix4(rim.matrix);
    rim.position.set(0, 0, 0);
    rim.updateMatrix();
  }
}

// Use the measured rolling circles, not the bounds of imported "tire" meshes.
// Those include the R32's floor pan and LFA wheel well fragments. Values in
// mm are radius, half-width and bead radius, followed by a topology guard.
type Axle = [number, number, number, string];
const profiles: Record<string, [Car['wheel'], Axle, Axle]> = {
  'nissskyliner32gt-r': [
    'Five star',
    [340.5, 125, 219, '330/180/984'],
    [340.5, 125, 219, '303/180/984'],
  ],
  lexulfastandard: [
    'Track',
    // freeArchParts has already returned the fixed inner liners to the body.
    [359.6, 139, 263, '9/300/1500/1080'],
    [359.6, 150, 264, '9/300/1500/1080'],
  ],
  toyogrsupraa90: ['Five star', [342.2, 130, 247, '1872/8136'], [342.2, 139, 247, '1872/8136']],
  // Shared metal and rubber sectors, a split RWB barrel and a blank
  // Ranger disc. The track widths follow each imported axle separately.
  lada2111standard: [
    'Steelie',
    [299, 100, 170, '120/120/120/150/1014'],
    [299, 100, 170, '120/120/120/150/1014'],
  ],
  pors911rwb: [
    'Five star',
    [334.6, 157, 251, '6/105/675/480/1680'],
    [334.6, 196, 251, '9/105/675/480/1680'],
  ],
  forranger: ['Chisel', [364, 106, 222, '480/240'], [364, 106, 222, '480/240']],
};
export const hasSportCast = (id: string) => Object.hasOwn(profiles, id);
export function sportAxle(wheel: T.Object3D, c: Car) {
  if (c.wheelDetail !== 'Refined' || !hasSportCast(c.model)) return;
  const [style, front, rear] = profiles[c.model];
  const [r, w, seat, signature] = wheel.name.startsWith('wheel_r') ? rear : front;
  const actual = wheel.children
    .map((o) => (o instanceof T.Mesh && /^(rim|tire)_/.test(o.name) ? o.geometry.index?.count : 0))
    .join('/');
  if (actual !== signature) return;
  return { style, radius: r / 1000, half: w / 1000, bead: seat / r };
}

// A90: alternate dark swept webs with a diamond-cut strip on the leading
// edge. Keep the lip and spoke finishes independent as with aftermarket rims.
export function supraSpoke(radius: number, bright: boolean) {
  const xyz: number[] = [],
    indices: number[] = [];
  for (const side of [-1, 1]) {
    const first = xyz.length / 3;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const root = (1 - t) ** 3;
      const distance = (0.22 + 0.72 * t) * radius;
      const sweep = side * (0.139 + 0.244 * t ** 1.5) + 0.109 * Math.sin(Math.PI * t);
      const half = radius * (0.048 + 0.031 * root + 0.02 * t ** 6);
      const height = 0.009 + 0.013 * Math.sin(t * Math.PI) + 0.007 * root;
      const ring = bright
        ? [
            [-0.66, 0.001],
            [0.4, 0.001],
          ]
        : [
            [-1, -0.026],
            [-1, -0.005],
            [-0.72, 0],
            [0.7, 0],
            [1, -0.006],
            [1, -0.026],
            [-1, -0.026],
          ];
      const n = ring.length;
      for (const [j, [x, z]] of ring.entries()) {
        const angle = sweep + Math.atan2(x * half, distance);
        const length = Math.hypot(distance, x * half);
        xyz.push(length * Math.cos(angle), length * Math.sin(angle), height + z);
        if (i && j) {
          const a = first + i * n + j;
          indices.push(a - n - 1, a - 1, a, a - n - 1, a, a - n);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
