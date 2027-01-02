import { finish, sides, tau } from '../arcade-kit/scenery-kit';
import { edgeX, edgeZ } from './map';
import type { Town } from './town-surfaces';

const metal = 0x29262b,
  iron = 0x575052,
  stone = 0xab8972,
  lamp = 0xffd597;
const palette = [0xc1886e, 0xbbac95, 0x888c97, 0x979286, 0x647e81, 0xad7366];
const half = Math.PI / 2;

function windowBay(k: Town, x: number, y: number, w: number, bright: boolean, broken: boolean) {
  k.box(metal, x, y, 0.04, w + 0.14, 1.82, 0.08);
  if (bright) {
    k.face('glass', broken ? 0xff884c : 0xffdfc1, x, y, 0.089, w, 1.68);
    k.face('halo', broken ? 0xff6124 : 0xffac56, x, y, 0.24, w * 2.1, 3.4);
  } else {
    k.box(finish(0x252935, 'glass'), x, y, 0.09, w, 1.68, 0.04);
  }
  for (const i of sides) k.box(iron, x + i * (w / 2 + 0.05), y, 0.119, 0.095, 1.86, 0.15);
  k.box(stone, x, y - 0.96, 0.13, w + 0.4, 0.12, 0.32);
  k.box(iron, x, y + 0.97, 0.08, w + 0.34, 0.13, 0.22);
  k.box(metal, x, y, 0.15, 0.08, 1.7, 0.09, 0, 0, broken ? 0.27 : 0);
  k.box(metal, x, y + 0.17, 0.15, w, 0.07, 0.08);
  if (broken) {
    for (let j = -1; j <= 1; j++)
      k.box(
        finish(j === 1 ? 0x573d2e : 0x826451, 'timber'),
        x,
        y + j * 0.4,
        0.26 + j * 0.04,
        w + 0.4,
        0.19,
        0.085,
        0,
        0,
        0.5 * k.random() - 0.35,
      );
  }
}

function balcony(k: Town, y: number, w: number) {
  k.box(iron, 0, y, 0.4, w, 0.16, 0.86);
  for (let n = 0; n < 3; n++) k.box(metal, 0, y + 0.42 + n * 0.25, 0.8, w, 0.06, 0.08);
  const count = Math.floor(w / 0.39);
  for (let i = 0; i <= count; i++)
    k.box(metal, w * (i / count - 0.5), y + 0.46, 0.8, 0.055, 0.95, 0.06);
  for (const dir of sides)
    k.beam(iron, [dir * w * 0.41, y - 0.55, 0], [dir * w * 0.41, y, 0.72], 0.05);
}

function clockTower(k: Town, y: number) {
  k.box(iron, 0, y, -2, 5.2, 0.34, 5.2);
  k.box(finish(0x986e5a, 'limestone'), 0, y + 2, -2, 4.4, 4.2, 4.4);
  for (const dir of sides) {
    k.box(iron, dir * 2.1, y + 2, 0.21, 0.4, 4.05, 0.43);
    k.box(stone, dir * 2.1, y + 3.85, 0.21, 0.65, 0.22, 0.69);
    k.drum(iron, dir * 2.1, y + 4.59, 0.21, 0.35, 1.1, 0, 6);
  }
  k.box(stone, 0, y + 4, -2, 4.95, 0.24, 4.95);
  k.box(metal, 0, y + 4.2, -2, 5.3, 0.26, 5.3);
  k.drum(metal, 0, y + 2, 0.29, 1.82, 0.35, 1, 32, half);
  k.face('dial', 0xffe1a8, 0, y + 2, 0.48, 3.5, 3.5);
  k.face('halo', 0xff8030, 0, y + 2, 0.51, 6.4, 6.4);
  k.drum(finish(0x445257, 'shingle'), 0, y + 5.68, -2, 3.68, 2.95, 0.2, 4, 0, Math.PI / 4);
  k.drum(iron, 0, y + 7.53, -2, 0.71, 1.15, 0.75, 8);
  k.drum(metal, 0, y + 9.3, -2, 0.81, 2.8, 0, 8);
  k.bud(lamp, 0, y + 10.7, -2, 0.12, true);
}

