import type { District } from './scenery-asia';
import {
  type Kit,
  brass,
  finish,
  bulbs,
  cream,
  dais,
  gold,
  ink,
  leaf,
  mint,
  moon,
  pink,
  plant,
  plinth,
  pool,
  sea,
  shade,
  sides,
  skiff,
  slate,
  speaker,
  steel,
  tau,
  teak,
} from '../arcade-kit/scenery-kit';

const red = 0xb12433,
  lacquer = 0x8a2635,
  jade = 0x146765,
  stone = 0xc79462,
  frost = 0xbdd9ec,
  violet = 0x9662be,
  amber = 0xff8a2e;
const face = Math.PI / 2;

function charminar(k: Kit) {
  plinth(k, teak, brass, stone);
  // The two arcades frame an open courtyard. Spires rise from all four corners.
  for (const s of sides) {
    for (const end of sides) {
      const x = 1.49 * s,
        z = 0.81 * end;
      k.drum(finish(stone, 'limestone'), x, 1.35, z, 0.39, 2.43, 0.7, 8);
      for (const y of [0.65, 1.53, 2.23, 2.76]) {
        k.drum(brass, x, y, z, 0.365, 0.125, 1.12, 8);
        k.drum(cream, x, y + 0.085, z, 0.37, 0.063, 1, 8);
      }
      k.drum(cream, x, 2.67, z, 0.228, 0.53, 1, 8);
      k.orb(stone, x, 2.99, z, 0.315, 0.336, 0.259);
      k.gem(gold, x, 3.34, z, 0.07, 0.25, 0.07, true);
    }
    const z = 0.79 * s;
    k.box(finish(stone, 'limestone'), 0, 1.95, z, 2.94, 0.6, 0.38);
    k.box(cream, 0, 2.29, z, 3.02, 0.105, 0.48);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.314;
      k.box(teak, x, 1.975, 1.001 * s, 0.211, 0.28, 0.041);
      k.bud(gold, x, 1.94, 1.035 * s, 0.074, true);
      k.box(stone, x, 2.39, z, 0.175, 0.157, 0.285);
    }
    k.box(finish(stone, 'limestone'), s * 1.46, 1.22, 0, 0.38, 1.94, 1.55);
    k.box(cream, s * 1.46, 2.21, 0, 0.47, 0.089, 1.58);
    for (const a of sides) {
      k.beam(stone, [a * 1.25, 0.93, z], [a * 0.22, 1.85, z], 0.235);
      k.beam(cream, [a * 1.21, 0.74, z], [a * 0.13, 1.72, z], 0.069);
    }
  }
  k.drum(lacquer, 0, 1.96, 1.071, 0.261, 0.101, 1, 12, face);
  k.drum(moon, 0, 1.96, 1.128, 0.199, 0.028, 1, 12, face, 0, 0, true);
  k.box(ink, 0.036, 2, 1.155, 0.037, 0.205, 0.029, 0, 0, -0.57);
  bulbs(k, 0, 1.186, 2.87, 1.49, [gold, amber, moon], 0.29);
}

function bangles(k: Kit) {
  plinth(k, teak, brass, lacquer, 0.58);
  for (const s of sides) k.box(brass, s * 1.77, 0.94, -0.77, 0.09, 1.77, 0.09);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.431;
    k.box(finish(i % 2 ? lacquer : jade, 'brocade'), x, 1.68, -0.63, 0.43, 0.14, 1.02, 0.23);
    k.box(gold, x, 1.497, -0.121, 0.4, 0.098, 0.06);
    for (let j = 0; j < 3; j++) {
      const z = 0.03 + j * 0.42;
      k.drum([gold, pink, 0x33c49c][(j + i) % 3], x, 0.679, z, 0.158, 0.16, 1, 8);
      k.drum(shade, x, 0.762, z, 0.103, 0.012, 1, 8);
    }
  }
  bulbs(k, 0, -0.066, 3.6, 1.43, [amber, moon, pink], 0.23);
}

