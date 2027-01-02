import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  BufferGeometry,
  Uint8BufferAttribute,
} from 'three';
import type { Car } from './model';

// Every aftermarket face uses fixed XY proportions at every rim diameter.
// Project once per design. Only the summed area table survives the build,
// never a reference to a wheel, texture or renderer.
const size = 112,
  stride = size + 1;
const areas = new Map<Car['wheel'] | 'GT-One', Uint16Array>();

export function wheelAperture(mount: Object3D, radius: number, factory = false) {
  const mask = new Uint8Array(size * size);
  const turn = new Matrix4();
  const scale = size / (2 * radius);
  const centre = size / 2 - 0.5;
  for (const part of mount.children) {
    if (factory) {
      if (!(part instanceof Mesh) || !part.name.startsWith('rim_')) continue;
      part.updateMatrix();
    } else if (
      !(part instanceof InstancedMesh) ||
      !(/ face$/.test(part.name) || part.name === 'Crossed wire')
    )
      continue;
    if (!(part instanceof Mesh)) continue;
    const attr = part.geometry.attributes.position,
      index = part.geometry.index?.array;
    const x = new Float32Array(attr.count),
      y = new Float32Array(attr.count);
    for (let copy = 0; copy < (part instanceof InstancedMesh ? part.count : 1); copy++) {
      if (part instanceof InstancedMesh) part.getMatrixAt(copy, turn);
      else turn.copy(part.matrix);
      const m = turn.elements;
      for (let i = 0; i < attr.count; i++) {
        const a = scale * attr.getX(i),
          b = scale * attr.getY(i);
        x[i] = centre + m[0] * a + m[4] * b;
        y[i] = centre + m[1] * a + m[5] * b;
      }
      // Scan from the lowest vertex to the highest. A perforation remains
      // open because we rasterise individual triangles, not the outer path.
      for (let i = 0; i < (index?.length ?? attr.count); i += 3) {
        let a = index?.[i] ?? i,
          b = index?.[i + 1] ?? i + 1,
          c = index?.[i + 2] ?? i + 2;
        if (y[a] > y[b]) [a, b] = [b, a];
        if (y[b] > y[c]) [b, c] = [c, b];
        if (y[a] > y[b]) [a, b] = [b, a];
        for (let row = Math.max(0, Math.ceil(y[a])); row < y[c] && row < size; row++) {
          const left = x[a] + ((row - y[a]) * (x[c] - x[a])) / (y[c] - y[a]);
          const start = row < y[b] ? a : b,
            end = row < y[b] ? b : c;
          const right = x[start] + ((row - y[start]) * (x[end] - x[start])) / (y[end] - y[start]);
          const first = Math.max(0, Math.ceil(Math.min(left, right)));
          const last = Math.min(size - 1, Math.floor(Math.max(left, right)));
          for (let col = first; col <= last; col++) mask[row * size + col] = 1;
        }
      }
    }
  }
  const sums = new Uint16Array(stride * stride);
  const dome = mount.getObjectByName('Centre dome');
  const bore = Math.max(0.287, dome ? dome.scale.x / radius : 0);
  for (let y = 0; y < size; y++) {
    let total = 0;
    for (let x = 0; x < size; x++) {
      const r2 = (((x - centre) ** 2 + (y - centre) ** 2) * 4) / (size * size);
      if (r2 > bore * bore && r2 < 0.89 ** 2 && !mask[y * size + x]) total++;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + total;
    }
  }
  return sums;
}

export function lightThroughFace(sums: Uint16Array, u: number, v: number, spread: number) {
  const x = Math.floor(((u + 1) * size) / 2),
    y = Math.floor(((v + 1) * size) / 2);
  const left = Math.max(0, x - spread),
    right = Math.min(size, x + spread + 1);
  const low = Math.max(0, y - spread) * stride,
    high = Math.min(size, y + spread + 1) * stride;
  if (right <= left || high <= low) return 0;
  return (
    (sums[high + right] - sums[low + right] - sums[high + left] + sums[low + left]) /
    (2 * spread + 1) ** 2
  );
}

