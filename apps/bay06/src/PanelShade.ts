import * as T from 'three';

// Five orthographic projections, querying the depth at both ends of
// each ray. The maps exist only during the bake. A panel is its own
// occluder, so opening a door or removing a wing leaves no baked shadow
// from that separate part. No texture coordinates or GPU readback.
const diagonal = Math.SQRT1_2;
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [diagonal, 0, diagonal],
  [-diagonal, 0, diagonal],
] as const;
const baked = new WeakSet<T.BufferGeometry>();

export function panelShade(g: T.BufferGeometry) {
  if (baked.has(g)) return g.getAttribute('bayShade');
  const pos = g.attributes.position;
  const normal = g.attributes.normal;
  const index = g.index?.array;
  const size = index?.length ?? pos.count;
  const result = new T.BufferAttribute(new Float32Array(pos.count), 1);
  // Clipping, panel forming and tessellation interpolate all attributes.
  // A new topology needs a new bake even if it inherited a shade buffer.
  g.setAttribute('bayShade', result);
  baked.add(g);
  if (!normal || size < 6) return result;
  const u = new Float32Array(pos.count);
  const v = new Float32Array(pos.count);
  const depth = new Float32Array(pos.count);
  const total = new Float32Array(pos.count);
  const max = 112;
  const near = new Float32Array(max * max);
  const far = new Float32Array(max * max);
  for (const [nx, ny, nz] of axes) {
    let minU = Infinity,
      minV = Infinity,
      maxU = -Infinity,
      maxV = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      u[i] = ny ? x : nz * x - nx * z;
      v[i] = ny ? z : y;
      depth[i] = nx * x + ny * y + nz * z;
      minU = Math.min(minU, u[i]);
      minV = Math.min(minV, v[i]);
      maxU = Math.max(maxU, u[i]);
      maxV = Math.max(maxV, v[i]);
    }
    const pitch = Math.max(0.012, (maxU - minU) / (max - 2), (maxV - minV) / (max - 2));
    near.fill(-Infinity);
    far.fill(Infinity);
    for (let i = 0; i < pos.count; i++) {
      u[i] = (u[i] - minU) / pitch + 0.5;
      v[i] = (v[i] - minV) / pitch + 0.5;
    }
    // Barycentric depth at integer grid centres. Read only referenced
    // triangles, including large faces with no nearby corner samples.
    for (let i = 0; i < size; i += 3) {
      const a = index?.[i] ?? i,
        b = index?.[i + 1] ?? i + 1,
        c = index?.[i + 2] ?? i + 2;
      const x0 = u[a],
        y0 = v[a],
        dx = u[b] - x0,
        dy = v[b] - y0,
        ex = u[c] - x0,
        ey = v[c] - y0;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-6) continue;
      const x1 = Math.ceil(Math.min(x0, u[b], u[c])),
        x2 = Math.floor(Math.max(x0, u[b], u[c]));
      const y1 = Math.ceil(Math.min(y0, v[b], v[c])),
        y2 = Math.floor(Math.max(y0, v[b], v[c]));
      for (let y = y1; y <= y2; y++)
        for (let x = x1; x <= x2; x++) {
          const s = ((x - x0) * ey - (y - y0) * ex) / det;
          const t = ((y - y0) * dx - (x - x0) * dy) / det;
          if (s < 0 || t < 0 || s + t > 1) continue;
          const k = y * max + x;
          const d = depth[a] + s * (depth[b] - depth[a]) + t * (depth[c] - depth[a]);
          if (d > near[k]) near[k] = d;
          if (d < far[k]) far[k] = d;
        }
    }
    for (let i = 0; i < pos.count; i++) {
      const dot = nx * normal.getX(i) + ny * normal.getY(i) + nz * normal.getZ(i);
      const weight = Math.abs(dot);
      if (weight < 0.18) continue;
      total[i] += weight;
      const k = Math.round(v[i]) * max + Math.round(u[i]);
      const separation = dot > 0 ? near[k] - depth[i] : depth[i] - far[k];
      // At a glancing angle even a flat panel can span several depth
      // samples. Bias by its projected slope to avoid dark diagonal bands.
      const bias = 0.005 + (0.74 * pitch * Math.sqrt(Math.max(0, 1 - dot * dot))) / weight;
      if (separation > bias && separation < 0.58)
        result.array[i] +=
          weight *
          T.MathUtils.smoothstep(separation, bias, bias + 0.032) *
          (1 - T.MathUtils.smoothstep(separation, 0.16, 0.58));
    }
  }
  for (let i = 0; i < pos.count; i++) result.array[i] /= Math.max(total[i], 1);
  return result;
}
