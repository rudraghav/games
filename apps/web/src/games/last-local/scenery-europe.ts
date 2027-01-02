import {
  type Kit,
  type Paint,
  brass,
  finish,
  coral,
  cream,
  gold,
  ink,
  leaf,
  mint,
  moon,
  plant,
  plinth,
  pool,
  sea,
  shade,
  sides,
  skiff,
  slate,
  steel,
  table,
  tau,
  teak,
} from '../arcade-kit/scenery-kit';
import type { District } from './scenery-asia';

function lattice(k: Kit) {
  plinth(k, slate, brass, finish(0x96755b, 'limestone'), 0.27);
  for (const side of sides) {
    for (let n = 0; n < 6; n++) {
      const x = side * (0.81 + 0.145 * n),
        y = 1.945 - 0.192 * n;
      k.beam(brass, [x, y, 0.512 + 0.047 * n], [x, y, -0.512 - 0.047 * n], 0.029);
      k.bud(moon, x, y, 0.512 + 0.047 * n, 0.04, true);
    }
  }
  for (const i of sides) {
    for (const j of sides) {
      const a = i * 1.69,
        b = 0.911 * j;
      k.box(finish(steel, 'steel'), a, 0.38, b, 0.55, 0.31, 0.47);
      k.beam(teak, [a, 0.4, b], [i * 0.58, 2.11, j * 0.42], 0.117);
      k.beam(gold, [a, 0.4, b + 0.056], [i * 0.58, 2.11, j * 0.42 + 0.056], 0.061);
      k.bud(moon, a, 0.568, b, 0.093, true);
      k.beam(brass, [a, 0.51, b], [i * 0.58, 2, j * -0.42], 0.052);
    }
    for (let j = 0; j < 4; j++) {
      const x1 = -1.39 + j * 0.69,
        x2 = x1 + 0.68;
      k.beam(gold, [x1, 0.94, i * 0.721], [x2 * 0.68, 1.68, i * 0.5], 0.04);
      k.beam(brass, [x2, 0.94, i * 0.721], [x1 * 0.68, 1.68, i * 0.5], 0.04);
    }
    // Curved ironwork over the open arch. A second line of scalloped
    // braces hangs from the truss, readable even in the short camera axis.
    const arch = (j: number): [number, number, number] => {
      const t = j / 6;
      return [1.43 * t, 0.86 - 0.43 * t ** 4, i * (0.763 + 0.119 * t * t)];
    };
    for (let j = -6; j < 6; j++) {
      k.beam(0xd08b47, arch(j), arch(j + 1), 0.043);
      if (j % 2 === 0) k.beam(brass, arch(j), [(1.43 * j) / 6, 0.957, 0.758 * i], 0.027);
    }
    k.box(brass, 0, 0.93, i * 0.75, 2.91, 0.079, 0.086);
  }
  k.box(teak, 0, 2.02, 0, 1.81, 0.18, 1.27);
  k.box(finish(gold, 'brass'), 0, 2.124, 0, 1.86, 0.068, 1.31);
  for (const i of sides) {
    k.box(teak, 0, 2.174, 0.568 * i, 1.637, 0.06, 0.06);
    k.box(teak, 0.793 * i, 2.174, 0, 0.06, 0.06, 1.11);
    for (const j of sides)
      k.beam(brass, [0.731 * i, 2.17, 0.531 * j], [0.317 * i, 2.89, 0.317 * j], 0.065);
  }
  k.drum(finish(0x8f5334, 'brass'), 0, 2.37, 0, 0.71, 0.42, 0.44, 4, 0, Math.PI / 4);
  k.box(ink, 0, 2.903, 0, 0.796, 0.094, 0.772);
  k.box(gold, 0, 2.956, 0, 0.657, 0.045, 0.632);
  k.drum(brass, 0, 3.11, 0, 0.291, 0.28, 0.311, 4, 0, Math.PI / 4);
  k.bud(moon, 0, 3.281, 0, 0.096, true);
  for (const i of sides)
    for (const j of sides) {
      k.beam(gold, [1.633 * i, 0.564, 0.812 * j], [0.865 * i, 0.579, 0.483 * j], 0.031, true);
      k.beam(steel, [1.381 * i, 0.961, 0.882 * j], [0.92 * i, 1.832, 0.576 * j], 0.052);
      k.bud(moon, i * 1.12, 1.385, 0.713 * j, 0.054, true);
    }
  for (let i = -3; i <= 3; i++) k.bud(moon, 0.267 * i, 2.122, 0.68, 0.05, true);
}

