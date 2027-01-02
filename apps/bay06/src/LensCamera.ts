import * as T from 'three';
import { fittings } from './OpticsFit';

// The positive-Z housing is the one facing the default side view. Read its
// actual transform, including the room, trim sizing and lamp alignment.
export function lensCamera(body: T.Group, kind: 'front' | 'rear' | 'fog', model?: string) {
  const holder = body.children
    .flatMap((o) => (o.name === 'Retractable buckets' ? o.children : [o]))
    .find((o) => o.userData.lamp === kind);
  const target = new T.Vector3();
  let span: number;
  if (holder) {
    holder.updateWorldMatrix(true, true);
    holder.getWorldPosition(target);
    const extent = new T.Box3().setFromObject(holder).getSize(new T.Vector3());
    span = Math.hypot(extent.x, extent.z);
  } else {
    // Factory lights can share one mesh across both sides of the car.
    // Use the measured positive-side socket instead of that mesh's origin.
    if (!model || kind === 'fog') return;
    const [depth, y, z, width, height] = fittings(body, model)[kind];
    body.localToWorld(target.set(kind === 'front' ? -depth : depth, y, z));
    const scale = body.getWorldScale(new T.Vector3());
    span = Math.max(width * scale.z, height * scale.y);
  }
  const distance = T.MathUtils.clamp(span * 3.1, 0.85, 2.3);
  const axis = new T.Vector3(kind === 'rear' ? 1 : -1, 0.19, 0.56).transformDirection(
    body.matrixWorld,
  );
  const eye = target.clone().addScaledVector(axis, distance);
  return { eye, target };
}
