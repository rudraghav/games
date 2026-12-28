import {
  type Kit,
  brass,
  bulbs,
  canopy,
  coral,
  cream,
  dais,
  garland,
  gold,
  ink,
  leaf,
  market,
  mint,
  moon,
  palm,
  pink,
  plant,
  plinth,
  pool,
  sea,
  shade,
  sides,
  skiff,
  slate,
  smallSpire,
  speaker,
  steel,
  tau,
  teak,
} from './scenery-kit';

type Builder = (k: Kit, variant?: number) => void;
export type District = [Builder, Builder, Builder];
const saffron = 0xff881b,
  rani = 0xc91558,
  vermilion = 0x99293c,
  indigo = 0x443388;

function mandap(k: Kit) {
  plinth(k, vermilion, gold, rani, 0.31);
  k.box(gold, 0, 0.32, 0, 3.52, 0.04, 1.9);
  k.box(vermilion, 0, 0.35, 0, 3.43, 0.04, 1.8);
  // Square havan brazier on the open edge, visible under the garland.
  k.box(brass, 0, 0.44, 0.782, 0.77, 0.163, 0.574);
  k.box(gold, 0, 0.54, 0.782, 0.84, 0.076, 0.619);
  k.box(teak, 0, 0.583, 0.782, 0.708, 0.048, 0.531);
  for (let j = -2; j <= 2; j++)
    k.gem(
      j === 0 ? moon : j % 2 ? saffron : coral,
      j * 0.119,
      0.728,
      0.82,
      0.115,
      0.41 - Math.abs(j) * 0.111,
      0.112,
      true,
      j * 0.19,
    );
  for (const i of sides) {
    for (const j of sides) {
      const x = i * 1.67,
        z = j * 0.89;
      k.drum(gold, x, 1.34, z, 0.112, 2.12);
      for (const y of [0.5, 0.66, 1.9, 2.13, 2.24]) k.drum(brass, x, y, z, 0.16, 0.096);
      k.orb(rani, x, 1.63, z, 0.18, 0.7, 0.18);
      smallSpire(k, x, 2.3, z, cream, 0.205);
    }
    k.box(gold, i * 1.67, 2.27, 0, 0.15, 0.13, 2.15);
    k.box(rani, i * 1.67, 2.2, 0, 0.49, 0.09, 2);
    for (const j of sides) {
      k.box(saffron, i * 1.67 + j * 0.19, 2.258, 0, 0.042, 0.044, 1.81);
      k.gem(moon, i * 1.67, 2.368, j * 0.32, 0.073, 0.065, 0.168, true);
    }
    k.box(cream, 0, 2.23, i * 0.91, 3.54, 0.11, 0.31);
    garland(k, 0, 2.24, i * 0.99, 3.21, saffron);
    for (let j = 0; j < 3; j++) {
      const w = 1.09 + j * 0.31;
      k.box(j === 1 ? cream : rani, w * i, 1.32, -0.81, 0.315, 1.87, 0.13, 0, 0, -0.25 * i);
    }
    k.orb(rani, i * 0.43, 0.81, -0.21, 0.39, 0.24, 0.2);
    k.orb(gold, i * 0.82, 0.69, -0.1, 0.18, 0.3, 0.32);
    k.drum(brass, 1.12 * i, 0.58, 0.63, 0.1, 0.38, 1.18);
    k.drum(gold, 1.12 * i, 0.8, 0.63, 0.23, 0.08);
    k.gem(moon, 1.12 * i, 0.94, 0.63, 0.08, 0.18, 0.08, true);
  }
  // Paired fabric swags descend from the gold side rails. Each panel is
  // pleated and pitched inward so the havan and divan remain visible.
  for (const side of sides) {
    for (let pleat = 0; pleat < 7; pleat++) {
      const z = (pleat - 3) * 0.26,
        fall = Math.abs(pleat - 3) / 3;
      k.box(
        pleat % 2 ? vermilion : rani,
        side * 1.33,
        2.34 + 0.21 * fall,
        z,
        0.78,
        0.082,
        0.287,
        0,
        0,
        -side * 0.39,
      );
      k.box(gold, side * 0.985, 2.502 + 0.21 * fall, z, 0.053, 0.09, 0.289, 0, 0, -side * 0.39);
    }
    k.beam(gold, [1.677 * side, 2.303, -0.911], [0.993 * side, 2.683, -0.811], 0.063);
    k.beam(gold, [1.677 * side, 2.303, 0.911], [0.993 * side, 2.683, 0.811], 0.063);
  }
  // Embroidered divan and a wreath of individual marigolds.
  k.box(gold, 0, 0.57, -0.22, 1.74, 0.35, 0.66);
  k.box(cream, 0, 0.78, -0.44, 1.6, 0.5, 0.12);
  k.orb(cream, 0, 0.98, -0.44, 0.77, 0.27, 0.11);
  k.ring(gold, 0, 1.43, -0.68, 0.72, 0);
  for (let j = 0; j < 24; j++)
    k.bud(
      [saffron, cream, rani][j % 3],
      Math.sin((j * tau) / 24) * 0.73,
      1.43 + 0.73 * Math.cos((j * tau) / 24),
      -0.61,
      0.094,
    );
  // Fluted drapes held by corner fastenings, open above the divan.
  for (const side of sides) {
    for (let j = 0; j <= 20; j++) {
      const a = j / 20,
        x = (a - 0.5) * 3.13,
        arc = Math.sin(a * Math.PI);
      k.bud([rani, gold, cream, saffron][j % 4], x, 2.33, side * (0.94 - 0.26 * arc), 0.104);
      if (j % 3 === 0) k.bud(moon, x, 2.273, side * (0.94 - 0.42 * arc), 0.066, true);
    }
  }
}

