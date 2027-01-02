import { MathUtils } from 'three';

type XYZ = [number, number, number];
const { smoothstep, clamp, lerp } = MathUtils;
export const smartLanding = 0.57347;

// Sections on body_rear_bumper_21 at 573.47 mm, taken from the outward
// triangle on each side. The last 130 mm of arc run almost parallel to X.
// Index by travel around the corner so this return cannot turn into a fin.
const x = [
  1.3504, 1.3506, 1.35, 1.349, 1.3482, 1.3465, 1.3447, 1.3426, 1.3402, 1.3374, 1.3348, 1.333,
  1.3347, 1.3382, 1.3401, 1.3367, 1.3254, 1.302, 1.278, 1.247, 1.215,
];
const z = [
  0, 0.045, 0.09, 0.135, 0.18, 0.225, 0.27, 0.315, 0.36, 0.405, 0.45, 0.495, 0.54, 0.585, 0.63,
  0.675, 0.72, 0.765, 0.79, 0.804, 0.808,
];
function station(arc: number[], t: number) {
  const f = clamp(t, 0, 1) * (arc.length - 1),
    i = Math.min(arc.length - 2, Math.floor(f)),
    a = f - i;
  const p = arc[i],
    q = arc[i + 1];
  const left = (q - (arc[i - 1] ?? 2 * p - q)) * 0.5,
    right = ((arc[i + 2] ?? 2 * q - p) - p) * 0.5;
  return lerp(p, q, a * a * (3 - 2 * a)) + a * (1 - a) * ((1 - a) * left - a * right);
}

// The centre of the rear wheel is only 406 mm from the extreme tail.
// Track the lip separately from the styled section. Its outside edge rolls
// forward by 116 mm from the tyre centreline to the shoulder.
export const smartTail = {
  back: 1.21,
  edge: 0.808,
  cut: smartLanding - 0.006,
  surface(u: number, v: number, bow: number, d: number, base: number): XYZ {
    const t = Math.abs(u),
      turn = smoothstep(t, 0.7, 1);
    const y = lerp(base + 0.022 * Math.sin(Math.PI * t), smartLanding, v);
    const arch = 0.965 + Math.sqrt(0.372 ** 2 - Math.max(0, y - 0.298) ** 2);
    const rise = arch - 1.215;
    const flare = (bow + 0.006) * (1 - smoothstep(v, 0.51, 1));
    return [
      station(x, t) + lerp(flare, rise, turn) + d * (1 - 0.73 * turn),
      y,
      Math.sign(u) * (station(z, t) - 0.022 * (1 - v) * smoothstep(t, 0.44, 1) + d * 0.27 * turn),
    ];
  },
  roll([x, y, z]: XYZ, u: number): XYZ {
    const a = u * Math.PI * 0.5;
    return [x - 0.012 * Math.sin(a), y, z - Math.sign(z) * 0.065 * (1 - Math.cos(a))];
  },
};
