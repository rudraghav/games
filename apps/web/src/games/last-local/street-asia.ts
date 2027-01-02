import {
  type Kit,
  type Paint,
  brass,
  finish,
  gold,
  ink,
  shade,
  sides,
  steel,
  tau,
  teak,
} from '../arcade-kit/scenery-kit';
import type { Street } from './street-kit';

// Quiet frames for the fight: two or three strong shapes a building, three or four dark tones a
// map, a finished roof, and only a few small lamps.

type Spot = [x: number, y: number, z: number];
const face = Math.PI / 2,
  corner = Math.PI / 4;
/** Where every building meets the pavement. */
const front = 1.2;
const amber = 0xf0953c,
  ember = 0x8f4420,
  marigold = 0xc8701f,
  rani = 0x8e1c48;

const pick = <T>(list: readonly T[], n: number) => list[n % list.length];
/** Every whole number from -reach to reach. */
const span = (reach: number) => Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach);

/** Two slopes that meet in a ridge along the street. The spot is the middle of the eaves. */
function ridgeRoof(k: Kit, c: Paint, [x, y, z]: Spot, w: number, rise: number, reach: number) {
  const slope = Math.atan2(rise, reach),
    run = Math.hypot(rise, reach) + 0.05;
  for (const s of sides) k.box(c, x, y + rise / 2, z + (s * reach) / 2, w, 0.12, run, s * slope);
}

/** Two slopes that meet in a ridge pointing at the square. */
function gableRoof(k: Kit, c: Paint, [x, y, z]: Spot, reach: number, rise: number, deep: number) {
  const slope = Math.atan2(rise, reach),
    run = Math.hypot(rise, reach) + 0.05;
  for (const s of sides)
    k.box(c, x + (s * reach) / 2, y + rise / 2, z, run, 0.12, deep, 0, 0, -s * slope);
}

/** A flat opening with a pointed top: a doorway, a niche or a window. */
function pointed(k: Kit, c: Paint, [x, y, z]: Spot, w: number, h: number, lit = false) {
  k.box(c, x, y + h / 2, z, w, h, 0.03, 0, 0, 0, lit);
  k.gem(c, x, y + h, z, w / 2, w * 0.42, 0.02, lit);
}

/** A flat terrace behind a low wall on three sides. */
function terrace(k: Kit, floor: Paint, wall: Paint, high: number) {
  k.box(floor, 0, high, -0.05, 3.9, 0.08, 2.3);
  k.box(wall, 0, high + 0.14, front - 0.1, 3.98, 0.28, 0.2);
  for (const s of sides) k.box(wall, s * 1.9, high + 0.14, -0.05, 0.18, 0.28, 2.3);
}

/** A palm against the night: one trunk and a crown of dark leaves. */
function nightPalm(k: Kit, x: number, z: number, high: number, lean = 0.3) {
  k.beam(0x4c382e, [x, 0, z], [x + lean, high, z], 0.11);
  for (let i = 0; i < 10; i++)
    k.petal(
      i % 2 ? 0x3c7256 : 0x255242,
      x + lean,
      high - 0.04,
      z,
      i % 2 ? 0.42 : 0.52,
      i % 2 ? 0.46 : 0.24,
      i % 2 ? 1 : 1.5,
      (i * tau) / 10,
    );
}

/** The street sets its far shapes in a staggered row. Add this to z to bring them back in line. */
const level = (i: number) => ((i * 7) % 5) * 2;

/** Two more rows of plain roofs behind the houses, so the town goes on into the dark. */
function rooftops(k: Kit, i: number, wall: number, roof: Paint, low: number) {
  for (const s of sides)
    for (const row of [0, 1]) {
      const h = low + ((i * 3 + s + row * 2 + 1) % 4) * 0.5,
        z = 7.6 - row * 5 + level(i);
      k.box(wall, s * 2.1, h / 2, z, 4.1, h, 4.2);
      k.box(roof, s * 2.1, h, z, 3.8, 0.12, 3.9);
    }
}

// ---- Hyderabad: haveli courtyards dressed for a wedding ----

const sandstone = [0x84563c, 0x79454a, 0x80603e],
  carved = 0xa87f56;

/** Marigolds on a sagging thread. */
function swag(k: Kit, from: number, to: number, y: number, z: number, n = 6) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    k.gem(
      i % 3 === 1 ? rani : marigold,
      from + (to - from) * t,
      y - 0.26 * Math.sin(t * Math.PI),
      z,
      0.14,
    );
  }
}

/** A small open pavilion under a dome. */
function kiosk(k: Kit, [x, y, z]: Spot, r: number, stone: Paint, dome: Paint) {
  for (const a of sides)
    for (const b of sides)
      k.box(stone, x + a * r * 0.7, y + r * 0.7, z + b * r * 0.7, 0.1, r * 1.4, 0.1);
  k.drum(stone, x, y + r * 1.45, z, r * 1.35, 0.1, 0.9, 8);
  k.orb(dome, x, y + r * 1.5, z, r, r, r);
  k.gem(gold, x, y + r * 2.7, z, 0.05, 0.2, 0.05);
}

/** A courtyard front: three draped arches and a domed balcony. */
function haveli(k: Kit, n: number, high: number) {
  const wall = finish(pick(sandstone, n), 'limestone'),
    cloth = finish(pick([rani, 0xa85e20], n), 'brocade');
  k.box(wall, 0, high / 2, 0, 3.98, high, 2.4);
  for (const x of [-1.27, 0, 1.27]) {
    pointed(k, 0x2e1220, [x, 0, front + 0.01], 0.98, 1.16);
    pointed(k, ember, [x, 0, front + 0.03], 0.44, 0.8, true);
    k.box(cloth, x, 1.68, front + 0.22, 1.18, 0.07, 0.5, 0.6);
  }
  k.box(carved, 0, 2.02, front + 0.1, 4, 0.14, 0.4);
  for (const s of sides) swag(k, s * 1.95, s * 0.1, 1.98, front + 0.36);
  // The balcony hangs over the middle arch, with its half dome just under the roof line.
  const back = front - 0.12;
  k.drum(carved, 0, 2.12, back, 0.34, 0.24, 1.9, 8);
  k.drum(finish(pick(sandstone, n + 1), 'limestone'), 0, 2.5, back, 0.62, 0.66, 1, 8, 0, face / 4);
  for (const i of span(1)) {
    const a = i * corner,
      c = i ? ember : 0xc8752e;
    k.box(c, 0.58 * Math.sin(a), 2.52, back + 0.58 * Math.cos(a), 0.28, 0.44, 0.04, 0, a, 0, true);
  }
  k.drum(carved, 0, 2.86, back, 0.76, 0.1, 0.86, 8, 0, face / 4);
  k.orb(pick([rani, 0x9a581e], n), 0, 2.88, back, 0.6, 0.46, 0.6);
  k.gem(gold, 0, 3.42, back, 0.06, 0.2, 0.06);
  for (const s of sides) k.box(0x2e1220, s * 1.36, 2.72, front + 0.01, 0.46, 0.66, 0.04);
  terrace(k, finish(0x4a2a34, 'tile'), carved, high);
  if (n % 4 === 1) kiosk(k, [1.2, high, -0.4], 0.5, carved, 0x6a3440);
}

/** A brocade marquee with two peaks over the wedding gifts. */
function marquee(k: Kit, n: number) {
  k.box(finish(pick(sandstone, n), 'limestone'), 0, 1, -1, 3.98, 2, 0.4);
  k.box(finish(0x5e1c3a, 'brocade'), 0, 1.05, -0.5, 3.9, 2.1, 0.08);
  k.box(finish(0x7a4a1c, 'brocade'), 0, 0.4, 0.5, 3, 0.8, 0.7);
  for (const i of span(2))
    k.box(
      pick([rani, 0x2a5c54, marigold], i + 2 + n),
      i * 0.56,
      0.98,
      0.5,
      0.36,
      0.3 + 0.12 * (i & 1),
      0.36,
    );
  for (const x of [-1.88, 0, 1.88])
    k.drum(finish(marigold, 'brocade'), x, 1.15, front, 0.09, 2.3, 1, 6);
  for (const s of sides) {
    const a = finish(s > 0 ? rani : 0xa85e20, 'canvas'),
      b = finish(s > 0 ? 0xa85e20 : rani, 'canvas');
    k.box(b, s * 0.98, 2.28, 0.1, 1.94, 0.22, 2.2);
    k.drum(a, s * 0.98, 2.66, 0.1, 1.38, 0.56, 0.52, 4, 0, corner);
    k.drum(b, s * 0.98, 3.24, 0.1, 0.72, 0.62, 0.05, 4, 0, corner);
    k.gem(gold, s * 0.98, 3.66, 0.1, 0.08, 0.26, 0.08);
    k.drum(amber, s * 0.98, 1.86, 0.7, 0.12, 0.22, 1.7, 6, 0, 0, 0, true);
    swag(k, s * 1.86, s * 0.1, 2.2, front + 0.06);
  }
}