function dessertCart(k: Kit) {
  for (const s of sides) {
    for (const j of sides) {
      k.drum(teak, 1.24 * s, 0.345, 1.063 * j, 0.36, 0.138, 1, 10, Math.PI / 2);
      k.drum(brass, 1.24 * s, 0.345, 1.14 * j, 0.187, 0.059, 1, 8, Math.PI / 2);
    }
    k.drum(teak, s * 1.761, 1.128, -0.822, 0.054, 1.868, 1, 6);
    k.drum(brass, s * 1.761, 2.133, -0.822, 0.128, 0.33, 0, 8);
  }
  k.bevel(vermilion, 0, 0.551, 0, 3.95, 0.574, 2.039);
  k.box(gold, 0, 0.837, 0, 3.988, 0.076, 2.107);
  k.box(cream, 0, 0.875, 0, 3.851, 0.057, 2.039);
  // The two outer trays flank a raised three-tier stand of laddus.
  for (const side of sides) {
    const x = side * 1.323;
    k.bevel(teak, x, 0.944, 0, 0.959, 0.109, 1.623);
    for (let j = -1; j <= 1; j++)
      for (let l = -1; l <= 1; l++)
        k.bevel(
          side === 1 ? cream : rani,
          x + j * 0.263,
          1.051,
          l * 0.454,
          0.249,
          0.151,
          0.37,
          0.09 * j,
        );
  }
  for (let tier = 0; tier < 3; tier++) {
    const radius = 0.753 - tier * 0.219,
      y = 0.927 + 0.303 * tier;
    k.drum(brass, 0, y, 0, radius, 0.07, 1.03, 12);
    k.drum(gold, 0, y + 0.131, 0, 0.093, 0.276, 1, 6);
    const n = 13 - 4 * tier;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      k.bud(
        i % 3 ? saffron : gold,
        (radius - 0.127) * Math.cos(a),
        y + 0.161,
        (radius - 0.127) * Math.sin(a),
        0.138,
      );
    }
  }
  k.bud(moon, 0, 1.845, 0, 0.126, true);
  bulbs(k, 0, -0.822, 3.51, 1.997, [moon, saffron], 0.24);
  garland(k, 0, 0.739, 1.052, 3.68, saffron);
}
function buffet(k: Kit, variant = 0) {
  if (variant % 2) return dessertCart(k);
  plinth(k, vermilion, gold, cream, 0.75);
  for (const side of sides) garland(k, 0, 0.7, side * 1.18, 3.68, saffron);
  for (let i = 0; i < 4; i++) {
    const x = -1.41 + i * 0.94;
    k.box(leaf, x, 0.767, 0.733, 0.733, 0.023, 0.662);
    k.drum(brass, x, 0.86, 0, 0.38, 0.2, 1.12);
    k.drum(gold, x, 0.97, 0, 0.45, 0.06);
    if (i % 2) {
      k.orb(cream, x, 0.98, 0, 0.39, 0.17, 0.39);
      k.drum(brass, x, 1.17, 0, 0.075, 0.07);
    } else {
      k.drum(i === 0 ? coral : leaf, x, 1, 0, 0.36, 0.047);
      for (let j = 0; j < 4; j++)
        k.bud(gold, x + 0.21 * Math.cos(j), 1.045, 0.21 * Math.sin(j), 0.09);
    }
    k.drum(cream, x, 0.819, 0.76, 0.23, 0.14);
    k.ring(brass, x, 0.907, 0.76, 0.197);
    k.drum(i % 2 ? saffron : vermilion, x, 0.903, 0.76, 0.121, 0.052, 1, 8);
    k.box(gold, x + 0.311, 0.823, 0.739, 0.048, 0.041, 0.467);
  }
  bulbs(k, 0, -0.91, 3.63, 1.55, [moon, gold], 0.16);
  for (const s of sides) k.drum(brass, 1.81 * s, 1.13, -0.91, 0.04, 0.92);
}

