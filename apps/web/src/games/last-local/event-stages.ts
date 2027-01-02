import type { Kit } from '../arcade-kit/scenery-kit';
import type { Arena, Hazard } from './types';

// All pieces sit inside an existing event footprint. Low lips and recessed
// fixtures are passable from every side. Repeated pulses share a single set.
const brass = 0xd7994d,
  shadow = 0x231823,
  copper = 0x985443,
  pewter = 0x738398;
const pair = [-1, 1];
const festival = new Set(['wedding', 'rio', 'moon', 'seoul', 'berlin', 'paris']);
export function stageDesign(id: string, h: Hazard) {
  if (festival.has(id)) return 'dance';
  if (id === 'vegas') return 'roulette';
  if (id === 'tokyo') return 'runway';
  if (id === 'bali' || id === 'jaipur' || id === 'singapore' || id === 'kyoto' || id === 'dubai')
    return 'fountain';
  if (id === 'manhattan' || id === 'filmcity' || id === 'charminar') return 'vent';
  if (h.kind === 'shock') return 'rail';
  if (h.kind === 'burn') return 'ember';
  return 'beacon';
}

export function eventFootprints(a: Arena) {
  return a.hazards.filter(
    (h, i, all) =>
      !all.slice(0, i).some((q) => q.x === h.x && q.y === h.y && q.w === h.w && q.h === h.h),
  );
}

function lamp(k: Kit, x: number, z: number, metal: number, glow: number, r: number) {
  k.drum(shadow, x, 0.068, z, r, 0.13, 1, 8);
  k.drum(metal, x, 0.156, z, r * 0.98, 0.063, 0.85, 8);
  k.drum(glow, x, 0.205, z, r * 0.64, 0.055, 0.87, 8, 0, 0, 0, true);
}

const gold = 0xffc852,
  saffron = 0xfa7620,
  rose = 0xff277a,
  ivory = 0xffedba;
const walnut = [0x763934, 0x693237, 0x804535, 0x733831, 0x8a4737, 0x733232, 0x87412e];

// Offset each course and trim only the end boards to the inside of the brass frame.
function parquet(k: Kit, w: number, d: number) {
  const rows = Math.ceil(d / 0.5);
  for (let j = 0; j < rows; j++) {
    const z = d * ((j + 0.5) / rows - 0.5);
    let start = 0;
    for (let i = 0; start < w; i++) {
      const end = Math.min(w, w * ((i + 1) / 3 - ((j * 2) % 5) / 15));
      const timber = walnut[(j * 3 + i * 5) % walnut.length];
      k.box(timber, (end + start - w) / 2, 0.152, z, end - start - 0.024, 0.05, d / rows - 0.024);
      start = end;
    }
  }
}

function rangoli(k: Kit, x: number, z: number) {
  const r = Math.min(x, z) * 0.7;
  // A low scalloped marigold wreath around a lacquered, gold-bound plate.
  k.drum(shadow, 0, 0.18, 0, r, 0.018, 1, 48);
  k.drum(brass, 0, 0.191, 0, r * 0.98, 0.016, 1, 48);
  k.drum(0x45172d, 0, 0.201, 0, r * 0.953, 0.016, 1, 48);
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      radius = r * (1.028 - 0.054 * Math.cos(a * 12));
    k.bud(i % 3 === 0 ? saffron : gold, radius * Math.sin(a), 0.21, radius * Math.cos(a), 0.119);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const petal = (
      ink: number,
      angle: number,
      base: number,
      y: number,
      w: number,
      d: number,
      height: number,
    ) =>
      k.petal(
        ink,
        r * base * Math.sin(angle),
        y,
        r * base * Math.cos(angle),
        r * w,
        height,
        r * d,
        angle,
      );
    petal(gold, a, 0.238, 0.211, 0.286, 0.672, 0.018);
    petal(rose, a, 0.278, 0.225, 0.218, 0.564, 0.075);
    const b = a + Math.PI / 12;
    k.bud(ivory, 0.855 * r * Math.sin(b), 0.238, 0.855 * r * Math.cos(b), 0.061, true);
    petal(saffron, b, 0.45, 0.25, 0.083, 0.3, 0.046);
    petal(ivory, b, 0.12, 0.29, 0.158, 0.428, 0.022);
    petal(i % 2 ? gold : saffron, b, 0.163, 0.307, 0.108, 0.309, 0.049);
  }
  k.drum(0x9e164b, 0, 0.27, 0, r * 0.193, 0.136, 0.96, 24);
  k.drum(gold, 0, 0.34, 0, r * 0.146, 0.036, 0.88, 16);
  k.bud(ivory, 0, 0.342, 0, 0.14, true);
  // Mirror peacock fans at either end. The cool enamel contrasts with the
  // marigolds and keeps the lighter centre readable under the moving lamps.
  for (const side of pair) {
    for (let i = -2; i <= 2; i++) {
      const a = side * (Math.PI / 2 + i * 0.54),
        len = x * (0.346 + Math.abs(i) * 0.051);
      const feather = (ink: number, start: number, y: number, w: number, d: number, h: number) =>
        k.petal(
          ink,
          side * (r + 0.17) + Math.sin(a) * start * len,
          y,
          Math.cos(a) * start * len,
          w,
          h,
          d * len,
          a,
        );
      feather(brass, 0, 0.186, 0.52, 1, 0.013);
      feather(0x137774, 0.109, 0.198, 0.41, 0.807, 0.043);
      feather(gold, 0.428, 0.24, 0.215, 0.352, 0.04);
    }
    k.drum(gold, side * (r + 0.265), 0.225, 0, 0.203, 0.068, 0.78, 12);
    k.bud(rose, side * (r + 0.265), 0.251, 0, 0.115);
    for (const end of pair) {
      const px = side * (x - 0.39),
        pz = end * (z - 0.39);
      for (let j = 1; j <= 3; j++) {
        const a = Math.atan2(-side, -end) + (j - 2) * 0.48;
        k.petal(j === 2 ? rose : gold, px, 0.185, pz, 0.335, 0.078, j === 2 ? 1.68 : 1.3, a);
      }
    }
  }
}