// A pair of shuttered side lanes lets the town carry on beyond the square.
// Retaining blocks mark the same street limit as the surrounding shops.
function lane(k: Town, w: number) {
  k.box(iron, 0, -0.18, -5, w, 0.32, 10);
  k.box(metal, 0, 3.5, -9, w + 0.2, 7, 0.46);
  k.face('shutter', 0x815549, 0, 1.87, -8.73, w - 0.3, 3.74);
  for (const i of sides) {
    const x = i * (w / 2 - 0.22);
    k.box(metal, x, 3.5, -4.6, 0.42, 7, 9.2);
    k.face('brick', 0x916045, x - 0.23 * i, 3.5, -4.6, 9.2, 7, -i * half);
    k.box(stone, x, 2.03, 0, 0.58, 4.06, 0.61);
    k.box(iron, x, 2.88, 0.2, 0.67, 0.37, 0.44);
    k.box(metal, x * 0.89, 3.92, -4, 0.16, 0.38, 7);
    k.box(iron, x * 0.88, 4.68, -2, 0.17, 1.57, 0.2);
    k.beam(metal, [x * 0.88, 5.4, -2], [x * 0.5, 4, -2], 0.063);
    k.box(iron, x * 0.82, 1.45, -5, 0.13, 3.02, 0.15);
    k.bevel(0x593e2e, i * 1.1, 0.42, -5.83, 0.91, 0.81, 1.28, i * 0.1);
    k.bud(0xfa8c40, i * 0.81, 2.71, -8.42, 0.14, true);
    k.face('halo', 0xff8636, i * 0.81, 2.71, -8.23, 3.7, 3.71);
  }
  k.box(metal, 0, 3.78, -2, w, 0.46, 1.64);
  for (const y of [4, 5.31]) k.box(iron, 0, y, -1.35, w, 0.15, 0.15);
  for (let n = -6; n <= 6; n++) k.box(metal, n * 0.35, 4.6, -1.35, 0.061, 1.26, 0.061);
  k.face('halo', 0xff8233, 0, -0.009, -6, 4.1, 6.1, 0, true);
  k.shadow(0, 0.03, w * 1.55, 2.47);
  const width = (w - 0.89) / 3;
  for (const d of [-1, 0, 1]) {
    const x = d * width;
    k.bevel(finish(0x7d7166, 'limestone'), x, 0.51, -0.245, width - 0.053, 1.02, 0.52);
    k.box(0x282326, x, 0.77, 0.026, width - 0.081, 0.213, 0.038);
    for (const i of [-1, 0, 1])
      k.box(0xdf9f42, x + width * 0.285 * i, 0.77, 0.053, 0.197, 0.231, 0.02, 0, 0, -0.45);
  }
}

