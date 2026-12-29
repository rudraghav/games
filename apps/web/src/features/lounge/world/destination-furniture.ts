import {
  BoxGeometry,
  LatheGeometry,
  Vector2,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { gardenScenery } from './moonlit-garden';
import { Masonry } from './venue-architecture';
import { cushionColour, type Point, type Prop, type Zone } from './model/layout';
import type { Venue } from './model/venues';
import type { Destination } from '@/shared/lounge-path';

type Room = Exclude<Destination, Venue>;
const tau = Math.PI * 2;
const gold = '#ebac58',
  plum = '#341c33',
  ivory = '#ffe3a5',
  bronze = '#95532f';
const leaf = '#41946c',
  coral = '#ef785e',
  cyan = '#5af1ef',
  midnight = '#161933';
const pair = [-1, 1];

const finishes = {
  salon: { base: '#482223', edge: gold, top: '#9c5336', seat: '#883539', lamp: '#ffc675' },
  terrace: { base: '#442031', edge: '#d7a05f', top: '#854235', seat: '#1f5356', lamp: '#ff884a' },
  garden: { base: '#1b3938', edge: '#8ac5a7', top: '#446162', seat: '#63937c', lamp: '#ffd58a' },
  reef: { base: '#16304f', edge: '#66d9d1', top: '#206176', seat: '#dc715e', lamp: cyan },
  stars: { base: midnight, edge: '#eaa05d', top: '#342a68', seat: '#7057ae', lamp: '#b9aaff' },
};

type Vec = [number, number, number];

// One table frame and one chair design per space. The centre of the playing
// surface stays clear under the cloth. Only the raised rim occupies its edge.
function table(m: Masonry, id: Room, p: Point, top: number, i: number) {
  const { x, z } = p;
  const f = finishes[id];
  const y = top - 0.05;
  if (id === 'terrace') {
    // A clipped bamboo deck on two trestles with a narrow central rain gap.
    for (const k of pair) m.box(f.base, x + k * 0.61, y / 2, z, 0.16, y, 1.51);
    for (let j = -4; j <= 4; j++) {
      const width = j === 4 || j === -4 ? 1.46 : Math.abs(j) === 3 ? 1.89 : 2.1;
      m.box(j % 2 ? f.top : '#a25a3a', x, y, z + 0.216 * j, width, 0.1, 0.205);
      for (const k of pair)
        m.pot(f.edge, x + k * (width / 2 - 0.09), top, z + 0.216 * j, 0.026, 0.026, 0.008, 5);
    }
    for (const k of pair) m.box(f.edge, x, y, z + 0.995 * k, 1.51, 0.105, 0.055);
  } else if (id === 'garden') {
    // Sun-dried, irregular stone slabs with moss in the fissures.
    m.pot('#273c40', x, 0.09, z, 0.68, 0.81, 0.18, 7);
    m.pot(f.base, x, 0.192, z, 0.79, 0.62, 0.14, 8);
    m.pot(f.top, x, top - 0.067, z, 1.15, 1.09, 0.134, 9);
    m.pot('#577575', x, top, z, 0.94, 0.94, 0.006, 9);
    for (let j = 0; j < 3; j++) {
      const a = 1.4 * i + j * 0.36;
      m.oval(
        j === 1 ? '#82b35c' : '#49844e',
        [x + Math.sin(a), top + 0.01, z + Math.cos(a)],
        [0.19, 0.052, 0.085],
        a,
        0,
        7,
      );
    }
  } else if (id === 'reef') {
    // A flared chalice of nacre with overlapping scallops around the edge.
    m.pot(f.base, x, 0.065, z, 0.45, 0.86, 0.13);
    m.pot('#347784', x, 0.21, z, 0.89, 0.43, 0.18);
    m.pot(f.top, x, top - 0.052, z, 1.045, 0.89, 0.104, 24);
    for (let k = 0; k < 14; k++) {
      const a = (tau * k) / 14;
      m.oval(
        k % 2 ? '#79d5c2' : '#d1c79b',
        [x + Math.sin(a), top - 0.025, z + Math.cos(a)],
        [0.24, 0.076, 0.15],
        a,
        0.22,
        7,
      );
    }
  } else if (id === 'stars') {
    // Azimuth dial with cardinal ticks and a split brass cradle.
    m.pot(f.base, x, 0.07, z, 0.78, 0.87, 0.14, 16);
    m.pot('#643976', x, 0.163, z, 0.6, 0.64, 0.085);
    m.pot(f.edge, x, 0.223, z, 0.65, 0.65, 0.043);
    m.pot(f.base, x, top - 0.06, z, 1.15, 0.92, 0.12, 28);
    m.pot(f.top, x, top, z, 0.91, 0.91, 0.006, 24);
    for (let k = 0; k < 24; k++) {
      const a = (tau * k) / 24;
      m.box(
        k % 6 ? f.edge : ivory,
        x + Math.sin(a) * 1.02,
        top + 0.009,
        z + Math.cos(a) * 1.02,
        k % 6 ? 0.028 : 0.064,
        0.018,
        k % 6 ? 0.09 : 0.195,
        a,
      );
    }
  } else {
    // Latticed octagonal tea table with alternating turquoise and ruby inlay.
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      m.pot(bronze, x + 0.88 * Math.sin(a), 0.153, z + 0.88 * Math.cos(a), 0.09, 0.068, 0.305, 6);
    }
    m.pot(f.base, x, top - 0.089, z, 1.15, 1.13, 0.138, 8);
    m.pot(f.top, x, top - 0.018, z, 1.119, 1.119, 0.036, 8);
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16;
      m.box(
        j % 2 ? gold : i % 2 ? '#cc4050' : '#3bb7b3',
        x + 0.991 * Math.sin(a),
        top + 0.009,
        z + 0.991 * Math.cos(a),
        0.094,
        0.018,
        0.094,
        a + 0.785,
      );
    }
  }
  if (id !== 'terrace') m.rim(f.edge, 0.916, 0.015, top, 0, x, z);
}

