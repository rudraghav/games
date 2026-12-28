import { BufferGeometry, Float32BufferAttribute } from 'three';
import {
  backyard,
  houseWalls,
  loftEdge,
  loftRise,
  stairsFoot,
  stairsX,
  stairWidth,
} from './model/house';
import { KineticSet } from './venue-motion';

// Most of the house is cut timber. Use one open-bottom extrusion per plank,
// with separate cap normals and shared shaded corners on the vertical faces.
const block = new BufferGeometry();
const vertices: number[] = [],
  normals: number[] = [],
  faces: number[] = [];
for (let i = 0; i < 12; i++) {
  const x = (i + 1) % 4 < 2 ? -1 : 1,
    z = i % 4 < 2 ? -1 : 1;
  vertices.push(x * 0.5, i < 4 ? -0.5 : 0.5, z * 0.5);
  normals.push(i < 8 ? x * 0.707 : 0, i >= 8 ? 1 : 0, i < 8 ? z * 0.707 : 0);
  if (i < 4) {
    const next = (i + 1) % 4;
    faces.push(i, i + 4, next, next, i + 4, next + 4);
  }
}
faces.push(8, 10, 9, 8, 11, 10);
block.setAttribute('position', new Float32BufferAttribute(vertices, 3));
block.setAttribute('normal', new Float32BufferAttribute(normals, 3));
block.setIndex(faces);

const brass = '#df9954',
  ink = '#211c30',
  oak = '#82402c',
  pine = '#375746',
  flame = '#ffb24a',
  warm = '#ffdb86';
type Vec = [number, number, number];

export class HouseKit extends KineticSet {
  override box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.add(block.clone().scale(w, h, d).rotateY(a), c, [x, y, z]);
  }
  override pot(c: string, x: number, y: number, z: number, r: number, b: number, h: number, n = 8) {
    super.pot(c, x, y, z, r, b, h, n);
  }
}

export function houseShell(m: HouseKit) {
  // The stair treads sit within half a riser of the smoothed foot trajectory.
  m.box('#5f312b', 0, loftRise / 2, (-12 + loftEdge) / 2, 36, loftRise, 12 + loftEdge);
  for (const side of [-1, 1]) {
    const dz = (stairsFoot - loftEdge) / 12;
    for (let k = 0; k < 12; k++) {
      const top = ((k + 0.5) * loftRise) / 12;
      const z = stairsFoot - dz * (k + 0.5);
      m.box(k % 2 ? '#915232' : '#793c32', side * stairsX, top / 2, z, stairWidth, top, dz);
      m.box(
        k % 3 === 0 ? warm : brass,
        side * stairsX,
        top - 0.015,
        z + dz / 2,
        stairWidth,
        0.03,
        0.05,
      );
    }
  }
  for (const { kind, x, z, w, d } of houseWalls) {
    const fence = kind === 'fence';
    const edge = kind === 'edge';
    if (kind === 'stair') {
      for (let i = 0; i < 5; i++) {
        const h = (i * loftRise) / 4 + 0.56;
        m.box('#542c32', x, h / 2, stairsFoot - i, 0.14, h, 0.14);
      }
      m.branch(brass, [x, loftRise + 0.54, loftEdge], [x, 0.54, stairsFoot], 0.078, 0.078);
    } else {
      const h = fence ? 0.42 : edge ? loftRise + 0.41 : 1.1;
      m.box(fence ? pine : edge ? '#55312f' : '#512a36', x, h / 2, z, w, h, d);
      m.box(fence ? '#9c7651' : brass, x, h, z, w + 0.06, 0.075, d + 0.06);
      const count = Math.ceil(Math.max(w, d) / (fence ? 1.1 : 2.7));
      for (let i = 0; i <= count; i++) {
        const dx = w > d ? w * (i / count - 0.5) : 0,
          dz = d > w ? d * (i / count - 0.5) : 0;
        m.box(fence ? '#966245' : oak, x + dx, h / 2 + 0.07, z + dz, 0.23, h + 0.14, 0.23);
      }
    }
  }
  // A string of bulbs runs along the garden fence.
  for (const side of [-1, 1]) {
    const x = side < 0 ? backyard.left : backyard.right;
    for (const z of [5.2, 11]) {
      m.box(ink, x, 1.47, z, 0.118, 2.94, 0.118);
    }
  }
  for (let j = 0; j < 7; j++) {
    const x = backyard.left + 0.855 * (j + 0.5);
    const y = (i: number) => 2.9 - 0.63 * Math.sin((i * Math.PI) / 7);
    m.branch(ink, [x - 0.427, y(j), 11], [x + 0.427, y(j + 1), 11], 0.023, 0.023);
    m.pot(j % 2 ? warm : flame, x, (y(j) + y(j + 1)) / 2 - 0.13, 11, 0.085, 0.14, 0.27, 5);
  }
}

