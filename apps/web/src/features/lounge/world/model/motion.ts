import type { Point } from './layout';

/**
 * How walking feels: acceleration to a capped speed, a quicker stop, damped turns, a slight
 * lean into turns and a small bob while walking, personal space between people, the phone's
 * joystick and the camera's look-ahead. Pure: every function takes the time step and returns
 * new values, so it is unit-tested without a renderer.
 */

/** Your top speed, in world units a second. */
export const WALK_SPEED = 3.2;
/** How quickly you reach it, and how quickly you stop (units a second, per second). */
export const ACCELERATION = 17;
export const DECELERATION = 32;
/** Turn damping: the heading closes this fraction of its gap each second, exponentially. */
export const TURN_RATE = 10;
/** People keep this far apart (centre to centre), a little more than a medallion. */
export const PERSONAL_SPACE = 1.1;
const REPULSION = 2.4;

export interface Motion {
  velocity: Point;
  /** The direction you face, in radians (atan2 of z, x). */
  heading: number;
  /** Lean into the current turn, in radians, and the walking bob's phase. */
  lean: number;
  phase: number;
}

export function still(heading = Math.PI): Motion {
  return { velocity: { x: 0, z: 0 }, heading, lean: 0, phase: 0 };
}

function angleGap(from: number, to: number) {
  let gap = (to - from) % (Math.PI * 2);
  if (gap > Math.PI) gap -= Math.PI * 2;
  if (gap < -Math.PI) gap += Math.PI * 2;
  return gap;
}

/**
 * One step of walking. `input` is the wanted direction and strength (length 0 to 1, from keys,
 * the joystick or a path). Returns the new motion; the caller moves by `velocity * dt` and then
 * resolves collisions. `grip` is how much of that start and stop the floor allows: 1, or less on ice.
 */
export function step(motion: Motion, input: Point, dt: number, speed = WALK_SPEED, grip = 1): Motion {
  const strength = Math.min(1, Math.hypot(input.x, input.z));
  const target = strength > 0.001
    ? { x: (input.x / Math.hypot(input.x, input.z)) * speed * strength, z: (input.z / Math.hypot(input.x, input.z)) * speed * strength }
    : { x: 0, z: 0 };
  const dx = target.x - motion.velocity.x;
  const dz = target.z - motion.velocity.z;
  const gap = Math.hypot(dx, dz);
  // A soft first frame, then catch up quickly. Brake on reversal as well as release.
  const braking = strength <= 0.001 || target.x * motion.velocity.x + target.z * motion.velocity.z < 0;
  const rate = braking ? DECELERATION : Math.min(30, ACCELERATION + Math.hypot(motion.velocity.x, motion.velocity.z) * 14);
  const change = Math.min(gap, rate * grip * dt);
  const velocity = gap > 1e-9
    ? { x: motion.velocity.x + (dx / gap) * change, z: motion.velocity.z + (dz / gap) * change }
    : target;
  const moving = Math.hypot(velocity.x, velocity.z);
  let heading = motion.heading;
  let turning = 0;
  if (moving > 0.15) {
    const wanted = Math.atan2(velocity.z, velocity.x);
    const turn = angleGap(heading, wanted) * (1 - Math.exp(-TURN_RATE * dt));
    heading += turn;
    turning = turn / Math.max(dt, 1e-3);
  }
  // Lean up to about 6°, eased, toward the side you are turning.
  const leanTarget = Math.max(-0.1, Math.min(0.1, turning * 0.03)) * Math.min(1, moving / speed);
  const lean = motion.lean + (leanTarget - motion.lean) * (1 - Math.exp(-8 * dt));
  const phase = moving > 0.15 ? (motion.phase + dt * moving * 2.6) % (Math.PI * 2) : 0;
  return { velocity, heading, lean, phase };
}

/** Lean and bob as drawn: none under reduced motion, and no bob while standing. */
export function pose(motion: Motion, reducedMotion: boolean) {
  if (reducedMotion) return { lean: 0, bob: 0 };
  const moving = Math.hypot(motion.velocity.x, motion.velocity.z);
  return { lean: motion.lean, bob: moving > 0.15 ? Math.abs(Math.sin(motion.phase)) * 0.06 : 0 };
}

/**
 * Gentle life when nobody is walking: a slow breath (a tiny change of size) and, when seated,
 * a small sway. Each person keeps their own rhythm, so a room never pulses in step. None with
 * reduced motion.
 */
export function idle(seed: string, seconds: number, seated: boolean, reducedMotion: boolean) {
  if (reducedMotion) return { breath: 1, sway: 0 };
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  const phase = (hash / 997) * Math.PI * 2;
  return {
    breath: 1 + 0.015 * Math.sin((seconds / 4.2) * Math.PI * 2 + phase),
    sway: seated ? 0.035 * Math.sin((seconds / 6.5) * Math.PI * 2 + phase) : 0,
  };
}

/**
 * A soft push away from anyone inside your personal space, as a direction to add to your
 * input. Strongest when overlapping, nothing at the edge, so you steer round people rather
 * than bumping and stopping. On the very same point there is no direction away, so each person
 * brings their own: `apart`, an angle.
 */
export function repulsion(self: Point, others: readonly Point[], space = PERSONAL_SPACE, apart = 0): Point {
  let x = 0;
  let z = 0;
  for (const other of others) {
    const dx = self.x - other.x;
    const dz = self.z - other.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= space) continue;
    const push = ((space - distance) / space) * REPULSION;
    if (distance < 1e-4) {
      x += Math.cos(apart) * push;
      z += Math.sin(apart) * push;
      continue;
    }
    x += (dx / distance) * push;
    z += (dz / distance) * push;
  }
  return { x, z };
}

/** The phone joystick: its base and knob sizes in CSS pixels (the knob is the touch target). */
export const JOYSTICK_RADIUS = 52;
export const JOYSTICK_KNOB = 48;
const DEAD_ZONE = 0.12;

/**
 * A joystick drag (pixels from where the thumb went down) as walking input: screen up is
 * north (the camera never turns), a small dead zone, full speed at the base's rim.
 */
export function joystickInput(dx: number, dy: number, radius = JOYSTICK_RADIUS): Point {
  const distance = Math.hypot(dx, dy);
  const strength = Math.min(1, distance / radius);
  if (strength < DEAD_ZONE) return { x: 0, z: 0 };
  const eased = (strength - DEAD_ZONE) / (1 - DEAD_ZONE);
  return { x: (dx / distance) * eased, z: (dy / distance) * eased };
}

/** Where the knob sits: under the thumb, kept inside the base. */
export function joystickKnob(dx: number, dy: number, radius = JOYSTICK_RADIUS) {
  const distance = Math.hypot(dx, dy);
  if (distance <= radius) return { x: dx, z: dy };
  return { x: (dx / distance) * radius, z: (dy / distance) * radius };
}

/** How far ahead of you the camera looks while you walk, in world units at full speed. */
export const LOOK_AHEAD = 1.4;

/**
 * The camera's look-ahead offset, eased toward the walking direction and back to centre when
 * you stop. Under reduced motion there is none.
 */
export function lookAhead(current: Point, velocity: Point, dt: number, reducedMotion: boolean): Point {
  if (reducedMotion) return { x: 0, z: 0 };
  const scale = LOOK_AHEAD / 3.2;
  const target = { x: velocity.x * scale, z: velocity.z * scale };
  const k = 1 - Math.exp(-(Math.hypot(velocity.x, velocity.z) > 0.1 ? 2.5 : 1.8) * dt);
  return { x: current.x + (target.x - current.x) * k, z: current.z + (target.z - current.z) * k };
}
