import type { Car } from './model';
import type { AeroKey } from './AeroFields';
import type { Replacement } from './Replace';
import type { Group } from 'three';
import { diffuserSeat, floorMounts } from './FormulaBumperFit';

type Point = [number, number, number];
type Surface = (u: number, v: number) => Point;
type Skin = 'trim' | 'bumper' | 'aero' | 'alloy' | 'shadow';
type Panels = {
  part: AeroKey;
  patch: (skin: Skin, nx: number, ny: number, surface: Surface) => void;
  replacement: Replacement;
};
type Tail = Pick<Car, 'model' | 'rearBumper' | 'diffuser' | 'shaping'>;

// Floor stations in metres on the closed rig. The cut starts behind the
// attachment row. Keep the centre box, uprights, rain light and rear wing.
// Widths stop inside the real inner tyre walls, including the asymmetric FW16.
type Seat = [
  start: number,
  entry: number,
  exit: number,
  span: number,
  cutTop: number,
  spine: number,
];
export const tailSeats: Partial<Record<string, Seat>> = {
  rbrb19: [1.91, 0.306, 2.48, 0.45, 0.398, 0.083],
  merw14study: [1.91, 0.147, 2.244, 0.454, 0.25, 0.077],
  fersf23: [2.04, 0.167, 2.484, 0.454, 0.271, 0.077],
  mclmcl60: [2.04, 0.302, 2.48, 0.45, 0.398, 0.083],
  lotus97t: [1.668, 0.096, 2.049, 0.46, 0.214, 0.077],
  sauberc34: [2.199, 0.09, 2.52, 0.43, 0.203, 0.069],
  brawnbgp001: [1.582, 0.133, 2.025, 0.428, 0.255, 0.087],
  alpa522: [1.854, 0.151, 2.249, 0.433, 0.267, 0.083],
  // The M23 has no production diffuser. Its oil pan starts at 140 mm
  // and the transverse links at 153 mm. Fit below both, without cutting.
  mclm23: [1.257, 0.122, 1.731, 0.414, 0.217, 0.078],
  mclmp44: [1.41, 0.092, 1.928, 0.454, 0.218, 0.074],
  lot72: [1.348, 0.118, 1.835, 0.41, 0.172, 0.075],
  lote21: [2.026, 0.131, 2.27, 0.437, 0.218, 0.087],
  renr28: [1.757, 0.09, 2.013, 0.412, 0.134, 0.073],
  // The Lola's rising floor meets the gearbox at Y 152 mm.
  lola05study: [1.72, 0.158, 1.985, 0.422, 0.266, 0.092],
  astonamr23: [2.04, 0.308, 2.425, 0.405, 0.404, 0.085],
  ferf2001f1: [1.817, 0.124, 2.202, 0.439, 0.212, 0.119],
  willfw16f1: [1.719, 0.151, 2.193, 0.497, 0.32, 0.058],
  renars19f1: [1.982, 0.161, 2.427, 0.431, 0.236, 0.117],
  // Seat upstream of the left tunnel's steeper rise.
  mclamcl36gulf: [2.024, 0.137, 2.475, 0.39, 0.229, 0.09],
};

// Tunnels per side, rise of the roof, sweep at the tips, undercut
// and a second, independently profiled upper blade on the taller designs.
export const tunnels: Record<Tail['rearBumper'], [number, number, number, number, boolean]> = {
  Stock: [2, 0.072, 0.022, 0.03, false],
  Street: [3, 0.097, 0.039, 0.028, false],
  Circuit: [4, 0.127, 0.018, 0.052, true],
  Rally: [2, 0.113, 0.071, 0.056, false],
  Touring: [3, 0.071, 0.061, 0.016, false],
  Sprint: [4, 0.094, -0.019, 0.044, false],
  GT: [3, 0.119, -0.012, 0.059, true],
  Drift: [2, 0.085, 0.03, 0.036, true],
  Heritage: [1, 0.065, 0.005, 0.009, false],
};

