import { nearestToSight, wrapAngle } from '../arcade-kit/angles';
import type { Controls } from '../arcade-kit/first-person-input';
import { clearPath, distance } from './geometry';
import type { Input, World } from './model';

const STEEPEST = 1.38;
const MOUSE_TURN = 0.00245;
const KEY_TURN = 2.25;
/** Aiming slows the turn. */
const AIM_TURN = 0.58;
/** Aim help for thumbs: how close to the crosshair, in radians, and how much of the way. */
const HELP = { cone: 0.145, pull: 0.36 };

/** Where the player looks. Yaw grows to the right. */
export function sight() {
  let yaw = 0,
    pitch = 0;
  function turn(right: number, down: number) {
    yaw += right;
    pitch = Math.max(-STEEPEST, Math.min(STEEPEST, pitch - down));
  }
  /** Mild help only around the crosshair, never through walls. */
  function help(w: World, seat: number) {
    const p = w.players[seat];
    const targets = w.zombies
      .filter((b) => b.hp && clearPath(p.x, p.z, b.x, b.z, p.y + 1.58, b.y + 1.41, w.gate))
      .map((b) => ({
        across: wrapAngle(Math.atan2(b.x - p.x, p.z - b.z) - yaw),
        up: Math.atan2(b.y - p.y - 0.17, distance(p, b)) - pitch,
      }));
    const target = nearestToSight(targets, HELP.cone);
    if (!target) return;
    yaw += target.across * HELP.pull;
    pitch += target.up * HELP.pull;
  }
  return {
    face(h: number, v: number) {
      yaw = h;
      pitch = v;
    },
    look(dx: number, dy: number, touch: boolean, aiming: boolean) {
      const rate = (touch ? 3.4 / Math.min(650, innerWidth) : MOUSE_TURN) * (aiming ? AIM_TURN : 1);
      turn(dx * rate, dy * rate);
    },
    read(controls: Controls, dt: number, w: World, seat: number, touch: boolean): Input {
      const rate = dt * KEY_TURN * (controls.aim ? AIM_TURN : 1);
      turn(controls.turn * rate, controls.tilt * rate);
      const fire = controls.down('fire');
      if (touch && fire) help(w, seat);
      return {
        yaw,
        pitch,
        forward: controls.forward,
        right: controls.right,
        sprint: controls.sprint,
        fire,
        aim: controls.aim,
        use: controls.tapped('use'),
        swap: controls.tapped('swap'),
        reload: controls.tapped('reload'),
      };
    },
  };
}

export function heldInput(input: Input) {
  return { ...input, swap: false, use: false, reload: false };
}