function bazaarLamp(k: Kit) {
  plinth(k, teak, brass, jade);
  k.drum(brass, 0, 0.94, 0, 0.303, 1.23, 0.55, 8);
  for (const s of sides) {
    k.beam(brass, [0, 1.37, 0], [s * 1.02, 1.66, 0], 0.095);
    k.drum(gold, s * 1.03, 1.88, 0, 0.309, 0.61, 1.18, 6, 0, 0, 0, true);
    k.drum(teak, s * 1.03, 2.32, 0, 0.485, 0.337, 0.11, 6);
  }
  k.gem(moon, 0, 1.82, 0, 0.23, 0.57, 0.23, true);
}

function pier(k: Kit) {
  plinth(k, sea, brass, teak);
  for (let i = -4; i <= 4; i++)
    k.box(finish(stone, 'timber'), i * 0.428, 0.399, 0, 0.406, 0.096, 2.22);
  for (const s of sides) {
    for (const end of sides) {
      k.drum(teak, s * 1.65, 1, end * 0.86, 0.11, 2);
      k.drum(brass, s * 1.65, 1.51, end * 0.86, 0.137, 0.15);
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.349;
      k.box(
        finish(i % 2 ? jade : 0x458896, 'shingle'),
        x,
        2.03,
        s * 0.491,
        0.347,
        0.118,
        1.19,
        0.51 * s,
      );
      k.beam(gold, [x - 0.146, 1.756, s * 1.034], [x + 0.146, 1.756, s * 1.034], 0.038);
    }
    k.beam(teak, [s * 1.95, 1.62, -1.07], [s * 1.95, 2.396, 0], 0.064);
    k.beam(teak, [s * 1.95, 2.396, 0], [s * 1.95, 1.62, 1.07], 0.064);
    k.gem(gold, s * 1.95, 2.53, 0, 0.084, 0.328, 0.084, true);
  }
  k.box(brass, 0, 2.36, 0, 3.99, 0.116, 0.11);
  bulbs(k, 0, 1.14, 3.33, 1.715, [moon, pink, gold], 0.22);
  for (let i = -2; i <= 2; i++) {
    k.drum(brass, i * 0.64, 0.53, 0.497, 0.26, 0.21, 1.14, 9);
    k.bud([mint, red, gold][(i + 2) % 3], i * 0.64, 0.689, 0.5, 0.2);
  }
}

function barge(k: Kit) {
  skiff(k, lacquer, gold);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.597;
    k.drum(brass, x, 0.868, 0, 0.252, 0.194, 1.16, 8);
    for (let j = 0; j < 4; j++)
      k.bud(
        [amber, mint, pink, gold, red][i + 2],
        x + 0.12 * Math.cos(j * 2.1),
        1 + (j === 3 ? 0.19 : 0),
        0.152 * Math.sin(j * 2.1),
        0.152,
      );
  }
  k.beam(cream, [-1.89, 0.97, -0.88], [-0.04, 0.729, -0.61], 0.045);
  k.box(stone, -1.73, 0.934, -0.88, 0.442, 0.084, 0.223, 0, -0.17);
  k.beam(teak, [1.27, 0.48, 0], [1.9, 1.24, 0], 0.079);
  for (let i = 0; i < 3; i++)
    k.box(
      [pink, gold, mint][i],
      1.636 + 0.061 * i,
      0.94 + 0.081 * i,
      0,
      0.155,
      0.069,
      0.21,
      0,
      0,
      -0.635,
      true,
    );
}

function barrels(k: Kit, polar = false) {
  plinth(k, slate, steel, polar ? frost : teak, 0.19);
  for (const s of sides) {
    const x = s * 0.813,
      y = s > 0 ? 0.786 : 0.917;
    k.drum(polar ? (s < 0 ? amber : red) : brass, x, y, 0, 0.702, (y - 0.19) * 2, 1, 10);
    for (const dy of [-0.64, 0, 0.64])
      k.drum(polar ? ink : teak, x, y + dy * (y - 0.19), 0, 0.738, 0.073, 1, 10);
    k.drum(polar ? frost : stone, x, 2 * y - 0.179, 0, 0.63, 0.041, 1, 10);
    if (polar) k.drum(ink, x + 0.249, 2 * y - 0.133, 0.238, 0.14, 0.071, 1, 8);
    else
      for (let i = -1; i <= 1; i++) k.box(teak, x + 0.33 * i, 2 * y - 0.152, 0, 0.036, 0.031, 1.05);
  }
}

