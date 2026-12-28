/** Two-second quality windows. Recovery needs sustained spare capacity.
 * A failed recovery probe doubles the quiet time before another attempt.
 */
export const WINDOW_MS = 2000;
export const P95_LIMIT_MS = 20;
export const STEP = 0.5;
export const FLOOR = 1;
const CLEAN_WINDOWS = 6;

export function startingRatio(devicePixelRatio: number, cap = 2) {
  return Math.max(FLOOR, Math.min(cap, devicePixelRatio || 1));
}

// Apply a step to the actual backing resolution. On a 4K panel simply
// clamping 2, 1.5 and 1 to the pixel budget yields three identical buffers.
// Keep the full CSS viewport, camera and DOM labels at every quality level.
export function venueRatio(
  width: number,
  height: number,
  ratio: number,
  ceiling = ratio,
  budget = 2_400_000,
) {
  const peak = Math.min(
    ceiling,
    Math.sqrt(budget / Math.max(1, width * height)),
    4096 / Math.max(1, width, height),
  );
  if (ratio >= ceiling || ceiling <= FLOOR) return peak;
  const floor = Math.min(FLOOR, peak * 0.78);
  return floor + (peak - floor) * ((ratio - FLOOR) / (ceiling - FLOOR));
}

export function percentile(values: readonly number[], p: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export class FrameGovernor {
  ratio: number;
  readonly ceiling: number;
  private windowStart = -1;
  private samples = 0;
  private late = 0;
  private tight = 0;
  private clean = 0;
  private recoverAfter = CLEAN_WINDOWS;
  private probing = false;
  private slowSince = -1;
  /** Frames counted in each finished second, for measurements. */
  readonly perSecond: number[] = [];
  private second = -1;
  private frames = 0;

  constructor(
    devicePixelRatio: number,
    private readonly adaptive = true,
  ) {
    this.ratio = this.ceiling = startingRatio(devicePixelRatio);
  }

  // A paused arcade, hidden tab or resize isn't evidence of GPU overload.
  interrupt() {
    this.windowStart = this.slowSince = this.second = -1;
    this.frames = this.samples = this.late = this.tight = this.clean = 0;
    this.probing = false;
  }

  frame(now: number, frameMs: number): number | 'slow' | null {
    if (frameMs >= 1000 || frameMs <= 0 || !Number.isFinite(frameMs)) {
      this.interrupt();
      return null;
    }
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
    // The old p95 index is floor(.95 * n). Counting samples over a fixed
    // threshold gives the same comparison without allocating and sorting.
    this.samples++;
    if (frameMs > P95_LIMIT_MS) this.late++;
    if (frameMs > 18) this.tight++;
    const elapsed = now - this.windowStart;
    if (elapsed < WINDOW_MS) return null;
    const overloaded = this.late * 20 >= this.samples;
    const spare = this.tight * 20 < this.samples;
    const tooSlow = elapsed >= this.samples * 50;
    this.samples = this.late = this.tight = 0;
    this.windowStart = now;
    if (!overloaded) {
      this.slowSince = -1;
      this.probing = false;
      this.clean = spare ? this.clean + 1 : 0;
      if (this.clean >= this.recoverAfter && this.adaptive && this.ratio < this.ceiling) {
        this.clean = 0;
        this.probing = true;
        this.ratio = Math.min(this.ceiling, this.ratio + STEP);
        return this.ratio;
      }
      return null;
    }
    this.clean = 0;
    if (this.adaptive && this.ratio > FLOOR) {
      this.recoverAfter = this.probing ? Math.min(24, this.recoverAfter * 2) : CLEAN_WINDOWS;
      this.probing = false;
      this.ratio = Math.max(FLOOR, this.ratio - STEP);
      return this.ratio;
    }
    // A few stalls can justify lower resolution, but only sustained low
    // throughput at the floor warrants taking someone out of the 3D room.
    if (tooSlow) {
      if (this.slowSince < 0) this.slowSince = now;
      else if (now - this.slowSince >= 5000 - WINDOW_MS) {
        this.slowSince = Infinity;
        return 'slow';
      }
    } else this.slowSince = -1;
    return null;
  }
}
