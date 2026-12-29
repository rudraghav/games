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
import { KineticSet, flames, wisps } from './venue-motion';
import { fireSeats, stops } from './model/venues';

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

// There are no UVs in the enamel batch. Close the seam by index and
// triangulate each flat cap from its edge, keeping the original slope normals.
// This leaves room for more detailed fixtures without enlarging the batch.
function lathe(r: number, b: number, h: number, n: number) {
  const xyz: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  const slope = (b - r) / h,
    length = Math.hypot(1, slope);
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n,
      x = Math.sin(a),
      z = Math.cos(a);
    const next = (i + 1) % n;
    xyz.push(r * x, h / 2, r * z, b * x, -h / 2, b * z, r * x, h / 2, r * z, b * x, -h / 2, b * z);
    normal.push(
      x / length,
      slope / length,
      z / length,
      x / length,
      slope / length,
      z / length,
      0,
      1,
      0,
      0,
      -1,
      0,
    );
    const j = 4 * i,
      k = 4 * next;
    index.push(j, j + 1, k, k, j + 1, k + 1);
    if (i && next) index.push(2, j + 2, k + 2, 3, k + 3, j + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  return geo.setIndex(index);
}

export class HouseKit extends KineticSet {
  override box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.add(block.clone().scale(w, h, d).rotateY(a), c, [x, y, z]);
  }
  override pot(c: string, x: number, y: number, z: number, r: number, b: number, h: number, n = 8) {
    this.add(lathe(r, b, h, n), c, [x, y, z]);
  }
}

