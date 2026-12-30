import type { Object3D } from 'three';
import { salon } from './model/layout';
import { between, seeded } from './model/random';
import {
  alcoveInks,
  brazier,
  deckEdgeZ,
  orbits,
  planets,
  reefPaths,
  roomPlans,
  shelter,
  type PlannedRoom,
} from './model/room-plans';
import { RoomGround } from './room-ground';

/** The painted floors of the terrace, the reef and the observatory, in metres. */
const tau = Math.PI * 2;
const { bounds } = salon;
type Brush = CanvasRenderingContext2D;

function halo(c: Brush, x: number, z: number, r: number, ink: string, middle = 0) {
  const light = c.createRadialGradient(x, z, r * middle, x, z, r);
  light.addColorStop(0, ink);
  light.addColorStop(1, ink.slice(0, 7) + '00');
  c.fillStyle = light;
  c.fillRect(x - r, z - r, 2 * r, 2 * r);
}
function circle(c: Brush, x: number, z: number, r: number, ink: string, width: number) {
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, z, r, 0, tau);
  c.stroke();
}
function edges(c: Brush, ink: string) {
  for (const [x0, z0, x1, z1] of [
    [-18, 0, -14.5, 0],
    [18, 0, 14.5, 0],
    [0, -12, 0, -9.4],
    [0, 12, 0, 9.4],
  ]) {
    const shade = c.createLinearGradient(x0, z0, x1, z1);
    shade.addColorStop(0, ink + 'cc');
    shade.addColorStop(1, ink + '00');
    c.fillStyle = shade;
    c.fillRect(-18, -12, 36, 24);
  }
}

