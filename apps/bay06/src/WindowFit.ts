import * as T from 'three';
import type { Vehicle } from './model';
import { panes, type Pane } from './WindowFields';
import { fitDoorLines } from './DoorFit';
import { smoothPane } from './WindowNormals';
import { supraScreen } from './SupraGlass';

export const glazed = (key: string) =>
  key !== 'glass_covers' && /^(glass|window(?:$|\.))/i.test(key);
type Piece = {
  vertices: number[];
  box: T.Box3;
  normal: T.Vector3;
  signed: T.Vector3;
  area: number;
  mesh: T.Mesh<T.BufferGeometry>;
};

// A material may cover the entire greenhouse, a single quarter light,
// or both the windows and the lamp covers. Weld only for measuring the
// islands. The model's vertex order, face indices and seams stay intact.
function islands(mesh: T.Mesh<T.BufferGeometry>) {
  const pos = mesh.geometry.attributes.localCar;
  if (!pos) return [];
  const index = mesh.geometry.index;
  const parents = new Int32Array(pos.count).fill(-1);
  function find(i: number) {
    while (i !== parents[i]) i = parents[i] = parents[parents[i]];
    return i;
  }
  // Quantisation on imported panes can leave small gaps across UV seams.
  const corners = new Map<number, number>();
  const v = new T.Vector3();
  function vertex(i: number) {
    if (parents[i] !== -1) return;
    v.fromBufferAttribute(pos, i);
    const key =
      (Math.round(v.x * 2500) * 65536 + Math.round(v.y * 2500)) * 65536 + Math.round(v.z * 2500);
    parents[i] = corners.get(key) ?? i;
    corners.set(key, i);
  }
  const count = index?.count ?? pos.count;
  const get = (i: number) => (index ? index.getX(i) : i);
  for (let i = 0; i < count; i += 3) {
    const a = get(i),
      b = get(i + 1),
      c = get(i + 2);
    vertex(a);
    vertex(b);
    vertex(c);
    const root = find(a);
    parents[find(b)] = root;
    parents[find(c)] = root;
  }
  const groups = new Map<number, Piece>();
  for (let i = 0; i < pos.count; i++) {
    if (parents[i] === -1) continue;
    const key = find(i);
    let g = groups.get(key);
    if (!g)
      groups.set(
        key,
        (g = {
          mesh,
          vertices: [],
          box: new T.Box3(),
          area: 0,
          normal: new T.Vector3(),
          signed: new T.Vector3(),
        }),
      );
    g.vertices.push(i);
    g.box.expandByPoint(v.fromBufferAttribute(pos, i));
  }
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone();
  for (let i = 0; i < count; i += 3) {
    const g = groups.get(find(get(i)))!;
    a.fromBufferAttribute(pos, get(i));
    b.fromBufferAttribute(pos, get(i + 1)).sub(a);
    c.fromBufferAttribute(pos, get(i + 2)).sub(a);
    b.cross(c);
    g.area += 0.5 * b.length();
    g.signed.add(b);
    g.normal.x += Math.abs(b.x);
    g.normal.y += Math.abs(b.y);
    g.normal.z += Math.abs(b.z);
  }
  return [...groups.values()].filter((g) => g.area > 0.001);
}

