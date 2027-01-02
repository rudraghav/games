import type { BufferAttribute, InterleavedBufferAttribute } from 'three';

// The tyre's radius is not the stamped opening height. Sample the bottom
// edge of the outer sheet metal across the crown before growing a flare.
// This keeps the opening concentric near the ground while raising its top
// on vehicles with long suspension travel. Ignore isolated high trim.
export function archProbe(axles: number[], radius: number, halfWidth: number) {
  const bins = axles.map(() => [Infinity, Infinity, Infinity]);
  const top = 2 * radius + 0.022;
  function sample(points: BufferAttribute | InterleavedBufferAttribute, i: number) {
    const y = points.getY(i);
    if (y < top - 0.028 || y > top + 0.28 || Math.abs(points.getZ(i)) < halfWidth * 0.78) return;
    const x = points.getX(i),
      axle = x < 0 ? 0 : 1;
    const offset = (x - axles[axle]) / radius;
    if (Math.abs(offset) > 0.42 || !bins[axle]) return;
    const zone = offset < -0.14 ? 0 : offset < 0.14 ? 1 : 2;
    bins[axle][zone] = Math.min(bins[axle][zone], y);
  }
  function lift(x: number) {
    const samples = bins[axles.indexOf(x)]?.filter(Number.isFinite) ?? [];
    if (samples.length < 2) return 0;
    const gap = Math.min(...samples) - top;
    return gap > 0.048 ? Math.min(0.235, gap - 0.022) : 0;
  }
  return { sample, lift };
}

// The thin edge of a high arch is often painted black and belongs to a trim
// mesh. Look for a supported lip along five vertical sections independently on
// each side of the shell. A lone vertex or a narrow bar cannot lift the arch.
export function archSeat(
  sample: (x: number, y: number) => number,
  axle: number,
  radius: number,
  halfWidth: number,
  fallback: number,
) {
  const crown = radius * 2 + 0.022;
  const gaps: number[] = [];
  for (const t of [-0.28, -0.14, 0, 0.14, 0.28]) {
    const x = axle + radius * t;
    for (let step = 0; step <= 30; step++) {
      const y = crown + step * 0.01;
      if (sample(x, y) < halfWidth * 0.77 || sample(x, y + 0.018) < halfWidth * 0.77) continue;
      gaps.push(y - crown);
      break;
    }
  }
  if (gaps.length < 3) return fallback;
  gaps.sort((a, b) => a - b);
  return Math.max(0, gaps[Math.floor(gaps.length / 2)] - 0.012);
}

// The outer edge should enter the actual side panel. Measure a strip
// along the outside of the flare once, then interpolate every patch
// from that same seam to keep lips, vents and bolt heads registered.
export function archSeam(
  sample: (x: number, y: number) => number,
  edge: (u: number) => [number, number],
  halfWidth: number,
  envelope: (x: number) => number,
) {
  const n = 44,
    values: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = edge(i / n);
    const width = sample(x, y);
    // Where a wheel opening extends beyond the nominal flare use the
    // previous body envelope, still allowing a narrow flange behind it.
    values.push(width > halfWidth * 0.74 ? width - 0.018 : envelope(x) - 0.072);
  }
  const smoothed = values.map(
    (v, i) => 0.25 * ((values[i - 1] ?? v) + 2 * v + (values[i + 1] ?? v)),
  );
  return (u: number) => {
    const t = Math.max(0, Math.min(n, u * n)),
      i = Math.min(n - 1, Math.floor(t));
    return smoothed[i] + (smoothed[i + 1] - smoothed[i]) * (t - i);
  };
}
