import { type Kit, type Paint, finish, ink, shade, sides, teak } from '../arcade-kit/scenery-kit';
import type { Side, Street } from './street-kit';

// Nine streets of the wider world. Each building is two or three strong shapes in a few dark
// tones, with one or two lights, so the square in front of it stays the loudest thing on screen.

const front = 1.2,
  face = Math.PI / 2;
type At = [x: number, y: number];

/** A straight piece facing the square, from one point to another. */
function strip(
  k: Kit,
  c: Paint,
  a: At,
  b: At,
  z: number,
  thick: number,
  deep = thick,
  lit = false,
) {
  const x = b[0] - a[0],
    y = b[1] - a[1];
  const long = Math.hypot(x, y) + thick * 0.4;
  k.box(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, long, thick, deep, 0, 0, Math.atan2(y, x), lit);
}

/** Straight pieces through a list of points: arches, neon shapes and strings. */
function line(k: Kit, c: Paint, at: At[], z: number, thick: number, deep = thick, lit = false) {
  for (let i = 1; i < at.length; i++) strip(k, c, at[i - 1], at[i], z, thick, deep, lit);
}

/** A whole arch from its right half, listed from the foot up to the middle. */
const arched = (half: At[]): At[] => [
  ...half.map(([x, y]): At => [-x, y]),
  ...half.slice(0, -1).reverse(),
];

/** A round plate facing the square. */
function disc(
  k: Kit,
  c: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  deep = 0.08,
  lit = false,
) {
  k.drum(c, x, y, z, r, deep, 1, 12, face, 0, 0, lit);
}

/** A framed window or door. Without a light it stays dark. */
function pane(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: Paint,
  light = 0,
  z = front,
) {
  k.box(frame, x, y, z + 0.02, w + 0.16, h + 0.16, 0.1);
  k.box(light || ink, x, y, z + 0.08, w, h, 0.03, 0, 0, 0, light > 0);
}

/** A flat, dark roof behind a low parapet. */
function roof(k: Kit, tone: Paint, edge: Paint, high: number, deep = 2.4, z = 0) {
  k.box(tone, 0, high, z, 3.96, 0.08, deep);
  k.box(edge, 0, high + 0.12, z + deep / 2 - 0.08, 3.98, 0.32, 0.18);
  for (const s of sides) k.box(edge, s * 1.9, high + 0.1, z - 0.08, 0.16, 0.26, deep - 0.18);
}

/** Dark ground under a gate, so nothing walks in out of thin air. */
function threshold(k: Kit, c: Paint) {
  k.box(c, 0, -0.13, -1.9, 3.7, 0.2, 5.4);
}

/** A tower far away, with a few lit rooms near the top. */
function tower(
  k: Kit,
  tone: Paint,
  light: number,
  x: number,
  z: number,
  high: number,
  wide: number,
) {
  k.box(tone, x, high / 2, z, wide, high, wide);
  for (let i = 0; i < 3; i++)
    k.box(
      light,
      x + ((i % 2) - 0.5) * wide * 0.4,
      high - 0.5 - i * 0.7,
      z + wide / 2 + 0.03,
      wide * 0.18,
      0.2,
      0.03,
      0,
      0,
      0,
      true,
    );
}

/**
 * Far shapes are placed at mixed depths. This stands them on one low, dark strip of land instead,
 * so nothing floats, and gives back the depth of that strip.
 */
function land(k: Kit, c: Paint, i: number) {
  const z = ((i * 7) % 5) * 2;
  k.box(c, 0, 0.3, z + 1.6, 8.6, 0.9, 2.4);
  return z;
}

// Dubai Mall: polished slate, brass and glass.

const slateBlue = finish(0x2c4258, 'marble'),
  nightBlue = 0x182a3d,
  bronze = finish(0x8d5c2f, 'brass'),
  water = 0x22687c;

/** A two-storey boutique under a glass barrel roof. */
function boutique(k: Kit, n: number, high: number) {
  k.box(slateBlue, 0, 1.05, 0, 3.98, 2.1, 2.4);
  k.box(slateBlue, 0, high / 2 + 1, -0.25, 3.98, high - 2, 1.9);
  k.box(nightBlue, 0, 1.02, front + 0.01, 3.5, 1.7, 0.05);
  if (n % 4 === 2) escalator(k);
  else display(k, n);
  for (const s of sides) k.box(bronze, s * 1.88, 1.02, front + 0.06, 0.16, 2.04, 0.18);
  // The gallery and its glass rail.
  k.box(finish(0x223548, 'marble'), 0, 2.12, 0.95, 4, 0.16, 1.4);
  k.box(finish(0x35697c, 'glass'), 0, 2.42, 1.58, 3.9, 0.46, 0.05);
  k.box(bronze, 0, 2.67, 1.58, 3.98, 0.06, 0.1);
  screen(k, n, (high + 2.3) / 2);
  roof(k, 0x1d2f42, slateBlue, high, 1.9, -0.25);
  // The barrel roof, with three brass ribs.
  k.drum(finish(0x2a5a6e, 'glass'), 0, high, -0.3, 0.74, 3.5, 1, 12, 0, 0, face);
  for (let i = -1; i <= 1; i++) k.drum(bronze, i * 1.7, high, -0.3, 0.79, 0.09, 1, 12, 0, 0, face);
}

/** Two figures in evening dress, or one great jewel, against a soft light. */
function display(k: Kit, n: number) {
  k.box(water, 0, 1.05, front + 0.05, 3.1, 1.3, 0.03, 0, 0, 0, true);
  if (n % 2) {
    k.box(bronze, 0, 0.42, front + 0.2, 0.7, 0.5, 0.3);
    k.gem([0xb8436a, 0xc99a4e][(n >> 1) % 2], 0, 1.08, front + 0.22, 0.34, 0.42, 0.2);
    return;
  }
  for (const s of sides) {
    const c = s > 0 ? 0x8e2f4a : 0x23405a;
    k.drum(c, s * 0.8, 0.62, front + 0.18, 0.26, 0.85, 0.35, 8);
    k.drum(c, s * 0.8, 1.2, front + 0.18, 0.1, 0.36, 1.6, 8);
    k.bud(0xb99a78, s * 0.8, 1.52, front + 0.18, 0.12);
  }
}

/** Moving stairs behind a glass side, rising to the gallery. */
function escalator(k: Kit) {
  k.box(0x122030, 0, 1.02, front + 0.05, 3.4, 1.6, 0.04);
  for (let i = 0; i < 8; i++)
    k.box(0x55687b, -1.4 + i * 0.37, 0.24 + i * 0.2, front + 0.2, 0.37, 0.12, 0.32);
  strip(k, finish(0x3d7a8e, 'glass'), [-1.5, 0.52], [1.5, 2.02], front + 0.38, 0.4, 0.04);
  strip(k, 0x4bc6d8, [-1.5, 0.76], [1.5, 2.26], front + 0.38, 0.06, 0.08, true);
}

/** The pattern upstairs: three brass stars, a row of triangles, or three pointed windows. */
function screen(k: Kit, n: number, y: number) {
  k.box(nightBlue, 0, y, 0.72, 3.5, 1.3, 0.05);
  if (n % 3 === 0)
    for (let i = -1; i <= 1; i++) {
      for (const turn of [0, face / 2])
        k.box(bronze, i * 1.12, y, 0.77, 0.62, 0.62, 0.06, 0, 0, turn);
      k.gem(0x4bc6d8, i * 1.12, y, 0.82, 0.13, 0.13, 0.05, true);
    }
  else if (n % 3 === 1)
    for (let i = 0; i < 5; i++) {
      const lit = i === n % 5;
      const c = lit ? 0x2a8096 : [0x274a68, 0x33406c][i % 2];
      k.drum(c, (i - 2) * 0.62, y, 0.78, 0.58, 0.05, 1, 3, face, i % 2 ? 0 : Math.PI, 0, lit);
    }
  else
    for (let i = -1; i <= 1; i++) {
      const lit = i === (n % 2 ? 0 : -1),
        c = lit ? 0xc98a48 : 0x31566a;
      k.box(c, i * 1.12, y - 0.12, 0.77, 0.62, 0.8, 0.04, 0, 0, 0, lit);
      k.box(c, i * 1.12, y + 0.28, 0.77, 0.44, 0.44, 0.04, 0, 0, face / 2, lit);
    }
}

