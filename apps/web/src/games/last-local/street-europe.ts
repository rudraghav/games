import { type Kit, type Paint, finish, ink, palm, sides } from '../arcade-kit/scenery-kit';
import type { Side, Street } from './street-kit';

// Nine quiet frames around the fight. Each building is two or three strong shapes in three or
// four dark tones, with a finished roof, because the camera looks down on it. One low lot in every
// north row opens on the landmark behind.

const face = Math.PI / 2;
const front = 1.2;
const amber = 0xffa040;
const glass = finish(0x1c2734, 'glass');

/** The ground under one lot, from behind the building to the kerb of the square. */
function ground(k: Kit, c: Paint, back = -2) {
  k.box(c, 0, -0.12, 0.67 + back / 2, 4.03, 0.25, 1.34 - back);
}

/** A second line of dark roofs behind the east and west rows. The north one is never seen. */
function rear(k: Kit, c: Paint, n: number, high: number, side: Side) {
  if (side === 'north') return;
  const h = high - 0.5 - (n % 3) * 0.45;
  k.box(c, 0, h / 2, -3.1, 3.9, h, 3.2);
}

/** A window with one bar. Most are dark. */
function pane(k: Kit, frame: Paint, x: number, y: number, w: number, h: number, lit = false) {
  k.box(frame, x, y, front + 0.02, w + 0.16, h + 0.16, 0.08);
  k.box(lit ? amber : glass, x, y, front + 0.07, w, h, 0.03, 0, 0, 0, lit);
  k.box(frame, x, y, front + 0.095, 0.045, h, 0.03);
}

/** Wedge stones around an arch. `skip` leaves out the ends of the half circle for a flatter one. */
function voussoirs(
  k: Kit,
  c: Paint[],
  x: number,
  y: number,
  z: number,
  r: number,
  wide = 0.26,
  skip = 0,
) {
  const n = 7,
    mid = r + wide / 2,
    step = (Math.PI - 2 * skip) / n;
  for (let i = 0; i < n; i++) {
    const a = skip + step * (i + 0.5),
      px = x + Math.cos(a) * mid,
      py = y + Math.sin(a) * mid;
    k.box(c[i % c.length], px, py, z, step * mid * 1.12, wide, 0.16, 0, 0, a - face);
  }
}

/** A dark round-headed opening. */
function opening(k: Kit, c: Paint, x: number, y: number, w: number, h: number, lit = false) {
  k.box(c, x, y + h / 2, front + 0.02, w, h, 0.06, 0, 0, 0, lit);
  k.drum(c, x, y + h, front + 0.02, w / 2, 0.06, 1, 12, face, 0, 0, lit);
}

/** A roof with its ridge along the street, both slopes finished. */
function ridge(k: Kit, c: Paint, high: number, rise: number, deep = 2.4, wide = 3.98) {
  const a = Math.atan2(rise, deep / 2),
    long = Math.hypot(rise, deep / 2) + 0.16;
  for (const s of sides)
    k.box(
      c,
      0,
      high + rise - (Math.sin(a) * long) / 2,
      (s * Math.cos(a) * long) / 2,
      wide,
      0.1,
      long,
      s * a,
    );
}

/** The way out behind an arch: paving, and a dark house across the end of it. */
function lane(k: Kit, floor: Paint, wall: Paint, roof: number) {
  k.box(floor, 0, -0.12, -2.8, 3.7, 0.25, 7.2);
  k.box(wall, 0, 1.1, -6.6, 5.4, 2.2, 1.6);
  for (const s of sides) k.box(finish(roof, 'shingle'), s * 1.4, 2.6, -6.6, 2.76, 0.12, 2, 0.5);
  k.box(wall, 1.9, 3, -7, 0.5, 1, 0.5);
  k.box(0xb87430, 0.7, 1.25, -5.78, 0.42, 0.6, 0.04, 0, 0, 0, true);
}

/** Two dark houses in the distance, each a wall, one slope of roof and a chimney. */
function distant(k: Kit, wall: Paint, roof: number, z: number, h: number) {
  for (const s of sides) {
    const top = h - (s > 0 ? 0 : 0.6);
    k.box(wall, s * 2.05, top / 2, z, 4, top, 1.6);
    k.box(finish(roof, 'shingle'), s * 2.05, top + 0.42, z, 4.1, 0.12, 2, 0.5);
    k.box(wall, s * 2.05 + 1.1, top + 0.8, z - 0.3, 0.5, 1.1, 0.5);
  }
}

/** Moves one of the nine far shapes to a chosen line behind the roofs. */
const back = (i: number, z: number) => z + 15 + ((i * 7) % 5) * 2;

// Paris: pale stone, slate mansards, iron balconies and wine-red awnings.

const paris = { stone: [0x8b8071, 0x7f7568], trim: 0x9c907e, slate: 0x4a586b, iron: 0x1a2027 };

/** A Haussmann block: awning, one long balcony, and a slate roof with dormers. */
function haussmann(k: Kit, n: number, high: number, side: Side) {
  if (side === 'north' && (n === 7 || n === 8)) return champ(k, n === 7 ? 1 : -1);
  const wall = finish(paris.stone[n % 2], 'limestone'),
    slate = finish(paris.slate, 'shingle');
  ground(k, 0x2e3438);
  rear(k, slate, n, high, side);
  k.box(wall, 0, high / 2, 0, 3.98, high, 2.4);
  // The café under its awning. Every other one is still open.
  const open = n % 2 === 0;
  k.box(finish(0x2a1a1c, 'timber'), 0, 0.66, front + 0.04, 3.5, 1.3, 0.1);
  for (let i = -1; i <= 1; i++)
    k.box(open ? amber : glass, i * 1.1, 0.72, front + 0.1, 0.88, 0.8, 0.03, 0, 0, 0, open);
  const cloth = finish(n % 3 ? 0x6e1d2a : 0x1d4537, 'canvas');
  k.box(cloth, 0, 1.52, front + 0.36, 3.6, 0.07, 0.8, 0.42);
  k.box(cloth, 0, 1.26, front + 0.72, 3.6, 0.2, 0.05);
  // The long balcony and four tall windows behind it.
  k.box(paris.trim, 0, 1.8, front + 0.18, 3.98, 0.1, 0.44);
  for (let i = 0; i < 4; i++)
    pane(k, paris.trim, -1.44 + i * 0.96, 2.42, 0.46, 0.96, (n * 3 + i) % 7 === 0);
  k.box(paris.iron, 0, 2.18, front + 0.38, 3.9, 0.06, 0.05);
  for (let i = 0; i < 11; i++)
    k.box(paris.iron, -1.9 + i * 0.38, 2, front + 0.38, 0.045, 0.34, 0.04);
  k.box(paris.trim, 0, high, front - 0.02, 4.02, 0.14, 0.36);
  // The mansard. Its steep front carries three dormers.
  k.box(slate, 0, high + 0.5, -0.3, 3.9, 1, 1.7);
  k.box(slate, 0, high + 0.52, front - 0.34, 3.9, 0.1, 1.2, 1.09);
  k.box(paris.iron, 0, high + 1.03, -0.3, 3.98, 0.08, 1.86);
  for (let i = -1; i <= 1; i++) {
    k.box(paris.trim, i * 1.25, high + 0.5, front - 0.3, 0.6, 0.74, 0.5);
    k.box(slate, i * 1.25, high + 0.92, front - 0.3, 0.74, 0.1, 0.64);
    const lit = (n + i) % 5 === 0;
    k.box(lit ? amber : glass, i * 1.25, high + 0.48, front - 0.04, 0.36, 0.5, 0.03, 0, 0, 0, lit);
  }
  // A party wall with its row of chimney pots.
  k.box(wall, -1.88, high + 0.72, -0.2, 0.26, 1.44, 1.9);
  for (let i = 0; i < 3; i++)
    k.drum(0x6b3a28, -1.88, high + 1.56, -0.8 + i * 0.6, 0.1, 0.26, 0.8, 6);
}

/** Two lots of railings and clipped trees, so the tower has room to stand. */
function champ(k: Kit, s: number) {
  ground(k, finish(0x1c3126, 'wicker'), -7);
  k.box(0x3a3a34, s * 1.4, 0.015, -2.7, 1.2, 0.02, 7.6);
  k.box(paris.iron, 0, 0.72, front, 3.98, 0.06, 0.06);
  k.box(paris.iron, 0, 0.14, front, 3.98, 0.1, 0.1);
  for (let i = 0; i < 10; i++) k.box(paris.iron, -1.8 + i * 0.4, 0.44, front, 0.05, 0.7, 0.05);
  for (let i = 0; i < 2; i++) {
    k.drum(0x3b2a20, s * (-0.3 - i * 1.1), 0.3, -0.4 - i, 0.09, 0.6, 1, 6);
    k.drum(0x1f4a35, s * (-0.3 - i * 1.1), 1.25, -0.4 - i, 0.55, 1.5, 0, 8);
  }
  k.drum(paris.iron, s * 0.5, 1.1, 0.9, 0.06, 2.2, 0.7, 6);
  k.drum(amber, s * 0.5, 2.3, 0.9, 0.12, 0.3, 1.3, 6, 0, 0, 0, true);
}