function urn(k: Kit) {
  for (const side of sides) {
    k.box(teak, side * 1.121, 0.108, 0, 1.43, 0.214, 1.37);
    k.drum(brass, side * 1.505, 0.384, 0, 0.232, 0.339, 1.39, 8);
    k.gem(moon, side * 1.505, 0.779, 0, 0.175, 0.407, 0.139, true);
  }
  k.drum(teak, 0, 0.14, 0, 0.97, 0.28, 1.1);
  k.drum(gold, 0, 0.3, 0, 1.08, 0.12);
  k.orb(brass, 0, 0.78, 0, 1.11, 0.6, 0.75);
  k.drum(gold, 0, 1.1, 0, 0.49, 0.43, 1.33);
  k.ring(cream, 0, 1.28, 0, 0.67);
  for (let i = 0; i < 27; i++) {
    const r = i % 2 === 0 ? 0.85 : 0.62,
      a = (i * tau) / 27;
    const x = Math.cos(a) * r * 1.6,
      z = Math.sin(a) * r;
    if (i % 2) k.gem(leaf, x * 0.99, 1.31, z, 0.27, 0.3, 0.27, false, x * 0.6);
    k.bud([rani, saffron, cream, pink, gold][i % 5], x, 1.43 + (1 - r) * 0.72, z, 0.24);
  }
  k.orb(rani, 0, 1.77, 0, 0.8, 0.36, 0.6);
  k.bud(cream, 0, 2.11, 0, 0.26);
}

function aquarium(k: Kit) {
  plinth(k, ink, gold, sea, 0.44);
  k.bevel(0x125b95, 0, 0.938, 0, 3.78, 1.08, 2.18);
  k.box(0x22aabf, 0, 1.49, 0, 3.82, 0.05, 2.21);
  for (const i of sides) {
    for (const j of sides) k.box(brass, 1.9 * i, 0.98, 1.1 * j, 0.112, 1.3, 0.12);
    k.box(cream, 0, 1.554, i * 1.118, 3.92, 0.08, 0.085);
    k.box(cream, i * 1.918, 1.554, 0, 0.085, 0.08, 2.32);
    k.box(pool, 0, 1.428, i * 1.12, 3.74, 0.032, 0.03, 0, 0, 0, true);
  }
  // Curved return pipes and ribbed spillways break up the pool wall.
  for (const side of sides) {
    const x = side * 1.557;
    k.drum(ink, x, 1.651, -0.777, 0.224, 0.281, 0.84, 10);
    k.drum(steel, x, 1.805, -0.777, 0.152, 0.063, 1, 10);
    k.beam(steel, [x, 1.832, -0.777], [x - side * 0.164, 1.869, -0.373], 0.097);
    k.beam(pool, [x - side * 0.164, 1.852, -0.369], [x - side * 0.296, 1.521, -0.325], 0.054, true);
    k.box(ink, x * 0.844, 1.558, 0.925, 0.896, 0.056, 0.247);
    for (let j = -3; j <= 3; j++)
      k.box(steel, x * 0.844 + j * 0.105, 1.605, 0.925, 0.039, 0.064, 0.207);
  }
  // Shoal along the glass front and shark breaking the surface.
  for (let i = 0; i < 8; i++) {
    const x = -1.49 + i * 0.42,
      y = 0.86 + Math.sin(i * 1.6) * 0.18;
    k.gem(i % 2 ? moon : saffron, x, y, 1.133, 0.124, 0.08, 0.044, true);
    k.gem(coral, x - 0.135, y, 1.13, 0.047, 0.08, 0.038);
    k.bud(pool, x + 0.09, y + 0.16, 1.13, 0.03, true);
  }
  k.orb(0x176481, 0.1, 1.523, 0.118, 1.24, 0.023, 0.368);
  k.orb(0x55758e, 0.289, 1.568, 0.03, 1.013, 0.235, 0.317);
  k.gem(slate, -0.581, 1.601, 0.03, 0.917, 0.15, 0.243);
  k.gem(steel, 0.103, 1.829, 0.03, 0.25, 0.43, 0.075, false, 0.42);
  for (const s of sides) {
    k.beam(slate, [-1.08, 1.56, 0.024], [-1.44, 1.576, 0.334 * s], 0.099);
    k.gem(steel, 0.241, 1.61, 0.366 * s, 0.245, 0.052, 0.361, false, 0.04);
    k.bud(moon, 1.046, 1.691, 0.207 * s, 0.047, true);
    for (let j = 0; j < 3; j++) {
      k.box(slate, 0.54 + j * 0.089, 1.775, 0.153 * s, 0.039, 0.045, 0.155, 0, s * 0.239);
      const x = (-1.22 + 0.37 * j) * s,
        z = (0.585 + 0.096 * Math.sin(j * 2.941)) * s;
      k.gem(j % 2 ? moon : 0x85cfee, x, 1.544, z, 0.145, 0.04, 0.068, true);
      k.gem(sea, x - s * 0.144, 1.551, z, 0.043, 0.03, 0.082);
    }
    for (let i = 0; i < 7; i++)
      k.box(
        pool,
        Math.sin(i * 7 + s) * 1.61,
        1.527,
        (0.72 + i * 0.045) * s,
        0.13 + 0.13 * (i % 3),
        0.015,
        0.021,
        0,
        s * 0.15,
        0,
        true,
      );
  }
}

