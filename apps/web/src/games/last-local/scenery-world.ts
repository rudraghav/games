import type { District } from './scenery-asia';
import {
  type Kit,
  type Paint,
  brass,
  finish,
  cream,
  coral,
  garland,
  gold,
  ink,
  leaf,
  market,
  mint,
  moon,
  pink,
  plinth,
  pool,
  sea,
  shade,
  sides,
  skiff,
  slate,
  steel,
  tau,
  teak,
} from '../arcade-kit/scenery-kit';

function car(k: Kit, taxi: boolean) {
  // Darker than the player's yellow, so nobody gets lost against a parked cab.
  const c = taxi ? 0xa8691f : 0x1d8f8b,
    trim = 0xa3486c;
  k.box(ink, 0, 0.231, 0, 3.644, 0.258, 1.76);
  for (const i of sides)
    for (const j of sides) {
      k.drum(shade, 1.21 * i, 0.379, 1.02 * j, 0.346, 0.228, 1, 12, Math.PI / 2);
      k.drum(steel, 1.21 * i, 0.379, 1.144 * j, 0.207, 0.038, 1, 10, Math.PI / 2);
      k.box(
        i === 1 ? moon : coral,
        1.953 * i,
        0.706,
        j * 0.761,
        0.077,
        0.135,
        0.351,
        0,
        0,
        0,
        true,
      );
    }
  k.bevel(finish(c, 'lacquer'), 0, 0.569, 0, 3.872, 0.42, 2.044);
  k.box(finish(c, 'lacquer'), 0, 0.813, 0, 3.643, 0.116, 1.92);
  k.box(ink, -0.184, 0.886, 0, 2.064, 0.2, 1.77);
  k.box(steel, 0.811, 1.179, 0, 0.075, 0.601, 1.75, 0, 0, 0.454);
  k.box(cream, 0.68, 1.455, 0, 0.087, 0.055, 1.81);
  for (const i of sides) {
    k.box(cream, i * 1.887, 0.461, 0, 0.212, 0.101, 2.13);
    k.box(taxi ? ink : trim, -0.739, 1.11, 0.454 * i, 0.398, 0.38, 0.71, 0, 0, 0.123);
    if (taxi) {
      for (let j = 0; j < 11; j++)
        k.box(j % 2 ? cream : ink, -1.092 + 0.185 * j, 0.602, 1.035 * i, 0.184, 0.115, 0.027);
      k.box(c, -0.16, 1.22, 0.911 * i, 0.151, 0.532, 0.184);
    }
  }
  if (taxi) {
    k.box(slate, -1.029, 1.168, 0, 0.085, 0.657, 1.754, 0, 0, -0.55);
    k.box(finish(c, 'lacquer'), -0.124, 1.485, 0, 1.601, 0.133, 1.83);
    k.box(0xb79a6a, -0.232, 1.643, 0, 0.321, 0.223, 0.776);
    for (const side of sides) {
      for (let j = -3; j <= 3; j++)
        k.box(j % 2 ? ink : cream, -0.117 + j * 0.221, 1.571, side * 0.796, 0.218, 0.048, 0.161);
      k.box(steel, 1.26, 0.883, side * 0.614, 0.475, 0.043, 0.062);
    }
  } else {
    k.box(trim, 1.462, 0.883, 0, 0.4, 0.038, 1.734);
    for (let j = 0; j < 4; j++) k.box(slate, -1.318 - 0.146 * j, 0.896, 0, 0.064, 0.026, 1.46);
  }
}
function beachTower(k: Kit) {
  plinth(k, teak, cream, 0xcc805a, 0.186);
  for (const i of sides)
    for (const j of sides) {
      k.beam(cream, [1.287 * i, 0.155, 0.807 * j], [1.075 * i, 1.142, 0.546 * j], 0.085);
      k.beam(pink, [1.287 * i, 0.155, 0.807 * j], [-1.075 * i, 1.142, 0.546 * j], 0.044);
    }
  k.box(pool, 0, 1.016, 0, 3.471, 0.23, 1.988);
  k.box(finish(pink, 'lacquer'), 0, 1.613, -0.219, 2.369, 1.103, 1.324);
  k.box(finish(ink, 'glass'), 0, 1.715, 0.47, 2.105, 0.476, 0.106);
  k.box(cream, 0, 1.709, 0.535, 0.071, 0.477, 0.08);
  k.box(cream, 0, 2.115, -0.14, 2.84, 0.132, 1.673);
  k.box(finish(0x57d5d1, 'tile'), 0, 2.241, -0.14, 2.781, 0.117, 1.623);
  k.ring(cream, 0.747, 1.283, 0.776, 0.289, 0);
  for (let j = -4; j <= 4; j++)
    k.box(j % 2 ? cream : sea, 0, 2.305, -0.14 + 0.178 * j, 2.666, 0.032, 0.035);
  k.ring(cream, 0, 2.388, -0.14, 0.541);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4;
    k.box(
      coral,
      Math.cos(a) * 0.532,
      2.391,
      -0.14 + Math.sin(a) * 0.532,
      0.147,
      0.159,
      0.247,
      0,
      a,
    );
  }
  k.beam(steel, [-1.569, 1.114, -0.575], [-1.569, 2.453, -0.575], 0.038);
  k.gem(coral, -1.286, 2.291, -0.575, 0.403, 0.232, 0.091);
}

