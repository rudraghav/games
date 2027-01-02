import * as T from 'three';
import { panes, regions, type Pane } from './WindowFields';
import type { WindowLayout } from './WindowFit';
import { hasSurrounds } from './ReplacementGlass';

// Follow only free edges of an actual pane. Weld UV seams in vehicle metres.
// Reject open runs and branching edges rather than bridging them across paint.
function loops(geometry: T.BufferGeometry, zone: number, skin?: 'outside' | 'face') {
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
  // Solid panes have no free edges, and duplicated opposite faces can
  // cover every edge twice. Separate the exterior by projected winding
  // only when both skins have matching area and a plausible separation.
  const outward =
    zone < 2 ? new T.Vector3(zone ? 1 : -1, 0.8, 0) : new T.Vector3(0, 0.24, zone === 2 ? 1 : -1);
  outward.normalize();
  const u = new T.Vector3(),
    v = new T.Vector3();
  const selected: number[] = [];
  let front = 0,
    back = 0,
    frontDepth = 0,
    backDepth = 0;
  for (let k = 0; k < idx.count; k += 3) {
    const a = idx.getX(k),
      b = idx.getX(k + 1),
      c = idx.getX(k + 2);
    if (uv.getZ(a) !== zone + 1 || uv.getZ(b) !== zone + 1 || uv.getZ(c) !== zone + 1) continue;
    const i = vertex(a),
      j = vertex(b),
      l = vertex(c);
    if (i === j || j === l || l === i) continue;
    if (skin) {
      u.subVectors(vertices[j], vertices[i]);
      v.subVectors(vertices[l], vertices[i]);
      const projected = u.cross(v).dot(outward);
      if (Math.abs(projected) < 1e-12) continue;
      const depth =
        (vertices[i].dot(outward) + vertices[j].dot(outward) + vertices[l].dot(outward)) / 3;
      if (projected > 0) {
        front += projected;
        frontDepth += projected * depth;
      } else {
        back -= projected;
        backDepth -= projected * depth;
      }
      // A rounded glass return can double back on the exterior and
      // branch at the rim. A second pass excludes edge-on returns.
      if (skin === 'face' && Math.abs(projected) < 0.28 * u.length()) continue;
      selected.push(i, j, l, projected);
      continue;
    }
    edge(i, j);
    edge(j, l);
    edge(l, i);
  }
  if (skin) {
    const area = (front + back) / 2;
    if (area < 0.095 || Math.abs(front - back) > area * 0.01) return [];
    const thickness = frontDepth / front - backDepth / back;
    if (Math.abs(thickness) > 0.066) return [];
    let covered = 0;
    for (let k = 0; k < selected.length; k += 4) {
      const side = selected[k + 3];
      if (thickness < -0.0001 ? side > 0 : side < 0) continue;
      covered += Math.abs(side);
      const a = selected[k],
        b = selected[k + 1],
        c = selected[k + 2];
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
    if (covered < 0.975 * area) return [];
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
  const rims = panes.map(() => [] as T.Box3[]);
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
      let outlines: T.BufferGeometry[] = [];
      for (const skin of [undefined, 'outside', 'face'] as const) {
        outlines = loops(glass.geometry, zone, skin).flatMap((loop) => swept(loop, zone) ?? []);
        if (outlines.length) break;
      }
      for (const g of outlines) {
        // Some exports repeat a pane at a tint or coating boundary.
        // Avoid duplicate strips and visible depth fighting on that edge.
        const box = new T.Box3().setFromBufferAttribute(g.attributes.localCar as T.BufferAttribute);
        if (
          rims[zone].some(
            (old) => old.min.distanceTo(box.min) < 0.035 && old.max.distanceTo(box.max) < 0.035,
          )
        ) {
          g.dispose();
          continue;
        }
        rims[zone].push(box);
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