/** The Eiffel Tower over the gardens, and dark mansards either side of it. */
function eiffel(k: Kit, i: number) {
  if (i !== 4) {
    distant(k, 0x30363e, 0x2a323d, back(i, -11), 3.6 + (i % 3) * 0.5);
    return;
  }
  const x = 0.5,
    z = back(i, -8.4);
  const iron = 0x8a6238;
  // Half width at each height: legs, first deck, second deck, top.
  const legs: [number, number][] = [
    [0, 2.5],
    [0.9, 1.9],
    [1.8, 1.42],
    [3.2, 0.8],
    [4.8, 0.42],
    [7.4, 0.12],
  ];
  for (const s of sides)
    for (const d of sides)
      for (let j = 1; j < legs.length; j++) {
        const [y0, w0] = legs[j - 1],
          [y1, w1] = legs[j];
        k.beam(
          iron,
          [x + s * w0, y0, z + d * w0 * 0.7],
          [x + s * w1, y1, z + d * w1 * 0.7],
          0.2 - j * 0.026,
        );
        if (d > 0)
          k.beam(
            iron,
            [x + s * w0 * (j > 2 ? 1 : 0.7), y0, z + w0 * 0.7],
            [x - s * w1 * (j > 2 ? 1 : -1), y1, z + w1 * 0.7],
            0.05,
          );
      }
  k.box(iron, x, 1.8, z, 3.3, 0.2, 2.4);
  k.box(iron, x, 3.2, z, 1.9, 0.16, 1.4);
  k.box(iron, x, 6.1, z, 0.6, 0.14, 0.5);
  for (let j = 0; j < 8; j++) {
    const a = (Math.PI * j) / 8,
      b = (Math.PI * (j + 1)) / 8;
    k.beam(
      iron,
      [x + Math.cos(a) * 1.75, 0.45 + Math.sin(a) * 1.1, z + 1.3],
      [x + Math.cos(b) * 1.75, 0.45 + Math.sin(b) * 1.1, z + 1.3],
      0.07,
    );
  }
  for (const [y, w] of [
    [1.93, 3.2],
    [3.3, 1.8],
  ])
    k.box(0xc98a3a, x, y, z + (y < 2 ? 1.2 : 0.7), w, 0.06, 0.05, 0, 0, 0, true);
  k.bud(0xe8c27a, x, 7.5, z, 0.13, true);
}

/** An art-nouveau station gate: a fan of green glass between two iron stems with lamps. */
function metro(k: Kit) {
  const iron = 0x3f7f63;
  lane(k, 0x2e3438, 0x3a3d42, 0x323c49);
  for (const s of sides) {
    k.box(finish(paris.stone[1], 'limestone'), s * 1.64, 0.6, 0, 0.66, 1.2, 1.1);
    k.box(paris.trim, s * 1.64, 1.24, 0, 0.76, 0.1, 1.2);
    k.beam(iron, [s * 1.62, 1.2, 0.2], [s * 1.6, 2.3, 0.2], 0.1);
    k.beam(iron, [s * 1.62, 1.9, 0.2], [s * 1.9, 2.75, 0.4], 0.06);
    k.drum(0x55c98a, s * 1.9, 2.95, 0.4, 0.13, 0.36, 1.5, 6, 0, 0, 0, true);
    k.drum(iron, s * 1.9, 3.18, 0.4, 0.24, 0.12, 0.2, 6);
  }
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 8,
      b = a + Math.PI / 8,
      m = a + Math.PI / 16;
    for (const r of [1.42, 2.02])
      k.beam(
        iron,
        [Math.cos(a) * r, 2.25 + Math.sin(a) * r * 0.86, 0.2],
        [Math.cos(b) * r, 2.25 + Math.sin(b) * r * 0.86, 0.2],
        0.075,
      );
    k.box(
      finish(0x4c9a80, 'glass'),
      Math.cos(m) * 1.72,
      2.25 + Math.sin(m) * 1.48,
      0.18,
      0.6,
      0.5,
      0.05,
      0,
      0,
      m - face,
    );
  }
}

// Rome: broken travertine arcades, crimson banners, torches and umbrella pines.

const rome = { stone: 0x86694d, light: 0x9c7f5d, dark: 0x4d382c, dirt: 0x35271f, hole: 0x140d12 };

/** One storey of an arcade: two bays between flat pillars. */
function tier(k: Kit, y: number, h: number) {
  const wall = finish(rome.stone, 'limestone');
  k.box(wall, 0, y + h / 2, 0.6, 3.98, h, 1.2);
  for (const s of sides) {
    opening(k, rome.hole, s, y, 1.16, h - 0.86);
    voussoirs(k, [rome.light, rome.stone], s, y + h - 0.86, front + 0.06, 0.58, 0.2);
  }
  for (let i = -1; i <= 1; i++) k.box(rome.light, i * 1.9, y + h / 2, front + 0.08, 0.28, h, 0.22);
  k.box(rome.light, 0, y + h, 0.64, 4.02, 0.14, 1.42);
}

/** Broken courses along the top of a wall, higher at one end. */
function broken(k: Kit, n: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const h = 0.2 + 0.75 * Math.abs(Math.sin(n * 2.1 + i * 0.9));
    k.box(finish(rome.stone, 'limestone'), -1.5 + i, y + h / 2, 0.6, 0.98, h, 1.1);
  }
}

/** A stone pine: a bare trunk under a flat dark crown. */
function pine(k: Kit, x: number, z: number, h: number) {
  k.beam(0x3d2a20, [x, 0, z], [x + 0.2, h, z], 0.1);
  k.orb(0x1f3a2a, x + 0.2, h + 0.1, z, 1.25, 0.36, 1.05);
  k.orb(0x274632, x + 0.05, h + 0.32, z + 0.1, 0.8, 0.26, 0.7);
}

function torch(k: Kit, x: number, y: number, z: number) {
  k.drum(0x2a1c18, x, y, z, 0.07, 0.5, 1.7, 6);
  k.gem(0xff8a2a, x, y + 0.42, z, 0.11, 0.26, 0.11, true);
}

/** A two-storey arcade, a temple front, or one low arcade under a pine. */
function arcade(k: Kit, n: number, high: number, side: Side) {
  ground(k, rome.dirt, side === 'north' ? -3 : -5);
  if (side === 'north' && (n === 7 || n === 8)) return forum(k, n);
  const kind = n % 3;
  if (kind === 1) {
    temple(k, high);
    return;
  }
  tier(k, 0, 1.75);
  if (kind === 0) {
    tier(k, 1.82, 1.5);
    broken(k, n, 3.39);
    // A long banner between the bays.
    k.box(finish(0x6d1a22, 'brocade'), 0, 2.3, front + 0.24, 0.62, 1.7, 0.05);
  } else {
    broken(k, n, 1.82);
    pine(k, (n % 2 ? 1 : -1) * 0.7, -1, 3.4);
  }
  torch(k, kind ? 0 : -1.9, 1.35, front + 0.36);
}

/** Four columns and a broken pediment. */
function temple(k: Kit, high: number) {
  const wall = finish(rome.stone, 'limestone');
  k.box(rome.dark, 0, 1.3, 0.1, 3.5, 2.6, 1.4);
  k.box(rome.light, 0, 0.12, 0.6, 3.98, 0.26, 1.5);
  for (let i = 0; i < 4; i++) {
    const x = -1.62 + i * 1.08;
    k.drum(rome.light, x, 1.32, front - 0.08, 0.22, 2.2, 0.86, 10);
    k.box(rome.light, x, 2.46, front - 0.08, 0.5, 0.14, 0.5);
  }
  k.box(wall, 0, 2.72, 0.5, 3.98, 0.42, 1.6);
  k.gem(rome.stone, 0, 2.93, front - 0.02, 1.9, high - 2.5, 0.1);
  const a = Math.atan2(high - 2.6, 2);
  // One slope of the roof is whole, the other has fallen in.
  k.box(finish(rome.dark, 'shingle'), -0.98, 2.92 + (high - 2.6) / 2, 0.4, 2.3, 0.12, 1.8, 0, 0, a);
  k.box(finish(rome.dark, 'shingle'), 1.5, 3.16, 0.4, 1.1, 0.12, 1.8, 0, 0, -a);
}

/** Fallen columns in the grass, low enough to see the Colosseum behind them. */
function forum(k: Kit, n: number) {
  k.box(finish(rome.stone, 'limestone'), 0, 0.3, 0.8, 3.98, 0.6, 0.7);
  for (let i = 0; i < 3; i++) {
    const h = [1.9, 0.9, 1.4][(i + n) % 3];
    k.drum(rome.light, -1.3 + i * 1.3, 0.6 + h / 2, 0.8, 0.22, h, 0.9, 10);
  }
  torch(k, n % 2 ? 1.85 : -1.85, 1, front);
}

/** The long curve of the Colosseum, whole on one side and broken on the other. */
function colosseum(k: Kit, i: number) {
  if (i !== 4) {
    if (i < 3 || i > 6) pine(k, 0, back(i, -9), 4.4 + (i % 2));
    return;
  }
  const x = 4.3,
    z = back(i, -15);
  for (let b = -5; b <= 5; b++) {
    const a = b * 0.2,
      px = x + Math.sin(a) * 8.4,
      pz = z + Math.cos(a) * 7;
    const tiers = b > 2 ? 2 : b > 0 ? 3 : 4;
    for (let t = 0; t < tiers; t++) {
      const y = t * 1.25;
      k.box(0x4c3b2f, px, y + 0.6, pz, 1.72, 1.2, 0.7, 0, a);
      k.box(0x5a4636, px, y + 1.2, pz, 1.76, 0.1, 0.84, 0, a);
      if (t === 3) continue;
      // Dark arches, with a fire behind one in four.
      const lit = (b * 3 + t + 20) % 4 === 0,
        c = lit ? 0x8a4318 : rome.hole;
      k.box(c, px + Math.sin(a) * 0.36, y + 0.42, pz + 0.36, 0.74, 0.6, 0.06, 0, a, 0, lit);
      k.drum(c, px + Math.sin(a) * 0.36, y + 0.7, pz + 0.36, 0.37, 0.06, 1, 10, face, 0, -a, lit);
    }
  }
}

/** A triumphal arch: two piers, a round vault and a heavy attic. */
function triumph(k: Kit) {
  const wall = finish(rome.stone, 'limestone');
  lane(k, rome.dirt, 0x4a382c, 0x3a2820);
  for (const s of sides) {
    k.box(wall, s * 1.66, 1.65, 0, 0.72, 3.3, 1.3);
    k.box(rome.light, s * 1.66, 0.2, 0.05, 0.84, 0.4, 1.4);
    k.drum(rome.light, s * 1.68, 1.55, 0.76, 0.17, 2.3, 0.88, 10);
    k.box(rome.light, s * 1.68, 2.78, 0.74, 0.44, 0.18, 0.44);
    k.box(wall, s * 1.2, 3.1, 0, 0.5, 0.5, 1.1);
    torch(k, s * 1.72, 1.6, 1.12);
  }
  voussoirs(k, [rome.light, rome.stone], 0, 1.95, 0.58, 1.28, 0.34);
  k.box(rome.light, 0, 3.42, 0, 4.06, 0.16, 1.5);
  k.box(wall, 0, 3.86, 0, 3.8, 0.74, 1.2);
  k.box(rome.dark, 0, 3.86, 0.62, 2.2, 0.44, 0.04);
  k.box(rome.light, 0, 4.26, 0, 3.96, 0.12, 1.34);
}

