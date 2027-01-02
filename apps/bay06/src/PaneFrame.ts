import * as T from 'three';
import { panes, regions, type Pane } from './WindowFields';
import type { WindowLayout } from './WindowFit';
import { hasSurrounds } from './ReplacementGlass';

// Follow only free edges of an actual pane. Weld UV seams in vehicle metres.
// Reject open runs and branching edges rather than bridging them across paint.
function loops(geometry: T.BufferGeometry, zone: number) {
  const { windowUV: uv, localCar: points } = geometry.attributes;
  const idx = geometry.index;
  if (!uv || !points || !idx || points.count > 70000) return [];
  const weld = new Map<string, number>(),
    vertices: T.Vector3[] = [];
  const ids = new Int32Array(points.count).fill(-1);
  const vertex = (i: number) => {
    if (ids[i] >= 0) return ids[i];
    const p = new T.Vector3().fromBufferAttribute(points, i);
    const key = p
      .toArray()
      .map((n) => Math.round(n * 4000))
      .join(',');
    const found = weld.get(key);
    if (found !== undefined) return (ids[i] = found);
    const n = vertices.length;
    vertices.push(p);
    weld.set(key, n);
    return (ids[i] = n);
  };
  const edges = new Map<number, number>();
  const edge = (a: number, b: number) => {
    const key = Math.min(a, b) * points.count + Math.max(a, b);
    edges.set(key, (edges.get(key) ?? 0) + 1);
  };
  for (let k = 0; k < idx.count; k += 3) {
    const a = idx.getX(k),
      b = idx.getX(k + 1),
      c = idx.getX(k + 2);
    if (uv.getZ(a) !== zone + 1 || uv.getZ(b) !== zone + 1 || uv.getZ(c) !== zone + 1) continue;
    const i = vertex(a),
      j = vertex(b),
      l = vertex(c);
    if (i === j || j === l || l === i) continue;
    edge(i, j);
    edge(j, l);
    edge(l, i);
  }
  const links = vertices.map(() => [] as number[]);
  for (const [key, count] of edges) {
    if (count !== 1) continue;
    const a = Math.floor(key / points.count),
      b = key % points.count;
    links[a].push(b);
    links[b].push(a);
  }
  const seen = new Set<number>(),
    result: T.Vector3[][] = [];
  for (let start = 0; start < links.length; start++) {
    if (links[start].length !== 2 || seen.has(start)) continue;
    let i = start,
      previous = -1;
    const path: T.Vector3[] = [];
    while (!seen.has(i) && links[i].length === 2) {
      seen.add(i);
      path.push(vertices[i]);
      const next = links[i][0] === previous ? links[i][1] : links[i][0];
      previous = i;
      i = next;
    }
    if (i !== start || path.length < 3 || path.length > 900) continue;
    const size = new T.Box3().setFromPoints(path).getSize(new T.Vector3());
    const width = zone < 2 ? size.z : size.x;
    if (width < (zone < 2 ? 0.56 : 0.265) || size.y < 0.115 || size.y > 1.55 || width > 3.5)
      continue;
    // Two disjoint side windows must never get a connecting return.
    if (zone < 2 && !path.some((v) => v.z < -0.1)) continue;
    if (zone < 2 && !path.some((v) => v.z > 0.1)) continue;
    if (zone >= 2 && path.some((v) => (zone === 2 ? v.z : -v.z) < 0.23)) continue;
    const simple: T.Vector3[] = [];
    for (const v of path)
      if (!simple.length || simple[simple.length - 1].distanceTo(v) > 0.014) simple.push(v);
    if (simple.length > 2 && simple[0].distanceTo(simple[simple.length - 1]) < 0.014) simple.pop();
    if (simple.length >= 3) result.push(simple);
  }
  return result;
}

function swept(path: T.Vector3[], zone: number) {
  const n = path.length;
  const normal = new T.Vector3();
  const forward =
    zone < 2 ? new T.Vector3(zone ? 1 : -1, 0, 0) : new T.Vector3(0, 0, zone === 2 ? 1 : -1);
  for (let i = 0; i < n; i++) normal.add(path[i].clone().cross(path[(i + 1) % n]));
  if (normal.length() < 0.095) return;
  normal.normalize();
  if (normal.dot(forward) < 0) normal.negate();
  if (normal.dot(forward) < 0.24) return;
  const length = path.reduce((d, v, i) => d + v.distanceTo(path[(i + 1) % n]), 0);
  const span = new T.Box3().setFromPoints(path).getSize(new T.Vector3());
  if (length > 3.75 * span.length()) return;
  const coords: number[] = [],
    faces: number[] = [];
  // A shallow rolled lip has a wide contact patch at the pane edge and
  // a continuous specular line. Its inner half intersects the glass seat.
  const steps = 8;
  for (let i = 0; i < n; i++) {
    const a = path[(i + n - 1) % n],
      v = path[i],
      b = path[(i + 1) % n];
    const from = v.clone().sub(a).normalize(),
      to = b.clone().sub(v).normalize();
    if (from.dot(to) < -0.925) return;
    const cross = from.add(to).normalize().cross(normal);
    if (cross.length() < 0.7) return;
    cross.normalize();
    for (let j = 0; j < steps; j++) {
      const angle = (j * 2 * Math.PI) / steps;
      const p = v
        .clone()
        .addScaledVector(cross, 0.009 * Math.cos(angle))
        .addScaledVector(normal, 0.002 + 0.006 * Math.sin(angle));
      coords.push(p.x, p.y, p.z);
      const start = i * steps,
        next = ((i + 1) % n) * steps,
        k = (j + 1) % steps;
      faces.push(start + j, next + j, start + k, start + k, next + j, next + k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setAttribute('localCar', g.attributes.position.clone());
  g.setIndex(faces);
  g.computeVertexNormals();
  g.userData.shared = true;
  return g;
}

export function bindPaneFrames(scene: T.Group, layout: WindowLayout): readonly Pane[] {
  if (hasSurrounds(layout.id)) return layout.areas;
  const areas = new Set<Pane>();
  scene.updateMatrixWorld(true);
  for (const glass of layout.meshes) {
    if (
      !glass.parent ||
      !glass.visible ||
      glass.morphTargetInfluences ||
      glass instanceof T.SkinnedMesh
    )
      continue;
    const inverse = glass.matrixWorld.clone().invert();
    for (const area of layout.areas) {
      const zone = panes.indexOf(area);
      for (const loop of loops(glass.geometry, zone)) {
        const g = swept(loop, zone);
        if (!g) continue;
        g.applyMatrix4(inverse);
        const frame = new T.Mesh(g, glass.material);
        frame.name = 'trim_windowtrim_' + regions[zone] + '_' + glass.name;
        frame.position.copy(glass.position);
        frame.quaternion.copy(glass.quaternion);
        frame.scale.copy(glass.scale);
        frame.visible = false;
        glass.parent.add(frame);
        areas.add(area);
      }
    }
  }
  return [...areas];
}
