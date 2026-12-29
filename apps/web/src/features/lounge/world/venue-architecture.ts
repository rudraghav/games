import { BoxGeometry, BufferAttribute, CylinderGeometry, TorusGeometry } from 'three';
import { Enamel } from './landmarks';
import { salon, type TableSpot } from './model/layout';
import { seeded } from './model/random';
import { backyard, houseWalls, loftEdge, loftRise } from './model/house';
import { campTents, type Venue } from './model/venues';

const ivory = '#ffdf98';
const copper = '#c87548';
const cedar = '#954537';
const iron = '#241d32';
const ink = '#24253b';
const teal = '#309593';
const tau = 2 * Math.PI;

// Baked into the seating batch. Leave the interactive stations in their own
// meshes so a tap on a gallery or a carpet can never trigger a game.
export class Masonry extends Enamel {
  override bake() {
    const geometry = super.bake();
    // SalonScene displays linear output directly. Lift deep undertones to
    // preserve the midnight blues and avoid losing detail in dark timber.
    // Quantize after shading, once per build, then upload three bytes per
    // vertex instead of three floats. There is no per-frame conversion.
    const colour = geometry.getAttribute('color');
    const packed = Uint8Array.from(colour.array, (v) =>
      Math.round(255 * Math.pow(Math.min(1, v), 0.82)),
    );
    geometry.setAttribute('color', new BufferAttribute(packed, 3, true));
    return geometry;
  }

  // The rims occupy only a few pixels in the map view. Four faces across
  // the section keep a distinct warm top, shadow and two shoulders.
  override rim(
    paint: string,
    radius: number,
    tube: number,
    height: number,
    tilt = 0,
    x = 0,
    z = 0,
  ) {
    this.add(
      new TorusGeometry(radius, tube, 4, radius < 0.45 ? 16 : 32).rotateX(Math.PI / 2 + tilt),
      paint,
      [x, height, z],
    );
  }

  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.add(new BoxGeometry(w, h, d).rotateY(a), c, [x, y, z]);
  }
  pot(c: string, x: number, y: number, z: number, r: number, b: number, h: number, n = 12) {
    this.add(new CylinderGeometry(r, b, h, n), c, [x, y, z]);
  }
}

// The north face is always a backdrop. Keep its relief inside the existing
// wall clearance. Only low caps wrap towards the two possible camera sides.
export function addArchitecture(m: Masonry, id: Venue) {
  const desert = id === 'dunes';
  const trim = desert ? copper : '#98553b';
  const base = desert ? '#8a4a3c' : '#492838';
  for (const side of [-1, 1]) {
    const x = side * 11.3;
    const rise = desert ? 0 : loftRise;
    m.box(base, x, 1.9 + rise / 2, -12.07, 13, 3.8 + rise, 0.22);
    m.box(trim, x, 0.36 + rise, -11.91, 13, 0.65, 0.21);
    m.box(trim, x, 3.82 + rise, -11.99, 13.09, 0.27, 0.47);
    m.box(ivory, x, 3.99 + rise, -11.96, 13.04, 0.066, 0.41);
    if (desert) gallery(m, side);
    else windows(m, side);
    const spans =
      side < 0
        ? [[-12, 12]]
        : [
            [-12, salon.portal.z - salon.portal.width / 2],
            [salon.portal.z + salon.portal.width / 2, 12],
          ];
    for (const [from, to] of spans) {
      m.box(base, side * 18, 0.19, (from + to) / 2, 0.33, 0.38, to - from);
      m.box(trim, side * 18, 0.41, (from + to) / 2, 0.41, 0.075, to - from);
    }
  }
  m.box(base, 0, 0.15, 12, 36.35, 0.3, 0.34);
  m.box(trim, 0, 0.34, 12, 36.37, 0.084, 0.42);
  if (!desert) trophyCase(m);
  for (const { x, z } of salon.lamps) {
    const y = !desert && z < -5.5 ? loftRise : 0;
    m.pot(base, x, y + 0.17, z, 0.245, 0.3, 0.34, 8);
    m.pot(trim, x, y + 0.53, z, 0.075, 0.15, 0.4, 8);
    m.pot(ivory, x, y + 0.94, z, 0.21, 0.265, 0.49, desert ? 6 : 4);
    m.pot(desert ? teal : iron, x, y + 1.29, z, 0.04, 0.31, 0.23, desert ? 6 : 4);
  }
}

