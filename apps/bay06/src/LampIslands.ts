import * as T from 'three';
import dimensions from './FleetDimensions';
import { measureLens, type Contour } from './LensSurface';

const sizes = new Map(dimensions.map((d) => [d.id, d]));
type Island = { faces: number[]; bounds: T.Box3 };
type End = 'front' | 'rear';

// A material can hold nested front and rear skins. A geometrically symmetric
// pair that mixes an outer skin with an inner one must not be selected.
export function visibleSamples(
  meshes: T.Mesh[],
  source: T.Mesh,
  faces: number[],
  surface: Contour,
  end: End,
) {
  const hits = [0, 0];
  const x = end === 'front' ? -1 : 1;
  for (const side of [-1, 1])
    for (const u of [0.22, 0.5, 0.78])
      for (const v of [0.33, 0.67]) {
        const [, dy, dz] = surface.point(u, v, 0);
        const ray = new T.Raycaster(
          new T.Vector3(x * 6, surface.y + dy, side * (surface.z + dz)),
          new T.Vector3(-x, 0, 0),
        );
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit?.object === source && faces.includes(hit.faceIndex!)) hits[+(side > 0)]++;
      }
  return hits;
}

export function screenPair(body: T.Group, id: string, end: End, node: T.Mesh) {
  const info = sizes.get(id);
  if (!info || !node.visible || !/^trim_\d+$/.test(node.name)) return;
  const g = node.geometry;
  const position = g.attributes.position;
  if (!g.index || !position || position.count < 6 || position.count > 6000 || g.groups.length > 1)
    return;
  node.updateWorldMatrix(true, false);
  const local = body.matrixWorld.clone().invert().multiply(node.matrixWorld);
  const p = new T.Vector3(),
    left = new T.Box3(),
    right = new T.Box3();
  const sign = end === 'front' ? -1 : 1;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(local);
    const b = p.z > 0 ? left : right;
    p.x *= sign;
    p.z = Math.abs(p.z);
    if (
      p.x < info.length * 0.3 ||
      p.y < info.waist * 0.42 ||
      p.y > info.waist * 1.26 ||
      p.z < info.width * 0.128
    )
      return;
    b.expandByPoint(p);
  }
  if (
    left.isEmpty() ||
    right.isEmpty() ||
    left.max.distanceTo(right.max) > 0.024 ||
    left.min.distanceTo(right.min) > 0.024
  )
    return;
  const span = left.getSize(p);
  if (
    span.x > 0.6 ||
    span.y < 0.055 ||
    span.y > 0.34 ||
    span.z < 0.112 ||
    span.z > 0.6 ||
    left.max.x < info.length * 0.392 ||
    left.max.z < info.width * 0.297
  )
    return;
  const surface = measureLens(body, id, end, [node]);
  if (
    !surface ||
    surface.width < span.z * 0.86 ||
    surface.height < span.y * 0.73 ||
    Math.abs(surface.z - left.getCenter(new T.Vector3()).z) > 0.038
  )
    return;
  return surface;
}
// A shared material can include both pairs, indicators, panes and unrelated
// trim. Weld coincident positions at hard normal / UV seams, but never join
// merely adjacent pieces. Preserve the source triangle numbers throughout.
export function connected(source: T.BufferGeometry) {
  const indices = source.index!.array;
  const p = source.attributes.position;
  const parent = new Int32Array(p.count);
  const seen = new Map<string, number>();
  function root(i: number) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i) + '/' + p.getY(i) + '/' + p.getZ(i);
    parent[i] = seen.get(key) ?? i;
    if (parent[i] === i) seen.set(key, i);
  }
  for (let j = 0; j < indices.length; j += 3) {
    const a = root(indices[j]);
    parent[root(indices[j + 1])] = a;
    parent[root(indices[j + 2])] = a;
  }
  const components = new Map<number, Island>();
  const point = new T.Vector3();
  for (let j = 0; j < indices.length; j += 3) {
    const k = root(indices[j]);
    let part = components.get(k);
    if (!part) {
      part = { faces: [], bounds: new T.Box3() };
      components.set(k, part);
    }
    part.faces.push(j / 3);
    for (let i = j; i < j + 3; i++)
      part.bounds.expandByPoint(point.fromBufferAttribute(p, indices[i]));
  }
  return Array.from(components.values());
}

function sample(source: T.Mesh, faces: number[]) {
  const g = source.geometry;
  const indices = g.index!.array;
  const positions = g.attributes.position;
  const local: number[] = [],
    points: number[] = [];
  const used = new Map<number, number>();
  const ranges: number[] = [];
  for (const face of faces) {
    if (ranges.at(-1) === face) ranges[ranges.length - 1]++;
    else ranges.push(face, face + 1);
    for (let j = face * 3; j < face * 3 + 3; j++) {
      const idx = indices[j];
      if (!used.has(idx)) {
        used.set(idx, used.size);
        points.push(positions.getX(idx), positions.getY(idx), positions.getZ(idx));
      }
      local.push(used.get(idx)!);
    }
  }
  const geometry = new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(points, 3))
    .setIndex(local);
  const pair = new T.Mesh(geometry, source.material);
  pair.name = 'trim_0';
  pair.matrixAutoUpdate = false;
  pair.matrix.copy(source.matrixWorld);
  return { pair, ranges };
}

export function lampIslands(body: T.Group, id: string, mesh: T.Mesh, end: End) {
  const info = sizes.get(id);
  const g = mesh.geometry;
  const pairs = [];
  if (
    !info ||
    !mesh.visible ||
    !g.index ||
    !g.attributes.position ||
    g.attributes.position.count > 36000 ||
    g.groups.length > 1 ||
    !/^(trim|glass)_\d+$/.test(mesh.name)
  )
    return [];
  mesh.updateWorldMatrix(true, false);
  const local = body.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  if (!local.equals(new T.Matrix4())) return [];
  if (!g.boundingBox) g.computeBoundingBox();
  const box = g.boundingBox!;
  const first = info.length * 0.392;
  const side = info.width * 0.297;
  if ((end === 'front' ? -box.min.x : box.max.x) < first || box.max.z < side || box.min.z > -side)
    return [];
  const left: Island[] = [],
    right: Island[] = [];
  for (const island of connected(g)) {
    const { min, max } = island.bounds;
    const width = max.z - min.z,
      height = max.y - min.y;
    if (
      width < 0.112 ||
      width > 0.6 ||
      height < 0.055 ||
      height > 0.34 ||
      max.x - min.x > 0.6 ||
      min.y < info.waist * 0.42 ||
      max.y > info.waist * 1.26 ||
      (end === 'front' ? -max.x : min.x) < info.length * 0.3 ||
      (end === 'front' ? -min.x : max.x) < first ||
      min.z * max.z < 0 ||
      Math.max(Math.abs(min.z), Math.abs(max.z)) < side
    )
      continue;
    if (min.z > 0) left.push(island);
    else {
      [min.z, max.z] = [-max.z, -min.z];
      right.push(island);
    }
  }
  for (const a of left)
    for (const b of right) {
      if (
        a.bounds.min.distanceTo(b.bounds.min) > 0.018 ||
        a.bounds.max.distanceTo(b.bounds.max) > 0.018
      )
        continue;
      const faces = a.faces.concat(b.faces).sort((i, j) => i - j);
      const { pair, ranges } = sample(mesh, faces);
      const surface = screenPair(body, id, end, pair);
      if (!surface) continue;
      pairs.push({ surface, ranges, faces, bounds: a.bounds });
    }
  return pairs;
}
