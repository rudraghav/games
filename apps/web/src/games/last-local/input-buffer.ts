import type { Input, Player, Slot } from './types';
import { dodgeHeading } from './survival';

// One outstanding press at most. A held trigger doesn't deposit a spare round on release.
// Timers mirror the next fixed step, which advances cooldowns before firing.
export const pressWindow = 5 / 60;
export function pressBuffer() {
  let shot: { slot: Slot; remaining: number; ax: number; ay: number; assist?: boolean } | undefined;
  let dodge: { remaining: number; angle: number } | undefined;
  return {
    reset() {
      shot = undefined;
      dodge = undefined;
    },
    sample(input: Input, p: Player, dt: number) {
      // Lock the dodge independently, before a queued shot can replace the current aim.
      if (input.dash && p.dashCooldown <= pressWindow + dt)
        dodge = { remaining: pressWindow, angle: dodgeHeading(input, p.angle) };
      if (dodge) {
        if (p.dashCooldown <= dt) {
          input.dash = true;
          input.dashAngle = dodge.angle;
          dodge = undefined;
        } else {
          dodge.remaining -= dt;
          if (dodge.remaining < -1e-7) dodge = undefined;
        }
      }
      const slot = p.sidearm || !p.primary ? p.backup : p.primary;
      if (
        input.reload ||
        input.interact ||
        input.swap ||
        input.cycle ||
        (shot && shot.slot !== slot)
      )
        shot = undefined;
      else if (input.pressed && Math.max(p.cooldown, p.reload) <= pressWindow + dt)
        shot = { slot, remaining: pressWindow, ax: input.ax, ay: input.ay, assist: input.assist };
      if (shot) {
        if (Math.max(p.cooldown, p.reload) <= dt) {
          if (!input.fire) {
            input.ax = shot.ax;
            input.ay = shot.ay;
            input.assist = shot.assist;
            input.fire = true;
          }
          shot = undefined;
        } else {
          shot.remaining -= dt;
          if (shot.remaining < -1e-7) shot = undefined;
        }
      }
      return input;
    },
  };
}