// The stage's copper and turquoise carry into a colonnade. Alternate the
// recessed bays: cool fluted screens and warm windows looking into the palace.
function gallery(m: Masonry, side: number) {
  for (let j = 0; j < 5; j++) {
    const x = side * (6.1 + j * 2.6);
    const glow = j % 2 ? '#479da2' : '#f39a54';
    m.box(iron, x, 1.46, -11.91, 1.97, 1.54, 0.13);
    m.oval(iron, [x, 2.21, -11.91], [1, 1, 0.075], 0, 0, 12);
    m.add(new TorusGeometry(1, 0.092, 4, 16, Math.PI), copper, [x, 2.18, -11.8]);
    for (let k = -2; k <= 2; k++) {
      const h = 1.17 + 0.76 * Math.sqrt(1 - (k * k) / 5);
      m.box(glow, x + 0.325 * k, 0.78 + h / 2, -11.813, 0.177, h, 0.035);
    }
    m.box(copper, x, 1.59, -11.779, 1.94, 0.094, 0.086);
    m.box(ivory, x, 0.72, -11.83, 2.12, 0.12, 0.27);
    m.box(cedar, x, 3.56, -11.89, 2.24, 0.29, 0.16);
    for (let k = -2; k <= 2; k++) m.box('#f4ac6b', x + k * 0.43, 3.56, -11.78, 0.12, 0.12, 0.075);
  }
  for (let j = 0; j <= 5; j++) {
    const x = side * (4.8 + j * 2.6);
    m.pot(copper, x, 1.85, -11.87, 0.111, 0.15, 3.55, 8);
    m.box('#e69a5a', x, 2.24, -11.87, 0.54, 0.21, 0.35);
    m.box('#e69a5a', x, 3.55, -11.87, 0.41, 0.51, 0.35);
    if (j === 2 || j === 5) {
      // Small domed pavilions break the roofline in silhouette.
      m.pot(cedar, x, 4.12, -12.02, 0.4, 0.46, 0.31, 8);
      m.oval(teal, [x, 4.37, -12.02], [0.55, 0.45, 0.38], 0, 0, 10);
      m.pot(ivory, x, 4.94, -12.02, 0.013, 0.077, 0.41, 6);
    } else m.pot('#e9925e', x, 4.13, -11.98, 0.15, 0.238, 0.28, 6);
  }
}

// Diamond-pane windows, a recessed record collection, oversized joinery.
// Cool glazing and oak are deliberately lighter than the maroon brickwork.
function windows(m: Masonry, side: number) {
  for (let j = 0; j < 3; j++) {
    const x = side * (7.03 + j * 4.2);
    m.box('#8e5940', x, loftRise + 2, -11.91, 3.32, 2.81, 0.13);
    m.box('#283c56', x, loftRise + 2, -11.81, 3.1, 2.59, 0.055);
    for (let k = -1; k <= 1; k++) {
      m.box(
        k === 0 ? '#689599' : '#527688',
        x + k * 0.98,
        loftRise + 2.5,
        -11.76,
        0.89,
        1.29,
        0.04,
      );
      m.box('#416278', x + k * 0.98, loftRise + 1.34, -11.76, 0.89, 0.82, 0.04);
    }
    m.box(copper, x, loftRise + 0.69, -11.81, 3.44, 0.13, 0.31);
  }
  for (let j = 0; j <= 3; j++) {
    const x = side * (4.93 + j * 4.2);
    m.box('#692f27', x, loftRise + 1.91, -11.907, 0.42, 3.8, 0.39);
    m.box(ivory, x, loftRise + 2.46, -11.72, 0.25, 0.6, 0.1);
  }
}

