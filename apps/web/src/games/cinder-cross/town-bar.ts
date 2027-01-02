import { finish, sides } from '../arcade-kit/scenery-kit';
import { landing, stairs, type Block } from './map';
import type { Town } from './town-surfaces';

const iron = 0x3f3841,
  oak = 0x603a2b,
  gold = 0xd79b59,
  wood = finish(0x865035, 'timber');
const half = Math.PI / 2;

function bottle(k: Town, x: number, y: number, z: number) {
  const h = 0.17 + k.random() * 0.13;
  const tint = [0xb06232, 0x406251, 0x44515c, 0x773428][Math.floor(k.random() * 4)];
  k.drum(tint, x, y + h * 0.5, z, 0.048, h, 1, 7);
  k.drum(tint, x, y + h + 0.043, z, 0.023, 0.102, 0.89, 7);
  k.drum(0xdab482, x, y + h * 0.5, z, 0.05, h * 0.49, 1, 7);
}

function bottleRack(k: Town) {
  k.at(-14.81, -3, half);
  k.box(iron, 0, 1.61, 0.02, 6.75, 2.77, 0.05);
  k.face('board', 0x83503a, 0, 1.6, 0.055, 6.68, 2.68);
  for (let row = 0; row < 4; row++) {
    const y = 1.07 + row * 0.51;
    k.box(wood, 0, y, 0.135, 6.65, 0.082, 0.28);
    k.box(0xffbe68, 0, y - 0.046, 0.19, 6.43, 0.018, 0.05, 0, 0, 0, true);
    k.face('halo', 0xff7723, 0, y - 0.17, 0.062, 8, 1.1);
    for (let i = -17; i <= 17; i++) {
      if (k.random() < 0.51) continue;
      bottle(k, i * 0.18, y + 0.04, 0.18);
    }
  }
  for (const i of [-2, -1, 0, 1, 2]) k.box(oak, i * 1.65, 1.67, 0.18, 0.1, 2.62, 0.28);
}

function blockedWindow(k: Town, x: number, w: number) {
  k.box(iron, x, 1.69, 0.05, w, 1.56, 0.1);
  k.face('glass', 0xff8546, x, 1.69, 0.11, w - 0.1, 1.42);
  for (let i = -2; i <= 2; i++) {
    k.box(
      finish(i % 2 ? 0x784730 : 0x614236, 'timber'),
      x,
      1.68 + i * 0.28,
      0.16 + 0.02 * i,
      w + 0.3,
      0.22,
      0.055,
      0,
      0,
      k.random() * 0.45 - 0.2,
    );
  }
  k.box(iron, x, 0.85, 0.17, w + 0.37, 0.15, 0.35);
  k.box(iron, x, 2.53, 0.13, w + 0.27, 0.1, 0.25);
}

function barWall(k: Town, b: Block, height: number) {
  const horiz = b.w > b.d,
    yaw = horiz ? 0 : half,
    width = Math.max(b.w, b.d);
  const south = b.name.startsWith('south'),
    east = b.name.startsWith('east');
  k.at(b.x, b.z, yaw);
  k.box(0x452d26, 0, height / 2, 0, width, height, 0.36);
  for (const i of sides) {
    const outside = i > 0 ? east || south : !(east || south);
    k.face(
      outside ? 'brick' : 'board',
      outside ? 0xcf7750 : 0x99613e,
      0,
      height / 2,
      i * 0.184,
      width,
      height,
      i === 1 ? 0 : Math.PI,
    );
    k.box(iron, 0, 0.19, i * 0.195, width, 0.38, 0.075);
    k.box(wood, 0, 2.87, i * 0.196, width, 0.29, 0.105);
    k.box(oak, i * (width * 0.5 - 0.108), height / 2, 0, 0.2, height, 0.47);
  }
  k.shadow(0, 0, width * 1.42, 2.4);
}