function showcase(k: Kit, variant = 0) {
  if (variant % 2) {
    plinth(k, shade, gold, 0x244859, 0.703);
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.216,
        y = i === 0 ? 1.225 : 1.029;
      k.bevel(ink, x, 0.853, 0, 1.074, 0.243, 1.82);
      // Handbag display with curved handles and metal clasps.
      k.bevel(
        [vermilion, teak, sea][i + 1],
        x,
        y + 0.312,
        0,
        0.994,
        0.719 + (y - 1.029) * 2,
        0.916,
      );
      k.ring(brass, x, 2 * y - 0.309, 0, 0.302, 0);
      k.box(gold, x, y + 0.371, 0.466, 0.231, 0.134, 0.079);
      k.box(cream, x, 0.991, 0.705, 0.376, 0.051, 0.174);
      for (const s of sides) k.box(brass, x + s * 0.341, y + 0.334, 0.454, 0.048, 0.578, 0.044);
    }
    for (const s of sides) k.box(pool, 0, 0.717, s * 1.077, 3.8, 0.046, 0.042, 0, 0, 0, true);
    return;
  }
  plinth(k, ink, gold, shade, 0.65);
  for (const s of sides) {
    k.box(pool, 0, 0.68, s * 1.127, 3.91, 0.042, 0.042, 0, 0, 0, true);
    for (const i of sides) k.box(cream, s * 1.88, 0.95, i * 1.07, 0.052, 0.62, 0.052);
    k.box(cream, 0, 1.28, s * 1.07, 3.81, 0.054, 0.054);
    k.box(cream, s * 1.88, 1.28, 0, 0.054, 0.054, 2.14);
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.18;
    k.box(brass, x, 0.754, 0, 0.995, 0.196, 1.725);
    k.box(slate, x, 0.79, 0, 0.908, 0.169, 1.533);
    k.orb(gold, x, 0.87, 0.105, 0.331, 0.071, 0.607);
    k.orb(ink, x, 0.882, 0.105, 0.288, 0.079, 0.534);
    k.gem([pool, pink, moon][i + 1], x, 1.093, 0.173, 0.23, 0.3, 0.44, true);
    k.box(cream, x, 0.906, 0.699, 0.223, 0.041, 0.105);
  }
}

function splitGate(k: Kit) {
  plinth(k, ink, steel, slate, 0.41);
  for (let j = 0; j < 4; j++)
    k.box(j % 2 ? steel : slate, 0, 0.42 + 0.14 * j, 0.96 - 0.3 * j, 1.69, 0.15, 0.31);
  for (const i of sides) {
    for (let j = 0; j < 5; j++) {
      const w = 1.46 - j * 0.2,
        x = (0.44 + w / 2) * i;
      k.box(j % 2 ? slate : steel, x, 0.58 + j * 0.43, -0.05, w, 0.37, 1.27 - 0.14 * j);
      k.box(ink, x, 0.795 + j * 0.43, -0.05, w + 0.15, 0.09, 1.46 - 0.14 * j);
      const y = 0.854 + j * 0.43;
      k.box(j === 4 ? gold : brass, x, y, -0.05, w * 0.91, 0.032, 1.23 - 0.14 * j);
      k.gem(j % 2 ? mint : leaf, x + i * (w / 2 - 0.114), y + 0.059, -0.17, 0.121, 0.095, 0.292);
      k.box(gold, x, y + 0.024, 0.55 - j * 0.07, w * 0.85, 0.052, 0.041);
      k.gem(moon, x, y + 0.038, 0.59 - j * 0.07, 0.121, 0.091, 0.057, true);
    }
    k.drum(ink, 0.71 * i, 2.77, -0.05, 0.28, 0.53, 0, 4);
    k.bud(gold, 0.71 * i, 3.051, -0.05, 0.076, true);
    k.drum(teak, 0.805 * i, 0.721, 0.894, 0.17, 0.545, 1.31, 8);
    k.drum(gold, 0.805 * i, 1.034, 0.894, 0.232, 0.132, 0.88, 8);
    k.gem(moon, 0.805 * i, 1.259, 0.894, 0.123, 0.307, 0.124, true);
    plant(k, i * 1.43, 0.43, 0.83, 0.99, true);
  }
}