/** A polished portal that rises to one point, lined with blue light. */
function portal(k: Kit) {
  threshold(k, nightBlue);
  const outer = arched([
    [1.78, 0],
    [1.74, 2.3],
    [1.2, 3.5],
    [0, 4.75],
  ]);
  const inner = arched([
    [1.45, 0],
    [1.43, 2.3],
    [0.98, 3.2],
    [0, 4.2],
  ]);
  line(k, slateBlue, outer, 0, 0.5, 1.7);
  line(k, bronze, outer, 0.88, 0.16, 0.12);
  line(k, 0x37a9dc, inner, 0.82, 0.07, 0.1, true);
  k.gem(0x37a9dc, 0, 5.15, 0, 0.12, 0.32, 0.12, true);
}

/** One needle of a tower among plain ones, and a sail-shaped hotel. */
function dubaiFar(k: Kit, i: number) {
  const z = land(k, 0x1a2d40, i);
  if (i === 4) {
    for (let j = 0; j < 5; j++) k.drum(0x35566f, 0, 0.6 + j * 0.85, z, 1 - j * 0.2, 0.9, 0.84, 6);
    k.drum(0x4a708a, 0, 5, z, 0.1, 1.4, 0.1, 6);
  } else if (i === 2) k.gem(0x35566f, 0, 0.8, z, 1.3, 3.2, 0.6);
  else {
    tower(k, 0x26405a, 0x4a8296, -1.8, z, 2.2 + (i % 3) * 0.7, 1.4);
    tower(k, 0x203750, 0x4a8296, 1.6, z, 1.7 + ((i * 2) % 3) * 0.7, 2);
  }
}

// Ocean Drive: rounded deco hotels on two sides and the beach on the third.

const deco = [0x7d4a66, 0x35666e, 0x86694a],
  trim = 0xa38a80,
  tubes = [0xe0487f, 0x2fb8b0, 0xd9853a],
  dusk = 0x2c2340;

/** A palm with a slim, leaning trunk. */
function tallPalm(k: Kit, x: number, z: number, high: number, lean = 0.3) {
  k.beam(0x5c3a34, [x, 0, z], [x + lean * 0.4, high * 0.55, z], 0.1);
  k.beam(0x5c3a34, [x + lean * 0.4, high * 0.5, z], [x + lean, high, z], 0.08);
  for (let i = 0; i < 9; i++)
    k.petal(i % 2 ? 0x2f7a56 : 0x1f5c4a, x + lean, high - 0.05, z, 0.42, 0.34, 1.25, i * 0.7);
}

/** A hotel with round corners, two eyebrow ledges and a fin that carries one neon line. */
function hotel(k: Kit, n: number, high: number) {
  const wall = deco[n % 3],
    tube = tubes[n % 3];
  k.box(wall, 0, high / 2, -0.2, 3.96, high, 2);
  k.box(wall, 0, high / 2, 1, 2.8, high, 0.4);
  for (const s of sides) k.drum(wall, s * 1.4, high / 2, 0.64, 0.56, high, 1, 14);
  // Ledges that wrap the corners like a brim.
  for (const y of [1.95, 3.15]) {
    k.box(trim, 0, y, 0.98, 2.8, 0.1, 0.76);
    for (const s of sides) k.drum(trim, s * 1.4, y, 0.66, 0.7, 0.1, 1, 14);
  }
  for (const s of sides) {
    k.drum(finish(ink, 'glass'), s * 1.42, 2.58, 0.66, 0.575, 0.62, 1, 14);
    pane(k, s * 0.78, 2.56, 0.5, 0.62, trim, s === (n % 2 ? 1 : -1) ? 0xc98a56 : 0);
  }
  // The porch, with one lit door.
  k.box(shade, 0, 0.92, front + 0.01, 2.5, 1.6, 0.05);
  k.box(0xc98a56, 0, 0.78, front + 0.04, 0.8, 1.3, 0.03, 0, 0, 0, true);
  for (const s of sides) k.box(trim, s * 1.2, 0.22, front + 0.42, 1.1, 0.42, 0.16);
  // Rounded roof and the stepped fin.
  k.box(dusk, 0, high + 0.02, 0.05, 3.9, 0.08, 1.9);
  k.box(trim, 0, high + 0.12, 1.12, 2.8, 0.2, 0.16);
  k.box(wall, 0, high / 2 + 1.5, 1.2, 0.76, high - 2, 0.3);
  k.box(trim, 0, high / 2 + 1.6, 1.32, 0.34, high - 1.9, 0.22);
  k.box(tube, 0, high / 2 + 1.5, 1.45, 0.07, high - 2.2, 0.04, 0, 0, 0, true);
  if (n % 2) tallPalm(k, 1.75, front + 0.36, 3.5, -0.35);
}

/** The beach: a low sea wall, a strip of sand, the surf, and something standing in the sand. */
function beach(k: Kit, n: number) {
  k.box(0x6e5548, 0, -0.1, -0.35, 4.06, 0.26, 3);
  k.box(0x46383e, 0, -0.14, -2.2, 4.06, 0.22, 0.8);
  k.box(0x6f9a9c, 0, -0.1, -2.7 - 0.16 * (n % 2), 4.06, 0.08, 0.2);
  k.box(0x3f6f7a, 0, -0.14, -3.9 + 0.3 * (n % 2), 3.2, 0.06, 0.14);
  k.box(0x5a3f52, 0, 0.24, 1.1, 4.06, 0.48, 0.3);
  k.box(0x75606a, 0, 0.51, 1.1, 4.06, 0.08, 0.4);
  if (n % 4 === 1) hut(k);
  else {
    tallPalm(k, n % 2 ? -1.1 : 1.2, 0.5, 3.4 - (n % 3) * 0.4, n % 2 ? 0.4 : -0.4);
    parasol(k, n % 2 ? 0.8 : -0.9, -0.8, deco[(n + 1) % 3]);
  }
}

/** The lifeguard hut, on stilts and facing the street. */
function hut(k: Kit) {
  for (const s of sides)
    for (const t of sides)
      k.beam(trim, [s * 1, 0, t * 0.7 - 0.7], [s * 0.8, 1, t * 0.5 - 0.7], 0.07);
  k.box(0x35666e, 0, 1.05, -0.7, 2.5, 0.16, 1.9);
  k.box(finish(0x8a4562, 'timber'), 0, 1.68, -0.8, 1.9, 1.15, 1.3);
  k.box(0xc98a56, 0.3, 1.72, -0.13, 0.7, 0.5, 0.04, 0, 0, 0, true);
  k.box(finish(0x35666e, 'shingle'), 0, 2.36, -0.45, 2.5, 0.1, 1.1, 0.3);
  k.box(finish(0x2b5560, 'shingle'), 0, 2.36, -1.3, 2.5, 0.1, 0.9, -0.36);
}

function parasol(k: Kit, x: number, z: number, c: Paint) {
  k.drum(trim, x, 0.7, z, 0.05, 1.4, 1, 6);
  k.drum(c, x, 1.4, z, 0.95, 0.42, 0.05, 8);
  k.box(trim, x + 1, 0.18, z, 0.5, 0.14, 1.3);
}

/** Two round pylons, a stepped crown and three neon stripes. */
function decoArch(k: Kit) {
  threshold(k, dusk);
  for (const s of sides) {
    k.drum(0x35666e, s * 1.66, 1.75, 0.2, 0.4, 3.5, 1, 14);
    k.box(0x35666e, s * 1.66, 1.75, -0.4, 0.7, 3.5, 1);
    k.drum(trim, s * 1.66, 3.5, 0.2, 0.46, 0.12, 1, 14);
    k.box(0xe0487f, s * 1.66, 1.6, 0.61, 0.07, 2.2, 0.04, 0, 0, 0, true);
  }
  k.box(0x7d4a66, 0, 3.05, 0, 3.4, 0.8, 1.2);
  k.box(0x7d4a66, 0, 3.7, 0, 2.2, 0.6, 1.1);
  k.box(0x35666e, 0, 4.2, 0, 1.1, 0.6, 1);
  for (let i = 0; i < 3; i++)
    k.box(tubes[i], 0, 2.82 + i * 0.22, 0.62, 2.9 - i * 0.3, 0.06, 0.05, 0, 0, 0, true);
}

