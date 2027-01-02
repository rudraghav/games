import * as T from 'three';
import { yarisRearSeat } from './YarisLights';
import fleet from './FleetDimensions';

// Car-space depths are positive toward the viewer, Z increases toward the
// fender on each side. Only cells corroborated by the opposite lens can
// contribute to a housing. A label alone is not a reliable outline.
type Station = { low: number; high: number; face: number[] };
type Projection = {
  left: Float32Array;
  right: Float32Array;
  step: number;
  base: number;
  floor: number;
};
type P = [number, number, number];
const dim = new Map(fleet.map((c) => [c.id, c]));
const n = 146;
const steps = 8;
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
type Direction = 'front' | 'rear';
const results = new WeakMap<T.BufferGeometry, Map<string, Contour | null>>();
export type Contour = {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  bottom: number;
  point: (u: number, v: number, relief: number) => P;
  inside: (x: number, y: number, z: number) => boolean;
};

function project(mesh: T.Mesh, inverse: T.Matrix4, grid: Projection, sign: number, limit: number) {
  const g = mesh.geometry,
    attr = g.attributes.position;
  if (!attr || attr.count > 180000) return;
  const p = new T.Vector3(),
    mat = inverse.clone().multiply(mesh.matrixWorld);
  const points = new Float32Array(attr.count * 3);
  for (let i = 0; i < attr.count; i++) {
    p.fromBufferAttribute(attr, i).applyMatrix4(mat);
    points[3 * i] = p.x * sign;
    points[3 * i + 1] = (p.y - grid.floor) / grid.step;
    points[3 * i + 2] = p.z / grid.step;
  }
  const count = g.index?.count ?? attr.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = 3 * (g.index ? g.index.getX(i) : i),
      b = 3 * (g.index ? g.index.getX(i + 1) : i + 1),
      c = 3 * (g.index ? g.index.getX(i + 2) : i + 2);
    const ax = points[a],
      bx = points[b],
      cx = points[c];
    if (Math.min(ax, bx, cx) < limit) continue;
    const side = points[a + 2] > 0 ? 1 : -1;
    const az = points[a + 2] * side - grid.base,
      bz = points[b + 2] * side - grid.base,
      cz = points[c + 2] * side - grid.base;
    const ay = points[a + 1],
      by = points[b + 1],
      cy = points[c + 1];
    const u = bz - az,
      v = by - ay,
      w = cz - az,
      t = cy - ay;
    const det = u * t - v * w;
    if (Math.abs(det) < 1e-6 || Math.min(az, bz, cz) < -grid.base - 1) continue;
    const samples = side === 1 ? grid.left : grid.right;
    const bottom = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
    const top = Math.min(n - 1, Math.floor(Math.max(ay, by, cy)));
    const first = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
    const last = Math.min(n - 1, Math.floor(Math.max(az, bz, cz)));
    for (let j = first; j <= last; j++)
      for (let k = bottom; k <= top; k++) {
        const f = ((j - az) * t - (k - ay) * w) / det,
          h = ((k - ay) * u - (j - az) * v) / det;
        if (f < -0.0001 || h < -0.0001 || f + h > 1.0001) continue;
        const idx = j * n + k;
        samples[idx] = Math.max(samples[idx], ax + f * (bx - ax) + h * (cx - ax));
      }
  }
}

