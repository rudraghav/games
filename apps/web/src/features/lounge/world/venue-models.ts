import {
  AdditiveBlending,
  CanvasTexture,
  Float32BufferAttribute,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  TorusGeometry,
  type Group,
  type Raycaster,
} from 'three';
import {
  HouseKit,
  bar,
  booth,
  chair,
  danceLights,
  danceSpeaker,
  fire,
  houseShell,
  logSeats,
  vinyl,
  type ChairStyle,
} from './house-furniture';
import { houseHeight, loftEdge, loftRise } from './model/house';
import type { TableSpot } from './model/layout';
import { awning, paperMoon, sail, sunDisc, tent } from './festival-tents';
import { diwan, palaceCarpet, rugShape } from './palace';
import { paintedColour } from './salon-colour';
import {
  KineticSet,
  bankShot,
  cupPose,
  darts,
  flames,
  levels,
  pong,
  wind,
  wisps,
  type VenueUpdate,
} from './venue-motion';
import { addArchitecture, paintArchitecture, routeLamps } from './venue-architecture';
import {
  campTents,
  fireSeats,
  signHalfWidth,
  signX,
  signZ,
  stops,
  type Stop,
  type Venue,
} from './model/venues';

const brass = '#ffc16f',
  porcelain = '#ffedcc',
  iron = '#1d182b',
  cedar = '#983f2e',
  blue = '#226384',
  red = '#cb293e',
  teal = '#13756c';
const tau = 2 * Math.PI;

