import {
  Matrix4,
  Vector3,
  DataTexture,
  LinearMipmapLinearFilter,
  MeshPhongMaterial,
  RepeatWrapping,
  type Scene,
} from 'three';
import type { Body } from './model';
import { Rig } from '../arcade-kit/actors-rig';
import { gaits } from '../arcade-kit/actor-gait';

export type ActorPose = Omit<Body, 'hp'> & {
  attack: number;
  fall: number;
  ally: boolean;
};

// Coat, shadowed folds, skin, trousers and remaining hair. The light on a
// survivor stays blue even in the furnace so friends read at street distance.
const wardrobe = [
  [0x95724a, 0x604639, 0x8e917d, 0x3a4249, 0x372b20],
  [0x405664, 0x2b3744, 0x928e78, 0x4e433f, 0x1b1e24],
  [0x733831, 0x4a2c32, 0xa8a191, 0x363840, 0x382125],
  [0x797c68, 0x423f38, 0x917665, 0x27292c, 0x222021],
  [0x266177, 0x213f50, 0x956446, 0x29343d, 0x302525],
];
const sides = [-1, 1];
const soot = 0x201d20,
  leather = 0x392d28,
  wound = 0x632520,
  bone = 0xd3b889;
const { sin, cos, PI } = Math;

// Soot, streaks and small burns, shared across the rig's lit batches.
// Keep the eyes, headlamps and contact shadows independent of this pigment.
function scorch() {
  let seed = 3752;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < data.length; i += 4) {
    data.fill(149 + 106 * noise(), i, i + 3);
    data[i + 3] = 255;
  }
  for (let i = 0; i < 234; i++) {
    const x = Math.floor(noise() * 128),
      y = Math.floor(noise() * 128);
    const size = noise() ** 4 * 18 + 2;
    const rust = i % 4 === 0;
    for (let j = 0; j < size * size * 1.8; j++) {
      const u = (x + Math.floor((noise() - 0.5) * size * noise())) & 127;
      const v = (y + Math.floor((noise() - 0.2) * size * 1.45 * noise())) & 127;
      const idx = 4 * (128 * v + u);
      const k = 0.35 + 0.65 * noise();
      data[idx] = Math.max(rust ? 97 : 29, data[idx] * k);
      data[idx + 1] = Math.max(20, data[idx + 1] * k);
      data[idx + 2] = Math.max(28, data[idx + 2] * k);
    }
  }
  const map = new DataTexture(data, 128, 128);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

class Crowd extends Rig {
  private readonly skullScale = new Vector3(0.85, 0.96, 1);
  private readonly ground = new Matrix4();
  private readonly hips = new Matrix4();
  private readonly chest = new Matrix4();
  private readonly head = new Matrix4();
  private readonly upper = new Matrix4();
  private readonly lower = new Matrix4();
  private readonly hand = new Matrix4();
  private readonly joint = new Vector3();
  private readonly knee = new Vector3();
  private readonly foot = new Vector3();