// London: brown brick, slate and chimney pots, with a pub glowing between the front doors.

const london = { brick: [0x87503f, 0x756050], white: 0x8d8c86, slate: 0x46566a, black: 0x181d22 };

/** Brick in thin courses, so it reads as brick and not as blocks. */
function bricks(k: Kit, c: number, from: number, to: number, w = 3.98, z = 0, d = 2.4) {
  const n = Math.max(1, Math.round((to - from) / 0.75)),
    h = (to - from) / n;
  for (let i = 0; i < n; i++) k.box(finish(c, 'tile'), 0, from + h * (i + 0.5), z, w, h, d);
}

/** A terraced house, or a pub at every third door. */
function terrace(k: Kit, n: number, high: number, side: Side) {
  if (side === 'north' && (n === 8 || n === 9)) return embankment(k);
  const slate = finish(london.slate, 'shingle');
  ground(k, 0x2b3036);
  rear(k, slate, n, high, side);
  bricks(k, london.brick[n % 2], 0, high);
  if (n % 3 === 1) {
    // The pub: black timber, three frosted windows and a gilt line over them.
    k.box(finish(0x16251f, 'timber'), 0, 0.8, front + 0.08, 3.9, 1.6, 0.2);
    for (let i = -1; i <= 1; i++) {
      k.box(amber, i * 1.18, 0.9, front + 0.2, 0.86, 0.86, 0.03, 0, 0, 0, true);
      k.box(london.black, i * 1.18, 1.06, front + 0.22, 0.9, 0.05, 0.03);
      k.box(london.black, i * 1.18, 0.9, front + 0.22, 0.05, 0.9, 0.03);
    }
    k.box(0x16251f, 0, 1.6, front + 0.16, 3.98, 0.3, 0.36);
    k.box(0xa8792f, 0, 1.6, front + 0.35, 3.3, 0.05, 0.03);
    k.box(london.black, 1.7, 2.32, front + 0.42, 0.07, 0.6, 0.62);
  } else {
    // A front door up two steps, a fanlight, and area railings.
    const s = n % 2 ? 1 : -1;
    k.box(london.white, s * 1.2, 0.86, front + 0.03, 1, 1.62, 0.1);
    k.box(n % 4 ? 0x1c3346 : 0x5a1a20, s * 1.2, 0.72, front + 0.1, 0.66, 1.16, 0.05);
    k.box(amber, s * 1.2, 1.44, front + 0.1, 0.66, 0.2, 0.03, 0, 0, 0, true);
    k.box(london.white, s * 1.2, 0.08, front + 0.24, 1.1, 0.18, 0.5);
    for (let i = 0; i < 2; i++) pane(k, london.white, s * (-0.2 - i * 1.05), 0.95, 0.58, 0.8);
    k.box(london.black, s * -0.72, 0.66, front + 0.42, 2.4, 0.05, 0.05);
    for (let i = 0; i < 7; i++)
      k.box(london.black, s * (0.4 - i * 0.37), 0.36, front + 0.42, 0.05, 0.66, 0.05);
    k.box(london.white, 0, 1.78, front + 0.03, 3.98, 0.1, 0.12);
  }
  for (let i = -1; i <= 1; i++) pane(k, london.white, i * 1.2, 2.45, 0.56, 0.86, (n + i) % 6 === 0);
  // Slate roof, brick stack and a line of pots.
  k.box(london.white, 0, high, front, 4, 0.12, 0.2);
  ridge(k, slate, high, 0.95);
  k.box(finish(london.brick[n % 2], 'tile'), -1.72, high + 0.75, 0.1, 0.5, 1.5, 1.2);
  k.box(london.black, -1.72, high + 1.52, 0.1, 0.58, 0.09, 1.28);
  for (let i = 0; i < 3; i++) k.drum(0x74432f, -1.72, high + 1.7, -0.3 + i * 0.4, 0.1, 0.3, 0.8, 6);
  if (n % 2) streetLamp(k, 0, 1.36);
}

function streetLamp(k: Kit, x: number, z: number) {
  k.drum(london.black, x, 1.1, z, 0.07, 2.2, 0.7, 6);
  k.box(london.black, x, 2.05, z, 0.5, 0.05, 0.05);
  k.drum(0xffc070, x, 2.36, z, 0.13, 0.32, 1.35, 4, 0, 0, 0, true);
  k.drum(london.black, x, 2.6, z, 0.24, 0.18, 0.1, 4);
}

/** The river wall: a low parapet, two lamps, and the water behind. */
function embankment(k: Kit) {
  ground(k, 0x2b3036, -0.4);
  k.box(finish(0x1b2c3a, 'water'), 0, -0.2, -4.2, 4.03, 0.1, 7.6);
  k.box(finish(0x565860, 'limestone'), 0, 0.42, 0.9, 3.98, 0.84, 0.4);
  k.box(0x6c6e74, 0, 0.88, 0.9, 4, 0.1, 0.54);
  for (const s of sides) {
    k.box(0x6c6e74, s * 1.4, 1.02, 0.9, 0.44, 0.24, 0.5);
    k.drum(london.black, s * 1.4, 1.6, 0.9, 0.06, 1, 0.8, 6);
    k.orb(0xffc070, s * 1.4, 2.2, 0.9, 0.17, 0.17, 0.17, true);
  }
}

/** The clock tower and the long roof of parliament across the river. */
function westminster(k: Kit, i: number) {
  const stone = 0x4a463f,
    dark = 0x272d35;
  if (i !== 4) {
    distant(k, 0x38322f, dark, back(i, -11), 3.2 + (i % 3) * 0.6);
    return;
  }
  const z = back(i, -8.6),
    x = 4.7;
  k.box(stone, x - 4.6, 1.15, z, 7.6, 2.3, 1.4);
  k.box(dark, x - 4.6, 2.5, z, 7.6, 0.5, 1);
  for (let j = 0; j < 9; j++) {
    k.box(stone, x - 8.2 + j * 0.88, 1.6, z + 0.74, 0.18, 3.2, 0.18);
    if (j % 3 === 1)
      k.box(0xa8672a, x - 7.76 + j * 0.88, 1.3, z + 0.72, 0.3, 0.7, 0.04, 0, 0, 0, true);
  }
  k.box(stone, x, 1.9, z, 1.4, 3.8, 1.4);
  k.box(0x5d574c, x, 4.3, z, 1.66, 1.4, 1.66);
  k.drum(ink, x, 4.3, z + 0.84, 0.66, 0.06, 1, 16, face);
  k.drum(0xe8d9a4, x, 4.3, z + 0.88, 0.56, 0.04, 1, 16, face, 0, 0, true);
  k.beam(ink, [x, 4.3, z + 0.93], [x + 0.26, 4.42, z + 0.93], 0.04);
  k.beam(ink, [x, 4.3, z + 0.93], [x - 0.1, 4.74, z + 0.93], 0.04);
  k.box(dark, x, 5.2, z, 1.2, 0.5, 1.2);
  k.drum(dark, x, 6.3, z, 1.05, 1.9, 0, 4, 0, Math.PI / 4);
}

/** An iron bridge portal between two stone turrets. */
function bridgeGate(k: Kit) {
  const iron = 0x3f6f8a,
    stone = finish(0x5b5a5c, 'limestone');
  lane(k, 0x2b3036, 0x4a3a34, 0x303a47);
  for (const s of sides) {
    k.box(stone, s * 1.64, 1.7, 0, 0.68, 3.4, 1.1);
    k.box(0x73716f, s * 1.64, 0.2, 0, 0.8, 0.4, 1.22);
    k.box(0x73716f, s * 1.64, 3.44, 0, 0.8, 0.14, 1.22);
    k.drum(london.slate, s * 1.64, 3.95, 0, 0.56, 0.9, 0, 4, 0, Math.PI / 4);
    k.box(london.black, s * 1.64, 2.36, 0.62, 0.1, 0.1, 0.3);
    k.drum(0xffc070, s * 1.64, 2.1, 0.78, 0.13, 0.32, 1.3, 4, 0, 0, 0, true);
    k.drum(london.black, s * 1.64, 2.34, 0.78, 0.23, 0.16, 0.1, 4);
  }
  for (const y of [2.5, 3.2]) k.box(iron, 0, y, 0.2, 2.7, 0.14, 0.4);
  for (let i = -2; i < 2; i++) {
    const x = i * 0.66;
    k.beam(iron, [x, 2.5, 0.2], [x + 0.66, 3.2, 0.2], 0.05);
    k.beam(iron, [x + 0.66, 2.5, 0.2], [x, 3.2, 0.2], 0.05);
  }
  k.drum(0xa8792f, 0, 2.86, 0.44, 0.26, 0.05, 1, 12, face);
  k.drum(0x6d1a22, 0, 2.86, 0.48, 0.18, 0.04, 1, 12, face);
}

// Venice: tall plaster palaces with pointed windows, and a canal in place of the west side.

const venice = {
  wall: [0x8d4f3d, 0x94703f, 0x7f5a5c],
  trim: 0x9a9587,
  tile: 0x5c342b,
  quay: 0x3b474d,
  water: 0x1a4651,
};

/** A pointed gothic light. The point is a flat diamond set half into the pane. */
function lancet(k: Kit, x: number, y: number, w: number, h: number, lit = false, z = front) {
  k.box(venice.trim, x, y, z + 0.03, w + 0.16, h, 0.08);
  k.gem(venice.trim, x, y + h / 2, z + 0.04, w / 2 + 0.1, w * 0.95 + 0.1, 0.05);
  k.box(lit ? amber : glass, x, y, z + 0.08, w, h, 0.03, 0, 0, 0, lit);
  k.gem(lit ? amber : ink, x, y + h / 2, z + 0.09, w / 2, w * 0.95, 0.03, lit);
}

