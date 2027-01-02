import * as T from 'three';
import { fillLensTriangle, lensDistances } from './OpticalField';

export type ProjectorProfile = {
  lens: string;
  vertices: number;
  indices: number;
  axis: number[];
  seats: number[][];
};
export const steps = 32;

// Work in the outer lamp's own tangent frame. Mirror coordinates before projection
// so the two lamps share a layout, but sample both actual surfaces independently.
export function lampFrame(geometry: T.BufferGeometry, axis: number[]) {
  const d = new T.Vector3().fromArray(axis).normalize();
  const u = new T.Vector3().crossVectors(d, new T.Vector3(0, -1, 0)).normalize();
  const v = new T.Vector3().crossVectors(d, u).normalize();
  const panels: T.Vector3[][] = [[], []];
  const {
    index,
    attributes: { position },
  } = geometry;
  if (!index || index.count % 3 || !position) return;
  for (let i = 0; i < index.count; i += 3) {
    const tri = [0, 1, 2].map((k) =>
      new T.Vector3().fromBufferAttribute(position, index.getX(i + k)),
    );
    const side = tri[0].z > 0 ? 1 : -1;
    for (const p of tri) {
      if (!(p.z * side > 0.13)) return;
      p.z *= side;
      panels[+(side > 0)].push(new T.Vector3(p.dot(u), p.dot(v), p.dot(d)));
    }
  }
  // Interpolate the nearest visible skin. A ray through a rolled edge or the
  // back of a closed headlamp can meet two or more triangles.
  function project(x: number, y: number, side: number) {
    const ps = panels[+(side > 0)];
    let depth = -Infinity;
    for (let i = 0; i < ps.length; i += 3) {
      const a = ps[i],
        b = ps[i + 1],
        c = ps[i + 2];
      const bx = b.x - a.x,
        by = b.y - a.y,
        cx = c.x - a.x,
        cy = c.y - a.y;
      const det = bx * cy - by * cx;
      if (Math.abs(det) < 1e-12) continue;
      const rb = ((x - a.x) * cy - (y - a.y) * cx) / det,
        rc = ((y - a.y) * bx - (x - a.x) * by) / det;
      if (rb < -1e-6 || rc < -1e-6 || rb + rc > 1.000001) continue;
      depth = Math.max(depth, a.z + rb * (b.z - a.z) + rc * (c.z - a.z));
    }
    if (!Number.isFinite(depth)) return;
    const point = u.clone().multiplyScalar(x).addScaledVector(v, y).addScaledVector(d, depth);
    point.z *= side;
    return point;
  }
  return { panels, project, d, u, v };
}
type Frame = NonNullable<ReturnType<typeof lampFrame>>;
export function projectorSeat(frame: Frame, [x, y, r]: number[], side: number) {
  if (!(r >= 0.013 && r <= 0.05)) return;
  const centre = frame.project(x, y, side);
  if (!centre) return;
  const aim = frame.d.clone();
  aim.z *= side;
  const rings: T.Vector3[][] = [];
  for (const f of [0.25, 0.5, 0.75, 1]) {
    const ring: T.Vector3[] = [];
    for (let k = 0; k < steps; k++) {
      const a = (k * 2 * Math.PI) / steps;
      const p = frame.project(x + r * f * Math.cos(a), y + r * f * Math.sin(a), side);
      if (!p || p.distanceTo(rings.at(-1)?.[k] ?? centre) > r * 0.39) return;
      ring.push(p);
    }
    if (ring.some((p, i) => p.distanceTo(ring[(i + 1) % steps]) > r * f * 0.32)) return;
    rings.push(ring);
  }
  return { side, centre, aim, rings, r };
}
export type ProjectorSeat = NonNullable<ReturnType<typeof projectorSeat>>;
const fitted = new WeakMap<T.BufferGeometry, Map<ProjectorProfile, ProjectorSeat[]>>();
export function projectors(geometry: T.BufferGeometry, spec: ProjectorProfile) {
  if (
    geometry.index?.count !== spec.indices ||
    geometry.attributes.position?.count !== spec.vertices
  )
    return;
  const prior = fitted.get(geometry)?.get(spec);
  if (prior) return prior;
  const frame = lampFrame(geometry, spec.axis);
  if (!frame) return;
  const seats: ProjectorSeat[] = [];
  for (const coords of spec.seats)
    for (const side of [-1, 1]) {
      const seat = projectorSeat(frame, coords, side);
      if (!seat) return;
      seats.push(seat);
    }
  if (!seats.length) return;
  if (!fitted.has(geometry)) fitted.set(geometry, new Map());
  fitted.get(geometry)!.set(spec, seats);
  return seats;
}

export function lampMask(frame: Frame) {
  const { min, max } = new T.Box3().setFromPoints(frame.panels.flat());
  const w = Math.ceil((max.x - min.x) * 750) + 4,
    h = Math.ceil((max.y - min.y) * 750) + 4;
  if (w > 660 || h > 326 || w < 40 || h < 24) return;
  // Only accept pixels covered by the union of the triangles on BOTH sides.
  const masks = frame.panels.map((points) => {
    const field = new Float32Array(w * h);
    const xy = (p: T.Vector3): [number, number] => [
      1.5 + 750 * (p.x - min.x),
      1.5 + 750 * (p.y - min.y),
    ];
    for (let i = 0; i < points.length; i += 3)
      fillLensTriangle(field, 0, w, ...xy(points[i]), ...xy(points[i + 1]), ...xy(points[i + 2]));
    return field;
  });
  const field = masks[0];
  for (let i = 0; i < field.length; i++) if (!masks[1][i]) field[i] = 0;
  const data = new Uint8Array(w * h * 2);
  lensDistances(field, data, 0, w, h, 4 / 3, 4 / 3);

  return { data, field, min, w, h };
}