// A narrow cone catches the shadow close to a spoke. A wider one estimates
// diffuse light from the rest of the opening. The brake kit owns its colours,
// so this adds neither a render pass nor a shader variant.
export function shadeBrakes(
  mount: Group,
  radius: number,
  style: Car['wheel'] | 'GT-One' | Uint16Array,
) {
  const brakes = mount.getObjectByName('Brake kit');
  if (!brakes) return;
  const sums =
    typeof style === 'string' ? (areas.get(style) ?? wheelAperture(mount, radius)) : style;
  if (typeof style === 'string' && !areas.has(style)) areas.set(style, sums);
  const sign = Math.sign(brakes.scale.x);
  for (const item of brakes.children) {
    if (!(item instanceof Mesh)) continue;
    const { position, color } = item.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = sign * position.getX(i),
        y = position.getY(i);
      const depth = Math.max(0.025, -position.getZ(i) / radius);
      const near = Math.max(2, Math.round(size * depth * 0.18));
      const far = Math.max(9, Math.round(size * depth * 0.72));
      const open =
        0.65 * lightThroughFace(sums, x, y, near) + 0.35 * lightThroughFace(sums, x, y, far);
      const gain = 0.19 + 0.76 * open;
      color.setXYZ(i, color.getX(i) * gain, color.getY(i) * gain, color.getZ(i) * gain);
    }
  }
}

// Imported faces can consist of several rim, bolt and barrel meshes.
// Project them once at load time. Only add a colour stream to separate,
// single-use brake meshes so shared castings keep their original colours.
export function bakeBrakeLight(body: Object3D) {
  const seen = new Set<BufferGeometry>(),
    repeated = new Set<BufferGeometry>();
  body.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    if (seen.has(node.geometry)) repeated.add(node.geometry);
    seen.add(node.geometry);
  });
  const shaded: Record<string, number> = {};
  for (const id of ['fl', 'fr', 'rl', 'rr']) {
    const hub = body.getObjectByName('wheel_' + id);
    if (!hub) continue;
    const brakes = hub.children.filter(
      (n): n is Mesh<BufferGeometry> =>
        n instanceof Mesh &&
        /^(brake|caliper|rotor)_/.test(n.name) &&
        !repeated.has(n.geometry) &&
        !n.geometry.attributes.color &&
        n.geometry.attributes.position.count >= 24,
    );
    if (!brakes.length) continue;
    let radius = 0,
      face = -Infinity;
    const sign = Math.sign(hub.position.z);
    const aligned = (n: Object3D) =>
      n.position.lengthSq() < 1e-9 &&
      Math.abs(n.quaternion.w) > 0.99999 &&
      n.scale.x === 1 &&
      n.scale.y === 1 &&
      n.scale.z === 1;
    for (const rim of hub.children) {
      if (!(rim instanceof Mesh) || !rim.name.startsWith('rim_')) continue;
      if (!aligned(rim)) {
        radius = 0;
        break;
      }
      const p = rim.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        radius = Math.max(radius, Math.hypot(p.getX(i), p.getY(i)));
        face = Math.max(face, sign * p.getZ(i));
      }
    }
    if (radius < 0.09 || radius > hub.position.y * 0.96 || face < 0.01 || face > radius) continue;
    const sums = wheelAperture(hub, radius, true);
    const open = sums[sums.length - 1] / (size * size);
    if (open < 0.04 || open > 0.55) continue;
    for (const part of brakes) {
      if (!aligned(part)) continue;
      const g = part.geometry,
        p = g.attributes.position;
      const tint = new Uint8Array(3 * p.count);
      let outside = false;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / radius,
          v = p.getY(i) / radius;
        const depth = (face - sign * p.getZ(i)) / radius;
        if (u * u + v * v > 1 || depth < -0.025 || depth > 1.6) {
          outside = true;
          break;
        }
        const near = Math.max(2, Math.round(depth * 10)),
          far = Math.max(8, Math.round(depth * 35));
        const light =
          0.64 * lightThroughFace(sums, u, v, near) + 0.36 * lightThroughFace(sums, u, v, far);
        const value = Math.round(255 * (0.14 + 0.63 * light));
        tint[3 * i] = tint[3 * i + 1] = tint[3 * i + 2] = value;
      }
      if (outside) continue;
      g.setAttribute('color', new Uint8BufferAttribute(tint, 3, true));
      g.userData.brakeLight = true;
      shaded[id] = (shaded[id] ?? 0) + p.count;
    }
  }
  return shaded;
}
