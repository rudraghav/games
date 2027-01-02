import {
  type Kit,
  brass,
  cream,
  finish,
  gold,
  ink,
  moon,
  pink,
  shade,
  sides,
  teak,
} from '../arcade-kit/scenery-kit';
import type { Street } from './street-kit';

const lacquer = 0x8a2635,
  jade = 0x146765,
  stone = 0xc79462,
  amber = 0xff8a2e,
  trim = 0xa68c6e,
  sand = 0x9b836a,
  roof = 0x453a48;
const plaster = [0x9c6f57, 0x7d6272, 0xa98a5c, 0x5f7573, 0x8c5a52, 0x77705e];
const cloth = [lacquer, jade, 0xb3702c, 0x6d3f7a];
const face = Math.PI / 2;

/** An old-city house over a lit shop. Local x runs along the street and +z faces it. */
function house(k: Kit, n: number, high: number) {
  const wall = plaster[(n * 5) % plaster.length];
  const front = 1.2;
  k.box(finish(wall, 'limestone'), 0, high / 2, 0, 3.98, high, 2.4);
  // The shop: a deep, warm opening with a counter, shelves and hanging goods.
  k.box(shade, 0, 0.84, front + 0.01, 3.3, 1.52, 0.05);
  k.box(amber, 0, 1.28, front + 0.045, 3.02, 0.22, 0.02, 0, 0, 0, true);
  for (let i = 0; i < 5; i++)
    k.box(
      [sand, gold, 0xc8583c, 0x4f9a86, pink][(i + n) % 5],
      -1.24 + i * 0.62,
      0.82,
      front + 0.06,
      0.46,
      0.36 + 0.16 * ((i * 7 + n) % 3),
      0.1,
    );
  k.box(finish(teak, 'timber'), 0, 0.3, front + 0.2, 3.2, 0.58, 0.42);
  for (const s of sides)
    k.box(finish(stone, 'limestone'), s * 1.82, 0.9, front + 0.06, 0.3, 1.8, 0.2);
  // A striped awning.
  for (let i = 0; i < 6; i++)
    k.box(
      finish(i % 2 ? sand : cloth[n % cloth.length], 'brocade'),
      -1.5 + i * 0.6,
      1.86,
      front + 0.5,
      0.6,
      0.07,
      1.02,
      0.34,
    );
  // Upstairs: a cornice, arched windows and, on every other house, a carved balcony.
  k.box(trim, 0, 2.16, front + 0.06, 4.02, 0.12, 0.26);
  const balcony = n % 2 === 0;
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.18,
      lit = (n * 3 + i + 1) % 4 < 2;
    k.box(trim, x, 2.86, front + 0.02, 0.74, 1.02, 0.1);
    k.drum(trim, x, 3.36, front + 0.02, 0.37, 0.1, 1, 10, face);
    k.box(lit ? 0xffb766 : ink, x, 2.84, front + 0.08, 0.52, 0.9, 0.03, 0, 0, 0, lit);
    k.drum(lit ? 0xffb766 : ink, x, 3.29, front + 0.08, 0.26, 0.03, 1, 10, face, 0, 0, lit);
    k.box(teak, x, 2.84, front + 0.11, 0.045, 1.1, 0.03);
    k.box(teak, x, 2.92, front + 0.11, 0.52, 0.045, 0.03);
  }
  if (balcony) {
    k.box(finish(teak, 'timber'), 0, 2.3, front + 0.36, 1.5, 0.13, 0.72);
    for (let i = -3; i <= 3; i++) k.drum(brass, i * 0.22, 2.55, front + 0.68, 0.045, 0.42, 1, 6);
    k.box(brass, 0, 2.77, front + 0.68, 1.5, 0.07, 0.1);
    for (const s of sides)
      k.beam(teak, [s * 0.72, 2.34, front + 0.68], [s * 0.72, 3.5, front + 0.68], 0.05);
    k.box(finish(cloth[(n + 1) % 4], 'brocade'), 0, 3.56, front + 0.4, 1.72, 0.09, 0.86, 0.16);
  }
  // A dark flat roof behind a parapet, with a finial at each end and a water tank here and there.
  k.box(trim, 0, high, front - 0.05, 4.06, 0.11, 0.4);
  k.box(roof, 0, high - 0.02, -0.12, 4, 0.1, 2.2);
  for (let i = -2; i <= 2; i++)
    k.box(finish(wall, 'limestone'), i * 0.8, high + 0.17, front - 0.02, 0.46, 0.3, 0.16);
  for (const s of sides) {
    k.drum(stone, s * 1.86, high + 0.32, front - 0.06, 0.17, 0.56, 0.8, 8);
    k.gem(trim, s * 1.86, high + 0.72, front - 0.06, 0.2, 0.3, 0.2);
  }
  if (n % 3 === 1) k.drum(0x3d4452, 0.7, high + 0.5, -0.3, 0.42, 0.8, 1, 10);
  // A shop sign that sticks out over the pavement, and a lantern beside it.
  const sign = [0xff5a3c, 0x3fd6b4, 0xffb03a, 0xff6fa0][n % 4];
  k.box(ink, 1.78, 2.72, front + 0.42, 0.12, 0.98, 0.6);
  for (const s of sides)
    k.box(sign, 1.78 + s * 0.07, 2.72, front + 0.42, 0.02, 0.8, 0.44, 0, 0, 0, true);
  k.drum(gold, -1.78, 2.02, front + 0.62, 0.13, 0.26, 1.15, 6, 0, 0, 0, true);
}