/** A tall brass lamp: three dishes on a stem, and one flame. */
function brassLamp(k: Kit, x: number, z: number) {
  k.drum(brass, x, 0.14, z, 0.36, 0.28, 0.6, 8);
  k.drum(brass, x, 1, z, 0.08, 1.8, 1, 6);
  for (const i of [0, 1, 2]) k.drum(0xb5823c, x, 0.8 + i * 0.5, z, 0.2 - i * 0.04, 0.14, 1.7, 8);
  k.gem(amber, x, 2.06, z, 0.12, 0.26, 0.12, true);
}

/** Flower-bound piers, brass lamps and an arch of cloth. The groom's procession comes this way. */
function baraatGate(k: Kit) {
  for (const s of sides) {
    const x = s * 1.62;
    k.box(finish(sandstone[1], 'limestone'), x, 1.35, -0.2, 0.64, 2.7, 1);
    k.box(finish(rani, 'brocade'), x, 1.7, -0.2, 0.7, 0.9, 1.06);
    k.box(carved, x, 2.7, -0.2, 0.78, 0.14, 1.14);
    kiosk(k, [x, 2.76, -0.2], 0.38, carved, rani);
    brassLamp(k, x, 0.8);
  }
  // A rope of flowers over folded cloth.
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * (i + 0.5)) / 7;
    k.box(
      finish(i % 2 ? marigold : rani, 'brocade'),
      -1.38 * Math.cos(a),
      2.6 + 1.02 * Math.sin(a),
      -0.2,
      0.66,
      0.14,
      0.9,
      0,
      0,
      face - a,
    );
  }
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI * i) / 12;
    k.bud(i % 3 === 1 ? rani : marigold, -1.32 * Math.cos(a), 2.52 + 0.98 * Math.sin(a), 0.3, 0.19);
  }
  k.gem(gold, 0, 3.86, -0.2, 0.16, 0.34, 0.16);
}

/** More courtyards behind the first, with a dome here and there. */
function backCourts(k: Kit, i: number) {
  rooftops(k, i, 0x3a2230, finish(0x46293a, 'tile'), 2);
  if (i % 3 === 1) k.orb(0x4c2c3e, -2, 2.4, 7.6 + level(i), 1.4, 1.5, 1.4);
}

// ---- Bali: a temple lane on two sides, the fishing beach on the third ----

const lava = 0x565c54,
  brick = 0x7c4433,
  thatch = 0x5e4e34,
  parasol = 0xa87a2c;

/** Small, squat and wrapped in cloth: the stone figure that watches a Balinese door. */
function guardian(k: Kit, x: number, z: number) {
  k.box(finish(lava, 'limestone'), x, 0.22, z, 0.62, 0.44, 0.6);
  k.box(0x2c3034, x, 0.6, z, 0.46, 0.32, 0.42);
  k.box(0x9a9484, x, 0.6, z + 0.01, 0.16, 0.33, 0.42);
  k.gem(0x6c7268, x, 0.98, z, 0.32, 0.36, 0.28);
  k.gem(0x7a8074, x, 1.32, z, 0.2, 0.3, 0.2);
}

/** Brick panels on a stone foot, under a mossy coping. */
function templeWall(k: Kit, z: number, high: number) {
  k.box(finish(lava, 'limestone'), 0, 0.2, z, 3.98, 0.4, 0.66);
  k.box(finish(brick, 'tile'), 0, high / 2, z, 3.98, high, 0.44);
  k.box(finish(0x44604a, 'limestone'), 0, high + 0.04, z, 3.98, 0.2, 0.7);
}

/** A meru: a small brick shrine under a stack of thatched roofs. */
function meru(k: Kit, n: number, high: number) {
  const tiers = n % 2 ? 4 : 3,
    rise = (high - 1.5) / tiers;
  templeWall(k, -0.7, 1.4);
  k.box(finish(lava, 'limestone'), 0, 0.2, 0.1, 3, 0.4, 2);
  k.box(finish(brick, 'tile'), 0, 0.98, 0.1, 1.5, 1.16, 1.2);
  k.box(finish(0x8a6226, 'brocade'), 0, 0.92, 0.72, 0.8, 0.9, 0.06);
  k.box(amber, 0, 0.86, 0.76, 0.16, 0.6, 0.02, 0, 0, 0, true);
  for (let i = 0; i < tiers; i++) {
    const r = 1.8 - i * (1.2 / tiers),
      y = 1.62 + i * rise;
    k.drum(finish(thatch, 'wicker'), 0, y + rise * 0.34, 0.1, r, rise * 0.66, 0.5, 4, 0, corner);
    k.drum(0x2e281e, 0, y, 0.1, r, 0.07, 1, 4, 0, corner);
    k.box(teak, 0, y + rise * 0.8, 0.1, r * 0.6, rise * 0.4, r * 0.6);
  }
  k.gem(parasol, 0, high + 0.3, 0.1, 0.16, 0.42, 0.16);
  for (const s of sides) guardian(k, s * 1.4, 0.86);
}

/** An open rest hall under one deep thatched roof. */
function bale(k: Kit, _n: number, high: number) {
  const top = high - 0.6,
    straw = finish(thatch, 'wicker');
  k.box(finish(lava, 'limestone'), 0, 0.26, 0, 3.7, 0.52, 2.3);
  k.box(finish(brick, 'tile'), 0, 1.2, -0.9, 3.5, 1.6, 0.3);
  for (const x of [-1.6, -0.55, 0.55, 1.6])
    k.box(finish(teak, 'timber'), x, 1.3, 0.98, 0.15, 1.6, 0.15);
  // Three gongs on a red frame.
  k.box(finish(0x5e2028, 'brocade'), 0, 0.72, 0.4, 2.7, 0.4, 0.5);
  for (const x of [-0.9, 0, 0.9]) k.drum(brass, x, 1.18, 0.4, 0.3, 0.08, 1, 10, face);
  // Two layers of thatch, the upper one short and steep.
  ridgeRoof(k, straw, [0, 1.94, 0], 3.7, 1, 1.45);
  ridgeRoof(k, finish(0x6c5a3c, 'wicker'), [0, 2.6, 0], 2.7, top - 2.6, 0.85);
  for (const s of sides) k.box(teak, s * 1.5, 2.36, 0, 0.1, 0.7, 1.7);
  k.box(0x766444, 0, top + 0.04, 0, 2.9, 0.22, 0.34);
  k.drum(amber, 0, 1.72, 1.08, 0.13, 0.24, 1.2, 6, 0, 0, 0, true);
  for (const s of sides) k.gem(0x766444, s * 1.4, top + 0.2, 0, 0.14, 0.32, 0.16);
}

/** A walled garden with a stepped doorway, two parasols and a palm. */
function templeGarden(k: Kit, n: number) {
  k.box(finish(0x24402f, 'canvas'), 0, 0.03, -0.4, 3.98, 0.06, 1.8);
  templeWall(k, 0.5, 1.6);
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      k.box(
        finish(i % 2 ? brick : lava, 'limestone'),
        s * 0.98,
        0.4 + i * 0.78,
        0.5,
        0.8 - i * 0.18,
        0.8,
        0.9 - i * 0.16,
      );
    k.gem(lava, s * 0.98, 2.6, 0.5, 0.2, 0.42, 0.2);
    k.beam(teak, [s * 1.7, 0, 1.06], [s * 1.7, 2.3, 1.06], 0.04);
    k.drum(finish(s > 0 ? parasol : 0x8c2c34, 'canvas'), s * 1.7, 2.24, 1.06, 0.62, 0.36, 0.1, 8);
  }
  k.box(finish(0x8a6226, 'brocade'), 0, 0.84, 0.74, 1.1, 1.6, 0.06);
  k.box(ink, 0, 0.84, 0.78, 0.06, 1.6, 0.02);
  k.gem(amber, 0, 1.9, 0.8, 0.1, 0.18, 0.08, true);
  nightPalm(k, n % 2 ? 0.6 : -0.9, -0.6, 3.3);
}

/** The beach side: a stone quay with a rail, and an outrigger or a jetty beyond it. */
function balinesePier(k: Kit, n: number) {
  const timber = finish(0x5c4232, 'timber'),
    rail = front - 0.1;
  k.box(finish(lava, 'limestone'), 0, 0.12, rail, 4, 0.34, 0.6);
  for (const x of [-1.96, 0]) k.box(timber, x, 0.56, rail, 0.2, 1, 0.2);
  k.box(timber, 0, 0.86, rail, 4, 0.12, 0.14);
  k.drum(amber, -1.96, 1.2, rail, 0.12, 0.24, 1.2, 6, 0, 0, 0, true);
  k.drum(teak, -1.96, 1.38, rail, 0.24, 0.12, 0.2, 6);
  if (n % 3 === 1) {
    // The jetty, with a thatched hut at its far end.
    k.box(timber, 0, 0.3, -0.7, 1.5, 0.12, 3.4);
    k.box(timber, 0, 0.32, -2.6, 2.6, 0.14, 2.2);
    for (const s of sides)
      for (const z of [-1.8, -3.4]) k.box(teak, s * 0.9, 1.1, z, 0.14, 1.6, 0.14);
    k.drum(finish(thatch, 'wicker'), 0, 2.3, -2.6, 2.1, 1.1, 0.1, 4, 0, corner);
    return;
  }
  // A jukung: a slim hull, two floats on curved arms, and a rolled sail.
  const hull = finish(pick([0x24646c, 0x7e3828, 0x8a6c2c], n), 'timber'),
    z = -0.5,
    cane = 0x8f7850;
  k.orb(hull, 0, 0.36, z, 1.8, 0.36, 0.38);
  k.orb(finish(0x3c2820, 'timber'), 0, 0.52, z, 1.6, 0.24, 0.28);
  for (const s of sides) {
    k.beam(hull, [s * 1.5, 0.42, z], [s * 1.95, 1, z], 0.1);
    k.beam(cane, [-1.4, 0.18, z + s * 1.05], [1.4, 0.18, z + s * 1.05], 0.09);
    for (const x of [-0.7, 0.8]) k.beam(cane, [x, 0.74, z], [x, 0.22, z + s * 1.05], 0.05);
  }
  k.beam(teak, [0.1, 0.5, z], [0.1, 2.4, z], 0.05);
  k.beam(pick([0x86303a, 0x9a6a28], n), [-1.2, 1.2, z + 0.1], [1.3, 2.7, z + 0.1], 0.14);
}