function trophyCase(m: Masonry) {
  m.box(iron, 0, loftRise + 1.95, -12.055, 9.67, 3.92, 0.27);
  for (const side of [-1, 1]) {
    const x = side * 3.18;
    for (let j = 0; j < 3; j++) {
      const y = loftRise + 0.53 + 1.01 * j;
      m.box(cedar, x, y, -11.8, 3.07, 0.13, 0.29);
      for (let k = -3; k <= 3; k++) {
        const h = 0.62 + 0.19 * Math.sin(k * 4 + j);
        m.box(
          [ivory, '#427b7b', '#ae4e46', copper, '#5a3454'][(k + j + 3) % 5],
          x + k * 0.39,
          y + h / 2 + 0.065,
          -11.81,
          0.328,
          h,
          0.15,
        );
      }
    }
    m.box('#ae6d3f', side * 1.6, loftRise + 1.9, -11.85, 0.16, 3.8, 0.25);
  }
  m.box('#87313d', 0, loftRise + 2, -11.84, 2.94, 3.37, 0.19);
  m.oval('#d69a56', [0, loftRise + 2.09, -11.755], [1.25, 1.25, 0.064], 0, 0, 10);
  m.oval(ink, [0, loftRise + 2.09, -11.705], [1.1, 1.1, 0.042], 0, 0, 10);
  m.box(ivory, 0, loftRise + 2, -11.68, 0.12, 0.77, 0.046);
  m.box(ivory, 0, loftRise + 1.54, -11.68, 0.78, 0.14, 0.046);
  m.add(new CylinderGeometry(0.58, 0.21, 0.7, 10).scale(1, 1, 0.049), ivory, [
    0,
    loftRise + 2.46,
    -11.68,
  ]);
  m.box('#c68047', 0, loftRise + 3.93, -11.86, 9.71, 0.24, 0.45);
}

type Brush = CanvasRenderingContext2D;

function glow(c: Brush, x: number, z: number, rad: number, ink: string) {
  const g = c.createRadialGradient(x, z, 0, x, z, rad);
  g.addColorStop(0, ink);
  g.addColorStop(1, ink.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - rad, z - rad, rad * 2, rad * 2);
}

