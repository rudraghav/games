// Moves the figures. Poses are worked out live from the zombie's state, so there are no animation
// files: the torso leans and turns, then the arms and legs reach for targets.
import * as T from 'three';
import { BONE_NAMES, type BoneName, type Figure, type Frame } from './cast-rig';
import type { Zombie } from './rules';
import type { Side } from './sculpt';
import { ease, lerp, saturate } from './sculpt-field';

type Target = [x: number, y: number, z: number];

/** Everything a standing pose is made of: hips, torso angles, and where hands and feet go. */
type Stance = {
  hips: Target;
  lean: number;
  twist: number;
  sway: number;
  nod: number;
  turn: number;
  tilt: number;
  hands: Record<Side, Target>;
  feet: Record<Side, Target>;
};

const { PI, abs, cos, max, min, sin } = Math;

/** Mirrors half of the crowd, so neighbours do not move alike. */
const handedness = (zombie: Zombie) => (zombie.id % 2 ? 1 : -1);

/** Slow drift that differs for every zombie. */
const drift = (zombie: Zombie, time: number, phase: number, rate: number) =>
  sin(time * rate + zombie.id * phase);

function walkingStance(zombie: Zombie, time: number): Stance {
  const { id } = zombie;
  const odd = id % 2;
  const wander = (phase: number, rate: number) => drift(zombie, time, phase, rate);
  const run = saturate((zombie.speed - 1.6) / 1.6) * (zombie.moving > 1.6 ? 1 : 0);
  const stride = lerp(0.5, 1.15, run);
  const gait = (zombie.walk / stride) * PI;
  const moving = saturate(zombie.moving * 2);
  const limp = id % 3 === 0 ? 0.45 : 1;
  const sway = sin(gait) * moving;
  const lean = lerp(0.2, 0.42, run) + wander(1.3, 0.9) * 0.04;

  const hands: Stance['hands'] = {
    L: [
      -0.19 + wander(3.1, 1.7) * 0.05,
      1.28 + wander(1.9, 1.1) * 0.12 + odd * 0.12,
      0.62 + wander(2.7, 1.4) * 0.05,
    ],
    R: [
      0.2 + wander(4.3, 1.5) * 0.05,
      1.34 + wander(2.3, 1.2) * 0.12 - odd * 0.16,
      0.6 + wander(3.7, 1.6) * 0.05,
    ],
  };
  if (run) {
    const swing = sin(gait);
    const { L, R } = hands;
    hands.L = [-0.28, lerp(L[1], 1.15 + swing * 0.2, run), lerp(L[2], 0.3 + swing * 0.32, run)];
    hands.R = [0.28, lerp(R[1], 1.15 - swing * 0.2, run), lerp(R[2], 0.3 - swing * 0.32, run)];
  }

  // A limping zombie drags its right foot.
  const foot = (x: number, phase: number, drag: number): Target => [
    x,
    0.1 + max(0, sin(phase)) * lerp(0.09, 0.24, run) * moving * drag,
    cos(phase) * stride * -0.5 * moving * 0.92 * lerp(drag, 1, 0.5) - 0.01,
  ];

  return {
    hips: [sway * 0.045 * (1 - run), 0.93 - 0.03 * moving * abs(cos(gait)) - run * 0.05, 0],
    lean,
    twist: sway * lerp(0.12, 0.25, run),
    sway,
    nod: -0.12 - lean * 0.5 + wander(2.1, 1.3) * 0.08,
    turn: wander(1.1, 0.8) * 0.18,
    tilt: wander(0.7, 0.6) * 0.22 * (1 - run),
    hands,
    feet: { L: foot(-0.125, gait, 1), R: foot(0.125, gait + PI, limp) },
  };
}

/** One fist pounds the boards while the other holds on. */
function breakBoards(stance: Stance, zombie: Zombie, time: number) {
  const cycle = (time * 1.15 + zombie.id * 0.37) % 1;
  const hit = zombie.swing === undefined ? 0 : saturate(1 - (time - zombie.swing) / 0.28);
  const raised = cycle < 0.6 ? ease(cycle / 0.6) : 1 - ease((cycle - 0.6) / 0.4);
  const side = handedness(zombie);
  const pounding: Target = [
    side * 0.16,
    1.3 + raised * 0.5 - hit * 0.15,
    0.42 + (1 - raised) * 0.2 + hit * 0.1,
  ];
  const holding: Target = [-side * 0.24, 1.35 + drift(zombie, time, 3, 2) * 0.06, 0.6];
  stance.hands = side < 0 ? { L: pounding, R: holding } : { L: holding, R: pounding };
  stance.lean = 0.2 + (1 - raised) * 0.14 + hit * 0.1;
}

