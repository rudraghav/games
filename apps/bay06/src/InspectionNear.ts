import { Vector3, type PerspectiveCamera } from 'three';
import type { Spot, Vehicle } from './model';

const direction = new Vector3();

// Tall vehicles can put the camera beyond a shutter, lift or ceiling.
// Clip only the foreground outside the display area, even when panning.
// Use axial depth, not distance to the target, so an off-axis subject
// or a close inspection never pushes the plane through the body.
export function inspectionNear(camera: PerspectiveCamera, spot: Spot, car: Vehicle) {
  const p = camera.position;
  const { x, y, z } = camera.getWorldDirection(direction);
  const depth = (spot.x - p.x) * x + (car.height / 2 - p.y) * y + (spot.z - p.z) * z;
  const keep = Math.max(7, Math.hypot(car.length, car.height, car.width) * 0.55 + 1.5);
  return Math.max(0.036, depth - keep);
}

// The three-quarter view needs more room on the near side of a long body.
// Project the stock corners into the chosen camera axes and solve for the
// least distance that leaves room for wide arches and replacement bumpers.
export function frameLongBody(
  eye: Vector3,
  target: Vector3,
  car: Vehicle,
  aspect: number,
  fov: number,
) {
  const away = eye.clone().sub(target).normalize();
  const across = new Vector3(0, 1, 0).cross(away).normalize();
  const up = away.clone().cross(across);
  const tanY = Math.tan((fov * Math.PI) / 360);
  target.y = car.height * 0.5;
  let distance = eye.distanceTo(target);
  const corner = new Vector3();
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        corner.set(x * (car.length / 2 + 0.09), (y * car.height) / 2, z * (car.width / 2 + 0.045));
        distance = Math.max(
          distance,
          corner.dot(away) +
            Math.max(
              Math.abs(corner.dot(across)) / (tanY * aspect * 0.91),
              Math.abs(corner.dot(up)) / (tanY * 0.8),
            ),
        );
      }
  eye.copy(target).addScaledVector(away, distance);
}
