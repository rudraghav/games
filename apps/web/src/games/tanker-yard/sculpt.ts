// The sculpted hand, head and whole figure, shared by the Soaked and the player's own hands.
import * as T from 'three';
import {
  FAR_AWAY,
  capsule,
  carve,
  hash,
  smoothstep,
  surfaceNets,
  union,
  valueNoise,
  type Capsule,
  type Point,
  type Surface,
} from './sculpt-field';
import { createPainter, type Palette } from './sculpt-skin';

export { createFlesh, type Palette } from './sculpt-skin';

export type Side = 'L' | 'R';

export type Look = {
  palette: Palette;
  dead?: boolean;
  /** Size of a sculpting cell against the standard one: larger is coarser and faster. */
  coarseness?: number;
};

export type HeadLook = Look & {
  hair?: boolean;
  /** Overrides `coarseness` for the head alone. */
  headCoarseness?: number;
};

export type FigureLook = HeadLook & {
  seed: number;
  collar?: boolean;
  lean?: number;
  twist?: number;
  stride?: number;
  /** Hand targets in the figure's own space. */
  hands: Record<Side, Point>;
  curl?: Record<Side, number>;
  /** How far the fingers point below the line of the forearm; negative is down. */
  drop?: number;
  roll?: number;
  headTurn?: Point;
};

export type LimbJoints = {
  shoulder: T.Vector3;
  elbow: T.Vector3;
  wrist: T.Vector3;
  hip: T.Vector3;
  knee: T.Vector3;
  ankle: T.Vector3;
};

export type SculptedFigure = {
  group: T.Group;
  head: T.Group;
  hands: Record<Side, T.Mesh>;
  joints: Record<Side, LimbJoints>;
};

const FINGER_LENGTHS = [0.85, 1, 0.95, 0.74];
const UPPER_ARM = 0.31;
const ARM_REACH = 0.6;

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

const point = ({ x, y, z }: T.Vector3): Point => [x, y, z];