function lamp(k: Kit) {
  k.drum(finish(steel, 'marble'), 0, 0.14, 0, 1.18, 0.29, 1.16);
  k.drum(ink, 0, 0.37, 0, 0.55, 0.33, 0.52);
  k.drum(ink, 0, 1.04, 0, 0.129, 1.22);
  k.drum(gold, 0, 1.34, 0, 0.188, 0.084);
  for (const i of [-1, 0, 1]) {
    const x = i * 0.82,
      h = i === 0 ? 2 : 1.732;
    k.beam(slate, [0, 1.09, 0], [x, h - 0.217, 0], 0.091);
    k.drum(gold, x, h - 0.251, 0, 0.219, 0.087, 1.21, 6);
    k.drum(moon, x, h, 0, 0.213, 0.41, 1.32, 6, 0, 0, 0, true);
    k.drum(slate, x, h + 0.33, 0, 0.341, 0.263, 0.21, 6);
    k.bud(gold, x, h + 0.48, 0, 0.076);
  }
}

const stone = 0xd5ae83,
  joint = 0x906140,
  sand = 0xe6c598;
function arch(k: Kit, x: number, y: number, z: number, r: number) {
  for (let i = 0; i < 9; i++) {
    const a = (Math.PI * (i + 0.5)) / 9;
    k.box(
      i === 4 ? cream : i % 2 ? stone : sand,
      x + Math.cos(a) * r,
      y + Math.sin(a) * r,
      z,
      0.235,
      0.37 * r,
      0.16,
      0,
      0,
      a,
    );
  }
}
function colosseum(k: Kit) {
  plinth(k, joint, sand, stone, 0.3);
  for (let i = -1; i <= 1; i++) {
    for (let row = 0; row < (i === 1 ? 1 : 2); row++) {
      const h = 1.01 * row + 0.31,
        x = i * 1.264;
      k.box(finish(stone, 'limestone'), x, h + 0.51, 0, 1.24, 1.02, 1.733);
      k.box(finish(sand, 'marble'), x, h + 1, 0, 1.28, 0.101, 2.12);
      for (const j of sides) {
        k.box(ink, x, h + 0.25, 0.876 * j, 0.698, 0.493, 0.02);
        k.orb(ink, x, h + 0.486, 0.88 * j, 0.35, 0.329, 0.029);
        arch(k, x, h + 0.47, 0.95 * j, 0.419);
        k.drum(cream, x - 0.533, h + 0.5, 0.986 * j, 0.098, 0.974, 1.02, 8);
        k.drum(joint, x - 0.533, h + 0.91, 0.986 * j, 0.154, 0.086, 1, 8);
      }
    }
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.264,
      y = i === 1 ? 1.387 : 2.397;
    k.box(joint, x, y, 0, 0.932, 0.06, 1.419);
    k.box(0x503639, x, y + 0.033, 0, 0.736, 0.044, 1.198);
    for (const side of sides) {
      k.box(stone, x + 0.571 * side, y + 0.07, 0, 0.155, 0.178, 1.881);
      for (let n = -2; n < 3; n++)
        k.box(n % 2 ? stone : cream, x + n * 0.251, y + 0.142, 0.864 * side, 0.231, 0.224, 0.234);
    }
  }
  plant(k, 1.52, 1.37, 0.09, 0.6);
}
function rubble(k: Kit) {
  plinth(k, joint, stone, 0xb78e6c, 0.21);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 2; j++) {
      const x = -1.53 + i * 0.767,
        z = j - 0.5;
      k.box(finish(j % 2 === i % 2 ? stone : sand, 'limestone'), x, 0.39, z, 0.741, 0.34, 0.978);
      if ((i * j) % 2 === 0)
        k.box(
          sand,
          x - 0.06,
          0.724,
          z + 0.04,
          0.714,
          0.31,
          0.89,
          0,
          Math.sin(4 * i + j) * 0.34,
          0.03,
        );
    }
  }
  k.drum(cream, -0.054, 1.213, 0, 0.332, 2.275, 1, 10, 0, 0.221, Math.PI / 2);
}
function column(k: Kit) {
  plinth(k, joint, stone, sand, 0.27);
  k.drum(joint, 0, 0.39, 0, 1.12, 0.212);
  k.drum(cream, 0, 1.06, 0, 0.78, 1.36, 0.932);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    k.drum(stone, 0.741 * Math.sin(a), 1.04, 0.741 * Math.cos(a), 0.097, 1.32, 1, 6);
  }
  k.drum(sand, 0, 1.759, 0, 0.977, 0.172, 1.212);
  k.box(finish(cream, 'marble'), 0, 1.893, 0, 2.4, 0.141, 1.844);
}