/** The split gate: one stepped tower cut clean down the middle. */
function candiBentar(k: Kit) {
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const w = 1.04 - i * 0.14,
        y = 0.34 + i * 0.66;
      k.box(finish(brick, 'tile'), s * (1.27 + w / 2), y, 0.1, w, 0.68, 1.4 - i * 0.16);
      k.box(
        finish(lava, 'limestone'),
        s * (1.29 + w / 2),
        y + 0.3,
        0.1,
        w + 0.08,
        0.16,
        1.56 - i * 0.16,
      );
      k.gem(0x6c7268, s * (1.3 + w), y + 0.5, 0.6 - i * 0.06, 0.1, 0.28, 0.14);
    }
    k.gem(parasol, s * 1.42, 4.24, 0.1, 0.12, 0.36, 0.14);
    guardian(k, s * 1.64, 0.96);
    k.gem(amber, s * 1.64, 1.9, 0.86, 0.09, 0.18, 0.09, true);
  }
}

/** Low islands across the water, with the volcano behind them. */
function volcano(k: Kit, i: number) {
  const z = level(i);
  if (i === 4) k.drum(0x1d3a3c, 0, 2, z - 5, 8, 4, 0.14, 9);
  else if (i % 2) k.drum(0x1c3a34, 0, 0.6, z + 1, 4 + (i % 3) * 0.6, 1.2, 0.4, 9);
}

// ---- Ko Pha Ngan: bamboo bars and sound stacks behind the beach, longtail boats on the sea ----

const bamboo = 0x7a5c3c,
  reed = 0x4c3a48,
  neonPink = 0xe0489c,
  neonBlue = 0x3aa6c8,
  neonLime = 0x8fb83c;

/** A thatched bar with a lit shelf, and a neon party bucket on the roof. */
function beachBar(k: Kit, n: number) {
  const neon = pick([neonPink, neonBlue, neonLime], n);
  k.box(finish(0x3a2c44, 'timber'), 0, 1.2, -0.7, 3.8, 2.4, 0.9);
  k.box(finish(bamboo, 'timber'), 0, 0.5, 0.86, 3.5, 1, 0.5);
  k.box(0x9a7a50, 0, 1.03, 0.9, 3.7, 0.1, 0.66);
  k.box(shade, 0, 1.55, -0.22, 3.3, 0.8, 0.06);
  for (const i of span(3))
    k.box(
      pick([neonBlue, neonLime, neonPink], i + 3),
      i * 0.46,
      1.44,
      -0.16,
      0.14,
      0.36,
      0.08,
      0,
      0,
      0,
      true,
    );
  for (const s of sides) k.drum(bamboo, s * 1.8, 1.15, front, 0.1, 2.3, 1, 6);
  // One deep roof, with a bright line under its edge.
  k.box(finish(reed, 'wicker'), 0, 2.66, 0.2, 4, 0.2, 2.7, 0.24);
  k.box(finish(0x5c4654, 'wicker'), 0, 3.02, -1.02, 4, 0.2, 0.4);
  k.box(neon, 0, 2.26, front + 0.32, 3.8, 0.06, 0.06, 0, 0, 0, true);
  k.drum(finish(0x2c2140, 'lacquer'), 0, 3.3, 0, 0.42, 0.8, 1.3, 8);
  k.drum(neon, 0, 3.7, 0, 0.58, 0.08, 1, 8, 0, 0, 0, true);
  for (const s of sides) k.beam(neonBlue, [s * 0.1, 3.6, 0], [s * 0.42, 4.3, 0], 0.05, true);
}

/** A wall of speakers in a painted frame. */
function soundStack(k: Kit, n: number) {
  const neon = pick([neonBlue, neonPink], n >> 2);
  k.box(finish(0x241c38, 'steel'), 0, 0.2, 0, 3.8, 0.4, 2.3);
  for (const x of [-0.95, 0.95])
    for (const y of [1.15, 2.65]) {
      k.box(0x1c1830, x, y, -0.1, 1.7, 1.42, 1.7);
      k.drum(finish(0x33304c, 'grille'), x, y, 0.77, 0.56, 0.06, 1, 12, face);
      k.drum(0x5a5478, x, y, 0.82, 0.2, 0.06, 0.6, 8, face);
    }
  k.box(finish(0x2c2444, 'steel'), 0, 3.42, -0.1, 3.8, 0.14, 1.9);
  for (const s of sides) k.box(neon, s * 1.88, 1.95, 0.8, 0.07, 3, 0.07, 0, 0, 0, true);
  k.box(neon, 0, 3.42, 0.88, 3.8, 0.07, 0.05, 0, 0, 0, true);
}

/** Low deck with cushions, between two palms. */
function chillDeck(k: Kit, n: number) {
  k.box(finish(0x4a3448, 'timber'), 0, 0.2, 0, 3.8, 0.4, 2.3);
  k.box(finish(bamboo, 'timber'), 0, 0.9, -1.05, 3.8, 1.1, 0.12);
  k.box(finish(0x6a2c5c, 'brocade'), 0, 0.43, 0.2, 2.4, 0.06, 1.5);
  for (const i of span(1))
    k.gem(pick([0x9a3a70, 0x2c6478, 0xa0662c], i + 1 + n), i * 0.8, 0.62, 0.1, 0.36, 0.26, 0.36);
  for (const s of sides) nightPalm(k, s * 1.4, -0.5, 3.1 + s * 0.3, s * 0.2);
  k.box(finish(0x2c6478, 'lacquer'), 0, 1.4, -0.9, 0.5, 2, 0.1);
  k.gem(0x9a3a70, 0, 2.4, -0.9, 0.25, 0.5, 0.05);
  k.gem(amber, -1.75, 0.8, 0.9, 0.12, 0.26, 0.12, true);
}

/** The sea side: a bamboo rail with torches, and longtail boats pulled up beyond it. */
function longtail(k: Kit, n: number) {
  const rail = front - 0.1;
  k.box(finish(0x4a3a54, 'limestone'), 0, 0.08, rail, 4, 0.26, 0.7);
  for (const x of [-1.96, 0]) k.box(bamboo, x, 0.56, rail, 0.16, 1, 0.16);
  k.box(bamboo, 0, 0.88, rail, 4, 0.12, 0.14);
  k.beam(bamboo, [-1.96, 0, rail - 0.3], [-1.96, 1.9, rail - 0.3], 0.06);
  k.gem(amber, -1.96, 2.06, rail - 0.3, 0.13, 0.3, 0.13, true);
  if (n % 3 === 2) {
    nightPalm(k, 0.3, -0.2, 3.3);
    k.gem(finish(0x3a3050, 'limestone'), 0.4, 0, -0.2, 1.2, 0.4, 0.9);
    return;
  }
  // The long curved prow is what everyone remembers, tied with ribbons.
  const paint = finish(pick([0x7a2c50, 0x24586c], n), 'timber'),
    z = -0.6;
  k.orb(paint, -0.2, 0.36, z, 1.8, 0.4, 0.52);
  k.orb(finish(0x33221e, 'timber'), -0.2, 0.56, z, 1.6, 0.26, 0.4);
  k.beam(paint, [1.2, 0.5, z], [1.85, 1.2, z], 0.13);
  k.beam(paint, [1.85, 1.15, z], [2.1, 2.1, z], 0.1);
  for (let i = 0; i < 3; i++)
    k.drum(
      pick([neonPink, 0xb08a34, neonBlue], i),
      1.88 + i * 0.06,
      1.36 + i * 0.22,
      z,
      0.16,
      0.16,
      1,
      6,
    );
  for (const s of sides) k.box(teak, s * 0.7 - 0.5, 1.1, z, 0.08, 1, 0.8);
  k.box(finish(0x6a4c74, 'canvas'), -0.5, 1.64, z, 1.9, 0.1, 1.2);
}