function addMesh(geometry: T.BufferGeometry, material: T.Material, parent: T.Object3D) {
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function aim(object: T.Object3D, position: T.Vector3, direction: T.Vector3, roll: number) {
  object.position.copy(position);
  object.quaternion.setFromUnitVectors(vec(0, 0, 1), direction.clone().normalize());
  object.rotateZ(roll);
}

/** Fingers run along +z and the back of the hand faces +y. `side` is where the thumb sits. */
export function hand(look: Look, seed: number, curl = 0.35, side = 1) {
  const dead = look.dead ?? false;
  const parts: Capsule[] = [capsule([0, 0, -0.05], [0, 0, 0.01], 0.027, 0.03)];
  FINGER_LENGTHS.forEach((length, finger) => {
    const x = (finger - 1.5) * 0.0195;
    const bend = curl * (0.8 + hash(finger, seed, 1) * 0.5);
    const spread = 1 + (1 - curl) * 0.28;
    const middleY = -0.034 * length * Math.sin(bend * 1.2);
    const middleZ = 0.05 + 0.038 * length * Math.cos(bend * 1.2);
    const tipY = middleY - 0.033 * length * Math.sin(bend * 2.7);
    const tipZ = middleZ + 0.033 * length * Math.cos(bend * 2.7);
    const knuckle: Point = [x, 0.003, 0.05];
    const middle: Point = [x * spread, middleY, middleZ];
    const tip: Point = [x * spread * 1.03, tipY, tipZ];
    parts.push(
      capsule([x * 0.7, 0, 0], knuckle, 0.016, 0.0125),
      capsule(knuckle, middle, 0.0118, 0.0102),
      capsule(middle, tip, 0.0103, dead ? 0.0065 : 0.0085),
    );
  });
  const thumbJoint: Point = [side * 0.05, -0.014, 0.022];
  const thumbTip: Point = [side * (0.056 - curl * 0.03), -0.026 - curl * 0.014, 0.056];
  parts.push(
    capsule([side * 0.018, -0.006, -0.012], thumbJoint, 0.0165, 0.0125),
    capsule(thumbJoint, thumbTip, 0.012, 0.008),
  );
  return surfaceNets(
    union(parts, 0.011),
    [-0.085, -0.1, -0.085],
    [0.085, 0.05, 0.16],
    0.0052 * (look.coarseness ?? 1),
    createPainter(look.palette, dead, seed),
    0.0016,
  );
}

function skullParts(dead: boolean) {
  // The jaw of the dead hangs open.
  const jaw = -0.088 - (dead ? 0.013 : 0);
  const parts = [
    capsule([0, 0.045, -0.03], [0, 0.05, 0.012], 0.083, 0.078),
    capsule([-0.03, 0.018, 0.05], [0.03, 0.018, 0.05], 0.034, 0.034),
    capsule([-0.05, -0.012, 0.042], [-0.035, -0.022, 0.062], 0.02, 0.016),
    capsule([0.05, -0.012, 0.042], [0.035, -0.022, 0.062], 0.02, 0.016),
    capsule([0, 0.016, 0.083], [0, -0.018, 0.101], 0.009, dead ? 0.0095 : 0.0135),
    capsule([-0.052, -0.035, 0.005], [-0.018, jaw, 0.062], 0.021, 0.019),
    capsule([0.052, -0.035, 0.005], [0.018, jaw, 0.062], 0.021, 0.019),
    capsule([-0.018, jaw, 0.062], [0.018, jaw, 0.062], 0.018, 0.018),
    capsule([-0.02, -0.042, 0.072], [0.02, -0.042, 0.072], 0.015, 0.015),
    capsule([0, -0.03, 0], [0, -0.13, -0.035], 0.052, 0.05),
    capsule([-0.083, 0.005, -0.005], [-0.088, -0.02, 0], 0.012, 0.008),
    capsule([0.083, 0.005, -0.005], [0.088, -0.02, 0], 0.012, 0.008),
  ];
  if (dead) {
    // A heavy brow.
    parts.push(
      capsule([-0.046, 0.03, 0.066], [-0.012, 0.022, 0.083], 0.0125, 0.011),
      capsule([0.046, 0.03, 0.066], [0.012, 0.022, 0.083], 0.0125, 0.011),
    );
  } else {
    // Closed lips.
    parts.push(capsule([-0.018, -0.062, 0.078], [0.018, -0.062, 0.078], 0.0085, 0.0085));
  }
  return parts;
}

function skullSurface(look: HeadLook, seed: number): Surface {
  const dead = look.dead ?? false;
  const skull = union(skullParts(dead), 0.026);
  const surface: Surface = {
    material: 'skin',
    distance(x, y, z) {
      let distance = skull.distance(x, y, z);
      let mouth = FAR_AWAY;
      let socket = FAR_AWAY;
      const eyeY = (y - 0.006) * 1.15;
      const eye =
        Math.min(Math.hypot(x - 0.032, eyeY, z - 0.09), Math.hypot(x + 0.032, eyeY, z - 0.09)) -
        (dead ? 0.0235 : 0.0165);
      distance = carve(distance, eye, 0.014);
      if (dead) {
        socket = eye;
        mouth = Math.hypot(x * 0.8, (y + 0.079 + 0.013 * 0.3) * 0.8, z - 0.084) - 0.0285;
        distance = carve(distance, mouth, 0.006);
        const cheek = Math.hypot(Math.abs(x) - 0.066, (y + 0.05) * 0.6, z - 0.056) - 0.0275;
        distance = carve(distance, cheek, 0.016);
        distance += (valueNoise(x * 30 + seed, y * 30, z * 30) - 0.5) * 0.009;
      }
      const ragged = dead ? valueNoise(x * 26, seed, z * 26) * 0.05 : 0;
      const aboveHairline = y > 0.045 + z * 0.55 + ragged;
      if (aboveHairline && look.hair !== false) {
        distance -= 0.007 + valueNoise(x * 75, y * 18, z * 75) * 0.009;
        surface.material = 'hair';
      } else if (mouth < 0.0035) {
        surface.material = 'mouth';
      } else if (socket < 0.005) {
        surface.material = 'socket';
      } else {
        surface.material = skull.material;
      }
      return distance;
    },
  };
  return surface;
}

function addEye(parent: T.Group, side: number, dead: boolean) {
  const ball = new T.Mesh(
    new T.SphereGeometry(dead ? 0.0104 : 0.0145, 14, 10),
    new T.MeshStandardMaterial({
      color: dead ? 0x6a6550 : 0xe8e0d2,
      roughness: dead ? 0.5 : 0.18,
    }),
  );
  ball.position.set(side * 0.032, dead ? 0.002 : 0.006, dead ? 0.0615 : 0.074);
  const pupil = new T.Mesh(
    new T.CircleGeometry(dead ? 0.0032 : 0.0065, 12),
    new T.MeshStandardMaterial({ color: dead ? 0x6d6852 : 0x1c0f08, roughness: 0.2 }),
  );
  pupil.position.set(side * 0.032, dead ? 0.001 : 0.005, dead ? 0.0722 : 0.0889);
  parent.add(ball, pupil);
}

function addMouth(parent: T.Group, seed: number) {
  const throat = new T.Mesh(
    new T.SphereGeometry(0.021, 14, 10),
    new T.MeshStandardMaterial({ color: 0x180405, roughness: 0.25 }),
  );
  throat.position.set(0, -0.08, 0.036);
  throat.scale.set(1.1, 1.3, 0.6);
  parent.add(throat);

  const enamel = new T.MeshStandardMaterial({ color: 0x9c8a5c, roughness: 0.35 });
  const rows = [
    { y: -0.053, count: 7, pointsDown: true },
    { y: -0.106, count: 6, pointsDown: false },
  ];
  for (const { y, count, pointsDown } of rows) {
    for (let i = 0; i < count; i++) {
      const missing = hash(i, seed, y) < 0.2;
      if (missing) continue;
      const x = (i - (count - 1) / 2) * 0.0072;
      const height = 0.012 + hash(i, seed, 3) * 0.005;
      const tooth = new T.Mesh(new T.ConeGeometry(0.0037, height, 5), enamel);
      tooth.position.set(x, y, 0.077 - x * x * 9);
      tooth.rotation.x = pointsDown ? Math.PI : 0;
      parent.add(tooth);
    }
  }
}

export function head(look: HeadLook, seed: number, flesh: T.Material) {
  const dead = look.dead ?? false;
  const group = new T.Group();
  const geometry = surfaceNets(
    skullSurface(look, seed),
    [-0.115, -0.17, -0.14],
    [0.115, 0.155, 0.13],
    0.0058 * (look.headCoarseness ?? look.coarseness ?? 1),
    createPainter(look.palette, dead, seed),
    dead ? 0.0022 : 0.0006,
  );
  addMesh(geometry, flesh, group);
  for (const side of [-1, 1]) addEye(group, side, dead);
  if (dead) addMouth(group, seed);
  return group;
}

function torsoParts(look: FigureLook, lean: number, twist: number) {
  const parts = [
    capsule([-0.085, 0.95, 0], [0.085, 0.95, 0], 0.112, 0.112, 'trousers'),
    capsule([0, 1, 0], [0, 1.17, lean * 0.35], look.dead ? 0.13 : 0.125, 0.115, 'top'),
    capsule([-0.075, 1.27, lean * 0.55], [-0.085, 1.4, lean * 0.8], 0.108, 0.098, 'top'),
    capsule([0.075, 1.27, lean * 0.55], [0.085, 1.4, lean * 0.8], 0.108, 0.098, 'top'),
    capsule(
      [-0.175, 1.445 + twist, lean * 0.92],
      [0.175, 1.445 - twist, lean * 0.92],
      0.062,
      0.062,
      'top',
    ),
    capsule([0, 1.44, lean * 0.9], [0, 1.57, lean + 0.035], 0.054, 0.049, 'skin'),
  ];
  // An untucked shirt hangs over the hips.
  if (look.dead) parts.push(capsule([-0.055, 1, 0.004], [0.055, 1, 0.004], 0.13, 0.13, 'top'));
  if (look.collar) {
    const z = lean * 0.95;
    parts.push(capsule([-0.06, 1.5, z], [0.06, 1.5, z], 0.066, 0.066, 'collar'));
  }
  return parts;
}

/** Places one arm and one leg; `sign` is -1 for the left and 1 for the right. */
function limbJoints(look: FigureLook, sign: number, lean: number, twist: number): LimbJoints {
  const stride = (look.stride ?? 0.16) * sign;
  const shoulder = vec(sign * 0.205, 1.44 - sign * twist, lean * 0.92);
  const wrist = vec(...look.hands[sign < 0 ? 'L' : 'R']);
  const arm = wrist.clone().sub(shoulder);
  if (arm.length() > ARM_REACH) {
    arm.setLength(ARM_REACH);
    wrist.copy(shoulder).add(arm);
  }
  const bend = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - arm.lengthSq() / 4));
  const outwards = vec(sign * 0.55, -0.8, -0.1)
    .normalize()
    .multiplyScalar(bend);
  return {
    shoulder,
    elbow: shoulder.clone().addScaledVector(arm, 0.5).add(outwards),
    wrist,
    hip: vec(sign * 0.095, 0.9, 0),
    knee: vec(sign * 0.115, 0.5, 0.07 + stride),
    ankle: vec(sign * 0.12, 0.1, stride * 1.5 - 0.03),
  };
}

