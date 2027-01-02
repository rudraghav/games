import * as T from 'three';
import { pickup } from './TruckSpecs';

type Point = [number, number, number];
type Strip = { points: number[]; indices: number[] };
type Face = (u: number, v: number, d: number) => Point;
const { lerp, smoothstep } = T.MathUtils;

// Measured half sections, in millimetres, at the lower lip of the upper
// cover and the bed step. Parameterise by station around the corner, since
// the last stretch runs almost parallel to the side of the truck.
type Rail = [depth: number, lateral: number, height: number][];
const ramFront: Rail = [
  [2910, 0, 601],
  [2906, 172, 602],
  [2890, 360, 603],
  [2867, 534, 604],
  [2835, 674, 615],
  [2772, 791, 625],
  [2704, 867, 631],
  [2617, 932, 637],
  [2515, 967, 639],
  [2430, 976, 642],
  [2342, 972, 641],
];
const ramBack: Rail = [
  [2910, 0, 765],
  [2908, 132, 766],
  [2904, 304, 784],
  [2893, 465, 787],
  [2882, 629, 788],
  [2864, 799, 788],
  [2851, 875, 788],
  [2821, 926, 789],
  [2769, 958, 788],
  [2648, 974, 788],
  [2518, 966, 787],
];
const chevyFront: Rail = [
  [2914, 0, 641],
  [2897, 184, 643],
  [2870, 386, 645],
  [2836, 565, 646],
  [2796, 701, 649],
  [2750, 815, 651],
  [2692, 906, 652],
  [2629, 961, 652],
  [2558, 992, 652],
  [2468, 999, 652],
  [2368, 991, 652],
];
const chevyBack: Rail = [
  [2901, 0, 707],
  [2900, 192, 707],
  [2912, 365, 707],
  [2907, 550, 707],
  [2894, 744, 707],
  [2882, 854, 707],
  [2862, 921, 707],
  [2822, 961, 707],
  [2761, 985, 707],
  [2674, 987, 707],
  [2618, 976, 707],
];
const rails = (id: string, front: boolean) =>
  id === 'ram150018' ? (front ? ramFront : ramBack) : front ? chevyFront : chevyBack;

export function truckBumper(id: string, front: boolean) {
  if (!pickup(id)) return;
  const data = rails(id, front);
  const sign = front ? -1 : 1;
  const top = data[0][2] * 0.001;
  function surface(
    u: number,
    v: number,
    bow: number,
    d: number,
    base: number,
    kick: number,
  ): Point {
    const t = Math.min(1, Math.abs(u)),
      station = t * (data.length - 1);
    const i = Math.min(data.length - 2, Math.floor(station)),
      s = station - i;
    const at = (axis: 0 | 1 | 2) => lerp(data[i][axis], data[i + 1][axis], s) * 0.001;
    const turn = smoothstep(t, 0.56, 0.93);
    const flare = bow * (1 - smoothstep(v, 0.64, 1));
    const z = at(1) + turn * (d + 0.21 * flare);
    const endRise = front ? 0.026 : 0.06;
    return [
      sign * (at(0) + (1 - turn) * (flare + d)),
      lerp(base + kick + turn * endRise, at(2), v),
      Math.sign(u) * z,
    ];
  }
  // Close the shelf to the frame rail. Keep the tailgate landing below
  // its hinge even when the player's bumper extension is at its limit.
  function stitch(batch: Strip, face: Face) {
    const start = batch.points.length / 3;
    for (let i = 0; i <= 80; i++) {
      const u = i / 40 - 1;
      const [x, y, z] = face(u, 1, 0);
      const side = smoothstep(Math.abs(u), 0.5, 1);
      batch.points.push(
        x,
        y,
        z,
        x - sign * (front ? 0.107 : 0.215) * (1 - side),
        y + (front ? 0.017 : 0.012),
        z * (1 - side * 0.115),
      );
      if (!i) continue;
      const a = start + i * 2;
      batch.indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  const roll = ([x, y, z]: Point, u: number): Point => [
    x + sign * 0.007 * u,
    y,
    z - Math.sign(z) * 0.054 * u,
  ];
  return { surface, top, roll, stitch };
}
export function truckGrille(id: string): Face | undefined {
  if (!pickup(id)) return;
  const ram = id === 'ram150018';
  return (u, v, depth) => {
    const r = Math.abs(u),
      round = (2 * v - 1) ** 2;
    const z = u * (ram ? 0.681 - 0.054 * round : 0.661 - 0.029 * round);
    const x = ram ? 2.854 - 0.232 * z * z - 0.62 * z ** 8 : 2.866 - 0.238 * Math.abs(z) ** 1.71;
    const lower = ram ? 0.673 + 0.029 * r ** 7 : 0.697 + 0.019 * r ** 7;
    const upper = ram ? 1.139 - 0.031 * r * r - 0.029 * r ** 7 : 1.146 - 0.012 * r * r;
    return [-x - depth + 0.008 * round, lerp(lower, upper, v), z];
  };
}

export function truckClearance(id: string, front: boolean) {
  if (!pickup(id)) return;
  return front ? 0.304 : id === 'ram150018' ? 0.477 : 0.444;
}
