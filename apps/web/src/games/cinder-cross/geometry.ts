import { blocks, stairs, landing, gate, edgeX, edgeZ, type Block } from './map';
import type { Body } from './model';

type Point = Pick<Body, 'x' | 'z'>;
const roof = blocks.find((b) => b.name === 'roof')!;
const solid = blocks.filter((b) => b !== roof);
const ground = [...solid, stairs, landing];
const inside = (x: number, z: number, b: Block, r = 0) =>
  Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
const clamp = (value: number, max: number) => Math.max(-max, Math.min(max, value));
const rise = (x: number) => Math.min(3.6, Math.max(0, (x + 15) * 0.45));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

// Segment vs expanded footprint, optionally clipped by its vertical interval.
function crosses(
  b: Block,
  x: number,
  z: number,
  tx: number,
  tz: number,
  r: number,
  y?: number,
  ty?: number,
) {
  const dx = tx - x || 1e-10,
    dz = tz - z || 1e-10;
  const a = (b.x - b.w / 2 - r - x) / dx,
    c = (b.x + b.w / 2 + r - x) / dx;
  const e = (b.z - b.d / 2 - r - z) / dz,
    f = (b.z + b.d / 2 + r - z) / dz;
  const start = Math.max(0, Math.min(a, c), Math.min(e, f)),
    end = Math.min(1, Math.max(a, c), Math.max(e, f));
  if (start > end) return false;
  if (y === undefined || ty === undefined) return true;
  const lo = y + (ty - y) * start,
    hi = y + (ty - y) * end;
  if (b === stairs) return lo < rise(x + dx * start) || hi < rise(x + dx * end);
  return Math.min(lo, hi) < b.base + b.h && Math.max(lo, hi) > b.base;
}

const cover = [...blocks, stairs, landing];
export function clearPath(
  x: number,
  z: number,
  tx: number,
  tz: number,
  y: number,
  ty: number,
  gateOpen: boolean,
) {
  return (
    (gateOpen || !crosses(gate, x, z, tx, tz, 0, y, ty)) &&
    !cover.some((b) => crosses(b, x, z, tx, tz, 0, y, ty))
  );
}

const radius = 0.3;
const roofHeight = roof.base + roof.h;
// Keep support under the whole footprint until a drop clears the wall below.
// The roof is 3 cm shorter than the outside of the north and south walls.
const roofReach = radius + 0.04;
const onRoof = (x: number, z: number) => inside(x, z, roof, roofReach);
const west = stairs.x - stairs.w / 2 - radius;
const south = stairs.z + stairs.d / 2 + radius;
const onStairs = (x: number, z: number) =>
  x > west &&
  x < landing.x + landing.w / 2 + radius &&
  z > stairs.z - stairs.d / 2 - radius &&
  z < south;

function slide(b: Body, x: number, z: number, open: boolean) {
  const deck = b.y >= roofHeight && onRoof(x, z);
  const ramp = onStairs(x, z);
  const height = deck ? roofHeight : ramp ? rise(x) : 0;
  if (!open && inside(x, z, gate, radius)) return;
  // Only the short west end is a ground entrance. Walking off either
  // raised surface must leave the character free to move at street level.
  if (
    ramp &&
    !deck &&
    !onStairs(b.x, b.z) &&
    (!open || b.x > west || b.z >= stairs.z + stairs.d / 2)
  )
    return;
  if (height > b.y + 0.24) return;
  if (solid.some((ob) => height < ob.h - 0.001 && inside(x, z, ob, radius))) return;
  b.walk += Math.hypot(b.x - x, b.z - z);
  b.x = x;
  b.z = z;
  b.y = height;
}

export function move(b: Body, dx: number, dz: number, open: boolean) {
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.22);
  for (let i = 0; i < steps; i++) {
    slide(b, clamp(b.x + dx / steps, edgeX - radius), b.z, open);
    slide(b, b.x, clamp(b.z + dz / steps, edgeZ - radius), open);
  }
}

// Fixed street graph. Each chase only tests the two ends of a route against
// expanded corners. Detours around a counter or bus don't need per-tick A*.
const free = (a: Point, b: Point) => !ground.some((o) => crosses(o, a.x, a.z, b.x, b.z, 0.302));
const corners: Point[] = [];
for (const b of ground)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = b.x + sx * (b.w / 2 + 0.42),
        z = b.z + sz * (b.d / 2 + 0.42);
      if (!ground.some((o) => inside(x, z, o, 0.305))) corners.push({ x, z });
    }
const costs = corners.map((a) => corners.map((b) => (free(a, b) ? distance(a, b) : Infinity)));
for (let k = 0; k < costs.length; k++)
  for (const row of costs)
    for (let j = 0; j < row.length; j++) row[j] = Math.min(row[j], row[k] + costs[k][j]);

function street(a: Point, b: Point) {
  if (free(a, b)) return b;
  // A body can be touching cover after a shove. Use its physical radius
  // (minus floating point tolerance) on the first and last legs.
  const visible = (from: Point, to: Point) =>
    !ground.some((o) => crosses(o, from.x, from.z, to.x, to.z, radius - 1e-9));
  if (visible(a, b)) return b;
  const ends = corners.map((c) => (visible(b, c) ? distance(c, b) : Infinity));
  let best = Infinity,
    next = b;
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    if (!visible(a, c)) continue;
    const d = distance(a, c);
    for (let j = 0; j < ends.length; j++) {
      const length = d + costs[i][j] + ends[j];
      if (length < best - 0.001) {
        best = length;
        next = c;
      }
    }
  }
  return next;
}
const entry = { x: -15.65, z: 6.5 },
  top = { x: -6, z: 6.5 },
  exit = { x: -6, z: 4.2 };
function waypoint(open: boolean, a: Body, b: Body): Point {
  const fromStairs = onStairs(a.x, a.z) && !(a.y >= roofHeight && onRoof(a.x, a.z));
  const toStairs = onStairs(b.x, b.z) && !(b.y >= roofHeight && onRoof(b.x, b.z));
  if (!open || (!b.y && !toStairs)) {
    if (!a.y && !fromStairs) return street(a, b);
    if (fromStairs && b.z < south) return a.x < -10 ? entry : { x: -4, z: 6.5 };
    if (onRoof(b.x, b.z)) return { x: -4, z: 0.75 };
    return b;
  }
  if (fromStairs) return toStairs ? b : a.x < -6.35 ? top : exit;
  if (a.y >= roofHeight) return toStairs ? (a.x < -6.8 ? exit : top) : b;
  if (a.x <= west && Math.abs(a.z - 6.5) < 0.55) return top;
  return street(a, entry);
}
export function chase(open: boolean, a: Body, b: Body) {
  const t = waypoint(open, a, b),
    d = distance(t, a) || 1;
  return { x: (t.x - a.x) / d, z: (t.z - a.z) / d };
}