// Shops are built in facade space facing +Z. Doors at the edge of play are
// shuttered or barricaded to distinguish them from the open taproom entrances.
function shop(k: Town, w: number, index: number, sign: string) {
  const tower = sign === 'EXCHANGE';
  const floors = tower ? 1 : Math.floor(k.random() * 3);
  const h = 3.96 + floors * 3;
  const brick = index % 3 !== 1;
  k.box(0x534243, 0, h * 0.5, -2.45, w, h, 4.8);
  k.face(brick ? 'brick' : 'soot', palette[index % palette.length], 0, h * 0.5, 0, w, h);
  k.shadow(0, 0, w * 1.7, 2.9);
  for (const i of sides) {
    k.box(iron, i * (w / 2 - 0.22), h * 0.5, 0.02, 0.36, h, 0.21);
    k.box(stone, i * (w / 2 - 0.22), 0.4, 0.05, 0.48, 0.8, 0.27);
  }
  k.box(iron, 0, 3.76, 0.085, w, 0.25, 0.32);
  k.box(metal, 0, h, -2.05, w + 0.09, 0.29, 5.15);
  for (let j = 0; j < floors; j++) {
    const n = Math.floor(w / 2.18);
    for (let i = 0; i < n; i++) {
      const x = w * ((i + 0.5) / n - 0.5);
      windowBay(k, x, 5.4 + j * 3, (w / n) * 0.55, k.random() > 0.69, k.random() > 0.64);
    }
    if ((j + index) % 3 === 1) balcony(k, 4.08 + j * 3, w - 0.44);
  }
  if (tower) clockTower(k, h);
  else if (index % 3 === 0) {
    k.drum(finish(iron, 'steel'), -1, h + 1, -2.2, 1.12, 2, 1, 14);
    for (const d of sides) k.drum(metal, -1, h + 1 + d * 0.63, -2.2, 1.15, 0.11);
    k.drum(iron, -1, h + 2.21, -2.2, 1.21, 0.42, 0.13);
  } else {
    for (let i = 0; i <= 6; i++)
      k.box(
        iron,
        w * (i / 6 - 0.5) * 0.91,
        h + 0.28,
        -0.3,
        0.2,
        k.random() * 1.8 + 0.62,
        0.18,
        0,
        0,
        k.random() * 0.45 - 0.24,
      );
    k.box(iron, 0, h + 0.61, -0.33, w, 0.16, 0.14, 0, 0, -0.08);
    k.box(metal, w * 0.28, h + 0.81, -2.9, 0.7, 2.4, 1, 0, 0, 0.13);
  }

  const shutter = sign === 'OUTFITTER' || index % 3 !== 0;
  if (shutter) {
    k.box(metal, 0, 1.36, 0.05, w - 0.91, 2.72, 0.14);
    k.face('shutter', index % 2 ? 0x867269 : 0x616773, 0, 1.39, 0.14, w - 1.24, 2.56);
    k.box(iron, 0, 0.17, 0.18, w - 1.18, 0.24, 0.11);
  } else {
    for (const dir of sides) windowBay(k, dir * w * 0.22, 1.39, w * 0.33, index % 2 === 0, true);
  }
  if (sign) {
    const labelW = Math.min(4.95, w - 0.8);
    k.box(metal, 0, 3.14, 0.17, labelW + 0.2, 1.03, 0.32);
    k.face(`sign:${sign}`, sign === 'OUTFITTER' ? 0xffedd2 : 0xd59d73, 0, 3.14, 0.35, labelW, 0.89);
    for (const dir of sides) k.bud(lamp, dir * labelW * 0.37, 3.7, 0.47, 0.062, true);
  } else {
    for (const dir of sides)
      k.beam(metal, [dir * w * 0.43, 2.57, 0.1], [dir * w * 0.43, 2.88, 1.1], 0.041);
    for (let i = 0; i < 12; i++) {
      if (k.random() < 0.16) continue;
      const x = ((i - 5.5) * w) / 12,
        l = 1.08 + k.random() * 0.1;
      const charred = (i + index) % 7 < 3;
      const fabric = charred ? (i % 2 ? 0x482f29 : 0x574941) : i % 2 ? 0x9c503d : 0xb69e79;
      k.box(
        finish(fabric, 'canvas'),
        x,
        charred ? 3.02 : 3.11,
        0.53,
        w / 12,
        0.08,
        l,
        charred ? 0.6 : 0.38,
      );
      k.box(
        fabric,
        x,
        charred ? 2.61 : 2.77,
        charred ? 0.96 : 1.03,
        w / 12,
        0.22 + k.random() * 0.19,
        0.07,
      );
      if (charred) k.box(0x272429, x + 0.063, 2.49, 0.966, w * 0.043, 0.36, 0.059, 0.24, 0, 0.17);
    }
  }
  if (index % 4 === 0) {
    k.box(metal, -w * 0.45, 3.3, 0.56, 0.08, 0.08, 1.05);
    k.drum(metal, -w * 0.45, 3.25, 1, 0.36, 0.21, 0.42);
    k.bud(lamp, -w * 0.45, 3.1, 1, 0.15, true);
    k.face('halo', 0xff9f49, -w * 0.45, 3.1, 1.14, 3, 3);
    k.face('halo', 0xff7636, -w * 0.45, 0.022, 1.2, 4.9, 4.9, 0, true);
  }
  // Uneven chimneys and the further hillside rise behind the roofline.
  for (const d of sides) {
    const tall = 7 + k.random() * 9;
    k.box(0x302c36, d * w * 0.45, tall * 0.5, -10, w * 0.88, tall, 6.8);
    k.box(0x26272f, d * w * 0.35, tall, -10, 1.56, 2.3, 2.1);
    if (d === 1 && index % 3 === 0) {
      const x = w * 0.35;
      k.beam(metal, [x, tall, -10], [x + 0.43, tall + 5.25, -10], 0.068);
      for (let j = 0; j < 4; j++)
        k.box(
          metal,
          x + 0.36,
          tall + 4.81 - j * 0.34,
          -10,
          1.16 + j * 0.46,
          0.088,
          0.11,
          0,
          0.16,
          -0.081,
        );
      k.beam(iron, [x - 1.74, tall, -10], [x + 0.21, tall + 3.37, -10], 0.029);
      k.bud(0xff3929, x + 0.43, tall + 5.25, -10, 0.089, true);
    }
    for (let t = 0; t < 5; t++)
      if (k.random() > 0.38)
        k.box(
          0xc98454,
          w * (d * 0.45 + k.random() * 0.45 - 0.24),
          tall - 1 - 2 * (t % 3),
          -6.56,
          0.42,
          0.82,
          0.12,
          0,
          0,
          0,
          true,
        );
  }
}