/** A great pointed arch over each way in. Everything that hunts you comes through one. */
function kaman(k: Kit) {
  for (const s of sides) {
    k.box(finish(stone, 'limestone'), s * 1.62, 1.75, 0, 0.72, 3.5, 1.3);
    k.box(cream, s * 1.62, 0.22, 0, 0.86, 0.44, 1.46);
    k.box(cream, s * 1.62, 2.42, 0, 0.84, 0.12, 1.44);
    k.drum(stone, s * 1.62, 4.05, 0, 0.32, 1.1, 0.8, 8);
    k.orb(cream, s * 1.62, 4.7, 0, 0.36, 0.42, 0.36);
    k.gem(gold, s * 1.62, 5.24, 0, 0.07, 0.26, 0.07, true);
    // The shoulders of the arch lean in to a point.
    k.beam(stone, [s * 1.34, 2.3, 0], [s * 0.52, 3.24, 0], 0.4);
    k.beam(stone, [s * 0.66, 3.1, 0], [0, 3.62, 0], 0.36);
    k.beam(cream, [s * 1.22, 2.3, 0.55], [0, 3.42, 0.55], 0.07);
    k.drum(gold, s * 1.16, 2.02, 0.6, 0.15, 0.3, 1.18, 6, 0, 0, 0, true);
    k.drum(teak, s * 1.16, 2.24, 0.6, 0.23, 0.16, 0.12, 6);
  }
  k.box(finish(stone, 'limestone'), 0, 3.72, 0, 3.96, 0.62, 1.16);
  k.box(cream, 0, 4.06, 0, 4.06, 0.12, 1.3);
  for (let i = -4; i <= 4; i++) k.box(stone, i * 0.4, 4.25, 0.4, 0.22, 0.28, 0.2);
  k.drum(lacquer, 0, 3.72, 0.6, 0.24, 0.06, 1, 12, face);
  k.drum(moon, 0, 3.72, 0.64, 0.17, 0.03, 1, 12, face, 0, 0, true);
}

/** Domes and towers past the rooftops, dark enough to be sky-line and nothing else. */
function domes(k: Kit, i: number) {
  const h = 4.4 + ((i * 5) % 4) * 1.1;
  k.box(0x4a4263, 0, h * 0.4, 0, 4.2, h * 0.8, 2.6);
  if (i % 3 === 1) {
    k.orb(0x584d70, 0, h * 0.82, 0, 1.5, 1.6, 1.4);
    k.gem(0xe9b070, 0, h * 0.82 + 1.9, 0, 0.08, 0.4, 0.08, true);
  }
  for (const s of sides) {
    k.drum(0x584d70, s * 2.4, h * 0.62, 0.8, 0.34, h * 1.25, 0.75, 8);
    k.orb(0x6a5c80, s * 2.4, h * 1.28, 0.8, 0.4, 0.48, 0.4);
  }
}

export const bazaarStreets: Record<string, Street> = {
  charminar: {
    house,
    rise: [3.75, 0.62],
    arch: kaman,
    far: domes,
    air: { haze: 0x3a2738, sky: ['#1b1730', '#4a2c42', '#7a4742'] },
    // The four minarets of Charminar.
    tall: {
      prop: 0,
      at: [
        [-1.49, -0.81],
        [-1.49, 0.81],
        [1.49, -0.81],
        [1.49, 0.81],
      ],
      build(k, x, z) {
        k.drum(finish(stone, 'limestone'), x, 4.1, z, 0.2, 1.7, 0.85, 8);
        k.drum(cream, x, 4.92, z, 0.29, 0.1, 1, 8);
        k.drum(finish(stone, 'limestone'), x, 5.35, z, 0.16, 0.8, 0.85, 8);
        k.orb(cream, x, 5.86, z, 0.21, 0.27, 0.17);
        k.gem(gold, x, 6.25, z, 0.05, 0.22, 0.05, true);
      },
    },
  },
};