  private face(look: number, compact: boolean) {
    const h = this.head;
    const [, , skin, , hair] = wardrobe[look];
    this.part('cloth', skin, h, 0, 0.024, 0.009, 0.217, 0.254, 0.231);
    if (look === 4) {
      this.part('cloth', 0x35464d, h, 0, 0.084, 0.018, 0.258, 0.195, 0.286);
      this.part('plate', 0x1c272d, h, 0, 0.025, -0.088, 0.219, 0.077, 0.084);
      this.part('light', 0x78e8fe, h, 0, 0.027, -0.132, 0.169, 0.022, 0.009);
      this.part('cloth', 0x20313b, h, 0, -0.06, -0.034, 0.186, 0.151, 0.187);
      return;
    }
    // A receding, broken hairline; on one variant the scalp is bare.
    if (look !== 3) {
      this.part('cloth', hair, h, 0, 0.077, 0.036, 0.229, 0.17, 0.218, 0.34, 0.1);
      if (look !== 2)
        this.part('cloth', hair, h, -0.033, 0.103, -0.028, 0.157, 0.081, 0.128, -0.33, 0.28);
      if (look === 2)
        this.part('cloth', hair, h, 0.073, 0.011, 0.053, 0.09, 0.278, 0.113, -0.2, 0.2);
      if (!compact)
        for (let i = 0; i < 4; i++) {
          this.part(
            'fang',
            hair,
            h,
            0.078 - i * 0.008,
            0.069 - i * 0.013,
            -0.051 - i * 0.008,
            0.018,
            0.134,
            0.019,
            PI - 0.42,
            -0.18 + i * 0.09,
          );
        }
    }
    this.part('shaft', skin, h, 0, -0.074, -0.023, 0.159, 0.128, 0.144, 0.13);
    this.part('cloth', wound, h, 0.009, -0.081, -0.092, 0.127, 0.094, 0.044, 0.17, -0.2);
    this.part(
      'cloth',
      0x210f10,
      h,
      0.005,
      -0.08,
      -0.107,
      0.097,
      look === 3 ? 0.075 : 0.052,
      0.033,
      0.1,
      look === 0 ? 0.21 : -0.13,
    );
    if (!compact) {
      this.part('shaft', skin, h, 0, -0.008, -0.109, 0.036, 0.06, 0.04, 0.25);
      this.part('cloth', 0x42282a, h, 0, -0.033, -0.124, 0.022, 0.019, 0.018);
      for (let i = -2; i <= 2; i++) {
        if (i === 1 && look !== 0) continue;
        this.part(
          'plate',
          bone,
          h,
          0.016 * i,
          -0.059 - 0.002 * i,
          -0.124 + 0.001 * i * i,
          0.013,
          0.012 + (i % 2) * 0.003,
          0.009,
          0.13,
          -0.16,
        );
        if (i !== -1)
          this.part(
            'plate',
            0xb99c72,
            h,
            0.014 * i,
            -0.105 - 0.002 * i,
            -0.12,
            0.012,
            0.013,
            0.012,
            -0.21,
            -0.12,
          );
      }
      this.part('shaft', wound, h, 0.071, -0.027, -0.088, 0.029, 0.089, 0.022, 0.33, -0.33);
      this.part('cloth', 0x613631, h, -0.052, 0.085, -0.068, 0.057, 0.066, 0.023, -0.37, 0.31);
      this.part('fang', wound, h, -0.031, 0.053, -0.089, 0.024, 0.095, 0.017, PI - 0.32, 0.33);
      this.part('cloth', 0x503b32, h, 0.068, -0.042, -0.071, 0.042, 0.063, 0.024, 0.22, -0.16);
      this.part('shaft', 0x6f4538, h, -0.049, -0.022, -0.103, 0.01, 0.071, 0.009, 0.19, -0.24);
    }
    for (const s of sides) {
      this.part('cloth', 0x281c1d, h, 0.048 * s, 0.023, -0.091, 0.086, 0.068, 0.052, 0, s * 0.2);
      this.part('cloth', skin, h, 0.05 * s, 0.052, -0.083, 0.107, 0.04, 0.059, 0, s * 0.18);
      this.part('cloth', skin, h, 0.066 * s, -0.02, -0.072, 0.061, 0.039, 0.054, 0, -s * 0.18);
      if (!compact) this.part('cloth', skin, h, 0.103 * s, -0.003, 0.008, 0.043, 0.07, 0.044);
      this.part('light', 0xff541e, h, 0.046 * s, 0.022, -0.117, 0.043, 0.023, 0.018, 0, s * 0.21);
      this.part('light', 0xffee9d, h, 0.046 * s, 0.022, -0.126, 0.022, 0.013, 0.008, 0, s * 0.21);
    }
  }

  // Solve the knees around planted ankles. On collapse the entire hip
  // frame tips onto its back and the knees relax in front of the body.
  private legs(height: number, phase: number, look: number, fall: number) {
    const pants = wardrobe[look][3],
      hips = this.hips;
    for (const side of sides) {
      const swing = side * sin(phase),
        lift = Math.max(0, -side * cos(phase));
      const hip = this.joint.set(side * 0.093, 0, 0);
      const ankle = this.foot.set(
        side * (0.135 + fall * 0.07) + (look === 4 ? 0 : 0.041 * swing),
        0.097 - height + 0.135 * lift * lift,
        (0.243 * swing + (look === 4 ? 0 : 0.071 * side)) * (1 - fall),
      );
      this.hinge(this.knee, hip, ankle, 0.419, 0.13 * side, 0, -1);
      const k = this.knee;
      this.bone('shaft', pants, hips, k, hip, 0.193, 0, 1.07);
      this.part('cloth', pants, hips, k.x, k.y, k.z, 0.168, 0.186, 0.165);
      this.bone('shaft', pants, hips, ankle, k, 0.152, 0, 1.06);
      this.bone('shaft', leather, hips, ankle, k, 0.145, -0.18, 0.24);
      this.bone('shaft', soot, hips, ankle, k, 0.158, 0.21, 0.27);
      if (look < 4) {
        this.bone('shaft', soot, hips, k, hip, 0.183, 0.12, 0.19);
        if (side === (look % 2 === 0 ? 1 : -1)) {
          this.bone('shaft', wound, hips, ankle, k, 0.16, 0.53, 0.94);
          this.bone('shaft', wardrobe[look][2], hips, ankle, k, 0.161, 0.64, 0.79);
          this.part(
            'fang',
            pants,
            hips,
            k.x + 0.067 * side,
            k.y - 0.105,
            k.z,
            0.094,
            0.291,
            0.09,
            PI - 0.1,
            0.12 * side,
          );
        }
      }
      this.part(
        'cloth',
        leather,
        hips,
        ankle.x,
        ankle.y - 0.029,
        ankle.z - 0.061,
        0.162,
        0.133,
        0.294,
        lift * 0.32,
      );
      this.part(
        'plate',
        soot,
        hips,
        ankle.x,
        ankle.y - 0.076,
        ankle.z - 0.061,
        0.144,
        0.038,
        0.264,
        lift * 0.32,
      );
    }
  }

