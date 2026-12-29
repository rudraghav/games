import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { KineticSet } from './venue-motion';

type Point = [number, number, number];
type Cloth = (u: number, v: number) => Point;
type Span = { u?: [number, number]; v?: [number, number]; columns: number; rows: number };

const brass = '#ffc16f',
  rope = '#e9d3ab',
  timber = '#5b3226',
  cream = '#ffe9c4';
const tau = 2 * Math.PI;
const swell = new Vector3();

/** One panel of stretched fabric, visible only from the side that `face` points to. */
export function cloth(at: Cloth, face: Point, { u = [0, 1], v = [0, 1], columns, rows }: Span) {
  const xyz: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      xyz.push(...at(u[0] + ((u[1] - u[0]) * i) / columns, v[0] + ((v[1] - v[0]) * j) / rows));
      if (!i || !j) continue;
      const p = j * (columns + 1) + i,
        q = p - columns - 1;
      index.push(q - 1, q, p - 1, p - 1, q, p);
    }
  const panel = new BufferGeometry();
  panel.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  panel.setIndex(index);
  panel.computeVertexNormals();
  const normal = panel.getAttribute('normal');
  let facing = 0;
  for (let i = 0; i < normal.count; i++)
    facing += normal.getX(i) * face[0] + normal.getY(i) * face[1] + normal.getZ(i) * face[2];
  if (facing < 0) {
    panel.setIndex(index.reverse());
    panel.computeVertexNormals();
  }
  return panel;
}

/**
 * The Afterglow tent: one stretched cloth pushed up by two masts behind the stage. It slopes to
 * the front and stops short of the decks, so neither the wide view nor the turned phone view
 * loses them under the roof.
 */
