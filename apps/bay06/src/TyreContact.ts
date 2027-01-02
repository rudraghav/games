import * as T from 'three';
import { wheelAt, type Car } from './model';
import { anchorLinks } from './GP312';
import { buildWheel } from './Wheel';

export function rubberNode(child: T.Object3D): child is T.Mesh {
  return (
    child.visible &&
    child instanceof T.Mesh &&
    /^(tire|Tyre support$)| (carcass|blocks)$/.test(child.name)
  );
}

// The hub and its children are in the unscaled body frame. Measure
// visible rubber after camber, width, steering and pivot transforms.
// An AABB on its own gives a phantom corner below the rounded tread.
export function rubberEnvelope(wheel: T.Object3D) {
  wheel.updateMatrix();
  let low = Infinity,
    first = Infinity,
    last = -Infinity;
  const m = new T.Matrix4(),
    instance = new T.Matrix4(),
    local = new T.Matrix4();
  function measure(
    p: T.BufferAttribute | T.InterleavedBufferAttribute,
    a: T.Matrix4,
    b: T.Matrix4,
  ) {
    const e = a.elements,
      z = b.elements;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        w = p.getZ(i);
      const y = e[1] * u + e[5] * v + e[9] * w + e[13];
      const depth = z[2] * u + z[6] * v + z[10] * w + z[14];
      if (y < low) low = y;
      if (depth < first) first = depth;
      if (depth > last) last = depth;
    }
  }
  for (const child of wheel.children) {
    if (!rubberNode(child)) continue;
    child.updateMatrix();
    const p = child.geometry.attributes.position;
    if (child instanceof T.InstancedMesh) {
      for (let j = 0; j < child.count; j++) {
        child.getMatrixAt(j, instance);
        local.multiplyMatrices(child.matrix, instance);
        measure(p, m.multiplyMatrices(wheel.matrix, local), local);
      }
    } else measure(p, m.multiplyMatrices(wheel.matrix, child.matrix), child.matrix);
  }
  if (!Number.isFinite(low)) return;
  return { floor: low + (wheel.parent?.position.y ?? 0), width: (last - first) * wheel.scale.z };
}

export function fitWheel(w: T.Object3D, car: Car, arch: number, ratio: number) {
  const sign = w.position.z > 0 ? 1 : -1,
    front = w.name.startsWith('wheel_f'),
    c = wheelAt(car, !front);
  const tire = w.children.find((o) => o.name.startsWith('tire'));
  if (tire instanceof T.Mesh && !tire.geometry.boundingBox) tire.geometry.computeBoundingBox();
  const width =
    tire instanceof T.Mesh ? tire.geometry.boundingBox.getSize(new T.Vector3()).z : 0.29;
  const finishLinks = c.model === 'ferr312f1' ? anchorLinks(w) : undefined;
  w.scale.y *= ratio;
  w.position.y = w.position.y * ratio - (w.parent?.position.y ?? 0);
  w.position.z += (sign * c.offset) / 1000;
  w.rotation.order = 'YXZ';
  w.rotation.y = front ? T.MathUtils.degToRad(c.steer) : 0;
  w.rotation.x = T.MathUtils.degToRad((front ? c.camber : c.rearCamber) * sign);
  w.scale.z *= 1 + c.tyreWidth / 100;
  buildWheel(w, c, sign, arch, width);
  const contact = rubberEnvelope(w);
  const radius = w.position.y + (w.parent?.position.y ?? 0);
  // Keep badly joined source parts from relocating a wheel by half an axle.
  const correction = contact && Math.abs(contact.floor) < 0.24 * radius ? -contact.floor : 0;
  w.position.y += correction;
  finishLinks?.();
  const breadth = T.MathUtils.clamp(contact?.width ?? width, 0.12, 0.85);
  const camber = w.rotation.x;
  const across = Math.sin(camber) * T.MathUtils.clamp(radius, 0.1, 0.8);
  return {
    delta: correction,
    before: contact?.floor,
    x: w.position.x - across * Math.sin(w.rotation.y),
    z: w.position.z - across * Math.cos(w.rotation.y),
    angle: w.rotation.y,
    length: Math.max(0.38, radius * 1.8),
    width: breadth * 1.46,
  };
}