function terrace(c: Brush, r: () => number) {
  const range = (a: number, b: number) => between(r, a, b);
  const board = (x: number, z: number, w: number, d: number, inks: string[]) => {
    c.fillStyle = inks[Math.floor(r() * inks.length)];
    c.fillRect(x + 0.015, z + 0.015, w - 0.03, d - 0.03);
    c.fillStyle = '#ffd1a01f';
    c.fillRect(x + 0.015, z + 0.015, w - 0.03, 0.035);
  };
  // Wet slate, laid in long courses.
  c.fillStyle = '#2b2d40';
  c.fillRect(-18, -12, 36, 24);
  for (let z = deckEdgeZ, row = 0; z < 12; z += 1.05, row++)
    for (let x = -18 - (row % 3) * 0.7; x < 18; x += 2.1)
      board(x, z, 2.1, 1.05, ['#474a62', '#4f5169', '#41445c', '#565468']);
  // A few puddles hold the evening sky. Rain lands in some of them.
  const dry = Object.values(roomPlans.terrace.tables);
  const puddles: [number, number, number][] = [];
  for (let i = 0; i < 400 && puddles.length < 7; i++) {
    const x = range(-8, 16.6),
      z = range(-2.6, 11),
      long = range(0.8, 1.5);
    if (Math.abs(z - 0.5) < 1.1 + long * 0.5) continue;
    if (dry.some((t) => Math.hypot(t.x - x, t.z - z) < 2.7 + long * 0.7)) continue;
    if (puddles.some(([px, pz, size]) => Math.hypot(px - x, (pz - z) * 1.7) < size + long + 2))
      continue;
    puddles.push([x, z, long]);
  }
  for (const [i, [x, z, long]] of puddles.entries()) {
    const wave = [range(0.08, 0.18), range(0.04, 0.1), r() * tau, r() * tau];
    const outline = (grow: number) => {
      c.beginPath();
      for (let k = 0; k < 48; k++) {
        const a = (k * tau) / 48;
        const far =
          long *
          grow *
          (1 + wave[0] * Math.sin(2 * a + wave[2]) + wave[1] * Math.sin(3 * a + wave[3]));
        c.lineTo(x + far * Math.cos(a), z + far * 0.46 * Math.sin(a));
      }
      c.closePath();
    };
    outline(1.05);
    c.fillStyle = '#343750';
    c.fill();
    c.save();
    outline(1);
    c.clip();
    // The sky lies across the water from light to dark, so it reads as water and not as a stain.
    const sky = c.createLinearGradient(x, z - long * 0.5, x, z + long * 0.5);
    sky.addColorStop(0, '#7f8cb4');
    sky.addColorStop(0.45, '#59658f');
    sky.addColorStop(1, '#474e74');
    c.fillStyle = sky;
    c.fillRect(x - 2 * long, z - long, 4 * long, 2 * long);
    c.restore();
    outline(0.99);
    c.strokeStyle = '#c4d5f84d';
    c.lineWidth = 0.03;
    c.stroke();
    if (i % 2) continue;
    for (const ring of [0.12, 0.25]) {
      c.save();
      c.translate(x + 0.2 * long, z);
      c.scale(1, 0.6);
      circle(c, 0, 0, ring, '#e6efff8c', 0.025);
      c.restore();
    }
  }
  // Dry stepping slabs join the door, the lanterns and the shelter.
  for (let x = -9; x < 17.4; x += 1.22) {
    if (Math.abs(x + 0.55) < 1.9) continue;
    c.fillStyle = '#1b1c2e88';
    c.fillRect(x + 0.05, -0.31, 1.12, 1.75);
    board(x, -0.38, 1.12, 1.75, ['#8d8792', '#989098', '#837f8d']);
  }
  // The timber deck along the north side, one step up in tone and direction.
  for (let x = -18; x < 18; x += 0.42)
    for (let z = -12 - range(0, 2.4); z < deckEdgeZ; z += 3.1)
      if (z + 3.1 > -12)
        board(x, z, 0.42, Math.min(3.1, deckEdgeZ - z), [
          '#7f4a38',
          '#8c543e',
          '#744234',
          '#94603f',
        ]);
  c.fillStyle = '#d69a5d';
  c.fillRect(-18, deckEdgeZ - 0.12, 36, 0.12);
  c.fillStyle = '#14152699';
  c.fillRect(-18, deckEdgeZ, 36, 0.3);
  // The shelter's own floor, with a woven mat round the brazier.
  const { minX, maxX, minZ, maxZ } = shelter;
  c.fillStyle = '#14152699';
  c.fillRect(minX - 0.1, minZ - 0.1, maxX - minX + 0.4, maxZ - minZ + 0.4);
  for (let z = minZ; z < maxZ - 0.1; z += 0.58)
    for (let x = minX; x < maxX - 0.1; x += (maxX - minX) / 3)
      board(x, z, (maxX - minX) / 3, 0.58, ['#a5683f', '#b17346', '#98603c']);
  c.strokeStyle = '#e8b673';
  c.lineWidth = 0.1;
  c.strokeRect(minX + 0.05, minZ + 0.05, maxX - minX - 0.1, maxZ - minZ - 0.1);
  for (const [far, ink] of [
    [2.35, '#5d2836'],
    [2.22, '#d99a55'],
    [2.08, '#8d3a40'],
    [1.55, '#e2ad66'],
    [1.45, '#1f6467'],
  ] as const) {
    c.fillStyle = ink;
    c.beginPath();
    c.arc(brazier.x, brazier.z, far, 0, tau);
    c.fill();
  }
  for (let i = 0; i < 40; i++) {
    const a = (i * tau) / 40;
    c.fillStyle = i % 2 ? '#f0c27c' : '#5d2836';
    c.beginPath();
    c.arc(brazier.x + 1.82 * Math.cos(a), brazier.z + 1.82 * Math.sin(a), 0.09, 0, tau);
    c.fill();
  }
  halo(c, brazier.x, brazier.z, 4.6, '#ff9a4a8c');
  for (const { x, z } of roomPlans.terrace.lamps) halo(c, x, z, 3.2, '#ffab5c80');
  for (const { x, z } of Object.values(roomPlans.terrace.tables)) halo(c, x, z, 3.6, '#ffc78a3d');
  edges(c, '#17142a');
}

