import * as T from 'three';

type Triplet = [number, number, number];
type Rim = { along: number; y: number }[];
type Cut = { low: Triplet; high: Triplet; part: string; rim?: Rim; rimAxis?: 0 | 2 };
type PointSource = T.BufferAttribute | T.InterleavedBufferAttribute;
type Edge = { a: number; b: number; t: number; position: Triplet };
type Section = { geometry: T.BufferGeometry | null; removed: number };
type Cache = { bounds: T.Box3; positions: PointSource; variants: Map<string, Section> };
const cache = new WeakMap<T.BufferGeometry, Map<string, Cache>>();

// A clip lives only as long as the imported source. The same shell can be
// displayed on multiple cars at once, including a stock copy beside a custom one.
function sectionCache(mesh: T.Mesh, worldToBody: T.Matrix4): Cache {
  const source = mesh.geometry;
  let byPose = cache.get(source);
  if (!byPose) {
    byPose = new Map();
    cache.set(source, byPose);
    const saved = byPose;
    const cleanup = () => {
      for (const info of saved.values())
        for (const result of info.variants.values()) result.geometry?.dispose();
      saved.clear();
      cache.delete(source);
      source.removeEventListener('dispose', cleanup);
    };
    source.addEventListener('dispose', cleanup);
  }
  const local = source.getAttribute('localCar');
  const pose = local ? null : worldToBody.clone().multiply(mesh.matrixWorld);
  const key = pose ? pose.elements.map((x) => x.toFixed(6)).join(',') : 'local';
  const saved = byPose.get(key);
  if (saved) return saved;
  const positions = local ?? source.getAttribute('position').clone().applyMatrix4(pose!);
  const bounds = new T.Box3();
  const point = new T.Vector3();
  for (let i = 0; i < positions.count; i++)
    bounds.expandByPoint(point.fromBufferAttribute(positions, i));
  const value = { positions, bounds, variants: new Map<string, Section>() };
  byPose.set(key, value);
  return value;
}

// Some imports store lower sills and bumper sections as trim. Reuse
// the car-space positions when measuring and cutting those pieces.
export function stockCoordinates(mesh: T.Mesh, worldToBody: T.Matrix4) {
  return sectionCache(mesh, worldToBody).positions;
}