function palazzo(k: Kit, n: number, high: number, side: Side) {
  if (side === 'west') return canal(k, n);
  if (side === 'north' && (n === 8 || n === 9)) return canal(k, n, true);
  const tile = finish(venice.tile, 'shingle');
  ground(k, venice.quay);
  rear(k, tile, n, high, side);
  k.box(venice.wall[n % 3], 0, high / 2, 0, 3.98, high, 2.4);
  k.box(finish(venice.trim, 'limestone'), 0, 0.22, front, 3.98, 0.44, 0.14);
  // The street door, a pair of barred windows, and the great window over its balcony.
  lancet(k, 0, 0.62, 0.86, 1.1);
  for (const s of sides) pane(k, venice.trim, s * 1.25, 1.02, 0.5, 0.56);
  k.box(venice.trim, 0, 1.82, front + 0.2, 2.5, 0.1, 0.5);
  k.box(venice.trim, 0, 2.18, front + 0.42, 2.5, 0.07, 0.07);
  for (let i = 0; i < 7; i++)
    k.drum(venice.trim, -1.17 + i * 0.39, 2, front + 0.42, 0.05, 0.3, 1, 6);
  const lit = n % 3 === 0;
  k.box(venice.trim, 0, 2.75, front, 2.2, 1.5, 0.08);
  for (let i = 0; i < 4; i++) lancet(k, -0.78 + i * 0.52, 2.55, 0.34, 0.8, lit);
  for (const s of sides) lancet(k, s * 1.55, 2.55, 0.36, 0.8);
  // A low tiled roof and the funnel chimneys only this city has.
  k.box(venice.trim, 0, high, front, 4.02, 0.12, 0.24);
  ridge(k, tile, high, 0.62, 2.5);
  const x = n % 2 ? -1.2 : 1.1;
  k.box(venice.wall[n % 3], x, high + 0.6, 0.3, 0.32, 0.9, 0.32);
  k.drum(venice.wall[n % 3], x, high + 1.2, 0.3, 0.17, 0.42, 1.9, 8);
  if (n % 4 === 2) washing(k, 1.5);
}

/** A line of washing over the pavement. */
function washing(k: Kit, z: number) {
  k.beam(ink, [-1.9, 1.76, z], [1.9, 1.76, z], 0.015);
  for (let i = 0; i < 4; i++)
    k.box([0x77736a, 0x4d6672, 0x77736a, 0x71483f][i], -1.1 + i * 0.72, 1.5, z, 0.46, 0.5, 0.03);
}

/** A mooring pole with a painted stripe. */
function pole(k: Kit, x: number, z: number, h: number) {
  for (let i = 0; i < 6; i++)
    k.drum(i % 2 ? 0x8f8a7e : 0x7d2b2c, x, (h * (i + 0.5)) / 6, z, 0.11, h / 6, 1, 8);
  k.orb(0xa8792f, x, h + 0.06, z, 0.14, 0.14, 0.14);
}

/** The quay edge with a gondola tied under it. */
function canal(k: Kit, n: number, wide = false) {
  k.box(finish(venice.water, 'water'), 0, -0.16, wide ? -4.4 : -4, 4.03, 0.08, 9.6);
  k.box(finish(venice.quay, 'limestone'), 0, -0.02, 0.98, 4.03, 0.44, 0.74);
  k.box(venice.trim, 0, 0.21, 0.66, 4.03, 0.06, 0.14);
  for (const s of sides) pole(k, s * 1.55, 0.4, 2 + (n % 2) * 0.35);
  if (n % 2) boat(k, 0, -0.35, 0x171c22, 0x7a1f2b);
  else {
    k.drum(0x1b2226, 0, 1.2, 1, 0.06, 2, 0.8, 6);
    k.drum(0xffc070, 0, 2.3, 1, 0.13, 0.32, 1.3, 6, 0, 0, 0, true);
    k.drum(0x1b2226, 0, 2.53, 1, 0.24, 0.16, 0.1, 6);
  }
}

/** A long hull that curls up at both ends. */
function boat(k: Kit, x: number, z: number, hull: number, seat: number) {
  k.orb(hull, x, 0.06, z, 1.75, 0.26, 0.44);
  k.orb(0x33231c, x, 0.16, z, 1.45, 0.2, 0.32);
  for (const s of sides) {
    k.beam(hull, [x + s * 1.45, 0.12, z], [x + s * 1.95, 0.46, z], 0.1);
    k.beam(s > 0 ? 0x8c979c : hull, [x + s * 1.95, 0.42, z], [x + s * 2.02, 0.9, z], 0.07);
  }
  k.box(finish(seat, 'brocade'), x - 0.2, 0.38, z, 0.8, 0.12, 0.44);
  k.box(seat, x - 0.62, 0.55, z, 0.1, 0.36, 0.44);
}

/** The domed church at the mouth of the canal, its bell tower, and roofs either side. */
function salute(k: Kit, i: number) {
  const stone = 0x565c60,
    lead = 0x4a5d68;
  if (i !== 5) {
    distant(k, 0x34393b, 0x3d2a28, back(i, -11), 3.4 + (i % 3) * 0.5);
    return;
  }
  const z = back(i, -8.6),
    x = -1.6;
  k.box(venice.quay, x + 0.8, 0.1, z, 8, 0.7, 4.4);
  k.drum(stone, x, 1.6, z, 1.9, 2.6, 1, 8, 0, Math.PI / 8);
  k.gem(stone, x, 2.2, z + 1.9, 0.9, 0.8, 0.1);
  k.box(0xb06a2a, x, 1.1, z + 1.8, 0.5, 1.1, 0.06, 0, 0, 0, true);
  k.drum(stone, x, 3.2, z, 1.42, 0.7, 1, 12);
  k.orb(lead, x, 3.5, z, 1.46, 1.35, 1.46);
  k.drum(stone, x, 5, z, 0.28, 0.6, 1, 8);
  k.orb(lead, x, 5.35, z, 0.32, 0.36, 0.32);
  k.box(0x6a4438, x + 3.3, 2.7, z, 0.9, 5.4, 0.9);
  k.box(stone, x + 3.3, 5.5, z, 1.04, 0.8, 1.04);
  k.drum(lead, x + 3.3, 6.6, z, 0.72, 1.4, 0, 4, 0, Math.PI / 4);
}

/** A small humped bridge. The way in runs under it. */
function footbridge(k: Kit) {
  const stone = finish(0x77756c, 'limestone');
  lane(k, venice.quay, 0x5a3f38, venice.tile);
  const deck = (x: number) => 3.14 - 0.2 * x * x;
  for (const s of sides) {
    k.box(stone, s * 1.68, 1.1, 0, 0.72, 2.2, 1.5);
    k.box(venice.trim, s * 1.68, 0.16, 0, 0.84, 0.32, 1.6);
    k.drum(0x1b2226, s * 1.72, 2.9, 0.68, 0.05, 0.6, 1, 6);
    k.drum(0xffc070, s * 1.72, 3.3, 0.68, 0.12, 0.3, 1.3, 6, 0, 0, 0, true);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.56,
      y = deck(x),
      tilt = Math.atan(-0.4 * x);
    k.box(stone, x, y - 0.3, 0, 0.62, 0.36, 1.5, 0, 0, tilt);
    for (const s of sides) k.box(venice.trim, x, y + 0.24, s * 0.7, 0.62, 0.1, 0.16, 0, 0, tilt);
    k.box(venice.trim, x, y, 0.7, 0.14, 0.44, 0.1);
  }
}

// Santorini: moonlit cube houses, blue domes and stairs, with the sea on the west side.

const santorini = {
  wall: 0x6a7890,
  edge: 0x7b899f,
  deck: 0x434f66,
  blue: 0x1d4f9e,
  path: 0x3a475e,
};

/** One plastered cube with a rim round its flat roof. */
function cube(k: Kit, x: number, z: number, w: number, h: number, d: number) {
  k.box(santorini.wall, x, h / 2, z, w, h, d);
  k.box(santorini.edge, x, h + 0.04, z, w + 0.08, 0.16, d + 0.08);
  k.box(santorini.deck, x, h + 0.13, z, w - 0.24, 0.02, d - 0.24);
}

/** A cluster of dark red flowers spilling over an edge. */
function flowers(k: Kit, x: number, y: number, z: number) {
  for (let i = 0; i < 7; i++)
    k.bud(
      i % 3 ? 0x8c2258 : 0x24513a,
      x + 0.3 * Math.sin(i * 2.4),
      y - i * 0.13,
      z + 0.12 * Math.cos(i * 1.9),
      0.27 - i * 0.02,
    );
}

function blueDoor(k: Kit, x: number, z: number) {
  k.box(santorini.edge, x, 0.62, z + 0.02, 0.86, 1.24, 0.08);
  k.box(finish(santorini.blue, 'timber'), x, 0.56, z + 0.07, 0.62, 1.1, 0.05);
}

/** A small deep window. */
function slot(k: Kit, x: number, y: number, z: number, lit = false) {
  k.box(santorini.edge, x, y, z + 0.02, 0.5, 0.62, 0.06);
  k.box(lit ? amber : ink, x, y, z + 0.06, 0.3, 0.42, 0.03, 0, 0, 0, lit);
}

