import * as T from 'three';
import { glazed, fitWindows } from './WindowFit';
import { panes } from './WindowFields';
import type { Vehicle, Layer } from './model';

export type Stamp = Pick<Layer, 'surface' | 'x' | 'y'>;
const bound = (value: number, limit: number) => T.MathUtils.clamp(Math.round(value), -limit, limit);

// Same normalised triplet as the decal shader, including distance from
// each pane's own edges. Zone zero is deliberately not printable.
export function glassStamp({ x, y, z }: T.Vector3): Stamp | undefined {
  const surface = panes[Math.round(z) - 1];
  if (!surface || Math.max(Math.abs(x), Math.abs(y)) >= 0.498) return;
  return { surface, x: bound(256 * x, 110), y: bound((8 + 1024 * y) / 5, 80) };
}

// Invert the body wrap atlas in Finish at the stock hit point.
export function stampPoint(point: T.Vector3, info: Vehicle, layer: Layer): Stamp {
  const { x, y, z } = point;
  const a = x / info.length,
    b = y / info.height,
    c = z / info.width;
  if (Math.abs(c) < 0.409 && b > 0.41)
    return { surface: 'Top', x: bound(256 * a, 110), y: bound((c * 1024 * 0.9) / 5, 80) };
  if (Math.abs(a) > 0.416 && Math.abs(c) < 0.47)
    return {
      surface: a < 0 ? 'Front' : 'Rear',
      x: bound((1024 * c * (a < 0 ? 1 : -1)) / (0.52 * 8), 110),
      y: bound((8 + 1024 * (b - 0.32) * 0.9) / 5, 80),
    };
  return {
    surface: layer.surface === 'Both' ? 'Both' : c > 0 ? 'Left' : 'Right',
    x: bound(256 * a * (c > 0 ? 1 : -1), 110),
    y: bound((8 + 1024 * (b - 0.43) * 0.65) / 5, 80),
  };
}

export function locateStamp(hit: T.Intersection, source: T.Group, info: Vehicle, layer: Layer) {
  const { object, face } = hit;
  if (!(object instanceof T.Mesh) || !face) return;
  const pos = object.geometry.attributes.localCar;
  if (!pos) return;
  const pane = glazed(object.name);
  if (!pane && object.userData.tab !== 'Paint') return;
  const local = object.worldToLocal(hit.point.clone());
  const tri = new T.Triangle().setFromAttributeAndIndices(
    object.geometry.attributes.position,
    face.a,
    face.b,
    face.c,
  );
  const weights = tri.getBarycoord(local, new T.Vector3());
  if (!weights) return;
  // Interpolate exactly the attribute sent to the corresponding shader.
  // A moving door or a derived trim keeps its original projection.
  if (pane) fitWindows(source, info);
  const coords = pane ? object.geometry.attributes.windowUV : pos;
  if (!coords) return;
  tri.setFromAttributeAndIndices(coords, face.a, face.b, face.c);
  const point = tri.a
    .clone()
    .multiplyScalar(weights.x)
    .addScaledVector(tri.b, weights.y)
    .addScaledVector(tri.c, weights.z);
  if (pane) return glassStamp(point);
  return stampPoint(point, info, layer);
}