// Split intersecting triangles against six planes. Fan triangulation keeps
// the portion outside each plane and passes only the inside on to the next.
// This also cuts a hole through a large face with no vertices in the opening.
export function clip(source: T.BufferGeometry, points: PointSource, cuts: Cut[]): Section {
  const count = points.count;
  const extra: Edge[] = [];
  const coord = (id: number, axis: number) =>
    id < count ? points.getComponent(id, axis) : extra[id - count].position[axis];
  let indices: ArrayLike<number> =
    source.index?.array ?? Uint32Array.from({ length: count }, (_, i) => i);
  let removed = 0;
  for (const { low, high, rim, rimAxis = 2 } of cuts) {
    // The curved upper plane ranges between its centre and both sides.
    // Bit 64 means the point falls in this band and needs a chord test.
    const heights = rim?.map((p) => p.y);
    const yMax = heights ? Math.max(...heights) : high[1],
      yMin = heights ? Math.min(...heights) : high[1];
    const codes = new Uint8Array(count + extra.length);
    for (let i = 0; i < codes.length; i++) {
      const x = coord(i, 0),
        y = coord(i, 1),
        z = coord(i, 2);
      codes[i] =
        (x < low[0] ? 1 : x > high[0] ? 2 : 0) |
        (y < low[1] ? 4 : y > yMax ? 8 : y > yMin ? 64 : 0) |
        (z < low[2] ? 16 : z > high[2] ? 32 : 0);
    }
    const next: number[] = [];
    function emit(poly: number[]) {
      for (let i = 2; i < poly.length; i++) next.push(poly[0], poly[i - 1], poly[i]);
    }
    function split(poly: number[], axis: number, boundary: number, sign: number, slope = 0) {
      const keep: number[] = [],
        pass: number[] = [];
      let prev = poly.at(-1)!;
      let d0 = (coord(prev, axis) - boundary - slope * coord(prev, rimAxis)) * sign;
      for (const id of poly) {
        const d1 = (coord(id, axis) - boundary - slope * coord(id, rimAxis)) * sign;
        if ((d0 < 0 && d1 > 0) || (d0 > 0 && d1 < 0)) {
          const t = d0 / (d0 - d1);
          let cutId = prev;
          if (t >= 1 - 1e-8) cutId = id;
          else if (t > 1e-8) {
            const position: Triplet = [0, 0, 0];
            for (let k = 0; k < 3; k++)
              position[k] = T.MathUtils.lerp(coord(prev, k), coord(id, k), t);
            position[axis] = boundary + slope * position[rimAxis];
            cutId = count + extra.length;
            extra.push({ a: prev, b: id, t, position });
          }
          keep.push(cutId);
          pass.push(cutId);
        }
        if (d1 <= 0) keep.push(id);
        if (d1 >= 0) pass.push(id);
        prev = id;
        d0 = d1;
      }
      return { keep, pass };
    }

    // Split long triangles at the section stations before cutting each
    // strip. Testing only the original three corners would miss the crown
    // entirely on a quad spanning the width of a car. Edge widths can
    // differ between the two arches and need not be uniformly spaced.
    function trimCrown(poly: number[], row: Rim) {
      const distances = poly.map((k) => coord(k, rimAxis));
      const left = Math.min(...distances),
        right = Math.max(...distances);
      let first = 0,
        last = row.length - 2;
      while (first < last && row[first + 1].along <= left) first++;
      while (last > first && row[last].along >= right) last--;
      let touched = false;
      for (let j = first; j <= last; j++) {
        const a = row[j],
          b = row[j + 1];
        const { keep, pass } =
          j === last ? { keep: poly, pass: [] } : split(poly, rimAxis, b.along, 1);
        poly = pass;
        if (keep.length < 3) continue;
        const slope = (b.y - a.y) / (b.along - a.along);
        const strip = split(keep, 1, a.y - slope * a.along, -1, slope);
        emit(strip.keep);
        if (strip.pass.length >= 3) touched = true;
      }
      return touched;
    }
    const before = removed;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      if (codes[a] & codes[b] & codes[c] & 63) {
        next.push(a, b, c);
        continue;
      }
      const planes = codes[a] | codes[b] | codes[c];
      if (!planes) {
        removed++;
        continue;
      }
      const begin = next.length,
        limit = extra.length;
      let inside = [a, b, c];
      for (let plane = 0; plane < 6 && inside.length >= 3; plane++) {
        if (!(planes & (1 << plane)) || (rim && plane === 3)) continue;
        const axis = plane >> 1,
          sign = plane % 2 ? -1 : 1;
        const boundary = sign > 0 ? low[axis] : high[axis];
        const { keep, pass } = split(inside, axis, boundary, sign);
        emit(keep);
        inside = pass;
      }
      if (inside.length >= 3 && (!rim || !(planes & 72) || trimCrown(inside, rim))) removed++;
      else {
        // The triangle's bounding box intersected a corner, but the
        // triangle itself missed. Do not leave unnecessary seam vertices.
        next.length = begin;
        extra.length = limit;
        next.push(a, b, c);
      }
    }
    if (removed !== before) indices = next;
    if (!indices.length) break;
  }
  if (removed === 0 || indices.length === 0) return { geometry: null, removed };
  // Index-only cuts leave the old extremities in the position attribute.
  // Bounds, deck and lamp probes can then snap to metal that is no longer
  // there. Compact all channels together after interpolating the clip tree.
  const remap = new Int32Array(count + extra.length).fill(-1);
  let used = 0;
  for (let j = 0; j < indices.length; j++) remap[indices[j]] = 0;
  for (let j = 0; j < remap.length; j++) if (remap[j] === 0) remap[j] = used++;
  const compact = used <= 65535 ? new Uint16Array(indices.length) : new Uint32Array(indices.length);
  for (let j = 0; j < compact.length; j++) compact[j] = remap[indices[j]];
  const geometry = new T.BufferGeometry();
  geometry.setIndex(new T.BufferAttribute(compact, 1));
  for (const [key, attr] of Object.entries(source.attributes)) {
    const stride = attr.itemSize;
    const values = new Float32Array((count + extra.length) * stride);
    if (attr instanceof T.BufferAttribute && attr.array instanceof Float32Array)
      values.set(attr.array);
    else
      for (let i = 0; i < count; i++)
        for (let k = 0; k < stride; k++) values[i * stride + k] = attr.getComponent(i, k);
    extra.forEach(({ a, b, t }, i) => {
      for (let k = 0; k < stride; k++)
        values[(i + count) * stride + k] = T.MathUtils.lerp(
          values[a * stride + k],
          values[b * stride + k],
          t,
        );
    });
    for (let i = 0; i < remap.length; i++) {
      const to = remap[i];
      if (to < 0 || to === i) continue;
      for (let k = 0; k < stride; k++) values[to * stride + k] = values[i * stride + k];
    }
    geometry.setAttribute(key, new T.BufferAttribute(values.slice(0, used * stride), stride));
  }
  geometry.userData.shared = source.userData.shared === true;
  return { geometry, removed };
}

