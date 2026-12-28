import type { BufferGeometry, Vector3 } from 'three';

// Orthographic light-space depth, built once when a district loads. The
// highest surface shadows both the ground and the objects underneath it.
// Keep the direction from the selected grade, including the baked renderer.
const density = 16;
export const shadowWidth = 40 * density;
export const shadowHeight = 30 * density;

export function shadeGeometry(geometry: BufferGeometry, sun: Vector3) {
  const { position, color, normal } = geometry.attributes;
  const ids = geometry.index!.array;
  const x = new Float32Array(position.count);
  const z = new Float32Array(position.count);
  const height = new Float32Array(shadowWidth * shadowHeight);
  const sx = sun.x / sun.y;
  const sz = sun.z / sun.y;
  for (let i = 0; i < position.count; ++i) {
    x[i] = density * (position.getX(i) - position.getY(i) * sx);
    z[i] = density * (position.getZ(i) - position.getY(i) * sz);
  }

  for (let k = 0; k < ids.length; k += 3) {
    const a = ids[k],
      b = ids[k + 1],
      c = ids[k + 2];
    const ax = x[a],
      az = z[a];
    const bx = x[b] - ax,
      bz = z[b] - az;
    const cx = x[c] - ax,
      cz = z[c] - az;
    const area = cx * bz - bx * cz;
    if (area <= 0.001) continue;
    const ha = position.getY(a),
      hb = position.getY(b),
      hc = position.getY(c);
    if (Math.max(ha, hb, hc) <= 0.14) continue;
    const left = Math.max(0, Math.floor(Math.min(ax, x[b], x[c])));
    const right = Math.min(shadowWidth, Math.ceil(Math.max(ax, x[b], x[c])));
    const top = Math.max(0, Math.floor(Math.min(az, z[b], z[c])));
    const bottom = Math.min(shadowHeight, Math.ceil(Math.max(az, z[b], z[c])));
    const dhb = (hb - ha) / area,
      dhc = (hc - ha) / area;
    for (let row = top; row < bottom; ++row) {
      const dz = row + 0.5 - az;
      let wb = dz * cx - (left + 0.5 - ax) * cz;
      let wc = (left + 0.5 - ax) * bz - dz * bx;
      for (let col = left; col < right; ++col, wb -= cz, wc += bz) {
        if (wb < 0 || wc < 0 || wb + wc > area) continue;
        const index = row * shadowWidth + col;
        height[index] = Math.max(height[index], ha + wb * dhb + wc * dhc);
      }
    }
  }

  for (let i = 0; i < position.count; ++i) {
    const u = Math.floor(x[i]),
      v = Math.floor(z[i]);
    if (u < 1 || v < 1 || u >= shadowWidth - 1 || v >= shadowHeight - 1) continue;
    const cell = u + v * shadowWidth;
    // Bias grazing faces away from their own silhouette. Sample along
    // the nearest two axes for a soft edge where the sun peeks through.
    const light = normal.getX(i) * sun.x + normal.getY(i) * sun.y + normal.getZ(i) * sun.z;
    const y = position.getY(i) + 0.095 + (1 - Math.max(0, light)) * 0.12;
    const side = x[i] - u < 0.5 ? -1 : 1;
    const row = z[i] - v < 0.5 ? -shadowWidth : shadowWidth;
    const weight =
      (height[cell] > y ? 2 : 0) +
      (height[cell + side] > y ? 1 : 0) +
      (height[cell + row] > y ? 1 : 0);
    if (!weight) continue;
    const shade = weight * (0.042 + 0.075 * Math.max(0, light));
    color.setXYZ(
      i,
      color.getX(i) * (1 - shade),
      color.getY(i) * (1 - 0.94 * shade),
      color.getZ(i) * (1 - 0.78 * shade),
    );
  }
  return height;
}
