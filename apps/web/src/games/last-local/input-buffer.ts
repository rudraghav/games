import type { Input, Player, Slot } from './types';

// One outstanding press at most. A held trigger doesn't deposit a spare round on release.
// Timers mirror the next fixed step, which advances cooldowns before firing.
export const pressWindow = 5 / 60;
export function pressBuffer() {
  let shot: { slot: Slot; remaining: number; ax: number; ay: number; assist?: boolean } | undefined;
  let dodge = 0;
  return {
    reset() {
      shot = undefined;
      dodge = 0;
    },
    sample(input: Input & { pressed?: boolean }, p: Player, dt: number) {
      const slot = p.sidearm || !p.primary ? p.backup : p.primary;
      if (input.reload || input.interact || input.swap || (shot && shot.slot !== slot))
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
      if (input.dash) dodge = pressWindow + dt;
      if (dodge > 0) {
        if (p.dashCooldown <= dt) {
          input.dash = true;
          dodge = 0;
        } else dodge = Math.max(0, dodge - dt);
      }
      return input;
    },
  };
}
