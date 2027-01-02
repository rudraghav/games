import * as T from 'three';
import type { Contour } from './LensSurface';
import { cutLampWindow } from './LampAperture';
import { lensType, type Socket, type Mount } from './OpticsFit';
import fleet from './FleetDimensions';

export type Aperture = {
  inverse: T.Matrix4;
  width: number;
  height: number;
  round: boolean;
  contour?: Contour;
};
export function aperture(face: T.Group, width: number, height: number, round: boolean): Aperture {
  const holder = face.parent!;
  holder.updateMatrix();
  face.updateMatrix();
  return { inverse: holder.matrix.clone().multiply(face.matrix).invert(), width, height, round };
}

function inside(p: T.Vector3, { width: w, height: h, round, contour }: Aperture) {
  if (contour) return contour.inside(p.x, p.y, p.z);
  if (p.x < -0.078 || p.x > 0.056) return false;
  if (round) return p.y * p.y + p.z * p.z < (0.482 * Math.min(w, h)) ** 2;
  const bevel = Math.min(0.022, h * 0.21);
  const dx = Math.max(0, Math.abs(p.z) - w * 0.48 + bevel);
  const dy = Math.max(0, Math.abs(p.y) - h * 0.48 + bevel);
  return dx * dx + dy * dy < bevel * bevel;
}

// Fast path for whole triangles inside a single housing. Leave the
// shared GLB untouched when cutting the remaining perimeter faces.
export function replaceLens(node: T.Mesh, body: T.Group, opening: Aperture, back: T.Material) {
  const geom = node.geometry;
  const pos = geom.attributes.localCar ?? geom.attributes.position;
  if (!pos || pos.count === 0 || pos.count > 180000) return;
  node.updateWorldMatrix(true, false);
  const local = body.matrixWorld.clone().invert().multiply(node.matrixWorld);
  const p = new T.Vector3();
  const flags = new Int8Array(pos.count);
  let count = 0,
    near = 0;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    if (!geom.attributes.localCar) p.applyMatrix4(local);
    const sign = p.z < 0 ? -1 : 1;
    p.z = Math.abs(p.z);
    p.applyMatrix4(opening.inverse);
    if (inside(p, opening)) {
      flags[i] = sign;
      count++;
    }
    if (
      Math.abs(p.x) < 0.18 &&
      Math.abs(p.y) < opening.height * 0.88 &&
      Math.abs(p.z) < opening.width * 0.84
    )
      near++;
  }
  if (Array.isArray(node.material)) return;
  if (near === pos.count && count >= pos.count * 0.24) node.material = back;
  const idx = geom.index;
  const n = idx?.count ?? pos.count;
  if (n > 750000 || n % 3) return;
  const keep: number[] = [];
  for (let i = 0; i < n; i += 3) {
    const a = idx ? idx.getX(i) : i,
      b = idx ? idx.getX(i + 1) : i + 1,
      c = idx ? idx.getX(i + 2) : i + 2;
    if (!flags[a] || flags[a] !== flags[b] || flags[a] !== flags[c]) keep.push(a, b, c);
  }
  // Once the completely covered triangles are gone, clip any coarse
  // faces crossing the mouth. Fog lenses retain their own geometry rules.
  const crossing = () => {
    const kind = lensType(node.name);
    if (kind === 'front' || kind === 'rear') cutLampWindow(node, local, opening);
  };
  if (keep.length === n) return crossing();
  if (!keep.length) {
    node.visible = false;
    return;
  }
  node.geometry = geom.clone();
  node.geometry.userData = { ...geom.userData, shared: false };
  node.geometry.clearGroups();
  node.geometry.setIndex(keep);
  crossing();
}

// A swept source lens can be taller than it is wide. Maintain the actual
// aperture while designing the light pattern in its long-axis plane.
export function lensSize(socket: Socket) {
  const w = T.MathUtils.clamp(socket[3], 0.058, 0.68),
    h = T.MathUtils.clamp(socket[4], 0.051, 0.39);
  return { w: Math.max(w, h), h: Math.min(w, h), vertical: h > w };
}

