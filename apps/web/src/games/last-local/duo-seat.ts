import type { Input } from './types';
import { idle } from './duo-wire';

/**
 * The controls one player sent last, kept until the next step uses them. The browser that hosts a
 * party's run and the server for one Wi-Fi network both use this.
 */
export type Seat = { intent: Input; press?: Input; seen: number };

/** A player who goes quiet stops running and firing instead of repeating their last move. */
const QUIET = 300;

export const createSeat = (now: number): Seat => ({ intent: idle, seen: now });

export function resetSeat(seat: Seat) {
  seat.intent = idle;
  seat.press = undefined;
}

// Keep discrete actions through the next step, even if a release arrives
// before it. At most one move and one action for each step and seat.
export function receiveInput(seat: Seat, input: Input, now: number) {
  seat.seen = now;
  if (input.pressed || input.dash || input.swap || input.interact || input.reload) {
    const old = seat.press ?? idle;
    seat.press = {
      ...input,
      dash: input.dash || old.dash,
      dashAngle: input.dashAngle ?? old.dashAngle,
      swap: input.swap || old.swap,
      reload: input.reload || old.reload,
      interact: input.interact || old.interact,
      fire: input.fire || old.fire,
    };
  }
  seat.intent = {
    ...input,
    dash: false,
    pressed: false,
    reload: false,
    swap: false,
    interact: false,
  };
}

export function takeInput(seat: Seat, now: number) {
  if (now - seat.seen > QUIET) resetSeat(seat);
  if (!seat.press) return seat.intent;
  const input = seat.press;
  seat.press = undefined;
  return input;
}
