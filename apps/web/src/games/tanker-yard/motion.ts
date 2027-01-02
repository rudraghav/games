// How the carbine and the camera move: aiming, recoil, footsteps, blows and the fall.
import * as T from 'three';
import { GUN, type Player } from './rules';
import type { Yard } from './yard';

const EYE = 1.6;
const HIP = new T.Vector3(0.26, -0.275, -0.6);
const SIGHTS = new T.Vector3(0, -0.1302, -0.36);
const MUZZLE = [0, 0.02, -0.72] as const;
/** Seconds to hit the floor after dying. */
const FALL_SECONDS = 0.9;

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** Moves a value towards a target at a pace that does not depend on the frame rate. */
const ease = (from: number, to: number, pace: number, dt: number) =>
  to + (from - to) * Math.exp(-pace * dt);
const either = () => Math.random() - 0.5;

export type View = { yaw: number; pitch: number };
export type Pose = {
  /** Seconds since death, or undefined while standing. */
  fallen?: number;
  /** Whether the use control is doing something. */
  working: boolean;
  calm: boolean;
  wide: boolean;
};

export function createMotion({ camera, gun, leftHand }: Pick<Yard, 'camera' | 'gun' | 'leftHand'>) {
  const at = new T.Vector3(),
    tip = new T.Vector3();
  let aim = 0,
    run = 0,
    bob = 0,
    shake = 0,
    clock = 0,
    sinceShot = 9;
  const kick = { pitch: 0, yaw: 0, back: 0, backSpeed: 0, roll: 0 };

  function moveGun(dt: number, p: Player, working: boolean) {
    const stride = Math.min(1.5, p.moving) * (1 - aim * 0.86);
    const swayX = Math.cos(bob) * 0.011 * stride;
    const swayY =
      Math.abs(Math.sin(bob)) * -0.015 * stride + Math.sin(clock * 1.5) * 0.0022 * (1 - aim);
    const loaded = p.reload ? 1 - p.reload / GUN.reload : 0;
    const dip = Math.sin(Math.PI * clamp01(loaded * 1.12));
    const reach = loaded ? Math.sin(Math.PI * clamp01((loaded - 0.12) / 0.62)) : 0;
    const knock = working ? Math.abs(Math.sin(clock * 13)) : 0;
    at.lerpVectors(HIP, SIGHTS, aim);
    gun.position.set(
      at.x + swayX - run * 0.05,
      at.y + swayY - run * 0.06 - dip * 0.09 - knock * 0.05,
      at.z + kick.back * 0.9 + run * 0.05,
    );
    gun.rotation.set(
      0.05 * (1 - aim) + kick.back * 0.55 * (1 - aim * 0.6) + dip * 0.28 - run * 0.18,
      0.1 * (1 - aim) + run * 0.55 + swayX * 0.8,
      -0.05 * (1 - aim) + kick.roll * 0.5 - dip * 0.5 + run * 0.12,
    );
    leftHand.position.set(-reach * 0.06, -reach * 0.2, reach * 0.2);
    leftHand.rotation.z = reach * 0.35;
  }
  function moveCamera(p: Player, view: View, { fallen, calm, wide }: Pose) {
    const strength = calm ? 0.15 : 1;
    const stride = Math.min(1.5, p.moving) * strength;
    const sway = Math.sin(bob) * 0.012 * stride * (1 - aim);
    const jolt = shake * strength;
    let height = EYE - Math.abs(Math.sin(bob)) * 0.022 * stride,
      roll = Math.sin(bob) * 0.0035 * p.moving * strength + kick.roll * 0.12 * strength,
      pitch = view.pitch + kick.pitch + Math.sin(clock * 53) * 0.005 * jolt;
    if (fallen !== undefined) {
      const t = clamp01(fallen / FALL_SECONDS) ** 2;
      height = mix(EYE, 0.28, t);
      roll = 1.1 * t;
      pitch = mix(view.pitch, 0.12, t);
    }
    camera.position.set(p.x + Math.cos(view.yaw) * sway, height, p.z - Math.sin(view.yaw) * sway);
    camera.rotation.set(
      pitch,
      view.yaw + kick.yaw + (Math.sin(clock * 61) + Math.sin(clock * 37)) * 0.0045 * jolt,
      roll,
    );
    const field = mix(wide ? 72 : 70, 47, aim) + run * 4 * strength;
    if (Math.abs(field - camera.fov) > 0.02) {
      camera.fov = field;
      camera.updateProjectionMatrix();
    }
  }
  return {
    /** How far the sights are up, 0 to 1. */
    get aim() {
      return aim;
    },
    get kick(): Readonly<View> {
      return kick;
    },
    /** Extra space between the crosshair's ticks, in pixels. */
    spread: (p: Player) => p.moving * 9 + Math.min(1, Math.max(0, 0.25 - sinceShot) * 4) * 9,
    /** Where the muzzle is now, in the yard. */
    muzzle() {
      gun.updateWorldMatrix(true, true);
      return gun.children[0].localToWorld(tip.set(...MUZZLE));
    },
    shot() {
      const steady = aim > 0.5 ? 0.62 : 1;
      kick.pitch += 0.0125 * steady;
      kick.yaw += either() * 0.011 * steady;
      kick.backSpeed += 1.35;
      kick.roll += either() * 0.05;
      shake = Math.min(1, shake + 0.2);
      sinceShot = 0;
    },
    tap() {
      kick.roll += 0.05;
    },
    blow() {
      shake = 1;
      kick.roll += 0.12 * Math.sign(either() || 1);
    },
    reset() {
      Object.assign(kick, { pitch: 0, yaw: 0, back: 0, backSpeed: 0, roll: 0 });
      shake = aim = run = 0;
      sinceShot = 9;
    },
    step(dt: number, p: Player, view: View, pose: Pose) {
      clock += dt;
      sinceShot += dt;
      aim = ease(aim, p.ads ? 1 : 0, 15, dt);
      run = ease(run, p.sprinting ? 1 : 0, 9, dt);
      shake = ease(shake, 0, 8, dt);
      // The stock springs back; the view settles slower while rounds keep coming.
      kick.backSpeed += (-kick.back * 330 - kick.backSpeed * 24) * dt;
      kick.back += kick.backSpeed * dt;
      const firing = sinceShot < 0.16;
      kick.roll = ease(kick.roll, 0, 9, dt);
      kick.yaw = ease(kick.yaw, 0, firing ? 5 : 15, dt);
      kick.pitch = Math.min(0.11, ease(kick.pitch, 0, firing ? 1.5 : 7, dt));
      bob += dt * (p.moving > 0.1 ? 5.2 + p.moving * 3.4 : 1.2);
      gun.visible = pose.fallen === undefined;
      moveGun(dt, p, pose.working);
      moveCamera(p, view, pose);
    },
  };
}

export type Motion = ReturnType<typeof createMotion>;
