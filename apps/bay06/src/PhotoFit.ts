import * as T from 'three';

export type PhotoFit = {
  space: { length: number; height: number; width: number; floor: number };
  offsets: number[];
};

const clamp = (v: number) => Math.max(0, Math.min(v, 1));
const smooth = (u: number) => u * u * (3 - 2 * u);
const slope = (u: number) => 6 * u * (1 - u);

// The offline solver uses exactly the same car-space displacement for all
// glass, trim and body nodes. Indices, UVs, pivots and saved parts stay intact.
export function applyPhotoFit(body: T.Group, { space, offsets }: PhotoFit) {
  const { length, height, width, floor } = space;
  if (
    offsets.length !== 14 ||
    !offsets.every((n) => Number.isFinite(n) && Math.abs(n) <= 0.06) ||
    ![length, height, width, floor].every((n) => Number.isFinite(n) && n > 0) ||
    height - floor < 0.2
  )
    throw Error('Bad photo fit');
  body.updateMatrixWorld(true);
  const p = new T.Vector3(),
    n = new T.Vector3();
  body.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || o.parent?.name.startsWith('wheel_')) return;
    const g = o.geometry.clone();
    const pos = g.getAttribute('position'),
      norm = g.getAttribute('normal');
    const m = o.matrixWorld,
      inverse = m.clone().invert();
    const toCar = new T.Matrix3().getNormalMatrix(m);
    const toNode = new T.Matrix3().getNormalMatrix(inverse);
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m);
      if (p.y <= floor) continue;
      const u = clamp((p.y - floor) / (height - floor));
      const w = smooth(u),
        wy = slope(u) / (height - floor);
      const t = 6 * clamp(p.x / length + 0.5),
        k = Math.min(5, Math.floor(t));
      const v = smooth(t - k),
        vx = (slope(t - k) * 6) / length;
      const a = offsets[k + 1] - offsets[k],
        b = offsets[k + 8] - offsets[k + 7];
      const dy = offsets[k] + v * a,
        dz = offsets[k + 7] + v * b;
      const side = (2 * p.z) / width,
        z = Math.min(1, Math.max(-1, side));
      p.y += w * dy;
      p.z += w * z * dz;
      p.applyMatrix4(inverse);
      pos.setXYZ(i, p.x, p.y, p.z);
      if (norm) {
        // Inverse transpose of the deformation gradient. Preserve split
        // normals and factory smoothing groups even on low-poly surfaces.
        n.fromBufferAttribute(norm, i).applyNormalMatrix(toCar);
        n.z /= 1 + (Math.abs(side) < 1 ? (2 * w * dz) / width : 0);
        n.y = (n.y - n.z * z * wy * dz) / (1 + wy * dy);
        n.x -= vx * w * (a * n.y + b * z * n.z);
        n.applyNormalMatrix(toNode);
        norm.setXYZ(i, n.x, n.y, n.z);
      }
      changed = true;
    }
    if (!changed) return;
    g.computeBoundingBox();
    g.computeBoundingSphere();
    o.geometry = g;
  });
}