/** Low hotels and palms along the shore. */
function miamiFar(k: Kit, i: number) {
  const z = land(k, 0x2a1f3a, i),
    high = 2 + (i % 3) * 0.7;
  k.box(0x3c2a4c, -1, high / 2, z, 3.6, high, 1.8);
  k.box(0x3c2a4c, -1, high / 2 + 0.6, z, 0.9, high, 1.4);
  k.box(tubes[i % 3], -1, high, z + 0.92, 3.6, 0.07, 0.04, 0, 0, 0, true);
  tallPalm(k, 2.6, z + 0.6, 3 + (i % 2) * 0.8, i % 2 ? 0.5 : -0.4);
}

// Carnival Parade: homes stacked up the hill, and stands for the crowd.

const hill = [0x9c4c3c, 0x2f7674, 0xa47634, 0x6c447c],
  slab = 0x283644,
  earth = 0x1f3329,
  feathers = [0xb03a5c, 0xc58a2e, 0x2f8f6a, 0x2f6f9a];

/** One painted home with a flat slab roof, a door and a window. */
function home(
  k: Kit,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  lit: boolean,
) {
  k.box(c, x, y + h / 2, z - 0.8, w, h, 1.6);
  k.box(slab, x, y + h, z - 0.75, w + 0.24, 0.12, 1.84);
  k.box(shade, x - w * 0.24, y + h * 0.4, z + 0.02, 0.5, h * 0.8, 0.06);
  pane(k, x + w * 0.2, y + h * 0.56, 0.6, 0.5, slab, lit ? 0xc98a48 : 0, z - 0.02);
}

/** Three homes up the hillside, each set back from the one below, with stairs beside them. */
function hillside(k: Kit, n: number, high: number) {
  if (n % 4 === 2) return stand(k);
  const s = n % 2 ? 1 : -1;
  k.box(earth, 0, 0.8, -0.6, 3.98, 1.6, 1.2);
  k.box(earth, 0, 1.5, -0.95, 3.98, 3, 0.5);
  home(k, hill[n % 4], -s * 0.42, 0, 1.2, 3.1, 1.6, true);
  home(k, hill[(n + 1) % 4], s * 0.5, 1.66, 0.5, 2.7, 1.35, false);
  home(k, hill[(n + 3) % 4], -s * 0.5, 3.07, -0.1, 2.3, high - 3, n % 3 === 0);
  for (let i = 0; i < 6; i++)
    k.box(0x4d4a48, s * 1.62, 0.14 + i * 0.27, 1.05 - i * 0.24, 0.7, 0.28, 0.26);
  k.drum(0x2f5f86, s * 1.2, high - 0.7, -0.75, 0.36, 0.55, 0.9, 10);
  bunting(k, 2.15, 1.5);
}

/** Seven pennants on a slack string. */
function bunting(k: Kit, y: number, z: number) {
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.56,
      drop = 0.3 - 0.033 * (i - 3) ** 2;
    k.drum(feathers[i % 4], x, y - drop, z, 0.2, 0.03, 1, 3, face, 0);
  }
}

/** Parade stands: five rows of seats under a striped roof, with tall feather banners. */
function stand(k: Kit) {
  for (let i = 0; i < 5; i++) {
    k.box(slab, 0, 0.22 + i * 0.22, 0.85 - i * 0.45, 3.96, 0.44 + i * 0.44, 0.45);
    k.box(hill[1 + (i % 2)], 0, 0.5 + i * 0.44, 0.8 - i * 0.45, 3.5, 0.1, 0.26);
  }
  k.box(0x573760, 0, 0.42, front + 0.04, 3.98, 0.84, 0.14);
  for (const s of sides) k.box(slab, s * 1.85, 1.9, -1.05, 0.14, 3.8, 0.2);
  for (let i = 0; i < 4; i++)
    k.box(i % 2 ? 0x573760 : 0x86602c, -1.5 + i, 3.7, -0.35, 1, 0.1, 1.8, 0.18);
  for (const s of sides) feather(k, feathers[s > 0 ? 0 : 2], s * 1.7, 2.2, front + 0.15, 1.15);
}

/** A tall plume with a paler spine. */
function feather(k: Kit, c: Paint, x: number, y: number, z: number, half: number, tilt = 0) {
  k.gem(c, x, y, z, half * 0.26, half, 0.09, false, tilt);
  const dx = Math.sin(tilt) * half * 0.8,
    dy = Math.cos(tilt) * half * 0.8;
  strip(k, 0x94835c, [x + dx, y - dy], [x - dx, y + dy], z + 0.07, 0.04, 0.05);
}

/** A crown of giant feathers over a gold mask. */
function plume(k: Kit) {
  threshold(k, earth);
  for (const s of sides) {
    k.drum(0x573760, s * 1.66, 1.4, 0, 0.36, 2.8, 0.85, 10);
    for (const y of [0.3, 1.4, 2.6]) k.drum(bronze, s * 1.66, y, 0, 0.42, 0.16, 1, 10);
  }
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.32;
    feather(
      k,
      feathers[(i + 8) % 4],
      Math.sin(a) * 1.75,
      2.75 + Math.cos(a) * 1.4,
      -0.15,
      1.05,
      -a,
    );
  }
  line(
    k,
    bronze,
    arched([
      [1.7, 2.7],
      [1.1, 3.15],
      [0, 3.35],
    ]),
    0.1,
    0.5,
    0.6,
  );
  for (const s of sides) k.gem(0x2fa88a, s * 0.55, 3.25, 0.45, 0.3, 0.13, 0.06, true, s * 0.3);
  k.gem(0xd9853a, 0, 3.55, 0.45, 0.16, 0.24, 0.1, true);
}

/** Steep, rounded mountains, two of them joined by the cable car. */
function rioFar(k: Kit, i: number) {
  const z = land(k, 0x152a28, i),
    high = [2.6, 3.4, 4.4, 3, 5, 3.4, 2.8, 4.2, 3][i];
  k.orb(0x1f3d3c, 0, 0, z, 2.4 + (i % 3) * 0.4, high, 2);
  k.orb(0x1a3434, 3.6, 0, z, 2.6, high * 0.5, 1.6);
  if (i !== 4) return;
  k.beam(0x5a7470, [0, 5, z], [-8.4, 3, z], 0.035);
  k.box(0xb98a48, -3.8, 3.8, z, 0.55, 0.4, 0.4, 0, 0, 0, true);
}

// Times Square: brownstones between dark towers that carry the signs.

const brick = finish(0x5b3830, 'tile'),
  iron = 0x2a303c,
  rust = 0x3e3b48,
  tar = 0x23252e,
  concrete = finish(0x3b4152, 'limestone');

/** A brownstone with a stoop, a fire escape and a heavy cornice. */
function brownstone(k: Kit, n: number, high: number) {
  k.box(n % 2 ? brick : finish(0x4b3c3c, 'tile'), 0, high / 2, 0, 3.98, high, 2.4);
  for (let i = 0; i < 4; i++) k.box(0x5e4a42, -1.1, 0.12 + i * 0.16, 1.95 - i * 0.2, 1, 0.24, 0.24);
  pane(k, -1.1, 1.32, 0.6, 1.2, iron, 0xb87a40);
  for (const [i, x] of [-1.2, 0, 1.2].entries())
    for (const y of [2.6, 3.7]) {
      if (y > high - 0.6) continue;
      pane(k, x, y, 0.56, 0.72, 0x6d5648, (n + i + y) % 4 < 1 ? 0xb87a40 : 0);
    }
  pane(k, 0.75, 1.15, 1.3, 0.8, 0x6d5648);
  // The fire escape: two open landings joined by a slanting ladder.
  for (const y of [2.12, 3.24]) {
    k.box(finish(rust, 'grille'), 0.6, y, 1.5, 2.1, 0.06, 0.5);
    k.box(rust, 0.6, y + 0.4, 1.74, 2.1, 0.05, 0.05);
    for (const s of sides) k.box(rust, 0.6 + s * 1.02, y + 0.2, 1.74, 0.05, 0.4, 0.05);
  }
  strip(k, rust, [-0.2, 2.15], [1.2, 3.24], 1.6, 0.08, 0.26);
  k.box(iron, 0, high - 0.08, 1.3, 4.04, 0.32, 0.4);
  roof(k, tar, 0x3a3034, high);
  if (n % 2) waterTower(k, 0.7, high);
}

/** The round timber tank every old roof carries. */
function waterTower(k: Kit, x: number, y: number) {
  for (const s of sides)
    for (const t of sides) k.box(iron, x + s * 0.34, y + 0.35, t * 0.34 - 0.2, 0.08, 0.7, 0.08);
  k.drum(finish(0x573a2c, 'timber'), x, y + 1.15, -0.2, 0.58, 0.95, 0.94, 10);
  k.drum(iron, x, y + 1.85, -0.2, 0.68, 0.46, 0, 10);
}