function limbParts(joints: LimbJoints, sign: number, dead: boolean) {
  const { ankle } = joints;
  const shoulder = point(joints.shoulder);
  const elbow = point(joints.elbow);
  const wrist = point(joints.wrist);
  const knee = point(joints.knee);
  // The sleeves of the dead are torn off just below the elbow.
  const cuff = point(joints.elbow.clone().lerp(joints.wrist, dead ? 0.12 : 0.8));
  const heel: Point = [ankle.x, 0.055, ankle.z - 0.03];
  const toe: Point = [ankle.x + sign * 0.02, 0.045, ankle.z + 0.15];
  return [
    capsule(point(joints.hip), knee, 0.088, 0.062, 'trousers'),
    capsule(knee, point(ankle), 0.06, 0.046, 'trousers'),
    capsule(heel, toe, 0.046, 0.04, 'shoe'),
    capsule(shoulder, elbow, 0.06, 0.049, 'top'),
    capsule(elbow, cuff, 0.049, 0.043, 'top'),
    capsule(cuff, wrist, 0.037, 0.025, 'skin'),
  ];
}

/** Adds folds to the clothes and, on the dead, tears that show skin. */
function clothedSurface(parts: readonly Capsule[], dead: boolean, seed: number): Surface {
  const form = union(parts, 0.045);
  const surface: Surface = {
    material: 'skin',
    distance(x, y, z) {
      let distance = form.distance(x, y, z);
      surface.material = form.material;
      if (form.material !== 'top' && form.material !== 'trousers') return distance;
      const drift = valueNoise(x * 9, y * 7, z * 9 + seed) * 9;
      distance -=
        Math.sin(y * 38 + x * 14 + drift) * 0.0052 +
        valueNoise(x * 21 + seed, y * 12, z * 21) * 0.012;
      if (dead) {
        const tear = smoothstep(0.745, 0.775, valueNoise(x * 11 + seed * 3, y * 9, z * 11));
        distance += tear * 0.02;
        if (tear > 0.5) surface.material = 'skin';
      }
      return distance;
    },
  };
  return surface;
}