export function bar(m: HouseKit) {
  m.box(ink, 0, 0.95, -0.79, 5.9, 1.9, 0.23);
  for (let k = 0; k < 2; k++) {
    const y = 0.95 + k * 0.72;
    m.box(brass, 0, y, -0.52, 5.9, 0.092, 0.54);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.596;
      const c = ['#b44546', '#499189', '#d18b38', '#356e68'][(4 + i + k) % 4];
      m.pot(c, x, y + 0.25, -0.47, 0.119, 0.137, 0.416, 6);
      m.pot(c, x, y + 0.54, -0.47, 0.048, 0.057, 0.19, 5);
      m.box(warm, x, y + 0.23, -0.34, 0.16, 0.13, 0.036);
    }
  }
  m.box(oak, 0, 0.57, 0.43, 5.73, 1.13, 0.77);
  m.box('#1d4d52', 0, 0.55, 0.83, 5.46, 0.84, 0.03);
  m.box('#ceb08b', 0, 1.17, 0.4, 5.91, 0.14, 0.96);
  m.box(brass, 0, 0.23, 0.9, 5.58, 0.05, 0.05);
  for (const s of [-1, 1]) {
    m.pot(ink, s * 1.8, 1.33, 0.5, 0.285, 0.255, 0.16, 8);
    for (let i = 0; i < 3; i++)
      m.oval(
        i % 2 ? flame : '#b1bc41',
        [s * 1.8 + 0.13 * (i - 1), 1.47, 0.5],
        [0.115, 0.113, 0.112],
        0,
        0,
        5,
      );
  }
  m.pot('#a1c8cb', -0.22, 1.49, 0.32, 0.18, 0.125, 0.49, 8);
  m.pot('#384958', -0.22, 1.82, 0.32, 0.09, 0.18, 0.17, 8);
}

export function booth(m: HouseKit) {
  for (const s of [-1, 1]) {
    m.box(ink, s * 1.77, 1.09, 0, 0.87, 2.18, 1.23);
    for (const y of [0.62, 1.52]) {
      m.oval('#5f4c68', [s * 1.77, y, 0.615], [0.347, 0.347, 0.073], 0, 0, 8);
      m.oval('#ed987a', [s * 1.77, y, 0.67], [0.14, 0.14, 0.054], 0, 0, 6);
    }
  }
  m.box('#2a1e33', 0, 0.57, 0.32, 2.58, 1.15, 0.86);
  for (const s of [-1, 1]) {
    m.pot('#756388', s * 0.74, 1.17, 0.31, 0.351, 0.351, 0.078, 12);
    m.pot('#ff9756', s * 0.74, 1.219, 0.31, 0.111, 0.111, 0.022, 8);
  }
  m.box('#311e39', 0, 1.37, -0.18, 0.67, 0.45, 0.076);
  m.box('#61ddd0', 0, 1.38, -0.13, 0.15, 0.113, 0.021);
  for (let i = -4; i <= 4; i++) {
    const h = 0.43 + 0.23 * Math.sin(i * 1.3);
    m.box(i % 2 ? '#df625f' : '#57c5c0', i * 0.242, 0.23 + h / 2, 0.77, 0.159, h, 0.036);
  }
}