/** Bundled bamboo with a full moon in neon at the top. */
function moonGate(k: Kit) {
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      k.beam(
        i === 1 ? 0x8c6c48 : bamboo,
        [s * (1.42 + i * 0.2), 0, 0],
        [s * (1.36 + i * 0.24), 3.5, 0],
        0.12,
      );
    for (const y of [0.7, 2.5]) k.box(0x7a2c5a, s * 1.6, y, 0, 0.72, 0.2, 0.36);
    k.ring(s > 0 ? neonBlue : neonLime, s * 1.62, 1.6, 0.26, 0.34, 0, 0, true);
  }
  for (const y of [2.62, 3.3]) k.beam(bamboo, [-2, y, 0], [2, y, 0], 0.13);
  for (const i of span(4)) k.beam(0x5c4654, [i * 0.42, 2.62, 0], [i * 0.42, 3.3, 0], 0.05);
  k.drum(0xb8a888, 0, 3.6, 0.12, 0.62, 0.08, 1, 14, face);
  k.ring(neonPink, 0, 3.6, 0.16, 0.76, 0, 0, true);
}

/** Tall limestone islands out at sea. */
function karst(k: Kit, i: number) {
  if (i % 2) return;
  const h = 1.8 + (i % 3) * 0.7,
    z = level(i);
  k.drum(0x232250, 0, h / 2, z, 2.2, h, 0.7, 8);
  k.drum(0x1e1d46, 1.9, h * 0.3, z + 1, 1.5, h * 0.6, 0.6, 7);
}

// ---- Tokyo: narrow stacked shopfronts, one tall neon sign each ----

const neon = [0xd2458e, 0x2f9fc0, 0x7a56d0, 0xd07a34];
const towerWall = [0x3c3a56, 0x4a3c4e, 0x34445a, 0x4c4650];

/** Made-up characters: a few strokes in a square, never a real letter. */
function glyph(k: Kit, c: number, [x, y, z]: Spot, size: number, n: number) {
  const bar = (dx: number, dy: number, w: number, h: number) =>
    k.box(c, x + dx * size, y + dy * size, z, w * size, h * size, 0.03, 0, 0, 0, true);
  const odd = n % 2 ? 1 : -1;
  bar(0, 0.3, 0.84, 0.12);
  bar(odd * 0.08, 0.04, 0.13, 0.86);
  bar(odd * -0.06, 0.02, 0.6, 0.12);
  bar(-0.32, -0.34, 0.18, 0.2);
  bar(0.34, n % 3 ? -0.34 : -0.16, 0.18, 0.2);
}

/** One narrow building: a noodle bar or a shop below, small homes above, a dark flat roof. */
function slot(k: Kit, n: number, x: number, w: number, high: number) {
  const glow = pick(neon, n),
    wall = finish(pick(towerWall, n), 'tile');
  k.box(wall, x, high / 2, 0, w, high, 2.4);
  k.box(0x8a4a24, x, 0.8, front + 0.02, w - 0.3, 1.3, 0.04, 0, 0, 0, true);
  k.box(finish(0x33283a, 'timber'), x, 0.34, front + 0.16, w - 0.2, 0.68, 0.34);
  for (const i of span(1))
    k.box(
      pick([0x2c3a72, 0x7c2436], n),
      x + i * w * 0.27,
      1.34,
      front + 0.24,
      w * 0.25,
      0.46,
      0.05,
    );
  k.box(finish(0x26223a, 'steel'), x, 1.72, front + 0.18, w, 0.12, 0.64, 0.16);
  // Two floors of windows, one of them awake.
  for (let floor = 0; floor < 2; floor++) {
    const y = 2.36 + floor * 0.84,
      lit = (n + floor) % 3 === 0;
    if (y + 0.4 > high) break;
    k.box(
      lit ? 0xb06a34 : 0x1a1c30,
      x - w * 0.14,
      y,
      front + 0.02,
      w * 0.56,
      0.5,
      0.04,
      0,
      0,
      0,
      lit,
    );
    k.box(0x5a5a72, x - w * 0.14, y - 0.32, front + 0.1, w * 0.64, 0.08, 0.24);
  }
  // The sign climbs the corner of the building.
  if (n % 2 === 0) {
    const sx = x + w * 0.36;
    k.box(0x14142a, sx, high - 0.5, front + 0.3, 0.5, 2.1, 0.24);
    k.box(glow, sx, high + 0.58, front + 0.3, 0.54, 0.07, 0.28, 0, 0, 0, true);
    for (let i = 0; i < 3; i++)
      glyph(k, glow, [sx, high + 0.2 - i * 0.62, front + 0.44], 0.42, n + i);
  }
  // Roof: a parapet, and one machine or water tank.
  k.box(finish(0x24263c, 'tile'), x, high, 0, w - 0.1, 0.08, 2.3);
  k.box(0x3c3e58, x, high + 0.12, front - 0.08, w, 0.24, 0.16);
  if (n % 3 === 1) k.drum(0x4a5068, x, high + 0.5, -0.4, 0.4, 0.8, 1, 8);
  else {
    k.box(finish(0x4a5068, 'steel'), x - 0.1, high + 0.24, -0.3, 0.8, 0.4, 0.7);
    k.drum(0x1c1e34, x - 0.1, high + 0.46, -0.3, 0.26, 0.05, 1, 8);
  }
}

/** Two narrow buildings side by side, with wires from pole to pole. */
function tokyoBlock(k: Kit, n: number, high: number) {
  slot(k, n * 2, -1.02, 1.94, high);
  slot(k, n * 2 + 1, 0.98, 2, high - 0.5 - (n % 2) * 0.5);
  k.drum(0x3a3648, -2, 1.7, front + 0.3, 0.08, 3.4, 0.8, 6);
  k.box(0x3a3648, -2, 3.1, front + 0.3, 0.1, 0.1, 0.5);
  k.beam(0x14142a, [-2, 3.12, front + 0.48], [0, 2.86, front + 0.48], 0.018);
  k.beam(0x14142a, [0, 2.86, front + 0.48], [2, 3.12, front + 0.48], 0.018);
}

/** The lit arch at the mouth of a shopping street. */
function shoppingArch(k: Kit) {
  for (const s of sides) {
    k.box(finish(0x34305a, 'steel'), s * 1.62, 1.5, 0, 0.5, 3, 0.7);
    k.box(neon[0], s * 1.4, 1.6, 0.37, 0.07, 2.4, 0.04, 0, 0, 0, true);
    k.drum(0x7c2436, s * 1.72, 2.3, 0.6, 0.2, 0.44, 1, 8);
    k.box(neon[1], s * 1.12, 3.16, 0.1, 0.9, 0.1, 0.8, 0, 0, s * -0.42, true);
  }
  k.box(0x1a1838, 0, 3.16, 0, 3.2, 0.72, 0.4);
  k.box(finish(0x34305a, 'steel'), 0, 3.56, 0, 3.4, 0.12, 0.7);
  for (const i of span(1)) glyph(k, neon[0], [i * 0.68, 3.14, 0.23], 0.5, i + 4);
}

/** Office blocks in the dark, with one line of light on every other. */
function officeBlocks(k: Kit, i: number) {
  rooftops(k, i, 0x1c1c38, finish(0x24264a, 'tile'), 2.2);
  if (i % 2) k.box(neon[2], 0.4, 1.6, 9.74 + level(i), 0.1, 1.4, 0.04, 0, 0, 0, true);
}

// ---- Mumbai: a railway viaduct over a market in the rain ----

const soot = 0x6a4438,
  granite = 0x5c5e58,
  tarp = [0x245a80, 0x2a6660, 0x7a5a2c],
  tin = 0x46565a;

/** Two brick arches with shops inside, and a local train standing on top. */
function viaduct(k: Kit, n: number) {
  k.box(finish(soot, 'tile'), 0, 1.3, 0, 4, 2.6, 2.4);
  for (const x of [-1, 1]) {
    k.box(granite, x, 0.75, front, 1.72, 1.5, 0.06);
    k.drum(granite, x, 1.5, front, 0.86, 0.06, 1, 12, face);
    k.box(0x15191e, x, 0.72, front + 0.04, 1.42, 1.5, 0.04);
    k.drum(0x15191e, x, 1.46, front + 0.04, 0.71, 0.04, 1, 12, face);
    k.box(
      finish(pick(tarp, n + (x > 0 ? 1 : 0)), 'canvas'),
      x,
      1.38,
      front + 0.2,
      1.6,
      0.08,
      0.76,
      0.4,
    );
    k.box(finish(0x4c3a30, 'timber'), x, 0.36, front + 0.26, 1.3, 0.5, 0.42);
  }
  k.gem(amber, pick([-1, 1], n), 1, front + 0.42, 0.11, 0.16, 0.11, true);
  k.box(finish(0x3c4446, 'limestone'), 0, 2.6, 0, 4, 0.2, 2.6);
  k.box(finish(soot, 'tile'), 0, 2.82, front + 0.02, 4, 0.34, 0.18);
  // The carriage: maroon and cream, barred windows, one or two still lit.
  k.box(finish(0x6a2c38, 'steel'), 0, 3.3, -0.3, 3.86, 1, 1.5);
  k.box(0x9a8a68, 0, 3.52, 0.46, 3.86, 0.52, 0.03);
  for (const i of span(2)) {
    const lit = (n * 3 + i + 9) % 4 === 0;
    k.box(lit ? 0xb87838 : 0x1c2228, i * 0.74, 3.54, 0.48, 0.5, 0.36, 0.03, 0, 0, 0, lit);
  }
  k.box(finish(0x3c4a4e, 'steel'), 0, 3.86, -0.3, 3.8, 0.14, 1.36);
  k.box(0x525f60, 0, 3.98, -0.3, 1.1, 0.14, 0.6);
}

