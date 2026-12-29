import type { Masonry } from './venue-architecture';
import type { Bench } from './model/floor-plan';
import {
  alcoveInks,
  brazier,
  coral,
  kelp,
  planets,
  planters,
  roomPlans,
  shelterPosts,
  type PlannedRoom,
} from './model/room-plans';

/** What stands in the terrace, the reef and the observatory. `model/room-plans.ts` says where. */
type Vec = [number, number, number];
const pair = [-1, 1];
const teak = '#8f5234',
  dark = '#442031',
  bamboo = '#d7a05f',
  brass = '#e0a45c',
  night = '#1b1b40';
const yaws = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

/** `at(along, up, forward)` for a bench: forward is the way its sitters look. */
function frame({ x, z, facing }: Bench) {
  const yaw = yaws[facing];
  const at = (u: number, y: number, v: number): Vec => [
    x + u * Math.cos(yaw) + v * Math.sin(yaw),
    y,
    z - u * Math.sin(yaw) + v * Math.cos(yaw),
  ];
  // A high back is safe only behind the sitters as both cameras see them.
  return { yaw, at, tall: facing === 'south' || facing === 'west' };
}

function terraceBench(m: Masonry, bench: Bench, index: number) {
  const { yaw, at, tall } = frame(bench);
  const half = bench.length / 2;
  m.box(dark, ...at(0, 0.2, 0), bench.length - 0.2, 0.4, 1.3, yaw);
  m.box(bamboo, ...at(0, 0.41, 0), bench.length, 0.06, 1.5, yaw);
  const pads = Math.max(2, Math.round(bench.length / 1.5));
  const wide = (bench.length - 0.1) / pads;
  for (let i = 0; i < pads; i++) {
    const u = -half + 0.05 + wide * (i + 0.5);
    const ink = ['#1f6d70', '#a63f4b', '#c98a3c'][(i + index) % 3];
    m.box(ink, ...at(u, 0.49, 0.1), wide - 0.06, 0.12, 1.24, yaw);
    m.oval(ink, at(u, 0.66, -0.5), [wide * 0.44, 0.24, 0.17], yaw, 0, 8);
  }
  const top = tall ? 1.05 : 0.72;
  m.box(bamboo, ...at(0, top, -0.68), bench.length, 0.07, 0.08, yaw);
  for (let i = 0; i <= pads * 2; i++)
    m.box(
      teak,
      ...at(-half + 0.05 + (i * (bench.length - 0.1)) / (pads * 2), top / 2, -0.68),
      0.06,
      top,
      0.06,
      yaw,
    );
}

function reefBench(m: Masonry, bench: Bench, index: number) {
  const { yaw, at, tall } = frame(bench);
  const half = bench.length / 2;
  const ink = ['#f08a76', '#9c8ae0', '#f0b35c', '#58c9b9', '#e67fa8', '#6fa6e0'][index];
  m.box('#1d5a72', ...at(0, 0.18, 0), bench.length - 0.3, 0.36, 1.2, yaw);
  const shells = Math.max(2, Math.round(bench.length / 1.45));
  const wide = bench.length / shells;
  for (let i = 0; i < shells; i++) {
    const u = -half + wide * (i + 0.5);
    m.oval('#ffe3cd', at(u, 0.42, 0.08), [wide * 0.52, 0.15, 0.68], yaw, 0, 10);
    m.oval(ink, at(u, 0.5, 0.12), [wide * 0.42, 0.13, 0.55], yaw, 0, 10);
    // The raised half of the shell: five ribs that fan out behind the sitter.
    for (let k = -2; k <= 2; k++) {
      const rise = (tall ? 0.62 : 0.32) - 0.05 * k * k;
      m.oval(
        k % 2 ? '#ffd3bd' : ink,
        at(u + k * wide * 0.17, 0.5 + rise * 0.55, -0.5),
        [wide * 0.115, rise, 0.13],
        yaw,
        -0.2,
        7,
      );
    }
  }
}

