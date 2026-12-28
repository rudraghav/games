import {
  DynamicDrawUsage,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import { EMOTE_MS, type Emote } from './model/emotes';
import type { DanceStep } from './model/party-dance';
import type { SpecPerson } from './model/scene-spec';
import { paintedColour } from './salon-colour';

// One shared mesh for all visible guests. The view is steep, so the body leans back
// slightly and the head turns up, keeping the eyes visible from the room camera.
const material = (hex: string) => paintedColour('#' + hex);
const skin = ['a75c41', 'df9162', '824735', 'ffbd8c', 'c47e57', 'f0a67c'].map(material);
const hair = ['201923', '352029', '482c28', '271d27', '693b29', '1e2030'].map(material);
const coats = ['168e83', 'e24a3f', 'daa038', '8754bb', '2968ac', 'af385f', '1d819f', '7048a0'].map(
  material,
);
const trim = ['7edac6', 'ffb351', 'fbe9a6', 'd8aff4', '6cbdea', 'f69b9b', '78d3db', 'ffc787'].map(
  material,
);
const ink = material('18152a'),
  sole = material('efe1c0'),
  white = material('fff4df'),
  gold = material('ffc452'),
  rose = material('9f413c');
const jeans = ['24283e', '293e5f', '463755', '263844'].map(material);
const partsPerGuest = 64;
const up = new Vector3(0, 1, 0);

type Pose = {
  x: number;
  y: number;
  z: number;
  scale: number;
  lean: number;
  yaw: number;
  tilt: number;
  now: number;
  seated: boolean;
  still: boolean;
  detail: boolean;
  step?: DanceStep;
  beat: number;
  gesture?: Emote['id'] | null;
  elapsed: number;
};
function seedOf(id: string) {
  let n = 17;
  for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
  return n >>> 0;
}
type Track = {
  x: number;
  z: number;
  time: number;
  phase: number;
  speed: number;
  turn: number;
  seed: number;
  name: string;
  avatar: number;
};

export class GuestFigures {
  readonly mesh: InstancedMesh<SphereGeometry, MeshLambertMaterial>;
  private readonly root = new Object3D();
  private readonly head = new Object3D();
  private readonly part = new Object3D();
  private readonly direction = new Vector3();
  private readonly tracks = new Map<string, Track>();
  // Read immediately after posing each guest to attach the badge, cup and tap target.
  readonly face = new Vector3();
  readonly hand = new Vector3();
  constructor(capacity: number) {
    this.mesh = new InstancedMesh(
      new SphereGeometry(1, 10, 7),
      new MeshLambertMaterial(),
      capacity * partsPerGuest,
    );
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.setColorAt(0, white);
    this.mesh.instanceColor!.setUsage(DynamicDrawUsage);
    this.begin();
  }
  begin() {
    this.mesh.count = 0;
  }
  finish(seen: ReadonlySet<string>) {
    for (const id of this.tracks.keys()) if (!seen.has(id)) this.tracks.delete(id);
    if (!this.mesh.count) return;
    for (const attr of [this.mesh.instanceMatrix, this.mesh.instanceColor!]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.mesh.count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
  dispose() {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.tracks.clear();
  }
  private draw(colour: typeof ink, parent: Object3D) {
    const { part, mesh } = this;
    part.updateMatrix();
    part.matrix.premultiply(parent.matrix);
    mesh.setMatrixAt(mesh.count, part.matrix);
    mesh.setColorAt(mesh.count++, colour);
  }
  private oval(
    c: typeof ink,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    parent = this.root,
  ) {
    const { part } = this;
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(0, 0, roll);
    this.draw(c, parent);
  }
  private limb(
    c: typeof ink,
    x: number,
    y: number,
    z: number,
    endX: number,
    endY: number,
    endZ: number,
    r: number,
  ) {
    const { part, direction } = this;
    direction.set(endX - x, endY - y, endZ - z);
    part.position.set((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2);
    part.scale.set(r, direction.length() / 2 + r * 0.68, r);
    part.quaternion.setFromUnitVectors(up, direction.normalize());
    this.draw(c, this.root);
  }

  // Gait comes from distance actually travelled, including remote interpolation.
  // A teleport or a long hidden interval never plays a burst of catch-up steps.
  private walk(p: SpecPerson, a: Pose) {
    let t = this.tracks.get(p.id);
    if (!t || t.name !== p.name || t.avatar !== p.avatar) {
      // A profile change must not leave a permanent account-only visual signature.
      const seed = seedOf(JSON.stringify([p.id, p.name, p.avatar]));
      t = {
        x: p.x, z: p.z, time: a.now, phase: 0, speed: 0, turn: 0,
        name: p.name, avatar: p.avatar, seed,
      };
      this.tracks.set(p.id, t);
    }
    const dx = p.x - t.x,
      dz = p.z - t.z,
      dt = (a.now - t.time) / 1000,
      d = Math.hypot(dx, dz);
    if (a.still || p.seated || dt <= 0 || dt > 0.2 || d > 0.8) {
      t.turn = t.speed = t.phase = 0;
    } else {
      const smooth = 1 - Math.exp(-16 * dt);
      t.speed += (Math.min(1, d / (dt * 2.3)) - t.speed) * smooth;
      t.phase += d * 5.2;
      t.turn +=
        (((dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)) / Math.max(d, dt)) * 0.52 - t.turn) *
        smooth;
    }
    t.x = p.x;
    t.z = p.z;
    t.time = a.now;
    return t;
  }

  add(p: SpecPerson, a: Pose) {
    const t = this.walk(p, a),
      seed = t.seed,
      style = (seed >>> 9) % 5;
    const colour = (p.avatar & 3) + 4 * (seed % 2);
    const jacket = coats[colour],
      edging = trim[colour],
      denim = jeans[(seed >>> 14) % 4];
    const tone = skin[(seed >>> 5) % skin.length],
      locks = hair[(seed >>> 18) % hair.length];
    const beat = a.still ? 0 : Math.sin(Math.PI * a.beat);
    const action = a.elapsed >= 0 && a.elapsed < EMOTE_MS && !a.still ? a.gesture : null;
    const pulse = action ? Math.sin((Math.PI * a.elapsed) / EMOTE_MS) : 0;
    const wave = Math.sin(a.elapsed * 0.015) * pulse;
    const dance = a.still ? undefined : a.step;
    const swing = dance ? beat : Math.sin(t.phase) * t.speed;
    const hip = a.seated ? 0.145 : 0.59;
    const { root, head } = this;
    root.position.set(a.x, a.y, a.z);
    root.rotation.set(-a.tilt, a.yaw + t.turn, a.lean, 'YXZ');
    root.scale.setScalar(a.scale);
    root.updateMatrix();

    this.oval(denim, 0, hip, 0, 0.225, 0.151, 0.163);
    this.oval(jacket, 0, hip + 0.266, 0, 0.264, 0.315, 0.185);
    const tee = (seed >>> 12) % 3;
    this.oval(
      tee === 0 ? ink : tee === 1 ? edging : white,
      0,
      hip + 0.28,
      0.112,
      tee === 1 ? 0.18 : 0.122,
      0.236,
      0.088,
    );
    if (a.detail && tee === 1) {
      this.oval(ink, 0, hip + 0.225, 0.192, 0.128, 0.027, 0.012);
      this.oval(white, 0, hip + 0.272, 0.195, 0.139, 0.023, 0.011);
    }
    this.oval(tone, 0, hip + 0.52, 0, 0.122, 0.151, 0.12);
    if (a.detail) {
      this.oval(gold, 0, hip + 0.32, 0.202, 0.034, 0.042, 0.016);
      this.oval(ink, 0, hip + 0.05, 0, 0.232, 0.057, 0.181);
    }
    for (let s = -1; s <= 1; s += 2) {
      const leg = s * swing,
        lift = Math.max(0, leg) * 0.116;
      const kneeX = s * (a.seated ? 0.203 : 0.136),
        kneeY = a.seated ? hip - 0.017 : 0.34 + lift;
      const ankleX = s * (0.158 + (dance ? 0.073 * leg : 0)),
        ankleY = a.seated ? hip - 0.1 : 0.12 + lift;
      const ankleZ = a.seated ? 0.48 : leg * 0.194;
      this.limb(denim, s * 0.109, hip, 0, kneeX, kneeY, 0.06 + ankleZ * 0.57, 0.106);
      this.limb(denim, kneeX, kneeY, 0.06 + ankleZ * 0.57, ankleX, ankleY, ankleZ, 0.088);
      this.oval(sole, ankleX, ankleY - 0.045, ankleZ + 0.054, 0.108, 0.049, 0.156);
      this.oval(ink, ankleX, ankleY + 0.002, ankleZ + 0.035, 0.105, 0.08, 0.147);
      if (a.detail) {
        this.oval(edging, ankleX, ankleY + 0.044, ankleZ + 0.121, 0.074, 0.029, 0.056);
        this.limb(edging, s * 0.148, hip + 0.465, 0.13, s * 0.076, hip + 0.29, 0.17, 0.035);
      }

      // Hands swing opposite the leading foot. Raised drinks take priority over claps.
      const holding = s === 1 && p.held;
      const salute = (action === 'wave' && s < 0) || action === 'cheer' || action === 'dance';
      const toast = s === 1 && (action === 'clink' || action === 'toast');
      const reach =
        dance === 'bounce'
          ? 0.73 + s * beat * 0.26
          : dance === 'sway'
            ? 0.44 + s * beat * 0.32
            : dance === 'spin'
              ? 0.58
              : 0;
      const raise = salute || toast ? pulse : holding ? 0 : reach;
      const ex = s * (0.334 + raise * 0.13),
        ey = hip + 0.23 + raise * 0.26,
        ez = -leg * 0.075;
      let hx = s * (0.345 + raise * 0.1) + wave * (salute ? 0.115 : 0);
      let hy = hip + 0.05 + raise * 0.73,
        hz = 0.11 - leg * 0.17;
      if (holding) {
        hy = hip + 0.32 + raise * 0.38;
        hz = 0.245;
        hx = 0.406;
      } else if (action === 'clap' || action === 'laugh') {
        hx = s * (0.152 + 0.08 * wave);
        hy = hip + 0.34;
        hz = 0.305;
      } else if (a.seated && !dance && !salute) {
        hx = s * 0.209;
        hy = hip + 0.12;
        hz = 0.3;
      }
      this.limb(jacket, s * 0.199, hip + 0.418, 0, ex, ey, ez, 0.105);
      this.limb(jacket, ex, ey, ez, hx, hy, hz, 0.084);
      if (a.detail)
        this.oval(
          edging,
          hx * 0.82 + ex * 0.18,
          hy * 0.82 + ey * 0.18,
          hz * 0.82 + ez * 0.18,
          0.086,
          0.078,
          0.079,
        );
      this.oval(tone, hx, hy, hz + 0.022, 0.079, 0.091, 0.08);
      if (s === 1) this.hand.set(hx, hy + 0.093, hz + 0.11).applyMatrix4(root.matrix);
    }

    head.position.set(0, hip + 0.78, 0.023);
    head.rotation.set(
      -0.35 - (action === 'laugh' ? pulse * 0.16 : 0),
      -t.turn * 0.35,
      -a.lean * 0.4,
      'YXZ',
    );
    head.updateMatrix();
    head.matrix.premultiply(root.matrix);
    this.face.setFromMatrixPosition(head.matrix);
    const oval = (
      c: typeof ink,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r = 0,
    ) => this.oval(c, x, y, z, w, h, d, r, head);
    oval(locks, 0, 0.07, -0.064, 0.335, 0.343, 0.281);
    oval(tone, 0, -0.015, 0.044, 0.303, 0.306, 0.277);
    for (let s = -1; s <= 1; s += 2) {
      oval(tone, s * 0.292, -0.045, 0.039, 0.061, 0.077, 0.055);
      oval(ink, s * 0.111, -0.017, 0.293, 0.033, 0.05, 0.025);
      if (a.detail) {
        oval(white, s * 0.111 - 0.007, 0.001, 0.313, 0.01, 0.013, 0.008);
        oval(locks, s * 0.12, 0.061, 0.29, 0.056, 0.014, 0.016, s * 0.045);
        oval(gold, s * 0.309, -0.095, 0.084, 0.026, 0.026, 0.023);
      }
    }
    const smiling = p.speaking || dance || action;
    const smileWidth = smiling ? 0.046 : 0.035;
    for (let sign = -1; sign <= 1; sign += 2)
      oval(
        rose,
        sign * smileWidth * 0.75,
        -0.14,
        0.293,
        smileWidth,
        smiling ? 0.027 : 0.015,
        0.012,
        sign * 0.36,
      );
    if (smiling && a.detail) oval(white, 0, -0.132, 0.305, 0.052, 0.012, 0.009);
    if (a.detail) oval(tone, 0, -0.073, 0.314, 0.03, 0.034, 0.031);
    oval(locks, 0, 0.226, 0.047, 0.331, 0.179, 0.278);
    if (style === 0) {
      oval(jacket, 0, 0.25, 0.065, 0.344, 0.204, 0.302);
      oval(edging, 0, 0.187, 0.263, 0.324, 0.043, 0.197);
    } else if (style === 1) {
      oval(locks, 0.137, 0.389, -0.059, 0.168, 0.17, 0.166);
      oval(edging, 0.095, 0.307, 0.026, 0.158, 0.041, 0.164, -0.23);
      oval(locks, -0.097, 0.208, 0.239, 0.206, 0.103, 0.089, 0.34);
    } else if (style === 2) {
      for (let i = -2; i <= 2; i++)
        oval(locks, i * 0.133, 0.289 - i * i * 0.035, 0.174 - i * i * 0.034, 0.134, 0.151, 0.14);
    } else {
      oval(locks, 0.068, 0.206, 0.222, 0.251, 0.111, 0.112, -0.31);
      for (let s = -1; s <= 1; s += 2) {
        if (style === 3) oval(locks, s * 0.268, -0.039, -0.03, 0.104, 0.297, 0.18, s * 0.13);
        else {
          oval(ink, s * 0.324, 0.009, 0.037, 0.082, 0.128, 0.118);
          oval(edging, s * 0.357, 0.009, 0.084, 0.052, 0.09, 0.077);
        }
      }
    }
  }
}