/** A dark tower over a lit shop, with one tall sign and a wide one on the roof. */
function signTower(k: Kit, n: number, high: number) {
  k.box(concrete, 0, high / 2, 0, 3.98, high, 2.4);
  k.box(shade, 0, 0.86, front + 0.02, 3.4, 1.4, 0.06);
  k.box(0xb87a40, 0, 0.8, front + 0.06, 2.9, 0.9, 0.03, 0, 0, 0, true);
  for (const x of [-0.75, 0.75]) k.box(shade, x, 0.8, front + 0.1, 0.12, 1, 0.05);
  k.box(iron, 0, 1.72, 1.5, 4, 0.26, 0.7);
  roof(k, tar, 0x2f3444, high);
  board(k, 0, 2.95, 1.35, 3.3, 1.7, n);
  if (n % 3 === 1) {
    for (const s of sides) k.box(iron, s * 1.1, high + 0.5, 0.3, 0.1, 1, 0.1);
    board(k, 0, high + 1.05, 0.4, 3, 1.1, n + 2);
  } else k.box(0x343a4a, -0.9, high + 0.35, -0.3, 1.3, 0.7, 1);
}

/** A sign of three or four plain colours. No words. */
function board(k: Kit, x: number, y: number, z: number, w: number, h: number, n: number) {
  const [a, b, c] = [
    [0x8c2f46, 0x1f4268, 0xa8702e],
    [0x1f4268, 0x246a68, 0x8c2f46],
    [0x97522a, 0x4a3066, 0x246a68],
  ][n % 3];
  k.box(iron, x, y, z, w, h, 0.2);
  const glow = z + 0.12,
    deep = 0.03;
  if (n % 2) {
    k.box(a, x - w * 0.24, y, glow, w * 0.44, h * 0.84, deep, 0, 0, 0, true);
    k.box(b, x + w * 0.23, y + h * 0.22, glow, w * 0.42, h * 0.38, deep, 0, 0, 0, true);
    k.box(c, x + w * 0.23, y - h * 0.22, glow, w * 0.42, h * 0.38, deep, 0, 0, 0, true);
  } else {
    k.box(b, x, y, glow, w * 0.92, h * 0.84, deep, 0, 0, 0, true);
    disc(k, a, x - w * 0.18, y, glow + 0.03, h * 0.34, 0.03, true);
    strip(
      k,
      c,
      [x + w * 0.08, y - h * 0.3],
      [x + w * 0.38, y + h * 0.3],
      glow + 0.03,
      0.16,
      0.03,
      true,
    );
  }
}

function manhattanHouse(k: Kit, n: number, high: number, side: Side) {
  if (n % 2) brownstone(k, n, high);
  else signTower(k, n / 2, side === 'north' ? high : high + 0.7);
}

/** The elevated railway: steel legs, a deep plate girder and the track on top. */
function elevated(k: Kit) {
  const steel = finish(0x2f4a4a, 'steel');
  threshold(k, tar);
  for (const s of sides) {
    for (const z of [-0.7, 0.6]) {
      k.box(steel, s * 1.64, 1.4, z, 0.34, 2.8, 0.34);
      k.box(steel, s * 1.64, 0.12, z, 0.56, 0.24, 0.56);
      strip(k, steel, [s * 1.6, 2.1], [s * 0.95, 2.75], z, 0.16, 0.2);
    }
    k.beam(0x26393a, [s * 1.64, 0.4, -0.7], [s * 1.64, 2.6, 0.6], 0.06);
    k.beam(0x26393a, [s * 1.64, 2.6, -0.7], [s * 1.64, 0.4, 0.6], 0.06);
  }
  for (const z of [-0.7, 0.6]) {
    k.box(steel, 0, 3.08, z, 4.1, 0.6, 0.16);
    for (const y of [2.8, 3.38]) k.box(0x26393a, 0, y, z, 4.1, 0.1, 0.34);
    for (let i = -3; i <= 3; i++) k.box(0x26393a, i * 0.6, 3.08, z + 0.1, 0.07, 0.56, 0.08);
  }
  k.box(tar, 0, 3.38, 0, 4.1, 0.06, 1.5);
  for (let i = -4; i <= 4; i++) k.box(0x3c2f2a, i * 0.47, 3.48, 0, 0.24, 0.12, 2);
  for (const z of [-0.45, 0.35]) k.box(0x66707a, 0, 3.6, z, 4.1, 0.1, 0.1);
  for (const s of sides) k.bud(0xc98a3a, s * 1.64, 2.5, 0.84, 0.13, true);
}

/** Stepped towers, one of them with a spire. */
function manhattanFar(k: Kit, i: number) {
  const z = land(k, 0x1d2130, i),
    high = 2.2 + ((i * 5) % 4) * 0.6;
  tower(k, 0x2b3044, 0xa8804a, -1.2, z, high, 2.6);
  k.box(0x2b3044, -1.2, high + 0.4, z, 1.7, 0.8, 1.7);
  if (i % 4 === 0) {
    k.box(0x343a50, -1.2, high + 1.1, z, 0.9, 0.7, 0.9);
    k.drum(0x4a5168, -1.2, high + 2, z, 0.18, 1.3, 0.1, 6);
  }
  tower(k, 0x232838, 0xa8804a, 2.2, z, high * 0.75, 2.2);
}

// Opera House: verandas and warehouses, with ferries tied up along the west side.

const sandstone = finish(0x6e5a4c, 'limestone'),
  tin = finish(0x2c3a47, 'steel'),
  timber = finish(0x4a3a38, 'timber'),
  navy = 0x1c2d42;

/** A pitched tin roof, with the slope toward the square. */
function pitched(k: Kit, c: Paint, high: number) {
  k.box(c, 0, high + 0.32, 0.6, 4, 0.1, 1.5, 0.46);
  k.box(c, 0, high + 0.32, -0.7, 4, 0.1, 1.5, -0.46);
  k.box(0x4c5c69, 0, high + 0.66, -0.05, 4, 0.1, 0.2);
}

/** A two-storey terrace with an iron-lace veranda. */
function terrace(k: Kit, n: number, high: number) {
  const lace = finish(0x7f8b8c, 'grille');
  k.box(finish([0x6e4a48, 0x35565c][n % 2], 'limestone'), 0, high / 2, -0.15, 3.98, high, 2.1);
  pane(k, -0.95, 0.95, 0.66, 1.5, 0x8a7a68, 0xb87a48, 0.9);
  pane(k, 0.85, 1.02, 1.1, 0.95, 0x8a7a68, 0, 0.9);
  for (const s of sides)
    pane(k, s * 0.9, 2.95, 0.66, 1.1, 0x8a7a68, n % 3 === (s + 1) / 2 ? 0xb87a48 : 0, 0.9);
  k.box(timber, 0, 2.06, 1.4, 4, 0.14, 1.1);
  k.box(lace, 0, 2.42, 1.92, 3.9, 0.5, 0.05);
  k.box(lace, 0, 1.84, 1.92, 3.9, 0.26, 0.05);
  k.box(lace, 0, 3.42, 1.92, 3.9, 0.26, 0.05);
  for (const x of [-1.92, 0, 1.92]) k.box(navy, x, 1.75, 1.92, 0.1, 3.5, 0.1);
  k.box(tin, 0, 3.66, 1.45, 4, 0.08, 1.15, 0.24);
  pitched(k, tin, high);
  k.box(0x5b3f38, 1.5, high + 0.7, -0.7, 0.5, 1, 0.5);
}

/** A wool store with a gable, a great door and a hoist. */
function warehouse(k: Kit, n: number, high: number) {
  const wall = finish(n % 2 ? 0x5a3c34 : 0x6a5645, 'tile');
  k.box(wall, 0, high / 2 - 0.2, 0, 3.98, high - 0.4, 2.4);
  k.gem(wall, 0, high - 0.45, 0.9, 1.99, 1.2, 0.34);
  for (const s of sides) k.box(tin, s * 1.02, high + 0.16, -0.05, 2.36, 0.12, 2.6, 0, 0, -s * 0.54);
  pane(k, 0, 0.95, 1.7, 1.7, timber);
  for (const s of sides)
    strip(k, timber, [s * 0.75, 0.2], [s * 0.08, 1.7], front + 0.12, 0.12, 0.06);
  for (const s of sides) pane(k, s * 1.1, 2.75, 0.6, 0.8, 0x7a6552, s < 0 ? 0xb87a48 : 0);
  // The hoist over the loading door.
  k.box(timber, 0, high - 0.2, 1.8, 0.2, 0.2, 1.3);
  k.box(navy, 0, 3.2, 2.2, 0.05, 1.2, 0.05);
  k.box(finish(0x7a5a38, 'timber'), 0, 2.45, 2.2, 0.62, 0.5, 0.5);
}