function show(k: Kit, edm: boolean) {
  dais(k, edm ? rani : indigo, edm ? pool : pink);
  k.box(shade, 0, 1.44, -0.87, 3.84, 2.14, 0.18);
  if (edm) {
    // The stage is over twice as wide as it is deep. Use an oval moon lamp
    // behind the DJ, proportioned to read as a circle in the play camera.
    k.orb(pink, 0, 1.78, -0.663, 0.451, 0.984, 0.51, true);
    k.orb(moon, 0, 2.234, -0.464, 0.396, 0.891, 0.461, true);
    for (const [dx, dz, r] of [
      [-0.174, -0.113, 0.082],
      [-0.23, 0.043, 0.038],
      [0.157, 0.11, 0.063],
      [0.074, 0.22, 0.034],
    ])
      k.orb(0xf4c685, dx, 2.984 + dz * 0.71, -0.204 + dz, r, r * 1.79, r * 1.14, true);
    for (const s of sides) {
      k.beam(steel, [0.538 * s, 0.93, -0.563], [0.896 * s, 2.48, -0.563], 0.048);
      k.beam(steel, [0.538 * s, 2.48, -0.563], [0.896 * s, 0.93, -0.563], 0.048);
      for (let j = 0; j < 3; j++)
        k.bud(j === 1 ? pink : pool, s * 0.761, 1.13 + j * 0.661, -0.463, 0.068, true);
    }
  }
  for (let i = -8; i <= 8; i++) {
    const h = 0.44 + Math.sin(i * 6.61) ** 2 * 1.17;
    if (edm && Math.abs(i) < 5) continue;
    for (let j = 0; j < h / 0.19; j++)
      k.box(
        j < 4 ? pool : j < 7 ? pink : moon,
        i * 0.21,
        0.71 + j * 0.19,
        -0.72,
        0.135,
        0.136,
        0.045,
        0,
        0,
        0,
        true,
      );
  }
  for (const i of sides) {
    k.box(edm ? pool : pink, 0, 1.51 + i, -0.71, 3.75, 0.055, 0.038, 0, 0, 0, true);
    k.box(ink, i * 1.445, 2.22, 0.03, 0.68, 0.34, 0.44, 0.46);
    for (let j = -2; j <= 2; j++)
      k.box(steel, i * 1.445 + j * 0.113, 2.405, -0.045, 0.056, 0.031, 0.322, 0.46);
    k.beam(cream, [i * 0.907, 0.929, 0.51], [i * 0.668, 0.936, 0.278], 0.019);
    k.box(edm ? pink : pool, i * 0.869, 0.846, 0.037, 0.098, 0.039, 0.221, 0, 0, 0, true);
    k.drum(
      edm ? saffron : pool,
      i * 1.445,
      2.15,
      0.24,
      0.174,
      0.074,
      1,
      10,
      Math.PI / 2 + 0.46,
      0,
      0,
      true,
    );
  }
}

function tiki(k: Kit) {
  k.drum(teak, 0, 0.185, 0, 0.99, 0.37, 1.16, 8);
  k.drum(ink, 0, 0.82, 0, 0.13, 1.24);
  k.drum(teak, 0, 1.36, 0, 0.31, 0.69, 2.1);
  for (const s of sides) {
    k.beam(brass, [0, 0.483, 0], [s * 1.168, 1.139, 0.14], 0.105);
    k.drum(slate, s * 1.174, 1.177, 0.135, 0.261, 0.255, 1.29, 6);
    k.gem(pink, s * 1.171, 1.542, 0.136, 0.2, 0.48, 0.153, true, -s * 0.29);
  }
  for (const [j, c] of [pink, cream, pool].entries())
    k.ring(c, 0, 1.14 + 0.25 * j, 0, 0.44 + 0.11 * j, undefined, 0, true);
  for (let j = -1; j <= 1; j++)
    k.gem(
      j === 0 ? moon : saffron,
      j * 0.34,
      1.84,
      0,
      0.31,
      0.72 - 0.21 * Math.abs(j),
      0.29,
      true,
      j * -0.29,
    );
}

function mascot(k: Kit) {
  // Original maneki-neko with a raised paw, star hair clip and sailor collar.
  plinth(k, ink, pink, indigo, 0.42);
  k.box(0x703696, 0, 1.2, -0.45, 3.73, 1.92, 0.45);
  for (const i of sides) {
    k.box(pool, 1.83 * i, 1.4, -0.13, 0.065, 2.17, 0.1, 0, 0, 0, true);
    k.box(pink, 0, 1.37 + i, -0.13, 3.68, 0.06, 0.1, 0, 0, 0, true);
    k.gem(moon, 1.32 * i, 1.62, -0.05, 0.21, 0.34, 0.15, true);
    k.gem(cream, 0.849 * i, 2.386, -0.074, 0.507, 0.931, 0.248, false, -i * 0.363, -0.32);
    k.gem(pink, 0.845 * i, 2.629, -0.111, 0.259, 0.489, 0.137, true, -i * 0.363, -0.32);
    for (let j = -1; j <= 1; j++)
      k.gem(j === 0 ? pink : pool, 1.59 * i, 0.51, 0.36 + j * 0.457, 0.128, 0.1, 0.121, true);
  }
  k.orb(cream, 0, 1.74, 0.16, 1.273, 0.938, 0.647);
  k.orb(indigo, 0, 0.76, 0.27, 0.76, 0.43, 0.51);
  k.ring(pink, 0, 1.06, 0.25, 0.63);
  k.bud(gold, 0, 1, 0.93, 0.17);
  for (const i of sides) {
    k.orb(ink, 0.479 * i, 2.486, 0.516, 0.159, 0.135, 0.113);
    k.bud(moon, 0.479 * i - 0.03, 2.604, 0.514, 0.053, true);
    k.orb(pink, 0.812 * i, 2.249, 0.536, 0.161, 0.141, 0.071);
    k.orb(cream, i * 1.18, 0.96 + i * 0.31, 0.46, 0.327, 0.358, 0.212);
    for (const j of sides)
      k.beam(
        indigo,
        [0.915 * i, 2.398, 0.43 + j * 0.058],
        [1.348 * i, 2.42, 0.431 + j * 0.137],
        0.022,
      );
  }
  k.orb(pink, 1.18, 1.581, 0.551, 0.141, 0.145, 0.09);
  for (const j of [-1, 0, 1])
    k.orb(pink, 1.18 + j * 0.132, 1.608, 0.429 + j * j * 0.027, 0.044, 0.069, 0.036);
  for (const i of sides) k.beam(indigo, [0, 2.416, 0.777], [0.165 * i, 2.482, 0.719], 0.024);
  k.gem(coral, 0, 2.354, 0.692, 0.153, 0.115, 0.083);
  for (const a of [-0.79, 0.79])
    k.gem(gold, 0.823, 2.886, 0.147, 0.091, 0.321, 0.088, true, a, -0.31);
  k.bud(moon, 0.823, 2.919, 0.152, 0.087, true);
}

