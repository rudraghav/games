import * as T from 'three';
import { isStockSurface, stockCoordinates } from './Replace';

type XYZ = [number, number, number];
type Segment = { low: number; high: number; z: number; slope: number };
type Section = [Segment[], Segment[]];
type Sample = [number, number];
const { clamp, lerp, smoothstep } = T.MathUtils;
const sides = [-1, 1];

export type BumperEnds = {
  width: (z: number, t: number, v: number) => number;
  roll: (p: XYZ, u: number, v: number) => XYZ;
  // Only reported where actual triangles support the seventh ring.
  seat: (p: XYZ, v: number) => XYZ | undefined;
};

type Position = ReturnType<typeof stockCoordinates>;
type Cached = {
  index: T.BufferAttribute | null;
  indexVersion: number;
  version: number;
  sections: Map<string, Section[]>;
};
const cache = new WeakMap<Position, Cached>();

// Cache cut lines per immutable source component, not per car. A changed
// panel, index buffer or relative transform must invalidate its own lines.
// Taking the whole section lets lamps and ride heights change independently.
function slices(body: T.Group, stations: number[], edge: number) {
  const combined: Section[] = stations.map(() => [[], []]);
  const key = [...stations, edge].join('/');
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  body.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !isStockSurface(o.name) ||
      !/^(body|trim|bumper|front_bumper|rear_bumper)/i.test(o.name)
    )
      return;
    for (let n = o.parent; n && n !== body; n = n.parent)
      if (/^(wheel_|door_)/.test(n.name)) return;
    const p = stockCoordinates(o, inverse),
      index: T.BufferAttribute | null = o.geometry.index;
    const version = 'data' in p ? p.data.version : p.version;
    const indexVersion = index?.version ?? 0;
    let saved = cache.get(p);
    if (
      !saved ||
      saved.version !== version ||
      saved.index !== index ||
      saved.indexVersion !== indexVersion
    ) {
      saved = { index, indexVersion, version, sections: new Map() };
      cache.set(p, saved);
    }
    let lines = saved.sections.get(key);
    if (!lines) {
      lines = slicePanel(p, index, stations, edge);
      if (saved.sections.size >= 4) saved.sections.delete(saved.sections.keys().next().value!);
      saved.sections.set(key, lines);
    }
    for (let k = 0; k < lines.length; k++)
      for (const i of [0, 1]) for (const line of lines[k][i]) combined[k][i].push(line);
  });
  return combined;
}

// A longitudinal cut through a triangle is a straight line in the YZ
// plane. Build two sections just inside the part that survives the cut.
// Interpolating individual edges avoids filling a wheel opening by mistake.
function slicePanel(
  p: Position,
  index: T.BufferAttribute | null,
  stations: number[],
  edge: number,
) {
  const sections: Section[] = stations.map(() => [[], []]);
  const left = Math.min(...stations),
    right = Math.max(...stations);
  const indices = index?.array;
  const n = indices?.length ?? p.count;
  for (let i = 0; i + 2 < n; i += 3) {
    const a = indices?.[i] ?? i,
      b = indices?.[i + 1] ?? i + 1,
      c = indices?.[i + 2] ?? i + 2;
    const ax = p.getX(a),
      bx = p.getX(b),
      cx = p.getX(c);
    if (Math.max(ax, bx, cx) < left || Math.min(ax, bx, cx) > right) continue;
    const ay = p.getY(a),
      by = p.getY(b),
      cy = p.getY(c);
    const az = p.getZ(a),
      bz = p.getZ(b),
      cz = p.getZ(c);
    if (Math.max(Math.abs(az), Math.abs(bz), Math.abs(cz)) < edge * 0.76) continue;
    for (let k = 0; k < stations.length; k++) {
      const x = stations[k];
      let low = Infinity,
        high = -Infinity,
        z0 = 0,
        z1 = 0;
      function cross(x0: number, x1: number, y0: number, y1: number, a: number, b: number) {
        if ((x0 < x && x1 < x) || (x0 > x && x1 > x) || Math.abs(x0 - x1) < 1e-9) return;
        const t = (x - x0) / (x1 - x0),
          y = lerp(y0, y1, t);
        if (y < low) {
          low = y;
          z0 = lerp(a, b, t);
        }
        if (y > high) {
          high = y;
          z1 = lerp(a, b, t);
        }
      }
      cross(ax, bx, ay, by, az, bz);
      cross(bx, cx, by, cy, bz, cz);
      cross(cx, ax, cy, ay, cz, az);
      if (high - low < 1e-7) continue;
      for (const side of sides) {
        if (Math.max(side * z0, side * z1) < edge * 0.76) continue;
        sections[k][side < 0 ? 0 : 1].push({
          low,
          high,
          z: side * z0,
          slope: (side * (z1 - z0)) / (high - low),
        });
      }
    }
  }
  return sections;
}
function outer(lines: Segment[], y: number) {
  let z = 0;
  for (const s of lines)
    if (s.low <= y && y <= s.high) z = Math.max(z, s.z + (y - s.low) * s.slope);
  return z;
}

