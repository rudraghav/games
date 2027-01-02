import { type Scene } from 'three';
import {
  Kit,
  brass,
  finish,
  cream,
  gold,
  ink,
  moon,
  pool,
  shade,
  sides,
  slate,
  steel,
  teak,
} from '../arcade-kit/scenery-kit';
import type { Arena } from './types';

const copper = 0xc97b41,
  ember = 0xff7826,
  turquoise = 0x409989;

// Shop marquees and the matching security barrier share a construction
// tradition. The amber press and turquoise counter always have the same role.
function styleFor(id: string) {
  switch (id) {
    case 'wedding':
    case 'jaipur':
    case 'charminar':
    case 'mexico':
      return 'silk';
    case 'moon':
    case 'bali':
    case 'bangkok':
    case 'rio':
    case 'miami':
      return 'bamboo';
    case 'paris':
    case 'rome':
    case 'cairo':
    case 'venice':
    case 'santorini':
      return 'stone';
    case 'tokyo':
    case 'seoul':
    case 'vegas':
    case 'berlin':
      return 'neon';
    case 'dubai':
    case 'singapore':
    case 'sydney':
      return 'glass';
    case 'kyoto':
      return 'tile';
    default:
      return 'steel';
  }
}

export function stations(k: Kit, a: Arena) {
  const style = styleFor(a.id);
  const vintage = style === 'silk' || style === 'stone' || style === 'tile';
  const shell = vintage ? teak : style === 'bamboo' ? brass : slate;
  const trim = style === 'glass' ? cream : vintage ? gold : steel;
  const { press, shop } = a;
  k.place(press.x, press.y);
  // Furnace mouth, counterweighted hammer, heat shield and a pair of bellows.
  k.drum(shade, 0, 0.067, 0, 1.1, 0.134, 1, 12);
  k.drum(shell, 0, 0.23, 0, 1.02, 0.25, 0.86, 12);
  k.ring(copper, 0, 0.326, 0, 0.88);
  k.bevel(finish(ink, 'grille'), 0, 0.5, -0.04, 1.63, 0.46, 1.27);
  for (const s of sides) {
    const x = s * 0.64;
    k.drum(steel, x, 1.12, -0.48, 0.114, 1.18, 1, 8);
    k.drum(copper, x, 1.38, -0.48, 0.165, 0.56, 1, 8);
    k.drum(ember, x, 1.2, -0.48, 0.18, 0.078, 1, 8, 0, 0, 0, true);
    k.beam(brass, [x, 0.51, 0.37], [x, 1.01, -0.48], 0.077);
    k.drum(shade, x, 0.73, 0.03, 0.202, 0.64, 1, 8, Math.PI / 2);
    for (let j = 0; j < 3; j++)
      k.drum(steel, x, 0.73, 0.16 - j * 0.17, 0.223, 0.06, 1, 8, Math.PI / 2);
    k.bud(ember, x, 0.72, 0.36, 0.089, true);
  }
  k.bevel(finish(copper, 'brass'), 0, 1.67, -0.49, 1.73, 0.32, 0.65);
  k.bevel(finish(ink, 'grille'), 0, 1.844, -0.49, 1.18, 0.097, 0.43);
  for (const s of sides) k.drum(gold, 0.67 * s, 1.856, -0.48, 0.083, 0.114, 1, 6);
  for (let j = -2; j <= 2; j++)
    k.box(gold, j * 0.197, 1.901, -0.49, 0.086, 0.025, 0.29, 0, -0.44, 0, true);
  k.drum(steel, 0, 1.344, -0.36, 0.178, 0.51, 1, 8);
  k.bevel(ink, 0, 1.12, -0.277, 0.76, 0.24, 0.524);
  k.bevel(finish(copper, 'brass'), 0, 0.758, 0.231, 1.085, 0.147, 0.723);
  k.box(ember, 0, 0.836, 0.24, 0.876, 0.037, 0.553, 0, 0, 0, true);
  for (let i = -2; i <= 2; i++)
    k.box(moon, 0.165 * i, 0.867, 0.24, 0.066, 0.031, 0.45, 0, 0, 0, true);
  // A recessed vent suggests heat from below when viewed from the south.
  for (let i = -3; i <= 3; i++)
    k.box(i % 2 ? ember : brass, 0.15 * i, 0.504, 0.599, 0.073, 0.198, 0.062, 0, 0, 0, !!(i % 2));

  k.place(shop.x, shop.y);
  k.bevel(shade, 0, 0.122, 0, 2.13, 0.244, 1.51);
  k.bevel(
    finish(shell, vintage ? 'timber' : style === 'bamboo' ? 'wicker' : 'steel'),
    0,
    0.44,
    -0.035,
    1.88,
    0.596,
    1.23,
  );
  k.box(pool, 0, 0.598, 0.58, 1.63, 0.072, 0.06, 0, 0, 0, true);
  k.bevel(trim, 0, 0.772, 0.144, 2.024, 0.153, 1.194);
  for (const s of sides) {
    k.drum(trim, s * 0.827, 1.191, -0.537, 0.094, 1.379, 1, 8);
    k.drum(ink, s * 0.827, 1.437, -0.537, 0.132, 0.18, 1, 8);
    k.bud(pool, s * 0.827, 1.444, -0.426, 0.067, true);
  }
  k.bevel(ink, 0, 1.205, -0.551, 1.498, 0.99, 0.233);
  k.box(finish(turquoise, 'glass'), 0, 1.231, -0.428, 1.311, 0.596, 0.035);
  for (const s of sides)
    k.box(pool, 0, 1.24, -0.395, s < 0 ? 0.18 : 0.534, s < 0 ? 0.52 : 0.164, 0.058, 0, 0, 0, true);
  // Ammunition tray and a latched first-aid case in the open part of the counter.
  k.box(shade, -0.371, 0.858, 0.363, 0.83, 0.069, 0.458);
  for (let i = 0; i < 5; i++) {
    const x = -0.697 + 0.16 * i;
    k.drum(brass, x, 1.014, 0.395, 0.067, 0.237, 1, 6);
    k.drum(gold, x, 1.179, 0.395, 0.07, 0.117, 0.19, 6);
  }
  k.bevel(turquoise, 0.469, 0.989, 0.335, 0.634, 0.285, 0.54);
  k.box(cream, 0.469, 1.134, 0.335, 0.354, 0.023, 0.097);
  k.box(cream, 0.469, 1.134, 0.335, 0.101, 0.023, 0.321);
  if (style === 'silk' || style === 'tile') {
    for (const s of sides) {
      k.box(
        style === 'tile' ? finish(slate, 'shingle') : finish(a.trim, 'brocade'),
        s * 0.492,
        1.913,
        -0.356,
        1.14,
        0.135,
        0.95,
        0,
        0,
        -s * 0.358,
      );
      k.drum(gold, s * 0.952, 1.82, -0.699, 0.118, 0.342, 0, 6);
      k.orb(style === 'tile' ? 0xf4533d : gold, s * 0.88, 1.524, 0.01, 0.136, 0.219, 0.132, true);
    }
    k.beam(brass, [0, 2.124, -0.862], [0, 2.124, 0.17], 0.078);
  } else if (style === 'glass' || style === 'neon') {
    for (let i = 0; i < 3; i++) {
      k.bevel(
        finish(i % 2 ? ink : a.trim, 'glass'),
        0,
        1.775 + 0.128 * i,
        -0.477,
        2.19 - 0.45 * i,
        0.112,
        0.893 - 0.15 * i,
      );
      k.box(
        i === 0 ? pool : a.accent,
        0,
        1.78 + 0.128 * i,
        -0.022 - 0.075 * i,
        1.937 - 0.45 * i,
        0.048,
        0.045,
        0,
        0,
        0,
        true,
      );
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.234;
      if (style === 'bamboo')
        k.drum(i % 2 ? brass : teak, x, 1.81, -0.389, 0.129, 0.997, 1, 7, 1.79);
      else k.box(i % 2 ? trim : a.trim, x, 1.81, -0.382, 0.234, 0.15, 0.953, 0.212);
    }
    k.box(pool, 0, 1.714, 0.093, 1.97, 0.036, 0.038, 0, 0, 0, true);
  }
}