function noodle(k: Kit, variant = 0) {
  if (variant % 2) {
    // Open grill with a barrel hood, backlit menu slats and three stools.
    k.bevel(teak, 0, 0.437, -0.31, 3.899, 0.861, 1.609);
    k.bevel(steel, 0, 0.92, -0.307, 3.963, 0.154, 1.649);
    k.box(ink, 0, 1.006, -0.19, 2.316, 0.051, 0.996);
    for (let j = -5; j <= 5; j++) {
      const x = 0.198 * j;
      k.box(j % 2 ? saffron : vermilion, x, 1.051, -0.19, 0.067, 0.054, 0.814, 0, 0, 0, true);
      if (j % 2) {
        k.beam(cream, [x, 1.097, -0.623], [x + 0.058, 1.097, 0.419], 0.029);
        for (let y = 0; y < 3; y++)
          k.bud(y === 1 ? mint : coral, x, 1.135, -0.463 + y * 0.25, 0.11);
      }
    }
    for (const s of sides) {
      const x = 1.779 * s;
      k.drum(steel, x, 1.357, -0.913, 0.084, 1.396, 1, 8);
      k.orb(coral, x, 1.617, -0.438, 0.174, 0.312, 0.202, true);
      k.beam(ink, [x, 1.918, -0.433], [x, 2.111, -0.913], 0.053);
    }
    k.bevel(indigo, 0, 1.82, -0.882, 3.55, 0.644, 0.422);
    for (let j = -4; j <= 4; j++)
      k.box(
        j % 2 ? pink : pool,
        0.347 * j,
        1.865,
        -0.635,
        0.189,
        0.349,
        0.055,
        0,
        0,
        j * 0.046,
        true,
      );
    for (let j = -1; j <= 1; j++) {
      k.drum(ink, j * 1.187, 0.343, 0.918, 0.107, 0.671, 1, 8);
      k.drum(brass, j * 1.187, 0.645, 0.918, 0.326, 0.13, 1, 10);
      k.orb(vermilion, j * 1.187, 0.728, 0.918, 0.306, 0.125, 0.306);
    }
    return;
  }
  canopy(k, coral, vermilion);
  plinth(k, teak, brass, cream, 0.6);
  // Roof menu, visible from both north-south and east-west alleys.
  k.box(indigo, 0, 1.597, -0.024, 2.678, 0.052, 1.688, 0.17);
  for (const i of sides) {
    k.box(moon, i * 1.27, 1.649, -0.024, 0.04, 0.073, 1.581, 0.17, 0, 0, true);
    for (let j = -1; j <= 1; j++)
      k.box(coral, i * 0.963, 1.694 - j * 0.041, j * 0.244, 0.317, 0.063, 0.111, 0.17, 0, 0, true);
  }
  k.orb(cream, 0, 1.669, 0.288, 0.564, 0.149, 0.392, true);
  k.orb(teak, 0, 1.823, 0.171, 0.559, 0.064, 0.208);
  k.box(moon, 0, 1.861, 0.282, 1.198, 0.031, 0.098, 0.17, 0, 0, true);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.306;
    k.beam(moon, [x, 1.809, -0.198], [x + 0.093, 1.853, -0.434], 0.039, true);
    k.beam(moon, [x + 0.093, 1.853, -0.434], [x, 1.885, -0.674], 0.039, true);
  }
  for (const i of [-1, 0, 1]) {
    k.drum(indigo, i * 1.02, 0.72, 0.79, 0.18, 0.201, 1.72);
    k.drum(gold, i * 1.02, 0.82, 0.79, 0.254, 0.04);
    k.box(teak, i * 1.02 + 0.14, 0.94, 0.79, 0.039, 0.49, 0.031, 0.16, 0, -0.37);
    k.orb(coral, i * 1.24, 1.17, 1.08, 0.23, 0.27, 0.19, true);
  }
}

