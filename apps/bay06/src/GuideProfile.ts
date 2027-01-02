import * as T from 'three';
import { shoulderDepth } from './LampSeat';
import { lensSize } from './OpticsReplace';
import type { Socket } from './OpticsFit';
import type { Contour } from './LensSurface';

type GuideFace = Pick<Contour, 'point'> & { coverage: number };
const profiles = new WeakMap<Socket, GuideFace | null>();
const { lerp, clamp } = T.MathUtils;

// Measure a shallow forming die under each socket in its resting pose.
// Normal player controls move the entire assembly, including this profile.
// Only accept paired depth samples. A grille opening or a protruding badge
// on one side of the car must not be mirrored to the opposite light.
export function formGuide(
  body: T.Group,
  sign: 1 | -1,
  socket: Socket,
  lenses: T.Mesh[],
): GuideFace | undefined {
  if (profiles.has(socket)) return profiles.get(socket) ?? undefined;
  const [x, y, z, , , yaw = 0, pitch = 0] = socket;
  const { w, h, vertical } = lensSize(socket);
  const span = w / h < 1.2 ? h : w;
  const rotation = new T.Quaternion().setFromEuler(new T.Euler(0, -yaw, pitch, 'YXZ'));
  if (vertical)
    rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2));
  const axis = new T.Vector3(1, 0, 0).applyQuaternion(rotation.invert());
  const step = Math.max(0.006, span / (vertical ? 40 : 62), h / 40);
  const { data, address, cols, rows, floorY, start } = shoulderDepth(
    body,
    sign,
    y,
    z,
    x - 0.36,
    new Set(lenses),
    step,
  );
  const nx = clamp(Math.ceil(span / 0.01), 8, 36),
    ny = clamp(Math.ceil(h / 0.01), 6, 18);
  const at = (i: number, j: number) => j * (nx + 1) + i;
  const map = new Float32Array((nx + 1) * (ny + 1)).fill(NaN);
  const p = new T.Vector3();
  rotation.invert();
  let hits = 0;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      p.set(0, (j / ny - 0.5) * h, (i / nx - 0.5) * span).applyQuaternion(rotation);
      const u = (p.z + z - start) / step,
        v = (p.y + y - floorY) / step;
      const a = Math.round(u),
        b = Math.round(v);
      if (a < 0 || b < 0 || a > cols || b > rows) continue;
      const near = data[address(0, a, b)],
        far = data[address(1, a, b)];
      const error = Math.max(near, far) - (x + p.x);
      if (!near || !far || Math.abs(near - far) > 0.032 || error < -0.135 || error > 0.067)
        continue;
      map[at(i, j)] = error;
      hits++;
    }
  if (hits < map.length * 0.68) {
    profiles.set(socket, null);
    return;
  }
  // A regular, smooth field keeps the return and prism strips continuous.
  // Extend nearby samples over small gaps, then blend unsupported edges
  // back into the nominal lens plane instead of following deep holes.
  for (let pass = 0; pass < 3; pass++) {
    const input = map.slice();
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = at(i, j);
        let sum = 0,
          weight = 0;
        for (let b = Math.max(0, j - 1); b <= Math.min(ny, j + 1); b++)
          for (let a = Math.max(0, i - 1); a <= Math.min(nx, i + 1); a++) {
            const value = input[at(a, b)];
            if (!Number.isFinite(value)) continue;
            const w = (a === i ? 2 : 1) * (b === j ? 2 : 1);
            sum += value * w;
            weight += w;
          }
        if (!weight) continue;
        const mean = sum / weight;
        map[k] = Number.isFinite(input[k])
          ? Math.max(clamp(input[k], mean - 0.006, mean + 0.012), mean) * 0.8 + mean * 0.2
          : mean;
      }
  }
  const read = (a: number, b: number) => map[at(a, b)] || 0;
  const profile: GuideFace = {
    coverage: hits / map.length,
    point(u, v, d) {
      const t = 2 * u - 1;
      const shape =
        w / h < 1.2
          ? Math.sqrt(Math.max(0.006, 1 - t * t))
          : Math.pow(Math.max(0.008, 1 - t ** 8), 0.125);
      const r = (v - 0.5) * shape;
      const i = clamp(u * nx, 0, nx),
        j = clamp((r + 0.5) * ny, 0, ny);
      const a = Math.min(nx - 1, Math.floor(i)),
        b = Math.min(ny - 1, Math.floor(j));
      const l = lerp(read(a, b), read(a + 1, b), i - a),
        hi = lerp(read(a, b + 1), read(a + 1, b + 1), i - a);
      const dx = lerp(l, hi, j - b) + d + 0.0008;
      return [dx * axis.x, r * h + dx * axis.y, (u - 0.5) * span + dx * axis.z];
    },
  };
  profiles.set(socket, profile);
  return profile;
}