function outsideSteps(k: Town) {
  k.at(stairs.x, stairs.z);
  const n = 20,
    run = stairs.w / n,
    rise = stairs.h / n;
  for (let i = 0; i < n; i++) {
    const x = -stairs.w / 2 + run * (i + 0.5),
      y = (i + 0.5) * rise;
    k.box(0x604741, x, y * 0.5, 0, run, y, stairs.d);
    k.face('brick', 0xa98368, x, y * 0.5, stairs.d / 2 + 0.012, run, y);
    k.box(finish(0x8a8279, 'steel'), x, y - 0.042, 0, run + 0.035, 0.095, stairs.d + 0.055);
    k.box(i % 4 === 0 ? gold : iron, x - run / 2 - 0.02, y - 0.05, 0, 0.035, 0.09, stairs.d);
  }
  k.shadow(0, 1.38, 12, 1.9);
  k.at(landing.x, landing.z);
  k.box(iron, 0, 1.79, 0, landing.w, 3.58, landing.d);
  k.face('brick', 0xc99b83, 0, 1.8, 1.412, 2, 3.6);
  k.face('brick', 0xc99b83, 1.016, 1.8, 0, 2.8, 3.6, half);
  k.face('soot', 0x978471, 0, 3.605, 0, 2, 2.8, 0, true);
  for (const i of sides) k.box(iron, 0.95 * i, 1.71, 1.37, 0.17, 3.54, 0.18);
  k.box(iron, 0, 3.47, 1.42, 2.17, 0.25, 0.16);
  k.shadow(0, 0, 5, 6);
  // Service conduits with torn brackets on the stair abutment.
  for (const z of [-1.1, -0.91]) {
    k.beam(iron, [1.072, 0.07, z], [1.072, 3.53, z], 0.047);
    for (const y of [0.46, 1.84, 3.21]) k.box(0x786455, 1.08, y, z, 0.115, 0.071, 0.167);
  }
  k.box(iron, 1.084, 1.76, -0.51, 0.16, 0.77, 0.55);
  for (let i = -2; i <= 2; i++) k.box(0x201f26, 1.168, 1.62 + i * 0.063, -0.51, 0.02, 0.03, 0.39);
  k.bud(0xff5128, 1.18, 1.98, -0.41, 0.047, true);
  k.face('halo', 0xff4215, 1.194, 1.98, -0.41, 0.52, 0.62, half);
}

// Everything on this open drop route is below shin height. Missing coping
// stones and the bent maintenance hatch break up the silhouette without
// suggesting there is a fence or a second room for the player to enter.
function rooftop(k: Town, roof: Block) {
  const y = roof.base + roof.h;
  k.at(roof.x, roof.z, 0, y);
  for (const side of sides) {
    for (let j = -7; j <= 7; j++) {
      if ((j + side) % 4 === 0 || (j > 4 && side > 0)) continue;
      const x = side * 4.98;
      k.box(finish(0x635454, 'limestone'), x, 0.112, j, 0.37, 0.205, 0.985, 0, 0.016 * j);
      k.box(iron, x, 0.212, j, 0.39, 0.065, 0.995);
      k.shadow(x, j, 1.6, 2.6, 0.014);
    }
    for (const j of [-4, -3, 2, 3, 4]) {
      if (side > 0 && j > 1) continue;
      k.box(iron, j, 0.102, side * 7.42, 0.982, 0.198, 0.39);
    }
  }
  k.shadow(0, -6.5, 3.4, 2.2, 0.018);
  k.shadow(-1.68, 1.41, 5.85, 4.41, 0.014);
  k.box(0x2d2526, -1.68, 0.052, 1.41, 3.57, 0.088, 1.91);
  for (let n = -7; n <= 7; n++) {
    k.box(
      0x5b5147,
      -1.68 + n * 0.213,
      0.109,
      1.41,
      0.139,
      0.081,
      1.79,
      n % 4 === 1 ? 0.055 : 0,
      0,
      0.36,
    );
  }
  for (const i of sides) {
    k.box(iron, -1.68, 0.13, 1.41 + i * 0.92, 3.62, 0.12, 0.084);
    k.box(iron, -1.68 + i * 1.76, 0.127, 1.41, 0.07, 0.116, 1.91);
  }
  for (const [x, z, turn] of [
    [4.51, -3.4, half],
    [4.38, -2.51, 1.1],
    [4.57, -1.65, half],
    [3.95, -3.63, -0.33],
    [-4.35, 3.79, half],
    [-4.57, 4.71, half],
    [-3.13, -6.71, 0.24],
  ]) {
    k.shadow(x, z, 1.85, 2.32, 0.016);
    k.bevel(finish(0x78644c, 'canvas'), x, 0.131, z, 1.014, 0.264, 0.551, turn);
  }
  // Ash, chips of masonry and twisted strips of roof flashing.
  for (let i = 0; i < 109; i++) {
    const x = 4.72 * Math.sin(i * 319.51),
      z = 7.21 * Math.cos(i * 6.76);
    const size = 0.041 + 0.115 * Math.cos(i) ** 4;
    if (i % 11 === 0) {
      k.shadow(x, z, 3.2, 2.8, 0.012);
      k.box(0x493636, x, 0.048, z, 0.11, 0.083, 1.03, 0, i);
    } else k.gem(i % 3 ? 0x392e2b : 0x7a5440, x, 0.04, z, size, 0.061, size * 0.7);
  }
}

