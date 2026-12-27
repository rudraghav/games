/**
 * The frame governor (borrowed from the owner's teaching-simulator). Sharpness starts at the
 * screen's pixel ratio, at most 2. Whenever a 2-second window's 95th-percentile frame time
 * exceeds 20 ms it steps down by 0.5, to no lower than 1, and it never steps back up within
 * a visit, so the view cannot oscillate. The 95th percentile catches the stutter an average
 * hides. At the floor, a map that stays under 20 fps for 5 seconds falls back to the list.
 */

export const WINDOW_MS = 2000;
export const P95_LIMIT_MS = 20;
export const STEP = 0.5;
export const FLOOR = 1;

export function startingRatio(devicePixelRatio: number, cap = 2) {
  return Math.max(FLOOR, Math.min(cap, devicePixelRatio || 1));
}

// Limit the two festival/house scene buffers even on a 1x ultrawide screen.
// Apply at resize rather than driving the adaptive governor below its floor.
export function venueRatio(width: number, height: number, ratio: number) {
  return Math.min(
    ratio,
    Math.sqrt(2_400_000 / Math.max(1, width * height)),
    4096 / Math.max(1, width, height),
  );
}

export function percentile(values: readonly number[], p: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export class FrameGovernor {
  ratio: number;
  private window: number[] = [];
  private windowStart = -1;
  private slowSince = -1;
  /** Frames counted in each finished second, for measurements. */
  readonly perSecond: number[] = [];
  private second = -1;
  private frames = 0;

  constructor(
    devicePixelRatio: number,
    private readonly adaptive = true,
  ) {
    this.ratio = startingRatio(devicePixelRatio);
  }

  /**
   * Record one frame's duration. Returns the new ratio when it stepped down, `'slow'` once when
   * the floor is not enough, otherwise null.
   */
  frame(now: number, frameMs: number): number | 'slow' | null {
    const second = Math.floor(now / 1000);
    if (second !== this.second) {
      if (this.second >= 0) {
        this.perSecond.push(this.frames);
        if (this.perSecond.length > 120) this.perSecond.shift();
      }
      this.second = second;
      this.frames = 0;
    }
    this.frames += 1;
    if (this.windowStart < 0) this.windowStart = now;
    this.window.push(frameMs);
    if (now - this.windowStart < WINDOW_MS) return null;
    const p95 = percentile(this.window, 95);
    this.window = [];
    this.windowStart = now;
    if (p95 <= P95_LIMIT_MS) {
      this.slowSince = -1;
      return null;
    }
    if (this.adaptive && this.ratio > FLOOR) {
      this.ratio = Math.max(FLOOR, this.ratio - STEP);
      return this.ratio;
    }
    // At the floor: under 20 fps (50 ms frames) for 5 seconds hands over to the list.
    if (p95 > 50) {
      if (this.slowSince < 0) this.slowSince = now;
      else if (now - this.slowSince >= 5000 - WINDOW_MS) {
        this.slowSince = Infinity;
        return 'slow';
      }
    } else this.slowSince = -1;
    return null;
  }
}
