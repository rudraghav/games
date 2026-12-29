import { distance } from './sim-geometry';
import type { SimState } from './sim-model';
import { stride } from './simulation';
import { dodge } from './survival';
import type { Input, Player } from './types';

/** True when `a` was counted after `b`. Counts are 16 bits and go round. */
export const later = (a: number, b: number) => a !== b && ((a - b) & 0xffff) < 0x8000;

/** Further apart than this, the host moved us for a reason. Jump there. */
const SNAP = 2.5;
/** Seconds for a small disagreement to fade by two thirds. */
const FADE = 0.12;

/**
 * A guest's own walking, dodging and aiming, shown at once. The host still decides where everyone
 * is. Its answer is about a tenth of a second old when it lands, so the steps taken since then go
 * on top, and any difference left over fades out instead of jumping.
 */
export function foresight(first: Player) {
  const me = { ...first };
  let { x, y } = first;
  let offX = 0,
    offY = 0;
  const steps: { count: number; dx: number; dy: number; dash: boolean }[] = [];

  function settle(server: Player) {
    x = server.x;
    y = server.y;
    offX = offY = 0;
    steps.length = 0;
    me.dashTime = 0;
    me.angle = server.angle;
  }

  return {
    /** How far ahead of the host's last answer this player is drawn. */
    ahead: (server: Player) => ({ x: x + offX - server.x, y: y + offY - server.y }),

    /** The host has used every input up to `heard`, and this is where that left us. */
    answer(server: Player, heard: number, lead: number) {
      while (steps.length && !later(steps[0].count, heard)) steps.shift();
      if (server.hp <= 0) return settle(server);
      const shown = { x: x + offX, y: y + offY };
      x = server.x;
      y = server.y;
      for (const step of steps) {
        x += step.dx;
        y += step.dy;
      }
      if (distance(shown, { x, y }) > SNAP) offX = offY = 0;
      else {
        offX = shown.x - x;
        offY = shown.y - y;
      }
      if (!steps.some((step) => step.dash)) {
        me.dashCooldown = Math.max(0, server.dashCooldown - lead);
      }
    },

    /** Take this step now. `s.player` becomes the player to draw. */
    step(s: SimState, server: Player, input: Input, dt: number, count: number) {
      if (server.hp <= 0) {
        settle(server);
        s.player = server;
        return;
      }
      const { dashTime, dashAngle, dashCooldown, angle, vx, vy } = me;
      Object.assign(me, server, { x, y, dashTime, dashAngle, dashCooldown, angle, vx, vy });
      s.player = me;
      const sprint = dodge(s, input, dt);
      stride(s, input, dt, sprint);
      steps.push({ count, dx: me.x - x, dy: me.y - y, dash: !!input.dash });
      if (steps.length > 120) steps.shift();
      x = me.x;
      y = me.y;
      const fade = Math.exp(-dt / FADE);
      offX *= fade;
      offY *= fade;
      me.x += offX;
      me.y += offY;
    },
  };
}