export function taproom(k: Town, walls: Block[], counter: Block, roof: Block) {
  for (const b of walls) barWall(k, b, roof.base + 0.02);
  k.at(roof.x, roof.z);
  k.box(iron, 0, roof.base + roof.h / 2, 0, roof.w, roof.h, roof.d);
  k.face('board', 0xbb8053, 0, 0.018, 0, 9.72, 14.72, 0, true);
  k.face('soot', 0x998574, 0, 3.607, 0, roof.w, roof.d, 0, true);
  for (const i of sides) {
    k.box(iron, 5.1 * i, 3.5, 0, 0.26, 0.28, 15.57);
    k.box(gold, 5.1 * i, 3.625, 0, 0.071, 0.026, 15.43);
    k.box(iron, 0, 3.5, i * 7.58, 10.38, 0.28, 0.25);
    k.box(gold, 0, 3.625, i * 7.56, 10.19, 0.026, 0.073);
  }
  for (let n = -3; n <= 3; n++) k.box(wood, 0, 3.29, n * 2, 9.76, 0.17, 0.18);
  for (const n of [-1, 0, 1]) {
    const z = n * 3.7;
    k.beam(iron, [-0.45, 3.38, z], [-0.45, 2.82, z], 0.024);
    k.drum(0x32584a, -0.45, 2.79, z, 0.42, 0.27, 0.33);
    k.bud(0xffc162, -0.45, 2.61, z, 0.14, true);
    k.face('halo', 0xff7824, -0.45, 0.026, z, 5.5, 5.5, 0, true);
  }
  rooftop(k, roof);
  k.at(counter.x, counter.z, half);
  k.shadow(0, 0, 9.6, 3.5, 0.029);
  k.box(oak, 0, 0.5, 0, counter.d, 0.99, 1);
  k.face('board', 0xa26338, 0, 0.52, 0.51, 7, 0.97);
  for (let j = -3; j <= 3; j++) {
    k.box(wood, j, 0.51, 0.532, 0.12, 1, 0.08);
    k.box(iron, j, 0.22, 0.627, 0.06, 0.06, 0.21);
    if (j % 2 === 0) bottle(k, j + 0.1, 1.12, -0.24);
  }
  k.box(finish(0x875c42, 'timber'), 0, 1.052, 0, 7.1, 0.136, 1.24);
  k.box(gold, 0, 1.027, 0.62, 7.11, 0.043, 0.015);
  k.beam(gold, [-3.5, 0.22, 0.72], [3.5, 0.22, 0.72], 0.034);
  for (const i of sides) {
    k.drum(gold, 1.56 + i * 0.14, 1.36, 0, 0.038, 0.52);
    k.box(iron, 1.56 + i * 0.14, 1.6, 0.05, 0.057, 0.085, 0.26);
  }
  bottleRack(k);
  k.at(-10, 4.812, Math.PI);
  k.face('sign:LAST CALL', 0xffcd7a, 0, 2.2, 0.028, 3.6, 0.84);
  for (const i of sides) blockedWindow(k, 3.41 * i, 1.82);
  k.at(-4.809, -3, half);
  blockedWindow(k, 0, 3.85);
  k.at(-4.809, 3.5, half);
  blockedWindow(k, 0, 1.93);
  for (const z of [0.75, -6.75]) {
    k.at(-4.98, z, half);
    k.box(oak, 0, 3.08, 0, 2.65, 0.58, 0.45);
    k.box(0xffb254, 0, 2.78, 0, 2.28, 0.049, 0.14, 0, 0, 0, true);
    k.face('halo', 0xff853a, 0, 0.035, 0.37, 5, 5, 0, true);
  }
  k.at(-3.2, 3.4);
  k.box(iron, 0, 3.04, 0, 3.35, 0.9, 0.22);
  for (const i of sides) {
    k.face('sign:TAPROOM', 0xffffff, 0, 3.04, i * 0.12, 3.27, 0.83, i === 1 ? 0 : Math.PI);
    k.face('halo', 0xff3919, 0, 3.04, i * 0.16, 5.4, 2.19, i === 1 ? 0 : Math.PI);
    k.box(oak, 0, 3.04 + i * 0.47, 0, 3.49, 0.085, 0.28);
  }
  outsideSteps(k);
}