function boundsOf(parts: readonly Capsule[]) {
  const low: [number, number, number] = [FAR_AWAY, FAR_AWAY, FAR_AWAY];
  const high: [number, number, number] = [-FAR_AWAY, -FAR_AWAY, -FAR_AWAY];
  for (const { from, to, fromRadius, toRadius } of parts) {
    const margin = Math.max(fromRadius, toRadius) + 0.04;
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], from[axis] - margin, to[axis] - margin);
      high[axis] = Math.max(high[axis], from[axis] + margin, to[axis] + margin);
    }
  }
  return { low, high };
}

/** A whole figure facing +z. */
export function figure(look: FigureLook, flesh: T.Material): SculptedFigure {
  const { seed } = look;
  const dead = look.dead ?? false;
  const lean = look.lean ?? 0.2;
  const twist = look.twist ?? 0;
  const curl = look.curl ?? { L: 0.3, R: 0.4 };
  const group = new T.Group();
  const parts = torsoParts(look, lean, twist);

  function addLimbs(side: Side) {
    const sign = side === 'L' ? -1 : 1;
    const joints = limbJoints(look, sign, lean, twist);
    parts.push(...limbParts(joints, sign, dead));
    const mesh = addMesh(hand(look, seed + sign, curl[side], -sign), flesh, group);
    const forearm = joints.wrist.clone().sub(joints.elbow);
    const palm = joints.wrist.clone().addScaledVector(forearm.clone().normalize(), 0.045);
    const pointing = forearm.clone().add(vec(0, look.drop ?? -0.03, 0));
    aim(mesh, palm, pointing, (look.roll ?? 0) * sign);
    return { joints, mesh };
  }
  const left = addLimbs('L');
  const right = addLimbs('R');

  const { low, high } = boundsOf(parts);
  const geometry = surfaceNets(
    clothedSurface(parts, dead, seed),
    low,
    high,
    0.0155 * (look.coarseness ?? 1),
    createPainter(look.palette, dead, seed),
    0.0035,
  );
  addMesh(geometry, flesh, group);

  const headGroup = head(look, seed, flesh);
  headGroup.position.set(0, 1.68, lean + 0.065);
  headGroup.rotation.set(...(look.headTurn ?? [0.1, 0, 0.1]));
  headGroup.scale.setScalar(1.08);
  group.add(headGroup);

  return {
    group,
    head: headGroup,
    hands: { L: left.mesh, R: right.mesh },
    joints: { L: left.joints, R: right.joints },
  };
}