/** The harbour side: a timber quay, two-deck ferries and small shelters between them. */
function harbour(k: Kit, n: number) {
  k.box(timber, 0, -0.06, 0.75, 4.04, 0.24, 1.3);
  k.box(navy, 0, 0.1, 0.12, 4.04, 0.3, 0.14);
  for (const s of sides) k.drum(0x5a3c34, s * 1.3, 0.32, 0.65, 0.18, 0.55, 1.2, 8);
  if (n % 3 === 0) return ferry(k);
  if (n % 3 === 1) return;
  for (const s of sides) k.box(navy, s * 1.1, 0.9, 0.5, 0.12, 1.8, 0.12);
  k.box(tin, 0, 1.96, 0.95, 3, 0.1, 0.9, 0.32);
  k.box(tin, 0, 1.96, 0.1, 3, 0.1, 0.9, -0.32);
  k.box(0xb87a48, 0, 1.68, 0.5, 1.3, 0.08, 0.3, 0, 0, 0, true);
}

/** A green and cream ferry, longer than one building. */
function ferry(k: Kit) {
  const hull = 0x234f40,
    paint = finish(0x857a66, 'timber'),
    z = -1.35;
  k.box(hull, 0, 0.3, z, 5, 0.9, 2);
  for (const s of sides) k.gem(hull, s * 2.5, 0.3, z, 1.3, 0.46, 1);
  k.box(0x3a3f3c, 0, 0.78, z, 5.6, 0.08, 1.8);
  for (const [y, w] of [
    [1.12, 4.4],
    [1.85, 3.4],
  ]) {
    k.box(paint, 0, y, z, w, 0.6, 1.5);
    k.box(0xb87a48, 0, y + 0.06, z + 0.77, w * 0.86, 0.22, 0.03, 0, 0, 0, true);
    k.box(hull, 0, y + 0.36, z, w + 0.4, 0.12, 1.8);
  }
  k.drum(0x7a3f30, 0.3, 2.55, z, 0.3, 0.7, 0.9, 10);
  k.drum(shade, 0.3, 2.94, z, 0.3, 0.12, 1, 10);
}

function sydneyHouse(k: Kit, n: number, high: number, side: Side) {
  if (side === 'west') harbour(k, n);
  else if (n % 2) terrace(k, n >> 1, high);
  else warehouse(k, n >> 1, high);
}

/** Two tiled shells that lean together, like the sails in the square. */
function sails(k: Kit) {
  threshold(k, navy);
  const big: At[] = [
    [1.72, 0],
    [1.76, 1.3],
    [1.66, 2.4],
    [1.24, 3.4],
    [0.66, 4.15],
    [0, 4.7],
  ];
  const tileA = finish(0x8b9096, 'tile'),
    tileB = finish(0x747c86, 'tile');
  line(k, tileA, arched(big), 0.1, 0.3, 1.5);
  line(k, tileB, arched(big.map(([x, y]): At => [x * 1.03, y * 0.84])), -0.85, 0.3, 0.9);
  line(k, 0x8a6a4a, arched(big), 0.9, 0.12, 0.1);
  for (const s of sides) k.box(sandstone, s * 1.68, 0.2, 0, 0.72, 0.4, 2.2);
  k.box(0xc98a56, 0, 3.86, 0.5, 0.5, 0.06, 0.06, 0, 0, 0, true);
}

/** The arch bridge, drawn once across the middle of the skyline, with low city blocks beside it. */
function sydneyFar(k: Kit, i: number) {
  if (i < 3 || i > 5) {
    const z = land(k, 0x182838, i);
    tower(k, 0x24384f, 0xa87a4a, -1.6, z, 1.6 + (i % 3) * 0.6, 2);
    k.box(0x1f3146, 1.6, 0.8, z, 2.8, 1.6, 1.8);
  }
  if (i !== 4) return;
  const z = 6;
  const at = (n: number, tall: number): At => [n * 1.5, 1.2 + tall * (1 - (n / 7) ** 2)];
  for (let n = -7; n < 7; n++) {
    strip(k, 0x35506a, at(n, 3.4), at(n + 1, 3.4), z, 0.2, 0.5);
    strip(k, 0x35506a, at(n, 2.6), at(n + 1, 2.6), z, 0.14, 0.4);
    strip(k, 0x2c4459, at(n, 0), at(n, 3.4), z, 0.08, 0.2);
  }
  k.box(0x35506a, 0, 1.2, z, 25, 0.24, 1.2);
  for (const s of sides) k.box(0x3b4d60, s * 11, 1.2, z, 1, 3, 1.4);
}

// Day of the Dead: deep plaster fronts, marigolds and candles.

const plaster = [0x7e3150, 0x8a5a26, 0x1f5c5c],
  clay = finish(0x57302a, 'shingle'),
  petals = [0xc96a1c, 0xb8461c, 0xc98a2a],
  mexican = 0x3a2030;

/** A colonial front with an arched door, a curved gable and a clay roof. */
function colonial(k: Kit, n: number, high: number) {
  const wall = finish(plaster[n % 3], 'limestone'),
    edge = 0x8d6d52;
  k.box(wall, 0, high / 2, 0, 3.98, high, 2.4);
  k.box(finish(plaster[n % 3], 'plain'), 0, 0.3, front + 0.04, 4, 0.6, 0.1);
  // The arched door and two shuttered windows.
  k.box(edge, 0, 0.85, front + 0.02, 1.4, 1.7, 0.1);
  disc(k, edge, 0, 1.7, front + 0.02, 0.7, 0.1);
  k.box(finish(teak, 'timber'), 0, 0.85, front + 0.08, 1.05, 1.66, 0.06);
  disc(k, 0xb87430, 0, 1.68, front + 0.06, 0.52, 0.08, true);
  for (const s of sides) pane(k, s * 1.32, 1.3, 0.5, 0.95, edge, 0);
  if (n % 2) {
    // A balcony with one lit window.
    k.box(edge, 0, 2.62, 1.55, 1.9, 0.12, 0.7);
    k.box(finish(0x2a2230, 'grille'), 0, 2.92, 1.86, 1.9, 0.5, 0.05);
    pane(k, 0, 3.12, 0.7, 0.9, edge, 0xb87430);
  } else for (const s of sides) pane(k, s * 0.95, 3, 0.6, 0.8, edge);
  // The gable steps up to a round top.
  k.box(edge, 0, high, 1.16, 4.04, 0.14, 0.4);
  k.box(wall, 0, high + 0.28, 1.05, 2.3, 0.5, 0.24);
  disc(k, wall, 0, high + 0.5, 1.05, 0.66, 0.24);
  k.box(clay, 0, high + 0.06, -0.15, 3.98, 0.12, 2.1, 0.06);
  if (n % 2) papel(k, n);
  else if (n % 4 === 0) ofrenda(k, 1.3);
}

/** Cut-paper flags on a string over the pavement. */
function papel(k: Kit, n: number) {
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.66,
      y = 2.2 + 0.035 * (i - 2.5) ** 2;
    k.box([0x9a3a64, 0x2a7a74, 0xb0702a, 0x5c3a74][(i + n) % 4], x, y, 2, 0.5, 0.4, 0.03);
  }
  k.box(shade, 0, 2.45, 2, 4, 0.03, 0.03);
}

/** A stepped altar of candles and marigolds beside the door. */
function ofrenda(k: Kit, x: number) {
  for (let i = 0; i < 3; i++) {
    k.box(
      finish(0x6a2646, 'brocade'),
      x,
      0.16 + i * 0.2,
      1.75 - i * 0.22,
      1.2 - i * 0.24,
      0.32 + i * 0.3,
      0.3,
    );
    for (const s of sides) {
      const y = 0.32 + i * 0.35;
      k.box(0xa08c70, x + s * (0.42 - i * 0.12), y + 0.14, 1.8 - i * 0.22, 0.09, 0.24, 0.09);
      k.gem(0xe0a050, x + s * (0.42 - i * 0.12), y + 0.34, 1.8 - i * 0.22, 0.05, 0.1, 0.05, true);
    }
  }
}

