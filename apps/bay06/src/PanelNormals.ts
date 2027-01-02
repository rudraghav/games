import * as T from 'three';

// A thin triangle beside a broad flat panel can have a large corner angle.
// Limit its influence by the square root of its area, then diffuse shallow
// changes along the panel. The input fan IDs already separate folds, shells
// and ambiguous edges. Never pool normals by proximity across a shut line.
export function pressNormals(
  out: T.BufferAttribute,
  stride: number,
  primary: Int32Array,
  root: (corner: number) => number,
  angle: Float32Array,
  faces: T.Vector3[],
  point: (corner: number) => T.Vector3,
) {
  const count = primary.length;
  const initial = new Array<T.Vector3>(count);
  const u = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < count; i += 3) {
    if (primary[i] >= 0) continue;
    u.subVectors(point(i + 1), point(i));
    v.subVectors(point(i + 2), point(i));
    const weight = Math.sqrt(u.cross(v).length());
    for (let j = i; j < i + 3; j++)
      (initial[root(j)] ??= new T.Vector3()).addScaledVector(faces[i / 3], weight * angle[j]);
  }
  for (const normal of initial) if (normal) normal.normalize();
  const next = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);
  function diffuse(current: T.Vector3[]) {
    const accumulation = current.map((n) => n.clone().multiplyScalar(2));
    for (let i = 0; i < count; i++) {
      if (primary[i] >= 0 || !angle[i]) continue;
      const j = next(i),
        a = root(i),
        b = root(j);
      const agreement = initial[a].dot(initial[b]);
      if (agreement < 0.9) continue;
      // Attenuate along long diagonals and across a change in curvature.
      const w =
        T.MathUtils.smoothstep(agreement, 0.9, 0.99) /
        (1 + point(i).distanceToSquared(point(j)) / 0.0225);
      accumulation[a].addScaledVector(current[b], w);
      accumulation[b].addScaledVector(current[a], w);
    }
    for (const value of accumulation) if (value) value.normalize();
    return accumulation;
  }
  const current = diffuse(diffuse(initial));
  const start = (i: number) => Math.floor(i / 3) * stride + (i % 3);
  for (let i = 0; i < count; i++) {
    const k = start(i),
      n = current[root(i)];
    u.fromBufferAttribute(out, k);
    // A fan curling back around a very thin return has no stable average.
    if (u.dot(n) < 0.92) continue;
    u.lerp(n, 0.94).normalize();
    out.setXYZ(k, u.x, u.y, u.z);
  }
  if (stride === 6)
    for (let i = 0; i < count; i++) {
      const k = start(i);
      u.fromBufferAttribute(out, k)
        .add(v.fromBufferAttribute(out, start(next(i))))
        .normalize();
      out.setXYZ(k + 3, u.x, u.y, u.z);
    }
}

// The Blazer wing castings have inward winding on the visible face. The
// outside skin is 75 mm beyond the inner one. The shoulder rises towards
// the door and rolls in about 70 mm between the waist and the bonnet.
export function blazerWings(g: T.BufferGeometry, rear: boolean) {
  const { position: p, normal: n } = g.attributes;
  const slope = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      side = Math.sign(z);
    if (rear && (x < 0.31 || x > 2.25)) continue;
    const waist = rear ? 1.022 + 0.015 * Math.max(0, x - 1.3) : 1.001 + 0.044 * (x + 1.51);
    if (
      y < 0.71 ||
      y > 1.328 ||
      Math.abs(z) < 0.959 - 0.255 * Math.max(0, y - waist) ||
      side * n.getZ(i) > -0.8
    )
      continue;
    const crown = T.MathUtils.smoothstep(y, waist - 0.087, waist + 0.103);
    const roll = T.MathUtils.smoothstep(y, waist + 0.12, waist + 0.32);
    const taper = rear
      ? -0.014 * T.MathUtils.smoothstep(x, 1.73, 2.25)
      : 0.027 * T.MathUtils.smoothstep(-x, 1.96, 2.24);
    slope
      .set((rear ? 0.002 : 0.009) * crown + taper, -0.279 * crown + 0.029 * roll, -side)
      .normalize();
    n.setXYZ(i, slope.x, slope.y, slope.z);
  }
}

// Two very long triangles meet a strip just 4 mm tall at the belt crease.
// Fit each original triangle to its own side of that fold, including its
// three split midpoints. The upper band slopes towards the wiper. The lower
// one turns the opposite way towards the number plate.
export function pandaHatch(g: T.BufferGeometry) {
  const { position: p, normal: n } = g.attributes;
  const slope = new T.Vector3();
  for (let i = 0; i < p.count; i += 6) {
    const mid = (axis: number) =>
      (p.getComponent(i, axis) + p.getComponent(i + 1, axis) + p.getComponent(i + 2, axis)) / 3;
    const x = mid(0),
      y = mid(1);
    if (x < 1.572 || y < 0.602 || y > 0.917 || Math.abs(mid(2)) > 0.559) continue;
    if (n.getX(i) + n.getX(i + 1) + n.getX(i + 2) < 2.41) continue;
    const upper = y > 0.797;
    for (let j = i; j < i + 6; j++) {
      const z = p.getZ(j);
      const rise = upper ? 0.3 + (p.getY(j) - 0.85) * 0.44 : -0.139 + (p.getY(j) - 0.7) * 0.32;
      slope.set(1, rise, -0.052 * z).normalize();
      n.setXYZ(j, slope.x, slope.y, slope.z);
    }
  }
}