function floor(k: Kit, a: Arena, h: Hazard, layer: number) {
  const wedding = a.id === 'wedding',
    club = a.id === 'moon' || a.id === 'berlin' || a.id === 'seoul';
  const x = h.w / 2,
    z = h.h / 2;
  const alloy = wedding ? brass : club ? 0x627297 : 0xb0806b;
  // Recessed walnut and brass parquet, or smoked glass on an aluminium truss.
  k.place(h.x, h.y, 4, 2.4, 1, 0, layer * 0.024);
  k.box(shadow, 0, 0.046, 0, h.w, 0.09, h.h);
  k.box(alloy, 0, 0.092, 0, h.w - 0.05, 0.038, h.h - 0.05);
  k.box(0x161220, 0, 0.115, 0, h.w - 0.17, 0.045, h.h - 0.17);
  if (wedding) parquet(k, h.w - 0.28, h.h - 0.28);
  else {
    const nx = Math.min(9, Math.ceil(h.w)),
      nz = Math.min(7, Math.ceil(h.h));
    const w = (h.w - 0.28) / nx,
      d = (h.h - 0.28) / nz;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const panel = (i + j) % 2;
        const paint = club ? (panel ? 0x284253 : 0x3c3053) : panel ? 0x41435d : 0x513349;
        k.box(
          paint,
          (i - (nx - 1) / 2) * w,
          0.152,
          (j - (nz - 1) / 2) * d,
          w - 0.039,
          0.05,
          d - 0.039,
        );
      }
  }
  for (const side of pair) {
    for (let i = -2; i <= 2; i++) {
      k.box(alloy, x * 0.366 * i, 0.16, side * (z - 0.073), x * 0.3, 0.045, 0.087, 0, 0, 0, true);
      k.box(alloy, side * (x - 0.073), 0.16, z * 0.366 * i, 0.087, 0.045, z * 0.3, 0, 0, 0, true);
    }
    for (const end of pair) {
      const px = side * (x - 0.39),
        pz = end * (z - 0.39);
      if (!wedding) {
        lamp(k, px, pz, alloy, 0x71cfec, 0.235);
        continue;
      }
      // Four laced dhol uplights, with flared feet and recessed glass heads.
      k.drum(shadow, px, 0.22, pz, 0.39, 0.12, 0.93, 10);
      k.drum(copper, px, 0.448, pz, 0.29, 0.42, 0.92, 10);
      for (const y of [0.29, 0.65]) k.drum(brass, px, y, pz, 0.324, 0.061, 1, 10);
      k.drum(0xffdb87, px, 0.697, pz, 0.236, 0.03, 1, 10, 0, 0, 0, true);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        k.beam(
          0xe0b782,
          [px + Math.sin(angle) * 0.296, 0.299, pz + Math.cos(angle) * 0.296],
          [px + Math.sin(angle + 0.42) * 0.29, 0.647, pz + Math.cos(angle + 0.42) * 0.29],
          0.015,
        );
      }
    }
  }
  if (wedding) return rangoli(k, x, z);
  // Both moon pulses overlap. Use one moon on the upper deck so the
  // lower one's inlay cannot cut through the boards of its neighbour.
  if (a.id === 'moon' && layer === 0) return;
  const r = Math.min(x, z) * 0.58;
  k.drum(shadow, 0, 0.183, 0, r, 0.012, 1, 32);
  k.drum(alloy, 0, 0.193, 0, r * 0.97, 0.01, 1, 32);
  k.drum(0x161625, 0, 0.203, 0, r * 0.927, 0.012, 1, 32);
  if (a.id === 'moon') {
    // The disc sits in an eclipse halo, between two mirrored surf breaks.
    k.drum(0x9c6394, 0, 0.223, 0, r * 0.81, 0.032, 0.95, 32);
    k.drum(0xffb4be, 0, 0.244, 0, r * 0.68, 0.028, 1, 32, 0, 0, 0, true);
    for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
      const len = r * (1.56 - 0.052 * i * i);
      k.box(0x4c3264, 0, 0.263, (0.22 + i * 0.135) * r, len, 0.025, 0.082);
    }
    for (const side of pair)
      for (let i = -3; i <= 3; i++)
        k.petal(
          i % 2 ? 0x55bde6 : 0x9c63df,
          side * (r + 0.24),
          0.184,
          i * 0.43,
          0.31,
          0.095,
          (x - r - 0.51) * (1 - 0.074 * i * i),
          (side * Math.PI) / 2,
        );
  } else if (club) {
    // Inset speaker cones and twin LED level meters on the long axis.
    const tint = a.id === 'seoul' ? 0xff69b8 : 0x57ddf0;
    k.drum(0x594e70, 0, 0.224, 0, r * 0.81, 0.044, 0.855, 24);
    k.drum(0x241e38, 0, 0.25, 0, r * 0.66, 0.039, 0.76, 24);
    k.drum(tint, 0, 0.278, 0, r * 0.349, 0.028, 1, 24, 0, 0, 0, true);
    k.orb(0x454761, 0, 0.28, 0, r * 0.309, 0.1, r * 0.309);
    const n = Math.min(9, Math.floor((Math.max(x, z) - r - 0.34) / 0.285));
    for (const sign of pair)
      for (let i = 0; i < n; i++) {
        const px = sign * (r + 0.26 + i * 0.285),
          d = 0.37 + r * (0.46 + 0.46 * Math.cos(1.6 * i));
        k.box(
          i % 3 ? tint : 0xb8aeff,
          x >= z ? px : 0,
          0.187,
          x >= z ? 0 : px,
          0.092,
          0.018,
          d,
          0,
          x >= z ? 0 : Math.PI / 2,
          0,
          true,
        );
      }
  } else {
    const samba = a.id === 'rio';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.petal(
        i % 2 ? gold : samba ? 0x56deb4 : 0xf48ab9,
        0,
        0.212,
        0,
        r * 0.343,
        0.119,
        r * (i % 2 ? 0.736 : 0.9),
        a,
      );
    }
    k.drum(brass, 0, 0.249, 0, r * 0.279, 0.125, 0.87, 16);
    k.bud(samba ? 0x92ffce : ivory, 0, 0.286, 0, 0.158, true);
  }
}