function wires(
  k: Town,
  x: number,
  z: number,
  x2: number,
  z2: number,
  y: number,
  sag: number,
  bulbs = false,
) {
  const steps = 20;
  function point(i: number): [number, number, number] {
    const t = i / steps;
    return [x + (x2 - x) * t, y - 4 * t * (1 - t) * sag + t * 1.3, z + (z2 - z) * t];
  }
  for (let i = 0; i < steps; i++) {
    k.beam(0x19171f, point(i), point(i + 1), 0.025);
    if (!bulbs || i % 2 === 0) continue;
    const [bx, by, bz] = point(i);
    k.box(iron, bx, by - 0.12, bz, 0.046, 0.24, 0.046);
    k.bud(i % 3 === 0 ? iron : lamp, bx, by - 0.27, bz, 0.093, i % 3 !== 0);
  }
}

export function streets(k: Town) {
  let idx = 0;
  const rows: [number, number, number, number[], string[]][] = [
    [0, -edgeZ, 0, [-18, -11, -5, 0.35, 7.65, 13, 18], ['', 'WEST INN', '', 'EXCHANGE', '', '']],
    [edgeX, 0, -half, [-17, -13, -7, -1, 5, 11, 17], ['', '', 'OUTFITTER', '', 'BAKERY', '']],
    [0, edgeZ, Math.PI, [-18, -12, -4, 2, 10, 18], ['', 'NIGHT POST', '', 'DEPOT', '']],
    [-edgeX, 0, half, [-17, -10, -4, 2, 9, 17], ['FUEL', '', '', '', '']],
  ];
  for (const [x, z, yaw, bounds, names] of rows) {
    for (let i = 0; i < names.length; i++) {
      const mid = (bounds[i] + bounds[i + 1]) / 2;
      k.at(x + Math.cos(yaw) * mid, z - Math.sin(yaw) * mid, yaw);
      const width = bounds[i + 1] - bounds[i];
      if (idx === 2 || idx === 9) lane(k, width);
      else shop(k, width, idx, names[i]);
      idx++;
    }
  }
  k.at();
  for (const [x, z, h] of [
    [-13, 16.81, 7.4],
    [11, 16.81, 8.6],
    [-17.81, 8, 8.4],
    [17.81, 14, 7.5],
    [17.81, -6.64, 9.4],
    [-5, -16.81, 8.7],
    [10, -16.81, 9.6],
  ]) {
    k.drum(metal, x, h / 2, z, 0.097, h);
    k.box(iron, x, h - 0.25, z, 0.85, 0.11, 0.12);
  }
  wires(k, -17.81, 8, 17.81, -6.64, 7.6, 2.8, true);
  wires(k, -17.81, 8, 17.81, -6.64, 7.8, 2.6);
  wires(k, -17.81, 8, 10, -16.81, 8.1, 1.6);
  wires(k, 17.81, 14, -5, -16.81, 6.7, 2.45);
  wires(k, 17.81, 14, -5, -16.81, 7.2, 2);
  wires(k, -13, 16.81, 11, 16.81, 7, 2.2, true);
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9;
    k.drum(0x292632, 37 * Math.cos(a), 4, 37 * Math.sin(a), 13, 18 + (i % 4) * 3, 0.06, 6);
  }
}