/** Rears back, then lunges with both arms. */
function attack(stance: Stance, zombie: Zombie) {
  const windUp = saturate(zombie.t / 0.36);
  const slam = saturate((zombie.t - 0.36) / 0.14);
  const recover = saturate((zombie.t - 0.62) / 0.5);
  const up = ease(windUp) * (1 - slam);
  const down = slam * (1 - recover);
  stance.lean = 0.2 - up * 0.22 + down * 0.42;
  stance.hands = {
    L: [lerp(-0.2, -0.12, down), 1.33 + up * 0.2 - down * 0.1, 0.5 - up * 0.14 + down * 0.28],
    R: [lerp(0.22, 0.13, down), 1.35 + up * 0.3 - down * 0.16, 0.5 - up * 0.2 + down * 0.3],
  };
  stance.hips[2] = down * 0.16;
  stance.nod = -0.2 - up * 0.2;
}

/** Thrown backwards with its arms wide. */
function stagger(stance: Stance, zombie: Zombie) {
  const recoil = sin(PI * saturate(zombie.t / 0.55));
  stance.lean -= recoil * 0.62;
  stance.twist += recoil * 0.5 * handedness(zombie);
  stance.hands = {
    L: [-0.5 * recoil - 0.2, 1.25 + recoil * 0.12, 0.4 - recoil * 0.2],
    R: [0.5 * recoil + 0.2, 1.2 + recoil * 0.2, 0.4 - recoil * 0.25],
  };
  stance.hips[2] = -recoil * 0.1;
  stance.nod += recoil * 0.5;
  stance.feet.L[2] -= recoil * 0.25;
}

/** Folds over the sill and brings one leg across after the other. */
function climb(stance: Stance, progress: number) {
  const over = sin(PI * saturate(progress * 1.05));
  const firstLeg = saturate(progress * 2 - 0.1);
  const secondLeg = saturate(progress * 2 - 0.8);
  stance.lean = lerp(0.3, 1.15, over);
  stance.hips[1] = 0.93 - over * 0.28;
  stance.hands = {
    L: [-0.25, 1.02 - over * 0.1, 0.55],
    R: [0.25, 1.02 - over * 0.1, 0.55],
  };
  stance.feet = {
    L: [-0.16, 0.1 + sin(PI * firstLeg) * 0.55, lerp(-0.3, 0.3, firstLeg)],
    R: [0.16, 0.1 + sin(PI * secondLeg) * 0.55, lerp(-0.45, 0.2, secondLeg)],
  };
  stance.nod = -0.7;
}

function flinch(stance: Stance, zombie: Zombie) {
  const jolt = zombie.flinch * zombie.flinch;
  stance.lean -= jolt * (zombie.flinchPart === 'legs' ? -0.16 : 0.24);
  stance.twist += jolt * 0.25 * handedness(zombie);
  stance.nod += zombie.flinchPart === 'head' ? jolt * 0.7 : 0;
}

/** Updates where the legs and the arms hang from, after the torso has moved. */
function updateFrames({ bones, hipsFrame, chestFrame }: Figure) {
  hipsFrame.rotation.copy(bones.hips.quaternion);
  hipsFrame.position.copy(bones.hips.position);
  const { rotation, position } = chestFrame;
  position.copy(bones.spine.position).applyQuaternion(hipsFrame.rotation);
  position.add(hipsFrame.position);
  rotation.copy(hipsFrame.rotation).multiply(bones.spine.quaternion);
  position.add(bones.chest.position.clone().applyQuaternion(rotation));
  rotation.multiply(bones.chest.quaternion);
}

/**
 * Two-bone reach: bends an arm or a leg so that its end arrives at the target, with the middle
 * joint pushed towards `bendTowards`. Returns the rotation of the lower bone in figure space.
 */
