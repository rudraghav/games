import * as T from 'three';
import type { Car } from './model';
import type { Lighting } from './BeamFields';
import { headlampTint } from './Optics';
import { fittings } from './OpticsFit';
import type { LampMotion } from './Retractable';

// Project a luminous intensity distribution through a spotlight. u and v
// are slopes in the lamp's frame, measured toward the driver's right and up.
export function candlepower(l: Lighting, u: number, v: number) {
  const x = (u * 100) / l.spread;
  const lobe = (w: number, h: number, centre = 0) =>
    Math.exp(-((x / w) ** 2 + ((v - centre) / h) ** 2));
  const fill = 0.18 * lobe(0.42, 0.2, -0.12);
  switch (l.pattern) {
    case 'Dipped': {
      const curb = l.shoulder === 'Right' ? x : -x;
      const step = T.MathUtils.clamp(curb * 0.24, 0, 0.049);
      return (
        (lobe(0.29, 0.077, -0.016) + 0.22 * lobe(0.52, 0.135, -0.045) + fill) *
        (1 - 0.984 * T.MathUtils.smoothstep(v, step - 0.005, step + 0.008))
      );
    }
    case 'High beam':
      return 1.32 * lobe(0.17, 0.115) + 0.39 * lobe(0.39, 0.18) + fill;
    case 'Wide fog':
      return (
        (0.57 * lobe(0.66, 0.055, -0.063) + 0.16 * lobe(0.65, 0.12, -0.13)) *
        (1 - T.MathUtils.smoothstep(v, -0.04, 0.021))
      );
    case 'Touring':
      return 0.78 * lobe(0.34, 0.098, -0.02) + 0.26 * lobe(0.54, 0.16, -0.08) + fill;
    case 'Pencil':
      return 1.81 * lobe(0.074, 0.071) + 0.12 * lobe(0.25, 0.11) + fill * 0.22;
    case 'Rally':
      return (
        1.28 * lobe(0.15, 0.117) +
        0.51 * lobe(0.62, 0.097, -0.035) +
        0.28 * lobe(0.32, 0.28, -0.063)
      );
  }
}
const reach = 18,
  halfAngle = Math.PI * 0.273;
function pattern(l: Lighting) {
  const size = 384,
    data = new Uint8Array(size * size * 4);
  const slope = Array.from(
    { length: size },
    (_, i) => (((i + 0.5) * 2) / size - 1) * Math.tan(halfAngle),
  );
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const value = Math.min(255, Math.round(candlepower(l, slope[i], slope[j]) * 120));
      data[k++] = value;
      data[k++] = value;
      data[k++] = value;
      data[k++] = 255;
    }
  }
  const map = new T.DataTexture(data, size, size);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function beamCentres(body: T.Group, c: Car) {
  const found: T.Vector3[] = [];
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  body.traverseVisible((o) => {
    if (o.userData.emitter)
      found.push(new T.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse));
  });
  // Split housings can have more than one pod per side. Aim from the
  // centroid so moving a complete carrier also moves its projected beam.
  const sides = [-1, 1].map((side) => found.filter((p) => p.z * side > 0));
  if (sides.every((group) => group.length))
    return sides.map((group) =>
      group.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(group.length),
    );
  const [depth, y, z] = fittings(body, c.model).front;
  return [-1, 1].map((side) => new T.Vector3(-depth, y, side * z));
}

export function projectBeams(body: T.Group, c: Car, length: number) {
  const centres = beamCentres(body, c),
    l = c.lighting;
  const group = new T.Group(),
    map = pattern(l);
  const intensity = (520 * l.power) / 100;
  const tint = headlampTint(c);
  const lights = centres.map((p) => {
    const light = new T.SpotLight(tint, intensity, reach, halfAngle, 0.22, 2);
    light.map = map;
    light.shadow.camera.near = 0.025;
    light.shadow.camera.updateProjectionMatrix();
    // Clear the nose even for deeply inset lamps or a projecting bumper.
    light.position.copy(p);
    light.position.x = Math.min(p.x - 0.04, -length * 0.5 - 0.02);
    light.target.position
      .copy(light.position)
      .add(new T.Vector3(-1, Math.tan(T.MathUtils.degToRad(l.elevation)), 0));
    group.add(light, light.target);
    return light;
  });
  body.add(group);
  return {
    group,
    lights,
    centres,
    sync(motion: LampMotion) {
      const opening = motion.target
        ? T.MathUtils.smoothstep(motion.angle / motion.target, 0.44, 0.98)
        : 0;
      for (const light of lights) light.intensity = intensity * opening;
    },
    dispose() {
      group.removeFromParent();
      for (const light of lights) light.dispose();
      map.dispose();
    },
  };
}