export function sail(m: KineticSet) {
  const mast = 0.52;
  const at: Cloth = (u, v) => {
    const a = Math.abs(u);
    const rise = v < 0.3 ? 1 + 2.65 * Math.sin((v / 0.3) * (Math.PI / 2)) : 3.65 - 0.8 * (v - 0.3);
    const peak = 1.25 * Math.exp(-(((a - mast) / 0.2) ** 2) - ((v - 0.36) / 0.24) ** 2);
    // The cloth is pulled out to its corners and curves in between them.
    const waist = 1 - 0.1 * Math.sin(v * Math.PI);
    const edge = 0.36 * Math.sin(a * Math.PI) * v ** 4;
    return [2.95 * u * waist, rise + peak - 0.95 * a ** 5 * v, -2.44 + 2.62 * v - edge];
  };
  for (let i = 0; i < 8; i++) {
    const u: [number, number] = [-1 + i / 4, -0.75 + i / 4];
    m.add(
      cloth(at, [0, 1, 0.4], { u, columns: 3, rows: 10 }),
      i % 2 ? '#5b47a8' : '#2aa3b8',
      [0, 0, 0],
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = at(-1 + i / 10, 1),
      b = at(-0.9 + i / 10, 1);
    m.branch(brass, a, b, 0.035, 0.035);
    if (i % 2) continue;
    m.oval('#ffe3a6', [b[0], b[1] - 0.13, b[2] + 0.05], [0.075, 0.1, 0.075], 0, 0, 6);
  }
  for (const s of [-1, 1]) {
    const top = at(s * mast, 0.36);
    m.branch(timber, [top[0], 0.5, top[2]], [top[0], top[1] + 0.5, top[2]], 0.08, 0.05);
    m.oval(brass, [top[0], top[1] + 0.56, top[2]], [0.1, 0.13, 0.1], 0, 0, 6);
    m.branch(rope, at(s, 1), [s * 2.86, 0.05, 2.32], 0.02, 0.02);
    m.pot(timber, s * 2.86, 0.09, 2.32, 0.05, 0.07, 0.18, 5);
  }
}

/** A ridge tent with sagging cloth, two poles, pegged ropes and a lit way in. */
export function tent(m: KineticSet, x: number, z: number, yaw: number, stripe: string) {
  const half = 1.22,
    back = -1.05,
    front = 0.95;
  const ridge = (v: number) => 2.2 - 0.26 * v - 0.2 * Math.sin(v * Math.PI);
  const spread = (v: number) => half * (1 - 0.07 * Math.sin(v * Math.PI));
  const side =
    (s: number): Cloth =>
    (u, v) => [s * spread(v) * u, 0.04 + ridge(v) * (1 - u) ** 1.32, front + (back - front) * v];
  const put = (shape: BufferGeometry, paint: string, tip?: string) =>
    m.add(shape.rotateY(yaw), paint, [x, 0, z], tip);
  const local = ([a, y, b]: Point): Point => [
    x + a * Math.cos(yaw) + b * Math.sin(yaw),
    y,
    z - a * Math.sin(yaw) + b * Math.cos(yaw),
  ];
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      put(
        cloth(side(s), [s, 1, 0], { v: [i / 5, (i + 1) / 5], columns: 5, rows: 1 }),
        i % 2 ? stripe : cream,
      );
  // The two ends hang from the ridge. A lamp inside lights the way in.
  const end =
    (v: number, inset: number): Cloth =>
    (u, t) => {
      const s = u * 2 - 1;
      const across = Math.abs(s) * t;
      return [
        s * spread(v) * t * 0.985,
        0.04 + ridge(v) * (1 - across) ** 1.32 * (1 - t * (1 - across)) * 0.99,
        front + (back - front) * v + inset,
      ];
    };
  put(cloth(end(1, 0), [0, 0, -1], { columns: 6, rows: 4 }), stripe);
  put(cloth(end(0, -0.16), [0, 0, 1], { columns: 6, rows: 4 }), '#ffd98a', '#a8482f');
  // Two flaps tied back from the opening.
  for (const s of [-1, 1]) {
    const flap: Cloth = (u, t) => {
      const outer = side(s)(t, 0);
      const inner = s * spread(0) * t * (0.34 + 0.3 * t);
      return [
        outer[0] + (inner - outer[0]) * u,
        outer[1] + (0.05 + ridge(0) * (1 - t) - outer[1]) * u * 0.6,
        front + 0.03 + 0.16 * Math.sin(u * Math.PI) * t,
      ];
    };
    put(cloth(flap, [0, 0, 1], { columns: 3, rows: 5 }), cream);
    m.oval(brass, local([s * 0.52, 0.72, front + 0.16]), [0.06, 0.06, 0.06], 0, 0, 5);
  }
  for (const [v, reach] of [
    [0, 0.5],
    [1, -0.42],
  ]) {
    const b = front + (back - front) * v;
    m.branch(timber, local([0, 0, b]), local([0, ridge(v) + 0.3, b]), 0.05, 0.04);
    m.oval(brass, local([0, ridge(v) + 0.34, b]), [0.075, 0.1, 0.075], 0, 0, 5);
    for (const s of [-1, 1])
      m.branch(
        rope,
        local([0, ridge(v) + 0.1, b]),
        local([s * 0.62, 0.03, b + reach]),
        0.014,
        0.014,
      );
  }
}

/** Striped awning that rises toward the counter, with a scalloped edge. */
export function awning(m: KineticSet) {
  const at: Cloth = (u, v) => [
    -2.05 + 4.1 * u,
    2.42 + 0.72 * v - 0.13 * Math.sin(v * Math.PI),
    -1.1 + 1.2 * v,
  ];
  const strips = 11;
  for (let i = 0; i < strips; i++) {
    const ink = i % 2 ? cream : '#c9483c';
    m.add(
      cloth(at, [0, 1, 0], { u: [i / strips, (i + 1) / strips], columns: 1, rows: 4 }),
      ink,
      [0, 0, 0],
    );
    const x = -2.05 + (4.1 * (i + 0.5)) / strips;
    m.add(
      cloth(
        (u, v) => {
          const s = u * 2 - 1;
          return [x + 0.186 * s, 3.14 - v * (0.1 + 0.17 * Math.sqrt(1 - s * s * 0.98)), 0.11];
        },
        [0, 0, 1],
        { columns: 4, rows: 1 },
      ),
      ink,
      [0, 0, 0],
    );
  }
  for (const s of [-1, 1]) {
    m.branch(timber, [s * 1.9, 0.6, -1], [s * 1.98, 2.5, -1.05], 0.055, 0.05);
    m.branch(timber, [s * 1.9, 1.3, 0.05], [s * 1.98, 3.16, 0.08], 0.05, 0.045);
  }
}

/** A brass sun behind the drummers. It turns slowly and swells on the beat. */
export function sunDisc(m: KineticSet, [x, y, z]: Point) {
  m.part(
    [x, y, z],
    () => {
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        m.branch(
          i % 2 ? brass : '#ff9a4c',
          [x + 0.4 * Math.sin(a), y + 0.4 * Math.cos(a), z],
          [x + (i % 2 ? 0.74 : 0.62) * Math.sin(a), y + (i % 2 ? 0.74 : 0.62) * Math.cos(a), z],
          0.085,
          0.012,
        );
      }
      m.oval('#ffd98c', [x, y, z], [0.42, 0.42, 0.11], 0, 0, 14);
      m.oval('#fff3cf', [x, y, z + 0.06], [0.24, 0.24, 0.1], 0, 0, 12);
    },
    (matrix, t, active) => {
      const beat = Math.max(0, Math.cos(t * tau * 1.92)) ** 3;
      const size = 1 + 0.07 * beat + (active ? 0.16 : 0);
      matrix.makeRotationZ(t * 0.22).scale(swell.set(size, size, 1));
    },
  );
}

/** A paper moon on a tether, rising between the two masts. */
export function paperMoon(m: KineticSet, at: Point) {
  m.part(
    at,
    () => m.add(moonShape(), '#ffd9a6', at, '#fffbe8'),
    (matrix, t, active) => {
      const size = 1 + 0.025 * Math.sin(t * 2.1) + (active ? 0.14 : 0);
      matrix.makeScale(size, size, size).setPosition(0, 0.07 * Math.sin(t * 1.3), 0);
    },
  );
}
function moonShape() {
  const at: Cloth = (u, v) => {
    const a = u * tau,
      b = v * Math.PI;
    return [0.52 * Math.sin(b) * Math.sin(a), 0.52 * Math.cos(b), 0.52 * Math.sin(b) * Math.cos(a)];
  };
  const ball = cloth(at, [0, 0, 0], { columns: 14, rows: 9 });
  // A closed ball has no single facing side, so check one point against the centre.
  const p = ball.getAttribute('position'),
    n = ball.getAttribute('normal');
  const i = 5 * 15 + 3;
  if (p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i) < 0) {
    ball.setIndex([...ball.index!.array].reverse());
    ball.computeVertexNormals();
  }
  return ball;
}