  // Teammate joints follow the actual front grip and trigger. Sharing the
  // enemy swing would detach both hands from the stock on the backswing.
  private grip(side: number, coat: number) {
    const c = this.chest;
    const shoulder = this.joint.set(0.21 * side, 0.49, 0);
    const hand = this.foot.set(side === 1 ? 0.076 : 0.02, 0.381, side === 1 ? -0.258 : -0.514);
    this.hinge(this.knee, shoulder, hand, 0.327, 0.43 * side, -1, 0);
    const elbow = this.knee;
    this.part('cloth', coat, c, shoulder.x, shoulder.y, 0, 0.183, 0.188, 0.18);
    this.bone('shaft', coat, c, elbow, shoulder, 0.155, -0.04, 1.05);
    this.bone('shaft', 0x8ecbcd, c, elbow, shoulder, 0.169, 0.44, 0.58);
    this.part('cloth', 0x26303c, c, elbow.x, elbow.y, elbow.z, 0.147, 0.133, 0.139);
    this.bone('shaft', coat, c, hand, elbow, 0.124, 0, 1.04);
    this.bone('shaft', soot, c, hand, elbow, 0.127, 0, 0.29);
    this.part('cloth', soot, c, hand.x, hand.y, hand.z, 0.126, 0.147, 0.114);
  }

  private arm(
    side: number,
    look: number,
    p: ActorPose,
    reach: number,
    tremor: number,
    compact: boolean,
  ) {
    const [coat, fold, skin] = wardrobe[look],
      { attack } = p;
    const stretch = reach + (1 - reach) * attack;
    const elbow = 0.29 + 1.65 * stretch + tremor;
    const upper = this.frame(
      this.upper,
      this.chest,
      0.214 * side,
      0.49,
      0,
      0.129 * side,
      elbow,
      side * (0.18 + 0.12 * tremor + 0.54 * p.fall),
    );
    this.part('cloth', coat, upper, 0, -0.02, 0, 0.184, 0.198, 0.187);
    const torn = side === (look % 2 === 1 ? 1 : -1);
    if (torn) {
      this.part('shaft', skin, upper, 0, -0.174, 0, 0.124, 0.267, 0.119);
      this.part('shaft', wound, upper, 0, -0.144, 0, 0.131, 0.093, 0.125, 0.37);
      for (let i = 0; i < 3; i++)
        this.part(
          'fang',
          i % 2 ? fold : coat,
          upper,
          side * 0.064,
          -0.116,
          -0.064 + 0.054 * i,
          0.054,
          0.216 + 0.049 * i,
          0.078,
          PI + 0.09,
          0.28 * side,
        );
    } else {
      this.part('shaft', coat, upper, 0, -0.156, 0, 0.161, 0.276, 0.155);
      this.part('shaft', fold, upper, 0, -0.212, 0, 0.167, 0.045, 0.16, tremor);
    }
    if (!compact) {
      this.part('fang', fold, upper, 0.06 * side, -0.258, 0, 0.047, 0.194, 0.095, PI + 0.14, 0.13);
      this.part('cloth', wound, upper, side * 0.039, -0.183, -0.056, 0.064, 0.088, 0.044);
    }
    const lower = this.frame(
      this.lower,
      upper,
      0,
      -0.3,
      0,
      0,
      0.8 - 0.67 * stretch + 0.42 * tremor,
      -side * 0.09,
    );
    this.part('cloth', skin, lower, 0, 0, 0, 0.124, 0.131, 0.124);
    this.part('shaft', skin, lower, 0, -0.142, 0, 0.095, 0.29, 0.096);
    if (!torn && look !== 0) {
      this.part('shaft', coat, lower, 0, -0.065, 0, 0.138, 0.199, 0.138);
      this.part('fang', fold, lower, 0.048 * side, -0.17, 0, 0.061, 0.202, 0.09, PI, 0.12 * side);
    }
    this.part('shaft', wound, lower, 0, -0.211, 0, 0.099, 0.061, 0.099, 0.21, 0.18);
    const hand = this.frame(
      this.hand,
      lower,
      0,
      -0.283,
      0,
      side * 0.38,
      -0.52 + 0.45 * attack,
      -0.12 * side,
    );
    this.part('cloth', skin, hand, 0, -0.052, 0, 0.099, 0.15, 0.068);
    if (!compact) {
      this.part(
        'shaft',
        skin,
        hand,
        -0.054 * side,
        -0.06,
        0.011,
        0.031,
        0.089,
        0.032,
        -0.58,
        -side * 0.44,
      );
      for (let i = 0; i < 4; i++) {
        const dx = i - 1.5;
        this.part(
          'shaft',
          i === 3 ? wound : skin,
          hand,
          dx * 0.031,
          -0.133,
          0.019,
          0.022,
          0.105 - 0.017 * Math.abs(dx),
          0.023,
          -0.43,
          dx * 0.26,
        );
      }
    }
  }