function umbrella(k: Kit) {
  k.drum(teak, 0, 0.087, 0, 0.477, 0.174);
  k.drum(cream, 0, 0.672, 0, 0.067, 1.312);
  k.drum(pink, 0, 1.33, 0, 1.175, 0.59, 0.051, 12);
  for (let j = 0; j < 6; j++) {
    const t = (j * tau) / 6;
    k.gem(
      cream,
      0.471 * Math.cos(t),
      1.428,
      0.471 * Math.sin(t),
      0.277,
      0.704,
      0.277,
      false,
      Math.cos(t) * 1.256,
      -Math.sin(t) * 1.256,
    );
  }
  k.bud(gold, 0, 1.666, 0, 0.155);
}
const ochre = 0xad6f36;
function pyramid(k: Kit) {
  for (let i = 0; i < 11; i++) {
    const f = 1 - i * 0.081;
    k.box(
      finish(i === 10 ? gold : i % 2 ? 0xe6b35d : 0xd9944a, 'limestone'),
      0,
      0.124 + i * 0.232,
      0,
      3.966 * f,
      0.236,
      2.386 * f,
    );
    if (i < 7)
      for (let j = 0; j < 5; j++) {
        k.box(
          ochre,
          (j - 2 + (i % 2 ? 0.295 : 0)) * 0.656 * f,
          0.124 + i * 0.232,
          1.199 * f,
          0.024,
          0.227,
          0.017,
        );
      }
  }
  k.drum(gold, 0, 2.848, 0, 0.405, 0.535, 0, 4, 0, Math.PI / 4);
  k.box(teak, 0, 0.376, 1.043, 0.79, 0.733, 0.153);
  k.box(ink, 0, 0.341, 1.096, 0.589, 0.657, 0.073);
}
function monument(k: Kit) {
  plinth(k, ochre, gold, teak, 0.3);
  k.drum(finish(0xe5af6d, 'limestone'), 0, 1.183, 0, 0.91, 1.811, 0.59, 4, 0, Math.PI / 4);
  k.drum(gold, 0, 2.369, 0, 0.575, 0.651, 0, 4, 0, Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    k.gem(ochre, 0, 0.712 + 0.294 * i, 0.593 - 0.045 * i, 0.203, 0.113, 0.07);
  }
}

function float(k: Kit) {
  plinth(k, 0x1d6547, gold, 0x55bb49, 0.611);
  garland(k, 0, 0.668, 1.147, 3.712, pink);
  for (let i = 0; i < 15; i++) {
    const a = (i - 7) * 0.176,
      r = 1.22 + 0.187 * (i % 2);
    k.gem(
      [coral, gold, mint, sea, pink][i % 5],
      r * Math.sin(a),
      0.937 + r * Math.cos(a),
      -0.53,
      0.212,
      0.777,
      0.222,
      false,
      -a,
    );
    k.bud(moon, (r + 0.355) * Math.sin(a), 0.937 + (r + 0.355) * Math.cos(a), -0.365, 0.067, true);
  }
  k.orb(finish(gold, 'brass'), 0, 1.353, 0.149, 1.361, 0.731, 0.41);
  k.gem(coral, 0, 1.142, 0.65, 0.27, 0.427, 0.351);
  for (const s of sides) {
    k.orb(leaf, 0.6 * s, 1.764, 0.502, 0.497, 0.247, 0.183);
    k.orb(ink, 0.6 * s, 1.894, 0.604, 0.34, 0.176, 0.141);
    k.bud(pool, 0.579 * s, 1.979, 0.688, 0.119, true);
    k.gem(0xd12c82, 1.222 * s, 1.526, 0.48, 0.359, 0.536, 0.119, false, -0.687 * s);
    for (let j = 0; j < 5; j++) {
      const t = j * 0.421;
      k.bud(
        j % 2 ? pink : moon,
        s * (0.91 - 0.182 * j),
        2.011 + 0.179 * Math.sin(t),
        0.327 - 0.117 * Math.sin(t),
        0.064,
        true,
      );
    }
  }
  k.gem(sea, 0, 2.131, 0.246, 0.122, 0.266, 0.166, true);
}