// A second ring of tiny stone lozenges picks out the direction of the walk
// when the camera turns on portrait. Coordinates stay in world metres.
function rosette(c: Brush, x: number, z: number, r: number) {
  c.save();
  c.translate(x, z);
  c.scale(r, r);
  c.lineWidth = 0.025;
  c.strokeStyle = '#ffdd9796';
  for (const radius of [1.02, 0.94, 0.63]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24);
    c.fillStyle = i % 2 ? '#eea258ba' : '#659895c4';
    c.beginPath();
    c.moveTo(0, 0.56);
    c.lineTo(0.089, 0.76);
    c.lineTo(0, i % 2 ? 0.93 : 0.86);
    c.lineTo(-0.089, 0.76);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** The procession: from the door to the stage, the Afterglow sail, the camp and the chai cart. */
const route: [number, number][][] = [
  [
    [0, 0.5],
    [-1.2, 3.2],
    [-3.2, 5.4],
    [-4.2, 7.4],
  ],
  [
    [2, 1.6],
    [6, 3.2],
    [11.7, 3.6],
    [12, 7],
    [12, 9.8],
    [14.4, 10.6],
  ],
  [
    [-12, 0.6],
    [-13.4, 0.9],
    [-14.6, 0.5],
    [-14.85, -1],
  ],
];
export const routeLamps = [
  { x: -2.75, z: 3.3 },
  { x: -0.4, z: 4.9 },
  { x: -5, z: 5.2 },
  { x: 5.6, z: 2.45 },
  { x: 11, z: 2.75 },
  { x: 12.75, z: 5 },
  { x: 11.9, z: 11 },
  { x: -10.4, z: -0.95 },
  { x: -12.6, z: 2.05 },
  { x: -17.1, z: -1.15 },
  { x: 14.4, z: 1.9 },
  { x: 14.4, z: -0.95 },
];

function courtyard(c: Brush) {
  // Open sand. The wind leaves short broken ripples that lean on the same slow swell.
  const r = seeded(2241);
  c.fillStyle = '#b27c55';
  c.fillRect(-18, -12, 36, 24);
  for (let i = 0; i < 34; i++)
    glow(c, -18 + r() * 36, -12 + r() * 24, 1.8 + r() * 3.6, i % 2 ? '#e3b27c4d' : '#75434652');
  const swell = (x: number, z: number) =>
    0.42 * Math.sin(x * 0.3 + z * 0.62) +
    0.13 * Math.sin(x * 1.3 - z) +
    0.05 * Math.sin(x * 3.1 + z);
  c.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = -18.4 + r() * 36.4,
      z = -12 + r() * 24.4,
      long = 0.5 + r() * 1.5;
    // Bare patches between the ripples keep the sand from reading as wood grain.
    if (Math.sin(x * 0.5 + z * 0.8) + Math.sin(x * 0.27 - z * 0.45) < -0.35) continue;
    for (const [drop, ink, width] of [
      [0.055, '#70423f3d', 0.085],
      [0, '#ffdba53d', 0.045],
    ] as const) {
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.beginPath();
      for (let k = 0; k <= 5; k++) {
        const at = x + (long * k) / 5;
        c.lineTo(at, z + drop + swell(at, z));
      }
      c.stroke();
    }
  }
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = i % 3 ? '#ffe2b03a' : '#5a313438';
    c.fillRect(-18 + r() * 36, -12 + r() * 24, 0.03 + r() * 0.05, 0.03);
  }
  // Worn sandstone in front of the palace, half buried along its southern edge.
  for (let row = 0; row < 9; row++)
    for (let j = 0; j < 25; j++) {
      const x = -18 + 1.5 * j - (row % 2) * 0.75,
        y = -12 + row;
      const buried = 1 - Math.max(0, (row - 5 + r() * 1.6) / 3.4);
      if (buried <= 0.12) continue;
      const shade = Math.round(230 * Math.min(1, buried))
        .toString(16)
        .padStart(2, '0');
      c.fillStyle = ['#935845', '#86503f', '#9f654c'][Math.floor(r() * 3)] + shade;
      c.fillRect(x + 0.03, y + 0.03, 1.44, 0.94);
      c.fillStyle = '#ffd9a030';
      c.fillRect(x + 0.03, y + 0.03, 1.44, 0.03);
    }
  // Trodden paths: a soft pale track, with footprints that keep to alternate sides.
  for (const path of route) {
    let step = 0;
    for (let i = 1; i < path.length; i++) {
      const p = [path[i - 2] ?? path[i - 1], path[i - 1], path[i], path[i + 1] ?? path[i]];
      const at = (t: number) =>
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p[1][k] +
              (p[2][k] - p[0][k]) * t +
              (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
              (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3),
        );
      const parts = Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 0.36);
      for (let k = 0; k < parts; k++, step++) {
        const [x, z] = at(k / parts),
          [nx, nz] = at((k + 1) / parts);
        glow(c, x, z, 1.15, '#ffd9a138');
        c.save();
        c.translate(x, z);
        c.rotate(Math.atan2(nz - z, nx - x));
        c.translate(0, (step % 2 ? 0.17 : -0.17) + (r() - 0.5) * 0.2);
        c.scale(1, 0.5);
        c.fillStyle = '#6b3d395c';
        c.beginPath();
        c.arc(0, 0, 0.12, 0, tau);
        c.fill();
        c.restore();
      }
    }
  }
  // The woven cloth from the eastern arch, past the fountain, to the Afterglow sail.
  c.fillStyle = '#2a162a66';
  c.fillRect(-11.9, -0.52, 29.9, 2.18);
  c.fillStyle = '#5a2440';
  c.fillRect(-11.9, -0.57, 29.9, 2.14);
  for (const s of [-1, 1]) {
    c.fillStyle = '#e8ae63';
    c.fillRect(-11.9, 0.46 + s * 0.91, 29.9, 0.08);
    c.fillStyle = '#2f8c84';
    c.fillRect(-11.9, 0.47 + s * 0.76, 29.9, 0.07);
    for (let i = 0; i < 99; i++) {
      c.fillStyle = i % 2 ? '#ffb54a' : '#ef6a34';
      c.beginPath();
      c.arc(-11.75 + i * 0.3, 0.5 + s * 0.64, 0.07, 0, tau);
      c.fill();
    }
  }
  for (let i = -10; i <= 15; i++) {
    c.save();
    c.translate(i * 1.13, 0.5);
    c.rotate(Math.PI / 4);
    c.strokeStyle = '#ecaa6a';
    c.lineWidth = 0.045;
    c.strokeRect(-0.3, -0.3, 0.6, 0.6);
    c.fillStyle = i % 2 ? '#2f8c84' : '#d9713f';
    c.fillRect(-0.17, -0.17, 0.34, 0.34);
    c.restore();
  }
  // Its loose western end, and a second cloth up to the stage carpet.
  for (let i = 0; i < 14; i++) {
    c.fillStyle = i % 2 ? '#e8ae63' : '#5a2440';
    c.fillRect(-12.18, -0.54 + i * 0.153, 0.3, 0.06);
  }
  c.fillStyle = '#5a2440';
  c.fillRect(-0.95, -3.62, 1.9, 1.7);
  c.fillStyle = '#e8ae63';
  for (const s of [-1, 1]) c.fillRect(s * 0.84 - 0.03, -3.62, 0.06, 1.7);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, -3.3 + i * 0.52);
    c.rotate(Math.PI / 4);
    c.fillStyle = i % 2 ? '#2f8c84' : '#d9713f';
    c.fillRect(-0.15, -0.15, 0.3, 0.3);
    c.restore();
  }
  for (const { x, z } of routeLamps) glow(c, x, z, 1.15, '#ffb85c9c');
  // Drifted shade behind each tent, and the camp's own mat.
  for (const { x, z } of campTents) glow(c, x + 0.25, z + 0.15, 1.75, '#1a0e1fdd');
  c.fillStyle = '#391f34f2';
  c.beginPath();
  c.arc(0, 0.5, 2.77, 0, tau);
  c.fill();
  rosette(c, 0, 0.5, 2.67);
}