function starsBench(m: Masonry, bench: Bench) {
  const { yaw, at, tall } = frame(bench);
  const half = bench.length / 2;
  m.box(night, ...at(0, 0.22, 0), bench.length - 0.1, 0.44, 1.4, yaw);
  m.box(brass, ...at(0, 0.42, 0), bench.length, 0.05, 1.48, yaw);
  const pads = Math.max(2, Math.round(bench.length / 1.6));
  const wide = (bench.length - 0.12) / pads;
  for (let i = 0; i < pads; i++) {
    const u = -half + 0.06 + wide * (i + 0.5);
    const ink = i % 2 ? '#7a5cc0' : '#4557b4';
    m.box(ink, ...at(u, 0.51, 0.08), wide - 0.05, 0.14, 1.26, yaw);
    m.oval(ink, at(u, 0.68, -0.52), [wide * 0.46, tall ? 0.36 : 0.24, 0.18], yaw, 0, 10);
  }
  if (!tall) return;
  // A telescope beside each end of the seat, pointed at the same patch of sky.
  for (const s of pair) {
    const u = s * (half - 0.25);
    m.branch(brass, at(u, 0.45, -0.55), at(u, 1.45, -0.6), 0.1, 0.05);
    m.branch('#8a5f8c', at(u - 0.5, 1.3, -0.35), at(u + 0.5, 1.95, -0.72), 0.12, 0.2);
    m.branch(brass, at(u + 0.42, 1.9, -0.69), at(u + 0.52, 1.965, -0.727), 0.215, 0.22);
    m.oval('#8ff3ff', at(u + 0.53, 1.972, -0.73), [0.17, 0.17, 0.17], 0, 0, 8);
  }
}

function terrace(m: Masonry) {
  // The shelter: four posts, a frame, and an open roof whose slats are too thin to hide anyone.
  const [nw, ne, sw, se] = shelterPosts;
  const y = 3.05;
  for (const { x, z } of shelterPosts) {
    m.box(teak, x, y / 2, z, 0.17, y, 0.17);
    m.box(dark, x, 0.1, z, 0.34, 0.2, 0.34);
  }
  const beam = (a: typeof nw, b: typeof nw, h: number, ink: string, thick: number) =>
    m.branch(ink, [a.x, h, a.z], [b.x, h, b.z], thick, thick);
  for (const [a, b] of [
    [nw, ne],
    [sw, se],
    [nw, sw],
    [ne, se],
  ])
    beam(a, b, y, bamboo, 0.075);
  for (let i = 1; i < 7; i++) {
    const z = nw.z + ((sw.z - nw.z) * i) / 7;
    beam({ x: nw.x - 0.2, z }, { x: ne.x + 0.2, z }, y + 0.09, teak, 0.03);
  }
  // Rolled blinds on the north side, where the rain comes from, and paper lanterns below them.
  m.branch(
    '#c98f58',
    [nw.x + 0.3, y - 0.24, nw.z - 0.02],
    [ne.x - 0.3, y - 0.24, nw.z - 0.02],
    0.17,
    0.17,
  );
  for (let i = 0; i < 5; i++) {
    const x = nw.x + 1 + i * 1.38;
    m.pot(dark, x, y - 0.55, nw.z, 0.012, 0.012, 0.4, 4);
    m.oval(i % 2 ? '#ff7a3d' : '#ffc46a', [x, y - 0.9, nw.z], [0.21, 0.27, 0.21], 0, 0, 9);
  }
  // The brazier everyone faces.
  const { x, z } = brazier;
  m.pot(dark, x, 0.13, z, 0.36, 0.5, 0.26, 10);
  m.pot('#6b3a30', x, 0.36, z, 0.62, 0.42, 0.24, 12);
  m.rim(bamboo, 0.6, 0.035, 0.48, 0, x, z);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.16 * Math.sqrt(i);
    m.oval(
      i % 2 ? '#ff8a35' : '#e2431f',
      [x + r * Math.sin(a), 0.5, z + r * Math.cos(a)],
      [0.12, 0.07, 0.1],
      a,
      0,
      5,
    );
  }
  m.pot('#c9a27a', x + 0.1, 0.62, z - 0.12, 0.16, 0.2, 0.2, 9);
  m.pot(bamboo, x + 0.1, 0.735, z - 0.12, 0.07, 0.15, 0.04, 8);
  // Wet leaves in long troughs divide the open roof.
  for (const [n, p] of planters.entries()) {
    const long = Math.max(p.w, p.d),
      along = p.w > p.d;
    m.box('#5a3542', p.x, 0.21, p.z, p.w, 0.42, p.d);
    m.box('#8a5648', p.x, 0.43, p.z, p.w + 0.08, 0.05, p.d + 0.08);
    const count = Math.round(long / 0.34);
    for (let i = 0; i < count; i++) {
      const t = -long / 2 + 0.2 + ((long - 0.4) * i) / (count - 1);
      const [px, pz] = along ? [p.x + t, p.z] : [p.x, p.z + t];
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + i * 1.3 + n;
        const rise = 0.42 + 0.2 * Math.sin(i * 2.3 + k);
        m.branch(
          ['#3f8a63', '#2c6b57', '#6fae6a'][(i + k) % 3],
          [px, 0.42, pz],
          [px + 0.26 * Math.sin(a), 0.42 + rise, pz + 0.26 * Math.cos(a)],
          0.075,
          0.012,
        );
      }
      if (i % 3 === n % 3) m.oval('#ff8f9d', [px + 0.08, 0.98, pz], [0.09, 0.08, 0.09], 0, 0, 6);
    }
  }
}