function vending(k: Kit) {
  plinth(k, shade, pool, indigo, 0.28);
  k.bevel(coral, 0, 1.1, 0, 3.56, 1.73, 1.84);
  k.box(cream, 0, 1.32, 0.94, 3.2, 0.96, 0.12);
  k.box(ink, -0.31, 0.593, 0.95, 2.07, 0.27, 0.08);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 6; i++) {
      k.drum(
        [pink, sea, rani, mint, saffron][(i + 2 * j) % 5],
        i * 0.49 - 1.23,
        1.11 + j * 0.385,
        1.044,
        0.138,
        0.28,
      );
    }
  k.box(pool, 0, 1.92, 0.931, 3.55, 0.064, 0.068, 0, 0, 0, true);
  k.box(vermilion, 0, 1.989, 0, 3.27, 0.059, 1.44);
  for (let j = -3; j <= 3; j++) k.box(slate, j * 0.317, 2.042, -0.178, 0.155, 0.071, 0.705);
  k.box(cream, 0, 2.044, 0.491, 2.918, 0.061, 0.189, 0, 0, 0, true);
  k.box(ink, 1.344, 0.751, 1.006, 0.402, 0.478, 0.126);
  k.box(mint, 1.344, 0.821, 1.079, 0.266, 0.148, 0.068, 0, 0, 0, true);
}

function localTrain(k: Kit) {
  plinth(k, ink, coral, cream, 0.82);
  k.box(cream, 0, 1.18, 0, 3.84, 0.82, 2.23);
  for (let i = 0; i < 6; i++)
    k.box(
      i === 2 || i === 3 ? moon : ink,
      -1.55 + 0.62 * i,
      1.175,
      1.125,
      0.49,
      0.51,
      0.04,
      0,
      0,
      0,
      i === 2 || i === 3,
    );
  k.box(coral, 0, 1.52, 0, 3.91, 0.179, 2.34);
  k.box(steel, 0, 1.69, 0, 3.89, 0.21, 2.24);
  for (const s of sides) {
    k.box(coral, 0, 1.809, 0.944 * s, 3.863, 0.056, 0.284);
    k.box(cream, 0, 1.844, 0.853 * s, 3.863, 0.048, 0.05);
    for (let j = 0; j < 9; j++) k.box(ink, -1.706 + 0.429 * j, 1.82, 0.686 * s, 0.315, 0.061, 0.19);
    for (let j = 0; j < 4; j++) k.box(ink, -0.297 + 0.215 * j, 1.812, 0, 0.132, 0.081, 0.998);
  }
  for (const i of sides) {
    k.box(slate, i * 1.15, 1.85, 0, 1.17, 0.17, 1.1);
    k.drum(steel, i * 1.15, 1.97, 0, 0.42, 0.172);
    for (let j = -2; j <= 2; j++) k.box(ink, i * 1.15 + j * 0.131, 2.066, 0, 0.066, 0.023, 0.57);
    for (const j of sides) k.bud(moon, 1.938 * i, 0.61, 0.745 * j, 0.103, true);
  }
}

function haveli(k: Kit) {
  plinth(k, vermilion, cream, 0xd27451, 0.44);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.762,
      h = i === 0 ? 1.92 : 1.35;
    k.box(0xd26a4d, x, 0.44 + h / 2, 0, 0.76, h, 1.81);
    k.box(cream, x, 0.43 + h, 0, 0.79, 0.083, 1.96);
    for (const j of sides) {
      k.box(vermilion, x, h + 0.49, j * 0.761, 0.771, 0.115, 0.139);
      k.bud(moon, x, h + 0.56, j * 0.761, 0.062, true);
    }
    if (i === 0 || Math.abs(i) === 2) smallSpire(k, x, 0.5 + h, 0, 0xee916a, 0.377);
    for (const j of sides) {
      k.box(vermilion, x, 0.72, j * 0.912, 0.44, 0.58, 0.035);
      k.orb(vermilion, x, 1.03, j * 0.916, 0.217, 0.259, 0.027);
      k.box(gold, x, 1.32, j * 0.98, 0.55, 0.042, 0.24);
      k.box(cream, x * 0.99 + 0.301, 1.02, j * 0.93, 0.043, 1.12, 0.066);
    }
  }
}