/** Vaulted house and tower, domed chapel, or a stair climbing to a terrace. */
function cubes(k: Kit, n: number, high: number, side: Side) {
  if (side === 'west') return seaWall(k, n);
  if (side === 'north' && (n === 6 || n === 7)) return seaWall(k, n);
  ground(k, santorini.path);
  rear(k, santorini.deck, n, high, side);
  const s = n % 2 ? 1 : -1;
  if (n % 3 === 0) {
    k.box(santorini.wall, s * -0.95, 0.85, 0.1, 2.06, 1.7, 2.2);
    k.drum(santorini.wall, s * -0.95, 1.7, 0.1, 1.03, 2.26, 1, 14, face);
    blueDoor(k, s * -0.95, front);
    cube(k, s * 1.05, 0, 1.9, high, 2.3);
    slot(k, s * 1.05, high - 0.7, 1.15, n % 2 === 0);
    slot(k, s * 1.05, 1.1, 1.15);
    flowers(k, s * 0.25, 2.1, front);
  } else if (n % 3 === 1) {
    cube(k, 0, 0, 3.9, 2.2, 2.4);
    k.drum(santorini.edge, 0, 2.5, -0.05, 1.12, 0.6, 1, 16);
    k.orb(santorini.blue, 0, 2.78, -0.05, 1.12, 1.02, 1.12);
    k.drum(santorini.edge, 0, 3.86, -0.05, 0.12, 0.26, 0.8, 8);
    blueDoor(k, 0, front);
    for (const d of sides) slot(k, d * 1.25, 1.25, front, d === s);
  } else {
    cube(k, s * 0.9, -0.3, 2.2, high, 1.8);
    cube(k, s * -1.1, -0.3, 1.8, high - 1.1, 1.8);
    slot(k, s * 1.2, high - 0.7, 0.6, true);
    // The stair runs up along the front to the blue door.
    for (let i = 0; i < 7; i++)
      k.box(
        santorini.edge,
        s * (-1.7 + i * 0.36),
        0.11 + i * 0.11,
        0.9,
        0.38,
        0.22 + i * 0.22,
        0.6,
      );
    k.box(santorini.wall, s * 1.3, 0.77, 0.9, 1.4, 1.54, 0.6);
    k.box(finish(santorini.blue, 'timber'), s * 0.9, 2.05, 0.62, 0.6, 1, 0.05);
    flowers(k, s * 1.85, 1.75, 1.1);
  }
}

/** A low white wall over the sea, with a lantern on every other pillar. */
function seaWall(k: Kit, n: number) {
  k.box(finish(0x17375c, 'water'), 0, -0.16, -4.6, 4.03, 0.08, 9.6);
  ground(k, santorini.path, 0.3);
  k.box(santorini.wall, 0, 0.32, 0.8, 4.02, 0.66, 0.36);
  k.box(santorini.edge, 0, 0.68, 0.8, 4.04, 0.1, 0.48);
  k.box(santorini.wall, 1.7, 0.5, 0.8, 0.56, 1, 0.56);
  k.box(santorini.edge, 1.7, 1.03, 0.8, 0.64, 0.1, 0.64);
  if (n % 2) {
    k.drum(0xffc070, 1.7, 1.26, 0.8, 0.14, 0.32, 1.2, 6, 0, 0, 0, true);
    k.drum(ink, 1.7, 1.48, 0.8, 0.22, 0.14, 0.2, 6);
    // A fishing boat riding below.
    boat(k, -0.2, -1.4, santorini.edge, santorini.blue);
  } else flowers(k, -1.1, 0.95, 0.85);
}

/** The far rim of the caldera: dark cliffs, a white village and one windmill. */
function caldera(k: Kit, i: number) {
  const rock = 0x343a4c;
  const z = back(i, i === 3 ? -9.4 : -12);
  for (let j = -1; j <= 1; j++) k.gem(rock, j * 2.8, 0, z, 2.6, 2 + ((i + j + 9) % 3) * 0.7, 2.2);
  if (i !== 3) return;
  const x = 3.4,
    front = z + 1.5;
  k.box(rock, x, 0.9, z, 6.4, 1.8, 2.6);
  for (let j = 0; j < 5; j++) {
    const px = x - 2.7 + j * 0.86 + (j > 1 ? 1.4 : 0);
    k.box(0x67768f, px, 2.1 + (j % 2) * 0.24, front - 0.7, 0.8, 0.9, 0.8);
    if (j % 2) k.box(amber, px, 2.2, front - 0.28, 0.16, 0.22, 0.04, 0, 0, 0, true);
  }
  k.drum(0x7a89a1, x - 0.2, 2.9, z, 0.86, 2.2, 0.8, 12);
  k.drum(0x3e3a3c, x - 0.2, 4.4, z, 0.86, 0.9, 0, 12);
  for (let j = 0; j < 8; j++) {
    const a = (Math.PI * j) / 4;
    k.beam(
      0x6d6a68,
      [x - 0.2, 3.8, z + 1],
      [x - 0.2 + Math.cos(a) * 1.35, 3.8 + Math.sin(a) * 1.35, z + 1],
      0.04,
    );
    k.box(
      0x6f7d93,
      x - 0.2 + Math.cos(a + 0.2) * 0.95,
      3.8 + Math.sin(a + 0.2) * 0.95,
      z + 1,
      0.72,
      0.34,
      0.03,
      0,
      0,
      a,
    );
  }
}

/** A white bell wall over the way in, with three bells. */
function belfry(k: Kit) {
  const { wall, edge } = santorini;
  lane(k, santorini.path, 0x3f4b62, 0x343f56);
  for (const s of sides) {
    k.box(wall, s * 1.66, 1.45, 0, 0.72, 2.9, 1);
    k.box(wall, s * 1.15, 2.8, 0, 0.5, 0.16, 0.96);
    k.box(edge, s * 0.95, 3.6, 0, 0.3, 0.9, 0.5);
    k.box(edge, s * 0.42, 4.5, 0, 0.26, 0.74, 0.46);
  }
  voussoirs(k, [edge], 0, 1.2, 0.48, 1.7, 0.2, 0.72);
  k.box(wall, 0, 3.02, 0, 4.04, 0.3, 1);
  k.box(edge, 0, 3.18, 0, 4.12, 0.1, 1.08);
  k.box(edge, 0, 3.6, 0, 0.26, 0.9, 0.5);
  k.box(edge, 0, 4.1, 0, 2.3, 0.16, 0.6);
  k.box(edge, 0, 4.9, 0, 1.2, 0.14, 0.56);
  k.orb(santorini.blue, 0, 4.96, 0, 0.42, 0.4, 0.3);
  for (const [x, y] of [
    [-0.48, 3.58],
    [0.48, 3.58],
    [0, 4.46],
  ]) {
    k.drum(0xa8792f, x, y, 0, 0.23, 0.36, 0.5, 10);
    k.beam(ink, [x, y + 0.18, 0], [x, y + 0.46, 0], 0.03);
  }
}

// Reykjavík: iron-clad houses in deep colours under steep snow, and a green sky.

const iceland = {
  wall: [0x7d2529, 0x27466f, 0x86602a, 0x2b5747],
  trim: 0x8f9da7,
  snow: 0x4d6374,
  tin: 0x2a333d,
  path: 0x384854,
};

/** A steep roof, gable to the square: dark tin with snow lying on it down to the eaves. */
function gable(k: Kit, c: Paint, high: number, w: number, rise: number) {
  const a = Math.atan2(rise, w / 2),
    long = Math.hypot(rise, w / 2);
  k.gem(c, 0, high, front - 0.05, w / 2, rise, 0.04);
  for (const s of sides) {
    const slab = (paint: Paint, reach: number, lift: number, deep: number) =>
      k.box(
        paint,
        (s * Math.cos(a) * reach) / 2 + s * Math.sin(a) * lift,
        high + rise - (Math.sin(a) * reach) / 2 + Math.cos(a) * lift,
        0.02,
        reach,
        0.1,
        deep,
        0,
        0,
        -s * a,
      );
    slab(finish(iceland.tin, 'steel'), long + 0.3, 0.02, 2.7);
    slab(finish(iceland.snow, 'canvas'), long - 0.3, 0.12, 2.6);
  }
}

/** An iron house, or a yard where fish and nets dry. */
function ironHouse(k: Kit, n: number, high: number, side: Side) {
  if (side === 'north' && (n === 7 || n === 8)) return harbour(k, n);
  ground(k, iceland.path, side === 'north' ? -2 : -5);
  if (n % 5 === 3) return yard(k);
  const c = iceland.wall[n % 4];
  k.box(c, 0, high / 2, 0, 3.6, high, 2.4);
  // Ribs of corrugated iron.
  for (let i = 0; i < 9; i++) k.box(c, -1.68 + i * 0.42, high / 2, front + 0.02, 0.12, high, 0.07);
  gable(k, c, high, 3.6, 1.55);
  k.box(iceland.trim, 0, high, front + 0.05, 3.7, 0.12, 0.1);
  const s = n % 2 ? 1 : -1;
  k.box(iceland.trim, s * 1.05, 0.72, front + 0.05, 0.84, 1.44, 0.08);
  k.box(iceland.tin, s * 1.05, 0.66, front + 0.1, 0.6, 1.26, 0.04);
  pane(k, iceland.trim, s * -0.7, 1.25, 1, 0.78, n % 2 === 0);
  pane(k, iceland.trim, 0, high + 0.5, 0.5, 0.6, n % 3 === 0);
  k.box(iceland.tin, s * 0.9, high + 1.2, -0.5, 0.34, 0.9, 0.34);
  // Snow banked against the wall.
  k.orb(iceland.snow, s * -1.5, 0, front + 0.1, 0.7, 0.3, 0.36);
}

/** A drying rack with split fish, and barrels in the snow. */
function yard(k: Kit) {
  const wood = 0x5a4636;
  for (const x of [-1.5, 1.5])
    for (const s of sides) k.beam(wood, [x, 0, s * 0.8], [x, 2.1, 0], 0.07);
  for (const [y, z] of [
    [2.1, 0],
    [1.3, 0.34],
  ]) {
    k.beam(wood, [-1.9, y, z], [1.9, y, z], 0.06);
    for (let i = 0; i < 7; i++) k.gem(0x6d7a80, -1.4 + i * 0.46, y - 0.34, z, 0.13, 0.3, 0.05);
  }
  for (let i = 0; i < 2; i++) k.drum(iceland.wall[i], 1.35 - i * 0.6, 0.36, 1, 0.27, 0.72, 1, 10);
  k.orb(iceland.snow, -1.1, 0, 0.9, 0.9, 0.34, 0.5);
}