function roulette(k: Kit) {
  plinth(k, lacquer, gold, 0x116052, 0.516);
  k.drum(finish(teak, 'timber'), 0, 0.71, 0, 1.101, 0.35, 1, 28);
  k.ring(gold, 0, 0.9, 0, 1.024);
  k.drum(ink, 0, 0.904, 0, 0.938, 0.055, 1, 28);
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      x = Math.sin(a),
      z = Math.cos(a);
    k.box(
      i === 0 ? mint : i % 2 ? red : shade,
      x * 0.789,
      0.948,
      z * 0.789,
      0.185,
      0.068,
      0.297,
      0,
      a,
    );
    k.box(cream, x * 0.887, 0.992, z * 0.887, 0.053, 0.012, 0.062, 0, a);
  }
  k.drum(finish(brass, 'brass'), 0, 1, 0, 0.612, 0.159, 0.77, 24);
  k.drum(gold, 0, 1.218, 0, 0.223, 0.422, 0.38);
  for (let i = 0; i < 4; i++) {
    const x = 0.42 * Math.sin(face * i),
      z = 0.42 * Math.cos(face * i);
    k.beam(gold, [0, 1.38, 0], [x, 1.41, z], 0.041);
    k.bud(moon, x, 1.41, z, 0.077, true);
  }
  for (const s of sides) {
    k.box(finish(brass, 'brass'), s * 1.57, 0.531, 0, 0.616, 0.047, 1.952);
    for (let i = 0; i < 6; i++) {
      k.box(i % 2 ? red : ink, s * 1.57, 0.572, (i - 2.5) * 0.31, 0.543, 0.055, 0.265);
      k.drum(i % 2 ? pink : gold, s * 1.57, 0.65, (i - 2.5) * 0.31, 0.108, 0.117, 1, 8);
    }
  }
}

function slots(k: Kit) {
  plinth(k, shade, brass, ink, 0.21);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.266,
      c = i === 0 ? 0x2b7f86 : 0x8d3a63;
    k.box(ink, x, 0.853, 0, 1.19, 1.4, 1.51);
    k.box(brass, x, 1.568, -0.376, 1.19, 0.479, 0.898);
    k.box(c, x, 1.83, -0.369, 1.106, 0.078, 0.705);
    k.box(lacquer, x, 1.569, 0.325, 1.14, 0.096, 0.988, 0.43);
    for (let j = -1; j <= 1; j++) {
      k.box(cream, x + j * 0.311, 1.661, 0.375, 0.26, 0.082, 0.743, 0.43);
      k.gem(j === i ? jade : red, x + j * 0.311, 1.709, 0.416, 0.119, 0.052, 0.209, true, 0, 0.43);
    }
    k.box(gold, x, 0.955, 0.834, 1.119, 0.113, 0.435);
    k.box(c, x, 1.028, 0.898, 0.569, 0.06, 0.121, 0, 0, 0, true);
    k.box(shade, x, 0.663, 0.77, 0.799, 0.205, 0.102);
  }
}

function dice(k: Kit) {
  plinth(k, shade, gold, lacquer, 0.22);
  for (const s of sides) {
    const x = s * 0.861,
      y = s > 0 ? 1.41 : 1.719;
    k.box(finish(s > 0 ? red : cream, 'lacquer'), x, (y + 0.22) / 2, 0, 1.604, y - 0.22, 1.52);
    const p = s > 0 ? cream : ink;
    for (const a of sides)
      for (const b of sides) if (a === b || s > 0) k.bud(p, x + 0.38 * a, y, 0.38 * b, 0.141);
    k.bud(p, x, y, 0, 0.141);
    k.bud(p, x, (y + 0.22) / 2, 0.76, 0.158);
  }
}

