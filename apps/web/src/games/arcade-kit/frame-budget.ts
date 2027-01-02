// Isolated stalls and tab suspension tell us little about sustained load.
// A clean recovery window takes at least 120 frames AND 1.92 seconds, so
// high-refresh displays do not rush the next expensive buffer allocation.
export function frameBudget(lateAfter = 25) {
  let n = 0,
    late = 0,
    severe = 0,
    elapsed = 0,
    clean = 0;
  function reset() {
    n = late = severe = elapsed = clean = 0;
  }
  return {
    reset,
    sample(ms: number) {
      if (!Number.isFinite(ms) || ms <= 0 || ms >= 1000) {
        reset();
        return 0;
      }
      // A single faster frame in an otherwise saturated fight should
      // not delay the emergency reduction by a full 120-frame window.
      severe = ms >= 48 ? severe + 1 : Math.max(0, severe - 2);
      if (severe >= 16) {
        reset();
        return -1;
      }
      if (ms > lateAfter) late++;
      elapsed += ms;
      if (++n < 120 || (elapsed < 1920 && late <= 19)) return 0;
      const overloaded = late > 19;
      clean = late < 4 ? clean + 1 : 0;
      n = late = elapsed = 0;
      if (overloaded) return -1;
      if (clean === 3) {
        clean = 0;
        return 1;
      }
      return 0;
    },
  };
}

/** First-person games aim for 60 frames a second. A 50 Hz screen is on time, not late. */
const SMOOTH_MS = 21;

/**
 * Trades sharpness for speed: steps down a list of scales while frames run late and back up when
 * there is room. A step that was too much is not tried again, so the picture does not keep changing.
 */
export function adaptiveScale(scales: readonly number[]) {
  const budget = frameBudget(SMOOTH_MS);
  let level = 0,
    best = 0,
    raised = false;
  return {
    get scale() {
      return scales[level];
    },
    /** Count one frame. True when the scale changed. */
    sample(ms: number) {
      const change = budget.sample(ms);
      if (!change) return false;
      const before = level;
      if (change < 0) {
        level = Math.min(level + 1, scales.length - 1);
        if (raised) best = level;
      } else level = Math.max(level - 1, best);
      raised = level < before;
      return level !== before;
    },
  };
}