function clock(k: Kit) {
  plinth(k, slate, gold, brass, 0.21);
  k.box(finish(0x91562d, 'limestone'), 0, 1.228, 0, 2.32, 2.04, 1.79);
  for (const i of sides) {
    for (const j of sides) {
      k.box(0xf0bf71, i * 1.139, 1.375, j * 0.894, 0.168, 2.32, 0.156);
      k.drum(steel, i * 1.139, 2.74, j * 0.894, 0.176, 0.68, 0, 4);
    }
    for (const y of [0.471, 0.558, 2.14, 2.294]) k.box(sand, 0, y, 0, 2.513, 0.059, 1.938);
    k.drum(ink, 0, 1.369, i * 0.923, 0.776, 0.102, 1, 16, Math.PI / 2);
    k.drum(moon, 0, 1.369, i * 0.996, 0.679, 0.035, 1, 16, Math.PI / 2, 0, 0, true);
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12;
      k.box(
        ink,
        Math.cos(a) * 0.542,
        1.369 + Math.sin(a) * 0.542,
        i * 1.02,
        0.127,
        0.036,
        0.021,
        0,
        0,
        a,
      );
    }
    k.beam(ink, [0, 1.369, i * 1.039], [0.291, 1.52, i * 1.039], 0.043);
    k.beam(ink, [0, 1.369, i * 1.039], [-0.145, 1.792, i * 1.039], 0.039);
  }
  k.drum(0x34656d, 0, 2.713, 0, 1.377, 0.774, 0.34, 4, 0, Math.PI / 4);
  for (const i of sides) {
    for (const j of sides) {
      k.beam(brass, [0.977 * i, 2.336, 0.977 * j], [0.338 * i, 3.089, 0.338 * j], 0.039);
      k.bud(moon, 1.139 * i, 3.116, 0.894 * j, 0.068, true);
    }
    for (let j = -2; j <= 2; j++) {
      k.box(j % 2 ? ink : gold, i * 1.342, 0.471, 0.356 * j, 0.131, 0.055, 0.232);
      k.box(steel, i * 1.421, 0.347, 0.356 * j, 0.323, 0.298, 0.342);
    }
  }
  k.drum(gold, 0, 3.101, 0, 0.494, 0.103, 1, 4, 0, Math.PI / 4);
  k.drum(leaf, 0, 3.408, 0, 0.427, 0.545, 0, 4, 0, Math.PI / 4);
  k.bud(gold, 0, 3.812, 0, 0.103);
}
function bus(k: Kit) {
  plinth(k, shade, steel, coral, 0.233);
  k.bevel(finish(0xb51c33, 'lacquer'), 0, 1.026, 0, 3.933, 1.518, 2.034);
  for (const i of sides) {
    for (const j of sides)
      k.drum(ink, i * 1.25, 0.305, j * 1.032, 0.281, 0.192, 1, 10, Math.PI / 2);
    for (let j = 0; j < 7; j++) {
      for (const h of [0.788, 1.484])
        k.box(
          finish(j % 3 === 1 ? steel : ink, 'glass'),
          -1.65 + j * 0.551,
          h,
          i * 1.032,
          0.483,
          0.376,
          0.058,
        );
    }
    k.box(cream, 0, 1.109, i * 1.03, 3.891, 0.087, 0.07);
    k.box(slate, i * 1.97, 1.493, 0, 0.067, 0.362, 1.796);
  }
  k.bevel(finish(coral, 'lacquer'), 0, 1.899, 0, 3.922, 0.231, 2.055);
  k.box(0xab1b34, 0.479, 2.026, 0, 1.191, 0.052, 1.142);
  // Upper-deck hatch, fan grilles and edge lights, including vertical buses.
  k.box(ink, 0.479, 2.079, 0, 1.034, 0.068, 0.94);
  k.box(steel, 0.282, 2.105, 0, 0.537, 0.078, 0.891);
  for (let j = -2; j <= 2; j++) k.box(ink, -0.974 + j * 0.097, 2.05, 0, 0.054, 0.064, 0.986);
  for (const i of sides) {
    k.box(vermilion, 0, 2.051, 0.874 * i, 3.747, 0.088, 0.148);
    k.box(moon, 1.797, 2.103, 0.879 * i, 0.164, 0.051, 0.121, 0, 0, 0, true);
    k.box(coral, -1.783, 2.103, 0.879 * i, 0.19, 0.052, 0.121, 0, 0, 0, true);
  }
}
function phone(k: Kit) {
  plinth(k, ink, vermilion, coral, 0.27);
  k.box(coral, 0, 0.987, 0, 2.98, 1.549, 1.687);
  for (const i of sides) {
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 4; b++) {
        k.box(
          b === 3 ? steel : ink,
          (a - 1) * 0.806,
          0.531 + b * 0.262,
          0.86 * i,
          0.703,
          0.198,
          0.045,
        );
      }
    k.box(moon, 0, 1.596, i * 0.87, 2.471, 0.13, 0.087, 0, 0, 0, true);
  }
  k.orb(vermilion, 0, 1.764, 0, 1.662, 0.256, 1.059);
}
const vermilion = 0x9f1b24;