/** A tin-roofed workshop with a sagging tarp and a black water tank. */
function tinShed(k: Kit, n: number, high: number) {
  const top = high - 0.9;
  k.box(finish(pick([0x3a5458, 0x5a4a40, 0x48505c], n), 'steel'), 0, top / 2, -0.1, 3.9, top, 2.2);
  k.box(0x15191e, 0, 0.78, front - 0.18, 3, 1.4, 0.06);
  for (const i of span(2))
    k.box(
      pick([0x7a5a34, 0x5c4030, 0x4a5a4c], i + 2 + n),
      i * 0.58,
      0.34,
      front + 0.1,
      0.48,
      0.5 + 0.2 * (i & 1),
      0.5,
    );
  k.box(finish(pick(tarp, n), 'canvas'), 0, 1.72, front + 0.02, 3.7, 0.08, 1.14, 0.36);
  for (const s of sides)
    k.beam(0x7a6244, [s * 1.75, 0, front + 0.46], [s * 1.75, 1.54, front + 0.46], 0.05);
  k.gem(amber, 0, 1.24, front + 0.3, 0.11, 0.16, 0.11, true);
  // Two sheets of corrugated roof, patched with a third.
  k.box(finish(tin, 'steel'), -1, top + 0.24, 0, 2, 0.1, 2.7, 0.22);
  k.box(finish(0x5a4238, 'steel'), 1, top + 0.24, 0, 2, 0.1, 2.7, 0.22);
  k.box(finish(pick(tarp, n + 1), 'canvas'), -0.3, top + 0.36, 0.3, 1.2, 0.06, 1.1, 0.22);
  k.drum(0x1e262a, 1.1, top + 0.86, -0.5, 0.52, 0.9, 0.92, 10);
  k.drum(0x2c363a, 1.1, top + 1.36, -0.5, 0.24, 0.1, 1, 8);
}

/** A signal cabin: brick below, a glazed room above, and its lamps on a mast. */
function signalCabin(k: Kit, n: number, high: number) {
  const top = high - 0.8;
  k.box(finish(soot, 'tile'), 0, 0.8, 0, 3.6, 1.6, 2.2);
  k.box(finish(granite, 'limestone'), 0, 1.62, 0.05, 3.8, 0.14, 2.4);
  k.box(finish(0x3a5458, 'timber'), 0, (top + 1.6) / 2, 0, 3.3, top - 1.6, 2);
  for (const i of span(1))
    k.box(i ? 0x1c2a30 : 0xa86c34, i, 2.1, 1.02, 0.84, 0.6, 0.04, 0, 0, 0, !i);
  ridgeRoof(k, finish(tin, 'shingle'), [0, top, 0], 3.9, 0.7, 1.5);
  k.box(0x2c363a, 0, top + 0.76, 0, 3.9, 0.12, 0.2);
  k.box(0x15191e, -1, 0.66, 1.12, 0.7, 1.3, 0.04);
  signalMast(k, 1.6, front + 0.2, 3.4, n % 8 < 4 ? 0x4fb07a : amber);
}

/** Railway lamps on a post: only green or amber, so nobody reads one as a warning. */
function signalMast(k: Kit, x: number, z: number, high: number, lamp: number) {
  k.beam(0x3c4a4e, [x, 0, z], [x, high, z], 0.07);
  k.box(0x15191e, x, high - 0.3, z + 0.06, 0.32, 0.8, 0.16);
  k.drum(lamp, x, high - 0.12, z + 0.16, 0.11, 0.05, 1, 8, face, 0, 0, true);
  k.drum(0x2c363a, x, high - 0.46, z + 0.16, 0.11, 0.05, 1, 8, face);
}

/** An iron footbridge that ends in a covered stair. */
function footbridge(k: Kit, n: number) {
  tinShed(k, n, 2.6);
  for (const x of [-1.7, 1.7])
    for (const z of [-0.6, 0.9]) k.box(finish(0x3a4a4c, 'steel'), x, 1.6, z, 0.18, 3.2, 0.18);
  k.box(finish(0x5a4238, 'timber'), 0, 2.7, 0.15, 4, 0.14, 1.6);
  for (const z of [-0.6, 0.94]) {
    k.box(0x4a5c5e, 0, 3.36, z, 4, 0.1, 0.1);
    for (const i of span(1))
      k.beam(0x4a5c5e, [i * 1.32 - 0.6, 2.76, z], [i * 1.32 + 0.6, 3.34, z], 0.045);
  }
}

/** A brick railway arch, with a signal on each side and the line running over it. */
function railArch(k: Kit) {
  for (const s of sides) {
    k.box(finish(soot, 'tile'), s * 1.64, 1.3, 0, 0.66, 2.6, 2.2);
    k.box(granite, s * 1.64, 0.2, 0.05, 0.74, 0.4, 2.3);
    k.box(granite, s * 1.64, 2.1, 0.05, 0.74, 0.16, 2.3);
    k.beam(granite, [s * 1.4, 2.32, 1.1], [s * 0.7, 2.7, 1.1], 0.13);
    signalMast(k, s * 1.66, 1.16, 3.5, s > 0 ? 0x4fb07a : amber);
  }
  k.box(finish(soot, 'tile'), 0, 2.86, 0, 3.96, 0.6, 2.2);
  k.box(finish(0x3c4446, 'limestone'), 0, 3.2, 0, 4, 0.14, 2.4);
  for (const z of [-0.5, 0.2]) k.box(steel, 0, 3.32, z, 4, 0.08, 0.1);
  k.box(finish(soot, 'tile'), 0, 3.42, 1.08, 4, 0.36, 0.18);
}

/** Mill sheds with saw-tooth roofs, and a chimney here and there. */
function mills(k: Kit, i: number) {
  const z = 5 + level(i);
  k.box(0x1c2a2e, 0, 0.8, z, 8.4, 1.6, 9);
  for (const x of [-3.15, -1.05, 1.05, 3.15])
    k.box(finish(0x2a3c40, 'steel'), x, 1.8, z, 2.1, 0.12, 9, 0, 0, 0.26);
  if (i % 3 === 0) k.drum(0x3a2e2c, 2.1, 2.2, z + 2, 0.5, 4.4, 0.7, 8);
}

// ---- Seoul: glass towers round an open-air concert ----

const glass = [0x383466, 0x2c4060, 0x483262],
  stageLight = [0xb8489c, 0x4a86c8, 0x8258c8];

/** A big screen in a dark frame, showing nothing but bars of light. */
function screen(k: Kit, n: number, [x, y, z]: Spot, w: number, h: number) {
  const bars = Math.round(w / 0.4);
  k.box(0x100e20, x, y, z, w + 0.24, h + 0.24, 0.16);
  for (let i = 0; i < bars; i++) {
    const tall = h * (0.24 + 0.66 * Math.abs(Math.sin(n * 1.7 + i * 0.9)));
    k.box(
      pick(stageLight, i < bars / 2 ? n : n + 1),
      x + ((i + 0.5) / bars - 0.5) * w,
      y - h / 2 + tall / 2,
      z + 0.1,
      (w / bars) * 0.62,
      tall,
      0.03,
      0,
      0,
      0,
      true,
    );
  }
}

/** A flat roof with a dark deck and a plant room. */
function towerRoof(k: Kit, high: number, w: number, x = 0) {
  k.box(finish(0x1e1c38, 'tile'), x, high, 0, w - 0.1, 0.08, 2.3);
  k.box(0x3c3a60, x, high + 0.08, front - 0.06, w, 0.2, 0.14);
  k.box(finish(0x2c2a4a, 'steel'), x - 0.3, high + 0.24, -0.4, w * 0.4, 0.44, 0.9);
}

/** A tower that is mostly one screen, over ticket windows. */
function screenTower(k: Kit, n: number, high: number) {
  k.box(finish(pick(glass, n), 'glass'), 0, high / 2, 0, 3.94, high, 2.4);
  k.box(0x15132a, 0, 0.68, front + 0.02, 3.4, 1.1, 0.06);
  for (const i of span(1))
    k.box(i ? 0x2c3a5c : 0xb07a48, i * 1.1, 0.84, front + 0.07, 0.8, 0.5, 0.04, 0, 0, 0, !i);
  k.box(finish(0x3c3a60, 'steel'), 0, 1.36, front + 0.2, 3.94, 0.12, 0.56);
  k.box(pick(stageLight, n), 0, 1.36, front + 0.5, 3.94, 0.06, 0.04, 0, 0, 0, true);
  screen(k, n, [0, high - 1.24, front + 0.1], 3, 1.7);
  towerRoof(k, high, 3.94);
}