function dish(k: Kit) {
  plinth(k, slate, steel, frost);
  k.drum(finish(slate, 'steel'), 0, 0.73, 0, 0.676, 0.797, 0.58, 8);
  k.drum(amber, 0, 0.973, 0, 0.493, 0.163, 1, 8);
  // A concave receiver with radial ribs and a suspended feed horn.
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18,
      x = Math.sin(a),
      z = Math.cos(a);
    k.box(
      finish(i % 2 ? frost : 0x8eb9d7, 'grille'),
      x * 0.62,
      1.441,
      z * 0.62,
      0.312,
      0.114,
      1.029,
      -0.523,
      a,
    );
    k.beam(steel, [0, 1.17, 0], [x * 1.029, 1.755, z * 1.029], 0.029);
    if (i % 6 === 0) k.beam(ink, [0, 2.53, 0], [x, 1.764, z], 0.049);
  }
  k.ring(frost, 0, 1.73, 0, 1.016);
  k.drum(steel, 0, 1.278, 0, 0.562, 0.154, 1, 16);
  k.drum(amber, 0, 2.487, 0, 0.24, 0.231, 0.666, 8);
  k.bud(pool, 0, 2.673, 0, 0.094, true);
  for (const s of sides) {
    k.box(steel, s * 1.58, 0.553, 0, 0.511, 0.398, 1.867);
    for (let i = -2; i <= 2; i++)
      k.box(
        i === 0 ? pool : slate,
        s * 1.58,
        0.766,
        0.293 * i,
        0.395,
        0.088,
        0.127,
        0,
        0,
        0,
        i === 0,
      );
  }
}

function moduleLab(k: Kit) {
  plinth(k, ink, steel, slate);
  k.box(finish(0x67899d, 'steel'), 0, 0.885, 0, 3.676, 1.179, 1.983);
  for (let i = -3; i <= 3; i++)
    k.box(i === 0 ? amber : pool, i * 0.45, 0.943, 1.019, 0.357, 0.426, 0.058, 0, 0, 0, i !== 0);
  k.box(finish(frost, 'steel'), 0, 1.534, 0, 3.762, 0.155, 2.041);
  for (const s of sides) {
    k.box(amber, s * 1.713, 0.989, 0, 0.143, 1.31, 2.082);
    k.box(slate, s * 0.84, 1.628, 0, 1.348, 0.115, 1.39);
    for (let j = -2; j <= 2; j++) k.box(steel, s * 0.84 + 0.231 * j, 1.697, 0, 0.064, 0.041, 1.347);
    k.bud(amber, s * 1.731, 1.733, 0.737, 0.111, true);
  }
}

function soundstage(k: Kit) {
  plinth(k, teak, brass, shade);
  k.box(ink, 0, 1.582, -0.716, 3.798, 2.452, 0.387);
  k.box(finish(0xcbbda8, 'canvas'), 0, 1.62, -0.497, 3.637, 2.037, 0.074);
  for (const s of sides) {
    for (let j = 0; j < 3; j++)
      k.drum(
        finish(j % 2 ? red : lacquer, 'brocade'),
        s * (1.81 - 0.149 * j),
        1.565,
        -0.391,
        0.132,
        2.433,
        1.14,
        8,
      );
    k.drum(ink, s * 0.573, 1.857, -0.304, 0.518, 0.181, 1, 16, face);
    k.drum(finish(brass, 'brass'), s * 0.573, 1.857, -0.184, 0.463, 0.081, 1, 16, face);
    for (let i = 0; i < 5; i++)
      k.bud(
        shade,
        s * 0.573 + 0.283 * Math.cos((i * tau) / 5),
        1.857 + 0.283 * Math.sin((i * tau) / 5),
        -0.132,
        0.108,
      );
    k.bud(moon, s * 0.573, 1.857, -0.133, 0.077, true);
  }
  k.box(red, 0, 2.793, -0.413, 3.924, 0.201, 0.473);
  for (let j = -7; j <= 7; j++) k.bud(moon, j * 0.251, 2.816, -0.169, 0.067, true);
  // Clapperboard at the lip of the stage.
  k.box(shade, 0, 0.715, 0.52, 2.018, 0.759, 0.368);
  for (let i = -4; i <= 4; i++) {
    k.box(
      i % 2 ? cream : shade,
      i * 0.217,
      1.25 + 0.048 * i,
      0.53,
      0.217,
      0.159,
      0.303,
      0,
      0,
      0.218,
    );
    k.box(i % 2 ? shade : cream, i * 0.217, 1.017, 0.529, 0.217, 0.139, 0.377);
  }
  for (let i = 0; i < 2; i++) k.box(cream, 0, 0.578 + 0.157 * i, 0.719, 1.673, 0.039, 0.042);
}