/** A station is a single indexed mesh, including its trims and tiny props. */
class SetPiece extends KineticSet {
  cup(x: number, y: number, z: number, c: string) {
    this.pot(c, x, y + 0.148, z, 0.126, 0.084, 0.295, 8);
    this.add(new TorusGeometry(0.12, 0.015, 4, 8).rotateX(Math.PI / 2), porcelain, [
      x,
      y + 0.295,
      z,
    ]);
    this.pot('#491822', x, y + 0.299, z, 0.098, 0.098, 0.008, 8);
  }
  pairOfDecks() {
    this.box(iron, 0, 1.1, 0.35, 2.47, 1.04, 0.76);
    for (const s of [-1, 1]) {
      this.pot('#cc965d', s * 0.71, 1.65, 0.34, 0.349, 0.341, 0.06, 20);
      this.pot('#19142b', s * 0.71, 1.69, 0.34, 0.319, 0.319, 0.037, 20);
      this.box('#feb069', s * 0.95, 1.739, 0.215, 0.024, 0.028, 0.307, -s * 0.65);
      this.box(teal, s * 1.118, 1.66, 0.57, 0.068, 0.057, 0.096);
      this.pot(s > 0 ? brass : teal, s * 0.71, 1.71, 0.34, 0.08, 0.08, 0.025);
      for (let j = 0; j < 4; j++)
        this.box(j % 2 ? brass : blue, s * 0.19, 1.66, 0.1 + j * 0.13, 0.095, 0.07, 0.07);
    }
  }
}
function stage(m: SetPiece, palace: boolean) {
  const width = palace ? 9.6 : 5.8;
  m.box('#37192b', 0, 0.31, 0, width, 0.62, 3.64);
  // Recesses beneath the amplifiers, hand-joined stage and a brass foot rail.
  const boards = palace ? 16 : 10;
  const pitch = width / boards;
  for (let i = 0; i < boards; i++) {
    m.box(
      ['#753533', '#773432', '#693035', '#854336'][i % 4],
      (i - (boards - 1) / 2) * pitch,
      0.622,
      0,
      pitch - 0.02,
      0.01,
      3.57,
    );
  }
  for (const x of [-1, 1]) {
    m.box('#26142c', x * (width / 2 - 0.68), 0.633, 0.88, 1.18, 0.01, 1.23);
    m.box('#e9a24f', x * (width / 2 - 0.1), 0.637, 0, 0.056, 0.021, 3.63);
  }
  m.box('#e9a24f', 0, 0.637, 1.74, width, 0.022, 0.044);
  for (let j = 0; j < 3; j++)
    m.box(j === 2 ? brass : cedar, 0, 0.15 + j * 0.21, 1.83, width, 0.06, 0.08);
  for (const sign of [-1, 1]) {
    const x = sign * (width / 2 - 0.68);
    m.box(iron, x, 1.99, 0.84, 1, 2.76, 0.98);
    for (let j = 0; j < 3; j++) {
      const y = 1.15 + j * 0.82;
      m.rim(j % 2 ? brass : '#56ceb7', 0.334, 0.042, y, Math.PI / 2, x, 1.34);
      m.oval('#504159', [x, y, 1.34], [0.18, 0.18, 0.076]);
    }
  }
  if (palace) {
    dholaks(m);
    m.box('#803944', 0, 2.15, -1.56, 9.6, 3.72, 0.34);
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.77;
      m.box('#301732', x, 1.61, -1.32, 1.47, 2.17, 0.16);
      m.oval('#301732', [x, 2.7, -1.32], [0.735, 0.73, 0.09]);
      m.add(new TorusGeometry(0.75, 0.096, 6, 22, Math.PI), brass, [x, 2.7, -1.18]);
      for (const s of [-1, 1]) m.pot('#d7794b', x + s * 0.8, 1.65, -1.15, 0.134, 0.158, 2.25);
      for (let k = 0; i && k < 7; k++)
        m.box(
          k % 2 ? '#fc9359' : '#4cc7b9',
          x + (k - 3) * 0.16,
          1.91,
          -1.17,
          0.065,
          0.5 + 0.89 * Math.cos(k * 0.9) ** 2,
          0.055,
        );
      m.box('#e68a5e', x, 3.91, -1.41, 1.85, 0.17, 0.85);
      if (i % 2) continue;
      m.pot('#d77347', x, 4.25, -1.4, 0.58, 0.58, 0.6, 8);
      m.oval('#48a5a2', [x, 4.58, -1.4], [0.78, 0.58, 0.78], 0, 0, 12);
      m.pot(brass, x, 5.26, -1.4, 0.012, 0.145, 0.56);
    }
  } else {
    m.pairOfDecks();
    sail(m);
    m.branch('#e9d3ab', [0, 3.4, -1.5], [0, 4.75, -1.6], 0.015, 0.015);
  }
  levels(m, palace);
  if (palace) sunDisc(m, [0, 2.62, -1]);
  else paperMoon(m, [0, 5.2, -1.6]);
}
/** The palace band: a great kettle drum between two barrel drums, on a carpeted riser. */
function dholaks(m: SetPiece) {
  m.box('#5a2036', 0, 1.02, 0.08, 3.3, 0.8, 1.32);
  m.box(brass, 0, 1.43, 0.08, 3.36, 0.045, 1.38);
  m.box('#a5353f', 0, 1.46, 0.08, 3.16, 0.03, 1.2);
  // Each skin leans toward the audience, so the drums still read from above.
  const drum = (
    [x, y, z]: [number, number, number],
    lean: [number, number, number],
    long: number,
    foot: number,
    belly: number,
    skin: number,
    wood: string,
  ) => {
    const size = Math.hypot(...lean);
    const on = (d: number): [number, number, number] => [
      x + (lean[0] / size) * d,
      y + (lean[1] / size) * d,
      z + (lean[2] / size) * d,
    ];
    const bands: [number, number, string, number][] = [
      [0, foot, wood, belly],
      [long * 0.5, belly, wood, skin * 1.03],
      [long * 0.9, skin * 1.1, brass, skin * 1.1],
      [long * 1.02, skin * 0.98, porcelain, skin * 0.96],
      [long * 1.05, skin * 0.62, '#d98d50', skin * 0.61],
      [long * 1.06, skin * 0.5, '#ffe9c4', skin * 0.49],
    ];
    for (const [i, [from, base, ink, tip]] of bands.entries())
      m.branch(ink, on(from), on(i < 2 ? long * (i ? 1 : 0.5) : from + 0.05), base, tip);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      const u = belly * 0.98;
      const p = on(long * 0.3),
        q = on(long * 0.92);
      m.branch(
        '#ffdc9c',
        [p[0] + u * Math.cos(a), p[1] + u * 0.7 * Math.sin(a), p[2] - u * 0.7 * Math.sin(a)],
        [
          q[0] + skin * Math.cos(a),
          q[1] + skin * 0.7 * Math.sin(a),
          q[2] - skin * 0.7 * Math.sin(a),
        ],
        0.018,
        0.018,
      );
    }
  };
  drum([0, 1.55, -0.12], [0, 1, 0.55], 0.62, 0.24, 0.52, 0.5, '#b3502c');
  for (const s of [-1, 1])
    drum([s * 0.86, 1.78, -0.35], [s * 0.5, 0.35, 1], 0.95, 0.27, 0.36, 0.27, '#8e3f24');
}
function camp(m: SetPiece, stop: Stop) {
  for (const [i, t] of campTents.entries())
    tent(m, t.x - stop.x, t.z - stop.z, t.yaw, i ? '#c9483c' : '#1f8a83');
  // Sandstones round a bed of coals, with two crossed logs.
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11;
    m.oval(
      ['#b07a5a', '#94614e', '#c08f69'][i % 3],
      [0.86 * Math.sin(a), 0.13, 0.86 * Math.cos(a)],
      [0.27, 0.19, 0.2],
      a,
      0,
      6,
    );
  }
  m.pot('#2a1722', 0, 0.06, 0, 0.78, 0.78, 0.1, 10);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      r = 0.2 * Math.sqrt(i);
    m.pot(
      i % 2 ? '#ff8a2e' : '#e8481f',
      r * Math.sin(a),
      0.16,
      r * Math.cos(a),
      0.08,
      0.16,
      0.12,
      5,
    );
  }
  m.branch('#6d4630', [-0.62, 0.16, 0.3], [0.5, 0.36, -0.3], 0.1, 0.085);
  m.branch('#7d5138', [0.58, 0.16, 0.36], [-0.46, 0.38, -0.32], 0.1, 0.085);
  flames(m, [0, 0.2, 0], 0.56, 1.2);
  wisps(m, [0, 0.66, 0], false);
}
function stall(m: SetPiece) {
  // A cart that faces the open ground, so the kettle is in front of the cloth.
  m.box('#7a2f2c', 0, 0.72, 0.18, 3.7, 1.02, 1.3);
  for (let i = -2; i <= 2; i++) {
    m.box(i % 2 ? teal : '#e6a14f', i * 0.7, 0.76, 0.85, 0.6, 0.74, 0.04);
    m.box(porcelain, i * 0.7, 0.76, 0.875, 0.26, 0.26, 0.02, 0);
  }
  m.box('#d98d50', 0, 1.27, 0.22, 4, 0.1, 1.56);
  for (const s of [-1, 1]) {
    m.rim(iron, 0.5, 0.075, 0.52, Math.PI / 2, s * 1.3, 0.96);
    m.branch(brass, [s * 1.3 - 0.44, 0.52, 0.96], [s * 1.3 + 0.44, 0.52, 0.96], 0.035, 0.035);
    m.branch(brass, [s * 1.3, 0.08, 0.96], [s * 1.3, 0.96, 0.96], 0.035, 0.035);
  }
  awning(m);
  // The big brass kettle on its coals.
  const x = 0.98,
    z = 0.12;
  m.pot(iron, x, 1.4, z, 0.52, 0.44, 0.17, 10);
  m.pot('#ff7a32', x, 1.49, z, 0.46, 0.46, 0.03, 10);
  m.oval(brass, [x, 1.86, z], [0.56, 0.42, 0.52], 0, 0, 14);
  m.pot('#d9873f', x, 2.25, z, 0.17, 0.27, 0.08, 10);
  m.oval(brass, [x, 2.34, z], [0.075, 0.085, 0.075], 0, 0, 6);
  m.branch(brass, [x + 0.42, 1.76, z + 0.06], [x + 0.92, 2.14, z + 0.12], 0.14, 0.055);
  m.rim('#8e3f24', 0.4, 0.045, 2.14, Math.PI / 2, x, z);
  // Clay cups stacked for the evening, a lined-up round, and jars of biscuits.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++)
      m.pot('#c4653a', -1.62 + i * 0.27 + row * 0.135, 1.43 + row * 0.23, 0, 0.125, 0.085, 0.22, 7);
  for (let i = 0; i < 4; i++) {
    m.pot('#d57a48', -0.36 + i * 0.27, 1.43, 0.68, 0.125, 0.085, 0.22, 7);
    m.pot('#8a4a2a', -0.36 + i * 0.27, 1.542, 0.68, 0.1, 0.1, 0.012, 7);
  }
  for (let i = 0; i < 3; i++) {
    m.pot(['#e9b765', '#f2d9a2', '#c98a52'][i], -0.42 + i * 0.36, 1.53, 0.02, 0.15, 0.15, 0.42, 8);
    m.pot(i % 2 ? red : teal, -0.42 + i * 0.36, 1.77, 0.02, 0.16, 0.16, 0.07, 8);
  }
  wisps(m, [x + 0.92, 2.2, z + 0.12], true);
}
function games(m: SetPiece, id: Stop['id']) {
  if (id === 'darts') {
    m.box(cedar, 0, 1.63, 0, 3, 3.26, 0.47);
    m.box(brass, 0, 3.28, 0, 3.09, 0.12, 0.69);
    m.oval(iron, [0, 1.82, 0.24], [1.29, 1.29, 0.11], 0, 0, 24);
    for (let j = 0; j < 20; j++) {
      const a = (tau * j) / 20;
      m.add(
        new CylinderGeometry(1.06, 1.06, 0.05, 3, 1, false, a, tau / 20).rotateX(Math.PI / 2),
        j % 2 ? porcelain : iron,
        [0, 1.82, 0.365],
      );
    }
    for (const r of [0.23, 0.59, 1.04])
      m.rim(r === 0.59 ? teal : red, r, 0.049, 1.82, Math.PI / 2, 0, 0.405);
    m.oval(red, [0, 1.82, 0.444], [0.113, 0.113, 0.041]);
    darts(m);
    return;
  }
  const pool = id === 'pool',
    w = pool ? 4.52 : 3.62,
    d = pool ? 2.56 : 1.74;
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      m.pot(iron, s * (w / 2 - 0.24), 0.5, t * (d / 2 - 0.26), 0.15, 0.092, 1);
  m.box(cedar, 0, 1, 0, w, 0.26, d);
  if (!pool) {
    // A fold-out pong court with a centre diamond. The flip relay has
    // independent blue and red lanes with painted cup positions.
    const flip = id === 'flip';
    for (const sign of [-1, 1]) {
      m.box(
        sign > 0 ? '#963548' : '#204263',
        flip ? 0 : sign * 0.89,
        1.146,
        flip ? sign * 0.417 : 0,
        flip ? 3.54 : 1.77,
        0.05,
        flip ? 0.827 : 1.65,
      );
      m.box('#f7c581', 0, 1.182, sign * 0.803, 3.54, 0.02, 0.032);
      if (flip)
        for (let j = -1; j <= 1; j++)
          m.box('#c9915b', j * 0.88, 1.18, sign * 0.372, 0.35, 0.016, 0.072);
    }
    if (!flip) m.box(brass, 0, 1.177, 0, 0.44, 0.013, 0.44, Math.PI / 4);
  } else m.box('#106351', 0, 1.14, 0, w - 0.15, 0.05, d - 0.15);
  if (pool) {
    for (const s of [-1, 1]) {
      m.box(cedar, s * 2.19, 1.22, 0, 0.166, 0.21, d);
      m.box(cedar, 0, 1.22, s * 1.205, w, 0.21, 0.166);
      for (let i = -3; i <= 3; i++) {
        if (i) m.box(porcelain, i * 0.52, 1.331, s * 1.205, 0.061, 0.009, 0.061, Math.PI / 4);
      }
      for (let i = -1; i <= 1; i++) m.pot(iron, i * 2.08, 1.314, s * 1.139, 0.15, 0.15, 0.044);
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= i; j++)
        m.oval(
          [red, blue, brass, iron][(i + j) % 4],
          [0.66 + 0.181 * i, 1.268, (j - i / 2) * 0.21],
          [0.1, 0.1, 0.1],
        );
    m.oval(porcelain, [-0.9, 1.27, 0], [0.1, 0.1, 0.1]);
    m.branch(brass, [-2, 1.37, 0.86], [1.45, 1.37, 0.72], 0.048, 0.02);
    m.box('#67b9d1', -1.8, 1.39, 1.2, 0.113, 0.113, 0.113, 0.17);
    bankShot(m);
    return;
  }
  m.box(porcelain, 0, 1.174, 0, 0.052, 0.018, d);
  for (const s of [-1, 1]) {
    const color = s === 1 ? red : blue;
    if (id === 'pong') {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j <= i; j++) m.cup(s * (0.86 + i * 0.268), 1.175, (j - i / 2) * 0.3, color);
    } else
      for (let i = -1; i <= 1; i++) {
        m.part(
          [i * 0.88, 1.324, s * 0.71],
          () => m.cup(i * 0.88, 1.175, s * 0.71, color),
          cupPose(s, i + 1),
        );
      }
  }
  if (id === 'pong') pong(m);
}
const houseChairs: [ChairStyle, string][] = [
  ['tub', '#1f7f79'],
  ['stool', '#e0567f'],
  ['wing', '#b5763a'],
  ['tub', '#99364f'],
  ['stool', '#d08a3c'],
  ['club', '#4a7a4b'],
];
// Same seat and table anchors as the party service. The tabletop is at the
// height used by the card overlays. Leave its centre clear for hands and boards.
function furnishings(id: Venue, tables: TableSpot[], updates: VenueUpdate[]) {
  const art = new HouseKit();
  const desert = id === 'dunes';
  addArchitecture(art, id);
  if (!desert) {
    houseShell(art);
    logSeats(art);
  }
  if (desert) {
    // An inlaid dais under the woven panel. Its bright front lip sits
    // above the rug and the little lamp cups mark the corners at night.
    const z = -5.79;
    for (const side of [-1, 1]) {
      art.box('#703831', 0, 0.043, z + 2.19 * side, 7.8, 0.086, 0.14);
      art.box(brass, 0, 0.097, z + 2.19 * side, 7.8, 0.028, 0.049);
      art.box('#79373b', side * 3.84, 0.043, z, 0.12, 0.086, 4.4);
      for (const end of [-1, 1]) {
        art.pot(cedar, side * 3.84, 0.105, z + end * 2.19, 0.18, 0.14, 0.21, 8);
        art.pot(brass, side * 3.84, 0.22, z + end * 2.19, 0.19, 0.17, 0.04, 8);
        art.pot('#ffdf94', side * 3.84, 0.285, z + end * 2.19, 0.04, 0.118, 0.128, 7);
      }
    }
  }
  for (const [i, { x, z, seats }] of tables.entries()) {
    const y = desert ? 0 : houseHeight(x, z);
    art.place([0, y, 0], () => {
      if (desert) {
        const dye = [teal, '#633554', '#8c2b39'][i % 3];
        // Round, eight-sided and six-sided tables sit on rugs of matching shapes.
        const sides = [16, 8, 6][rugShape(i)];
        art.pot(cedar, x, 0.19, z, 0.86, 1.05, 0.31, sides);
        art.pot('#bf7344', x, 0.329, z, 1.08, 1.08, 0.049, sides);
        art.pot(i % 2 ? '#66323a' : '#844133', x, 0.35, z, 0.932, 0.94, 0.021, sides);
        art.pot(brass, x, 0.353, z, 0.98, 0.98, 0.008, sides);
        for (let k = 0; k < 12; k++) {
          const a = (k * tau) / 12;
          art.oval(
            k % 2 ? brass : dye,
            [x + 0.73 * Math.sin(a), 0.357, z + 0.73 * Math.cos(a)],
            [0.08, 0.035, 0.18],
            a,
            0,
            6,
          );
        }
      } else {
        const felt = ['#276061', '#794737', '#a57547', '#723440', '#41536c', '#376250'][i];
        if (i === 0 || i === 3 || i === 4) {
          // The gallery gets a brass hexagon, the card room an octagon and
          // the listening room a lacquered turntable with a broad black lip.
          const sides = i === 0 ? 6 : i === 3 ? 8 : 12;
          art.pot('#371f24', x, 0.157, z, 0.52, 0.78, 0.29, 6);
          art.pot(i === 4 ? iron : brass, x, 0.315, z, 1.12, 1.1, 0.076, sides);
          art.pot(felt, x, 0.358, z, 0.99, 0.99, 0.025, sides);
        } else {
          art.box('#371f24', x, 0.176, z, 1.83, 0.29, 1.62);
          art.box(felt, x, 0.33, z, 2, 0.06, 1.8);
          for (const side of [-1, 1]) {
            art.box(i === 1 ? '#62e1cf' : brass, x + side * 0.91, 0.364, z, 0.027, 0.012, 1.76);
            art.box(iron, x, 0.364, z + side * 0.76, 2, 0.012, 0.02);
          }
        }
      }
      for (const [j, p] of seats.entries()) {
        const a = Math.atan2(p.x - x, p.z - z);
        if (desert) {
          diwan(art, p.x, p.z, a, i, j);
        } else {
          // Gallery, arcade, library, card room, listening room, den: each room has its own seat.
          const [style, colour] = houseChairs[i];
          chair(art, style, colour, p.x, p.z, a);
        }
      }
    });
  }
  if (desert) {
    const pit = stops.dunes.find((s) => s.id === 'camp')!;
    for (const [i, p] of fireSeats.dunes.entries())
      diwan(art, p.x, p.z, Math.atan2(p.x - pit.x, p.z - pit.z), i, i);
    // Clay lamps along the procession.
    for (const { x, z } of routeLamps) {
      art.pot('#a4532f', x, 0.075, z, 0.17, 0.09, 0.11, 7);
      art.pot('#ffb14a', x, 0.135, z, 0.12, 0.12, 0.02, 6);
      art.add(new CylinderGeometry(0.004, 0.05, 0.2, 5), '#ff9a35', [x, 0.24, z], '#fff3bd');
    }
  }
  // Draw the cords first to keep all moving parts contiguous.
  const h = (k: number) => (desert ? 3.87 : 3.87 + loftRise) - 1.06 * Math.sin((k * Math.PI) / 16);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const a = 4.86 + j * 0.81;
      art.branch(
        iron,
        [side * a, h(j), -11.65],
        [side * (a + 0.81), h(j + 1), -11.65],
        0.022,
        0.022,
      );
    }
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const a = 4.86 + j * 0.81;
      art.part(
        [side * a, h(j), -11.65],
        () => {
          if (desert) {
            art.pot(cedar, side * a, h(j) - 0.14, -11.65, 0.036, 0.15, 0.27, 6);
            art.oval(
              j % 2 ? brass : '#ff7350',
              [side * a, h(j) - 0.31, -11.65],
              [0.115, 0.164, 0.115],
              0,
              0,
              6,
            );
          } else {
            art.pot(j % 2 ? red : blue, side * a, h(j) - 0.45, -11.65, 0.42, 0.007, 0.9, 4);
          }
        },
        wind(side, j, desert),
      );
    }
  }
  if (!desert) {
    const dj = stops.frat.find((s) => s.id === 'dj')!;
    const pit = stops.frat.find((s) => s.id === 'firepit')!;
    danceLights(art, [dj.x, 0, dj.z], [pit.x, 0, pit.z]);
  }
  return art.assemble(updates);
}
function grounds(id: Venue, tables: TableSpot[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 960;
  const c = canvas.getContext('2d')!;
  c.translate(720, 480);
  c.scale(40, 40);
  paintArchitecture(c, id, tables);
  if (id === 'dunes') {
    palaceCarpet(c, tables);
  } else {
    c.strokeStyle = '#f3cf94af';
    c.lineWidth = 0.08;
    for (const r of [2.65, 2.83]) {
      c.beginPath();
      c.arc(0, 0.5, r, 0, tau);
      c.stroke();
    }
    c.save();
    c.scale(0.025, 0.025);
    c.font = 'bold 16px Georgia';
    c.textAlign = 'center';
    c.fillStyle = '#f8d096ee';
    c.fillText('F R A T    H O U S E', 0, 102, 128);
    c.restore();
  }
  for (const s of stops[id]) {
    c.save();
    c.translate(s.x, s.z);
    if (s.id === 'dj') {
      c.save();
      c.translate(0.46, 2.69);
      c.scale(1, 0.72);
      for (const side of [-1, 1]) {
        const spill = c.createRadialGradient(side * 1.86, 0, 0.92, side * 1.86, 0, 3.2);
        spill.addColorStop(0, side > 0 ? '#42f5e985' : '#ec5c897c');
        spill.addColorStop(1, '#38165700');
        c.fillStyle = spill;
        c.fillRect(-5.2, -3.2, 10.4, 6.4);
      }
      c.restore();
    }
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, 5.75);
    pool.addColorStop(
      0,
      s.id === 'canopy' || s.id === 'dancefloor'
        ? '#17ebed9e'
        : s.id === 'dj'
          ? '#904bbc88'
          : '#ff872995',
    );
    pool.addColorStop(1, '#e7821800');
    c.fillStyle = pool;
    c.fillRect(-6, -6, 12, 12);
    c.fillStyle = '#130e276e';
    c.shadowColor = '#130e27';
    c.shadowBlur = 23;
    if (s.id === 'firepit' || s.id === 'camp') {
      c.beginPath();
      c.arc(0.12, 0.1, s.id === 'camp' ? 1.05 : 1.42, 0, tau);
      c.fill();
    } else c.fillRect(-s.width / 2 + 0.16, -s.depth / 2 + 0.12, s.width, s.depth);
    c.shadowBlur = 0;
    c.translate(signX(s) - s.x, signZ(s) - s.z);
    // A brass name plate let into the floor, no wider than its words.
    const half = Math.min(signHalfWidth(s), s.name.length * 0.132 + 0.34);
    c.fillStyle = '#21142be0';
    c.fillRect(-half, -0.29, 2 * half, 0.58);
    c.strokeStyle = '#d9a25c';
    c.lineWidth = 0.035;
    c.strokeRect(-half + 0.06, -0.23, 2 * half - 0.12, 0.46);
    c.fillStyle = '#ffdf9f';
    c.textAlign = 'center';
    c.font = 'bold 14px Georgia';
    c.scale(0.025, 0.025);
    c.fillText(s.name.toUpperCase(), 0, 5, 80 * half - 17);
    c.restore();
  }
  const texture = new CanvasTexture(canvas);
  const mat = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const ground = new PlaneGeometry(36, 24, 1, id === 'dunes' ? 1 : 3);
  if (id === 'frat') {
    const vertices = ground.getAttribute('position'),
      uv = ground.getAttribute('uv');
    for (let i = 0; i < vertices.count; i++) {
      const row = Math.floor(i / 2);
      // One texture spans both levels. Duplicate the front edge to form
      // the vertical seam beneath the rail, behind the timber risers.
      const z = [-12, loftEdge, loftEdge, 12][row];
      vertices.setY(i, -z);
      vertices.setZ(i, row < 2 ? loftRise : 0);
      uv.setY(i, (12 - z) / 24);
    }
  }
  const floor = new Mesh(ground, mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.022;
  floor.renderOrder = 3;
  return floor;
}
export function buildVenue(id: Venue, room: Group, tables: TableSpot[]) {
  const paint = new MeshBasicMaterial({ vertexColors: true });
  const updates: VenueUpdate[] = [];
  const seats = new Mesh(furnishings(id, tables, updates), paint);
  room.add(seats);
  const separate = stops[id].slice(0, 4);
  const pieces = separate.map((s) => {
    const art = new SetPiece();
    if (s.id === 'canopy' || s.id === 'palace') stage(art, s.id === 'palace');
    else if (s.id === 'chai') stall(art);
    else if (s.id === 'camp') camp(art, s);
    else games(art, s.id);
    const mesh = new Mesh(art.assemble(updates), paint);
    mesh.position.set(s.x, id === 'frat' ? houseHeight(s.x, s.z) : 0, s.z);
    room.add(mesh);
    return mesh;
  });
  const fixtures = new HouseKit(),
    ranges: { end: number; stop: Stop }[] = [];
  // Revise the hits by triangle, keeping the five new stations in one draw.
  for (const s of stops[id].slice(4)) {
    fixtures.place([s.x, houseHeight(s.x, s.z), s.z], () => {
      if (s.id === 'bar') bar(fixtures);
      else if (s.id === 'dj') booth(fixtures);
      else if (s.id === 'dancefloor') danceSpeaker(fixtures);
      else if (s.id === 'firepit') fire(fixtures);
      else if (s.id === 'loft') vinyl(fixtures);
    });
    ranges.push({ end: fixtures.faceCount, stop: s });
  }
  if (ranges.length) {
    const mesh = new Mesh(fixtures.assemble(updates), paint);
    room.add(mesh);
    pieces.push(mesh);
  }
  const floor = grounds(id, tables);
  room.add(floor);
  const beams =
    id === 'dunes'
      ? [-1, 1].map((sign) => {
          // Fade each shaft out before it cuts across the stage or lettering.
          const geo = new CylinderGeometry(0.062, 0.95, 4.95, 12, 3, true).translate(0, -2.475, 0);
          const position = geo.getAttribute('position');
          const rgba = [];
          for (let i = 0; i < position.count; i++) {
            const energy = Math.max(0, 1 + position.getY(i) / 4.95);
            rgba.push(1, 1, 1, energy ** 1.24);
          }
          geo.setAttribute('color', new Float32BufferAttribute(rgba, 4));
          const mat = new MeshBasicMaterial({
            color: paintedColour(sign > 0 ? '#58ffe2' : '#ffc063'),
            side: DoubleSide,
            vertexColors: true,
            transparent: true,
            opacity: 0.15,
            depthWrite: false,
            blending: AdditiveBlending,
          });
          const beam = new Mesh(geo, mat);
          beam.position.set(sign * 3.12, 3.91, -10.53);
          room.add(beam);
          return beam;
        })
      : [];
  return {
    update(t: number, still: boolean, active: boolean) {
      for (const animate of updates) animate(t, still, active);
      beams.forEach((beam, i) => {
        beam.rotation.x = -0.71;
        beam.rotation.z = (i === 0 ? 1 : -1) * (0.39 + (still ? 0 : 0.32 * Math.sin(t * 0.94 + i)));
        beam.material.opacity = active ? 0.4 : 0.19;
      });
    },
    hit(ray: Raycaster) {
      const first = ray.intersectObjects(pieces, false)[0];
      if (!first) return;
      const index = pieces.indexOf(first.object as (typeof pieces)[number]);
      if (index < separate.length) return separate[index];
      const face = first.faceIndex;
      if (face != null) return ranges.find(({ end }) => face < end)?.stop;
    },
    dispose() {
      updates.length = 0;
      for (const piece of pieces) piece.geometry.dispose();
      seats.geometry.dispose();
      paint.dispose();
      floor.geometry.dispose();
      floor.material.map?.dispose();
      floor.material.dispose();
      for (const beam of beams) {
        beam.geometry.dispose();
        beam.material.dispose();
      }
    },
  };
}