/** Two slim towers with a bridge between them, and a rack of light sticks in the gap. */
function twinTowers(k: Kit, n: number, high: number) {
  const second = high - 0.8;
  k.box(finish(pick(glass, n), 'glass'), -1.24, high / 2, 0, 1.46, high, 2.4);
  k.box(finish(pick(glass, n + 1), 'glass'), 1.24, second / 2, 0, 1.46, second, 2.4);
  k.box(0x15132a, 0, 1, -0.9, 1.1, 2, 0.4);
  k.box(finish(0x3c3a60, 'steel'), 0, 2.3, 0.2, 1.1, 0.5, 1.2);
  towerRoof(k, high, 1.46, -1.24);
  towerRoof(k, second, 1.46, 1.24);
  k.box(
    pick(stageLight, n),
    -0.54,
    high / 2 + 0.4,
    front + 0.02,
    0.07,
    high - 1,
    0.04,
    0,
    0,
    0,
    true,
  );
  k.box(
    pick(stageLight, n + 1),
    1.94,
    second / 2 + 0.2,
    front + 0.02,
    0.07,
    second - 1,
    0.04,
    0,
    0,
    0,
    true,
  );
  // Light sticks for sale.
  k.box(finish(0x3c3a60, 'steel'), 0, 0.42, front, 1.9, 0.84, 0.6);
  for (const i of span(2)) {
    k.box(0x8a86a4, i * 0.34, 0.96, front, 0.07, 0.3, 0.07);
    k.bud(pick(stageLight, i + 2), i * 0.34, 1.2, front, 0.15, true);
  }
}

/** A round glass hall with a band of light under its roof. */
function hall(k: Kit, n: number, high: number) {
  const top = high - 0.9;
  k.box(finish(0x24223e, 'tile'), 0, 0.3, 0, 3.94, 0.6, 2.4);
  k.drum(finish(pick(glass, n + 1), 'glass'), 0, top / 2 + 0.3, -0.5, 1.84, top - 0.6, 1, 14);
  k.drum(pick(stageLight, n), 0, top - 0.02, -0.5, 1.9, 0.09, 1, 14, 0, 0, 0, true);
  k.drum(0x34325a, 0, top + 0.16, -0.5, 2, 0.26, 0.9, 14);
  k.drum(finish(0x1e1c38, 'tile'), 0, top + 0.34, -0.5, 1.6, 0.14, 0.7, 14);
  k.box(0x15132a, 0, 0.98, 1.24, 1.2, 1, 0.3);
  k.box(0xb07a48, 0, 1, 1.41, 0.8, 0.7, 0.03, 0, 0, 0, true);
  // A hanging banner on each side of the doors.
  for (const s of sides) {
    k.box(0x15132a, s * 1.62, 1.5, front, 0.6, 2.4, 0.12);
    k.box(pick(stageLight, n + 1), s * 1.62, 1.8, front + 0.08, 0.4, 0.5, 0.03, 0, 0, 0, true);
    k.box(0x4a4478, s * 1.62, 0.98, front + 0.08, 0.4, 0.9, 0.03);
  }
}

/** A stage truss with four moving lamps. */
function trussGate(k: Kit) {
  const bar = 0x565672;
  for (const s of sides) {
    for (const x of [1.36, 1.84]) k.box(bar, s * x, 1.8, 0.2, 0.1, 3.6, 0.1);
    for (let i = 0; i < 4; i++)
      k.beam(
        bar,
        [s * (i % 2 ? 1.36 : 1.84), 0.3 + i * 0.8, 0.2],
        [s * (i % 2 ? 1.84 : 1.36), 1.1 + i * 0.8, 0.2],
        0.04,
      );
    k.box(finish(0x24223e, 'steel'), s * 1.6, 0.2, 0.2, 0.7, 0.4, 0.9);
  }
  for (const y of [3.1, 3.6]) k.box(bar, 0, y, 0.2, 3.9, 0.1, 0.1);
  for (const i of span(3))
    k.beam(bar, [i * 0.52 - 0.24, 3.1, 0.2], [i * 0.52 + 0.24, 3.6, 0.2], 0.04);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    const c = pick(stageLight, x < 0 ? 0 : 1);
    k.drum(0x1a1830, x, 2.84, 0.34, 0.2, 0.36, 0.7, 8, -0.5);
    k.drum(c, x, 2.68, 0.44, 0.19, 0.05, 1, 8, -0.5, 0, 0, true);
  }
  k.box(0x15132a, 0, 3.94, 0.2, 2.2, 0.5, 0.2);
  for (const i of span(2))
    k.box(stageLight[0], i * 0.4, 3.94, 0.32, 0.2, 0.36 - Math.abs(i) * 0.1, 0.03, 0, 0, 0, true);
}

/** Dark towers, every other one with a lit crown. */
function skyline(k: Kit, i: number) {
  rooftops(k, i, 0x201c3e, finish(0x2a264e, 'tile'), 2.4);
  if (i % 2) k.box(stageLight[2], 2.1, 2.3, 9.74 + level(i), 3.6, 0.08, 0.04, 0, 0, 0, true);
}

// ---- Jaipur: the honeycomb palace front ----

const rose = [0x8e4a4a, 0x98544c, 0x84424c],
  blush = 0xa06c5c,
  coral = 0x9a5a50,
  peacock = 0x1c5a68;

/** One small bay window under its own dome: the cell the whole palace is built from. */
function cell(k: Kit, x: number, y: number, z: number, w: number, lit: boolean, wall: Paint) {
  k.drum(wall, x, y, z, w * 0.5, 0.7, 1, 6);
  k.box(lit ? 0xb86a30 : 0x2c1626, x, y - 0.06, z + w * 0.44, w * 0.42, 0.5, 0.04, 0, 0, 0, lit);
  k.drum(coral, x, y + 0.42, z, w * 0.5, 0.18, 0.3, 6);
}

/** A screen of little windows that steps up to a crown. */
function palace(k: Kit, n: number, high: number) {
  const wall = finish(pick(rose, n), 'limestone');
  k.box(wall, 0, high * 0.36, -0.3, 3.98, high * 0.72, 1.8);
  k.box(finish(0x6a343c, 'tile'), 0, high * 0.72, -0.3, 3.9, 0.08, 1.7);
  k.box(wall, 0, high / 2, 0.8, 3.98, high, 0.7);
  k.box(wall, 0, high + 0.42, 0.8, 2.3, 0.84, 0.6);
  // Peacock-blue niches at street level.
  for (const x of [-1.32, 0, 1.32]) {
    pointed(k, blush, [x, 0, front - 0.02], 1.02, 0.86);
    pointed(k, x ? peacock : 0x2c1626, [x, 0.06, front], 0.78, 0.76);
  }
  k.gem(amber, 0, 0.7, front + 0.1, 0.1, 0.18, 0.1, true);
  for (const y of [1.36, 2.38, high]) k.box(blush, 0, y, front - 0.08, 4, 0.1, 0.36);
  for (let row = 0; row < 2; row++)
    for (const i of span(1))
      cell(k, i * 1.3, 1.82 + row, front - 0.04, 1, (i * 2 + row * 5 + n + 2) % 5 === 0, wall);
  for (const s of sides) {
    cell(k, s * 0.5, high + 0.4, front - 0.1, 0.8, false, wall);
    k.gem(gold, s * 1.72, high + 0.26, 0.9, 0.09, 0.3, 0.09);
  }
  k.drum(coral, 0, high + 1, 0.8, 0.86, 0.34, 0.2, 8);
  k.gem(gold, 0, high + 1.34, 0.8, 0.07, 0.28, 0.07);
}

/** A garden pavilion: three scalloped arches, and a big dome between two small ones. */
function pavilion(k: Kit, n: number) {
  const wall = finish(pick(rose, n + 1), 'limestone'),
    top = 2.3;
  k.box(wall, 0, top / 2, 0, 3.98, top, 2.4);
  for (const x of [-1.27, 0, 1.27]) {
    pointed(k, blush, [x, 0, front], 1.08, 1.24);
    pointed(k, 0x2c1626, [x, 0, front + 0.03], 0.86, 1.18);
    k.box(finish(peacock, 'brocade'), x, 1.98, front + 0.02, 1, 0.24, 0.05);
  }
  k.box(ember, 0, 0.5, front + 0.06, 0.4, 0.9, 0.03, 0, 0, 0, true);
  k.box(blush, 0, top, 0.02, 4.06, 0.12, 2.56);
  k.box(finish(0x6a343c, 'tile'), 0, top + 0.05, 0, 3.7, 0.08, 2.2);
  kiosk(k, [0, top, 0.1], 0.84, blush, peacock);
  for (const s of sides) kiosk(k, [s * 1.5, top, 0.6], 0.38, blush, pick(rose, n));
}

/** A peacock's open tail. */
function fan(k: Kit, x: number, y: number, z: number, size: number, n: number) {
  for (const i of span(n)) {
    const a = i * (1.36 / n),
      u = Math.sin(a) * size,
      v = Math.cos(a) * size;
    k.gem(
      i & 1 ? 0x1f6a5c : peacock,
      x + u * 0.55,
      y + v * 0.55,
      z,
      0.13 * size,
      0.56 * size,
      0.05,
      false,
      -a,
    );
    k.bud(0x9c7a30, x + u * 0.92, y + v * 0.92, z + 0.05, 0.08 * size);
  }
  k.gem(0x2a7f96, x, y + 0.14 * size, z + 0.12, 0.16 * size, 0.36 * size, 0.14);
}