export const asianScenes: Record<string, District> = {
  wedding: [mandap, buffet, urn],
  dubai: [
    aquarium,
    showcase,
    (k) => {
      palm(k);
      for (const i of sides) {
        k.box(brass, i * 1.13, 0.121, 0, 1.51, 0.233, 0.694);
        k.drum(pool, i * 1.589, 0.276, 0, 0.219, 0.08, 1, 8, 0, 0, 0, true);
        for (let j = -1; j <= 1; j++)
          k.bud(gold, 0.611 * i, 1.737 + j * 0.081, 0.285 + j * 0.208, 0.117);
      }
    },
  ],
  bali: [
    splitGate,
    (k, variant = 0) => {
      skiff(k, variant % 2 ? sea : coral, gold);
      if (variant % 2) {
        // Stepped prow and triangular batik pennant on a fishing outrigger.
        k.drum(teak, -0.824, 1.449, 0, 0.055, 1.471, 1, 7);
        for (let j = 0; j < 5; j++) {
          const w = 0.827 - j * 0.145;
          k.box(j % 2 ? cream : coral, -0.824 + w / 2, 2.093 - j * 0.091, 0, w, 0.102, 0.056);
        }
        k.beam(teak, [-1.648, 1.03, 0], [-0.825, 2.01, 0], 0.037);
        for (let i = 0; i < 3; i++) {
          k.drum(teak, -0.34 + i * 0.445, 1.012, -0.107, 0.22, 0.338, 1.09, 9);
          k.drum(ink, -0.34 + i * 0.445, 1.182, -0.107, 0.182, 0.037, 1, 9);
          k.gem(steel, -0.34 + i * 0.445, 1.232, -0.107, 0.092, 0.082, 0.181);
        }
      }
      for (const s of sides) {
        k.box(brass, 0, 0.69, 1.034 * s, 3.14, 0.15, 0.137);
        for (const j of sides) k.box(cream, 1.06 * j, 0.775, 0.655 * s, 0.066, 0.081, 0.92);
        k.beam(teak, [0.46, 0.971, s * 0.381], [-0.68, 0.986, s * 0.906], 0.058);
        k.box(gold, -0.676, 1.005, s * 0.908, 0.376, 0.065, 0.183, 0, -s * 0.47);
      }
      k.box(leaf, 1.169, 0.912, 0, 0.517, 0.189, 0.711);
      for (const i of sides) k.box(cream, 1.169 + i * 0.121, 1.021, 0, 0.033, 0.037, 0.713);
    },
    (k) => {
      palm(k, 0, 0, 1.77, false);
      for (const i of sides) {
        k.gem(leaf, 0.877 * i, 0.275, 0.25, 0.896, 0.371, 0.468, false, 0.15 * i);
        k.bud(teak, 1.07 * i, 0.424, -0.141, 0.32);
        k.bud(gold, 0.639 * i, 0.615, 0.476, 0.207);
      }
    },
  ],
  moon: [
    (k) => show(k, true),
    (k) => {
      skiff(k, rani, pool);
      k.beam(teak, [-1.53, 0.74, 0], [-1.95, 1.5, 0], 0.093);
      for (let j = 0; j < 6; j++)
        k.bud(j % 2 ? pool : pink, -1.9 + 0.119 * j, 1.45 - 0.114 * j, 0, 0.088, true);
      k.box(ink, 1.33, 0.933, 0, 0.55, 0.41, 0.791);
      k.beam(slate, [1.39, 0.99, 0], [1.986, 0.4, 0], 0.065);
      for (const i of sides) {
        k.beam(
          i === 1 ? pink : pool,
          [-1.45, 0.588, i * 0.59],
          [1.443, 0.588, i * 0.59],
          0.042,
          true,
        );
        k.box(indigo, i * 0.29, 0.909, 0, 0.36, 0.188, 1.024);
        for (const j of sides)
          k.box(
            i === 1 ? pink : pool,
            i * 0.29,
            1.008,
            0.237 * j,
            0.374,
            0.052,
            0.113,
            0,
            0,
            0,
            true,
          );
      }
    },
    tiki,
  ],
  tokyo: [mascot, noodle, vending],
  seoul: [
    (k) => show(k, false),
    (k) => {
      plinth(k, shade, indigo, ink, 0.77);
      for (let j = 0; j < 11; j++) {
        const x = -1.73 + j * 0.345;
        k.box(cream, x, 0.812, 0.42, 0.305, 0.045, 1.17);
        if (j % 4 !== 0) k.box(ink, x - 0.13, 0.855, 0.088, 0.153, 0.075, 0.69);
        k.box(j % 2 ? pink : pool, x, 0.85, -0.68, 0.221, 0.104, 0.28, 0, 0, 0, true);
      }
    },
    (k) => {
      plinth(k, shade, indigo, ink, 0.24);
      for (const s of sides) speaker(k, s * 0.74, 0.25, 0.11, 1.51);
      k.box(pink, 0, 1.76, 0.12, 2.13, 0.095, 0.71, 0, 0, 0, true);
    },
  ],
  jaipur: [
    haveli,
    (k) => {
      plinth(k, coral, cream, sea, 0.6);
      k.box(pool, 0, 0.601, 0, 3.31, 0.039, 1.8);
      for (let i = -2; i <= 2; i++) {
        k.drum(cream, i * 0.67, 0.84, 0, 0.126, 0.48, 0.49);
        k.orb(moon, i * 0.67, 1.12, 0, 0.132, 0.163, 0.132);
      }
    },
    (k) => {
      k.drum(0xe59971, 0, 0.371, 0, 0.781, 0.742, 1.374);
      k.ring(cream, 0, 0.719, 0, 1.088);
      plant(k, 0, 0.733, 0, 1.35, true);
    },
  ],
  depot: [
    localTrain,
    (k) => market(k, sea, cream),
    (k) => {
      plinth(k, teak, steel, ink, 0.23);
      for (let i = 0; i < 3; i++) {
        const x = i === 0 ? 0.81 : -0.82,
          y = i === 2 ? 1.03 : 0.49;
        k.box([coral, sea, brass][i], x, y, 0, 1.5, 0.51, 1.67);
        for (const j of sides) k.box(gold, x, y, 0.53 * j, 1.53, 0.52, 0.084);
        k.box(ink, x, y + 0.286, 0, 0.639, 0.114, 0.122);
      }
    },
  ],
};
