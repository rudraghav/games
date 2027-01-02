import * as T from 'three';
import { isStockSurface } from './Replace';
import type { Car } from './model';
import { rubberNode } from './TyreContact';

const corners = ['fl', 'fr', 'rl', 'rr'] as const;
export type Corner = (typeof corners)[number];
type Result = 'clear' | 'crossing' | 'unknown';
export type Clearance = Record<Corner, Result>;
export type TyreProbe = (car: Car, signal: AbortSignal) => Promise<Clearance>;
type Face = { box: T.Box3; triangle: T.Triangle };
type Tree = { box: T.Box3; children: Tree[]; leaf: Face[] };

// A small bounding tree for one wheel at a time. All coordinates are in the
// fitted body's frame. A box overlap never counts as contact on its own.
function branch(leaf: Face[]): Tree {
  const box = new T.Box3();
  for (const face of leaf) box.union(face.box);
  if (leaf.length <= 12) return { box, children: [], leaf };
  const d = box.getSize(new T.Vector3());
  const axis = d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z';
  const centre = (box.min[axis] + box.max[axis]) * 0.5;
  const left: Face[] = [],
    right: Face[] = [];
  for (const face of leaf) {
    const side = (face.box.min[axis] + face.box.max[axis]) * 0.5 < centre;
    (side ? left : right).push(face);
  }
  if (!left.length || !right.length) return { box, children: [], leaf };
  return { box, children: [branch(left), branch(right)], leaf: [] };
}

// Reject surfaces merely touching along an edge. For a true crossing
// both triangles must straddle each other's planes. Evaluate the signed
// distance at the corners, then intersect each spanning edge.
function detector() {
  const p = new T.Plane(),
    q = new T.Plane(),
    line = new T.Vector3();
  const epsilon = 0.00001;
  // Both plane cuts are collinear. Only overlapping open intervals on
  // that line constitute a crossing. Endpoints alone are a touch.
  const first = new T.Vector2(),
    second = new T.Vector2();
  function interval(t: T.Triangle, plane: T.Plane, out: T.Vector2) {
    const a = plane.distanceToPoint(t.a),
      b = plane.distanceToPoint(t.b),
      c = plane.distanceToPoint(t.c);
    if (Math.min(a, b, c) >= -epsilon || Math.max(a, b, c) <= epsilon) return false;
    out.set(Infinity, -Infinity);
    function edge(start: T.Vector3, end: T.Vector3, u: number, v: number) {
      if (u * v > 0 || Math.abs(u - v) < 1e-12) return;
      const value = T.MathUtils.lerp(start.dot(line), end.dot(line), u / (u - v));
      out.x = Math.min(out.x, value);
      out.y = Math.max(out.y, value);
    }
    edge(t.a, t.b, a, b);
    edge(t.b, t.c, b, c);
    edge(t.c, t.a, c, a);
    return true;
  }
  function contact(s: T.Triangle, t: T.Triangle) {
    s.getPlane(q);
    t.getPlane(p);
    line.crossVectors(q.normal, p.normal).normalize();
    return (
      interval(s, p, first) &&
      interval(t, q, second) &&
      Math.min(first.y, second.y) - Math.max(first.x, second.x) > epsilon
    );
  }
  return function hit(tree: Tree, t: T.Triangle, box: T.Box3): boolean {
    if (!tree.box.intersectsBox(box)) return false;
    for (const child of tree.children) if (hit(child, t, box)) return true;
    for (const face of tree.leaf)
      if (face.box.intersectsBox(box) && contact(face.triangle, t)) return true;
    return false;
  };
}

function scan(
  mesh: T.Mesh,
  inverse: T.Matrix4,
  test: (t: T.Triangle, box: T.Box3) => boolean,
  region?: T.Box3,
) {
  const g = mesh.geometry,
    attr = g.attributes.position,
    ix = g.index;
  if (!attr) return false;
  const start = g.drawRange.start,
    end = Math.min(ix?.count ?? attr.count, start + g.drawRange.count);
  const base = new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
  const transform = base.clone(),
    instance = new T.Matrix4();
  const tri = new T.Triangle(),
    box = new T.Box3();
  if (!g.boundingBox) g.computeBoundingBox();
  for (let j = 0; j < (mesh instanceof T.InstancedMesh ? mesh.count : 1); j++) {
    if (mesh instanceof T.InstancedMesh) {
      mesh.getMatrixAt(j, instance);
      transform.multiplyMatrices(base, instance);
    }
    if (region && !box.copy(g.boundingBox!).applyMatrix4(transform).intersectsBox(region)) continue;
    for (let i = start; i + 2 < end; i += 3) {
      tri.setFromAttributeAndIndices(
        attr,
        ix ? ix.getX(i) : i,
        ix ? ix.getX(i + 1) : i + 1,
        ix ? ix.getX(i + 2) : i + 2,
      );
      tri.a.applyMatrix4(transform);
      tri.b.applyMatrix4(transform);
      tri.c.applyMatrix4(transform);
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      if (region && !box.intersectsBox(region)) continue;
      if (test(tri, box)) return true;
    }
  }
  return false;
}

function corner(wheel: T.Object3D | undefined, shell: T.Mesh[], inverse: T.Matrix4): Result {
  if (!wheel?.visible || !shell.length) return 'unknown';
  const rubber: Face[] = [];
  for (const child of wheel.children) {
    if (!(child instanceof T.Mesh) || !rubberNode(child)) continue;
    const overflow = scan(child, inverse, (t, box) => {
      if (rubber.length >= 120000) return true;
      if (t.getArea() > 1e-11) rubber.push({ triangle: t.clone(), box: box.clone() });
      return false;
    });
    if (overflow) return 'unknown';
  }
  if (!rubber.length) return 'unknown';
  const tree = branch(rubber),
    hit = detector();
  for (const panel of shell)
    if (scan(panel, inverse, (t, box) => hit(tree, t, box), tree.box)) return 'crossing';
  return 'clear';
}

export async function inspectTyres(body: T.Group, signal: AbortSignal): Promise<Clearance> {
  signal.throwIfAborted();
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const shell: T.Mesh[] = [];
  body.traverseVisible((node) => {
    if (!(node instanceof T.Mesh)) return;
    if (node.name.startsWith('trim_tyre_connector')) return;
    if (
      !isStockSurface(node.name) &&
      !Array.isArray(node.userData.partRanges) &&
      node.userData.tab !== 'Body'
    )
      return;
    for (let parent = node.parent; parent; parent = parent.parent)
      if (/^wheel_[fr][lr]$/.test(parent.name)) return;
    shell.push(node);
  });
  const result = {} as Clearance;
  for (const id of corners) {
    // Let steering, undo and navigation cancel the pending inspection.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    result[id] = corner(body.getObjectByName('wheel_' + id), shell, inverse);
  }
  return result;
}