function reef(c: Brush, r: () => number) {
  const range = (a: number, b: number) => between(r, a, b);
  const { tables, lamps } = roomPlans.reef;
  // Clear, even water. Everything you walk on is pale sand with one clean edge.
  c.fillStyle = '#1d7288';
  c.fillRect(-18, -12, 36, 24);
  halo(c, 0, 0.5, 19, '#2f97a8b8');
  c.lineCap = c.lineJoin = 'round';
  const beds = Object.values(tables);
  /** Every route and alcove as one shape, grown by `more`, so no edge shows where two meet. */
  const sand = (ink: string, more: number) => {
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 2 * (1 + more);
    for (const line of reefPaths) {
      c.beginPath();
      for (const [x, z] of line) c.lineTo(x, z);
      c.stroke();
    }
    const round = (x: number, z: number, far: number, turn: number) => {
      c.beginPath();
      for (let k = 0; k < 72; k++) {
        const a = (k * tau) / 72;
        const wide = far + more + 0.1 * Math.sin(5 * a + turn) + 0.06 * Math.sin(8 * a - turn);
        c.lineTo(x + wide * Math.cos(a), z + wide * Math.sin(a));
      }
      c.closePath();
      c.fill();
    };
    for (const [i, { x, z }] of beds.entries()) round(x, z, 2.75, i);
    round(0, 0.5, 3.1, 2);
  };
  // Each alcove glows in its own coral's colour, just outside its sand.
  for (const [i, { x, z }] of beds.entries()) halo(c, x, z, 4.9, alcoveInks[i] + '80', 0.5);
  sand('#155f76', 0.24);
  sand('#8fd3c4', 0.1);
  sand('#d9e6c6', 0);
  // Long, quiet ripples in the open water only.
  const beside = (x: number, z: number, [ax, az]: number[], [bx, bz]: number[]) => {
    const [dx, dz] = [bx - ax, bz - az];
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(ax + dx * k - x, az + dz * k - z);
  };
  const wet = (x: number, z: number) =>
    beds.every((bed) => Math.hypot(bed.x - x, bed.z - z) > 3.4) &&
    Math.hypot(x, z - 0.5) > 3.8 &&
    reefPaths.every((line) => line.every((p, i) => !i || beside(x, z, line[i - 1], p) > 1.4));
  const dry = (x: number, z: number) =>
    beds.some((bed) => Math.hypot(bed.x - x, bed.z - z) < 2.5) ||
    Math.hypot(x, z - 0.5) < 2.9 ||
    reefPaths.some((line) => line.some((p, i) => i > 0 && beside(x, z, line[i - 1], p) < 0.8));
  for (let i = 0; i < 90; i++) {
    const x = range(-17.5, 16),
      z = range(-11.6, 11.6),
      long = range(0.8, 1.7);
    if (!wet(x, z) || !wet(x + long, z)) continue;
    c.strokeStyle = i % 3 ? '#7fd3d63d' : '#0f546b66';
    c.lineWidth = 0.06;
    c.beginPath();
    c.moveTo(x, z);
    c.bezierCurveTo(x + long * 0.3, z - 0.2, x + long * 0.6, z + 0.18, x + long, z);
    c.stroke();
  }
  // Fine wind lines in the sand itself.
  for (let i = 0; i < 260; i++) {
    const x = range(-17, 17),
      z = range(-11.5, 11.5),
      long = range(0.35, 0.9);
    if (!dry(x, z) || !dry(x + long, z)) continue;
    c.strokeStyle = i % 2 ? '#b3c5a666' : '#f1f7dd80';
    c.lineWidth = 0.045;
    c.beginPath();
    c.moveTo(x, z);
    c.quadraticCurveTo(x + long / 2, z - 0.13, x + long, z + 0.02);
    c.stroke();
  }
  // Shells, pebbles and starfish, thicker near the coral.
  for (let i = 0; i < 190; i++) {
    const near = Object.values(tables)[i % 6];
    const a = r() * tau;
    const [x, z] =
      i % 4
        ? [near.x + range(2.6, 4) * Math.cos(a), near.z + range(2.6, 4) * Math.sin(a)]
        : [range(-18, 18), range(-12, 12)];
    c.fillStyle = ['#fff1dccc', '#ffb7a0cc', '#7fd6cacc', '#154f63aa'][i % 4];
    c.beginPath();
    if (i % 23) c.arc(x, z, range(0.03, 0.08), 0, tau);
    else
      for (let k = 0; k < 10; k++) {
        const far = k % 2 ? 0.08 : 0.2;
        c.lineTo(x + far * Math.cos(a + (k * tau) / 10), z + far * Math.sin(a + (k * tau) / 10));
      }
    c.closePath();
    c.fill();
  }
  for (const { x, z } of lamps) halo(c, x, z, 2.8, '#9dfff066');
  edges(c, '#082c4a');
}