export function buildEventStages(k: Kit, a: Arena) {
  for (const [i, h] of eventFootprints(a).entries()) {
    const type = stageDesign(a.id, h);
    if (type === 'dance') {
      floor(k, a, h, i);
      continue;
    }
    const vertical = h.h > h.w;
    const long = Math.max(h.w, h.h),
      span = Math.min(h.w, h.h);
    const x = long / 2,
      z = span / 2;
    k.place(h.x, h.y, 4, 2.4, 1, vertical ? -Math.PI / 2 : 0, i * 0.007);
    if (type === 'vent' || type === 'roulette') {
      const r = Math.min(z * 0.74, 1.63);
      k.drum(shadow, 0, 0.062, 0, r, 0.12, 0.957, 24);
      k.drum(type === 'vent' ? pewter : brass, 0, 0.123, 0, r * 0.9, 0.053, 1, 24);
      k.drum(0x171524, 0, 0.152, 0, r * 0.8, 0.03, 1, 24);
      for (let j = -5; j <= 5; j++) {
        if (type === 'vent') {
          k.box(
            0x57606f,
            r * j * 0.127,
            0.18,
            0,
            r * 0.073,
            0.039,
            r * 1.57 * Math.sqrt(1 - (j / 6) ** 2),
          );
        } else {
          const ang = (j * 2 * Math.PI) / 11;
          const px = r * Math.sin(ang),
            pz = r * Math.cos(ang);
          k.box(
            j === 0 ? 0x298862 : j % 2 ? 0xba3546 : 0x493544,
            px * 0.615,
            0.18,
            pz * 0.615,
            r * 0.26,
            0.038,
            r * 0.31,
            0,
            ang,
          );
          k.box(brass, px * 0.465, 0.17, pz * 0.465, r * 0.174, 0.036, r * 0.19, 0, ang);
        }
      }
      if (type === 'roulette') {
        k.drum(brass, 0, 0.187, 0, r * 0.42, 0.058, 0.78, 20);
        k.drum(0x81323c, 0, 0.214, 0, r * 0.315, 0.063, 0.62, 16);
        k.bud(gold, 0, 0.25, 0, 0.12);
        for (const sign of pair) {
          k.box(gold, 0, 0.258 + sign * 0.004, 0, r * 0.72, 0.055, 0.063, 0, (sign * Math.PI) / 4);
          for (const s of pair) k.bud(brass, r * 0.255 * s, 0.258, r * 0.255 * s * sign, 0.065);
        }
        k.bud(ivory, 0, 0.225, 0.61 * r, 0.066, true);
      }
    }
    if (type === 'fountain' && a.id !== 'dubai') {
      // Two whorls rising through the surface of the pool.
      const r = Math.min(1.34, z * 0.48);
      k.drum(0x19505a, 0, 0.037, 0, r, 0.067, 0.97, 24);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        k.petal(0x3aa69b, 0, 0.072, 0, r * 0.485, 0.135, r * 0.97, a);
        k.petal(
          i % 2 ? ivory : 0xfd84ab,
          0,
          0.182,
          0,
          r * 0.296,
          0.115,
          r * 0.646,
          a + Math.PI / 8,
        );
      }
      k.bud(gold, 0, 0.244, 0, 0.159, true);
    }
    for (const s of pair) {
      const edge = s * (z - 0.16);
      if (type === 'rail' || type === 'runway') {
        k.box(shadow, 0, 0.037, edge, long, 0.071, 0.3);
        k.box(pewter, 0, 0.09, edge, long - 0.05, 0.051, 0.14);
        const count = Math.ceil(long / 1.42);
        for (let j = 0; j < count; j++) {
          const px = ((j + 0.5) / count - 0.5) * long;
          k.box(
            type === 'rail' ? 0x8c604b : 0x944475,
            px,
            0.093,
            s * (z - 0.39),
            0.29,
            0.045,
            0.55,
            0,
            s * 0.34,
          );
          if (type === 'runway')
            k.box(0x9febff, px, 0.127, s * (z - 0.39), 0.085, 0.018, 0.44, 0, s * 0.34, 0, true);
        }
      }
      if (type === 'fountain') {
        const pool = a.id === 'bali' || a.id === 'jaipur' || a.id === 'kyoto';
        for (let j = -2; j <= 2; j++) {
          const t = x * 0.345 * j;
          k.box(pool ? 0x6a6358 : 0x435667, t, 0.055, edge, x * 0.32, 0.11, 0.256);
          k.box(pool ? brass : pewter, t, 0.12, edge, x * 0.23, 0.03, 0.144);
        }
        for (const side of pair) {
          const px = side * (x - 0.42),
            pz = s * (z - 0.43);
          k.drum(shadow, px, 0.066, pz, 0.38, 0.13, 1.03, 8);
          k.drum(pool ? brass : pewter, px, 0.192, pz, 0.31, 0.15, 1.27, 8);
          k.drum(0x54b7bc, px, 0.277, pz, 0.3, 0.031, 1, 10, 0, 0, 0, true);
          if (pool)
            for (let petal = 0; petal < 6; petal++) {
              const ang = (petal * Math.PI) / 3;
              k.gem(
                0xed9894,
                px + 0.18 * Math.sin(ang),
                0.355,
                pz + 0.18 * Math.cos(ang),
                0.09,
                0.136,
                0.09,
                false,
                -0.6 * Math.sin(ang),
                0.6 * Math.cos(ang),
              );
            }
        }
      } else {
        for (const side of pair) {
          const px = side * (x - 0.26),
            pz = s * (z - 0.26);
          lamp(
            k,
            px,
            pz,
            type === 'ember' ? copper : pewter,
            type === 'ember' ? 0xff8037 : 0x9ccad8,
            0.19,
          );
          if (type === 'ember') {
            k.drum(brass, px, 0.263, pz, 0.143, 0.14, 1.27, 8);
            k.gem(0xffab44, px, 0.436, pz, 0.065, 0.166, 0.066, true);
          }
        }
      }
    }
  }
  k.place(0, 0);
}