function fountain(k: Kit) {
  plinth(k, joint, cream, sand, 0.254);
  for (let i = 0; i < 3; i++) {
    const r = 0.994 - 0.308 * i,
      h = 0.47 + i * 0.601;
    k.drum(finish(stone, 'marble'), 0, h - 0.032, 0, r * 0.684, 0.25, 1.39, 16);
    k.ring(cream, 0, h + 0.093, 0, r * 0.918);
    k.drum(finish(sea, 'water'), 0, h + 0.082, 0, r * 0.849, 0.045);
    if (i < 2) k.drum(cream, 0, h + 0.381, 0, 0.175, 0.641, 0.914);
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8,
        t = r * 0.883;
      k.beam(
        pool,
        [Math.sin(a) * t, h + 0.126, Math.cos(a) * t],
        [Math.sin(a) * (t + 0.071), h - (i === 0 ? 0.173 : 0.443), Math.cos(a) * (t + 0.071)],
        0.021,
      );
    }
  }
  k.gem(pool, 0, 1.946, 0, 0.101, 0.273, 0.091);
  for (const i of sides) plant(k, 1.432 * i, 0.25, 0.05, 0.976, true);
}

function striped(k: Kit, a: Paint, b: Paint) {
  k.drum(ink, 0, 0.12, 0, 1.061, 0.24);
  for (let j = 0; j < 8; j++) k.drum(j % 2 ? a : b, 0, 0.288 + j * 0.163, 0, 0.489, 0.163);
  k.ring(gold, 0, 1.514, 0, 0.49);
  k.drum(brass, 0, 1.69, 0, 0.598, 0.366, 0, 8);
}

function chapel(k: Kit) {
  // Whitewash at night. Any paler and it outshines the operator.
  const blue = 0x2262ab,
    wash = 0xa3a5a8;
  plinth(k, stone, wash, wash, 0.33);
  k.box(finish(wash, 'limestone'), 0.42, 0.805, 0, 2.67, 1.326, 1.9);
  k.drum(wash, 0.61, 1.457, 0, 0.906, 0.597, 1, 16);
  k.orb(blue, 0.61, 1.715, 0, 0.969, 0.797, 0.972);
  k.bud(moon, 0.61, 2.527, 0, 0.112);
  k.box(wash, -1.25, 1.05, 0.56, 0.753, 1.87, 0.568);
  k.orb(wash, -1.25, 1.957, 0.56, 0.381, 0.411, 0.283);
  k.box(ink, -1.25, 1.72, 0.82, 0.395, 0.412, 0.088);
  k.drum(gold, -1.25, 1.738, 0.898, 0.129, 0.24, 0.56);
  for (let j = 0; j < 3; j++) {
    const x = -0.311 + 0.817 * j;
    k.box(blue, x, 0.68, 0.974, 0.43, 0.75, 0.076);
    k.orb(blue, x, 1.031, 0.974, 0.215, 0.211, 0.04);
    k.box(sand, x, 1.287, 0.973, 0.601, 0.066, 0.214);
  }
  plant(k, 1.69, 0.334, 0.948, 0.721, true);
}

