import { truckGrille } from './PickupFit';
type Vent = (u: number, v: number, depth: number) => [number, number, number];
// The inset follows the top opening through the shoulder, including the
// stock contour retained above a replacement front valance.
const rogue: Vent = (u, v, depth) => {
  // Continue just behind the V bezel at either end. The raised tips
  // extend beyond the chrome and tuck under the lip of the bonnet.
  const z = u * (0.282 + 0.157 * v);
  const y = 0.67 + 0.247 * v + 0.008 * u * u;
  return [-2.31 + 0.435 * (y - 0.67) + 0.505 * z * z - depth, y, z];
};
const yaris: Vent = (u, v, depth) => {
  const r = Math.abs(u);
  const z = u * (0.285 + 0.105 * v);
  const y0 = 0.55 + 0.039 * r;
  const y = y0 + (0.706 - y0) * v;
  return [-2.101 + 0.102 * Math.abs(z / 0.38) ** 1.34 + (y - 0.63) * 0.118 - depth, y, z];
};
const camry: Vent = (u, v, depth) => {
  const z = u * (0.363 + 0.086 * v);
  const y = 0.595 + 0.109 * v + (0.202 - 0.091 * v) * z * z;
  return [-2.33 + 0.305 * (y - 0.622) + 0.471 * z * z - depth, y, z];
};
// The 453 has a separate pressed upper insert. Map the corners of a
// rectangular pattern into its rounded aperture. The fore-aft curve is
// a least-squares fit to the upper portion of the scanned grille backing.
const fortwo: Vent = (u, v, depth) => {
  const t = v * 2 - 1;
  const dy = 0.134 * t * (1 - 0.51 * Math.abs(u) ** 3.1) ** (1 / 2.7);
  const z = (0.452 + 0.102 * dy) * u * (1 - 0.49 * Math.abs(t) ** 2.7) ** (1 / 3.1);
  const x =
    -1.35 -
    0.2 * dy +
    0.055 * dy ** 2 +
    14 * dy ** 3 +
    (0.343 + 1.253 * dy) * z ** 2 -
    0.442 * z ** 4;
  return [x - depth, 0.714 + dy, z];
};
// Keep a fixed set of longitudinal strips so the replacement frame
// reaches the corners of each swept opening, including the Venza's dip
// below the bonnet latch. Lengths here are the exported millimetres.
const venzaRows = [
  [-2365, 579, 0, -2325, 760, 0],
  [-2356, 583, 85, -2316, 779, 87],
  [-2344, 586, 129, -2294, 813, 135],
  [-2330, 591, 181, -2277, 828, 183],
  [-2317, 598, 234, -2266, 833, 238],
  [-2304, 605, 289, -2255, 836, 297],
  [-2291, 612, 344, -2243, 840, 353],
  [-2277, 620, 398, -2231, 843, 407],
  [-2259, 627, 449, -2218, 845, 455],
  [-2244, 633, 489, -2201, 848, 505],
];
const venza: Vent = (u, v, d) => {
  const station = Math.min(1, Math.abs(u)) * (venzaRows.length - 1);
  const i = Math.min(Math.floor(station), venzaRows.length - 2);
  const a = venzaRows[i],
    b = venzaRows[i + 1];
  const at = (k: number) => (a[k] + (b[k] - a[k]) * (station - i)) * 0.001;
  const row = (k: number) => at(k) + (at(k + 3) - at(k)) * v;
  return [row(0) - 0.005 - d, row(1), Math.sign(u) * row(2)];
};
const taurus: Vent = (u, v, d) => {
  const r = Math.abs(u),
    q = r * r;
  const lower = 0.571 + 0.019 * q + 0.044 * r ** 9;
  const upper = 0.699 - 0.028 * q - 0.025 * r ** 5;
  return [-2.426 + 0.059 * q + (0.052 - 0.042 * q) * v - d, lower + (upper - lower) * v, 0.379 * u];
};
const superCab: Vent = (u, v, d) => {
  const z = 0.583 * u;
  const y = 1.022 + 0.227 * (2 * v - 1) * (1 - 0.109 * u ** 8);
  return [-2.866 + 0.234 * z * z + 0.107 * (y - 1.028) - d, y, z];
};
// A flat insert with a rolled upper edge. Follow the measured perimeter
// at the rounded corners without extending the cell lattice over the lip.
const seven: Vent = (u, v, d) => {
  const a = Math.abs(u);
  const top = 0.585 - 0.017 * a ** 2 - 0.046 * a ** 7;
  const low = 0.316 + 0.023 * a ** 16;
  const z = u * (0.231 + 0.012 * Math.sin(Math.PI * v)) - 0.0014;
  return [-1.654 - d, low + (top - low) * v, z];
};
export function studyGrilleParts(id: string) {
  if (id === 'fiapanda')
    return ['grill_panda', ...Array.from({ length: 5 }, (_, i) => 'chrome_panda_' + i)];
  if (id === 'cheblazerk5') return ['chrome_grille'];
  if (id === 'rangerxp' || id === 'rangerev') return ['trim_grille'];
  if (id === 'f800')
    return ['grill_recess', 'grill_vanes', 'chrome_grille', 'chrome_badge', 'badge_insert'];
  if (id === 'patrol') return ['grill_upper', 'grill_centre', 'chrome_front_badge'];
  if (id === 'hmmwv') return ['grill_upper', 'body_humvee_bars'];
  if (id === 'explorer') return ['trim_grille', 'chrome_grille', 'trim_grille_fins', 'trim_badge'];
  if (id === 'lotusseven') return ['grill_seven'];
  if (id === 'venza') return ['trim_grill', 'trim_grille_fins', 'chrome_grille'];
  if (id === 'taurus') return ['trim_grille_fins', 'chrome_grille'];
  if (id === 'f250') return ['grill_upper', 'chrome_upper', 'trim_badge'];
}
export const fortwoInsert = ['grill_upper_13', 'chrome_upper_14', 'grill_upper_15'];
export function sedanGrille(id: string): Vent | undefined {
  // The shallow centre grille recedes by 11 mm at the indicator end.
  if (id === 'fiapanda')
    return (u, v, d) => [
      -1.644 + 0.011 * u * u + 0.002 * v - d,
      0.614 + 0.087 * v,
      0.377 * u + 0.001,
    ];
  if (id === 'cheblazerk5') return (u, v, d) => [-2.24 - d, 0.885 + 0.258 * v, 0.596 * u - 0.0004];
  // The Rangers' original inserts sit behind the front guard and
  // taper into a narrower bonnet opening between the headlamps.
  if (id === 'rangerxp')
    return (u, v, d) => [
      -1.395 + 0.031 * v + 0.095 * v ** 4 + 0.038 * u ** 6 - d,
      0.774 + 0.013 * u * u + v * (0.268 - 0.038 * u ** 6),
      u * (0.307 + 0.039 * Math.sin(v * Math.PI) - 0.045 * v),
    ];
  if (id === 'rangerev')
    return (u, v, d) => [
      -1.322 + 0.108 * v + 0.064 * u * u - d,
      0.766 + 0.02 * u * u + v * (0.183 - 0.032 * u ** 6),
      u * (0.317 - 0.078 * v),
    ];
  if (id === 'f800')
    return (u, v, d) => [-4.309 + 0.051 * u * u + 0.023 * v - d, 0.862 + 0.716 * v, 0.743 * u];
  const truck = truckGrille(id);
  if (truck) return truck;
  if (id === 'patrol')
    return (u, v, d) => [-2.462 + 0.085 * u * u - d, 0.843 + 0.287 * v, 0.593 * u];
  // The seven slots are recessed 28–66 mm behind the pressed frame.
  if (id === 'hmmwv') return (u, v, d) => [-2.236 - d, 0.757 + 0.282 * v, u * 0.437];
  // Follow both curved edges of the removable insert in the 2003 fascia.
  if (id === 'explorer')
    return (u, v, d) => [
      -2.37 + 0.049 * v + 0.04 * u * u - d,
      0.751 + 0.036 * u ** 8 + (0.252 - 0.042 * u ** 8) * v,
      (0.426 + 0.048 * v) * u,
    ];
  if (id === 'lotusseven') return seven;
  if (id === 'venza') return venza;
  if (id === 'taurus') return taurus;
  if (id === 'f250') return superCab;
  if (id === 'nisrogue20') return rogue;
  if (id === 'scsmart16') return fortwo;
  return id === 'toyaris10' ? yaris : id === 'toycamry12' ? camry : undefined;
}
