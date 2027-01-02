// Locate the break towards the wheel well along the measured front section.
// Deep noses turn sooner. Keep a painted pier on each side of the grille and
// leave enough metal beyond the outer brake ducts for the arch return.
export function circuitPorts(section: (u: number) => number, halfWidth: number, height: number) {
  const limit = (n: number) => Math.max(0, Math.min(1, n));
  const tip = section(0);
  let bend = 0;
  for (let i = 0; i < 8; i++) {
    const t = 0.46 + i * 0.046;
    // Average both ends of a small interval so a plate recess doesn't
    // decide how far around the corner a duct should run.
    const rake = (section(t - 0.06) - section(t + 0.06)) / (0.12 * halfWidth);
    const setback = (tip - section(t)) / halfWidth;
    bend += limit(0.65 * (rake - 0.07) + 2.4 * (setback - 0.02)) / 8;
  }
  const tall = limit((height / halfWidth - 0.27) / 0.32);
  const bottom = 0.61 - 0.185 * bend - 0.044 * tall;
  const top = 0.475 - 0.099 * bend + 0.056 * tall;
  const outer = 0.899 - 0.068 * bend;
  return {
    bottom,
    top,
    outer,
    low: bottom + 0.079,
    high: top + 0.099,
    grilleHeight: 0.784 - 0.141 * tall,
    ductHeight: 0.765 + 0.112 * bend - 0.063 * tall,
    ribs: Math.max(3, Math.min(8, Math.round((height * (0.63 - 0.14 * tall)) / 0.035))),
    ridge: 0.016 + 0.029 * bend,
  };
}

// The upper flange can cross a grille opening, a lamp socket or a number
// plate recess. Following each ray with the visible paint produces sharp
// ripples in the reflections. Fair the transverse section across the
// openings, favouring the outer sheet. Leave the wheel-arch join fixed.
export function fairSection(sample: (t: number) => number) {
  const n = 48;
  const raw = Array.from({ length: n + 1 }, (_, i) => sample(i / n));
  let line = raw;
  for (let pass = 0; pass < 10; pass++) {
    const next = line.slice();
    for (let i = 0; i < n; i++) {
      // A mirror boundary gives zero slope at the centre of the bumper.
      const middle = line[i],
        left = line[Math.abs(i - 1)],
        right = line[i + 1];
      const delta = (left + right - 2 * middle) * 0.25;
      const envelope = pass < 6 && delta < 0 ? 0.48 : 1;
      const anchor = Math.min(1, (n - i) / 5);
      next[i] = middle + delta * envelope * anchor;
    }
    line = next;
  }
  // Uniform cubic B-spline. Continue the last chord past the edge so the
  // curve runs through the original end and the arch return stays closed.
  return (u: number) => {
    const index = Math.min(1, Math.abs(u)) * n;
    const i = Math.min(n - 1, Math.floor(index)),
      t = index - i,
      s = 1 - t;
    const a = line[Math.abs(i - 1)],
      b = line[i],
      c = line[i + 1];
    const d = i + 2 > n ? 2 * c - b : line[i + 2];
    return (
      (a * s * s * s +
        b * (4 - 6 * t * t + 3 * t * t * t) +
        c * (4 - 6 * s * s + 3 * s * s * s) +
        d * t * t * t) /
      6
    );
  };
}

// Narrow triangles where a curved duct meets the skin bias area-weighted
// normals. Evaluate both surface tangents independently of the vent layout.
// The shared points on the side returns retain their rolled edge normals.
type XYZ = [number, number, number];
export function fasciaNormal(
  face: (u: number, v: number, d: number) => XYZ,
  u: number,
  v: number,
): XYZ | undefined {
  if (Math.abs(u) > 0.974) return;
  const left = face(u - 0.002, v, 0),
    right = face(u + 0.002, v, 0);
  const bottom = face(u, Math.max(0, v - 0.003), 0),
    top = face(u, Math.min(1, v + 0.003), 0);
  const a = right[0] - left[0],
    b = right[1] - left[1],
    c = right[2] - left[2];
  const d = top[0] - bottom[0],
    e = top[1] - bottom[1],
    f = top[2] - bottom[2];
  const x = b * f - c * e,
    y = c * d - a * f,
    z = a * e - b * d;
  const length = Math.hypot(x, y, z);
  if (length > 1e-10) return [x / length, y / length, z / length];
}
