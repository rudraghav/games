import type { Hazard } from './types';
import { stageDesign } from './event-stages';
import { spillColor } from './district-light';

type Light = (
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  ink: string,
  alpha: number,
  soft?: boolean,
) => void;
const pair = [-1, 1];
const silk = ['#ffa434', '#ffd876', '#ff6496', '#fcc365'];
const club = ['#6ab4eb', '#ee718c', '#7484ef', '#63dec8'];
// Map a pulse to physical light sources. A maximum of 26 marks per
// active stage leaves room for muzzle and landmark effects in the same batch.
export function lightEvent(
  id: string,
  h: Hazard,
  active: boolean,
  time: number,
  still: boolean,
  paint: Light,
) {
  const type = stageDesign(id, h);
  const t = still ? 0 : time;
  const strength = active ? 1 : 0.38;
  const beat = still ? 0.5 : 0.5 + 0.5 * Math.cos(5 * t);
  const col = active ? spillColor[h.kind] : '#ffbf64';
  const glow = (x: number, z: number, y: number, size: number, ink: string, k: number) =>
    paint(x, z, y, size, size, 0, ink, k * strength, true);
  if (type === 'dance') {
    const warm = id === 'wedding';
    const palette = warm ? silk : club;
    const nx = Math.min(9, Math.ceil(h.w)),
      nz = Math.min(7, Math.ceil(h.h));
    const sx = (h.w - 0.28) / nx,
      sz = (h.h - 0.28) / nz;
    for (const side of pair)
      for (const end of pair) {
        const x = h.x + side * (h.w / 2 - 0.39),
          z = h.y + end * (h.h / 2 - 0.39);
        glow(
          x,
          z,
          warm ? 0.74 : 0.29,
          2.7,
          active ? palette[side === end ? 0 : 3] : col,
          0.49 + 0.12 * beat,
        );
        paint(
          x - side * h.w * 0.19,
          z - end * h.h * 0.19,
          0.3,
          h.w * 0.81,
          h.h * 0.27,
          Math.atan2(end * h.h, side * h.w),
          active ? palette[side === end ? 1 : 2] : col,
          0.26 * strength,
          true,
        );
      }
    if (warm) {
      // Follow the two sweeps of pearl lamps on the actual inlay, then
      // light the centre with the same haste colour as the operator.
      const r = Math.min(h.w, h.h) * 0.35;
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) * Math.PI) / 6;
        glow(
          h.x + r * 0.855 * Math.sin(a),
          h.y + r * 0.855 * Math.cos(a),
          0.32,
          r * 0.53,
          active ? silk[i % 3] : col,
          0.31 + 0.22 * Math.cos(a * 2 - t * 4.3),
        );
      }
      glow(h.x, h.y, 0.54, r * 1.31, col, 0.24 + 0.14 * beat);
      return;
    }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        if ((i + j) % 4) continue;
        const k = i * 2.06 + j * 1.57;
        const alpha = 0.33 + 0.21 * Math.cos(k - 4.3 * t);
        paint(
          h.x + (i - (nx - 1) / 2) * sx,
          h.y + (j - (nz - 1) / 2) * sz,
          0.29,
          sx * 1.83,
          sz * 1.83,
          0,
          active ? palette[(2 * j + i) % palette.length] : col,
          alpha * strength,
          true,
        );
      }
    glow(h.x, h.y, 0.46, Math.min(h.w, h.h) * 0.84, col, 0.18 + 0.16 * beat);
    return;
  }
  if (type === 'fountain') {
    for (const side of pair)
      for (const end of pair) {
        const px = h.x + side * (h.w / 2 - 0.43),
          pz = h.y + end * (h.h / 2 - 0.43);
        glow(px, pz, 0.44, 2.65, col, 0.44);
        if (!still)
          for (let n = 0; n < 3; n++) {
            const f = (time * 1.1 + n / 3) % 1;
            paint(
              px - side * f * 0.72,
              pz - end * f * 0.72,
              0.31 + 2.64 * f * (1 - f),
              0.18,
              0.09,
              f * 3,
              col,
              0.79 * strength,
            );
          }
      }
  } else if (type === 'runway' || type === 'rail') {
    const vertical = h.h > h.w;
    const length = Math.max(h.w, h.h),
      span = Math.min(h.w, h.h);
    for (let i = 0; i < 7; i++)
      for (const side of pair) {
        const pos = (((i + t * 1.9) % 7) / 7 - 0.5) * (length - 1.25);
        const edge = (span * 0.5 - 0.22) * side;
        paint(
          h.x + (vertical ? edge : pos),
          h.y + (vertical ? pos : edge),
          0.18,
          1.86,
          0.48,
          vertical ? Math.PI / 2 : 0,
          col,
          0.81 * strength,
          true,
        );
      }
  } else {
    for (let i = 0; i < 9; i++) {
      const f = (i / 9 + t * 0.57) % 1;
      const ang = i * 2.3999 + t * 0.6;
      paint(
        h.x + 0.39 * h.w * Math.cos(ang),
        h.y + 0.39 * h.h * Math.sin(ang),
        0.21 + f * 1.14,
        0.32,
        0.1,
        ang,
        col,
        strength * (1 - f) * 0.72,
      );
    }
  }
  paint(h.x, h.y, 0.31, h.w + 2, h.h + 2, 0, col, 0.22 * strength, true);
}