function reef(m: Masonry) {
  for (const [i, { x, z, r, tall, alcove, kind }] of coral.entries()) {
    const ink = alcoveInks[alcove];
    const pale = '#ffe9d6';
    m.oval('#2b6f7f', [x, 0.08, z], [r * 1.25, 0.16, r * 1.1], i, 0, 7);
    if (kind === 0) {
      // A branching fan.
      for (let k = -1; k <= 1; k++) {
        const h = (tall ? 1.25 : 0.5) - 0.13 * k * k;
        const top: Vec = [x + k * 0.3, 0.1 + h, z - 0.05 * k];
        m.branch(ink, [x + k * 0.06, 0.1, z], top, 0.1, 0.055);
        m.oval(pale, top, [0.085, 0.1, 0.085], 0, 0, 6);
        if (!tall) continue;
        const twig: Vec = [x + k * 0.3 + 0.19, 0.1 + h * 0.86, z];
        m.branch(ink, [x + k * 0.18, 0.1 + h * 0.5, z], twig, 0.06, 0.04);
        m.oval(pale, twig, [0.06, 0.075, 0.06], 0, 0, 5);
      }
    } else if (kind === 1) {
      // A brain coral with a lighter crown.
      const h = tall ? 0.52 : 0.34;
      m.oval(ink, [x, 0.16, z], [r * 1.05, h, r], i * 0.7, 0, 11);
      m.oval(pale, [x, 0.16 + h * 0.72, z], [r * 0.5, h * 0.32, r * 0.46], i * 0.7, 0, 9);
    } else
      // Tubes of different lengths, open at the top.
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + i;
        const h = (tall ? 0.95 : 0.4) * (0.6 + 0.4 * Math.sin(k * 2.1 + 1) ** 2);
        const [px, pz] = [x + 0.19 * Math.sin(a), z + 0.19 * Math.cos(a)];
        m.pot(ink, px, 0.08 + h / 2, pz, 0.13, 0.09, h, 8);
        m.pot('#6b2f55', px, 0.085 + h, pz, 0.085, 0.085, 0.012, 8);
      }
  }
  for (const [i, { x, z }] of kelp.entries())
    for (let k = 0; k < 3; k++) {
      let from: Vec = [x + (k - 1) * 0.22, 0, z + 0.1 * (k % 2)];
      const tall = z > 0 ? 3 : 6;
      for (let j = 1; j <= tall; j++) {
        const to: Vec = [
          x + (k - 1) * 0.24 + 0.17 * Math.sin(j * 1.1 + k + i),
          j * 0.46,
          z + 0.1 * Math.cos(j + k),
        ];
        m.branch(k % 2 ? '#2f9a78' : '#1f7a6d', from, to, 0.05, 0.042);
        m.oval('#58c08d', [to[0] + 0.12, to[1], to[2]], [0.15, 0.05, 0.07], k, 0.4, 5);
        from = to;
      }
    }
}

function stars(m: Masonry) {
  for (const { x, z, r, ink, ring } of planets) {
    m.pot(night, x, 0.05, z, 0.24, 0.3, 0.1, 12);
    m.pot(brass, x, 0.12, z, 0.16, 0.2, 0.05, 12);
    m.pot(brass, x, 0.38, z, 0.03, 0.045, 0.52, 6);
    const y = 0.62 + r;
    m.oval(ink, [x, y, z], [r, r, r], 0, 0, 14);
    m.rim('#fff0cf', r * 0.93, 0.02, y + r * 0.36, 0, x, z);
    if (ring) m.rim(brass, r * 1.55, 0.03, y, 0.38, x, z);
  }
}

export function roomScenery(m: Masonry, id: PlannedRoom) {
  for (const [i, bench] of roomPlans[id].benches.entries())
    if (id === 'terrace') terraceBench(m, bench, i);
    else if (id === 'reef') reefBench(m, bench, i);
    else starsBench(m, bench);
  if (id === 'terrace') terrace(m);
  else if (id === 'reef') reef(m);
  else stars(m);
}
