import type { Kit } from './scenery-kit';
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

function floor(k: Kit, a: Arena, h: Hazard, layer: number) {
  const wedding = a.id === 'wedding',
    club = a.id === 'moon' || a.id === 'berlin';
  const x = h.w / 2,
    z = h.h / 2;
  const alloy = wedding ? brass : club ? 0x627297 : 0xb0806b;
  // Recessed walnut and brass parquet, or smoked glass on an aluminium truss.
  k.place(h.x, h.y, 4, 2.4, 1, 0, layer * 0.024);
  k.box(shadow, 0, 0.046, 0, h.w, 0.09, h.h);
  k.box(alloy, 0, 0.092, 0, h.w - 0.05, 0.038, h.h - 0.05);
  k.box(0x161220, 0, 0.115, 0, h.w - 0.17, 0.045, h.h - 0.17);
  const nx = Math.min(9, Math.ceil(h.w)),
    nz = Math.min(7, Math.ceil(h.h));
  const w = (h.w - 0.28) / nx,
    d = (h.h - 0.28) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const panel = (i + j) % 2;
      const paint = wedding
        ? panel
          ? 0x954437
          : 0x522639
        : club
          ? panel
            ? 0x284253
            : 0x3c3053
          : panel
            ? 0x41435d
            : 0x513349;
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
  // Bloom of petals inlaid into the centre, read even when the power is dormant.
  const r = Math.min(x, z) * 0.51;
  k.drum(shadow, 0, 0.183, 0, r, 0.012, 1, 24);
  k.drum(alloy, 0, 0.193, 0, r * 0.97, 0.01, 1, 24);
  k.drum(wedding ? 0x5d2333 : 0x27253a, 0, 0.203, 0, r * 0.927, 0.012, 1, 24);
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6,
      px = r * 0.58 * Math.sin(ang),
      pz = r * 0.58 * Math.cos(ang);
    k.box(
      i % 2 ? alloy : wedding ? 0xe67649 : 0x7785b1,
      px,
      0.213,
      pz,
      r * 0.164,
      0.012,
      r * 0.451,
      0,
      ang + 0.29,
    );
  }
  k.drum(alloy, 0, 0.223, 0, r * 0.245, 0.015, 1, 12);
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
          k.box(
            j === 0 ? 0x298862 : j % 2 ? 0xba3546 : 0x493544,
            r * 0.54 * Math.sin(ang),
            0.18,
            r * 0.54 * Math.cos(ang),
            r * 0.243,
            0.038,
            r * 0.38,
            0,
            ang,
          );
        }
      }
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