/** A thick arch of marigolds with a painted skull for its keystone. */
function marigolds(k: Kit) {
  threshold(k, mexican);
  for (const s of sides) k.box(finish(0x7e3150, 'limestone'), s * 1.66, 0.35, 0, 0.8, 0.7, 1.3);
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * Math.PI,
      low = Math.min(i, 22 - i) < 5;
    const x = low ? Math.sign(11 - i) * 1.68 : Math.cos(((i - 5) / 12) * Math.PI) * 1.68,
      y = low ? 0.8 + Math.min(i, 22 - i) * 0.36 : 2.55 + Math.sin(((i - 5) / 12) * Math.PI) * 1.35;
    k.bud(petals[i % 3], x, y, 0.35 + 0.1 * Math.sin(a * 9), 0.4);
    k.bud(petals[(i + 1) % 3], x, y + 0.05, -0.3, 0.42);
  }
  // The skull.
  const bone = 0x9c8c78;
  k.orb(bone, 0, 4.05, 0.62, 0.62, 0.6, 0.42);
  k.box(bone, 0, 3.56, 0.72, 0.62, 0.34, 0.4);
  for (const s of sides) {
    disc(k, 0x4d1c3c, s * 0.25, 4.02, 0.98, 0.17, 0.16);
    k.bud(0xe0a050, s * 0.25, 4.02, 1.06, 0.07, true);
  }
  k.gem(0x4d1c3c, 0, 3.78, 1.02, 0.08, 0.1, 0.05);
  k.gem(0x9a3a64, 0, 4.36, 0.98, 0.14, 0.14, 0.06);
}

/** A volcano between domed churches. */
function mexicoFar(k: Kit, i: number) {
  const z = land(k, 0x2a1830, i),
    high = 1.5 + (i % 3) * 0.5;
  if (i === 4) {
    k.drum(0x3d2740, 0, 2, z - 3, 4.6, 4, 0.2, 12);
    k.drum(0x5e4e62, 0, 3.62, z - 3, 1.7, 0.8, 0.55, 12);
    return;
  }
  k.box(0x45294a, 0, high / 2, z, 2.8, high, 2);
  k.orb(0x4d3052, 0, high, z, 1, 1.1, 1);
  k.box(0x45294a, -2, high * 0.75, z, 0.9, high * 1.5, 0.9);
  k.drum(0x4d3052, -2, high * 1.5 + 0.3, z, 0.62, 0.6, 0.1, 8);
}

// Neon Strip: dark casinos, each with one great neon shape.

const plum = finish(0x40254a, 'lacquer'),
  wine = finish(0x551c34, 'lacquer'),
  midnight = 0x1b1428,
  neons = [0xe0487f, 0x2fb8c4, 0xd98a30];

/** Bulbs along a line. */
function lamps(k: Kit, from: At, to: At, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    k.bud(
      0xd9a050,
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      z,
      0.075,
      true,
    );
  }
}

/** A casino: a hall of slot machines, a bulb-lined canopy and a sign above it. */
function casino(k: Kit, n: number, high: number) {
  const wall = n % 2 ? plum : wine,
    neon = neons[n % 3];
  k.box(wall, 0, high / 2, 0, 3.98, high, 2.4);
  k.box(midnight, 0, 0.88, front + 0.02, 3.5, 1.45, 0.06);
  for (let i = -1; i <= 1; i++) {
    k.box(0x4a2c50, i * 1.1, 0.62, front + 0.12, 0.72, 1.1, 0.2);
    k.box(neons[(i + n + 3) % 3], i * 1.1, 0.86, front + 0.24, 0.48, 0.34, 0.03, 0, 0, 0, true);
  }
  k.box(finish(0x6b4526, 'brass'), 0, 1.86, 1.75, 3.9, 0.36, 1.2);
  k.box(midnight, 0, 2.06, 1.75, 3.7, 0.06, 1.05);
  lamps(k, [-1.85, 1.86], [1.85, 1.86], 2.38, 7);
  // The sign stands on its own dark panel and breaks the roofline.
  const y = high - 0.35;
  k.box(midnight, 0, y, 1.35, 2.6, 2.3, 0.24);
  k.box(finish(0x6b4526, 'brass'), 0, y - 1.18, 1.35, 2.8, 0.1, 0.36);
  k.box(finish(0x6b4526, 'brass'), 0, y + 1.18, 1.35, 2.8, 0.1, 0.36);
  sign(k, n % 4, y, neon);
  roof(k, 0x231a30, wall, high);
}

/** Star, arrow, dice or diamond, drawn in tube light. */
function sign(k: Kit, shape: number, y: number, c: number) {
  const z = 1.52,
    tube = (at: At[], paint = c) =>
      line(
        k,
        paint,
        at.map(([x, up]): At => [x, y + up]),
        z,
        0.09,
        0.05,
        true,
      );
  if (shape === 0) {
    const star: At[] = [];
    for (let i = 0; i <= 10; i++) {
      const r = i % 2 ? 0.4 : 0.95,
        a = (i * Math.PI) / 5;
      star.push([Math.sin(a) * r, Math.cos(a) * r - 0.05]);
    }
    tube(star);
  } else if (shape === 1) {
    tube([
      [-0.95, 0.7],
      [0.3, 0.7],
      [0.3, -0.2],
      [0.7, -0.2],
      [0, -0.95],
      [-0.7, -0.2],
      [-0.3, -0.2],
      [-0.3, 0.3],
      [-0.95, 0.3],
      [-0.95, 0.7],
    ]);
  } else if (shape === 2) {
    for (const s of sides) {
      k.box(
        s > 0 ? 0x7a2036 : 0x8a7a74,
        s * 0.56,
        y + s * 0.2,
        1.6,
        0.92,
        0.92,
        0.3,
        0,
        0,
        s * 0.2,
      );
      for (const d of [-0.25, 0, 0.25])
        k.bud(s > 0 ? 0xb0a090 : midnight, s * 0.56 + d, y + s * 0.2 + d * s, 1.76, 0.09);
    }
    tube([
      [-1, -0.92],
      [1, -0.92],
    ]);
  } else {
    for (const r of [0.95, 0.5])
      tube(
        [
          [0, r],
          [r * 0.8, 0],
          [0, -r],
          [-r * 0.8, 0],
          [0, r],
        ],
        r > 0.6 ? c : 0xd98a30,
      );
  }
}

/** A giant horseshoe lined with bulbs. */
function horseshoe(k: Kit) {
  threshold(k, midnight);
  const shoe = arched([
    [1.56, 0],
    [1.72, 0.9],
    [1.84, 1.9],
    [1.72, 2.9],
    [1.25, 3.8],
    [0.6, 4.3],
    [0, 4.42],
  ]);
  line(k, wine, shoe, 0, 0.5, 1.2);
  line(k, finish(0x7d5128, 'brass'), shoe, 0.62, 0.3, 0.08);
  for (let i = 1; i < shoe.length; i++)
    for (const t of [0.25, 0.75])
      k.bud(
        0xe0a550,
        shoe[i - 1][0] + (shoe[i][0] - shoe[i - 1][0]) * t,
        shoe[i - 1][1] + (shoe[i][1] - shoe[i - 1][1]) * t,
        0.7,
        0.1,
        true,
      );
}

/** The pyramid and its beam, the needle and the big wheel. */
function vegasFar(k: Kit, i: number) {
  const z = land(k, 0x231630, i);
  if (i === 4) {
    k.drum(0x3d2849, 0, 1.6, z, 3.4, 3.2, 0, 4, 0, face / 2);
    k.box(0x5a4a80, 0, 6, z, 0.14, 5.6, 0.14, 0, 0, 0, true);
  } else if (i === 2) {
    k.drum(0x3d2a4c, 0, 1.9, z, 0.32, 3.8, 0.6, 8);
    k.drum(0x4c365e, 0, 3.8, z, 0.9, 0.5, 0.6, 10);
    k.drum(0x4c365e, 0, 4.6, z, 0.1, 1.3, 0.1, 6);
  } else if (i === 6) {
    k.ring(0x8a3a6a, 0, 2.4, z, 1.9, 0, 0, true);
    for (let j = 0; j < 3; j++) k.box(0x3d2a4c, 0, 2.4, z, 3.7, 0.07, 0.07, 0, 0, j * 1.05);
    for (const s of sides) strip(k, 0x3d2a4c, [s * 1.1, 0], [0, 2.4], z + 0.2, 0.14);
  } else {
    tower(k, 0x33203f, neons[i % 3], -1.6, z, 1.9 + (i % 3) * 0.6, 2.2);
    tower(k, 0x2a1a35, neons[(i + 1) % 3], 1.6, z, 1.5 + (i % 2) * 0.9, 1.8);
  }
}

