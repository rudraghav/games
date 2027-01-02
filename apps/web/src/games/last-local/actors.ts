import { gaits } from '../arcade-kit/actor-gait';
import { fallenCast } from './actors-fall';
import { lootCast } from './actor-loot';
import type { splatter } from './splatter';
import { actionTravel, recoil, shoulderTravel } from './combat-motion';
import { eliteGear } from './actors-elite';
import { elites } from './elites';
import type { Mob } from './sim-model';
import { Matrix4, Vector3, type Scene } from 'three';
import { carriedGun, brassCast } from './actors-gun';
import { headwear, appearanceCode, jacket as coat, locks, pallor } from './actors-wardrobe';
import type { View } from './world';
import { Rig } from '../arcade-kit/actors-rig';
import { bossFor, bossPhase, bossRushing, bossWarnings } from './bosses';
import type { Arena, Body, Enemy, EnemyKind, Player, State } from './types';

const halfPi = Math.PI / 2;
const sides = [-1, 1];
const ink = 0x1b1926,
  trouser = 0x333950,
  boot = 0x433232,
  slate = 0x565675;
const skin = 0xb95f39,
  jacket = 0xffac13,
  seam = 0xcb5209,
  yolk = 0xffcb29;
const glass = 0x51e7ff,
  pearl = 0xffefd5,
  steel = 0x8295a7,
  coral = 0xff2844,
  ember = 0xff5c29;

// One clear body colour for each type that does something special, the same as in 2D: red runs, green
// spits, orange charges, purple hits hard. Walkers keep their mixed street clothes.
const monsters: Record<EnemyKind, { size: number; hide: number; accent: number; eyes: number }> = {
  walker: { size: 0.93, hide: 0x464373, accent: 0x99304a, eyes: coral },
  runner: { size: 0.83, hide: 0x9a2c30, accent: 0xf0524a, eyes: 0xffb347 },
  spitter: { size: 0.97, hide: 0x2a7050, accent: 0x6fd45c, eyes: 0xd1ff47 },
  charger: { size: 1.09, hide: 0x9a4a22, accent: 0xf08a34, eyes: 0xff5925 },
  brute: { size: 1.32, hide: 0x5f4386, accent: 0xa27ddb, eyes: coral },
  boss: { size: 1.64, hide: 0x623376, accent: 0xeb396c, eyes: 0xffde5d },
};

const tau = 2 * Math.PI;
const angleDelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Figure = Enemy &
  Partial<Pick<Mob, 'charge'>> &
  Pick<Mob, 'elite' | 'champion' | 'secondSalvo' | 'impactAngle'>;
type Gait = {
  phase: number;
  energy: number;
  x: number;
  y: number;
  time: number;
  yaw: number;
  contact: number;
  reach: number;
};

class Cast extends Rig {
  private readonly ground = new Matrix4();
  private readonly shadeFrame = new Matrix4();
  private readonly shadowAngle: number;
  private readonly shadowSlope: number;

  constructor(sun: Vector3) {
    super();
    this.shadowAngle = Math.atan2(-sun.x, -sun.z);
    this.shadowSlope = Math.min(1.25, Math.hypot(sun.x, sun.z) / Math.max(0.01, sun.y));
  }

  // Project the body onto the same ground plane and along the same key
  // as cover. Keep the heel anchored when the head dips or a hit lands.
  private contact(p: Body, size: number, width: number, height: number) {
    const reach = this.shadowSlope * height;
    const shadow = this.frame(this.shadeFrame, null, p.x, 0.012, p.y, this.shadowAngle, 0, 0, size);
    this.part('shadow', 0x0d071b, shadow, 0, 0, reach * 0.39, width, 1, 1.17 + reach * 1.22);
  }
  private readonly trunk = new Matrix4();
  private readonly head = new Matrix4();
  private readonly tool = new Matrix4();
  private readonly joint = new Vector3();
  private readonly bend = new Vector3();
  private readonly end = new Vector3();
  private readonly impact = new Vector3();
  private readonly gripSpace = new Matrix4();
  private readonly pelvis = new Matrix4();
  private readonly motion = new Matrix4();
  private still = false;
  private compact = false;
  // A fractional frame can supply a presentation copy of an actor. Keep
  // one continuous gait for its ID, even when a neighbouring mob dies.
  private readonly strides = new Map<number, Gait>();

  retire(time: number) {
    for (const [id, stride] of this.strides) if (stride.time !== time) this.strides.delete(id);
  }

  // Strike bearings are world-space directions of travel. Convert to the
  // actor's right/forward basis before posing the spine. Feet stay on the
  // ground and the barrel remains independent. No hitbox is displaced.
  private flinch(body: Body & { impactAngle?: number }, strength: number) {
    if (!strength || body.impactAngle === undefined) return this.impact.set(0, 0, -strength);
    const angle = body.angle - body.impactAngle;
    return this.impact.set(Math.sin(angle) * strength, 0, Math.cos(angle) * strength);
  }

  // The front foot plants, rolls through a straight support phase and swings
  // back to the front. Match the duration of foot contact to travel speed.
  private walk(
    body: Body,
    scale: number,
    time: number,
    heavy: boolean,
    hero: boolean,
    dash = 0,
    tempo = 1,
  ) {
    let step = this.strides.get(body.id);
    if (!step || time < step.time) {
      step = {
        phase: (body.id * 0.382) % 1,
        energy: 0,
        x: 0,
        y: 1,
        time,
        yaw: body.angle,
        contact: 0.5,
        reach: 0,
      };
      this.strides.set(body.id, step);
    }
    // Keep aim authoritative under reduced motion. A running phase left over
    // from a previous setting must not keep pumping the shoulders or legs.
    if (this.still) {
      step.energy = step.reach = 0;
      step.yaw = body.angle;
      step.time = time;
      step.x = step.y = 0;
      return this.legs(this.ground, step, heavy, hero, 0);
    }
    const dt = Math.min(0.08, time - step.time);
    step.time = time;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > 0.01) {
      // Passing through a neutral stance on a hard reversal keeps planted
      // boots from snapping across one another. Never filter the barrel.
      const blend = step.energy < 0.02 ? 1 : 1 - Math.exp(-dt * 28);
      step.x += (body.vx / speed - step.x) * blend;
      step.y += (body.vy / speed - step.y) * blend;
    }
    const travel = Math.min(speed / scale, hero ? 7.4 : 6.5);
    const gain = Math.min(1, travel / (hero ? 3.7 : 2.4));
    step.energy += (gain - step.energy) * (1 - Math.exp(-dt * 20));
    step.contact = 0.5 - 0.23 * Math.min(1, travel / 5.8);
    const cadence = hero ? 1 : 0.91 + ((appearanceCode(body.id) >>> 10) & 15) * 0.012;
    const frequency = Math.min(3.2, ((heavy ? 0.8 : 1.1) + 0.245 * travel) * cadence * tempo);
    const reach = Math.min(0.337, (travel * step.contact) / (2 * frequency));
    step.reach += (reach - step.reach) * (1 - Math.exp(-dt * 23));
    step.phase = (step.phase + dt * frequency * Math.min(1, step.energy * 6) * (1 - dash)) % 1;