function sedan(k: Kit) {
  const paint = 0x9d3b3c;
  k.box(finish(paint, 'lacquer'), 0, 0.626, 0, 3.8, 0.695, 1.74);
  k.box(brass, 0, 0.565, 0, 3.888, 0.104, 1.792);
  k.box(finish(0x274459, 'glass'), -0.138, 1.26, 0, 1.314, 0.644, 1.52);
  k.box(0xdc9f69, -0.138, 1.634, 0, 1.352, 0.139, 1.561);
  k.box(cream, 1.522, 1.012, 0, 0.736, 0.057, 0.06);
  for (const s of sides) {
    // Sloped glass and chrome stay visible above the roof line from overhead.
    const x = -0.138 + 0.841 * s;
    k.box(finish(0x3e5b70, 'glass'), x, 1.291, 0, 0.786, 0.101, 1.48, 0, 0, -0.942 * s);
    k.box(0x73989f, x, 1.334, 0, 0.057, 0.116, 1.36, 0, 0, -0.942 * s);
    for (const side of sides)
      k.box(cream, x, 1.289, 0.746 * side, 0.795, 0.087, 0.064, 0, 0, -0.942 * s);
    k.orb(paint, 1.541, 0.955, 0.675 * s, 0.385, 0.124, 0.205);
    k.orb(paint, -1.614, 0.943, 0.68 * s, 0.319, 0.111, 0.205);
    k.box(brass, 0.689, 1.23, 0.914 * s, 0.132, 0.109, 0.231);
    for (const j of [-0.77, 0, 0.511]) k.box(paint, j, 1.267, s * 0.796, 0.104, 0.629, 0.083);
    for (const j of sides) {
      k.drum(shade, j * 1.183, 0.394, s * 0.898, 0.386, 0.269, 1, 12, face);
      k.drum(cream, j * 1.183, 0.394, s * 1.038, 0.211, 0.042, 1, 10, face);
    }
    k.box(steel, s * 1.948, 0.387, 0, 0.089, 0.131, 1.875);
    k.bud(moon, 1.901, 0.951, 0.63 * s, 0.136, true);
    k.box(red, -1.911, 0.945, 0.67 * s, 0.058, 0.176, 0.232, 0, 0, 0, true);
  }
  for (let j = -3; j <= 3; j++) k.box(cream, 1.937, 0.682, 0.111 * j, 0.055, 0.341, 0.041);
}

function filmLight(k: Kit) {
  plinth(k, shade, brass, ink, 0.233);
  for (let i = 0; i < 3; i++)
    k.beam(
      steel,
      [0, 1.363, 0],
      [Math.sin((tau * i) / 3) * 1.16, 0.21, Math.cos((tau * i) / 3) * 0.902],
      0.116,
    );
  k.drum(ink, 0, 1.737, -0.137, 0.679, 1.158, 1.16, 10, 1.15);
  k.drum(gold, 0, 2.003, 0.423, 0.656, 0.105, 1, 10, 1.15, 0, 0, true);
  k.ring(brass, 0, 2.039, 0.472, 0.682, 1.15);
  for (const s of sides) k.box(slate, s * 0.871, 2, 0.622, 0.093, 0.949, 0.728, 0, s * 0.518);
}

function supertree(k: Kit) {
  plinth(k, jade, steel, leaf);
  k.drum(finish(jade, 'wicker'), 0, 1.26, 0, 0.49, 1.921, 0.7, 9);
  for (let i = 0; i < 15; i++) {
    const a = (i * tau) / 15,
      x = Math.sin(a),
      z = Math.cos(a),
      color = i % 2 ? violet : 0xaf547d;
    k.beam(color, [x * 1.364, 0.346, z * 0.83], [x * 0.415, 1.416, z * 0.286], 0.067);
    k.beam(color, [x * 0.415, 1.416, z * 0.286], [x * 1.821, 2.619, z * 1.057], 0.072);
    k.beam(
      violet,
      [x * 1.821, 2.619, z * 1.057],
      [Math.sin(a + 0.419) * 1.821, 2.619, Math.cos(a + 0.419) * 1.057],
      0.046,
    );
    k.bud(i % 3 ? pink : pool, x * 1.821, 2.622, z * 1.057, 0.089, true);
    k.bud(i % 2 ? leaf : 0x459664, x * 0.79, 2.171, z * 0.524, 0.245);
  }
  k.ring(pink, 0, 1.712, 0, 0.567, face, 0, true);
  k.drum(finish(jade, 'wicker'), 0, 2.293, 0, 0.59, 0.379, 1.19);
  k.ring(pool, 0, 2.52, 0, 0.585, face, 0, true);
  k.bud(mint, 0, 2.473, 0, 0.349);
}

