import { MAX_RATE_HZ, MAX_SPEED, roundPosition, type PresenceState } from './presence';

// Each broadcast includes the sender and every receiving connection. Aim for
// 70 events/s in one instance with all guests walking. This is a local pacing
// target, not a guarantee across instances, joins, presence traffic or chat.
const eventTarget = 70;
const minimum = 1000 / MAX_RATE_HZ;
const maxGap = 2000;
// Keep one correction in reserve for small groups. At nine or more
// simultaneous walkers, even one extra round of sends can saturate a room.
const crowd = 9;

/** Latest value only. Save the short burst allowance for starts, turns, seats
 * and stops. Straight movement needs only an occasional correction. */
export class BroadcastMotion {
  private audience = 0;
  private interval = minimum;
  private last: PresenceState | undefined;
  private sent = -Infinity;
  private charged = -Infinity;
  private forced = true;
  private previous: PresenceState | undefined;

  sync(connections: number) {
    if (this.audience <= 1 && connections > 1) this.force();
    this.audience = connections;
    this.interval = Math.max(minimum, Math.min(maxGap, (1000 * connections ** 2) / eventTarget));
  }

  force() {
    this.forced = true;
  }

  offer(state: PresenceState, now: number) {
    const prior = this.previous;
    this.previous = state;
    const elapsed = now - this.sent;
    if (this.audience < 2 || elapsed < minimum) return null;
    // Use actual movement, never a held key against a wall or a paused scene.
    const v = state.drift;
    const speed = v ? Math.hypot(v.x, v.z) : 0;
    const moving = !prior || state.x !== prior.x || state.z !== prior.z;
    const drift =
      moving && !state.seat && v && speed >= 0.08 && speed <= MAX_SPEED
        ? { x: roundPosition(v.x), z: roundPosition(v.z) }
        : undefined;
    const last = this.last;
    const changed =
      this.forced ||
      !last ||
      state.held !== last.held ||
      state.seat?.anchor !== last.seat?.anchor ||
      state.seat?.since !== last.seat?.since;
    const dx = last ? state.x - last.x : 0;
    const dz = last ? state.z - last.z : 0;
    const stop = !!last?.drift && !drift;
    const burst = this.audience >= crowd ? 1 : 2;
    // Always deliver one final stop and explicit prop/seat changes. Repay
    // that extra send before sending more motion, even after a quick restart.
    if (!changed && !stop) {
      if (!drift && Math.abs(dx) < 0.006 && Math.abs(dz) < 0.006) return null;
      const seconds = elapsed / 1000;
      if (
        last?.drift &&
        drift &&
        elapsed < Math.max(450, this.interval) &&
        Math.hypot(dx - last.drift.x * seconds, dz - last.drift.z * seconds) < 0.12 &&
        Math.hypot(drift.x - last.drift.x, drift.z - last.drift.z) < 0.4
      )
        return null;
      if (now < this.charged - (burst - 1) * this.interval) return null;
    }
    this.charged = Math.min(now + 2 * this.interval, Math.max(now, this.charged) + this.interval);
    this.sent = now;
    this.forced = false;
    this.last = {
      x: roundPosition(state.x),
      z: roundPosition(state.z),
      seat: state.seat,
      held: state.held,
      ...(drift ? { drift } : {}),
    };
    return this.last;
  }
}