function reach(
  { bones, model, reachWork }: Figure,
  frame: Frame,
  upper: `${'upperArm' | 'thigh'}${Side}`,
  lower: `${'forearm' | 'shin'}${Side}`,
  target: Target,
  bendTowards: Target,
) {
  const { root, direction, pole, middle, rest, upperRotation, lowerRotation, inverse } = reachWork;
  const upperLength = model.limbs[upper].length();
  const lowerLength = model.limbs[lower].length();
  frame.rotation.normalize();
  root.copy(bones[upper].position).applyQuaternion(frame.rotation).add(frame.position);
  direction.set(...target).sub(root);
  // Never quite straight, so the joint keeps a side to bend to.
  const distance = min(direction.length(), (upperLength + lowerLength) * 0.995);
  direction.normalize();

  // The middle joint sits `along` the line to the target and `aside` from it.
  const along =
    (upperLength * upperLength - lowerLength * lowerLength + distance * distance) / (2 * distance);
  const aside = Math.sqrt(max(0, upperLength * upperLength - along * along));
  pole.set(...bendTowards);
  pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  middle.copy(direction).multiplyScalar(along).addScaledVector(pole, aside);
  const toEnd = direction.multiplyScalar(distance).sub(middle).normalize();

  rest.copy(model.limbs[upper]).normalize();
  upperRotation.setFromUnitVectors(rest, middle.normalize());
  rest.copy(model.limbs[lower]).normalize();
  lowerRotation.setFromUnitVectors(rest, toEnd);
  bones[upper].quaternion.copy(inverse.copy(frame.rotation).invert()).multiply(upperRotation);
  bones[lower].quaternion.copy(inverse.copy(upperRotation).invert()).multiply(lowerRotation);
  return lowerRotation;
}

function reachArm(figure: Figure, side: Side, target: Target) {
  const outwards = side === 'L' ? -1 : 1;
  reach(figure, figure.chestFrame, `upperArm${side}`, `forearm${side}`, target, [
    outwards * 0.6,
    -0.75,
    -0.15,
  ]);
  figure.bones[`hand${side}`].rotation.set(0.18, 0, 0);
}

function reachLeg(figure: Figure, side: Side, target: Target) {
  const shin = reach(figure, figure.hipsFrame, `thigh${side}`, `shin${side}`, target, [0, 0, 1]);
  // Cancels the leg's rotation, which keeps the sole level.
  figure.bones[`foot${side}`].quaternion.copy(shin.invert());
}

/** Dragging itself along the floor once the legs are gone. */
function crawl(figure: Figure, zombie: Zombie, tilt: number) {
  const { bones } = figure;
  const pull = sin(zombie.walk * 5);
  const grab =
    zombie.state === 'attack'
      ? saturate(zombie.t / 0.4) * (1 - saturate((zombie.t - 0.5) / 0.4))
      : 0;
  bones.hips.position.set(0, 0.17, -0.1);
  bones.hips.rotation.set(1.42, pull * 0.12, 0);
  bones.spine.rotation.set(-0.1, 0, pull * 0.1);
  bones.chest.rotation.set(-0.22 - grab * 0.5, 0, 0);
  bones.head.rotation.set(-0.95, pull * 0.2, tilt);
  updateFrames(figure);
  reachArm(figure, 'L', [-0.26, 0.07 + max(0, pull) * 0.14 + grab * 0.4, 0.95 + pull * 0.24]);
  reachArm(figure, 'R', [0.26, 0.07 + max(0, -pull) * 0.14 + grab * 0.5, 0.95 - pull * 0.24]);
  for (const side of ['L', 'R'] as const) {
    const sign = side === 'L' ? 1 : -1;
    bones[`thigh${side}`].rotation.set(0.12 + sign * pull * 0.1, 0, sign * -0.1);
    bones[`shin${side}`].rotation.set(0.2 + sign * pull * 0.12, 0, 0);
    bones[`foot${side}`].rotation.set(0.8, 0, 0);
  }
}

function applyStance(figure: Figure, stance: Stance) {
  const { bones } = figure;
  const { lean, twist, sway, nod, turn, tilt, hands, feet } = stance;
  bones.hips.position.set(...stance.hips);
  bones.hips.rotation.set(lean * 0.3, twist * 0.5, sway * 0.05);
  bones.spine.rotation.set(lean * 0.35, -twist * 0.7, -sway * 0.04);
  bones.chest.rotation.set(lean * 0.35, -twist * 0.8, tilt * 0.25);
  bones.head.rotation.set(nod, turn, tilt);
  updateFrames(figure);
  reachLeg(figure, 'L', feet.L);
  reachLeg(figure, 'R', feet.R);
  reachArm(figure, 'L', hands.L);
  reachArm(figure, 'R', hands.R);
}