// Film City: painted flats propped up with timber, and the real stages between them.

const props = finish(0x6d4a30, 'timber'),
  hoarding = 0x2a2026,
  setTones = [0x9c5836, 0x75603a, 0x3f6670];

/** What gives a set away: the painted wall is thin, and struts hold it up from behind. */
function struts(k: Kit, high: number) {
  k.box(finish(0x3a2c28, 'timber'), 0, 0, -0.2, 3.98, 0.1, 2.6);
  for (const x of [-1.9, 0, 1.9]) {
    k.box(props, x, high / 2, 0.95, 0.13, high, 0.13);
    k.beam(props, [x, high * 0.82, 0.95], [x, 0.05, -1.1], 0.07);
    k.beam(props, [x, high * 0.42, 0.95], [x, 0.05, -0.2], 0.06);
  }
  for (const y of [high * 0.45, high * 0.9]) k.box(props, 0, y, 0.92, 3.98, 0.12, 0.1);
  for (const x of [-1.6, 1.6]) k.bud(0x57493a, x, 0.2, -1, 0.3);
}

/** Half a palace: three pointed arches and a cut-out dome. */
function palaceFlat(k: Kit, high: number) {
  const wall = finish(setTones[0], 'limestone'),
    wide = 3.1;
  struts(k, high);
  k.box(wall, -0.3, high / 2 - 0.2, 1.1, wide, high - 0.4, 0.12);
  for (let i = -1; i <= 1; i++) {
    const x = -0.3 + i * 0.96;
    k.box(hoarding, x, 0.85, 1.18, 0.62, 1.7, 0.05);
    k.box(hoarding, x, 1.7, 1.18, 0.44, 0.44, 0.05, 0, 0, face / 2);
  }
  k.box(0x9a7640, -0.3, 2.3, 1.2, wide, 0.12, 0.2);
  k.box(0xb87a40, -0.3, 2.95, 1.18, 0.6, 0.7, 0.04, 0, 0, 0, true);
  k.box(0x9a7640, -0.3, high - 0.4, 1.2, wide, 0.12, 0.2);
  k.orb(setTones[0], -0.3, high - 0.3, 1.1, 0.8, 0.85, 0.1);
  k.gem(0x9a7640, -0.3, high + 0.7, 1.1, 0.07, 0.24, 0.07);
}

/** Half a village: a mud wall and thatch in front of a painted evening sky, under a lamp bar. */
function villageFlat(k: Kit, high: number) {
  struts(k, high);
  k.box(finish(0x34507a, 'canvas'), 0, high / 2 + 0.2, 1.06, 3.4, high - 0.4, 0.05);
  k.gem(0x243650, -0.6, 1.9, 1.09, 1.5, 0.9, 0.03);
  disc(k, 0x9a7850, 0.7, high - 0.95, 1.1, 0.36, 0.05);
  k.box(finish(setTones[1], 'canvas'), 0, 0.85, 1.3, 3.3, 1.7, 0.3);
  k.box(finish(0x7d6438, 'wicker'), 0, 1.98, 1.5, 3.7, 0.16, 0.9, 0.52);
  k.box(finish(0x24505c, 'timber'), -0.7, 0.72, 1.47, 0.7, 1.35, 0.05);
  k.box(0xb87a40, 0.8, 0.95, 1.47, 0.5, 0.45, 0.04, 0, 0, 0, true);
  k.box(0x6a625c, 0, high + 0.3, 1.5, 3.9, 0.1, 0.1);
  for (const x of [-1.2, 0, 1.2]) {
    k.box(shade, x, high + 0.1, 1.55, 0.34, 0.34, 0.36, 0.5);
    k.box(0xc98a48, x, high, 1.72, 0.24, 0.2, 0.04, 0.5, 0, 0, x === 0);
  }
}

/** Half a street: a shopfront flat, with a huge painted face on the hoarding above. */
function streetFlat(k: Kit, n: number, high: number) {
  struts(k, high);
  k.box(finish(setTones[2], 'timber'), 0.25, 0.98, 1.1, 3.3, 1.96, 0.12);
  k.box(finish(0x3a4a50, 'steel'), 0.75, 0.82, 1.2, 1.7, 1.5, 0.06);
  k.box(finish(0x5e2c30, 'timber'), -0.85, 0.75, 1.2, 0.7, 1.45, 0.06);
  k.box(hoarding, 0, high - 0.95, 1.25, 3.5, 2, 0.14);
  k.box(n % 2 ? 0x6e3540 : 0x2c4d58, 0, high - 0.95, 1.33, 3.3, 1.8, 0.04);
  const y = high - 1;
  k.orb(0x8a5a3c, -0.5, y, 1.36, 0.58, 0.74, 0.08);
  k.orb(shade, -0.5, y + 0.42, 1.36, 0.64, 0.42, 0.1);
  for (const s of sides) k.gem(shade, -0.5 + s * 0.23, y + 0.03, 1.45, 0.13, 0.05, 0.02);
  k.gem(n % 2 ? 0x9a2c3c : shade, -0.5, y - 0.33, 1.45, 0.2, 0.07, 0.02);
  strip(k, 0xa8803c, [0.5, y - 0.55], [1.4, y + 0.6], 1.37, 0.2, 0.03);
}

/** A real sound stage: a shallow round roof, one great sliding door and a red lamp. */
function stageDoor(k: Kit, high: number) {
  const wall = finish(0x4c4852, 'steel');
  k.box(wall, 0, high / 2 - 0.4, 0, 3.98, high - 0.8, 2.4);
  k.box(wall, 0, high - 0.6, 0, 2.7, 0.7, 2.36);
  const top: At[] = [
    [2, high - 0.8],
    [1.2, high - 0.2],
    [0, high + 0.06],
  ];
  line(k, finish(0x322e38, 'steel'), arched(top), 0, 0.14, 2.5);
  k.box(finish(0x7d5628, 'steel'), 0.1, 1.25, front + 0.06, 2.6, 2.4, 0.1);
  for (let i = -1; i <= 1; i++)
    strip(k, hoarding, [i * 0.8 - 0.2, 0.15], [i * 0.8 + 0.4, 0.75], front + 0.13, 0.22, 0.04);
  k.box(hoarding, 0, 2.55, front + 0.1, 3.9, 0.14, 0.2);
  k.bud(0xb03a30, 0, 2.95, front + 0.12, 0.15, true);
}

function filmHouse(k: Kit, n: number, high: number) {
  if (n % 4 === 0) stageDoor(k, high + 0.2);
  else if (n % 4 === 1) palaceFlat(k, high);
  else if (n % 4 === 2) villageFlat(k, high);
  else streetFlat(k, n >> 2, high);
}

/** The studio gate: a girder with two film reels on it. */
function studioGate(k: Kit) {
  threshold(k, hoarding);
  for (const s of sides) {
    k.box(finish(0x5e2c30, 'limestone'), s * 1.66, 1.4, 0, 0.7, 2.8, 1.2);
    k.box(0x9a7640, s * 1.66, 2.84, 0, 0.84, 0.14, 1.34);
    disc(k, hoarding, s * 1.05, 3.95, 0.1, 0.86, 0.3);
    disc(k, finish(0x8a6a3c, 'brass'), s * 1.05, 3.95, 0.27, 0.78, 0.06);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI) / 2.5;
      disc(k, hoarding, s * 1.05 + Math.sin(a) * 0.46, 3.95 + Math.cos(a) * 0.46, 0.31, 0.18, 0.05);
    }
  }
  k.box(hoarding, 0, 3.1, 0, 3.9, 0.42, 0.9);
  for (let i = -3; i <= 3; i++) k.box(0x8d8070, i * 0.55, 3.1, 0.47, 0.24, 0.42, 0.04, 0, 0, -0.4);
  k.bud(0xc98a48, 0, 3.6, 0.3, 0.16, true);
}