function stars(c: Brush, r: () => number) {
  const range = (a: number, b: number) => between(r, a, b);
  const x0 = 0,
    z0 = 0.5;
  c.fillStyle = '#1c1a45';
  c.fillRect(-18, -12, 36, 24);
  halo(c, x0, z0, 17, '#4a3d9acc');
  halo(c, -9, -6, 8, '#8a3f8a3a');
  halo(c, 10, 7, 8, '#2f6fa83a');
  // Twenty-four hour wedges, dark and light in turn, like the face of a clock.
  for (let i = 0; i < 24; i++) {
    if (i % 2) continue;
    c.fillStyle = '#ffffff0b';
    c.beginPath();
    c.moveTo(x0, z0);
    c.arc(x0, z0, 30, (i * tau) / 24, ((i + 1) * tau) / 24);
    c.closePath();
    c.fill();
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = ['#fff3d0', '#bcd4ff', '#ffc9e6'][i % 3] + (r() < 0.2 ? 'dd' : '66');
    c.beginPath();
    c.arc(range(-18, 18), range(-12, 12), r() ** 5 * 0.07 + 0.012, 0, tau);
    c.fill();
  }
  // A lit way in from the door, brightest at the threshold.
  for (let i = 0; i <= 30; i++)
    halo(
      c,
      17.6 - i * 0.48,
      z0,
      1.9,
      '#ffdf9f' + (22 - Math.round(i * 0.6)).toString(16).padStart(2, '0'),
    );
  // Constellations between the orbits.
  for (const figure of [
    [
      [-15.6, -7],
      [-14.2, -5.4],
      [-14.6, -3.4],
      [-12.8, -2.2],
      [-11.8, -3.8],
    ],
    [
      [2.6, -10.2],
      [4.4, -9],
      [6.2, -9.4],
      [7.6, -7.6],
      [6, -6.4],
      [4.4, -9],
    ],
    [
      [13.6, 4],
      [15.2, 5],
      [16.4, 3.8],
      [15.8, 8],
      [15.2, 5],
    ],
    [
      [-9.4, 9.8],
      [-7.8, 8.4],
      [-6, 8.8],
      [-5, 7],
      [-7.2, 5.6],
      [-7.8, 8.4],
    ],
    [
      [3.6, 9.8],
      [5, 10.6],
      [6.6, 10.2],
      [8.2, 10.9],
    ],
  ]) {
    c.strokeStyle = '#b9b2ff70';
    c.lineWidth = 0.035;
    c.beginPath();
    for (const [x, z] of figure) c.lineTo(x, z);
    c.stroke();
    for (const [x, z] of figure) {
      halo(c, x, z, 0.42, '#d9d4ffaa');
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x, z, 0.065, 0, tau);
      c.fill();
    }
  }
  // The orbits: a brass rail with a degree scale, and the glow of whatever rides on it.
  for (const [i, far] of orbits.entries()) {
    circle(c, x0, z0, far, '#0d0b2a88', 0.42);
    circle(c, x0, z0, far, '#a8703e', 0.13);
    circle(c, x0, z0, far - 0.02, '#ffd08a', 0.045);
    circle(c, x0, z0, far - 0.34, '#d79a5566', 0.03);
    const marks = 72 + i * 36;
    for (let k = 0; k < marks; k++) {
      const a = (k * tau) / marks;
      const long = k % 6 ? 0.12 : 0.27;
      c.strokeStyle = k % 6 ? '#d79a5588' : '#ffd89a';
      c.lineWidth = k % 6 ? 0.025 : 0.045;
      c.beginPath();
      c.moveTo(x0 + (far - 0.34) * Math.cos(a), z0 + (far - 0.34) * Math.sin(a));
      c.lineTo(x0 + (far - 0.34 + long) * Math.cos(a), z0 + (far - 0.34 + long) * Math.sin(a));
      c.stroke();
    }
  }
  for (const { x, z, ink } of planets) halo(c, x, z, 1.9, ink + '88');
  for (const { x, z } of Object.values(roomPlans.stars.tables))
    halo(c, x, z, 3.7, '#a08cff70', 0.4);
  // The compass under the orrery.
  halo(c, x0, z0, 4.2, '#ffc46a55');
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      long = i % 4 === 0 ? 3.35 : i % 2 ? 2.1 : 2.7;
    for (const s of [-1, 1]) {
      c.fillStyle = s > 0 ? '#e9b469' : '#8d5a3c';
      c.beginPath();
      c.moveTo(x0 + long * Math.cos(a), z0 + long * Math.sin(a));
      c.lineTo(x0 + 1.5 * Math.cos(a + s * 0.17), z0 + 1.5 * Math.sin(a + s * 0.17));
      c.lineTo(x0 + 1.2 * Math.cos(a), z0 + 1.2 * Math.sin(a));
      c.closePath();
      c.fill();
    }
  }
  circle(c, x0, z0, 1.75, '#ffd89a', 0.05);
  for (const { x, z } of roomPlans.stars.lamps) halo(c, x, z, 3, '#ffcf8a55');
  edges(c, '#0c0a26');
}

const painters = { terrace, reef, stars };
export class RoomFloor {
  private readonly ground: RoomGround;

  constructor(id: PlannedRoom, parent: Object3D) {
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth < 800 ? 1536 : 2048;
    canvas.height = Math.round((canvas.width * 2) / 3);
    const c = canvas.getContext('2d');
    if (c) {
      c.scale(canvas.width / 36, canvas.height / 24);
      c.translate(18, 12);
      painters[id](c, seeded({ terrace: 611, reef: 827, stars: 1609 }[id]));
    }
    this.ground = new RoomGround({ bounds, canvas });
    this.ground.mesh.position.z -= parent.position.z;
    parent.add(this.ground.mesh);
  }

  owns(part: Object3D) {
    return part === this.ground.mesh;
  }

  dispose() {
    this.ground.mesh.removeFromParent();
    this.ground.dispose();
  }
}