function terrarium(k: Kit) {
  plinth(k, slate, sea, jade, 0.658);
  for (let i = -3; i <= 3; i++) {
    k.box(finish(0x477e93, 'glass'), 0.518 * i, 0.413, 1.182, 0.465, 0.356, 0.047);
    k.box(mint, 0.518 * i, 0.418, 1.216, 0.025, 0.327, 0.043, 0, 0, -0.36, true);
  }
  for (let i = -2; i <= 2; i++) plant(k, 0.716 * i, 0.645, (i % 2) * 0.315, 0.835, i % 2 === 0);
}

function gardenLight(k: Kit) {
  plinth(k, slate, jade, leaf);
  k.drum(jade, 0, 0.827, 0, 0.64, 1.129, 0.41, 8);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    k.gem(
      i % 2 ? violet : pink,
      Math.sin(a) * 0.653,
      1.352,
      Math.cos(a) * 0.5,
      0.369,
      0.652,
      0.283,
      true,
      -Math.sin(a) * 0.71,
      Math.cos(a) * 0.682,
    );
  }
  k.bud(pool, 0, 1.648, 0, 0.441, true);
}

function booth(k: Kit) {
  dais(k, slate, red);
  for (const s of sides) k.box(steel, s * 1.746, 1.48, -0.903, 0.119, 2.229, 0.147);
  k.box(finish(ink, 'grille'), 0, 1.67, -0.844, 3.528, 1.61, 0.126);
  for (let i = -7; i <= 7; i++) {
    const h = 0.346 + Math.abs(Math.cos(1.141 * i)) * 0.79;
    k.box(i % 2 ? red : 0xf05649, 0.212 * i, 1.049 + h / 2, -0.746, 0.153, h, 0.069, 0, 0, 0, true);
  }
  for (const s of sides) k.box(steel, 0, 2.627 + s * 0.163, -0.883, 3.907, 0.076, 0.17);
  for (let i = -6; i <= 6; i++)
    k.box(slate, i * 0.297, 2.627, -0.895, 0.088, 0.43, 0.079, 0, 0, i % 2 ? 0.752 : -0.752);
  for (let i = -2; i <= 2; i++) {
    k.drum(ink, 0.707 * i, 2.451, -0.633, 0.229, 0.432, 1, 8, face);
    k.drum(i % 2 ? red : pink, 0.707 * i, 2.451, -0.395, 0.176, 0.047, 1, 8, face, 0, 0, true);
  }
}

function soundwall(k: Kit) {
  plinth(k, ink, red, shade);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.926;
    speaker(k, x, 0.318, 0.453, 1.574);
    k.box(finish(slate, 'steel'), x, 1.098, -0.411, 0.812, 1.519, 0.797);
    for (let j = 0; j < 3; j++) k.box(ink, x, 1.875, -0.282 - j * 0.186, 0.614, 0.041, 0.079);
    k.box(red, x, 1.93, 0.44, 0.721, 0.042, 0.108, 0, 0, 0, true);
  }
}

function fan(k: Kit) {
  plinth(k, slate, red, shade, 0.895);
  k.drum(finish(ink, 'grille'), 0, 0.919, 0, 1.025, 0.064, 1, 16);
  k.ring(steel, 0, 0.98, 0, 0.979);
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7;
    k.box(
      steel,
      0.54 * Math.sin(a),
      1.012,
      0.54 * Math.cos(a),
      0.237,
      0.074,
      0.671,
      0.21,
      a + 0.37,
    );
  }
  k.drum(red, 0, 1.105, 0, 0.293, 0.159, 1, 10);
  for (let j = -1; j <= 1; j++) k.box(steel, 0, 1.228, 0.539 * j, 1.93, 0.042, 0.051);
}