/** The quay wall with its bollards, open to the fjord. */
function harbour(k: Kit, n: number) {
  ground(k, iceland.path, 0.2);
  k.box(finish(0x17394a, 'water'), 0, -0.16, -4.6, 4.03, 0.08, 9.6);
  k.box(finish(0x4a3a30, 'timber'), 0, 0.22, 0.5, 4.02, 0.44, 0.5);
  k.box(iceland.snow, 0, 0.46, 0.5, 4.02, 0.06, 0.4);
  for (const s of sides) {
    k.drum(0x3a2d27, s * 1.3, 0.6, 0.5, 0.16, 1.2, 0.9, 8);
    k.drum(iceland.snow, s * 1.3, 1.22, 0.5, 0.17, 0.08, 0.7, 8);
  }
  if (n % 2) return;
  k.drum(iceland.tin, 0, 1.3, 0.8, 0.06, 2.6, 0.8, 6);
  k.drum(0xffc070, 0, 2.6, 0.8, 0.13, 0.3, 1.3, 6, 0, 0, 0, true);
}

/** The stepped church, snowy peaks, and a slow green ribbon of aurora over them. */
function aurora(k: Kit, i: number) {
  const z = back(i, -13);
  for (const s of sides) {
    const h = 3 + ((i * 3 + s + 4) % 4) * 0.8;
    k.gem(0x2b3f4c, s * 2.4, 0, z, 3.4, h, 2);
    k.gem(0x566d80, s * 2.4, h * 0.62, z + 0.2, 1.24, h * 0.4, 0.74);
  }
  // Two soft bands that join from one shape to the next.
  const wave = (t: number) => Math.sin(t * 0.42) * 0.7 + Math.sin(t * 0.17) * 0.5;
  for (let j = 0; j < 6; j++) {
    const a = wave(i * 6 + j),
      b = wave(i * 6 + j + 1),
      x = -3.5 + j * 1.4;
    for (const [c, y, h] of [
      [0x1f7a55, 5.6, 0.5],
      [0x15503f, 6.3, 1],
    ])
      k.box(
        c,
        x,
        y + (a + b) / 2,
        z - 2,
        1.44 + Math.abs(b - a) * 0.4,
        h,
        0.05,
        0,
        0,
        Math.atan2(b - a, 1.4),
        true,
      );
  }
  if (i !== 4) return;
  const x = 3.6,
    near = back(i, -8.8);
  k.box(iceland.path, x, 0.1, near, 8, 0.7, 3);
  for (let j = -6; j <= 6; j++) {
    const h = 1 + 4.4 / (1 + 0.16 * j * j);
    k.box(j % 2 ? 0x55636f : 0x667582, x + j * 0.42, h / 2, near, 0.4, h, 1.2 - Math.abs(j) * 0.05);
  }
  k.drum(0x55636f, x, 6.1, near, 0.32, 1.5, 0, 4, 0, Math.PI / 4);
  k.box(0xc08a4a, x, 1, near + 0.62, 0.5, 1.2, 0.04, 0, 0, 0, true);
}

/** Two great pairs of whale ribs. The horde walks out through the bones. */
function whaleRibs(k: Kit) {
  const bone = 0x8d887c;
  lane(k, iceland.path, 0x3a4a56, 0x33424e);
  for (const z of [-0.5, 0.5])
    for (const s of sides) {
      let last: [number, number, number] = [s * 1.9, 0, z];
      for (let i = 1; i <= 7; i++) {
        const a = (i / 7) * 1.5;
        const next: [number, number, number] = [
          s * (1.9 * Math.cos(a) ** 0.8 - 0.06),
          3.9 * Math.sin(a),
          z,
        ];
        k.beam(bone, last, next, 0.2 - i * 0.014);
        last = next;
      }
      k.orb(iceland.snow, s * 1.85, 0.06, z, 0.44, 0.34, 0.44);
    }
  k.beam(bone, [0, 3.86, -0.75], [0, 3.86, 0.75], 0.13);
  for (const s of sides) {
    k.beam(ink, [s * 1.55, 2.4, 0.5], [s * 1.55, 2.1, 0.66], 0.02);
    k.drum(0xffc070, s * 1.55, 1.95, 0.7, 0.12, 0.28, 1.2, 6, 0, 0, 0, true);
  }
}

// Berlin: raw concrete, steel doors, big painted shapes and thin red light.

const berlin = {
  slab: [0x858994, 0x737782],
  dark: 0x353943,
  steel: 0x56606d,
  red: 0xc8362c,
  paint: [0xb0124f, 0x007f92, 0xc07a00],
};

/** A flat roof: a rim, a dark deck and one plant box. */
function flatRoof(k: Kit, rim: Paint, deck: Paint, high: number) {
  k.box(deck, 0, high + 0.03, 0, 3.9, 0.06, 2.36);
  k.box(rim, 0, high + 0.12, front - 0.08, 3.98, 0.28, 0.18);
  k.box(rim, 0, high + 0.12, -1.1, 3.98, 0.28, 0.18);
  for (const s of sides) k.box(rim, s * 1.9, high + 0.12, 0, 0.18, 0.28, 2.2);
}

/** Bunker, painted warehouse, or a stair tower with a red seam. */
function concrete(k: Kit, n: number, high: number, side: Side) {
  if (side === 'north' && (n === 7 || n === 8)) return fence(k);
  const c = berlin.slab[n % 2],
    wall = finish(c, 'limestone');
  ground(k, 0x2a2c33);
  rear(k, berlin.dark, n, high, side);
  k.box(wall, 0, high / 2, 0, 3.98, high, 2.4);
  flatRoof(k, c, berlin.dark, high);
  if (n % 3 === 0) {
    // Three buttresses, one long slit and a steel door.
    for (let i = -1; i <= 1; i++) k.box(c, i * 1.8, high / 2, front + 0.16, 0.32, high, 0.36);
    k.box(ink, 0, high - 0.8, front + 0.02, 3.3, 0.5, 0.06);
    k.box(berlin.red, 0, high - 0.98, front + 0.06, 3.2, 0.06, 0.04, 0, 0, 0, true);
    k.box(finish(berlin.steel, 'steel'), 0.9, 0.8, front + 0.05, 1.1, 1.6, 0.1);
    k.box(berlin.steel, 0.5, high + 0.36, -0.2, 1.2, 0.6, 0.8);
  } else if (n % 3 === 1) {
    // A roller door beside one big painted wall: a disc, a slope and a band. No words.
    const p = (i: number) => berlin.paint[(n + i) % 3];
    k.box(finish(berlin.steel, 'timber'), 0.85, 0.95, front + 0.03, 1.8, 1.9, 0.08);
    k.box(berlin.dark, 0.85, 1.98, front + 0.12, 2, 0.2, 0.26);
    k.box(p(1), -1.05, high / 2, front + 0.02, 1.8, high - 0.3, 0.05);
    k.box(p(2), -1.05, 0.7, front + 0.04, 1.8, 1.1, 0.05);
    k.drum(p(0), -1.05, high - 1.15, front + 0.06, 0.66, 0.05, 1, 18, face);
    k.box(p(0), 0.92, high - 0.55, front + 0.03, 1.9, 0.4, 0.04);
    for (let i = 0; i < 2; i++)
      k.drum(berlin.steel, -0.9 + i * 0.8, high + 0.36, -0.2, 0.28, 0.6, 1, 10);
  } else {
    const s = n % 2 ? 1 : -1;
    k.box(wall, s * 1.1, high / 2 + 0.35, 0.24, 1.5, high + 0.7, 2.5);
    k.box(berlin.dark, s * 1.1, high + 0.74, 0.24, 1.3, 0.08, 2.3);
    k.box(berlin.red, s * 1.1, high / 2 + 0.4, front + 0.32, 0.07, high - 0.6, 0.04, 0, 0, 0, true);
    k.drum(finish(ink, 'grille'), s * -0.85, 2.2, front + 0.04, 0.62, 0.08, 1, 16, face);
    k.ring(berlin.steel, s * -0.85, 2.2, front + 0.08, 0.62, 0);
    k.box(finish(berlin.steel, 'steel'), s * -0.85, 0.75, front + 0.05, 1.5, 1.4, 0.08);
    for (const y of [0.4, 0.6])
      k.beam(berlin.steel, [-1.9, high - y, 1.34], [1.9, high - y, 1.34], 0.07);
  }
}

/** Concrete barriers and a wire fence along the empty lot. */
function fence(k: Kit) {
  ground(k, 0x2a2c33, -7);
  k.box(finish(berlin.slab[0], 'limestone'), 0, 0.4, 0.9, 3.9, 0.8, 0.3);
  k.box(berlin.slab[1], 0, 0.1, 0.9, 3.94, 0.24, 0.6);
  for (let i = -1; i <= 1; i++) k.box(berlin.steel, i * 1.9, 1.1, 0.8, 0.09, 2.2, 0.09);
  for (const y of [1.2, 2.1]) k.box(berlin.steel, 0, y, 0.8, 3.98, 0.05, 0.05);
  for (let i = 0; i < 9; i++) k.box(berlin.steel, -1.78 + i * 0.44, 1.65, 0.8, 0.025, 0.9, 0.025);
}

/** The television tower over the empty lot, factory chimneys either side. */
function fernsehturm(k: Kit, i: number) {
  if (i !== 5) {
    const h = 3 + (i % 3) * 0.6,
      z = back(i, -11);
    k.box(0x272a32, 0, h / 2, z, 7.6, h, 2);
    if (i % 2) return;
    k.drum(0x3a3436, 1.6, 3.4, z, 0.62, 6.8, 0.66, 10);
    k.drum(0x7a2a26, 1.6, 6.3, z, 0.45, 0.4, 0.98, 10);
    return;
  }
  const z = back(i, -8.6),
    x = -3.5,
    pale = 0x6b7079;
  k.drum(0x4b4f58, x, 0.4, z, 1.5, 0.9, 0.8, 12);
  k.drum(pale, x, 2.2, z, 0.46, 4, 0.5, 12);
  k.orb(0x7c828c, x, 4.5, z, 0.92, 0.88, 0.92);
  k.drum(berlin.red, x, 4.4, z, 0.94, 0.09, 1, 16, 0, 0, 0, true);
  k.drum(pale, x, 5.6, z, 0.22, 0.6, 0.8, 8);
  for (let j = 0; j < 4; j++)
    k.drum(j % 2 ? pale : 0x7a2a26, x, 6.2 + j * 0.6, z, 0.13 - j * 0.02, 0.6, 1, 6);
  k.bud(0xd8443a, x, 8.6, z, 0.1, true);
}