// Place each chair in its own local frame. Positive depth is away from
// the table. The avatar's existing anchor is the centre of the padded seat.
function chair(m: Masonry, id: Room, p: Prop, i: number) {
  const f = finishes[id];
  const angle = p.turn + Math.PI;
  const s = Math.sin(angle),
    c = Math.cos(angle);
  const at = (u: number, y: number, v: number): Vec => [
    p.x + u * c + v * s,
    y,
    p.z - u * s + v * c,
  ];
  const { x, z } = p;
  switch (id) {
    case 'salon': {
      const dye = cushionColour[p.kind];
      m.oval(dye, [x, 0.098, z], [0.51, 0.116, 0.5], angle, 0, 12);
      m.rim('#d29454', 0.478, 0.015, 0.125, 0, x, z);
      for (const k of pair) {
        m.box(ivory, ...at(0, 0.202, 0.032 * k), 0.18, 0.016, 0.054, angle + k * 0.65);
        m.oval(gold, at(0.43 * k, 0.073, 0.31), [0.055, 0.047, 0.08], angle, 0, 6);
      }
      break;
    }
    case 'terrace':
      for (const k of pair) {
        m.box(f.base, ...at(k * 0.358, 0.082, 0), 0.087, 0.164, 0.8, angle);
        m.branch(f.edge, at(k * 0.405, 0.122, 0.32), at(k * 0.405, 0.61, 0.415), 0.04, 0.035);
      }
      m.box(i % 2 ? f.seat : '#93384a', x, 0.171, z, 0.92, 0.158, 0.78, angle);
      for (let j = 0; j < 3; j++)
        m.box(
          j % 2 ? '#b06943' : f.edge,
          ...at(0, 0.323 + j * 0.121, 0.35 + j * 0.023),
          0.875,
          0.08,
          0.066,
          angle,
        );
      break;
    case 'garden':
      m.pot(f.base, x, 0.066, z, 0.326, 0.405, 0.132, 8);
      // Overlap four curled lily lobes around the foot.
      for (let j = 0; j < 4; j++) {
        const a = (j * tau) / 4 + angle;
        m.oval(
          j % 2 ? '#7bb371' : '#438457',
          [x + 0.199 * Math.sin(a), 0.158, z + 0.199 * Math.cos(a)],
          [0.315, 0.086, 0.302],
          a,
          -0.18,
          8,
        );
      }
      m.oval('#d3cb78', [x, 0.235, z], [0.102, 0.032, 0.102], 0, 0, 6);
      break;
    case 'reef':
      m.oval('#237186', at(0, 0.135, 0), [0.5, 0.122, 0.447], angle, 0, 10);
      for (let j = -2; j <= 2; j++) {
        const a = j * 0.51;
        m.oval(
          j % 2 ? '#f4a17f' : f.seat,
          at(0.44 * Math.sin(a), 0.299 - 0.028 * Math.abs(j), 0.391 * Math.cos(a)),
          [0.147, 0.303 - 0.025 * Math.abs(j), 0.082],
          angle + a,
          0.34,
          7,
        );
      }
      break;
    case 'stars':
      m.pot('#090f27', x, 0.074, z, 0.36, 0.426, 0.148, 8);
      m.pot(i % 2 ? f.seat : '#34469b', x, 0.181, z, 0.45, 0.43, 0.124, 10);
      m.add(
        new LatheGeometry(
          [
            new Vector2(0.43, -0.16),
            new Vector2(0.54, 0.145),
            new Vector2(0.51, 0.174),
            new Vector2(0.45, 0.147),
            new Vector2(0.39, -0.16),
          ],
          12,
          angle - 1.175,
          2.35,
        ),
        f.base,
        at(0, 0.279, 0),
      );
      for (const k of pair)
        m.box(k === 1 ? cyan : f.edge, ...at(0.38 * k, 0.353, 0.171), 0.065, 0.073, 0.147, angle);
      break;
  }
}