type Placement = { piece: Piece; zone: number };
// Only reviewed closed shells with three separate panes down each side.
// Other three-pane vehicles include two-door coupes and sliding doors.
function doorRails(parts: Placement[], info: Vehicle, source: T.Group) {
  // The Tucson and Countryman's rear pulls sit further back over the arch.
  // Bring the lower return forward to keep the curve on the outer skin.
  const pulls: Record<string, [handle: string, glass: string, clearance: number]> = {
    dacduster: ['trim_32', 'glass_34', 0.089],
    hyutucson: ['chrome_37', 'glass_48', 0.254],
    mincountryman: ['chrome_40', 'glass_42', 0.254],
    lada2111standard: ['trim_6', 'glass_recovered', 0.089],
    volv240classic: ['trim_0', 'glass_recovered', 0.089],
    volkpassatb3: ['trim_9', 'glass_recovered', 0.089],
  };
  if (!Object.hasOwn(pulls, info.id)) return;
  const [name, glass, clearance] = pulls[info.id];
  const handle = source.getObjectByName(name),
    axle = source.getObjectByName('wheel_rl');
  if (!(handle instanceof T.Mesh) || !axle) return;
  const rails = [2, 3].map((zone) =>
    parts
      .filter((p) => p.zone === zone && p.piece.mesh.name === glass)
      .map(({ piece }) => piece.box)
      .sort((a, b) => a.min.x - b.min.x),
  );
  const [visible, opposite] = rails;
  if (visible.length !== 3 || opposite.length !== 3) return;
  for (const [i, box] of visible.entries()) {
    const other = opposite[i];
    if (
      box.max.x - box.min.x < 0.28 ||
      box.max.y - box.min.y < 0.18 ||
      Math.abs(box.min.x - other.min.x) > 0.035 ||
      Math.abs(box.max.x - other.max.x) > 0.035 ||
      Math.abs(box.min.y - other.min.y) > 0.025
    )
      return;
  }
  const [front, rear, quarter] = visible;
  // Some handles project past the dividing pillar. Leave a return behind
  // the actual pull and bend the lower rear edge around the wheel opening.
  const pos = handle.geometry.attributes.position,
    v = new T.Vector3();
  const last = [-Infinity, -Infinity];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(handle.matrixWorld);
    if (Math.abs(v.z) < info.width * 0.407 || v.y < front.min.y - 0.21 || v.y > front.min.y - 0.035)
      continue;
    for (const [j, pane] of [front, rear].entries()) {
      if (Math.abs(v.x - pane.max.x) < 0.29) last[j] = Math.max(last[j], v.x);
    }
  }
  if (!last.every(Number.isFinite)) return;
  const from = front.min.x - 0.058,
    divider = Math.max(last[0] + 0.052, (front.max.x + rear.min.x) / 2);
  const end = Math.max(last[1] + 0.064, (rear.max.x + quarter.min.x) / 2 + 0.07);
  if (divider - from < 0.65 || end - divider < 0.65) return;
  return {
    single: false,
    doors: new T.Vector4(from, divider, end, info.arch + 0.047),
    returnX: Math.min(end, axle.position.x - info.arch - clearance),
    belt: new T.Vector4(
      front.min.y - 0.014,
      quarter.min.y - 0.014,
      quarter.max.x,
      info.width * 0.348,
    ),
  };
}
export type WindowLayout = {
  id: string;
  rails?: ReturnType<typeof doorRails>;
  areas: readonly Pane[];
  frameAreas: readonly Pane[];
  bounds: readonly T.Vector4[];
  meshes: T.Mesh<T.BufferGeometry>[];
  inward: ReadonlySet<string>;
};
const measurements = new WeakMap<T.Group, WindowLayout>();

// Centred UVs viewed from outside. The front and back use opposite rake
// corrections even when a truck cab sits entirely ahead of the midpoint.
function project(v: T.Vector3, zone: number, p: T.Vector2) {
  if (zone < 2) return p.set(v.z * (zone ? -1 : 1), v.y + v.x * (zone ? -0.78 : 0.78));
  return p.set(v.x * (zone === 2 ? 1 : -1), v.y);
}
function eligible(piece: Piece, info: Vehicle) {
  const size = piece.box.getSize(new T.Vector3());
  const centre = piece.box.getCenter(new T.Vector3());
  const facing = piece.normal.clone().multiplyScalar(0.5 / piece.area);
  if (centre.y < info.height * 0.46 || size.y < 0.068 || piece.area < 0.012) return;
  // Exclude headlamp and tail-lamp glass near the ends and the low
  // outboard lenses which share the 458's windscreen material.
  if (Math.abs(centre.x) > info.length * 0.472 || Math.abs(centre.z) > info.width * 0.56) return;
  const flank = piece.box.min.z > info.width * 0.115 || piece.box.max.z < -info.width * 0.115;
  if (
    flank &&
    facing.z > 0.42 &&
    size.x > 0.085 &&
    Math.abs(centre.x) < info.length * 0.442 &&
    (size.z < size.x * 1.2 || facing.z > 0.75) &&
    (centre.y > info.height * 0.56 || size.x > 0.75)
  )
    return centre.z > 0 ? 'left' : 'right';
  // Keep windscreens that wrap round an open cockpit together. Do not
  // let a panoramic roof stretch the front or rear graphic.
  if (flank && (size.z < info.width * 0.21 || Math.abs(centre.z) > info.width * 0.32)) return;
  if (facing.x < 0.16 || size.z < 0.18 || facing.z > 0.67 || Math.abs(centre.z) > info.width * 0.41)
    return;
  return centre.x;
}