/** Three bare slabs with a line of red light set into the opening. */
function portal(k: Kit) {
  const wall = finish(berlin.slab[0], 'limestone');
  lane(k, 0x2a2c33, 0x3a3d47, berlin.dark);
  for (const s of sides) {
    k.box(wall, s * 1.66, 1.75, 0, 0.72, 3.5, 1.5);
    k.box(berlin.red, s * 1.27, 1.2, 0.72, 0.06, 2.4, 0.06, 0, 0, 0, true);
    k.box(berlin.dark, s * 1.66, 0.3, 0.76, 0.6, 0.5, 0.05);
  }
  k.box(finish(berlin.slab[1], 'limestone'), 0, 3.06, 0, 4.3, 1.1, 1.7);
  k.box(berlin.dark, 0, 3.64, 0, 4.1, 0.08, 1.5);
  k.box(berlin.red, 0, 2.44, 0.88, 2.6, 0.06, 0.06, 0, 0, 0, true);
  for (let i = -1; i <= 1; i++) k.box(berlin.dark, i * 1.1, 3.1, 0.87, 0.7, 0.44, 0.04);
}

// Cairo: mud brick, dark wooden lattice bays, brass lamps and palms.

const cairo = {
  mud: [0xa07a52, 0x8a6847],
  rim: 0xab865d,
  deck: 0x57442f,
  wood: 0x8a5230,
  cloth: [0xa82a14, 0x0f6f62],
  dust: 0x3a2f27,
};

/** A closed wooden bay of carved lattice, with a little light behind it. */
function lattice(k: Kit, x: number, y: number, w: number, h: number, lit: boolean) {
  const wood = finish(cairo.wood, 'wicker');
  k.box(wood, x, y, front + 0.28, w, h, 0.6);
  k.box(cairo.wood, x, y + h / 2 + 0.05, front + 0.3, w + 0.2, 0.12, 0.76);
  k.box(cairo.wood, x, y - h / 2 - 0.05, front + 0.28, w + 0.1, 0.12, 0.66);
  for (const s of sides) {
    k.box(cairo.wood, x + (s * w) / 2, y, front + 0.58, 0.08, h, 0.07);
    k.beam(
      cairo.wood,
      [x + s * w * 0.4, y - h / 2 - 0.5, front],
      [x + s * w * 0.4, y - h / 2, front + 0.5],
      0.06,
    );
  }
  if (lit) k.box(0xc8742a, x, y, front + 0.585, w * 0.34, h * 0.5, 0.02, 0, 0, 0, true);
  k.box(cairo.wood, x, y, front + 0.6, 0.06, h, 0.05);
}

/** Merchant's house, lamp shop, or a low house with a roof stair and a palm. */
function mudBrick(k: Kit, n: number, high: number, side: Side) {
  if (side === 'north' && (n === 8 || n === 9)) return oasis(k, n);
  const c = cairo.mud[n % 2],
    s = n % 2 ? 1 : -1;
  ground(k, cairo.dust, side === 'north' ? -2 : -5);
  if (n % 3 === 2) {
    k.box(c, s * 0.6, 1.1, 0, 2.76, 2.2, 2.4);
    k.box(cairo.rim, s * 0.6, 2.24, 0, 2.84, 0.16, 2.46);
    k.box(cairo.deck, s * 0.6, 2.33, 0, 2.5, 0.02, 2.1);
    for (let i = 0; i < 6; i++)
      k.box(cairo.rim, s * (-1.75 + i * 0.2), 0.18 + i * 0.18, 0.7, 0.22, 0.36 + i * 0.36, 0.9);
    k.box(ink, s * 0.9, 0.72, front + 0.02, 0.8, 1.44, 0.06);
    k.box(finish(cairo.wood, 'timber'), s * 0.9, 0.68, front + 0.05, 0.64, 1.3, 0.05);
    // A cloth shade on the roof.
    for (const d of sides)
      k.beam(cairo.wood, [s * 0.6 + d, 2.3, 0.8], [s * 0.6 + d, 3.2, 0.8], 0.05);
    k.box(finish(cairo.cloth[n % 2], 'canvas'), s * 0.6, 3.2, 0.1, 2.4, 0.06, 1.7, 0.14);
    palm(k, s * -1.35, -0.7, 3.5, false);
    return;
  }
  rear(k, cairo.deck, n, high, side);
  k.box(c, 0, high / 2, 0, 3.98, high, 2.4);
  k.box(cairo.rim, 0, 0.16, front + 0.04, 3.98, 0.34, 0.16);
  flatRoof(k, cairo.rim, cairo.deck, high);
  // Roof poles showing through the wall.
  for (let i = 0; i < 6; i++)
    k.drum(cairo.wood, -1.6 + i * 0.64, high - 0.24, front + 0.12, 0.06, 0.3, 1, 6, face);
  if (n % 3 === 0) {
    lattice(k, s * 0.5, 2.45, 1.9, 1.1, n % 2 === 0);
    k.box(cairo.rim, s * -1.2, 0.85, front + 0.02, 1.2, 1.7, 0.08);
    k.box(finish(cairo.wood, 'timber'), s * -1.2, 0.72, front + 0.07, 0.8, 1.3, 0.05);
    k.gem(cairo.wood, s * -1.2, 1.36, front + 0.07, 0.4, 0.36, 0.03);
    k.box(c, s * 1.2, high + 0.44, -0.4, 1.3, 0.7, 1.2);
  } else {
    // An open shop front with three brass lamps under a plain awning.
    k.box(ink, 0, 0.8, front + 0.02, 3.2, 1.5, 0.06);
    k.box(finish(cairo.wood, 'timber'), 0, 0.34, front + 0.14, 3.2, 0.62, 0.3);
    for (let i = -1; i <= 1; i++) {
      k.drum(0xffa040, i, 1.1, front + 0.2, 0.15, 0.22, 1.2, 6, 0, 0, 0, true);
      k.drum(0x8a5f2a, i, 1.28, front + 0.2, 0.2, 0.14, 0.2, 6);
    }
    k.box(finish(cairo.cloth[n % 2], 'canvas'), 0, 1.76, front + 0.38, 3.7, 0.07, 0.86, 0.36);
    for (const d of sides) lattice(k, d * 1.05, 2.7, 0.8, 0.8, false);
    k.orb(cairo.mud[1], s * 0.9, high + 0.05, -0.2, 0.85, 0.7, 0.85);
  }
}

/** A low garden wall and one palm, so the pyramids can be seen past them. */
function oasis(k: Kit, n: number) {
  ground(k, cairo.dust, -7);
  k.box(finish(cairo.mud[1], 'limestone'), 0, 0.36, 0.9, 4, 0.72, 0.36);
  k.box(cairo.rim, 0, 0.75, 0.9, 4.02, 0.1, 0.46);
  if (n % 2) palm(k, 1.1, -0.5, 2.6, false);
  else
    for (let i = 0; i < 3; i++)
      k.drum(cairo.mud[i % 2], -1.2 + i * 0.62, 0.3, 0.2, 0.26, 0.7, 0.6, 10);
}

/** Pyramids past the garden wall, minarets over the roofs. */
function pyramids(k: Kit, i: number) {
  const sand = 0x5f4d3a;
  if (i !== 5) {
    const z = back(i, -11),
      h = 2.6 + (i % 3) * 0.6;
    k.box(0x33291f, 0, h / 2, z, 7.4, h, 2);
    if (i % 2) return;
    k.drum(sand, 1.4, 3, z, 0.5, 6, 0.8, 8);
    k.drum(0x6f5b45, 1.4, 4.7, z, 0.72, 0.2, 1, 8);
    k.drum(sand, 1.4, 6.2, z, 0.3, 0.9, 0.9, 8);
    k.orb(0x4a4a44, 1.4, 6.8, z, 0.4, 0.52, 0.4);
    return;
  }
  const z = back(i, -11);
  for (const [x, h, r, d] of [
    [-3.2, 5.2, 4.2, 0],
    [2.4, 3.8, 3.2, 1.4],
    [5.6, 2.3, 2, 2.6],
  ])
    k.drum(finish(sand, 'limestone'), x, h / 2 - 0.2, z + d, r, h, 0, 4, 0, 0.42);
}

/** A flat-topped gate in two stones, its pointed arch striped like the piers. */
function stripedGate(k: Kit) {
  const pale = 0x9c8462,
    dark = 0x6b3a2a;
  lane(k, cairo.dust, 0x59452f, cairo.deck);
  for (const s of sides) {
    for (let i = 0; i < 6; i++)
      k.box(i % 2 ? dark : pale, s * 1.66, 0.2 + i * 0.4, 0, 0.72, 0.4, 1.3);
    k.box(cairo.mud[1], s * 1.5, 3.1, 0, 1.04, 1.4, 1.2);
    // Each half of the arch is an arc drawn from past the middle, so they meet in a point.
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) * 0.19,
        r = 1.85;
      k.box(
        i % 2 ? pale : dark,
        s * (r * Math.cos(a) - 0.4),
        1.9 + r * Math.sin(a),
        0.6,
        0.38,
        0.36,
        0.2,
        0,
        0,
        s * (a - face),
      );
    }
    k.box(pale, s * 1.75, 3.1, 0.62, 0.12, 1.3, 0.08);
  }
  k.box(cairo.mud[1], 0, 3.72, 0, 3.4, 0.4, 1.1);
  k.box(pale, 0, 3.94, 0, 4.1, 0.14, 1.4);
  for (let i = -2; i <= 2; i++) {
    k.box(cairo.rim, i * 0.86, 4.13, 0.5, 0.56, 0.24, 0.24);
    k.box(cairo.rim, i * 0.86, 4.34, 0.5, 0.26, 0.2, 0.24);
  }
  k.beam(ink, [0, 3.5, 0.2], [0, 3, 0.2], 0.025);
  k.drum(0xffa040, 0, 2.86, 0.2, 0.2, 0.28, 1.2, 6, 0, 0, 0, true);
}

