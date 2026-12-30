/**
 * The one line under the score. A later message replaces an earlier one, except that a call, such
 * as a horde on its way, stays up until its time is over.
 */
export function headline() {
  let until = 0,
    called = 0;
  return {
    /** Whether this message may be shown now. */
    say(now: number, life: number, call = false) {
      if (!call && now < called) return false;
      until = now + life;
      if (call) called = until;
      return true;
    },
    over: (now: number) => now >= until,
    /** A new run starts its clock again. */
    clear() {
      until = called = 0;
    },
  };
}