/** A scalloped arch with peacocks over it. */
function peacockGate(k: Kit) {
  const wall = finish(rose[0], 'limestone');
  for (const s of sides) {
    k.box(wall, s * 1.64, 1.7, 0, 0.66, 3.4, 1.2);
    k.box(blush, s * 1.64, 0.2, 0, 0.78, 0.4, 1.34);
    pointed(k, peacock, [s * 1.64, 0.6, 0.62], 0.38, 1.3);
    k.gem(amber, s * 1.64, 1.1, 0.72, 0.09, 0.18, 0.09, true);
    fan(k, s * 1.64, 3.5, 0.3, 0.72, 2);
  }
  k.box(wall, 0, 3.1, 0, 2.7, 0.9, 1.1);
  k.box(blush, 0, 3.54, 0, 3.98, 0.14, 1.3);
  // Scallops round the opening.
  for (const i of span(3)) {
    const a = i * 0.46;
    k.drum(blush, Math.sin(a) * 1.34, 2.42 + Math.cos(a) * 0.62, 0.54, 0.32, 0.1, 1, 8, face);
  }
  fan(k, 0, 3.6, 0.3, 1.16, 4);
}

/** Rose rooftops, and the wall of the hill fort above them. */
function hillFort(k: Kit, i: number) {
  rooftops(k, i, 0x32202a, finish(0x3c2630, 'tile'), 1.7);
  k.box(0x3a2430, 0, 1.6, level(i) - 3, 8.4, 3.2, 0.8);
  k.drum(0x442a36, 0, 1.9, level(i) - 2.6, 1, 3.8, 0.9, 8);
}

// ---- Bangkok: teak houses on stilts over the canal ----

const teakWall = [0x5a3a2a, 0x66452e, 0x4e3a34],
  tiles = [0x2c5a44, 0x7a3c26, 0x33505a],
  bargeboard = 0x9c6c2a;

/** A steep Thai roof: two layers, gold edges, and a horn at the front of the ridge. */
function thaiRoof(k: Kit, c: number, [x, y, z]: Spot, reach: number, rise: number, deep: number) {
  gableRoof(k, finish(c, 'shingle'), [x, y, z], reach, rise, deep);
  gableRoof(
    k,
    finish(c, 'shingle'),
    [x, y + rise * 0.42, z],
    reach * 0.72,
    rise * 0.72,
    deep * 0.72,
  );
  const edge = z + deep / 2 + 0.03,
    top = y + rise + 0.05;
  k.drum(
    finish(0x4a2a24, 'timber'),
    x,
    y + rise * 0.36,
    edge - 0.2,
    rise * 0.66,
    0.06,
    1,
    3,
    -face,
  );
  for (const s of sides) {
    k.beam(bargeboard, [x + s * (reach + 0.05), y - 0.02, edge], [x, top, edge], 0.07);
    k.beam(
      bargeboard,
      [x + s * (reach + 0.02), y, edge],
      [x + s * (reach + 0.26), y + 0.3, edge],
      0.06,
    );
  }
  k.beam(bargeboard, [x, top - 0.05, edge], [x, top + 0.5, edge + 0.2], 0.06);
}

/** A sampan loaded for the morning market. */
function sampan(k: Kit, x: number, z: number, n: number, reach = 1.3) {
  k.orb(finish(0x4a3226, 'timber'), x, 0.2, z, reach, 0.3, 0.36);
  k.orb(0x2a1e1c, x, 0.3, z, reach * 0.88, 0.24, 0.28);
  for (const i of span(2))
    k.bud(pick([0x9a6a24, 0x4a7a44, 0x8c3a34], i + 2 + n), x + i * reach * 0.3, 0.5, z, 0.19);
}

/** Deck, posts and steps down to the water. */
function stilts(k: Kit) {
  const timber = finish(0x5c4430, 'timber');
  for (const x of [-1.7, 0, 1.7]) k.box(teak, x, 0.4, 0.66, 0.18, 0.9, 0.18);
  k.box(timber, 0, 0.8, -0.2, 3.9, 0.14, 2);
  k.box(0x7a5a3a, 0, 0.84, 0.8, 3.9, 0.12, 0.12);
  for (const s of sides) k.box(teak, s * 1.86, 1.2, 0.74, 0.12, 0.7, 0.12);
}

/** A family house, gable to the canal, with a lantern under the horn. */
function stiltHouse(k: Kit, n: number, high: number) {
  const eaves = high - 1.7;
  stilts(k);
  k.box(
    finish(pick(teakWall, n), 'timber'),
    0,
    (eaves + 0.8) / 2,
    -0.4,
    2.5,
    eaves - 0.8 + 0.2,
    1.6,
  );
  k.box(0x2a1a18, 0, 1.3, 0.42, 0.7, 0.9, 0.04);
  for (const s of sides)
    k.box(s > 0 ? 0xa8642c : 0x2a1a18, s * 0.86, 1.42, 0.42, 0.44, 0.5, 0.04, 0, 0, 0, s > 0);
  thaiRoof(k, pick(tiles, n), [0, eaves, -0.2], 1.62, 1.7, 2.3);
  k.drum(amber, 0, eaves - 0.24, 0.94, 0.15, 0.24, 1.1, 6, 0, 0, 0, true);
  sampan(k, 0.1, 1.24, n);
}

/** An open canal shop under a long low roof, with a parasol boat in front. */
function canalShop(k: Kit, n: number) {
  stilts(k);
  k.box(finish(pick(teakWall, n), 'timber'), 0, 1.5, -1, 3.8, 1.4, 0.2);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) k.box(teak, x, 1.5, 0.6, 0.13, 1.4, 0.13);
  k.box(finish(0x7a5a3a, 'wicker'), 0, 1.04, 0.2, 3.3, 0.36, 0.7);
  for (const i of span(3))
    k.bud(pick([0x8c3a34, 0x9a6a24, 0x4a7a44], i + 3 + n), i * 0.48, 1.3, 0.24, 0.2);
  ridgeRoof(k, finish(pick(tiles, n), 'shingle'), [0, 2.1, -0.2], 4, 1, 1.5);
  k.box(bargeboard, 0, 3.14, -0.2, 4, 0.12, 0.16);
  for (const s of sides) k.beam(bargeboard, [s * 1.9, 3.12, -0.2], [s * 2, 3.6, -0.2], 0.06);
  for (const s of sides) k.drum(amber, s * 1.2, 1.86, 0.9, 0.13, 0.22, 1.1, 6, 0, 0, 0, true);
  sampan(k, -0.3, 1.24, n + 1, 1.5);
  k.beam(teak, [0.9, 0.3, 1.16], [0.9, 1.7, 1.16], 0.035);
  k.drum(
    finish(pick([0x7a3a34, 0x8a6a34], n >> 1), 'canvas'),
    0.9,
    1.68,
    1.16,
    0.54,
    0.28,
    0.08,
    8,
  );
}

/** A pier gate under a small temple roof. */
function pierGate(k: Kit) {
  for (const s of sides) {
    for (const z of [-0.4, 0.5])
      k.drum(finish(0x6a3426, 'lacquer'), s * 1.6, 1.4, z, 0.17, 2.8, 0.9, 8);
    k.box(bargeboard, s * 1.6, 2.44, 0.05, 0.44, 0.14, 1.4);
    k.box(finish(0x5c4430, 'timber'), s * 1.6, 0.24, 0.05, 0.62, 0.48, 1.5);
    k.drum(amber, s * 1.6, 1.96, 0.82, 0.16, 0.28, 1.1, 6, 0, 0, 0, true);
  }
  k.box(finish(0x6a3426, 'lacquer'), 0, 2.72, 0.05, 3.9, 0.22, 1.2);
  thaiRoof(k, tiles[1], [0, 2.84, 0], 2, 1.3, 1.7);
}

/** A stepped river temple across the water, and low wooded banks. */
function prang(k: Kit, i: number) {
  const z = level(i);
  if (i % 3 === 1) {
    k.drum(0x24403e, 0, 0.6, z, 2.4, 1.2, 0.7, 8);
    k.drum(0x2c4a48, 0, 2.2, z, 1.2, 2.4, 0.3, 8);
  } else k.drum(0x1a3632, 0, 0.5, z, 3.4, 1, 0.5, 9);
}

// ---- Kyoto: wooden townhouses up to the shrine ----

const cedar = [0x4a342c, 0x54392c, 0x3e302e],
  kawara = 0x343e4e,
  vermilion = 0x9c3a24,
  maple = [0x6e2a22, 0x80401f, 0x5a2228];

/** A paper lantern on its cord. */
function chochin(k: Kit, x: number, y: number, z: number, c = 0xc87436) {
  k.drum(c, x, y, z, 0.17, 0.34, 1, 8, 0, 0, 0, true);
  for (const s of sides) k.drum(0x1c1a22, x, y + s * 0.19, z, 0.12, 0.05, 1, 8);
}