// Antarctica: rounded cabins on stilts, red and blue, between walls of old ice.

const polar = {
  hull: [0x8a2f28, 0x28517f],
  belt: 0x8b98a3,
  steel: 0x46545f,
  snow: 0x7d95aa,
  roof: 0x4f6476,
  ice: 0x3f6c86,
  path: 0x3c4d5c,
};

/** A cabin on stilts, or a wall of ice with fuel drums in its lee. */
function cabin(k: Kit, n: number, _high: number, side: Side) {
  if (side === 'north' && (n === 8 || n === 9)) return drift(k);
  ground(k, polar.path, side === 'north' ? -3 : -6);
  if (n % 3 === 2) return iceWall(k, n);
  const c = polar.hull[n % 2];
  for (const s of sides)
    for (const d of sides) k.drum(polar.steel, s * 1.3, 0.4, d * 0.7, 0.13, 0.9, 1, 8);
  k.bevel(c, 0, 1.75, 0, 3.8, 2, 2.5);
  k.box(polar.belt, 0, 1.2, front + 0.06, 3.3, 0.16, 0.06);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.05,
      lit = (n + i) % 3 === 0;
    k.drum(polar.belt, x, 1.85, front + 0.05, 0.42, 0.08, 1, 14, face);
    k.drum(lit ? amber : ink, x, 1.85, front + 0.1, 0.3, 0.04, 1, 14, face, 0, 0, lit);
  }
  // Roof plant, with snow lying round it.
  k.box(polar.roof, 0, 2.77, 0, 3.1, 0.08, 1.9);
  k.box(polar.steel, n % 2 ? 0.8 : -0.8, 2.98, -0.1, 1, 0.42, 1);
  if (n % 4 === 0) {
    k.beam(polar.steel, [1.4, 2.7, -0.4], [1.4, 5, -0.4], 0.05);
    for (let i = 0; i < 3; i++)
      k.box(polar.steel, 1.4, 3.8 + i * 0.4, -0.4, 0.9 - i * 0.24, 0.04, 0.04);
  } else if (n % 4 === 3) k.orb(polar.belt, 1, 3.1, -0.2, 0.62, 0.62, 0.62);
  k.orb(polar.snow, n % 2 ? 1.3 : -1.3, 0, 0.8, 1.4, 0.24, 0.62);
}

function iceWall(k: Kit, n: number) {
  for (let i = 0; i < 4; i++) {
    const h = 1.9 + 1.3 * Math.abs(Math.sin(n + i * 2.2));
    const tilt = 0.12 * Math.sin(n + i * 3);
    k.box(finish(polar.ice, 'glass'), -1.5 + i, h / 2, -0.1, 1.12, h, 1.9, 0, tilt * 2, tilt);
    k.box(
      polar.roof,
      -1.5 + i - Math.sin(tilt) * h * 0.5,
      h,
      -0.1,
      1.16,
      0.12,
      1.94,
      0,
      tilt * 2,
      tilt,
    );
  }
  k.orb(polar.snow, 0.5, 0, 0.8, 2, 0.3, 0.7);
  for (let i = 0; i < 2; i++) {
    k.drum(polar.hull[i], -1.4 + i * 0.6, 0.42, 1, 0.27, 0.84, 1, 12);
    k.drum(polar.belt, -1.4 + i * 0.6, 0.86, 1, 0.25, 0.04, 1, 12);
  }
}

/** Low drifts and a flagged route, open to the mast behind. */
function drift(k: Kit) {
  ground(k, polar.path, -7);
  k.orb(polar.snow, 0, 0, 0.5, 2.1, 0.34, 0.8);
  for (let i = 0; i < 3; i++)
    k.gem(finish(polar.ice, 'glass'), -0.5 + i * 0.6, 0.2, 0.3, 0.34, 0.7 + (i % 2) * 0.5, 0.3);
  for (const s of sides) {
    k.beam(polar.steel, [s * 1.7, 0, 1.1], [s * 1.7, 1.7, 1.1], 0.04);
    k.box(0x9a5a22, s * 1.7 + 0.22, 1.5, 1.1, 0.44, 0.3, 0.03);
  }
}

/** Ice cliffs all along the coast, and a radio mast with a red light. */
function iceCliffs(k: Kit, i: number) {
  const z = back(i, -14),
    h = 3.3 + (i % 3) * 0.45;
  // One long shelf with a snow field on top, split by dark cracks.
  k.box(0x2f5068, 0, h / 2, z, 8.5, h, 5);
  k.box(0x3b5366, 0, h, z, 8.6, 0.2, 5.1);
  for (let j = 0; j < 3; j++) {
    const x = -2.8 + j * 2.6 + (i % 2) * 0.7;
    k.box(0x3d6480, x, h * 0.42, z + 2.4, 1.3, h * 0.84, 0.9, 0, 0.3 * (j - 1), 0.05);
    k.box(0x1d3345, x + 1, h * 0.5, z + 2.52, 0.12, h, 0.06, 0, 0, 0.08 * (j - 1));
  }
  if (i !== 5) return;
  const x = -2.9,
    near = back(i, -8.2);
  k.box(polar.steel, x, 0.3, near, 2.2, 0.6, 1.8);
  for (const s of sides)
    for (const d of sides)
      k.beam(0x7a3a34, [x + s * 0.8, 0.5, near + d * 0.6], [x + s * 0.08, 7.6, near], 0.08);
  for (let j = 0; j < 6; j++) {
    const w = 0.74 - j * 0.115,
      y = 1.2 + j;
    k.box(0x7c878f, x, y, near + w * 0.7, w * 2, 0.07, 0.06);
    k.beam(0x7a3a34, [x - w, y, near + w * 0.7], [x + w - 0.1, y + 1, near + w * 0.6], 0.045);
  }
  k.drum(polar.belt, x + 0.5, 4.1, near + 0.5, 0.6, 0.2, 0.5, 12, face);
  k.bud(0xe0483c, x, 7.8, near, 0.2, true);
}

/** A steel hangar frame with hazard bands up both legs. */
function hangar(k: Kit) {
  lane(k, polar.path, 0x38495a, 0x34475a);
  for (const s of sides) {
    k.box(polar.steel, s * 1.62, 1.45, 0, 0.56, 2.9, 0.9);
    for (let i = 0; i < 6; i++)
      k.box(i % 2 ? ink : 0xa87a24, s * 1.62, 0.3 + i * 0.36, 0.47, 0.5, 0.36, 0.05, 0, 0, 0);
    k.beam(polar.steel, [s * 1.9, 2.8, 0.2], [0, 3.8, 0.2], 0.13);
    k.box(finish(polar.hull[1], 'steel'), s * 1, 3.42, -0.1, 2.24, 0.1, 1.5, 0, 0, s * -0.485);
    k.beam(polar.steel, [s * 0.9, 2.76, 0.3], [s * 0.5, 3.5, 0.3], 0.07);
    k.beam(polar.steel, [0, 3.7, 0.3], [s * 0.9, 2.76, 0.3], 0.07);
    k.box(ink, s * 1.62, 2.62, 0.6, 0.44, 0.32, 0.3);
    k.box(0xffc98a, s * 1.62, 2.6, 0.77, 0.34, 0.2, 0.03, 0, 0, 0, true);
    k.orb(polar.snow, s * 1.8, 0, 0.5, 0.5, 0.3, 0.44);
  }
  k.box(polar.steel, 0, 2.76, 0.2, 3.7, 0.16, 0.3);
}

export const europeStreets: Record<string, Street> = {
  paris: {
    house: haussmann,
    rise: [3.05, 0.25],
    arch: metro,
    far: eiffel,
    air: { haze: 0x1e222b, sky: ['#0d1119', '#1c2330', '#3d3a38'] },
  },
  rome: {
    house: arcade,
    rise: [3.6, 0.5],
    arch: triumph,
    far: colosseum,
    air: { haze: 0x2a1c1e, sky: ['#120c14', '#2c1a20', '#50301f'] },
  },
  london: {
    house: terrace,
    rise: [3.15, 0.3],
    arch: bridgeGate,
    far: westminster,
    air: { haze: 0x1f252e, sky: ['#0d1118', '#1b232d', '#37373a'] },
  },
  venice: {
    house: palazzo,
    rise: [3.55, 0.5],
    arch: footbridge,
    far: salute,
    air: { haze: 0x17303a, sky: ['#0b171f', '#17313b', '#3b4a44'] },
  },
  santorini: {
    house: cubes,
    rise: [2.9, 0.6],
    arch: belfry,
    far: caldera,
    air: { haze: 0x1a2440, sky: ['#0b1124', '#1a2747', '#3b4568'] },
  },
  reykjavik: {
    house: ironHouse,
    rise: [2.3, 0.4],
    arch: whaleRibs,
    far: aurora,
    air: { haze: 0x14302f, sky: ['#0b1a20', '#14433a', '#2b6a52'] },
  },
  berlin: {
    house: concrete,
    rise: [3.4, 0.7],
    arch: portal,
    far: fernsehturm,
    air: { haze: 0x211d27, sky: ['#0e0d14', '#201a26', '#43242c'] },
  },
  cairo: {
    house: mudBrick,
    rise: [3.3, 0.5],
    arch: stripedGate,
    far: pyramids,
    air: { haze: 0x2b231d, sky: ['#120f12', '#2c2320', '#57412a'] },
  },
  antarctica: {
    house: cabin,
    rise: [3, 0],
    arch: hangar,
    far: iceCliffs,
    air: { haze: 0x1b2c3b, sky: ['#0b131d', '#1a2d3f', '#3d5468'] },
  },
};