export function vinyl(m: HouseKit) {
  m.box('#623333', 0, 0.69, 0, 3.94, 1.38, 1.5);
  m.box('#deb078', 0, 1.39, 0, 4, 0.099, 1.57);
  m.box(ink, 0, 0.74, 0.761, 3.78, 1.02, 0.045);
  for (let i = -8; i <= 8; i++) {
    m.box(
      [brass, '#8f4a4f', '#3b626a', '#b56a54'][(i + 8) % 4],
      i * 0.201,
      0.66,
      0.79,
      0.157,
      0.85 + 0.12 * Math.cos(i),
      0.09,
    );
  }
  for (const s of [-1, 1]) {
    m.pot(ink, s * 0.86, 1.452, 0, 0.61, 0.61, 0.04, 16);
    m.pot(s > 0 ? '#d75249' : warm, s * 0.86, 1.49, 0, 0.183, 0.183, 0.034, 8);
    m.box('#e6ddd6', s * 1.32, 1.54, -0.17, 0.055, 0.055, 0.76, s * 0.56);
  }
}

export function fire(m: HouseKit) {
  m.pot('#2c2633', 0, 0.21, 0, 1.21, 1.24, 0.42, 12);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    m.box(
      i % 2 ? '#88726b' : '#675766',
      1.25 * Math.sin(a),
      0.28,
      1.25 * Math.cos(a),
      0.62,
      0.56,
      0.33,
      a,
    );
  }
  for (const s of [-1, 1]) {
    m.box('#5b352d', 0, 0.55, 0.27 * s, 1.69, 0.24, 0.24, 0.47 * s);
    m.branch('#b17b57', [s * 1.46, 0.79, -1.17], [s * 0.52, 1.34, -0.24], 0.03, 0.027);
    m.pot('#fff1c2', s * 0.52, 1.34, -0.24, 0.12, 0.12, 0.24, 8);
  }
}

export function danceSpeaker(m: HouseKit) {
  m.box('#161c32', 0, 1.15, 0, 1.24, 2.3, 1.21);
  m.box('#54b8cc', 0, 2.31, 0, 1.25, 0.068, 1.22);
  for (const y of [0.61, 1.66]) {
    m.oval('#744553', [0, y, 0.61], [0.508, 0.51, 0.079], 0, 0, 10);
    m.oval('#c88461', [0, y, 0.676], [0.219, 0.22, 0.084], 0, 0, 7);
  }
}

// All changing surfaces append to the moving end of the furniture batch.
export function danceLights(m: HouseKit, dj: Vec, firepit: Vec) {
  m.place(dj, () => {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const x = i * 1.02 - 1.6,
          z = 1.66 + j * 0.97;
        m.part(
          [x, 0.026, z],
          () =>
            m.box(
              ['#704e7a', '#e87869', '#367c8c', '#ce9958'][(j + i * 3) % 4],
              x,
              0.041,
              z,
              0.96,
              0.034,
              0.91,
            ),
          (matrix, t, active) => {
            const wave = (Math.cos(3.7 * t + i * 0.93 - j * 0.74) + 1) / 2;
            matrix
              .makeScale(0.8 + wave * 0.2, 0.9 + wave * 0.9, 0.84 + wave * 0.16)
              .setPosition(0, active ? 0.02 : 0, 0);
          },
        );
      }
  });
  m.place(firepit, () => {
    for (let i = 0; i < 6; i++) {
      const x = 0.38 * Math.sin(i * 1.8),
        z = 0.34 * Math.cos(i * 1.8),
        h = 0.65 + Math.sin(i) * 0.25;
      m.part(
        [x, 0.54, z],
        () => m.pot(i % 2 ? warm : '#ff7434', x, 0.54 + h / 2, z, 0.013, 0.33, h, 5),
        (matrix, t, active) =>
          matrix
            .makeScale(1, 0.94 + Math.sin(5 * t + 2 * i) * 0.29 + (active ? 0.46 : 0), 1)
            .setPosition(Math.sin(i + t * 4) * 0.063, 0, 0),
      );
    }
  });
}