function club(c: Brush, tables: TableSpot[]) {
  const r = seeded(2219);
  c.fillStyle = '#613831';
  c.fillRect(-18, -12, 36, 12 + loftEdge);
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 9; j++) {
      const x = -18 + j * 4 + (i % 2 ? 2 : 0);
      c.fillStyle = r() < 0.5 ? '#cf8b4933' : '#22183144';
      c.fillRect(x, -12 + i * 0.5, 3.965, 0.466);
      c.fillStyle = '#e6c0864d';
      c.fillRect(x, -12 + i * 0.5, 3.85, 0.022);
    }
  }
  const clip = (x: number, z: number, w: number, d: number, draw: () => void) => {
    c.save();
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(x + w, z);
    c.lineTo(x + w, z + d);
    c.lineTo(x, z + d);
    c.closePath();
    c.clip();
    draw();
    c.restore();
  };
  const south = 12 - backyard.gate;
  // Library: herringbone oak between the two games upstairs.
  clip(-2.95, -12, 5.9, 12 + loftEdge, () => {
    for (let i = -14; i < 15; i++)
      for (let j = 0; j < 16; j++)
        for (const s of [0, 1]) {
          c.save();
          c.translate(i * 0.42 + s * 0.21, -12.4 + j * 0.42 + s * 0.21);
          c.rotate(s ? -Math.PI / 4 : Math.PI / 4);
          c.fillStyle = ['#8a5434', '#7a4730', '#96603c'][(i + 2 * j + s + 30) % 3];
          c.fillRect(-0.28, -0.07, 0.57, 0.13);
          c.restore();
        }
  });
  // Darts: a rubber mat with the throwing line, set back from the board.
  c.fillStyle = '#1b2230e0';
  c.fillRect(4.45, -9.4, 1.9, 3.2);
  c.fillStyle = '#f1d9a4';
  c.fillRect(4.62, -7.55, 1.56, 0.07);
  // Drinks bar: glazed tiles behind the wooden hall.
  clip(-18, loftEdge, 8.74, 5, () => {
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 9; j++) {
        c.fillStyle = (i + j) % 2 ? '#c9b78f' : '#1f4d4b';
        c.fillRect(-18 + i * 0.62, loftEdge + j * 0.62, 0.6, 0.6);
        c.fillStyle = '#ffffff1c';
        c.fillRect(-18 + i * 0.62, loftEdge + j * 0.62, 0.6, 0.05);
      }
    c.fillStyle = '#2a141c66';
    c.fillRect(-18, loftEdge, 8.74, 5);
  });
  // Den: a dark tartan. Billiards: green cloth. Card room: a damask of small diamonds.
  clip(-18, backyard.gate, 9.02, south, () => {
    c.fillStyle = '#17303d';
    c.fillRect(-18, backyard.gate, 9.02, south);
    for (const [ink, step, wide] of [
      ['#2f6a5a66', 1.8, 0.62],
      ['#b9494a55', 1.8, 0.09],
      ['#e4c07a44', 1.8, 0.04],
    ] as const)
      for (let k = 0; k < 6; k++) {
        const shift = wide < 0.5 ? 1.02 : 0;
        c.fillStyle = ink;
        c.fillRect(-18 + k * step + shift, backyard.gate, wide, south);
        c.fillRect(-18, backyard.gate + k * step + shift, 9.02, wide);
      }
  });
  c.fillStyle = '#1b4a41';
  c.fillRect(-8.98, backyard.gate, 6, south);
  clip(-2.97, backyard.gate, 5.94, south, () => {
    c.fillStyle = '#43202f';
    c.fillRect(-2.97, backyard.gate, 5.94, south);
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 17; j++) {
        c.save();
        c.translate(-2.97 + i * 0.6, backyard.gate + j * 0.6);
        c.rotate(Math.PI / 4);
        c.fillStyle = (i + j) % 2 ? '#c9845a55' : '#7a3a48aa';
        c.fillRect(-0.11, -0.11, 0.22, 0.22);
        c.restore();
      }
  });
  // Arcade: a black carpet covered in bright shapes.
  clip(backyard.right, backyard.gate, 18 - backyard.right, south, () => {
    c.fillStyle = '#151029';
    c.fillRect(backyard.right, backyard.gate, 18 - backyard.right, south);
    for (let i = 0; i < 90; i++) {
      const ink = ['#ff5f9a', '#4fe0ee', '#ffd45a', '#9a7bff'][i % 4] + 'a8';
      c.save();
      c.translate(backyard.right + r() * 9.1, backyard.gate + r() * south);
      c.rotate(r() * tau);
      c.strokeStyle = ink;
      c.fillStyle = ink;
      c.lineWidth = 0.07;
      c.beginPath();
      if (i % 3 === 0) c.arc(0, 0, 0.2, 0, 4.2);
      else if (i % 3 === 1)
        for (let k = 0; k < 5; k++) c.lineTo(k * 0.15 - 0.3, k % 2 ? 0.11 : -0.11);
      else c.fillRect(-0.06, -0.06, 0.12, 0.12);
      c.stroke();
      c.restore();
    }
  });
  c.fillStyle = '#23203b';
  c.fillRect(9.25, loftEdge, 8.75, -loftEdge);
  // Taped-down cables from the booth to the big speaker.
  c.strokeStyle = '#090a14';
  c.lineWidth = 0.09;
  for (const k of [0, 0.17]) {
    c.beginPath();
    c.moveTo(13.7, -4.9 + k);
    c.lineTo(14.5 + k, -4.9 + k);
    c.lineTo(14.7 + k, -3.6);
    c.lineTo(15.3, -3.4 + k);
    c.stroke();
  }
  // Soft turf, a broken flagstone path and a ring of worn pavers around the fire.
  const { left, right, gate } = backyard;
  c.fillStyle = '#28543f';
  c.fillRect(left, gate, right - left, 12 - gate);
  // Mown stripes, then tufts.
  c.fillStyle = '#32654a';
  for (let i = 0; i < 4; i++) c.fillRect(left + 0.75 + i * 1.5, gate, 0.75, 12 - gate);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = ['#4f7d57', '#3d6c4c', '#1f4334', '#6b9560'][i % 4];
    c.fillRect(
      left + r() * (right - left - 0.12),
      gate + r() * (12 - gate),
      0.05 + r() * 0.07,
      0.031 + r() * 0.05,
    );
  }
  c.save();
  c.translate(5.97, 7.47);
  for (let i = 0; i < 22; i++) {
    c.rotate(tau / 22);
    c.fillStyle = i % 3 ? '#756050' : '#624a43';
    c.fillRect(-0.281, -2.39, 0.56, 0.68);
  }
  c.restore();
  // Worn stepping stones from the back door to the fire.
  for (let j = 0; j < 4; j++) {
    c.save();
    c.translate(5.44 + 0.13 * j, gate + 0.35 + j * 0.62);
    c.rotate(0.12 * Math.sin(j * 3));
    c.fillStyle = '#1a352a88';
    c.fillRect(-0.62, -0.18, 1.28, 0.52);
    c.fillStyle = j % 2 ? '#8b7a68' : '#9a8972';
    c.fillRect(-0.62, -0.25, 1.24, 0.5);
    c.restore();
  }
  for (const { x, z } of tables) {
    c.save();
    c.translate(x, z);
    c.fillStyle = x > 0 ? '#722f3cee' : '#233951ee';
    c.fillRect(-2.82, -2.82, 5.64, 5.64);
    c.strokeStyle = '#f8c887ad';
    c.lineWidth = 0.06;
    for (const radius of [2.41, 2.67]) c.strokeRect(-radius, -radius, 2 * radius, 2 * radius);
    for (let k = 0; k < 4; k++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#c9966dce';
      for (let j = -4; j <= 4; j++) c.fillRect(j * 0.504 - 0.09, -2.607, 0.18, 0.13);
      c.fillRect(2.17, -2.56, 0.39, 0.39);
    }
    c.restore();
  }
  // Ground the room dividers. The loft rail casts a deeper shadow than
  // the garden fence and the open flights remain clear.
  for (const { x, z, w, d, kind } of houseWalls) {
    c.save();
    c.translate(x, z);
    if (w < d) c.rotate(-Math.PI / 2);
    const length = Math.max(w, d),
      half = Math.min(w, d) / 2;
    const reach = kind === 'edge' ? 1.65 : kind === 'fence' ? 0.42 : 0.83;
    const fade = c.createLinearGradient(0, half, 0, half + reach);
    fade.addColorStop(0, '#100d21ba');
    fade.addColorStop(0.33, '#150f2642');
    fade.addColorStop(1, '#150f2600');
    c.fillStyle = fade;
    c.fillRect(-length / 2, half, length, reach);
    c.restore();
  }
  // Varsity floor inlay and a pair of narrow racing stripes. Leave a break
  // in the centre for the brass trophy and at the door for its light spill.
  for (const s of [-1, 1]) {
    c.save();
    c.translate(0, 0.5);
    c.scale(s, 1);
    c.fillStyle = '#1c3142ba';
    c.fillRect(3.05, -0.48, 12.71, 0.96);
    c.fillStyle = '#e9c28c91';
    c.fillRect(3.05, -0.62, 12.71, 0.082);
    c.fillRect(3.05, 0.54, 12.71, 0.082);
    c.fillRect(3.05, -0.061, 12.71, 0.122);
    c.restore();
  }
  c.fillStyle = '#48202bdc';
  c.beginPath();
  c.arc(0, 0.5, 2.88, 0, tau);
  c.fill();
  for (let k = 0; k < 15; k++) {
    const a = (tau * (k + 4)) / 22;
    c.fillStyle = '#f3cc83';
    c.beginPath();
    c.moveTo(2.27 * Math.sin(a), 0.5 + 2.27 * Math.cos(a));
    for (let j = 1; j < 10; j++) {
      const rad = j % 2 ? 0.076 : 0.169;
      c.lineTo(
        2.1 * Math.sin(a) + rad * Math.sin(a + (j * tau) / 10),
        0.5 + 2.1 * Math.cos(a) + rad * Math.cos(a + (j * tau) / 10),
      );
    }
    c.fill();
  }
}

