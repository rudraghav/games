import type { PartyPulse } from '@games/api-client';
import type { Point } from './layout';
import { roundPosition } from './presence';

// The API admits 66 pulses per actor per minute. Charge one second per
// dispatch, borrowing up to three seconds for actions. Even with zero RTT
// this keeps a visit at or below 64 starts in any 60-second window without
// spending the whole minute's budget and then starving the voice heartbeat.
const credit = 3000;
const minimumGap = 120;

/** One visit, one monotonic clock. No timers, audio grants or pending user
 * actions are stored here. The caller re-reads the live pose at dispatch. */
export class PartyPacing {
  private last?: Pick<PartyPulse, 'x' | 'z' | 'held' | 'dance'>;
  private sentAt = -Infinity;
  private chargedUntil = -Infinity;
  private blockedUntil = -Infinity;
  private active = false;
  private observedActive = false;
  private x = 0;
  private z = 0;
  private walking = false;
  private edge = false;
  private requested = false;

  /** Coalesce server change notifications until a fresh request starts.
   * No payload, roster, lease or deadline comes from the notification. */
  wake() {
    if (this.requested) return false;
    this.requested = true;
    return true;
  }

  /** While drawing, ignore tiny startup shifts until the move will be
   * visible on a phone. Housekeeping still delivers taps and the final stop. */
  walkingSample(point: Point, active: boolean) {
    if (!this.walking && Math.hypot(point.x - this.x, point.z - this.z) < 0.06) return false;
    if (roundPosition(point.x) === this.x && roundPosition(point.z) === this.z) return false;
    return this.observe(point, active);
  }

  /** Sample on the floor's existing housekeeping tick. A still frame after
   * a walk flushes the endpoint only if the server hasn't seen it yet. */
  observe(point: Point, active = false) {
    const x = roundPosition(point.x);
    const z = roundPosition(point.z);
    const moving = x !== this.x || z !== this.z;
    const changed = moving !== this.walking;
    const groupChanged = active !== this.observedActive;
    this.x = x;
    this.z = z;
    this.observedActive = active;
    this.walking = moving;
    if (changed) this.edge = true;
    return changed || groupChanged;
  }

  /** Time from now to the next permissible send. Check again after waiting:
   * a queued step, drink or position may have changed while the wire was busy. */
  delay(now: number, body: PartyPulse, active = false) {
    const last = this.last;
    const urgent =
      !last ||
      this.requested ||
      body.cue ||
      body.held !== last.held ||
      body.dance !== last.dance ||
      active !== this.active ||
      (this.edge && (body.x !== last.x || body.z !== last.z));
    const interval = active || body.dance ? 1080 : this.walking ? 1200 : 2000;
    const due = urgent ? now : this.sentAt + interval;
    return Math.ceil(
      Math.max(
        0,
        Math.max(due, this.sentAt + minimumGap, this.chargedUntil - credit, this.blockedUntil) -
          now,
      ),
    );
  }

  sent(now: number, body: PartyPulse, active = false) {
    if (!this.last) {
      this.x = body.x;
      this.z = body.z;
    }
    this.sentAt = now;
    this.chargedUntil = Math.max(this.chargedUntil, now) + 1000;
    this.last = { x: body.x, z: body.z, held: body.held, dance: body.dance };
    this.active = this.observedActive = active;
    this.requested = this.edge = false;
  }

  retry(now: number, delay: number) {
    this.blockedUntil = Math.max(this.blockedUntil, now + delay);
  }

  /** A new snapshot is needed, but switching tabs must not evade backoff. */
  resume(now: number) {
    this.last = undefined;
    this.requested = this.edge = this.walking = false;
    this.retry(now, 200);
  }
}
