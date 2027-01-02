import * as T from 'three';
import { fasciaFace } from './SupraPanels';

type Point = [number, number, number];
type Edge = (t: number) => Point;
type Opening = (u: number, v: number, depth: number) => Point;

// The three panels sit in the same material as the chin, rocker trim and
// upper ducts. Trace the actual exported corners, including the additional
// kink at 341 mm on the right. A rectangular cut would take the pillars too.
const sections = [
  {
    first: 1533,
    last: 1552,
    bottom: [-264, -132, 0, 132, 264],
    top: [-216, -195, -135, -75, 0, 76, 135, 195, 216],
    left: [210, 217, 235, 282, 345, 408],
    right: [210, 217, 235, 282, 345, 408],
  },
  {
    first: 46,
    last: 56,
    bottom: [-659, -601, -544, -489, -435, -370],
    top: [-644, -604, -444, -293],
    left: [242, 316, 418],
    right: [257, 274, 300, 411],
  },
  {
    first: 82,
    last: 93,
    bottom: [370, 435, 489, 544, 601, 659],
    top: [293, 444, 604, 644],
    left: [257, 274, 300, 341, 411],
    right: [242, 316, 418],
  },
];
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function edge(path: Point[]): Edge {
  const along = [0];
  for (let i = 1; i < path.length; i++) {
    const [x, y, z] = path[i - 1],
      p = path[i];
    along.push(along[i - 1] + Math.hypot(x - p[0], y - p[1], z - p[2]));
  }
  return (t) => {
    const d = along.at(-1)! * t;
    let i = 1;
    while (i < along.length - 1 && along[i] < d) i++;
    const f = (d - along[i - 1]) / (along[i] - along[i - 1]);
    const a = path[i - 1],
      b = path[i];
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  };
}

// Coons surface bounded by the four measured edges. Depth follows the
// vehicle axis so the corners of the screen never cross the painted lip.
function opening(bottom: Point[], top: Point[], left: Point[], right: Point[]): Opening {
  const lo = edge(bottom),
    hi = edge(top),
    l = edge(left),
    r = edge(right);
  const a = lo(0),
    b = lo(1),
    c = hi(0),
    d = hi(1);
  return (u, v, depth) => {
    const p = lo(u),
      q = hi(u),
      s = l(v),
      t = r(v);
    const at = (i: number) =>
      lerp(p[i], q[i], v) + lerp(s[i] - lerp(a[i], c[i], v), t[i] - lerp(b[i], d[i], v), u);
    return [at(0) - depth, at(1), at(2)];
  };
}
const compact = sections.map((section) => ({
  ...section,
  first: fasciaFace(section.first),
  last: fasciaFace(section.last),
}));
function trace(g: T.BufferGeometry, openings: typeof sections) {
  const ix = g.index,
    p = g.attributes.position;
  if (
    !ix ||
    !p ||
    (g.userData.supraTrim
      ? ix.count !== 4122
      : (ix.count !== 4719 && ix.count !== 4713) || p.count !== 2896)
  )
    return;
  const ducts: Opening[] = [];
  for (const [index, section] of openings.entries()) {
    const vs = new Map<string, Point>();
    for (let k = 3 * section.first; k < 3 * (section.last + 1); k++) {
      const i = ix.getX(k);
      const pt: Point = [p.getX(i), p.getY(i), p.getZ(i)];
      if (!(pt[0] < -1.86 && pt[0] > -2.07)) return;
      vs.set(pt.map((x) => Math.round(x * 1000)).join('/'), pt);
    }
    if (vs.size !== section.last - section.first + 3) return;
    const path = (coords: number[], axis: number, test: (v: Point) => boolean) => {
      const points: Point[] = [];
      for (const k of coords) {
        const pt = [...vs.values()].find((v) => test(v) && Math.round(v[axis] * 1000) === k);
        if (!pt) return;
        points.push(pt);
      }
      return points;
    };
    const middle = index === 0 ? 0 : index === 1 ? -0.5 : 0.5;
    const bottom = path(section.bottom, 2, (v) => v[1] < 0.27),
      top = path(section.top, 2, (v) => v[1] > 0.4);
    const left = path(section.left, 1, (v) => v[2] < middle - (middle === 0 ? 0.2 : 0)),
      right = path(section.right, 1, (v) => v[2] > middle + (middle === 0 ? 0.2 : 0));
    if (
      !bottom ||
      !top ||
      !left ||
      !right ||
      bottom[0] !== left[0] ||
      bottom.at(-1) !== right[0] ||
      top[0] !== left.at(-1) ||
      top.at(-1) !== right.at(-1)
    )
      return;
    ducts.push(opening(bottom, top, left, right));
  }
  return ducts;
}
export function openSupra(body: T.Group) {
  const mesh = body.getObjectByName('trim_10');
  if (!(mesh instanceof T.Mesh) || !mesh.visible) return;
  const source: T.BufferGeometry = mesh.geometry;
  const openings = source.userData.supraTrim ? compact : sections;
  const ducts = trace(source, openings);
  if (!ducts) return;
  const kept: number[] = [];
  for (let i = 0; i < source.index!.count; i += 3) {
    if (openings.some((s) => i >= s.first * 3 && i < (s.last + 1) * 3)) continue;
    for (let j = 0; j < 3; j++) kept.push(source.index!.getX(i + j));
  }
  const copy = source.clone();
  copy.setIndex(kept);
  copy.userData.shared = false;
  mesh.geometry = copy;
  mesh.userData.removedTriangles = (source.index!.count - kept.length) / 3;
  return ducts;
}