function church(k: Kit) {
  plinth(k, slate, steel, 0x9aa3ab, 0.272);
  for (let i = -6; i <= 6; i++) {
    const h = 0.54 + 3.04 / (1 + 0.093 * i * i);
    k.box(finish(i % 2 ? 0x768a9f : 0x8b98a8, 'marble'), i * 0.281, h * 0.5, 0, 0.251, h, 1.457);
    k.box(0x9aa3ab, i * 0.281, h, 0.017, 0.261, 0.072, 1.559);
    if (i) {
      k.box(slate, i * 0.281, h * 0.535, 0.735, 0.076, h * 0.619, 0.044);
      k.box(steel, i * 0.281, h + 0.047, 0.024, 0.059, 0.055, 1.337);
      k.box(0x77a1b6, i * 0.281, h + 0.067, -0.519, 0.169, 0.032, 0.116);
    }
  }
  k.drum(steel, 0, 3.976, 0, 0.378, 0.793, 0, 4, 0, Math.PI / 4);
  k.drum(ink, 0, 2.66, 0.807, 0.41, 0.175, 1, 12, Math.PI / 2);
  k.drum(moon, 0, 2.66, 0.914, 0.318, 0.08, 1, 12, Math.PI / 2);
  k.box(ink, 0, 0.732, 0.801, 0.512, 0.951, 0.113);
  k.box(brass, 0, 1.232, 0.931, 0.721, 0.118, 0.262);
}

export const europeScenes: Record<string, District> = {
  paris: [
    lattice,
    (k) => {
      for (const i of sides) {
        table(k, i * 0.94, 0, coral);
        for (const j of sides) {
          k.drum(teak, 0.94 * i, 0.371, 0.939 * j, 0.21, 0.742);
          k.drum(finish(coral, 'wicker'), 0.94 * i, 0.764, 0.939 * j, 0.287, 0.092);
          const x = 0.94 * i;
          for (const arm of sides)
            k.beam(
              teak,
              [x + 0.184 * arm, 0.72, j * 1.06],
              [x + 0.224 * arm, 1.151, j * 1.125],
              0.038,
            );
          k.box(finish(0xd7ac72, 'wicker'), x, 1.061, j * 1.123, 0.47, 0.228, 0.076, -0.138 * j);
          k.beam(teak, [x - 0.24, 1.172, j * 1.133], [x + 0.24, 1.172, j * 1.133], 0.041);
        }
      }
    },
    lamp,
  ],
  rome: [colosseum, rubble, column],
  london: [clock, bus, phone],
  venice: [
    fountain,
    (k) => {
      skiff(k, ink, gold);
      k.box(coral, 0.09, 0.956, 0, 0.775, 0.151, 0.91);
      k.beam(brass, [1.482, 0.79, 0], [1.912, 1.5, 0], 0.079);
      k.beam(teak, [-1.18, 1.16, -0.973], [-0.67, 0.692, 1.083], 0.056);
    },
    (k) => striped(k, coral, cream),
  ],
  santorini: [
    chapel,
    (k) => {
      skiff(k, cream, 0x4178d4);
      k.beam(teak, [0, 0.645, 0], [0, 2.105, 0], 0.066);
      k.gem(cream, 0.448, 1.5, 0, 0.662, 0.742, 0.182, false, 0.687);
      k.gem(mint, -0.524, 1.419, 0, 0.489, 0.46, 0.137, false, -0.54);
    },
    (k) => {
      k.drum(sand, 0, 0.211, 0, 1.116, 0.421, 0.81);
      k.orb(leaf, 0, 1.143, 0, 0.722, 1.154, 0.564);
      k.drum(0x185d4b, 0, 1.517, 0, 0.639, 1.407, 0, 8);
    },
  ],
  reykjavik: [
    church,
    (k) => {
      skiff(k, coral, cream);
      k.box(cream, 0.573, 1.124, 0, 1.114, 0.687, 1.316);
      k.box(finish(sea, 'glass'), 0.573, 1.3, 0.661, 0.938, 0.234, 0.059);
      k.box(steel, 0.573, 1.494, 0, 1.214, 0.124, 1.399);
      k.drum(slate, 0.841, 1.762, 0, 0.123, 0.451);
      k.ring(coral, -0.481, 1.046, 0, 0.243);
    },
    (k) => {
      for (let i = -1; i <= 1; i++) {
        const h = 1.412 - i * 0.37;
        k.drum(slate, i * 0.926, h * 0.483, 0, 0.628, h, 1, 6);
        k.drum(cream, i * 0.926, h, 0, 0.633, 0.102, 1, 6);
      }
    },
  ],
};