function pair(grid: Projection, waist: number, width: number, rear: boolean, segmented: boolean) {
  const { left, right, floor, step, base } = grid;
  const mean = new Float32Array(n * n);
  for (let i = 0; i < mean.length; i++) {
    if (left[i] && right[i] && Math.abs(left[i] - right[i]) < 0.041)
      mean[i] = Math.max(left[i], right[i]);
  }
  // Only bridge narrow panel dividers between the verified components
  // of one multi-cell unit, never across unrelated bulbs or side markers.
  if (segmented) {
    for (const stride of [1, n]) {
      for (let i = 0; i < mean.length - 3 * stride; i++) {
        if (!mean[i] || mean[i + stride] || (stride === 1 && i % n >= n - 3)) continue;
        const run = mean[i + 2 * stride] ? 2 : 3;
        const far = mean[i + run * stride];
        if (!far || Math.abs(mean[i] - far) > 0.015) continue;
        for (let j = 1; j < run; j++) mean[i + j * stride] = mix(mean[i], far, j / run);
      }
    }
  }
  const mark = new Uint8Array(n * n);
  let score = 0,
    best: number[] = [];
  for (let i = 0; i < mean.length; i++) {
    if (mark[i] || !mean[i]) continue;
    const queue = [i];
    mark[i] = 1;
    let lo = n,
      hi = 0,
      a = n,
      b = 0;
    for (let j = 0; j < queue.length; j++) {
      const id = queue[j],
        u = Math.floor(id / n),
        v = id % n;
      lo = Math.min(lo, u);
      hi = Math.max(hi, u);
      a = Math.min(a, v);
      b = Math.max(b, v);
      for (const k of [id + 1, id - 1, id + n, id - n]) {
        if (
          !mean[k] ||
          mark[k] ||
          Math.abs((k % n) - v) > 1 ||
          Math.abs(mean[id] - mean[k]) > 0.039
        )
          continue;
        mark[k] = 1;
        queue.push(k);
      }
    }
    const span = (hi - lo + 1) * step,
      h = (b - a + 1) * step,
      z = (base + (lo + hi) * 0.5) * step,
      y = floor + (a + b) * 0.5 * step;
    if (
      queue.length < 45 ||
      lo === 0 ||
      hi === n - 1 ||
      a === 0 ||
      b === n - 1 ||
      span < 0.073 ||
      span > 0.665 ||
      h < 0.047 ||
      h > 0.38 ||
      y < waist * (rear ? 0.46 : 0.39) ||
      y > waist * 1.26 ||
      z < width * 0.18 ||
      z > width * 0.53
    )
      continue;
    const priority = queue.length / (1 + Math.abs(y - waist * (rear ? 0.84 : 0.73)) * 3);
    if (priority > score) {
      score = priority;
      best = queue;
    }
  }
  if (!best.length) return;
  const groups = new Map<number, number[]>();
  for (const i of best) {
    const col = Math.floor(i / n),
      row = groups.get(col) ?? [];
    row.push(i % n);
    groups.set(col, row);
  }
  const start = Math.min(...groups.keys()),
    end = Math.max(...groups.keys());
  const stations: Station[] = [];
  let missing = 0;
  for (let i = start; i <= end; i++) {
    const rows = groups.get(i)!;
    const low = Math.min(...rows),
      high = Math.max(...rows);
    missing += high - low + 1 - rows.length;
    const face = [];
    for (let j = 0; j <= steps; j++) {
      const y = mix(low, high, j / steps);
      const k = rows.reduce((prev, curr) =>
        Math.abs(prev - y) < Math.abs(curr - y) ? prev : curr,
      );
      face.push(mean[i * n + k]);
    }
    stations.push({ low: floor + (low - 0.5) * step, high: floor + (high + 0.5) * step, face });
  }
  if (missing > best.length * 0.095) return;
  // A wraparound lamp can disappear around the quarter panel. Keep the
  // uninterrupted front-facing section rather than bridging a depth jump.
  // Require at least four fifths of the original span and re-centre the cut.
  let first = 0,
    last = stations.length;
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i];
    if (
      Math.abs(a.low - b.low) > 0.054 ||
      Math.abs(a.high - b.high) > 0.054 ||
      a.face.some((x, j) => Math.abs(x - b.face[j]) > 0.053)
    ) {
      if (i <= stations.length * 0.2) first = i;
      else if (i >= stations.length * 0.8) {
        last = i;
        break;
      } else return;
    }
  }
  if (last - first < stations.length * 0.8 || (last - first) * step < 0.073) return;
  const strip = stations.slice(first, last);
  if (Math.max(...strip.map((s) => s.high)) - Math.min(...strip.map((s) => s.low)) < 0.047) return;
  const smooth = strip.map((row, i) => {
    const prev = strip[Math.max(i - 1, 0)],
      next = strip[Math.min(i + 1, strip.length - 1)];
    const face = row.face.map((x, j) => {
      const across = (prev.face[j] + 2 * x + next.face[j]) / 4;
      const up = (row.face[Math.max(j - 1, 0)] + 2 * x + row.face[Math.min(j + 1, steps)]) / 4;
      return clamp((across + up) / 2, x - 0.003, x + 0.004);
    });
    return {
      low: (prev.low + 2 * row.low + next.low) / 4,
      high: (prev.high + 2 * row.high + next.high) / 4,
      face,
    };
  });
  const bottom = Math.min(...smooth.map((r) => r.low)),
    top = Math.max(...smooth.map((r) => r.high));
  const x = smooth[Math.floor(smooth.length / 2)].face[steps / 2],
    y = (bottom + top) / 2;
  const z = (base + start + (first + last - 1) / 2) * step,
    span = (last - first) * step;
  const at = (u: number) => {
    const j = clamp(u * smooth.length - 0.5, 0, smooth.length - 1);
    const a = smooth[Math.floor(j)],
      b = smooth[Math.ceil(j)];
    const f = j - Math.floor(j);
    return {
      low: mix(a.low, b.low, f),
      high: mix(a.high, b.high, f),
      depth(v: number) {
        const t = clamp(v, 0, 1) * steps,
          k = Math.floor(t),
          l = Math.ceil(t);
        return mix(mix(a.face[k], a.face[l], t - k), mix(b.face[k], b.face[l], t - k), f);
      },
    };
  };
  return {
    x,
    y,
    z,
    width: span,
    height: top - bottom,
    bottom,
    point(u: number, v: number, relief: number): P {
      const col = at(u);
      return [col.depth(v) - x + relief, mix(col.low, col.high, v) - y, (u - 0.5) * span];
    },
    inside(dx: number, dy: number, dz: number) {
      const u = dz / span + 0.5;
      if (u < 0.015 || u > 0.985) return false;
      const col = at(u),
        v = (dy + y - col.low) / (col.high - col.low);
      return v > 0.03 && v < 0.97 && Math.abs(dx + x - col.depth(v)) < 0.035;
    },
  };
}