function drumline(k: Kit) {
  for (const i of sides) {
    k.drum(i > 0 ? leaf : sea, i * 0.783, 0.553, 0, 0.763, 1.063);
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8;
      k.beam(
        gold,
        [0.783 * i + 0.765 * Math.sin(a), 0.118, 0.765 * Math.cos(a)],
        [0.783 * i + 0.765 * Math.sin(a + 0.394), 1.023, 0.765 * Math.cos(a + 0.394)],
        0.051,
      );
    }
    k.drum(cream, i * 0.783, 1.123, 0, 0.796, 0.112);
    k.ring(gold, i * 0.783, 1.154, 0, 0.747);
    k.box(teak, i * 0.783, 1.206, 0, 0.079, 0.054, 0.921, 0, 0.76 * i);
  }
}

function underground(k: Kit) {
  plinth(k, slate, steel, shade, 0.174);
  for (let j = 0; j < 7; j++) {
    const h = 0.324 + j * 0.057,
      z = -0.736 + j * 0.245;
    k.box(j < 3 ? slate : steel, 0, h, z, 2.245, 0.072, 0.199);
    k.box(j === 6 ? gold : steel, 0, h + 0.043, z + 0.075, 2.188, 0.021, 0.034);
    for (const i of sides) k.box(pool, i * 1.081, h + 0.061, z, 0.072, 0.054, 0.086, 0, 0, 0, true);
  }
  for (const i of sides) {
    for (let j = 0; j < 9; j++)
      k.box(0x226455, 1.426 * i, 0.737, -0.935 + j * 0.242, 0.127, 1.125, 0.057);
    k.box(leaf, 1.426 * i, 1.297, 0, 0.168, 0.16, 2.156);
    k.drum(ink, 1.427 * i, 1.057, 0.973, 0.081, 1.834);
    k.orb(0x57ea89, 1.427 * i, 1.943, 0.973, 0.234, 0.246, 0.237, true);
    k.ring(cream, 1.427 * i, 1.916, 0.973, 0.237);
  }
  for (const i of sides) {
    k.box(leaf, 1.448 * i, 0.66, 0, 0.306, 0.092, 2.146);
    for (let j = -2; j <= 2; j++) k.box(cream, 1.426 * i, 1.369, j * 0.414, 0.171, 0.065, 0.253);
  }
  k.box(finish(ink, 'tile'), 0, 1.063, -0.94, 3.031, 1.903, 0.151);
  k.box(cream, 0, 1.893, -0.833, 3.053, 0.066, 0.077);
  for (let j = 0; j < 4; j++)
    k.drum(
      [coral, pink, gold, sea][j],
      -0.974 + j * 0.634,
      1.483,
      -0.802,
      0.225,
      0.117,
      1,
      12,
      Math.PI / 2,
      0,
      0,
      true,
    );
}
function vent(k: Kit) {
  plinth(k, ink, steel, shade, 0.563);
  for (let j = -4; j <= 4; j++)
    k.box(finish(steel, 'grille'), j * 0.385, 0.6, 0, 0.202, 0.09, 2.062);
  for (const i of sides) k.box(gold, 0, 0.67, 1.064 * i, 3.819, 0.102, 0.097);
}