// The last 4 mm of the retained panel carry the rolled return. A second
// section 12 mm further in rules out isolated fasteners and narrow lips.
export function bumperEnds(
  body: T.Group,
  sign: number,
  inner: number,
  edge: number,
  y0: number,
  y1: number,
  shoulderRise = sign < 0 ? -0.03 : 0.028,
): BumperEnds | undefined {
  const height = y1 + shoulderRise - y0;
  if (height < 0.14 || edge < 0.35 || inner < 0.25) return;
  const x = sign * (inner - 0.004);
  const [first, second] = slices(body, [x, sign * (inner - 0.016)], edge);
  const y = (v: number) => y0 + height * v;
  const nominal = (v: number) => edge * (1 - 0.019 * (1 - v) ** 3);
  function read(v: number): Sample | undefined {
    const h = y(v),
      z = nominal(v);
    const pair: Sample = [outer(first[0], h), outer(first[1], h)];
    if (Math.abs(pair[0] - pair[1]) > 0.028) return;
    for (let i = 0; i < 2; i++) {
      const q = pair[i];
      if (
        !q ||
        q < z - Math.min(0.15, 0.175 * edge) ||
        q > z + 0.031 * edge ||
        Math.abs(q - outer(second[i], h)) > 0.019
      )
        return;
    }
    return pair;
  }

  // Only ease to a substantial uninterrupted strip. A missing edge, a
  // deep step in a rub strip, or a remote fender ends the candidate run.
  const steps = clamp(Math.ceil(height / 0.011), 18, 56);
  const values = Array.from({ length: steps + 1 }, (_, i) => read(i / steps));
  let start = 0,
    lo = 0,
    hi = -1;
  for (let i = 0; i <= steps; i++) {
    const cur = values[i],
      prev = values[i - 1];
    if (!cur) {
      start = i + 1;
      continue;
    }
    if (
      prev &&
      Math.max(Math.abs(cur[0] - prev[0]), Math.abs(cur[1] - prev[1])) >
        0.004 + (height / steps) * 0.94
    )
      start = i;
    if (i - start >= hi - lo) {
      lo = start;
      hi = i;
    }
  }
  if (hi - lo < Math.max(5, steps * 0.26)) return;
  const at = (k: number, i: number) => values[clamp(k, lo, hi)]![i];
  const smooth = (k: number, i: number) => (at(k - 1, i) + 2 * at(k, i) + at(k + 1, i)) / 4;
  const strength = (v: number) =>
    1 - smoothstep(Math.abs(v - clamp(v, lo / steps, hi / steps)) * height, 0, 0.138);
  function guide(v: number, i: number, soft: boolean) {
    const k = clamp(v * steps, lo, hi);
    const a = Math.floor(k);
    const get = soft ? smooth : at;
    return lerp(get(a, i), get(a + 1, i), k - a);
  }
  const width = (z: number, t: number, v: number) => {
    if (t <= 0.82) return z;
    const target = guide(v, z < 0 ? 0 : 1, true) + 0.011;
    // Bound lateral movement to keep the end columns ordered. The same
    // correction applies to the skin, duct lips and underlying returns.
    const delta = clamp(target - nominal(v), -0.097 * edge, 0.04 * edge);
    return z + Math.sign(z) * delta * strength(v) * smoothstep(t, 0.82, 1);
  };
  const seat = (p: XYZ, v: number): XYZ | undefined => {
    const run = sign * p[0] - inner;
    if (
      run < 0.006 ||
      run > 0.082 ||
      v * steps < lo ||
      v * steps > hi ||
      Math.abs(p[1] - y(v)) > 0.00001
    )
      return;
    const actual = read(v),
      i = p[2] < 0 ? 0 : 1;
    if (!actual || Math.abs(actual[i] - guide(v, i, false)) > 0.006) return;
    return [x, p[1], Math.sign(p[2]) * actual[i]];
  };
  const roll = (p: XYZ, u: number, v: number): XYZ => {
    const side = Math.sign(p[2]),
      z = Math.abs(p[2]);
    const contact = seat(p, v);
    const end = clamp(inner - 0.004, sign * p[0] - 0.086, sign * p[0] - 0.01);
    const target = contact
      ? Math.abs(contact[2])
      : lerp(z - 0.034, guide(v, side < 0 ? 0 : 1, false), strength(v));
    // The eighth ring turns 5 mm behind the stock face. No stretched
    // cap is added across the wheel opening, and Y never changes.
    const angle = (Math.min(1, (u * 8) / 7) * Math.PI) / 2;
    const fold = 1 - Math.cos(angle);
    return [
      sign * lerp(sign * p[0], end, Math.sin(angle)),
      p[1],
      side * (lerp(z, target, fold) - 0.005 * Math.max(0, u * 8 - 7)),
    ];
  };
  return { width, roll, seat };
}