// Only this small model can disappear at the start of a match. Each space
// uses one shared instanced mesh for all six tables.
function centrepiece(id: Room) {
  const m = new Masonry();
  const f = finishes[id];
  if (id === 'salon') {
    m.pot(gold, 0, 0.026, 0, 0.485, 0.449, 0.052, 16);
    m.pot(plum, 0, 0.055, 0, 0.451, 0.44, 0.012, 16);
    m.oval('#40a094', [-0.02, 0.209, -0.16], [0.202, 0.201, 0.173], 0, 0, 12);
    m.pot(gold, -0.02, 0.39, -0.16, 0.069, 0.134, 0.06);
    m.oval(ivory, [-0.02, 0.446, -0.16], [0.036, 0.05, 0.036]);
    m.branch(gold, [-0.139, 0.197, -0.16], [-0.304, 0.32, -0.18], 0.085, 0.034);
    m.oval('#864f31', [0.15, 0.214, -0.16], [0.089, 0.111, 0.05]);
    for (const k of pair) {
      m.pot(ivory, k * 0.175, 0.133, 0.18, 0.111, 0.08, 0.15);
      m.pot('#87331c', k * 0.175, 0.209, 0.18, 0.092, 0.092, 0.007);
    }
  } else if (id === 'terrace') {
    m.pot('#784330', 0, 0.024, 0, 0.4, 0.38, 0.048, 8);
    for (const k of pair) {
      m.pot(k === 1 ? '#ef9e5b' : ivory, k * 0.154, 0.198, 0, 0.125, 0.089, 0.3, 8);
      m.pot('#914523', k * 0.154, 0.348, 0, 0.102, 0.104, 0.01, 8);
      m.branch('#c28c57', [k * 0.18, 0.348, 0], [k * 0.255, 0.49, 0], 0.013, 0.013);
    }
  } else if (id === 'stars') {
    m.pot('#181a3a', 0, 0.045, 0, 0.29, 0.34, 0.09);
    m.pot('#8a68b5', 0, 0.128, 0, 0.12, 0.19, 0.149);
    m.oval('#8dc4eb', [0, 0.324, 0], [0.209, 0.209, 0.209]);
    m.rim(gold, 0.328, 0.031, 0.325, 0.42);
    m.oval(ivory, [0.326, 0.325, 0], [0.057, 0.057, 0.057]);
  } else {
    const shell = id === 'reef';
    m.pot(f.base, 0, 0.042, 0, 0.355, 0.262, 0.084, 10);
    for (let k = 0; k < 8; k++) {
      const a = (tau * k) / 8;
      m.oval(
        k % 2 ? ivory : shell ? '#83cfc3' : '#ed8d94',
        [0.18 * Math.sin(a), 0.164, 0.18 * Math.cos(a)],
        [0.111, 0.067, 0.204],
        a,
        -0.366,
        8,
      );
    }
    m.oval(shell ? '#c1faff' : gold, [0, 0.233, 0], [0.147, shell ? 0.18 : 0.079, 0.147]);
  }
  return m.bake();
}