export function fitWindows(source: T.Group, info: Vehicle): WindowLayout {
  const cached = measurements.get(source);
  if (cached) return cached;
  const meshes: T.Mesh<T.BufferGeometry>[] = [];
  const parts: Placement[] = [];
  const panesByMesh = new Map<
    T.Mesh,
    { area: number; exterior: number; projected: number; visible: number; height: number }
  >();
  const ends: { piece: Piece; x: number }[] = [];
  const lateral = new T.Box3();
  source.traverse((o) => {
    if (!(o instanceof T.Mesh) || !glazed(o.name) || !o.geometry.attributes.localCar) return;
    meshes.push(o);
    if (o.name === 'glass_partition') return;
    const pieces = islands(o);
    panesByMesh.set(o, {
      area: pieces.reduce((sum, p) => sum + p.area, 0),
      exterior: 0,
      projected: 0,
      visible: 0,
      height: 0,
    });
    for (const piece of pieces) {
      const side = eligible(piece, info);
      if (side === undefined) continue;
      if (typeof side === 'string') {
        parts.push({ piece, zone: side === 'left' ? 2 : 3 });
        lateral.union(piece.box);
      } else ends.push({ piece, x: side });
    }
  });
  const centre = lateral.isEmpty() ? info.length * 0.055 : lateral.getCenter(new T.Vector3()).x;
  // Split by the actual cab, including both ends of a cab-over truck.
  for (const { piece, x } of ends) {
    const rear =
      piece.mesh.name === 'glass_back' ||
      piece.mesh.name === 'glass_rear' ||
      (piece.mesh.name !== 'glass_front' && x > centre);
    parts.push({ piece, zone: rear ? 1 : 0 });
  }
  const v = new T.Vector3(),
    p = new T.Vector2();
  const boxes = panes.map(() => new T.Box2());
  for (const { piece, zone } of parts) {
    // Use the cab-relative outward direction. Include the upward component
    // for raked screens. Opposing faces in a closed shell cancel out.
    const score = panesByMesh.get(piece.mesh)!;
    const axis = zone < 2 ? 'x' : 'z';
    const sign = zone === 0 || zone === 3 ? -1 : 1;
    score.visible += piece.area;
    score.height = Math.max(score.height, piece.box.max.y - piece.box.min.y);
    score.exterior += sign * piece.signed[axis] + (zone < 2 ? piece.signed.y : 0);
    score.projected += piece.normal[axis] + (zone < 2 ? piece.normal.y : 0);
    const pos = piece.mesh.geometry.attributes.localCar;
    for (const i of piece.vertices)
      boxes[zone].expandByPoint(project(v.fromBufferAttribute(pos, i), zone, p));
  }
  const bounds = boxes.map((box, zone) => {
    const size = box.getSize(new T.Vector2()),
      origin = box.getCenter(new T.Vector2());
    if (size.x < (zone < 2 ? 0.3 : 0.22) || size.y < 0.085) return new T.Vector4(0, 0, 0, 0);
    return new T.Vector4(origin.x, origin.y, 1 / size.x, 1 / size.y);
  });
  for (const mesh of meshes) {
    const g = mesh.geometry;
    g.setAttribute(
      'windowUV',
      new T.BufferAttribute(new Float32Array(3 * g.attributes.localCar.count), 3),
    );
  }
  for (const { piece, zone } of parts) {
    const { localCar, windowUV } = piece.mesh.geometry.attributes;
    const box = bounds[zone];
    if (!box.z) continue;
    if (!(
      info.id === 'toyogrsupraa90' &&
      zone === 0 &&
      supraScreen(piece.mesh.geometry, piece.vertices)
    ))
      smoothPane(piece.mesh.geometry, piece.vertices);
    for (const i of piece.vertices) {
      project(v.fromBufferAttribute(localCar, i), zone, p);
      windowUV.setXYZ(i, (p.x - box.x) * box.z, (p.y - box.y) * box.w, zone + 1);
    }
  }
  // A mesh can share lamp covers or internal partitions. Flip the material
  // only for near-unanimous, predominantly window geometry. Never reorder
  // triangles used by saved prints or render both sides of tinted glass.
  const inward = new Set<string>();
  for (const [mesh, score] of panesByMesh) {
    // The renderer already reverses front-face winding under a reflection.
    const parity = mesh.matrixWorld.determinant() < 0 ? -1 : 1;
    if (
      score.height >= 0.18 &&
      score.visible >= 0.2 &&
      score.visible >= 0.95 * score.area &&
      parity * score.exterior < -0.94 * score.projected
    )
      inward.add(mesh.name);
  }
  const layout = {
    id: info.id,
    rails: doorRails(parts, info, source) ?? fitDoorLines(parts, info, source),
    inward,
    areas: panes.filter((_, i) => bounds[i].z > 0),
    frameAreas: [],
    bounds,
    meshes,
  };
  measurements.set(source, layout);
  return layout;
}