// One scan per immutable lens assembly. Replacement geometries have
// distinct keys, so removing a bumper indicator invalidates its section.
export function measureLens(
  body: T.Group,
  id: string,
  kind: Direction,
  meshes: T.Mesh[],
): Contour | undefined {
  const info = dim.get(id);
  if (!info || !meshes.length) return;
  if (id === 'toyaris10' && kind === 'rear' && meshes.some((m) => m.name === 'taillight_aperture'))
    return yarisRearSeat;
  const cover = meshes.find((m) => m.name === 'glass_tail_cover');
  if (cover) meshes = [cover];
  const key = meshes[0].geometry;
  const tag = [id, kind, ...meshes.map((m) => m.geometry.uuid)].join('/');
  const entries = results.get(key) ?? new Map<string, Contour | null>();
  if (entries.has(tag)) return entries.get(tag) ?? undefined;
  // A dedicated symmetric cover can be sampled in a smaller window.
  // Avoid including nearby glass and reflectors in the edge estimates.
  if (cover && !key.boundingBox) key.computeBoundingBox();
  const box = cover && key.boundingBox;
  const step = box
    ? Math.max(0.0029, (box.max.y - box.min.y) / (n - 6), (box.max.z - 0.31) / (n - 6))
    : clamp(info.width * 0.0037, 0.0053, 0.0095);
  const samples = {
    step,
    base: (box ? 0.31 : info.width * 0.122) / step,
    floor: box ? box.min.y - step * 3 : info.waist * 0.215,
    left: new Float32Array(n * n),
    right: new Float32Array(n * n),
  };
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  // The Yaris reflector bowl sits behind a continuous polycarbonate cover.
  for (const m of meshes)
    if (m.visible && !(id === 'toyaris10' && m.name === 'headlight_reflector'))
      project(
        m,
        inverse,
        samples,
        kind === 'front' ? -1 : 1,
        info.length * 0.5 - Math.max(0.51, info.length * 0.174),
      );
  const shape = pair(
    samples,
    info.waist,
    info.width,
    kind === 'rear',
    id === 'volv240classic' && kind === 'rear' && meshes.length === 3,
  );
  if (entries.size >= 8) entries.clear();
  entries.set(tag, shape ?? null);
  results.set(key, entries);
  return shape;
}
