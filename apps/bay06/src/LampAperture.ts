import * as T from 'three';
import { clip } from './Replace';
import type { Aperture } from './OpticsReplace';

type Cuts = Parameters<typeof clip>[2];

// Clip the interior of the opaque housing, even on lenses exported as
// two triangles whose corners all sit outside the aperture. Never punch
// a hole between left and right by folding a triangle across the centre.
function strips(opening: Aperture): Cuts {
  const { width: w, height: h, round, contour } = opening;
  const cuts: Cuts = [];
  if (!contour) {
    const radius = Math.min(w, h) * 0.46;
    // Inscribe three rectangles inside a round or bevelled socket.
    const bevel = Math.min(0.022, h * 0.21);
    for (const fraction of [0.44, 0.73, 0.92]) {
      const z = round ? radius * fraction : w * 0.475 - bevel * (1 - fraction);
      const y = round
        ? radius * Math.sqrt(1 - fraction * fraction)
        : h * 0.475 - bevel * (1 - Math.sqrt(1 - fraction * fraction));
      cuts.push({ part: 'lamp', low: [-0.06, -y, -z], high: [0.027, y, z] });
    }
    return cuts;
  }
  // Follow the measured sweep. Every strip lies within the common
  // mouth sampled across it, with a margin for the return and gasket.
  const n = T.MathUtils.clamp(Math.ceil(w / 0.028), 4, 14);
  for (let k = 0; k < n; k++) {
    const start = 0.04 + (0.92 * k) / n,
      end = 0.04 + (0.92 * (k + 1)) / n;
    let low = -Infinity,
      high = Infinity,
      near = -Infinity,
      far = Infinity;
    for (let j = 0; j <= 6; j++) {
      const u = T.MathUtils.lerp(start, end, j / 6);
      low = Math.max(low, contour.point(u, 0.08, 0)[1]);
      high = Math.min(high, contour.point(u, 0.92, 0)[1]);
      for (const v of [0.08, 0.3, 0.5, 0.7, 0.92]) {
        const depth = contour.point(u, v, 0)[0];
        near = Math.max(near, depth - 0.033);
        far = Math.min(far, depth + 0.033);
      }
    }
    if (high > low && far > near)
      cuts.push({
        part: 'lamp',
        low: [near, low, (start - 0.5) * w],
        high: [far, high, (end - 0.5) * w],
      });
  }
  return cuts;
}

export function cutLampWindow(node: T.Mesh, local: T.Matrix4, opening: Aperture) {
  if (node.geometry.groups.length > 1 || !node.visible) return;
  const cuts = strips(opening);
  if (!cuts.length) return;
  const p = new T.Vector3();
  const bounds = new T.Box3();
  for (const side of [-1, 1]) {
    const geometry = node.geometry as T.BufferGeometry;
    const pos = geometry.attributes.localCar ?? geometry.attributes.position;
    const frame = opening.inverse.clone().multiply(new T.Matrix4().makeScale(1, 1, side));
    if (!geometry.attributes.localCar) frame.multiply(local);
    const projected = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    bounds.makeEmpty();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(frame);
      bounds.expandByPoint(p);
      projected.setXYZ(i, p.x, p.y, p.z);
    }
    const active = cuts.filter(
      ({ low, high }) =>
        low[0] <= bounds.max.x &&
        high[0] >= bounds.min.x &&
        low[1] <= bounds.max.y &&
        high[1] >= bounds.min.y &&
        low[2] <= bounds.max.z &&
        high[2] >= bounds.min.z,
    );
    if (!active.length) continue;
    const result = clip(geometry, projected, active);
    if (!result.removed) continue;
    if (!result.geometry) {
      node.visible = false;
      return;
    }
    result.geometry.userData = { ...geometry.userData, shared: false };
    node.geometry = result.geometry;
  }
}