/** All surface detail shares the existing 1440 × 960 ground texture. */
export function paintArchitecture(c: Brush, id: Venue, tables: TableSpot[]) {
  const desert = id === 'dunes';
  if (desert) courtyard(c);
  else club(c, tables);
  const edge = c.createLinearGradient(0, -12, 0, 12);
  edge.addColorStop(0, '#1a1228b8');
  edge.addColorStop(0.18, '#1a122800');
  edge.addColorStop(0.84, '#1a122800');
  edge.addColorStop(1, '#15112a85');
  c.fillStyle = edge;
  c.fillRect(-18, -12, 36, 24);
  const sides = c.createLinearGradient(-18, 0, 18, 0);
  sides.addColorStop(0, '#1712239b');
  sides.addColorStop(0.12, '#17122300');
  sides.addColorStop(0.88, '#17122300');
  sides.addColorStop(1, '#1712239b');
  c.fillStyle = sides;
  c.fillRect(-18, -12, 36, 24);
  c.lineWidth = 0.061;
  c.strokeStyle = '#f5bd7563';
  // The house has a skirting line. Sand has no border.
  for (const inset of desert ? [] : [0.43, 0.57])
    c.strokeRect(-18 + inset, -12 + inset, 36 - inset * 2, 24 - inset * 2);
  if (desert) {
    // Tapered shafts of amber light from the two side galleries are
    // static. Bake the grille pattern once, on the same ground canvas.
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = side * (6.1 + 2.6 * i);
        c.save();
        c.translate(x, -11.9);
        c.transform(1, 0, -0.24 * side, 1, 0, 0);
        const spill = c.createLinearGradient(0, 0, 0, 4.6);
        spill.addColorStop(0, '#ffdb8d7d');
        spill.addColorStop(1, '#ffb56a00');
        c.fillStyle = spill;
        for (let j = -2; j <= 2; j++) {
          c.fillRect(j * 0.39 - 0.14, 0.03, 0.3, 0.9);
          c.fillRect(j * 0.39 - 0.14, 1.02, 0.3, 3.45 - 0.25 * Math.abs(j));
        }
        c.restore();
      }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        glow(c, s * (6.1 + 2.6 * j), -11.96, 2.8, j % 2 ? '#2c999767' : '#ff9b4774');
    }
  } else {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = side * (7.03 + j * 4.2);
        glow(c, x, -11.39, 3.61, '#699ec575');
        // Sloping pool of light split by the leaded panes.
        c.save();
        c.translate(x, -11.88);
        c.transform(1, 0, -0.22, 1, 0, 0);
        const spill = c.createLinearGradient(0, 0, 0, 3.44);
        spill.addColorStop(0, '#abc8dd84');
        spill.addColorStop(1, '#abc8dd00');
        c.fillStyle = spill;
        for (let k = -1; k <= 1; k++) {
          c.fillRect(0.98 * k - 0.44, 0, 0.88, 1.2);
          c.fillRect(0.98 * k - 0.44, 1.32, 0.88, 2.12);
        }
        c.restore();
      }
    }
  }
  for (const { x, z } of salon.lamps) glow(c, x, z, 2.8, '#ffb350ba');
  for (const { x, z, seats } of tables) {
    glow(c, x, z, 3.54, desert ? '#ff973963' : '#fcad5f41');
    glow(c, x + 0.17, z + 0.29, 1.91, '#150e25ec');
    for (const seat of seats) glow(c, seat.x + 0.12, seat.z + 0.22, 0.91, '#100a1ebd');
  }
  glow(c, 0.15, 0.78, 1.79, '#151129ed');
}