    // Legs can sidestep while the rifle follows the cursor without filtering.
    // Turn the hips only part way toward travel so a retreat remains a backpedal.
    if (hero) {
      const sideways = step.x * Math.sin(body.angle) - step.y * Math.cos(body.angle);
      const target = body.angle - sideways * step.energy * 0.86;
      const yaw = step.yaw + angleDelta(target - step.yaw) * (1 - Math.exp(-dt * 15));
      step.yaw = body.angle + Math.max(-1.12, Math.min(1.12, angleDelta(yaw - body.angle)));
    } else step.yaw = body.angle;
    const frame = hero
      ? this.frame(this.pelvis, this.ground, 0, 0, 0, body.angle - step.yaw)
      : this.ground;
    return this.legs(frame, step, heavy, hero, dash);
  }

  private legs(g: Matrix4, step: Gait, heavy: boolean, hero: boolean, dash: number) {
    const { phase, x, y, energy, contact, yaw } = step;
    const lateral = x * Math.sin(yaw) - y * Math.cos(yaw);
    const forward = x * Math.cos(yaw) + y * Math.sin(yaw);
    const rise = Math.cos((phase - contact / 2) * 2 * tau);
    const height = 0.718 - (heavy ? 0.05 : 0) - 0.031 * energy * rise - 0.168 * dash;
    const cloth = hero ? trouser : 0x342939;
    const width = heavy ? 0.27 : 0.206;
    for (const s of sides) {
      const cycle = s > 0 ? phase : (phase + 0.5) % 1;
      const swing = Math.max(0, (cycle - contact) / (1 - contact));
      const lift = Math.sin(swing * Math.PI) * energy * (1 - dash);
      const roll = cycle < contact ? 1 - (2 * cycle) / contact : -Math.cos(swing * Math.PI);
      const stride = roll * step.reach * (1 - dash) + s * dash * 0.33;
      // Keep the boots apart even when the player reverses aim in a dash.
      const footX = s * Math.max(width / 2, (heavy ? 0.235 : 0.174) + s * lateral * stride * 0.68);
      const footZ = s * (0.042 + 0.048 * Math.abs(lateral)) + stride * forward;
      const footY = 0.115 + 0.204 * lift + (s < 0 ? 0.135 : 0.019) * dash;
      const hip = this.joint.set(s * (heavy ? 0.147 : 0.106), height, 0);
      const ankle = this.end.set(footX, footY, footZ + 0.095 * lift * Math.abs(lateral));
      const knee = this.hinge(this.bend, hip, ankle, 0.378, s * 0.28, 0, 1);
      this.bone('shaft', cloth, g, knee, hip, width * 1.12, -0.12, 1.12);
      if (!this.compact)
        this.part(
          'cloth',
          hero ? 0x4c5264 : slate,
          g,
          knee.x,
          knee.y,
          knee.z + 0.021,
          width,
          width * 1.06,
          width,
        );
      this.bone('shaft', hero ? cloth : 0x835b63, g, ankle, knee, width * 0.76, 0, 1.06);
      this.bone('shaft', boot, g, ankle, knee, width * 0.91, -0.09, 0.54);
      if (!this.compact)
        this.bone('shaft', hero ? 0x997650 : ink, g, ankle, knee, width, 0.47, 0.62);
      this.part(
        'cloth',
        boot,
        g,
        ankle.x,
        footY,
        ankle.z + 0.044,
        width,
        0.187,
        0.346,
        lift * 0.45,
      );
      if (!this.compact)
        this.part(
          'plate',
          ink,
          g,
          ankle.x,
          footY - 0.071,
          ankle.z + 0.05,
          width * 0.86,
          0.062,
          0.288,
          lift * 0.45,
        );
      if (!this.compact)
        this.part(
          'shadow',
          ink,
          g,
          ankle.x,
          0.016,
          ankle.z + 0.037,
          0.42 - lift * 0.15,
          1,
          0.6 - lift * 0.25,
        );
    }
    return height;
  }

  hero(player: Player, time: number, still: boolean) {
    this.still = still;
    this.compact = false;
    const slot = player.sidearm || !player.primary ? player.backup : player.primary;
    const pistol = slot.gun.family === 'Pistol' || slot.gun.family === 'Revolver';
    const dead = player.hp <= 0;
    const hit = still ? 0 : Math.min(1, player.hit / 0.21);
    const reload = still
      ? 0
      : Math.sin(Math.PI * Math.min(1, player.reload / (player.reloadTotal || slot.gun.reload)));
    const age = time - (player.lastShotAt ?? -Infinity);
    const settled = still || dead || player.lastShotGun !== slot.gun.id;
    const kick = recoil(slot.gun, age, settled);
    const cycle = actionTravel(slot.gun, age, settled);
    const settle = shoulderTravel(slot.gun, age, settled);
    const heavy =
      slot.gun.family === 'Launcher' ||
      slot.gun.family === 'LMG' ||
      slot.gun.family === 'Flame' ||
      slot.gun.family === 'Oddity';
    const pump = slot.gun.family === 'Shotgun' || slot.gun.family === 'Scatter';
    const blow = this.flinch(player, hit * (0.6 + 0.4 * hit));
    const dash = still ? 0 : Math.sin(Math.PI * Math.min(1, player.dashTime / 0.18));
    const g = this.frame(this.ground, null, player.x, 0, player.y, halfPi - player.angle);
    this.wash(0xff6438, still ? 0 : hit * 0.5);
    this.contact(player, 1, 1.42, dead ? 0.38 : 1.48 - 0.5 * dash - 0.24 * hit - 0.14 * kick);
    // Slim dark keylines improve contrast over marble, bright pickups and
    // floor lighting without adding another draw or a postprocess pass.
    this.part('ring', ink, g, 0, 0.033, 0, 1.36, 1, 1.36);
    this.part('ring', ink, g, 0, 0.033, 0, 1.565, 1, 1.565);
    this.part(
      'ring',
      player.hit ? 0xff7849 : player.invulnerable > 0 ? 0x53f6ff : 0xfffaf0,
      g,
      0,
      0.034,
      0,
      1.46,
      1,
      1.46,
    );
    // A pair of fins on the ground points along the shot axis.
    // Independent streaks follow the dash, even when aiming over the shoulder.
    const ready = player.dashCooldown <= 0;
    const charge = 1 - Math.min(1, player.dashCooldown / player.dashPeriod);
    for (const s of sides) {
      this.part(
        'light',
        ready ? 0x86fff9 : 0xe4c098,
        g,
        s * 0.089,
        0.045,
        0.831,
        0.065,
        0.043,
        0.156 + 0.145 * charge,
        0,
        0,
        -s * 0.7,
      );
    }
    if (!still && dash > 0.04) {
      const trail = this.frame(this.motion, null, player.x, 0, player.y, halfPi - player.dashAngle);
      for (const s of sides) {
        this.part(
          'light',
          0x74ecff,
          trail,
          s * 0.335,
          0.32,
          -0.64 * dash,
          0.06,
          0.058,
          1.34 * dash,
        );
        this.part('light', pearl, trail, s * 0.231, 0.6, -0.51 * dash, 0.043, 0.045, 1.01 * dash);
      }
    }
    const waist = this.walk(player, 1, time, heavy, true, dash);
    const step = this.strides.get(player.id)!;
    const lean = 0.14 * step.energy + 0.38 * dash;
    const sideLean = lean * (step.x * Math.sin(player.angle) - step.y * Math.cos(player.angle));
    const push = lean * (step.x * Math.cos(player.angle) + step.y * Math.sin(player.angle));
    // Heavy guns pull the shoulders down into a wider stance. The stock
    // hits first, then the support arm returns with the cycling receiver.
    const rocking = Math.sin(tau * step.phase) * step.energy * (1 - dash);
    const brace = dead
      ? 0.92
      : (heavy ? 0.207 : pistol ? 0.037 : 0.117) +
        push +
        0.263 * blow.z -
        0.093 * kick -
        0.124 * settle +
        0.044 * cycle;
    const breathe = still ? 0 : Math.sin(3.7 * time) * 0.012 * (1 - step.energy);
    const twist =
      angleDelta(player.angle - step.yaw) * 0.23 - 0.105 * kick + 0.069 * rocking + 0.186 * blow.x;
    // Carry the load above the supporting foot. The gun rig and aiming
    // frame stay independent while the operator leans into the plant.
    const support = Math.cos((step.phase - step.contact / 2) * tau) * step.energy * (1 - dash);
    const body = this.frame(
      this.trunk,
      g,
      support * (heavy ? 0.041 : 0.056),
      waist + breathe - 0.031 * kick - 0.04 * hit - 0.028 * settle,
      -0.07 * settle,
      twist,
      brace,
      -0.29 * blow.x - sideLean + 0.062 * rocking,
    );
    this.part('cloth', jacket, body, 0, 0.246, 0, 0.622, 0.702, 0.451);
    this.part('shaft', jacket, body, 0, 0.18, 0, 0.53, 0.394, 0.414);
    this.part('shaft', seam, body, 0, 0.006, 0, 0.548, 0.082, 0.435);
    this.part('shaft', ink, body, 0, 0.066, 0, 0.563, 0.081, 0.45);
    this.part('plate', 0xb8996e, body, 0, 0.066, 0.224, 0.123, 0.062, 0.032);
    this.part('plate', seam, body, 0, 0.304, 0.211, 0.025, 0.36, 0.015);
    for (const s of sides) {
      this.part('cloth', yolk, body, 0.265 * s, 0.416, 0.005, 0.326, 0.303, 0.378);
      this.part(
        'plate',
        ink,
        body,
        s * 0.159,
        0.401,
        0.128,
        0.063,
        0.348,
        0.097,
        -0.275,
        s * -0.21,
      );
      this.part('plate', slate, body, s * 0.244, 0.051, 0.067, 0.127, 0.147, 0.158);
      this.part('plate', ink, body, s * 0.244, 0.079, 0.151, 0.118, 0.029, 0.012);
    }
    // Orange safety tanks, silver buckles and the folded rain hood remain
    // distinct from the top when the hero is facing away from the camera.
    this.part('plate', ink, body, 0, 0.309, -0.228, 0.42, 0.48, 0.182);
    this.part('plate', steel, body, 0, 0.313, -0.31, 0.341, 0.388, 0.078);
    for (const s of sides) {
      this.part('shaft', 0xdb430c, body, s * 0.119, 0.29, -0.358, 0.161, 0.381, 0.161);
      this.part('shaft', steel, body, s * 0.119, 0.49, -0.358, 0.173, 0.062, 0.173);
      this.part('shaft', ink, body, s * 0.119, 0.118, -0.358, 0.169, 0.067, 0.169);
      this.part('shaft', pearl, body, s * 0.119, 0.348, -0.358, 0.163, 0.049, 0.163);
    }
    this.part('cloth', seam, body, 0, 0.5, -0.143, 0.61, 0.263, 0.481);
    this.part('cloth', yolk, body, 0, 0.539, -0.146, 0.592, 0.267, 0.482);
    this.part('cloth', 0x964213, body, 0, 0.599, -0.135, 0.451, 0.174, 0.342);
    // Stabilise the gaze against lateral movement. Look down into a reload.
    const head = this.frame(
      this.head,
      body,
      0,
      0.691,
      0.094,
      -twist,
      -0.245 - brace * 0.74 + 0.43 * reload + 0.211 * blow.z,
      sideLean * 0.58 - 0.165 * blow.x - 0.035 * rocking,
      1.1,
    );
    this.part('cloth', skin, head, 0, 0, 0.011, 0.403, 0.486, 0.409);
    this.part('cloth', 0x452121, head, 0, -0.099, 0.041, 0.402, 0.284, 0.36);
    this.part('cloth', skin, head, 0, -0.002, 0.111, 0.36, 0.298, 0.236);
    // A wraparound diving visor. Keep its cool reflection clear of the
    // damage wash, with a black gasket against bright floors and hot lights.
    this.part('cloth', ink, head, 0, 0.041, 0.071, 0.574, 0.389, 0.566);
    this.part('cloth', 0x0b3a58, head, 0, 0.032, 0.155, 0.543, 0.287, 0.46);
    this.part('light', 0x89eaf3, head, 0, 0.053, 0.363, 0.351, 0.094, 0.088);
    this.part('light', 0xe0ffff, head, -0.081, 0.076, 0.383, 0.118, 0.042, 0.056, 0, -0.121);
    // The respirator and its filters read in profile. The side highlights
    // taper towards the hinges so aim is visible even looking up the street.
    this.part('shaft', ink, head, 0, -0.112, 0.231, 0.196, 0.148, 0.158, halfPi);
    this.part('shaft', steel, head, 0, -0.112, 0.309, 0.136, 0.023, 0.113, halfPi);
    for (const side of sides) {
      this.part(
        'light',
        glass,
        head,
        side * 0.183,
        0.054,
        0.301,
        0.228,
        0.089,
        0.07,
        0,
        0,
        side * 0.81,
      );
      this.part(
        'plate',
        seam,
        head,
        side * 0.143,
        -0.111,
        0.191,
        0.098,
        0.129,
        0.145,
        0.14,
        0,
        0.48 * side,
      );
    }
    this.part('shaft', ink, head, 0, 0.132, -0.019, 0.548, 0.078, 0.568, -0.107);
    this.part('cloth', jacket, head, 0, 0.163, -0.021, 0.571, 0.387, 0.576, -0.107);
    this.part('shaft', seam, head, 0, 0.168, -0.02, 0.568, 0.041, 0.567, -0.107);
    this.part('plate', ink, head, 0, 0.178, 0.227, 0.227, 0.085, 0.101, -0.107);
    this.part('light', pearl, head, 0, 0.181, 0.268, 0.156, 0.054, 0.058);
    // Three short lengths let the reflective stripe hug the dome.
    for (let n = -1; n <= 1; n++) {
      const z = n * 0.119 - 0.019;
      const y = n ? 0.335 : 0.356;
      this.part('plate', ink, head, 0, y, z, 0.213, 0.039, 0.15, n * 0.347);
      this.part('light', 0xfff1c1, head, 0, y + 0.019, z, 0.139, 0.042, 0.172, n * 0.347);
    }
    for (const side of sides) {
      this.part(
        'plate',
        ink,
        head,
        side * 0.202,
        0.274,
        -0.036,
        0.09,
        0.047,
        0.244,
        0,
        side * -0.66,
      );
      this.part(
        'light',
        glass,
        head,
        side * 0.222,
        0.299,
        -0.042,
        0.063,
        0.043,
        0.193,
        0,
        side * -0.66,
      );
    }

    // Tail sections pivot at the previous hem. At rest the cloth hangs
    // against the pack. A sidestep pushes it opposite the travel direction.
    const air = Math.min(1, step.energy + dash);
    for (const side of sides) {
      const length = side > 0 ? 0.241 : 0.171;
      const dye = side > 0 ? 0xe54420 : 0x962428;
      const sway = time * 5 + step.phase * tau + side;
      for (let fold = 0; fold < 3; fold++) {
        const wave = still ? 0 : Math.sin(sway - 1.26 * fold) * (0.048 + 0.173 * air);
        const turn = fold ? 0.18 * sideLean + wave : 2.01 * sideLean - 0.29 * side;
        const pitch = fold ? -0.238 * (1 - air) + wave : -0.543 + 0.692 * air + wave;
        const strip = this.frame(
          this.motion,
          fold ? this.motion : body,
          fold ? 0 : side * 0.126,
          fold ? 0 : 0.583,
          fold ? -length : -0.329,
          turn,
          pitch,
          side * (fold ? -0.064 : 0.197) + wave,
        );
        const width = 0.163 - fold * 0.017;
        this.part('plate', dye, strip, 0, 0, -length * 0.5, width, 0.052, length + 0.018);
        if (fold === 2)
          this.part('plate', 0xf99333, strip, 0, 0, -length * 0.69, width + 0.004, 0.057, 0.058);
      }
      this.part('shaft', ink, head, 0.231 * side, 0.042, -0.031, 0.195, 0.087, 0.187, 0, halfPi);
      this.part('shaft', yolk, head, 0.268 * side, 0.043, -0.031, 0.132, 0.029, 0.126, 0, halfPi);
    }
    this.part('plate', ink, body, -0.381, 0.475, -0.035, 0.177, 0.173, 0.371, 0.08, -0.28);
    this.part(
      'light',
      slot.primed ? 0x68ffdf : pearl,
      body,
      -0.398,
      0.572,
      -0.035,
      0.128,
      0.047,
      0.197,
      0.08,
      -0.28,
    );
    this.part('shaft', ink, body, -0.373, 0.593, -0.148, 0.038, 0.28, 0.038, -0.29);
    this.part('light', 0xff8545, body, -0.373, 0.733, -0.191, 0.055, 0.056, 0.055);

    // A shoulder saddle shows the last three loaded shotgun shells.
    // Other loadouts carry the operator's slashed reflective badge.
    const pad = this.frame(this.motion, body, 0.373, 0.523, -0.012, 0.07, 0.103, -0.41);
    this.part('plate', ink, pad, 0, 0, 0, 0.218, 0.127, 0.394);
    this.part('plate', slate, pad, 0, 0.056, 0, 0.151, 0.031, 0.324);
    if (pump) {
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 0.101;
        const full = i < slot.ammo;
        this.part('shaft', full ? 0xbe2920 : ink, pad, 0, 0.102, z, 0.084, 0.171, 0.084, 0, halfPi);
        this.part(
          'shaft',
          full ? 0xffbf44 : steel,
          pad,
          0.072,
          0.102,
          z,
          0.091,
          0.051,
          0.091,
          0,
          halfPi,
        );
      }
    } else {
      this.part('plate', seam, pad, 0, 0.078, 0.018, 0.141, 0.043, 0.092);
      this.part('plate', pearl, pad, 0, 0.078, -0.083, 0.141, 0.043, 0.042);
    }

    const handZ = (pistol ? 0.54 : heavy ? 0.412 : 0.36) - kick * 0.094 - reload * 0.074;
    const gun = this.frame(
      this.tool,
      g,
      0,
      (heavy ? 0.928 : 0.984) + 0.25 * (waist - 0.718) - reload * 0.05 + 0.031 * cycle,
      handZ,
      0,
      -(pistol ? 0.176 : heavy ? 0.062 : 0.091) * kick -
        0.055 * settle +
        0.026 * cycle -
        0.47 * reload,
      -0.53 * reload - 0.114 * blow.x + 0.052 * rocking,
    );
    // Work in gun space so the trigger hand never slides off the grip.
    // A loose cylinder swings sideways. A drum sits across the receiver.
    // For a box magazine, pull down parallel to its rail before seating.
    const revolver = slot.gun.family === 'Revolver';
    const drum = slot.gun.family === 'SMG' || slot.gun.family === 'LMG';
    const grip = pistol ? 0.058 : pump ? 0.328 - 0.118 * cycle : heavy ? 0.337 : 0.284;
    const loadX = revolver ? 0.228 : drum ? 0.185 : 0.074;
    const loadY = revolver ? 0.065 : drum ? -0.244 : -0.3;
    const loadZ = revolver ? 0.102 : pistol ? 0.018 : 0.12;
    for (const s of sides) {
      const shoulder = this.joint.set(s * 0.295, 0.401, 0.009).applyMatrix4(body);
      const support = s > 0;
      const reach = support ? reload : 0;
      const x = support ? 0.084 + (loadX - 0.084) * reach : -0.062;
      const y = support ? -0.079 + (loadY + 0.079) * reach : -0.068;
      const z = support ? grip + (loadZ - grip) * reach : -0.014;
      const wrist = this.end.set(x, y, z).applyMatrix4(gun);
      // The elbow pole follows the shoulders. Both wrists remain attached to
      // their grip while the support hand draws the magazine down and back.
      const flare = (heavy ? 0.995 : pistol ? 0.434 : 0.716) + (support ? 0.17 : 0.482) * kick;
      const elbow = this.hinge(
        this.bend,
        shoulder,
        wrist,
        0.382,
        g.elements[0] * s * flare,
        -1,
        g.elements[2] * s * flare,
      );
      this.bone('shaft', jacket, identity, elbow, shoulder, 0.237, -0.135, 1.21);
      this.bone('shaft', pearl, identity, elbow, shoulder, 0.256, 0.176, 0.372);
      this.part('cloth', seam, identity, elbow.x, elbow.y, elbow.z, 0.222, 0.224, 0.229);
      this.bone('shaft', ink, identity, wrist, elbow, 0.177, 0.032, 0.997);
      this.bone('shaft', jacket, identity, wrist, elbow, 0.207, 0.236, 1.04);
      this.bone('shaft', ink, identity, wrist, elbow, 0.224, 0.209, 0.352);
      this.bone('shaft', steel, identity, wrist, elbow, 0.228, 0.237, 0.285);
      this.part('cloth', trouser, gun, x, y, z, 0.17, 0.176, 0.193);
      this.part(
        'plate',
        0x465474,
        gun,
        x + s * 0.056,
        y + 0.034,
        z,
        0.069,
        0.107,
        0.159,
        0,
        -s * 0.23,
      );
      this.part('plate', 0x202439, gun, x - s * 0.04, y, z + 0.067, 0.139, 0.124, 0.064);
      this.part('cloth', 0xbd7344, gun, x - s * 0.038, y + 0.076, z - 0.034, 0.08, 0.074, 0.118);
    }
    carriedGun(this, gun, slot, Math.min(1, Math.sqrt(kick)), reload, cycle);
  }

  // Boss equipment reads from above. Each silhouette changes with its own
  // attack and gains a permanent second-stage feature below half health.
  private regalia(map: Arena, e: Enemy, torso: Matrix4, time: number, wind: number) {
    const { id, color } = bossFor(map);
    const late = bossPhase(e) === 2;
    const edge = late ? 0xffebaf : color;
    const beat = this.still ? 0 : Math.sin(time * (late ? 6 : 3));
    switch (id) {
      case 'bellkeeper': {
        // The lip flares out under a brass dome. The clapper sweeps across
        // the rim as the radial volley winds up.
        const shell = this.frame(this.motion, torso, 0, 0.62, -0.34, 0, -0.54, beat * 0.11);
        this.part('cloth', 0xb46326, shell, 0, 0.09, 0, 0.95, 0.81, 0.86);
        this.part('shaft', 0x723920, shell, 0, -0.064, 0, 0.96, 0.388, 0.89, Math.PI);
        this.part('shaft', color, shell, 0, -0.258, 0, 1.154, 0.116, 1.11);
        this.part('shaft', ink, shell, 0, -0.315, 0, 0.963, 0.044, 0.92);
        this.part('light', edge, shell, (0.12 + wind * 0.25) * beat, -0.4, 0, 0.208, 0.238, 0.208);
        this.part('shaft', color, shell, 0, 0.484, 0, 0.188, 0.204, 0.188);
        this.part('shaft', ink, shell, 0, 0.387, 0, 0.622, 0.044, 0.604);
        this.part('shaft', color, shell, 0, 0.414, 0, 0.594, 0.033, 0.571);
        this.part('plate', color, shell, 0, 0.449, 0, 0.073, 0.092, 0.702, 0, 0, -0.77);
        this.part('plate', edge, shell, 0, 0.449, 0, 0.578, 0.092, 0.064, 0, 0, -0.77);
        for (let j = 0; j < (late ? 12 : 8); j++) {
          const angle = (tau * j) / (late ? 12 : 8) + (wind * Math.PI) / 8;
          const r = 0.425 + 0.15 * wind;
          this.part(
            'light',
            edge,
            shell,
            Math.cos(angle) * r,
            0.18,
            Math.sin(angle) * r,
            0.096,
            0.18,
            0.096,
          );
        }
        break;
      }
      case 'headliner': {
        // Throw the shoulder on the side about to fire. The wider encore
        // pattern raises both speaker stacks together.
        const angles = bossWarnings(map, e);
        const bias = angles.length === 5 ? Math.sign(angles[0] + angles[4] - 2 * e.angle) : 0;
        for (const side of sides) {
          const lift = side * bias > 0 ? 0 : wind;
          const stack = this.frame(
            this.motion,
            torso,
            side * 0.512,
            0.63 + lift * 0.136,
            -0.099,
            side * 0.25,
            -0.82,
            -side * (0.24 + lift * 0.25),
          );
          this.part('plate', ink, stack, 0, 0, 0, 0.393, 0.742, 0.266);
          for (const j of sides) {
            this.part('shaft', color, stack, 0, j * 0.166, 0.139, 0.315, 0.057, 0.315, halfPi);
            this.part('shaft', 0x331d47, stack, 0, j * 0.166, 0.178, 0.247, 0.044, 0.247, halfPi);
            this.part(
              'light',
              edge,
              stack,
              0,
              j * 0.166,
              0.2,
              0.108 + 0.092 * lift,
              0.108 + 0.092 * lift,
              0.078,
            );
          }
          for (let j = 0; j < (late ? 4 : 2); j++)
            this.part(
              'fang',
              j % 2 ? edge : color,
              stack,
              -side * 0.09 * j,
              0.472,
              -0.059,
              0.117,
              0.47 + lift * 0.21,
              0.139,
              -0.28,
              side * (j * 0.26 - 0.38),
            );
        }
        break;
      }
      case 'undertow': {
        // A swept crest and a fork of fins above each arm echo the split wave.
        this.part('fang', color, torso, 0, 0.684, -0.355, 0.186, 1.22, 0.551, -0.989);
        for (const side of sides) {
          for (let j = 0; j < (late ? 4 : 3); j++) {
            const sway = 0.063 * beat * j;
            this.part(
              'fang',
              j % 2 ? 0x1a8498 : color,
              torso,
              side * (0.462 + wind * 0.098),
              0.483 + j * 0.083,
              -0.104 - j * 0.191,
              0.306,
              0.85 - j * 0.102,
              0.327,
              -1.16 + sway,
              -side * (0.71 + wind * 0.34 - j * 0.2),
            );
          }
          this.part(
            'light',
            edge,
            torso,
            side * 0.376,
            0.586,
            -0.218,
            0.179,
            0.208 + wind * 0.153,
            0.461,
          );
        }
        break;
      }
      case 'breaker': {
        const ram = bossRushing(map, e);
        // Interlocking armour opens at the seams. Tusks drop forward for a
        // rush and stay raised for the fan of projectiles.
        for (let j = 0; j < 3; j++) {
          this.part(
            'plate',
            j % 2 ? 0x362f43 : 0x65333b,
            torso,
            0,
            0.36 + 0.178 * j,
            -0.283,
            1.04 - j * 0.14,
            0.26,
            0.38,
            -0.31,
          );
          this.part(
            'light',
            edge,
            torso,
            0,
            0.453 + 0.17 * j,
            -0.416,
            0.66 - j * 0.09,
            late ? 0.099 : 0.049,
            0.12,
          );
        }
        for (const side of sides) {
          this.part(
            'plate',
            color,
            torso,
            side * 0.512,
            0.513,
            0,
            0.275,
            0.343,
            0.564,
            -0.15,
            -side * 0.34,
          );
          this.part(
            'fang',
            pearl,
            torso,
            side * 0.552,
            0.727,
            ram ? 0.407 : 0.235,
            0.239,
            0.869,
            0.208,
            ram ? 1.046 : 0.43,
            -side * 0.293,
          );
          if (late)
            this.part(
              'fang',
              color,
              torso,
              side * 0.619,
              0.593,
              -0.27,
              0.237,
              0.721,
              0.228,
              -0.926,
              -side * 0.772,
            );
        }
        break;
      }
      case 'mirage': {
        const count = late ? 5 : 3;
        const theta = this.still ? 0 : 1.49 * time;
        this.part('plate', 0x264579, torso, 0, 0.713, -0.167, 0.622, 0.215, 0.415, -0.55);
        this.part('light', color, torso, 0, 0.826, -0.226, 0.523, 0.068, 0.326, -0.55);
        for (let j = 0; j < count; j++) {
          const a = (tau * j) / count + theta;
          const x = Math.sin(a) * (0.65 + 0.18 * wind),
            z = Math.cos(a) * 0.488 - 0.092;
          const y = 0.773 + 0.113 * Math.cos(2 * a);
          this.part('fang', color, torso, x, y + 0.11, z, 0.268, 0.564, 0.292, -0.66);
          this.part(
            'fang',
            0x488bbf,
            torso,
            x,
            y - 0.21,
            z + 0.25,
            0.268,
            0.268,
            0.292,
            Math.PI - 0.66,
          );
          this.part('light', pearl, torso, x, y - 0.112, z + 0.172, 0.281, 0.042, 0.31, -0.66);
        }
        break;
      }
    }
  }

  infected(
    e: Figure,
    time: number,
    map: Arena,
    compact: boolean,
    still: boolean,
    proximity: number,
  ) {
    const { kind } = e;
    this.compact = compact;
    this.still = still || e.frozen > 0;
    const gait = gaits[kind];
    const { size, eyes } = monsters[kind];
    const walker = kind === 'walker';
    const guard = e.elite === 'guard';
    const code = appearanceCode(e.id);
    const hide = walker ? coat(map.id, code) : monsters[kind].hide;
    const boss = kind === 'boss';
    const accent = e.elite
      ? elites[e.elite].color
      : boss
        ? bossFor(map).color
        : monsters[kind].accent;
    const heavy = kind === 'brute' || kind === 'boss';
    const runner = kind === 'runner';
    const spitter = kind === 'spitter';
    const charging = kind === 'charger';
    const face = boss ? 0xf1ddd3 : pallor(code);
    const lead = code & 0x4000 ? 1 : -1;
    const slouch = walker ? ((code >>> 15) & 3) * 0.09 - 0.13 : 0;
    const reach = walker ? ((code >>> 17) & 3) * 0.061 : 0;
    const attack = e.windup > 0;
    const rush =
      bossRushing(map, e) ||
      (charging && (attack || (e.charge ?? 0) > 0 || Math.hypot(e.vx, e.vy) > 7));
    const duration = e.elite ? elites[e.elite].windup : charging ? 0.58 : spitter ? 0.72 : 0.95;
    const wind = attack ? (this.still ? 1 : Math.max(0, 1 - e.windup / duration)) : 0;
    const hurt = this.still ? 0 : Math.min(1, e.hit / 0.11);
    const resistance = boss ? 0.24 : heavy || rush || (guard && attack) ? 0.47 : 1;
    // Colour fades continuously, while the spine rebounds once and the
    // head catches up. Keep the shield, charging line and foot plants fixed.
    const follow = hurt * (1 - hurt);
    const blow = this.flinch(e, hurt * (2 * hurt - 1) * resistance);
    const s = this.still ? 0 : Math.sin(time * 4 + e.id * 2.43);
    if (hurt > 0) this.wash(pearl, hurt * 0.54);
    else if (e.frozen > 0) this.wash(0x80eaff, 0.45);
    else if (e.burn > 0) this.wash(0xff4614, 0.27 + s * 0.09);
    else this.wash(0, 0);
    const g = this.frame(this.ground, null, e.x, 0, e.y, halfPi - e.angle, 0, 0, size);
    const hip = this.walk(e, size, time, heavy, false, 0, gait.cadence);
    const step = this.strides.get(e.id)!;
    // Carry the shoulder over the supporting boot, then turn the chest
    // against the leading arm. Brace before a lunge without moving aim.
    const effort = rush || attack || guard ? 0 : step.energy;
    // Approach with one hand leading, then rake with the other. The reach
    // anticipates contact without moving the attack origin or the hitbox.
    const grab =
      !this.still && (walker || runner || kind === 'brute') && !e.elite && !attack && !rush
        ? proximity
        : 0;
    const rake = grab ? Math.sin(time * (runner ? 11 : heavy ? 6 : 8) + e.id * 2.43) : 0;
    const swing = Math.cos(step.phase * tau) * effort * (1 - grab * 0.67);
    const weight = Math.cos((step.phase - step.contact / 2) * tau) * effort;
    const stagger = !this.still && e.hp * 2 < e.maxHp && !rush && !boss ? Math.max(0, swing) : 0;
    const lean =
      (rush ? 0.83 : charging ? 0.58 : runner ? 0.62 : guard ? 0.226 : heavy ? 0.34 : 0.46) +
      blow.z * 0.424 +
      (rush ? 0.14 : -0.24) * wind +
      0.039 * s +
      0.15 * stagger +
      slouch;
    const width = heavy
      ? 0.89
      : runner
        ? 0.538
        : walker
          ? 0.567 + ((code >>> 19) & 3) * 0.048
          : 0.638;
    this.contact(e, size, heavy ? 1.71 : 1.17, hip + 0.81 * Math.cos(lean) - 0.13 * stagger);
    const torso = this.frame(
      this.trunk,
      g,
      weight * (heavy ? 0.066 : runner ? 0.025 : 0.042),
      hip - 0.046 - (rush ? 0.1 : 0.035) * wind - 0.21 * follow * resistance,
      0,
      -gait.twist * swing - lead * reach * 0.84 + 0.26 * blow.x + 0.205 * grab * rake,
      lean,
      -gait.roll * weight + 0.17 * stagger + lead * slouch * 0.75 - 0.46 * blow.x,
    );
    this.part('cloth', hide, torso, 0, 0.277, 0, width, 0.653, heavy ? 0.554 : 0.415);
    this.part('shaft', hide, torso, 0, 0.107, 0, width * 0.68, 0.284, 0.36);
    this.part('shaft', accent, torso, 0, 0.036, 0, width * 0.77, 0.129, 0.398);
    if (!compact) this.part('shaft', ink, torso, 0, 0.076, 0, width * 0.811, 0.044, 0.411);
    if (!compact) this.part('plate', 0xe9a358, torso, 0, 0.078, 0.208, 0.113, 0.069, 0.034);
    // A diagonal satchel strap or a torn hem breaks up backs seen from above.
    const sling = walker && !e.elite && code & 0x200000;
    if (e.elite) {
      eliteGear(
        this,
        this.tool,
        g,
        torso,
        hip,
        e.elite,
        attack,
        wind,
        !!e.champion,
        !!e.secondSalvo,
      );
      // The shield is locked to the blocking arc. Transform both handles
      // back to shoulder space so the arms remain attached during a hit.
      if (guard) this.gripSpace.copy(torso).invert().multiply(this.tool);
    }
    if (sling) {
      this.part('plate', ink, torso, 0, 0.307, -0.172, 0.109, 0.634, 0.075, 0.04, lead * 0.84);
      this.part(
        'plate',
        0x7a5648,
        torso,
        lead * 0.184,
        0.138,
        -0.201,
        0.236,
        0.183,
        0.116,
        0.04,
        lead * 0.24,
      );
    }
    // A broken collar or sleeveless running vest frames the pale neck.
    // Use shoulder seams wide enough to read from the overhead camera.
    const lining = runner ? 0xfc8748 : sling ? 0xb58660 : code & 0x800000 ? 0x75354b : 0x304254;
    for (const side of sides) {
      if (!compact && (walker || runner)) {
        this.part(
          'plate',
          lining,
          torso,
          side * width * 0.308,
          0.49,
          -0.066,
          0.092,
          0.105,
          0.324,
          0.225,
          side * -0.29,
          side * 0.23,
        );
      }
      // Keep both long red streamers exclusive to runners.
      if (!walker || (!sling && side === lead))
        this.part(
          'fang',
          walker ? hide : accent,
          torso,
          side * 0.11,
          -0.063,
          -0.238 - 0.041 * side,
          0.153,
          runner ? 0.514 : 0.338,
          0.08,
          -2.07 + s * 0.16,
          side * 0.24,
        );
      this.part(
        'cloth',
        hide,
        torso,
        side * width * 0.384,
        0.423,
        -0.028,
        heavy ? 0.412 : 0.251,
        heavy ? 0.393 : 0.247,
        heavy ? 0.413 : 0.284,
      );
      const shoulder = this.joint.set(side * width * 0.403, 0.411, 0.01);
      // Set hand targets, then solve the elbow. Shorten the forward reach
      // during a sprint to leave room for the bent, driving forearm.
      const lift = attack ? 0 : lead * side * reach;
      const pump = swing * side;
      const wrist = this.end;
      if (guard) wrist.set(side * 0.231, -0.061, -0.125).applyMatrix4(this.gripSpace);
      else {
        const draw = runner ? 0.354 : heavy ? 0.146 : 0.211;
        const claw = grab * (0.76 + 0.24 * side * rake);
        const arc = attack
          ? 0.619
          : (runner ? 0.21 : spitter ? 0.163 : 0.399) - draw * pump + 0.6 * lift;
        const elbowRoom = heavy ? 0.507 : runner ? 0.369 : 0.329;
        wrist.set(
          side * (elbowRoom + 0.26 * lift + 0.087 * hurt + 0.159 * grab - 0.132 * claw) -
            blow.x * 0.153,
          (attack ? 0.352 : runner ? 0.211 : 0.071) -
            0.113 * pump +
            1.29 * lift * (1 - grab) +
            0.065 * hurt +
            (runner ? 0.294 : 0.468) * claw,
          arc + (0.698 - arc) * claw - 0.146 * blow.z,
        );
      }
      // Limit the reach before solving so a recoil or long stride cannot
      // stretch an arm. A guard's forearm stays on the handle at all times.
      const length = heavy ? 0.408 : 0.368;
      const span = shoulder.distanceToSquared(wrist);
      const limit = 1.97 * length;
      if (!guard && span > limit * limit) {
        wrist
          .sub(shoulder)
          .multiplyScalar(limit / Math.sqrt(span))
          .add(shoulder);
      }
      const elbow = this.hinge(
        this.bend,
        shoulder,
        wrist,
        length,
        side * (heavy ? 0.89 : 0.53),
        -0.83,
        runner ? -1.22 : -0.566,
      );
      const arm = heavy ? 0.259 : 0.149;
      this.bone('shaft', hide, torso, elbow, shoulder, arm * 1.19, -0.115, 1.044);
      this.bone(
        'shaft',
        heavy ? 0x332f50 : walker ? face : 0x9e727b,
        torso,
        elbow,
        wrist,
        arm,
        -0.071,
        1.055,
      );
      if (!compact || heavy)
        this.bone(
          'shaft',
          heavy ? accent : walker ? hide : 0x65364a,
          torso,
          elbow,
          wrist,
          arm * 1.198,
          0.677,
          0.947,
        );
      this.part(
        'cloth',
        heavy ? ink : 0x5f3448,
        torso,
        wrist.x,
        wrist.y,
        wrist.z,
        arm * 1.4,
        arm * 1.31,
        arm * 1.47,
      );
      if (!compact && !guard && (runner || walker || heavy)) {
        // Hooked fingers angle inward as the hand closes.
        this.part(
          'fang',
          heavy ? steel : face,
          torso,
          wrist.x + side * arm * 0.272,
          wrist.y + arm * 0.185,
          wrist.z + arm * 0.691,
          arm * 0.843,
          arm * 1.387,
          arm * 0.895,
          1.42 + 0.34 * grab,
          side * 0.4,
        );
      }
      if (runner) {
        // The swept fins follow the shoulders. Pale cuffs flash in counterphase.
        this.part(
          'fang',
          accent,
          torso,
          side * 0.329,
          0.511,
          -0.219,
          0.235,
          0.665,
          0.176,
          -1.41 + 0.116 * pump,
          -side * 0.312,
        );
        if (!compact) this.bone('plate', 0xffddba, torso, elbow, wrist, arm * 1.21, 0.698, 0.853);
      }
      if (heavy || charging) {
        this.part(
          'cloth',
          0x333248,
          torso,
          side * width * 0.421,
          0.503,
          -0.041,
          0.438,
          0.361,
          0.472,
        );
        if (charging || boss) {
          this.part(
            'plate',
            accent,
            torso,
            side * width * 0.421,
            0.669,
            -0.035,
            0.196,
            0.056,
            0.273,
            0.051,
            side * -0.118,
          );
          this.part(
            'plate',
            ink,
            torso,
            side * width * 0.421,
            0.702,
            -0.022,
            0.061,
            0.026,
            0.156,
            0.051,
            side * -0.118,
          );
        }
        // Broad road guards on the brute, two forward rams on chargers.
        // Tuck the rams forward on windup and keep them down for the rush.
        if (charging) {
          const tucked = attack ? wind : rush ? 1 : 0;
          this.part(
            'fang',
            0xffc477,
            torso,
            side * 0.41,
            0.689,
            0.058,
            0.236,
            0.755,
            0.237,
            0.67 - 0.38 * tucked,
            -side * 0.262,
          );
          this.part(
            'light',
            attack ? pearl : 0xff7b32,
            torso,
            side * 0.413,
            0.689,
            -0.127,
            0.139,
            0.105,
            0.16,
          );
        } else if (!boss) {
          this.part(
            'plate',
            accent,
            torso,
            side * 0.442,
            0.658,
            -0.065,
            0.329,
            0.098,
            0.45,
            0.12,
            side * -0.19,
          );
          this.part(
            'plate',
            ink,
            torso,
            side * 0.442,
            0.707,
            -0.067,
            0.325,
            0.033,
            0.109,
            0.12,
            side * -0.19,
            side * 0.31,
          );
        }
        this.bone('shaft', slate, torso, elbow, wrist, arm * 1.405, 0.05, 0.677);
        this.bone('shaft', 0xa7a4b0, torso, elbow, wrist, arm * 1.477, 0.35, 0.464);
      }
      if (spitter) {
        this.part('cloth', 0x16294a, torso, side * 0.193, 0.385, -0.197, 0.347, 0.421, 0.36);
        this.part(
          'light',
          0xa2ee4d,
          torso,
          side * (0.221 + 0.053 * wind),
          0.486 + 0.094 * wind,
          -0.313,
          0.266 + 0.163 * wind,
          0.341 + 0.167 * wind,
          0.294 + 0.173 * wind,
        );
      }
    }

    if (heavy) {
      this.part('plate', ink, torso, 0, 0.354, -0.259, 0.422, 0.41, 0.087);
      for (let i = 0; i < 3; ++i) {
        this.part('plate', accent, torso, 0, 0.25 + i * 0.109, -0.308, 0.272, 0.048, 0.043);
      }
    }
    if (!compact && (walker || runner)) {
      this.part(
        'shaft',
        lining,
        torso,
        0,
        0.484,
        -0.021,
        width * 0.88,
        0.203,
        0.541,
        -0.238,
        -0.11 * lead,
      );
    }
    if (boss) this.regalia(map, e, torso, time, wind);

    const head = this.frame(
      this.head,
      torso,
      0,
      0.593,
      0.111,
      swing * 0.077 + lead * reach * 0.58 - 0.124 * grab * rake,
      -lean -
        (charging ? 0.253 : 0.476) +
        0.49 * slouch +
        0.238 * blow.z +
        0.66 * follow * resistance +
        0.097 * grab * rake,
      0.073 * s - lead * slouch - 0.19 * blow.x,
      heavy ? 1.03 : 1.08,
    );
    this.part('cloth', boss ? ink : locks(code), head, 0, 0.022, -0.072, 0.492, 0.487, 0.436);
    this.part('cloth', face, head, 0, 0.018, 0.088, 0.453 + slouch * 0.21, 0.489, 0.374);
    // Sink the jaw beneath a dark, widening mouth. A spitter opens as its
    // sacs inflate, and contact enemies snap in sync with their reaching arm.
    const gape = spitter ? 0.095 * wind : grab * (0.051 + 0.044 * rake);
    if (!compact)
      this.part(
        'cloth',
        face,
        head,
        0,
        -0.148 - gape,
        0.147,
        0.329,
        0.207,
        0.267,
        -0.22 + gape * 3,
      );

    this.part(
      'plate',
      accent,
      head,
      walker ? lead * 0.061 : 0,
      0.193,
      0.187,
      0.041,
      0.146,
      0.051,
      -0.586,
      walker ? -0.31 * lead : 0,
    );
    if (!compact)
      this.part(
        'plate',
        0x301429,
        head,
        0,
        -0.109 - gape * 0.5,
        0.268,
        0.217,
        0.104 + gape,
        0.074,
        -0.123,
        0.056 * lead,
      );
    // Glow from the deep sockets shows above the brow as well as in front.
    for (const side of sides) {
      this.part(
        'cloth',
        0x2b142b,
        head,
        side * 0.104,
        0.049,
        0.235,
        0.234,
        0.186,
        0.157,
        0,
        side * 0.44,
      );
      this.part(
        'light',
        attack ? 0xfff2a7 : eyes,
        head,
        side * 0.112,
        0.053,
        0.292,
        0.159,
        0.096,
        0.092,
        0,
        side * 0.42,
      );
      if (!compact)
        this.part('light', 0xffdfb4, head, side * 0.097, 0.053, 0.336, 0.057, 0.064, 0.028);
      this.part(
        'plate',
        face,
        head,
        side * 0.114,
        0.14,
        0.234,
        0.216,
        0.056,
        0.084,
        0,
        side * 0.41,
      );
      if (!compact)
        this.part(
          'fang',
          pearl,
          head,
          side * 0.066,
          -0.094,
          0.31,
          0.075,
          0.115,
          0.056,
          Math.PI - 0.169,
          -side * 0.142,
        );
      if (runner || charging) {
        this.part(
          'fang',
          charging ? 0xffc477 : accent,
          head,
          side * 0.176,
          0.149,
          charging ? 0.19 : -0.137,
          0.105,
          charging ? 0.433 : 0.289,
          0.148,
          charging ? 1.318 : -1.052,
          -side * 0.38,
        );
      }
      if (spitter)
        this.part(
          'light',
          eyes,
          head,
          side * 0.075,
          -0.12 - gape * 0.5,
          0.306,
          0.094,
          0.117 + gape,
          0.091,
        );
    }
    if (e.elite) {
      this.part('shaft', ink, head, 0, 0.123, -0.045, 0.552, 0.224, 0.526, -0.171);
      this.part('plate', accent, head, 0, 0.23, -0.036, 0.139, 0.064, 0.465, -0.171);
      this.part('plate', e.champion ? 0xffcd4c : steel, head, 0, 0.119, 0.188, 0.517, 0.065, 0.144);
    } else if (walker) headwear(this, head, map.id, code, s);
    else if (kind === 'brute')
      // Bull horns, as in 2D. Hats belong to walkers alone.
      for (const side of sides)
        this.part(
          'fang',
          0xd9c9ab,
          head,
          side * 0.36,
          0.2,
          0.02,
          0.17,
          0.5,
          0.17,
          0.35,
          -side * 1.05,
        );
    this.part(
      'light',
      attack ? 0xffdb5f : ember,
      head,
      0,
      0.204,
      -0.019,
      0.058,
      0.125,
      0.253,
      0.25,
    );
  }
}