// The curved wall of a tub chair: low arms that rise to a rounded back at +z.
const shell = (() => {
  const xyz: number[] = [],
    index: number[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps - 0.5) * 4.2;
    const top = 0.5 + 0.17 * Math.max(0, Math.cos(a * 0.8)) ** 1.4;
    for (const [r, y] of [
      [0.47, 0.1],
      [0.5, top - 0.06],
      [0.44, top],
      [0.36, top - 0.05],
      [0.35, 0.34],
    ])
      xyz.push(r * Math.sin(a), y, r * Math.cos(a));
    if (!i) continue;
    for (let j = 0; j < 4; j++) {
      const p = 5 * i + j;
      index.push(p - 5, p, p - 4, p - 4, p, p + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
})();

export type ChairStyle = 'tub' | 'club' | 'wing' | 'stool';
/** A seat whose cushion top is 0.41 above the floor (`sitting.ts`), its back away from the table. */
export function chair(
  m: HouseKit,
  style: ChairStyle,
  colour: string,
  x: number,
  z: number,
  a: number,
) {
  const at = (side: number, back: number): [number, number] => [
    x + side * Math.cos(a) + back * Math.sin(a),
    z - side * Math.sin(a) + back * Math.cos(a),
  ];
  if (style === 'stool') {
    m.pot('#2b2536', x, 0.03, z, 0.27, 0.32, 0.06, 10);
    m.pot('#a9b4bd', x, 0.17, z, 0.06, 0.08, 0.24, 6);
    m.pot('#c9d2d6', x, 0.3, z, 0.4, 0.38, 0.05, 12);
    m.pot(colour, x, 0.367, z, 0.36, 0.41, 0.09, 12);
    return;
  }
  if (style === 'tub') {
    m.pot('#3a2020', x, 0.05, z, 0.36, 0.3, 0.1, 10);
    m.add(shell.clone().rotateY(a), colour, [x, 0, z]);
    m.pot(colour, x, 0.33, z, 0.33, 0.4, 0.17, 10);
    return;
  }
  // A square club chair, or a taller wing chair for the library.
  const wing = style === 'wing';
  m.box('#3a2020', x, 0.05, z, 0.74, 0.1, 0.7, a);
  m.box(colour, x, 0.23, z, 0.9, 0.26, 0.82, a);
  const front = at(0, -0.06);
  m.box(colour, front[0], 0.375, front[1], 0.6, 0.075, 0.66, a);
  const back = at(0, 0.36);
  m.box(colour, back[0], wing ? 0.55 : 0.44, back[1], 0.94, wing ? 0.72 : 0.5, 0.2, a);
  for (const side of [-1, 1]) {
    const arm = at(side * 0.4, -0.02);
    m.box(colour, arm[0], 0.37, arm[1], 0.18, 0.3, 0.76, a);
    if (!wing) continue;
    const ear = at(side * 0.41, 0.2);
    m.box(colour, ear[0], 0.66, ear[1], 0.13, 0.38, 0.26, a);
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
  const dj = stops.frat.find((s) => s.id === 'dj')!;
  m.place([dj.x, 0, dj.z], () => danceDeck(m));
  // Lights along both fences, so they never hang across the fire or its name.
  const ends = [5.2, 11.72];
  for (const x of [backyard.left, backyard.right]) {
    for (const z of ends) m.box(ink, x, 1.47, z, 0.118, 2.94, 0.118);
    const pitch = (ends[1] - ends[0]) / 6;
    const y = (i: number) => 2.9 - 0.5 * Math.sin((i * Math.PI) / 6);
    for (let j = 0; j < 6; j++) {
      const z = ends[0] + pitch * j;
      m.branch(ink, [x, y(j), z], [x, y(j + 1), z + pitch], 0.02, 0.02);
      m.add(
        lathe(0.085, 0.14, 0.27, 5),
        warm,
        [x, (y(j) + y(j + 1)) / 2 - 0.14, z + pitch / 2],
        flame,
      );
    }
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

const carbon = '#070912',
  graphite = '#182032',
  steel = '#8997a4',
  cyan = '#4cf2ed',
  amber = '#ff9049',
  rose = '#ff506c';

// The front drivers face the room. The west grille, recessed ports and
// top horn stay in view when portrait mode turns the camera sideways.
function stack(m: HouseKit, x: number, w: number, h: number, d: number, accent: string) {
  m.box(carbon, x, h / 2, 0, w, h, d);
  const side = x - w / 2;
  for (const y of [0.09, h - 0.09]) m.box('#48586a', x, y, 0, w + 0.045, 0.055, d + 0.048);
  m.box(graphite, side - 0.007, h / 2, 0, 0.026, h - 0.32, d - 0.19);
  for (let i = -2; i <= 2; i++)
    m.box(carbon, side - 0.026, h / 2, i * 0.164, 0.026, h - 0.43, 0.072);
  m.box(accent, side - 0.048, h * 0.69, 0, 0.032, 0.044, d * 0.72);
  // Concentric bevels outline the driver, cone and dust cap.
  for (const [y, rad] of [
    [h * 0.28, w * 0.41],
    [h * 0.69, w * 0.31],
  ]) {
    const front = d / 2;
    const ring = (z: number, r: number, b: number, c: string) =>
      m.add(lathe(r * rad, b * rad, 0.044, 10).rotateX(Math.PI / 2), c, [x, y, front + z]);
    ring(0.02, 0.92, 1, accent);
    ring(0.062, 0.75, 0.86, graphite);
    ring(0.105, 0.32, 0.45, '#526172');
  }
  m.box('#26374c', x, h + 0.042, 0, w * 0.84, 0.084, d * 0.74);
  m.box(carbon, x, h + 0.09, 0, w * 0.66, 0.026, d * 0.56);
  for (const a of [-1, 0, 1])
    m.box(a === 0 ? accent : '#47617b', x, h + 0.11, a * d * 0.15, w * 0.56, 0.025, 0.048);
}

export function booth(m: HouseKit) {
  // Flight case with aluminium extrusion, recessed mixer and a meter bridge.
  m.box(carbon, 0, 0.58, 0.21, 2.62, 1.14, 1.07);
  m.box('#5d6879', 0, 1.153, 0.21, 2.68, 0.095, 1.12);
  m.box(graphite, 0, 1.2, 0.21, 2.58, 0.055, 1.04);
  m.box('#314159', 0, 0.58, 0.757, 2.46, 0.86, 0.055);
  for (const s of [-1, 1]) {
    const tint = s < 0 ? cyan : amber;
    stack(m, s * 1.77, 0.84, 2.06, 1.11, tint);
    m.box(steel, s * 1.232, 0.56, 0.778, 0.055, 1.06, 0.055);
    const x = s * 0.785;
    // Steel platter, dark vinyl, printed label, spindle and raised tonearm.
    m.pot('#718595', x, 1.254, 0.205, 0.42, 0.423, 0.058, 16);
    m.pot('#060712', x, 1.291, 0.205, 0.377, 0.394, 0.031, 16);
    m.pot(tint, x, 1.312, 0.205, 0.13, 0.13, 0.015, 10);
    m.pot('#e7efe5', x, 1.33, 0.205, 0.035, 0.04, 0.035, 6);
    m.pot(steel, x + s * 0.382, 1.313, -0.119, 0.066, 0.084, 0.17, 6);
    m.box('#e1d7bb', x + s * 0.289, 1.397, 0.093, 0.037, 0.038, 0.49, -0.414 * s);
    m.box(amber, x + s * 0.19, 1.375, 0.317, 0.064, 0.076, 0.09, -0.414 * s);
    for (let i = 0; i < 3; i++)
      m.box(i === 1 ? '#83868b' : tint, x + s * 0.162 * (i - 1), 1.248, 0.674, 0.111, 0.045, 0.073);
  }
  m.box(carbon, 0, 1.245, 0.242, 0.632, 0.068, 0.88);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.143;
    m.box('#35475b', x, 1.281, 0.388, 0.043, 0.015, 0.41);
    m.box('#e9ece2', x, 1.312, 0.32 + 0.12 * Math.sin(4 * i), 0.105, 0.052, 0.054);
    m.box(i < 2 ? cyan : rose, x, 1.31, 0.05, 0.06, 0.067, 0.114);
  }
  m.box(carbon, 0, 1.473, -0.226, 0.718, 0.453, 0.078);
  m.box('#14515d', 0, 1.481, -0.177, 0.62, 0.34, 0.036);
  for (let i = -4; i <= 4; i++) {
    const h = 0.34 + 0.25 * Math.cos(1.72 * i);
    const c = i > 0 ? amber : cyan;
    m.box(c, i * 0.239, 0.273 + h / 2, 0.799, 0.118, h, 0.035);
    m.box(rose, i * 0.239, 0.322 + h, 0.799, 0.118, 0.039, 0.035);
    m.box(c, i * 0.063, 1.479, -0.15, 0.032, h * 0.43, 0.023);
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

/** Split logs with a folded blanket, drawn round the backyard fire. */
export function logSeats(m: HouseKit) {
  const pit = stops.frat.find((s) => s.id === 'firepit')!;
  for (const [i, { x, z }] of fireSeats.frat.entries()) {
    const a = Math.atan2(x - pit.x, z - pit.z);
    const u = Math.cos(a),
      v = -Math.sin(a);
    m.branch(
      '#6d4630',
      [x - 0.74 * u, 0.13, z - 0.74 * v],
      [x + 0.74 * u, 0.13, z + 0.74 * v],
      0.21,
      0.21,
    );
    for (const s of [-1, 1])
      m.branch(
        '#dba66c',
        [x + s * 0.74 * u, 0.13, z + s * 0.74 * v],
        [x + s * 0.76 * u, 0.13, z + s * 0.76 * v],
        0.17,
        0.17,
      );
    m.box(['#a83c3f', '#2c6d74', '#c98a35', '#5a4a86'][i], x, 0.29, z, 0.7, 0.07, 0.46, a);
  }
}

export function fire(m: HouseKit) {
  m.pot('#2c2633', 0, 0.21, 0, 1.21, 1.24, 0.42, 12);
  // A bed of coals that lights the logs from below.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.27 * Math.sqrt(i);
    m.add(
      lathe(0.09, 0.17, 0.13, 5),
      '#ff9a35',
      [r * Math.sin(a), 0.47, r * Math.cos(a)],
      i % 2 ? '#8d2417' : '#ff5a22',
    );
  }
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
  stack(m, 0, 1.19, 2.19, 1.19, rose);
}

// Keep floor details below the far-zoom player dots (y = 0.028).
// Static hardware lives in houseShell so it never enters the animated range.
function danceDeck(m: HouseKit) {
  m.box(carbon, 0.44, 0.0116, 2.63, 5.18, 0.0232, 3.035);
  for (const s of [-1, 1]) {
    m.box(steel, 0.44, 0.015, 2.63 + s * 1.49, 5.18, 0.019, 0.054);
    m.box(steel, 0.44 + s * 2.56, 0.015, 2.63, 0.06, 0.019, 2.95);
    for (let i = 0; i < 5; i++)
      m.box(s < 0 ? cyan : rose, i * 1.02 - 1.6, 0.019, 2.63 + s * 1.49, 0.655, 0.014, 0.038);
  }
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const x = i * 1.02 - 1.6,
        z = 1.66 + j * 0.97;
      m.box('#18233c', x, 0.016, z, 0.959, 0.016, 0.901);
    }
}

// All changing surfaces append to the moving end of the furniture batch.
export function danceLights(m: HouseKit, dj: Vec, firepit: Vec) {
  m.place(dj, () => {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const x = i * 1.02 - 1.6,
          z = 1.66 + j * 0.97;
        const colour = [cyan, '#2294cd', rose, '#8e6de8'][(i + j * 3) % 4];
        m.part(
          [x, 0.026, z],
          () => {
            m.box(colour, x, 0.019, z, 0.853, 0.013, 0.803);
            m.box('#071021', x, 0.019, z, 0.706, 0.016, 0.656);
          },
          (matrix, t, active) => {
            const wave = (Math.cos(3.7 * t + i * 0.93 - j * 0.74) + 1) / 2;
            const k = (active ? 0.92 : 0.73) + (active ? 0.13 : 0.29) * wave;
            matrix.makeScale(k, 1, k);
          },
        );
      }
  });
  m.place(firepit, () => {
    flames(m, [0, 0.46, 0], 0.68, 1.2);
    wisps(m, [0, 0.9, 0], false);
  });
}