function sails(k: Kit) {
  plinth(k, brass, cream, stone, 0.37);
  // Curved, ribbed roof shells taper to points above a band of recessed glass.
  // Size the seams generously enough that the roofs separate on a phone.
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const h = 1.69 - j * 0.29,
        x = -1.238 + 1.211 * j,
        z = s * 0.518;
      k.box(finish(slate, 'glass'), x, 0.668, z, 1.116, 0.567, 0.928);
      k.box(sea, x, 0.517, z + s * 0.477, 1.008, 0.118, 0.034);
      for (let i = -2; i <= 2; i++) {
        k.beam(
          i === -2 ? brass : steel,
          [x - 0.499, 0.781 + h, z],
          [x + i * 0.23, 0.779, z + s * 0.421],
          0.028,
        );
        k.box(ink, x + i * 0.23, 0.622, z + s * 0.49, 0.032, 0.437, 0.041);
      }
      let px = x + 0.539,
        py = 0.781;
      for (let n = 1; n <= 11; n++) {
        const t = n / 11,
          a = t * Math.PI * 0.5;
        const nx = x + 0.539 - 1.117 * (1 - Math.cos(a));
        const ny = 0.781 + h * Math.sin(a);
        const extent = 0.983 * (1 - (t - 0.06) ** 2.4);
        k.box(
          n % 2 ? 0xb8b1a2 : 0xa0aab8,
          (nx + px) / 2,
          (ny + py) / 2,
          z,
          Math.hypot(px - nx, ny - py) + 0.031,
          0.093,
          extent,
          0,
          0,
          Math.atan2(py - ny, px - nx),
        );
        px = nx;
        py = ny;
      }
      for (const i of sides)
        k.beam(
          0xe7daa8,
          [x + 0.513, 0.812, z + i * 0.487],
          [x - 0.539, 0.781 + h, z + i * 0.093],
          0.033,
        );
    }
  }
}
const stone = 0xcb965f;
function ferry(k: Kit) {
  skiff(k, leaf, gold);
  for (let j = 0; j < 2; j++) {
    const hw = 1.266 - j * 0.151,
      y = 1.094 + j * 0.416;
    k.box(cream, 0, y, 0, hw * 2, 0.39, 1.211);
    for (let i = 0; i < 7; i++)
      k.box(finish(ink, 'glass'), hw * (i - 3) * 0.272, y, 0.622, 0.214, 0.201, 0.059);
    k.box(leaf, 0, y + 0.199, 0, hw * 2 + 0.194, 0.082, 1.294);
  }
  k.box(brass, 0.338, 1.88, 0, 0.384, 0.35, 0.476);
  k.ring(coral, -0.568, 1.745, -0.031, 0.268);
}
function altar(k: Kit) {
  plinth(k, 0x81265d, gold, 0xd34587, 0.36);
  const colors = [gold, 0xff801d, pink, 0xf06017];
  for (let i = 0; i < 25; i++) {
    const x = Math.cos((i * Math.PI) / 24),
      y = Math.sin((i * Math.PI) / 24);
    k.bud(colors[i % 4], 1.477 * x, 0.884 + 1.595 * y, -0.202, 0.322);
    k.bud(colors[(i + 1) % 4], 1.366 * x, 0.884 + 1.481 * y, 0.076, 0.186);
  }
  for (const i of sides) {
    for (let n = 0; n < 5; n++) k.bud(colors[n % 4], i * 1.508, 0.569 + 0.102 * n, -0.27, 0.319);
    for (let j = 0; j < 3; j++) candle(k, i * (0.865 + j * 0.284), 0.371, 0.73, 0.22 + j * 0.157);
  }
  k.orb(finish(cream, 'marble'), 0, 1.404, 0, 0.841, 0.78, 0.663);
  k.box(cream, 0, 0.892, 0.25, 0.991, 0.578, 0.677);
  for (const i of sides) {
    k.orb(0x7f1863, i * 0.352, 1.426, 0.52, 0.254, 0.227, 0.171);
    k.bud(gold, i * 0.354, 1.475, 0.693, 0.101, true);
    k.bud(mint, i * 0.512, 1.761, 0.46, 0.072);
  }
  k.gem(ink, 0, 1.219, 0.658, 0.133, 0.146, 0.083);
  for (let n = -2; n <= 2; n++) k.box(ink, n * 0.163, 0.852, 0.599, 0.043, 0.168, 0.068);
  k.bud(coral, 0, 1.842, 0.553, 0.154);
}
function candle(k: Kit, x: number, y: number, z: number, height: number, c: Paint = cream) {
  k.drum(c, x, y + height / 2, z, 0.141, height);
  k.gem(moon, x, y + height + 0.123, z, 0.077, 0.188, 0.076, true);
}

export const worldScenes: Record<string, District> = {
  miami: [beachTower, (k) => car(k, false), umbrella],
  cairo: [pyramid, (k) => market(k, coral, 0xffac58, leaf), monument],
  rio: [float, (k) => market(k, leaf, gold, mint), drumline],
  manhattan: [underground, (k) => car(k, true), vent],
  sydney: [
    sails,
    ferry,
    (k) => {
      k.drum(steel, 0, 0.153, 0, 1.089, 0.308);
      k.drum(slate, 0, 0.75, 0, 0.529, 1.23);
      k.drum(coral, 0, 1.36, 0, 0.783, 0.229);
      for (let j = 0; j < 4; j++) k.ring(cream, 0, 0.593 + 0.114 * j, 0, 0.526);
      k.bud(moon, 0, 1.529, 0, 0.139, true);
    },
  ],
  mexico: [
    altar,
    (k) => {
      market(k, 0xaa2a90, 0xff8422, leaf);
      garland(k, 0, 1.41, 1.168, 3.764, gold);
    },
    (k) => {
      plinth(k, ink, coral, 0x692782, 0.338);
      for (let j = 0; j < 12; j++)
        candle(
          k,
          ((j % 4) - 1.5) * 0.738,
          0.355,
          Math.floor(j / 4) * 0.499 - 0.493,
          0.38 + (j % 5) * 0.163,
          j % 2 ? cream : gold,
        );
      garland(k, 0, 0.464, 1.113, 3.414, gold);
    },
  ],
};