// High pieces stay at the back of the two camera views. Along the near
// edges use shallow benches to preserve a clear line of sight to players.
function perimeter(m: Masonry, id: Room, zone: Zone) {
  const f = finishes[id];
  for (const d of zone.diwans) {
    const back = d.turn === 0;
    const sign = back ? 1 : -1;
    const x = d.x,
      z = d.z - sign * (d.depth / 2 - 0.935);
    if (id === 'garden' || id === 'reef') {
      const reef = id === 'reef';
      m.box(f.base, x, 0.204, z, 5.89, 0.408, 1.75);
      m.box(reef ? '#376988' : '#506a62', x, 0.429, z, 5.98, 0.07, 1.84);
      for (let j = -2; j <= 2; j++) {
        const px = x + j * 1.1;
        m.oval(reef ? '#1e5f88' : leaf, [px, 0.48, z], [0.57, 0.15, 0.66], 0, 0, 8);
        if (!back) continue;
        if (reef) {
          const tint = j % 2 ? coral : '#c78bcd';
          for (let k = -1; k <= 1; k++) {
            const y = 1.71 + 0.44 * Math.sin(4 * j + k);
            m.branch(tint, [px, 0.48, z - 0.41], [px + k * 0.31, y, z - 0.5], 0.17, 0.071);
            m.oval(f.lamp, [px + k * 0.31, y, z - 0.5], [0.082, 0.101, 0.082], 0, 0, 6);
          }
        } else {
          m.branch('#584532', [px, 0.48, z - 0.38], [px - 0.14, 1.14, z - 0.54], 0.106, 0.066);
          for (const k of [-1, 0, 1])
            m.oval(
              k === 0 ? '#ac717e' : '#42765b',
              [px + k * 0.34, 1.31 - 0.26 * Math.abs(k) + 0.17 * Math.cos(3 * j), z - 0.43],
              [0.475, 0.36, 0.39],
              0,
              0,
              8,
            );
        }
      }
    } else {
      m.box(f.base, x, 0.223, z, 5.89, 0.446, 1.74);
      m.box(f.edge, x, 0.334, z, 5.98, 0.046, 1.78);
      if (id === 'terrace') {
        for (let j = -7; j <= 7; j++)
          m.box(j % 2 ? '#905334' : f.edge, x + j * 0.384, 0.485, z, 0.354, 0.097, 1.68);
      } else {
        for (let j = -1; j <= 1; j++) {
          const hue = j === 0 ? f.seat : id === 'salon' ? '#126760' : '#424284';
          m.box(hue, x + j * 1.918, 0.502, z, 1.877, 0.21, 1.54);
          m.oval(hue, [x + j * 1.918, 0.757, z - 0.55 * sign], [0.881, 0.301, 0.269], 0, 0, 10);
          for (const k of pair)
            m.oval(
              f.edge,
              [x + j * 1.918 + k * 0.759, 0.725, z - 0.549 * sign],
              [0.035, 0.211, 0.209],
              0,
              0,
              8,
            );
        }
      }
      if (back) {
        m.box(f.base, x, 1.338, z - 0.707, 5.9, 0.146, 0.136);
        for (const k of [-1, 0, 1]) {
          const px = x + k * 2.79;
          m.box(f.edge, px, 1.755, z - 0.728, 0.112, 3.07, 0.145);
          m.box(f.base, px, 3.2, z - 0.717, 0.279, 0.282, 0.296);
        }
        m.box(f.base, x, 3.364, z - 0.718, 5.962, 0.168, 0.386);
        m.box(f.edge, x, 3.486, z - 0.703, 5.99, 0.075, 0.419);
        if (id === 'stars') {
          // A pair of brass-framed astronomical instruments at each bay.
          for (const k of pair) {
            const tx = x + k * 1.37;
            m.branch(f.edge, [tx, 0.525, z], [tx, 1.46, z], 0.119, 0.055);
            m.branch(
              '#82567a',
              [tx - 0.56, 1.267, z + 0.27],
              [tx + 0.67, 1.883, z - 0.36],
              0.131,
              0.249,
            );
            m.branch(
              f.edge,
              [tx + 0.576, 1.836, z - 0.315],
              [tx + 0.7, 1.902, z - 0.377],
              0.25,
              0.25,
            );
            m.oval(cyan, [tx + 0.698, 1.909, z - 0.38], [0.166, 0.174, 0.183]);
          }
        } else if (id === 'terrace') {
          for (let j = -3; j <= 3; j++) {
            const px = x + j * 0.709;
            const y = 2.74 - 0.284 * Math.cos(j * 2.3);
            m.pot(plum, px, (3.38 + y) / 2, z - 0.664, 0.017, 0.017, 3.38 - y, 5);
            m.oval(j % 2 ? '#de5431' : f.lamp, [px, y, z - 0.664], [0.228, 0.316, 0.219]);
            for (const k of pair)
              m.pot(f.base, px, y + 0.273 * k, z - 0.664, 0.137, 0.137, 0.063, 8);
          }
        } else {
          for (const k of pair) {
            const px = x + k * 1.391;
            for (let j = -2; j <= 2; j++)
              m.box(
                j % 2 ? '#5d2346' : '#27655b',
                px + j * 0.446,
                2.167,
                z - 0.675,
                0.405,
                1.208,
                0.073,
              );
            m.add(new BoxGeometry(0.58, 0.58, 0.052).rotateZ(Math.PI / 4), gold, [
              px,
              2.14,
              z - 0.613,
            ]);
            m.box(plum, px, 2.14, z - 0.581, 0.32, 0.32, 0.048);
            m.add(new BoxGeometry(0.18, 0.18, 0.052).rotateZ(Math.PI / 4), ivory, [
              px,
              2.14,
              z - 0.548,
            ]);
          }
        }
      }
    }
    if (d.kind === 'corner') {
      const cx = x + sign * 2.386,
        cz = z + sign * 1.76;
      m.box(f.base, cx, 0.218, cz, 1.1, 0.436, 1.65);
      m.box(f.seat, cx, 0.469, cz, 1.115, 0.125, 1.635);
    }
  }

  const wall = zone.bounds.minZ;
  const center = zone.nook.x;
  if (id === 'salon') {
    // Give the printed firebox a raised hearth, side ledges and moulding.
    m.box('#573336', center, 0.174, wall + 0.51, 5.24, 0.348, 0.954);
    m.box('#ac7143', center, 0.371, wall + 0.53, 5.28, 0.085, 0.96);
    for (const k of pair) {
      m.pot(bronze, center + k * 1.472, 1.325, wall + 0.261, 0.174, 0.223, 1.841, 8);
      m.pot(gold, center + k * 1.472, 2.294, wall + 0.261, 0.248, 0.178, 0.134, 8);
    }
    for (const spot of zone.anchors.filter((a) => a.kind === 'hearth')) {
      m.oval('#8e2837', [spot.x, 0.104, spot.z], [0.55, 0.137, 0.43], 0, 0, 14);
      m.oval('#c45146', [spot.x, 0.164, spot.z], [0.493, 0.101, 0.378], 0, 0, 14);
    }
    m.box('#834231', center, 2.42, wall + 0.228, 3.55, 0.15, 0.41);
    m.box(gold, center, 2.522, wall + 0.23, 3.65, 0.056, 0.44);
  } else {
    // The old hearth footprint becomes a planter, rail or brass armillary.
    m.box(f.base, center, 0.24, wall + 0.495, 5.17, 0.48, 0.93);
    m.box(f.edge, center, 0.504, wall + 0.49, 5.23, 0.048, 0.957);
    if (id === 'stars') {
      m.pot(bronze, center, 0.84, wall + 0.51, 0.142, 0.363, 0.636);
      m.oval('#9e6da7', [center, 1.818, wall + 0.52], [0.67, 0.67, 0.67], 0, 0, 16);
      m.rim(f.edge, 1.17, 0.055, 1.84, 1.36, center, wall + 0.52);
      m.rim(ivory, 1.056, 0.034, 1.84, 1.96, center, wall + 0.52);
    } else
      for (let j = -5; j <= 5; j++) {
        const x = center + j * 0.451;
        const y = 1.68 + 0.508 * Math.sin(j * 15);
        m.branch(
          id === 'reef' ? coral : leaf,
          [x, 0.52, wall + 0.5],
          [x + 0.14, y, wall + 0.46],
          0.087,
          0.059,
        );
        for (const k of pair)
          m.oval(
            id === 'reef' ? '#c272a9' : '#538a65',
            [x + 0.17 * k, y - 0.386, wall + 0.617],
            [0.139, 0.413, 0.111],
            Math.PI / 2,
            -k * 0.6,
            8,
          );
        m.oval(j % 2 ? f.lamp : f.edge, [x + 0.14, y, wall + 0.46], [0.138, 0.23, 0.126], 0, 0, 8);
      }
  }
  for (const { x, z } of zone.lamps) {
    m.pot(f.base, x, 0.102, z, 0.235, 0.33, 0.202, 8);
    m.pot(f.edge, x, 0.483, z, 0.052, 0.095, 0.563, 8);
    if (id === 'garden') {
      m.box('#394c49', x, 0.622, z, 0.538, 0.093, 0.538);
      m.box(f.lamp, x, 0.833, z, 0.359, 0.374, 0.359);
      m.pot('#516a5c', x, 1.15, z, 0.062, 0.472, 0.253, 4);
    } else {
      m.oval(f.lamp, [x, 0.88, z], [0.223, 0.365, 0.223]);
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6;
        m.pot(
          f.base,
          x + 0.212 * Math.sin(a),
          0.883,
          z + 0.212 * Math.cos(a),
          0.018,
          0.018,
          0.59,
          5,
        );
      }
      m.pot(f.edge, x, 1.23, z, 0.09, 0.281, 0.166, 8);
    }
  }
}