  draw(p: ActorPose, time: number, compact: boolean) {
    const { id, ally, attack, hit, fall } = p;
    const look = ally ? 4 : Math.abs(id) % 4;
    const [coat, fold, skin, pants] = wardrobe[look];
    const phase = (p.walk * 2 * PI) / (ally ? gaits.runner.stride : gaits.walker.stride) + id * 2.7;
    const shiver = sin(time * 3.3 + id * 0.82),
      sway = cos(phase);
    const down = 1 - (1 - fall) ** 2;
    const stoop = ally ? 0 : 0.026 + 0.025 * sin(phase + id);
    const height = 0.895 - 0.041 * sway * sway - stoop;
    const ground = this.frame(this.ground, null, p.x, p.y, p.z, -p.yaw);
    this.part('shadow', 0x120c13, ground, 0, 0.016, 0, 1.29, 1, 1.01 + down * 1.57);
    this.wash(0xff4324, hit * 0.45);
    const hips = this.frame(
      this.hips,
      ground,
      0,
      height * (1 - down) + 0.154 * down,
      0.18 * down,
      0,
      PI * 0.5 * down,
    );
    this.legs(height, phase, look, down);
    const lean = ally
      ? -0.11
      : -0.31 - 0.04 * (look % 3) - 0.139 * attack + 0.29 * hit + 0.062 * shiver;
    const c = this.frame(
      this.chest,
      hips,
      0,
      0,
      0,
      (ally ? 0.12 : 0.24) * sin(phase),
      lean * (1 - down),
      ally ? sway * 0.06 : (0.126 * sway + (look % 2 ? 0.098 : -0.098)) * (1 - down),
    );
    this.part('cloth', pants, c, 0, 0.009, 0, 0.409, 0.28, 0.291);
    this.part('shaft', coat, c, 0, 0.321, 0, 0.427, 0.479, 0.294);
    this.part('cloth', coat, c, 0, 0.428, 0, 0.515, 0.331, 0.318);
    this.part('shaft', leather, c, 0, 0.084, 0, 0.382, 0.071, 0.289);
    this.part('plate', 0x928471, c, 0, 0.087, -0.14, 0.071, 0.048, 0.016);
    this.part('shaft', skin, c, 0, 0.603, -0.027, 0.143, 0.19, 0.138, -0.31);
    this.part('cloth', fold, c, 0, 0.551, 0.003, 0.282, 0.141, 0.262);
    if (ally) {
      this.part('plate', 0x283437, c, 0, 0.364, 0, 0.356, 0.341, 0.333);
      this.part('plate', 0x333f42, c, 0, 0.365, 0.192, 0.314, 0.305, 0.144);
      this.part('light', 0x6ff4ff, c, 0, 0.452, 0.268, 0.218, 0.032, 0.009);
      this.part('plate', soot, c, 0.064, 0.468, -0.358, 0.079, 0.135, 0.583, -0.09);
      this.part('shaft', soot, c, 0.064, 0.447, -0.715, 0.044, 0.206, 0.044, 1.551);
      this.part('plate', 0x414850, c, 0.064, 0.487, -0.358, 0.086, 0.052, 0.476);
      this.part('plate', 0x303841, c, 0.064, 0.34, -0.34, 0.058, 0.229, 0.087, 0.13);
      this.part('plate', 0x121928, c, 0.064, 0.557, -0.29, 0.071, 0.06, 0.097);
      this.part('shaft', 0x414850, c, 0.064, 0.447, -0.79, 0.064, 0.089, 0.064, 1.551);
      for (const side of sides)
        this.part('plate', 0x535f60, c, 0.111 * side, 0.343, -0.172, 0.087, 0.147, 0.094);
    } else {
      this.part('shaft', fold, c, 0, 0.158, 0, 0.383, 0.069, 0.288, 0.09, 0.12);
      this.part('cloth', wound, c, -0.04, 0.46, -0.134, 0.169, 0.182, 0.055, 0.17, -0.39);
      this.part('cloth', 0x3e1e1c, c, -0.055, 0.465, -0.151, 0.078, 0.115, 0.033, 0.17, -0.48);
      // Remains of a jacket cling to one side of the waist. Uneven
      // hems, exposed limbs and bent spines survive as a silhouette.
      const tornSide = look % 2 === 0 ? 1 : -1;
      this.part(
        'cloth',
        coat,
        c,
        tornSide * 0.127,
        0.077,
        -0.018,
        0.176,
        0.323,
        0.249,
        lean * 0.4,
        -0.126 * tornSide,
      );
      for (let i = 0; i < 4; i++) {
        const length = 0.282 - 0.027 * i + 0.112 * sin(id + i * 2);
        this.part(
          'fang',
          i === 2 ? fold : coat,
          c,
          tornSide * (0.104 + 0.033 * i),
          0.061 - length * 0.34,
          -0.125 + i * 0.034,
          0.098,
          length,
          0.08,
          PI + lean + 0.09 * i,
          0.16 * tornSide,
        );
      }
      for (const s of sides) {
        this.part('plate', fold, c, 0.067 * s, 0.525, -0.136, 0.04, 0.149, 0.022, -0.17, -0.39 * s);
        this.part(
          'fang',
          coat,
          c,
          s * 0.12,
          0.104,
          -0.095,
          0.081,
          0.214,
          0.04,
          PI + 0.09,
          s * 0.17,
        );
      }
      if (!compact) {
        for (let i = 0; i < 4; i++) {
          this.part(
            'fang',
            wound,
            c,
            -0.087 + 0.025 * i,
            0.364 - i * 0.013,
            -0.149,
            0.014,
            0.082 + i * 0.021,
            0.018,
            PI - 0.14,
            -0.08 * i,
          );
          this.part(
            'plate',
            fold,
            c,
            0.089,
            0.251 + i * 0.012,
            -0.14,
            0.129,
            0.009,
            0.012,
            0.2,
            0.29,
          );
        }
      }
    }
    this.frame(
      this.head,
      c,
      0,
      ally ? 0.737 : 0.754,
      ally ? -0.075 : -0.106,
      shiver * 0.1,
      (ally ? 0.1 : -lean - 0.063) + hit * 0.42,
      ally ? 0 : 0.15 * shiver + (look - 1.5) * 0.186,
    );
    if (!ally) this.head.scale(this.skullScale);
    this.face(look, compact);
    for (const side of sides) {
      if (ally) {
        this.grip(side, coat);
        continue;
      }
      const high = side === (look % 2 === 0 ? 1 : -1);
      const reach = (high ? 0.77 : 0.29) + side * 0.151 * sin(phase) + 0.109 * shiver;
      this.arm(side, look, p, reach, 0.14 * sin(time * 4 + side + id), compact);
    }
  }
}

export function createActors(scene: Scene) {
  const rig = new Crowd();
  const texture = scorch();
  for (const mesh of rig.meshes)
    if (mesh.material instanceof MeshPhongMaterial) mesh.material.map = texture;
  scene.add(...rig.meshes);
  return (poses: ActorPose[], time: number) => {
    for (const mesh of rig.meshes) mesh.count = 0;
    // Save fine finger and tooth detail for live actors. Place them in the
    // shared instance buffers first so falling bodies can't displace them.
    for (const falling of [false, true]) {
      for (const p of poses)
        if (falling ? p.fall > 0 : p.fall <= 0) rig.draw(p, time, falling || poses.length > 48);
    }
    for (const mesh of rig.meshes) mesh.upload();
  };
}