// The gate is the only detachable structure. Keep its light and solid
// batches together so opening it never leaves a row of bulbs in mid-air.
export function barrier(scene: Scene, a: Arena) {
  const g = a.gate,
    k = new Kit(),
    style = styleFor(a.id);
  const woven = style === 'bamboo' || style === 'silk' || style === 'tile';
  const stone = style === 'stone';
  const rail = woven ? teak : stone ? 0x957354 : steel;
  const trim = woven || stone ? brass : a.trim;
  k.place(g.x, g.y, Math.max(g.w, g.h), Math.min(g.w, g.h), 1, g.w > g.h ? 0 : Math.PI / 2);
  for (const sign of sides) {
    const x = 1.736 * sign;
    k.bevel(shade, x, 0.112, 0, 0.527, 0.224, 1.988);
    k.bevel(rail, x, 0.773, 0, 0.482, 1.262, 0.927);
    k.bevel(trim, x, 1.452, 0, 0.51, 0.151, 1.051);
    k.drum(ink, x, 1.558, 0, 0.19, 0.123, 1, 8);
    k.orb(0xff634a, x, 1.682, 0, 0.149, 0.132, 0.149, true);
    for (const side of sides) {
      const z = 0.733 * side;
      k.beam(rail, [x, 0.129, z], [x, 0.925, side * 0.31], 0.103);
      k.beam(trim, [x, 0.868, side * 0.24], [0, 0.762, side * 0.54], 0.069);
    }
  }
  for (const s of sides) {
    const z = 0.496 * s;
    if (woven) {
      for (const h of [0.4, 0.99]) k.beam(rail, [-1.66, h, z], [1.66, h, z], 0.098);
      for (let i = -3; i <= 3; i++) {
        k.beam(trim, [i * 0.4 - 0.231, 0.42, z], [i * 0.4 + 0.231, 0.968, z], 0.047);
        if (style === 'silk') k.bud(i % 2 ? gold : a.trim, i * 0.42, 0.993, z, 0.113);
      }
    } else if (stone) {
      for (let j = 0; j < 4; j++)
        k.bevel(
          finish(j % 2 ? 0x967354 : 0xb88a6d, 'timber'),
          (j - 1.5) * 0.77,
          0.53,
          z,
          0.747,
          0.976,
          0.36,
        );
    } else {
      k.box(shade, 0, 0.615, z, 3.19, 0.91, 0.225);
      for (let j = -3; j <= 3; j++) k.box(trim, j * 0.45, 0.624, z, 0.34, 0.798, 0.266);
      k.box(rail, 0, 1.05, z, 3.25, 0.12, 0.34);
    }
  }
  // Bright chevrons stay readable along a north–south gate as well.
  k.bevel(finish(ink, 'steel'), 0, 1.139, 0, 3.2, 0.198, 1.329);
  for (const s of sides)
    for (let j = -3; j <= 3; j++)
      k.box(gold, 0.418 * j, 1.248, 0.221 * s, 0.18, 0.04, 0.478, 0, -s * 0.49);
  k.bevel(trim, 0, 1.285, 0, 0.722, 0.128, 0.945);
  k.box(0xff7041, 0, 1.361, 0, 0.464, 0.041, 0.14, 0, 0, 0, true);
  const start = scene.children.length;
  k.flush(scene);
  return scene.children.slice(start);
}