// Several imported paint buffers contain disconnected mirror islands. Only
// detach complete components with a compact door-height silhouette beyond
// the car's measured width. A component that touches the door is retained.
const dimensions = new Map(fleet.map((car) => [car.id, car]));
type Packed = { index: number[]; anchor: Mount } | null;
const packed = new WeakMap<T.BufferGeometry, { id: string; parts: Packed }>();
function inspectMirror(node: T.Mesh, id: string, body: T.Group): Packed {
  const info = dimensions.get(id),
    g = node.geometry,
    idx = g.index;
  if (!info || !idx || idx.count > 700000 || g.groups.length > 1) return null;
  const attr = g.attributes.localCar ?? g.attributes.position;
  if (!attr || attr.count > 180000) return null;
  node.updateWorldMatrix(true, false);
  const local = body.matrixWorld.clone().invert().multiply(node.matrixWorld);
  const p = new T.Vector3(),
    tag = new Uint8Array(attr.count);
  let outer = 0;
  function read(i: number) {
    p.fromBufferAttribute(attr, i);
    if (!g.attributes.localCar) p.applyMatrix4(local);
    p.z = Math.abs(p.z);
  }
  for (let i = 0; i < attr.count; i++) {
    read(i);
    if (
      p.x < -0.28 * info.length ||
      p.x > 0.04 * info.length ||
      p.y < info.waist * 0.772 ||
      p.y > info.height * 0.89 ||
      p.z < info.width * 0.402
    )
      continue;
    tag[i] = 1;
    outer = Math.max(outer, p.z);
  }
  if (outer < info.width / 2 + 0.017) return null;
  const ids = new Int32Array(attr.count);
  for (let i = 0; i < ids.length; i++) ids[i] = i;
  function root(i: number) {
    while (ids[i] !== i) {
      ids[i] = ids[ids[i]];
      i = ids[i];
    }
    return i;
  }
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2);
    if (!tag[a] && !tag[b] && !tag[c]) continue;
    if (!tag[a] || !tag[b] || !tag[c]) {
      for (const k of [a, b, c]) if (tag[k]) tag[k] = 2;
    }
    const r = root(a);
    ids[root(b)] = r;
    ids[root(c)] = r;
  }
  const groups = new Map<number, T.Box3>(),
    blocked = new Set<number>();
  for (let i = 0; i < tag.length; i++)
    if (tag[i]) {
      const k = root(i);
      if (tag[i] === 2) blocked.add(k);
      if (!groups.has(k)) groups.set(k, new T.Box3());
      read(i);
      groups.get(k)!.expandByPoint(p);
    }
  const selected = new Set<number>(),
    bounds = new T.Box3();
  for (const [k, box] of groups) {
    const sz = box.getSize(new T.Vector3());
    if (
      blocked.has(k) ||
      box.max.z < info.width / 2 + 0.011 ||
      sz.x > 0.39 ||
      sz.y > 0.255 ||
      sz.z > 0.368 ||
      sz.length() < 0.026
    )
      continue;
    selected.add(k);
    bounds.union(box);
  }
  if (!selected.size || bounds.max.x - bounds.min.x > 0.47 || bounds.max.y - bounds.min.y > 0.3)
    return null;
  const keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3)
    if (!selected.has(root(idx.getX(i)))) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  return {
    index: keep,
    anchor: [
      (bounds.max.x + bounds.min.x) / 2 - 0.06,
      bounds.min.y + 0.007,
      Math.min(bounds.min.z, info.width * 0.465),
    ],
  };
}
export function replacePackedMirror(node: T.Mesh, id: string, body: T.Group, anchor: Mount) {
  if (
    !dimensions.has(id) ||
    !/^(body|trim|chrome)_/i.test(node.name) ||
    // Outboard handles on the sliding doors can project farther than a
    // mirror foot. Named handle groups never share the mirror casting.
    node.name === 'body_handles' ||
    node.name === 'trim_handles' ||
    node.name.startsWith('body_mirror')
  )
    return;
  const g = node.geometry;
  const known = packed.get(g);
  const result = known?.id === id ? known.parts : inspectMirror(node, id, body);
  if (g.userData.shared) packed.set(g, { id, parts: result });
  if (!result) return;
  if (node.name.startsWith('body')) {
    anchor[0] = result.anchor[0];
    anchor[1] = result.anchor[1];
    anchor[2] = result.anchor[2];
  }
  if (result.index.length === 0) {
    node.visible = false;
    return;
  }
  node.geometry = g.clone();
  node.geometry.userData = { ...g.userData, shared: false };
  node.geometry.clearGroups();
  node.geometry.setIndex(result.index);
}
