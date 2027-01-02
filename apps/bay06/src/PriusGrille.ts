// Only this lattice is removable. The separate trim_grille_12 skin also
// contains the upper slot, badge backing and the two stock fog light pockets.
export const priusInsert = ['trim_grille_mesh_3'];

// Forward distances in mm measured across the decoded lower intake.
// Each row runs from the centre to the inboard edge of the fog surround.
// A single quadratic fit missed the bottom fold by over 9 mm.
const stations = [
  [2279, 2273, 2268, 2263, 2257, 2252, 2246, 2227, 2207, 2188],
  [2287, 2283, 2279, 2274, 2271, 2264, 2253, 2238, 2219, 2197],
  [2294, 2292, 2290, 2285, 2280, 2271, 2260, 2244, 2226, 2204],
  [2300, 2300, 2297, 2293, 2286, 2277, 2266, 2250, 2232, 2210],
  [2306, 2305, 2303, 2299, 2292, 2283, 2271, 2256, 2237, 2214],
  [2312, 2312, 2310, 2306, 2299, 2289, 2277, 2260, 2241, 2219],
];

// u spans -1..1, v spans 0..1. Keep the small overrun of the outer
// honeycomb cells tangent to the edge instead of squashing them flat.
export function priusGrille(u: number, v: number, depth: number): [number, number, number] {
  const z = 0.505 * u;
  const y = 0.218 + v * (0.202 - 0.09 * z * z);
  const col = Math.abs(u) * 9,
    row = v * 5;
  const i = Math.min(8, Math.floor(col)),
    j = Math.max(0, Math.min(4, Math.floor(row)));
  const along = (r: number) => stations[r][i] + (col - i) * (stations[r][i + 1] - stations[r][i]);
  const a = along(j);
  const x = (a + (row - j) * (along(j + 1) - a)) * 0.001;
  // The backing remains in place. Start the pattern just above it while
  // letting the -6 mm shadow plane sink behind the existing black surround.
  return [-x - 0.0035 - depth, y, z];
}