const identity = new Matrix4();

export function createActors(
  scene: Scene,
  stains?: ReturnType<typeof splatter>,
  sun = new Vector3(-9, 10, 5),
): (state: State, still?: boolean, view?: View, reducedDetail?: boolean) => void {
  const cast = new Cast(sun);
  const collapse = fallenCast(cast, stains);
  const brass = brassCast(cast);
  const items = lootCast(cast);
  scene.add(...cast.meshes);
  return (state, still = false, view, reducedDetail = false) => {
    const { player, enemies, time, map } = state;
    for (const mesh of cast.meshes) mesh.count = 0;
    cast.hero(player, time, still);
    // Only pose visible enemies. Include tilted headroom and the widest
    // boss appendage, so nothing pops at an edge during a charge.
    const dense = reducedDetail || enemies.length > 65;
    const halfWidth = view ? view.width / (2 * view.scale) : Infinity;
    const halfHeight = view ? view.height / (2 * view.scale) : Infinity;
    for (const enemy of enemies) {
      if (view) {
        const margin = enemy.kind === 'boss' ? 4.5 : 2.35;
        if (view.lens) {
          const at = view.project(enemy, 0.8),
            room = margin * view.scale * view.near(enemy);
          if (at.x < -room || at.y < -room || at.x > view.width + room || at.y > view.height + room)
            continue;
        } else if (
          Math.abs(enemy.x - view.x) > halfWidth + margin ||
          Math.abs(enemy.y - view.y) * view.squash > halfHeight + margin
        )
          continue;
      }
      const distanceSq = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
      const compact = dense && distanceSq > 25 && enemy.kind !== 'boss';
      const proximity =
        distanceSq > 6.25
          ? 0
          : Math.min(1, Math.max(0, player.radius + enemy.radius + 1 - Math.sqrt(distanceSq)));
      cast.infected(enemy, time, map, compact, still, proximity);
    }
    brass(player, time, still || reducedDetail);
    if (!still) collapse(time, map, view, dense);
    if (view) items(state, view, still);
    cast.retire(time);
    for (const mesh of cast.meshes) mesh.upload();
  };
}