/** Dark tiles, a thick ridge, and an end tile on each side. */
function tiledRoof(k: Kit, [x, y, z]: Spot, w: number, rise: number, reach: number) {
  ridgeRoof(k, finish(kawara, 'shingle'), [x, y, z], w, rise, reach);
  k.box(0x4a5568, x, y + rise + 0.08, z, w, 0.18, 0.24);
  for (const s of sides)
    k.gem(0x5a6678, x + s * (w / 2 - 0.05), y + rise + 0.16, z, 0.1, 0.24, 0.18);
}

/** A townhouse: lattice front, a low tiled eave, and slit windows under the main roof. */
function machiya(k: Kit, n: number, high: number) {
  const top = high - 0.8,
    wood = finish(pick(cedar, n), 'timber');
  k.box(wood, 0, 0.95, 0, 3.9, 1.9, 2.4);
  k.box(finish(0x6a5a4c, 'limestone'), 0, (top + 1.9) / 2, -0.2, 3.8, top - 1.9, 1.9);
  // Warm light behind the lattice, and a cloth over the door.
  k.box(0x9c5a28, -0.7, 0.92, front + 0.02, 2.1, 0.86, 0.04, 0, 0, 0, true);
  for (let i = 0; i < 9; i++) k.box(0x2c2022, -1.7 + i * 0.25, 0.92, front + 0.07, 0.1, 1, 0.05);
  k.box(0x1c1a22, 1.18, 0.78, front + 0.02, 1.1, 1.5, 0.04);
  for (const i of span(1))
    k.box(pick([0x26345c, 0x6a2430], n), 1.18 + i * 0.35, 1.32, front + 0.1, 0.33, 0.52, 0.04);
  k.box(finish(kawara, 'shingle'), 0, 1.98, front + 0.04, 4, 0.12, 0.98, 0.42);
  for (const s of sides) k.box(0x1c1a22, s * 0.95, 2.42, 0.78, 1, 0.24, 0.04);
  tiledRoof(k, [0, top, -0.2], 4, 0.8, 1.6);
  chochin(k, 0.46, 1.34, front + 0.32);
  if (n % 2) chochin(k, 1.9, 1.34, front + 0.32, 0x9a3428);
}

/** A walled garden with a maple and a stone lantern. */
function mapleGarden(k: Kit, n: number) {
  k.box(finish(0x22382c, 'canvas'), 0, 0.03, -0.3, 3.98, 0.06, 2);
  k.box(finish(0x6a5a4c, 'limestone'), 0, 0.6, 0.86, 3.98, 1.2, 0.3);
  k.box(0x3a2c2a, 0, 0.3, 1.02, 3.98, 0.5, 0.04);
  ridgeRoof(k, finish(kawara, 'shingle'), [0, 1.2, 0.86], 4, 0.26, 0.44);
  k.box(0x4a5568, 0, 1.5, 0.86, 4, 0.12, 0.16);
  // The maple leans over the wall.
  k.beam(0x2e2224, [0.3, 0, -0.4], [0, 1.9, -0.2], 0.13);
  k.beam(0x2e2224, [0.1, 1.4, -0.25], [0.9, 2.5, 0], 0.08);
  k.beam(0x2e2224, [0, 1.8, -0.2], [-0.8, 2.6, 0], 0.08);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + n,
      r = 0.42 * Math.sqrt(i);
    k.bud(
      pick(maple, i + n),
      Math.cos(a) * r * 1.3,
      2.95 - r * 0.3 + 0.2 * (i % 2),
      Math.sin(a) * r * 0.9 - 0.2,
      0.58,
    );
  }
  k.drum(0x5c5e62, -1.5, 1.7, 0.86, 0.13, 0.6, 1, 6);
  k.box(amber, -1.5, 2.08, 0.86, 0.26, 0.24, 0.26, 0, 0, 0, true);
  k.drum(0x5c5e62, -1.5, 2.3, 0.86, 0.36, 0.22, 0.2, 6);
}

/** The shrine gate, wide enough to walk through. */
function torii(k: Kit) {
  const paint = finish(vermilion, 'lacquer');
  for (const s of sides) {
    k.drum(paint, s * 1.56, 1.7, 0.3, 0.2, 3.4, 0.86, 10);
    k.drum(0x1c1a22, s * 1.56, 0.24, 0.3, 0.29, 0.48, 0.9, 10);
    k.box(paint, s * 1.3, 3.56, 0.3, 1.5, 0.24, 0.44, 0, 0, s * 0.1);
    k.box(finish(kawara, 'shingle'), s * 1.32, 3.76, 0.3, 1.66, 0.16, 0.66, 0, 0, s * 0.1);
    chochin(k, s * 1.12, 2.44, 0.5);
  }
  k.box(paint, 0, 3.48, 0.3, 1.4, 0.24, 0.44);
  k.box(finish(kawara, 'shingle'), 0, 3.69, 0.3, 1.4, 0.16, 0.66);
  k.box(paint, 0, 2.84, 0.3, 3.9, 0.22, 0.28);
  k.box(0x1c1a22, 0, 3.16, 0.42, 0.4, 0.5, 0.12);
  k.gem(bargeboard, 0, 3.16, 0.5, 0.11, 0.18, 0.03);
}

/** Tiled roofs in rows, and a pagoda standing over them. */
function pagoda(k: Kit, i: number) {
  const z = 7 + level(i);
  for (const row of [0, 1]) {
    k.box(0x201c22, 0, 0.8, z - row * 5, 8.4, 1.6, 3.4);
    ridgeRoof(k, finish(0x1f2532, 'shingle'), [0, 1.6 + row * 0.3, z - row * 5], 8.4, 0.9, 2.2);
  }
  if (i % 4 !== 1) return;
  for (let tier = 0; tier < 4; tier++) {
    const r = 2 - tier * 0.3,
      y = 1.6 + tier * 1.1;
    k.box(0x4a2a28, 0, y, z - 1, r * 0.8, 1, r * 0.8);
    k.drum(finish(0x2f3848, 'shingle'), 0, y + 0.6, z - 1, r, 0.4, 0.45, 4, 0, corner);
  }
}

export const asianStreets: Record<string, Street> = {
  wedding: {
    house: (k, n, high) => (n % 3 === 2 ? marquee(k, n) : haveli(k, n, high)),
    rise: [3.4, 0.4],
    arch: baraatGate,
    far: backCourts,
    air: { haze: 0x2c1626, sky: ['#180d20', '#34162e', '#5a2c34'] },
  },
  bali: {
    house: (k, n, high, side) =>
      side === 'east' ? balinesePier(k, n) : pick([meru, templeGarden, bale], n)(k, n, high),
    rise: [3.6, 0.5],
    arch: candiBentar,
    far: volcano,
    air: { haze: 0x122c2e, sky: ['#071a24', '#0f2e32', '#2a4a40'] },
  },
  moon: {
    house: (k, n, _high, side) =>
      side === 'west' ? longtail(k, n) : pick([beachBar, soundStack, beachBar, chillDeck], n)(k, n),
    rise: [3.4, 0],
    arch: moonGate,
    far: karst,
    air: { haze: 0x1c1638, sky: ['#0a0a22', '#1c1440', '#40205a'] },
  },
  tokyo: {
    house: tokyoBlock,
    rise: [3.8, 0.6],
    arch: shoppingArch,
    far: officeBlocks,
    air: { haze: 0x17152e, sky: ['#0a0a20', '#1a1638', '#3a2050'] },
  },
  depot: {
    house: (k, n, high, side) =>
      side === 'north'
        ? viaduct(k, n)
        : pick([tinShed, signalCabin, tinShed, footbridge], n)(k, n, high),
    rise: [3.3, 0.5],
    arch: railArch,
    far: mills,
    air: { haze: 0x142226, sky: ['#0a1418', '#14262a', '#30403c'] },
  },
  seoul: {
    house: (k, n, high) => pick([screenTower, twinTowers, hall], n)(k, n, high),
    rise: [3.9, 0.6],
    arch: trussGate,
    far: skyline,
    air: { haze: 0x1b142e, sky: ['#0c0a20', '#1e1638', '#402252'] },
  },
  jaipur: {
    house: (k, n, high) => (n % 3 === 1 ? pavilion(k, n) : palace(k, n, high)),
    rise: [3.3, 0.2],
    arch: peacockGate,
    far: hillFort,
    air: { haze: 0x2a1722, sky: ['#160d1c', '#32182a', '#5a3038'] },
  },
  bangkok: {
    house: (k, n, high) => (n % 2 ? stiltHouse(k, n, high) : canalShop(k, n)),
    rise: [3.7, 0.4],
    arch: pierGate,
    far: prang,
    air: { haze: 0x12282c, sky: ['#08161e', '#10282e', '#2e4238'] },
  },
  kyoto: {
    house: (k, n, high) => (n % 3 === 2 ? mapleGarden(k, n) : machiya(k, n, high)),
    rise: [3.2, 0.3],
    arch: torii,
    far: pagoda,
    air: { haze: 0x1c1c28, sky: ['#0c0e1a', '#1e1c2c', '#4a2c2c'] },
  },
};
