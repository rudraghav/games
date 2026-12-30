import { resolveMove } from './navigation';
import type { Point, Zone } from './layout';

/** The small things that move by themselves in a top-down room. Plain numbers, no drawing. */

export interface Ball extends Point {
  vx: number;
  vz: number;
  roll: number;
}
const BALL_RADIUS = 0.5;
const KICK = 0.95;
const DRAG = 1.15;

/** Whoever walks into the ball sends it on. It rolls to a stop and bounces off what is solid. */
export function rollBall(ball: Ball, people: readonly Point[], zone: Zone, dt: number): Ball {
  let { vx, vz } = ball;
  for (const person of people) {
    const dx = ball.x - person.x;
    const dz = ball.z - person.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= KICK) continue;
    const [nx, nz] = distance < 1e-4 ? [1, 0] : [dx / distance, dz / distance];
    const push = 7.5 - (vx * nx + vz * nz);
    if (push > 0) {
      vx += nx * push;
      vz += nz * push;
    }
  }
  const slow = Math.exp(-DRAG * dt);
  vx *= slow;
  vz *= slow;
  if (Math.hypot(vx, vz) < 0.06) return { ...ball, vx: 0, vz: 0 };
  const wanted = { x: ball.x + vx * dt, z: ball.z + vz * dt };
  const at = resolveMove(zone, wanted, BALL_RADIUS);
  const ox = at.x - wanted.x;
  const oz = at.z - wanted.z;
  const off = Math.hypot(ox, oz);
  if (off > 1e-5) {
    const nx = ox / off;
    const nz = oz / off;
    const into = vx * nx + vz * nz;
    if (into < 0) {
      vx -= 1.7 * into * nx;
      vz -= 1.7 * into * nz;
    }
  }
  return { ...at, vx, vz, roll: ball.roll + Math.hypot(vx, vz) * dt * 1.4 * (vx < 0 ? 1 : -1) };
}

/** A crab stays near its home and runs sideways from whoever comes close. */
export function scuttle(crab: Point, home: Point, people: readonly Point[], seconds: number, dt: number): Point {
  let goal = {
    x: home.x + Math.sin(seconds * 0.31 + home.x) * 1.1,
    z: home.z + Math.cos(seconds * 0.23 + home.z) * 0.4,
  };
  let speed = 0.7;
  for (const person of people) {
    const dx = crab.x - person.x;
    if (Math.hypot(dx, crab.z - person.z) > 2.2) continue;
    goal = { x: home.x + (dx < 0 ? -2.6 : 2.6), z: home.z };
    speed = 4.6;
  }
  const dx = goal.x - crab.x;
  const dz = goal.z - crab.z;
  const distance = Math.hypot(dx, dz);
  const step = Math.min(distance, speed * dt);
  return distance < 1e-3 ? crab : { x: crab.x + (dx / distance) * step, z: crab.z + (dz / distance) * step };
}