const vermilion = 0xe14126;
function torii(k: Kit) {
  plinth(k, slate, steel, 0x726861);
  for (let j = -2; j <= 2; j++) k.box(slate, 0.764 * j, 0.391, 0.163, 0.732, 0.097, 1.724);
  for (const s of sides) {
    const x = s * 1.244;
    k.drum(ink, x, 0.589, 0, 0.21, 0.647);
    k.drum(vermilion, x, 1.816, 0, 0.151, 2.348, 1, 12, 0, 0, 0.077 * s);
    k.drum(brass, x, 0.934, 0, 0.177, 0.079);
    k.box(vermilion, s * 1.742, 2.95, 0, 0.52, 0.231, 0.472, 0, 0, s * 0.218);
    k.box(ink, s * 1.742, 3.114, 0, 0.536, 0.125, 0.536, 0, 0, s * 0.218);
    k.box(vermilion, s * 1.742, 3.196, 0, 0.536, 0.049, 0.227, 0, 0, s * 0.218);
    k.box(gold, s * 1.955, 3.18, 0, 0.071, 0.196, 0.533, 0, 0, s * 0.218);
    k.beam(ink, [s * 1.136, 2.387, 0.18], [s * 1.136, 1.875, 0.18], 0.028);
    k.orb(amber, s * 1.136, 1.735, 0.186, 0.196, 0.328, 0.226, true);
    plant(k, 1.622 * s, 0.345, 0.533, 0.822);
  }
  k.box(vermilion, 0, 2.33, 0, 3.218, 0.164, 0.286);
  k.box(finish(vermilion, 'timber'), 0, 2.897, 0, 3.025, 0.224, 0.472);
  k.box(finish(ink, 'shingle'), 0, 3.059, 0, 3.03, 0.121, 0.536);
  k.box(vermilion, 0, 3.142, 0, 3.03, 0.049, 0.227);
  k.box(brass, 0, 2.599, 0.098, 0.397, 0.664, 0.169);
  k.box(ink, 0, 2.599, 0.207, 0.322, 0.574, 0.066);
  k.gem(gold, 0, 2.6, 0.267, 0.087, 0.226, 0.048, true);
  bulbs(k, 0, 0.33, 2.322, 2.214, [moon, gold], 0.31);
}

function mossWall(k: Kit) {
  plinth(k, slate, steel, leaf, 0.25);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 5 + (j % 2); i++) {
      const w = 3.86 / (5 + (j % 2));
      k.box(
        (i + j) % 2 ? slate : steel,
        w * (i - (4 + (j % 2)) / 2),
        0.407 + 0.302 * j,
        0,
        w - 0.017,
        0.288,
        2.018 - j * 0.189,
      );
    }
  for (let j = -4; j <= 4; j++) {
    k.box(finish(j % 2 ? slate : 0x465066, 'shingle'), j * 0.427, 1.207, 0, 0.413, 0.155, 1.967);
    if (j % 3 !== 0)
      k.bud(j % 2 ? leaf : 0x63974d, j * 0.388, 1.245, 0.756 * Math.sin(j * 3.74), 0.271);
  }
}

function stoneLamp(k: Kit) {
  plinth(k, slate, steel, leaf, 0.23);
  k.drum(finish(steel, 'limestone'), 0, 0.722, 0, 0.631, 1.087, 0.718, 6);
  k.drum(slate, 0, 1.093, 0, 0.921, 0.218, 1, 6);
  k.box(amber, 0, 1.516, 0, 0.991, 0.673, 0.828, 0, 0, 0, true);
  for (const s of sides)
    for (const j of sides) k.box(slate, 0.479 * s, 1.516, j * 0.395, 0.129, 0.739, 0.149);
  k.drum(steel, 0, 2.051, 0, 1.073, 0.473, 0.231, 6);
  k.bud(slate, 0, 2.392, 0, 0.222);
}

export const nightScenes: Record<string, District> = {
  charminar: [charminar, bangles, bazaarLamp],
  bangkok: [pier, barge, (k) => barrels(k)],
  vegas: [roulette, slots, dice],
  antarctica: [dish, moduleLab, (k) => barrels(k, true)],
  filmcity: [soundstage, sedan, filmLight],
  singapore: [supertree, terrarium, gardenLight],
  berlin: [booth, soundwall, fan],
  kyoto: [torii, mossWall, stoneLamp],
};