// A detached bumper can retain its entire lamp and grille surround. Return
// a candidate so the fitter can validate the join before committing the trim.
export function bumperShoulder(body: T.Group, mesh: T.Mesh, y: number) {
  body.updateWorldMatrix(true, true);
  const { positions, variants } = sectionCache(mesh, body.matrixWorld.clone().invert());
  const key = 'shoulder:' + y;
  let candidate = variants.get(key);
  if (!candidate) {
    candidate = clip(mesh.geometry, positions, [
      { part: 'shoulder', low: [-Infinity, -Infinity, -Infinity], high: [Infinity, y, Infinity] },
    ]);
    remember(variants, key, candidate);
  }
  return candidate;
}

// Cut an opening in the housing's own rotated frame. Coordinates used to
// split edges are temporary. Interpolate the source's positions, UVs,
// paint and normal attributes, including any existing previous cuts.
export function recessLights(
  body: T.Group,
  frame: T.Matrix4,
  halfHeight: number,
  halfWidth: number,
) {
  body.updateWorldMatrix(true, true);
  const local = body.matrixWorld.clone().invert();
  const cut: Cut = {
    part: 'lamp',
    low: [-0.059, -halfHeight, -halfWidth],
    high: [0.009, halfHeight, halfWidth],
  };
  for (const side of [-1, 1]) {
    const transform = frame.clone().multiply(new T.Matrix4().makeScale(1, 1, side));
    const limit = new T.Box3(new T.Vector3(...cut.low), new T.Vector3(...cut.high)).applyMatrix4(
      transform.clone().invert(),
    );
    const key = 'lamp:' + JSON.stringify([transform.elements, cut.low]);
    body.traverseVisible((node) => {
      if (!(node instanceof T.Mesh) || !isStockSurface(node.name)) return;
      for (let par = node.parent; par && par !== body; par = par.parent)
        if (/^wheel_|^door_/.test(par.name)) return;
      const { positions, bounds, variants } = sectionCache(node, local);
      if (!bounds.intersectsBox(limit)) return;
      let result = variants.get(key);
      if (!result) {
        const tmp = new T.BufferAttribute(new Float32Array(positions.count * 3), 3);
        const pos = new T.Vector3();
        for (let i = 0; i < positions.count; i++) {
          pos.fromBufferAttribute(positions, i).applyMatrix4(transform);
          tmp.setXYZ(i, pos.x, pos.y, pos.z);
        }
        result = clip(node.geometry, tmp, [cut]);
        remember(variants, key, result);
      }
      if (!result.removed) return;
      if (result.geometry) node.geometry = result.geometry;
      else node.visible = false;
      node.userData = {
        ...node.userData,
        lightCuts: (node.userData.lightCuts ?? 0) + result.removed,
      };
    });
  }
}

function remember(variants: Map<string, Section>, key: string, result: Section) {
  if (variants.size >= 5) {
    const first = variants.keys().next().value!;
    variants.get(first)?.geometry?.dispose();
    variants.delete(first);
  }
  variants.set(key, result);
}

export class Replacement {
  readonly cuts: Cut[] = [];
  cut(part: string, a: Triplet, b: Triplet, rim?: Rim, rimAxis: 0 | 2 = 2) {
    this.cuts.push({
      part,
      rim,
      rimAxis,
      low: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
      high: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
    });
  }
  apply(body: T.Group) {
    if (!this.cuts.length) return;
    body.updateWorldMatrix(true, true);
    const local = body.matrixWorld.clone().invert();
    body.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh) || !mesh.visible || !isStockSurface(mesh.name)) return;
      // Leave the suspension, wheel hubs, lights and cockpit alone even
      // when a wheel or dashboard contains a trim mesh.
      for (let n = mesh.parent; n && n !== body; n = n.parent)
        if (/^wheel_|^door_/.test(n.name)) return;
      const { positions, bounds, variants } = sectionCache(mesh, local);
      const active = this.cuts.filter(
        ({ low, high, rim }) =>
          high[0] >= bounds.min.x &&
          low[0] <= bounds.max.x &&
          (rim ? rim.some((p) => p.y >= bounds.min.y) : high[1] >= bounds.min.y) &&
          low[1] <= bounds.max.y &&
          high[2] >= bounds.min.z &&
          low[2] <= bounds.max.z,
      );
      if (!active.length) return;
      const key = JSON.stringify(active);
      let result = variants.get(key);
      if (!result) {
        result = clip(mesh.geometry, positions, active);
        remember(variants, key, result);
      }
      if (!result.removed) return;
      if (result.geometry) mesh.geometry = result.geometry;
      else mesh.visible = false;
      mesh.userData = { ...mesh.userData, removedTriangles: result.removed };
    });
  }
}

export function isStockSurface(name: string) {
  return (
    /^(body|trim|lip|grill|chrome|metal|bumper|front_bumper|rear_bumper|front_lip|rear_diffuser|side_skirt)/i.test(
      name,
    ) && !/mirror|steering|handle|badge|window|roofrack/i.test(name)
  );
}