/** Return the jukebox and book stand to the depth of their actual cabinets. */
function cabinets(m: Masonry, id: Room, zone: Zone) {
  const f = id === 'garden' ? { base: '#4a3529', edge: '#7a583e' } : finishes[id];
  const east = zone.bounds.maxX;
  const music = zone.jukebox.z,
    book = zone.guestbook.z;
  m.box(f.base, east - 0.292, 0.876, music, 0.536, 1.75, 1.327);
  m.box(f.edge, east - 0.274, 1.758, music, 0.536, 0.069, 1.337);
  m.box(f.base, east - 0.28, 0.163, book, 0.525, 0.326, 1.031);
  m.box(bronze, east - 0.26, 0.586, book, 0.273, 0.726, 0.365);
  m.box(f.edge, east - 0.289, 1.013, book, 0.559, 0.121, 1.026);
}

export function furnish(id: Room, zone: Zone, height: number) {
  const m = new Masonry();
  zone.spots.forEach((p, i) => table(m, id, p, height, i));
  zone.props.filter((p) => p.kind.startsWith('cushion')).forEach((p, i) => chair(m, id, p, i));
  if (id === 'garden') gardenScenery(m, finishes.garden.lamp);
  else perimeter(m, id, zone);
  cabinets(m, id, zone);
  const material = new MeshBasicMaterial({ vertexColors: true });
  const fixtures = new Mesh(m.bake(), material);
  const centres = new InstancedMesh(centrepiece(id), material, zone.spots.length);
  const transforms = new Map(
    zone.spots.map((spot, i) => {
      const matrix = new Matrix4()
        .makeRotationY(i * 0.7)
        .setPosition(spot.x, height + 0.012, spot.z);
      centres.setMatrixAt(i, matrix);
      return [spot.id, { index: i, matrix }] as const;
    }),
  );
  const hidden = new Matrix4().makeScale(0, 0, 0);
  centres.frustumCulled = false;
  return {
    fixtures,
    centres,
    setCentre(spot: string, shown: boolean) {
      const entry = transforms.get(spot);
      if (!entry) return;
      centres.setMatrixAt(entry.index, shown ? entry.matrix : hidden);
      centres.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      fixtures.geometry.dispose();
      centres.geometry.dispose();
      centres.dispose();
      material.dispose();
    },
  };
}