// Lying on the floor: the rest angles of every joint for each way of landing.
const LYING: Record<'faceUp' | 'faceDown', Record<BoneName, Target>> = {
  faceUp: {
    hips: [-1.57, 0, 0],
    spine: [-0.08, 0, 0.1],
    chest: [-0.05, 0.1, 0.1],
    head: [0.25, 0.5, 0.2],
    upperArmL: [0.5, 0, -1.1],
    forearmL: [0.3, 0, -0.3],
    handL: [0.1, 0, 0],
    upperArmR: [-0.3, 0, 0.9],
    forearmR: [0.2, 0, 0.7],
    handR: [0, 0, 0],
    thighL: [-0.35, 0, -0.3],
    shinL: [0.75, 0, 0],
    footL: [0.5, 0, 0],
    thighR: [-0.05, 0, 0.25],
    shinR: [0.12, 0, 0],
    footR: [0.5, 0, 0],
  },
  faceDown: {
    hips: [1.52, 0, 0.1],
    spine: [0.05, 0.1, 0],
    chest: [-0.05, 0, 0.12],
    head: [-0.2, 0.7, 0.1],
    upperArmL: [-1.9, 0, -0.5],
    forearmL: [-0.5, 0, 0],
    handL: [0, 0, 0],
    upperArmR: [-0.3, 0, 0.6],
    forearmR: [-0.6, 0, 0],
    handR: [0, 0, 0],
    thighL: [0.06, 0, -0.2],
    shinL: [0.25, 0, 0],
    footL: [0.9, 0, 0],
    thighR: [-0.5, 0, 0.3],
    shinR: [0.95, 0, 0],
    footR: [0.7, 0, 0],
  },
};

const TORSO_BONES = 3;

/** Remembers the last living pose and which way the killing shot pushed. */
function beginFall(figure: Figure, zombie: Zombie) {
  const { bones, fall } = figure;
  figure.dead = true;
  BONE_NAMES.forEach((name, i) => fall.from[i].copy(bones[name].quaternion));
  fall.hips.copy(bones.hips.position);
  const [pushX, pushZ] = zombie.fall ?? [0, 0];
  const pushedForward = pushX * sin(zombie.yaw) + pushZ * cos(zombie.yaw) > 0;
  fall.faceDown = pushedForward || zombie.crawl;
  fall.seconds = lerp(0.55, 0.85, (zombie.id * 0.37) % 1);
}

/** Every joint goes slack towards a lying pose picked for this body. */
function collapse(figure: Figure, zombie: Zombie) {
  const { bones, fall, mesh } = figure;
  if (!figure.dead) beginFall(figure, zombie);
  const progress = saturate(zombie.t / fall.seconds);
  const drop = progress * progress * (1 + 0.35 * (1 - progress));
  const lying = LYING[fall.faceDown ? 'faceDown' : 'faceUp'];
  // Nudges the limbs and head, so that no two bodies land the same.
  const jitter = (i: number) => (((zombie.id * 7.3 + i * 3.1) % 1) - 0.5) * 0.35;
  const angles = new T.Euler();
  const target = new T.Quaternion();
  BONE_NAMES.forEach((name, i) => {
    const [x, y, z] = lying[name];
    const isLoose = i >= TORSO_BONES;
    angles.set(x + (isLoose ? jitter(i) : 0), y, z + (isLoose ? jitter(i + 9) : 0));
    target.setFromEuler(angles);
    // The joints go limp before the hips reach the floor.
    const slack = saturate(name === 'hips' ? drop : min(1, drop * 1.5));
    bones[name].quaternion.slerpQuaternions(fall.from[i], target, slack);
  });
  const bounce = progress < 1 ? 0 : sin(min(1, (zombie.t - fall.seconds) * 6) * PI) * 0.025;
  bones.hips.position.set(
    fall.hips.x * (1 - drop),
    lerp(fall.hips.y, 0.13, drop) + bounce,
    lerp(fall.hips.z, fall.faceDown ? -0.35 : 0.35, drop),
  );
  if (zombie.headless) bones.head.scale.setScalar(0.02);
  // After seven seconds the body sinks through the floor.
  const sink = zombie.t > 7 ? (zombie.t - 7) * 0.2 : 0;
  mesh.position.y = max(0, zombie.y * (1 - zombie.t * 3)) - sink;
}

/** Puts a figure where its zombie is, in the pose its state calls for. */
export function pose(figure: Figure, zombie: Zombie, time: number) {
  const { bones, mesh } = figure;
  mesh.position.set(zombie.x, zombie.y, zombie.z);
  mesh.rotation.y = zombie.yaw;
  mesh.scale.setScalar(zombie.size);
  if (zombie.state === 'dead') {
    collapse(figure, zombie);
    return;
  }
  figure.dead = false;
  bones.head.scale.setScalar(1);

  const stance = walkingStance(zombie, time);
  if (zombie.crawl) {
    crawl(figure, zombie, stance.tilt);
    return;
  }
  if (zombie.state === 'break') breakBoards(stance, zombie, time);
  if (zombie.state === 'attack') attack(stance, zombie);
  if (zombie.state === 'stagger') stagger(stance, zombie);
  if (zombie.state === 'climb' && zombie.climb) climb(stance, zombie.climb);
  if (zombie.flinch) flinch(stance, zombie);
  applyStance(figure, stance);
}
