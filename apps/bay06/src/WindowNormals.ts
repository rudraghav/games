import * as T from 'three';

// A textured GLB can repeat a corner for several UV islands. Pool the
// authored directions within one measured pane only. Do not weld vertices,
// soften a return, or blend the back of a sheet with its front.
export function smoothPane(g: T.BufferGeometry, vertices: number[]) {
  const { localCar, normal } = g.attributes;
  if (!normal || !localCar || normal.count !== localCar.count) return;
  const corners = new Map<string, number[]>();
  const v = new T.Vector3(),
    axis = new T.Vector3();
  for (const i of vertices) {
    v.fromBufferAttribute(localCar, i);
    const key = [Math.round(v.x * 10000), Math.round(v.y * 10000), Math.round(v.z * 10000)].join(
      '/',
    );
    const same = corners.get(key);
    if (same) same.push(i);
    else corners.set(key, [i]);
  }
  for (const group of corners.values()) {
    if (group.length < 2 || group.length > 32) continue;
    axis.set(0, 0, 0);
    for (const i of group) axis.add(v.fromBufferAttribute(normal, i));
    axis.normalize();
    // An 11 degree half-angle preserves the creases in quarter glass.
    if (group.some((i) => v.fromBufferAttribute(normal, i).dot(axis) < 0.982)) continue;
    for (const i of group) normal.setXYZ(i, axis.x, axis.y, axis.z);
  }
}