export function formulaTail(p: Panels, car: Tail, body: Group) {
  const seat = tailSeats[car.model];
  if (!seat || (car.rearBumper === 'Stock' && !car.diffuser)) return;
  const [start, entry, exit, span, cut, spine] = seat;
  const [channels, rise, sweep, depth, twin] = tunnels[car.rearBumper];
  const extra = car.rearBumper === 'Stock' ? 0 : car.shaping.rearBumper * 0.001;
  const reach = car.diffuser / 100;
  // The AMR23 floor starts high on the gearbox. Keep each tunnel and
  // the secondary foil below the surviving beam wing at Y = 405 mm.
  // The MCL60 has only 58 mm above the attachment skin. Keep even
  // the twin exit foils under the 360 mm transmission shoulder.
  const highEntry = car.model === 'mclmcl60' || car.model === 'rbrb19';
  const cradle = car.model === 'mclm23',
    webs = car.model === 'ferf2001f1';
  const mounts = cradle || webs ? floorMounts(body, seat, webs) : undefined;
  if ((cradle || webs) && !mounts) return;
  const lift = highEntry ? 0.11 : car.model === 'astonamr23' ? 0.4 : cradle ? 0.36 : 1;
  const sides = [-1, 1];
  p.part = 'rearBumper';
  if (!cradle)
    for (const s of sides) {
      p.replacement.cut('rearBumper', [start + 0.046, 0, s * spine], [exit + 0.02, cut, s * span]);
    }
  const join = mounts
    ? { rims: [], width: span * 0.908, raised: false, columns: channels * 16, offset: () => 0 }
    : diffuserSeat(body, seat);
  const rows = Math.max(join.columns, channels * 16);
  const lap = join.raised ? 0.016 / (exit - start) : 0;
  const sections = lap ? 17 : 16;
  // Add a common station for the exact edge of the retained 16 mm lap.
  const section = (u: number) => (!lap || !u ? u : lap + ((u * sections - 1) * (1 - lap)) / 16);
  for (const rim of join.rims)
    p.replacement.cut(
      'rearBumper',
      [start + 0.016, Math.max(0, entry - 0.063), rim[0].along],
      [start + 0.046, Math.max(...rim.map((r) => r.y)), rim.at(-1)!.along],
      rim,
    );

  // The same stations define both skins, the return lips and the strakes.
  // Strakes spread out as the tunnels widen. Only the exit moves with the
  // extension slider, so editing reach never detaches the upstream edge.
  function station(u: number, t: number, dy = 0): Point {
    const spanwise = Math.abs(t);
    const run = Math.max(0, (u - lap) / (1 - lap));
    const x = start + u * (exit - start) + run * run * (extra - sweep * spanwise ** 2);
    const z = t * (join.width + (span - join.width) * run);
    const channel = Math.sin(t * channels * Math.PI) ** 2;
    const y = entry + lift * (rise + depth * (0.17 * channel - spanwise ** 3)) * run ** 1.68;
    const taper = join.raised ? 1 : Math.max(0, 1 - u / 0.32);
    return [x, y + dy + join.offset(t, x - start) * taper * taper, z];
  }
  for (const offset of [-0.012, 0])
    p.patch('aero', rows, sections, (v, u) => station(section(u), 2 * v - 1, offset));
  for (const end of [0, 1])
    p.patch(end ? 'bumper' : 'trim', rows, 1, (v, h) => station(end, 2 * v - 1, -0.012 * h));
  for (let j = -channels; j <= channels; j++) {
    const outside = Math.abs(j) === channels;
    const t = j / channels;
    const thickness = outside ? 0.01 : 0.006;
    // Taper towards the floor, with a short flat skid at the exit.
    function blade(u: number, v: number, w: number): Point {
      const [x, y, z] = station(u, t);
      const bottom = Math.min(
        y - 0.012,
        0.078 - reach * 0.029 + 0.022 * (1 - u) + 0.026 * Math.abs(t),
      );
      return [
        x - 0.019 * v * v * u,
        y + (outside ? 0.018 * u : 0) - v * (y - bottom),
        z + (w - 0.5) * thickness,
      ];
    }
    for (const side of [0, 1]) {
      p.patch(outside ? 'bumper' : 'aero', sections, 4, (u, v) => blade(section(u), v, side));
      p.patch(outside ? 'bumper' : 'trim', sections, 1, (u, w) => blade(section(u), side, w));
      p.patch(outside ? 'bumper' : 'alloy', 4, 1, (v, w) => blade(side, v, w));
    }
  }
  // Complete the side, top and end faces of each measured shoe or web.
  for (const s of sides) {
    if (mounts) {
      for (const end of [0, 1]) {
        p.patch('trim', 8, 1, (u, v) => mounts(s, u, v, end));
        p.patch('trim', 8, 1, (u, w) => mounts(s, u, end, w));
        p.patch('trim', 1, 1, (v, w) => mounts(s, end, v, w));
      }
    } else {
      const t = (s * spine * 0.64) / (span * 0.927);
      p.patch('trim', 8, 1, (u, v) => {
        const [x, y, z] = station(0.055 + u * 0.31, t);
        return [x, y + v * (highEntry ? 0.043 : 0.067), z];
      });
    }
    if (!twin) continue;
    const foil = (u: number, v: number, h: number): Point => {
      const t = s * (0.28 + 0.72 * v);
      return station(0.78 + u * 0.21, t, 0.026 + 0.007 * h + 0.009 * Math.sin(u * Math.PI));
    };
    for (const side of [0, 1]) {
      p.patch('aero', 8, 24, (u, v) => foil(u, v, side));
      p.patch('bumper', 24, 1, (v, h) => foil(side, v, h));
      p.patch('trim', 8, 1, (u, h) => foil(u, side, h));
      p.patch('trim', 8, 2, (u, v) => {
        const [x, y, z] = foil(u, side, 0);
        return [x, y - v * 0.039, z];
      });
    }
  }
}