/** Round-roofed stages and a scaffold tower with a work light. */
function filmFar(k: Kit, i: number) {
  const z = land(k, 0x261c20, i);
  if (i % 3 === 1) {
    for (const s of sides) k.box(0x5a4440, s * 0.7, 2, z, 0.14, 4, 0.14);
    for (let j = 0; j < 4; j++)
      strip(k, 0x5a4440, [j % 2 ? 0.7 : -0.7, j], [j % 2 ? -0.7 : 0.7, j + 1], z, 0.1);
    k.box(0x5a4440, 0, 4, z, 1.9, 0.14, 1);
    k.bud(0xc98a48, 0, 4.2, z + 0.4, 0.16, true);
  } else k.drum(0x43333a, 0, 0.5, z, 2.7, 2.4, 1, 14, face);
}

// Sky Gardens: shop-houses with gardens behind glass on top.

const shutters = finish(0x2a5e4a, 'timber'),
  walls = [0x7d4d46, 0x3a6670, 0x8a6c3c],
  teal = 0x3fbfa6,
  moss = [0x1f5540, 0x2f6e48, 0x174438];

/** A shop-house: a covered walk, green shutters, and a glass garden on the roof. */
function shopHouse(k: Kit, n: number, high: number) {
  const wall = finish(walls[n % 3], 'limestone'),
    stone = 0x8a7a64,
    floor = 3.15;
  k.box(wall, 0, floor / 2, 0, 3.98, floor, 2.4);
  k.box(shade, 0, 0.78, front + 0.02, 3.4, 1.5, 0.06);
  k.box(0xb8844a, n % 2 ? 0.9 : -0.9, 0.74, front + 0.06, 1.1, 1.2, 0.03, 0, 0, 0, true);
  k.box(finish(0x5a322a, 'shingle'), 0, 1.7, 1.5, 4, 0.12, 0.7, 0.3);
  for (const x of [-1.86, 0, 1.86]) k.box(stone, x, 0.8, 1.7, 0.2, 1.6, 0.2);
  for (let i = -1; i <= 1; i++) {
    k.box(stone, i * 1.24, 2.4, front + 0.02, 0.96, 1, 0.08);
    for (const s of sides)
      k.box(shutters, i * 1.24 + s * 0.21, 2.4, front + 0.08, 0.38, 0.86, 0.06);
  }
  // The garden: a planted trough, a glass house and one tree.
  const s = n % 2 ? 1 : -1,
    tall = high - floor;
  k.box(0x26403c, 0, floor + 0.05, 0, 4, 0.14, 2.5);
  k.box(stone, 0, floor + 0.1, front, 4, 0.16, 0.36);
  hanging(k, floor + 0.2, front, s);
  k.box(finish(0x35706e, 'glass'), 0, floor + tall / 2, -0.45, 3.5, tall, 1.3);
  for (const x of [-1.76, 0, 1.76]) k.box(0x1c3436, x, floor + tall / 2, 0.22, 0.1, tall, 0.1);
  k.box(0x1c3436, 0, high + 0.04, -0.45, 3.7, 0.12, 1.5);
  k.drum(0x4a3a30, s * 1.1, floor + 0.7, 0.6, 0.09, 1.1, 0.8, 6);
  k.orb(moss[n % 3], s * 1.1, floor + 1.45, 0.6, 0.7, 0.55, 0.6);
}

/** Leaves along the trough, and one creeper that falls over the front at the end. */
function hanging(k: Kit, y: number, z: number, side: number) {
  for (let i = 0; i < 8; i++)
    k.petal(
      moss[i % 3],
      (i - 3.5) * 0.5,
      y,
      z - 0.1,
      0.42,
      0.26,
      0.62 + 0.14 * (i % 3),
      Math.sin(i * 2.6) * 0.7,
    );
  for (let i = 0; i < 3; i++)
    k.gem(
      moss[i],
      -side * (1.8 - i * 0.24),
      y - 0.5 + i * 0.16,
      z + 0.2,
      0.17,
      0.72 - i * 0.18,
      0.1,
    );
}

/** A curved wall of leaves with a thread of teal light. */
function livingArch(k: Kit) {
  threshold(k, 0x172c2c);
  const half: At[] = [
    [1.78, 0],
    [1.8, 1.2],
    [1.7, 2.3],
    [1.3, 3.2],
    [0.7, 3.75],
    [0, 3.95],
  ];
  const curve = arched(half);
  line(k, 0x203c36, curve, 0, 0.44, 1.5);
  line(k, teal, arched(half.map(([x, y]): At => [x * 0.85, y * 0.94])), 0.66, 0.05, 0.08, true);
  for (let i = 1; i < curve.length; i++)
    for (let j = 0; j < 3; j++) {
      const t = (j + 0.5) / 3,
        x = curve[i - 1][0] + (curve[i][0] - curve[i - 1][0]) * t,
        y = curve[i - 1][1] + (curve[i][1] - curve[i - 1][1]) * t;
      k.gem(moss[(i + j) % 3], x * 1.06, y * 1.04, 0.45, 0.34, 0.34, 0.42);
      k.gem(moss[(i + j + 1) % 3], x * 1.08, y * 1.05, -0.35, 0.36, 0.36, 0.42);
    }
}

/** Supertrees, and the three-tower hotel with a long boat across its top. */
function singaporeFar(k: Kit, i: number) {
  const z = land(k, 0x142a2a, i);
  if (i === 4) {
    for (const x of [-2.4, 0, 2.4]) tower(k, 0x244648, 0x4f9a8c, x, z, 3.4, 1.3);
    k.box(0x2f5a5a, 0, 3.55, z + 0.1, 7.6, 0.34, 1.4);
    for (const s of sides) k.gem(0x2f5a5a, s * 3.8, 3.55, z + 0.1, 1, 0.22, 0.68);
    return;
  }
  for (const [x, high] of [
    [-1.8, 2.6 + (i % 3) * 0.6],
    [1.8, 2 + (i % 2) * 0.7],
  ]) {
    k.drum(0x24504a, x, high / 2, z, 0.34, high, 0.7, 8);
    k.drum(0x2f6058, x, high, z, 0.3, 0.9, 4.4, 10);
    k.ring(teal, x, high + 0.45, z, 1.26, face, 0, true);
  }
}

export const worldStreets: Record<string, Street> = {
  dubai: {
    house: boutique,
    rise: [3.9, 0.5],
    arch: portal,
    far: dubaiFar,
    air: { haze: 0x14283a, sky: ['#0c1a2a', '#173a50', '#275566'] },
  },
  miami: {
    house: (k, n, high, side) => (side === 'east' ? beach(k, n) : hotel(k, n, high)),
    rise: [3.7, 0.6],
    arch: decoArch,
    far: miamiFar,
    air: { haze: 0x2b1c3a, sky: ['#1a1230', '#43224c', '#703a55'] },
  },
  rio: {
    house: hillside,
    rise: [4.2, 0.6],
    arch: plume,
    far: rioFar,
    air: { haze: 0x173030, sky: ['#0d1f26', '#1d4442', '#4c5c38'] },
  },
  manhattan: {
    house: manhattanHouse,
    rise: [4.3, 0.5],
    arch: elevated,
    far: manhattanFar,
    air: { haze: 0x232331, sky: ['#141624', '#2e2c42', '#544238'] },
  },
  sydney: {
    house: sydneyHouse,
    rise: [3.9, 0.4],
    arch: sails,
    far: sydneyFar,
    air: { haze: 0x16283e, sky: ['#0c1830', '#1f3c5c', '#57505e'] },
  },
  mexico: {
    house: colonial,
    rise: [3.8, 0.5],
    arch: marigolds,
    far: mexicoFar,
    air: { haze: 0x331b32, sky: ['#1e1232', '#4a2344', '#7a3f30'] },
  },
  vegas: {
    house: casino,
    rise: [3.9, 0.5],
    arch: horseshoe,
    far: vegasFar,
    air: { haze: 0x2a1534, sky: ['#170b26', '#401848', '#6a2852'] },
  },
  filmcity: {
    house: filmHouse,
    rise: [4, 0.4],
    arch: studioGate,
    far: filmFar,
    air: { haze: 0x2a1e24, sky: ['#191420', '#3c2a2c', '#66472f'] },
  },
  singapore: {
    house: shopHouse,
    rise: [4.3, 0.5],
    arch: livingArch,
    far: singaporeFar,
    air: { haze: 0x122c2e, sky: ['#0a1c20', '#174442', '#2f6454'] },
  },
};
