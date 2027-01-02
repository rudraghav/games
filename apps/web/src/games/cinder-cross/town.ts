import type { Scene } from 'three';
import { finish, sides } from '../arcade-kit/scenery-kit';
import { blocks, type Block } from './map';
import { taproom } from './town-bar';
import { streets } from './town-street';
import { Town } from './town-surfaces';

const chrome = 0x969390,
  body = 0xb5712b,
  stripe = 0x823423,
  ash = 0x332d2c,
  dark = 0x1d1d21;
const half = Math.PI / 2;

function wheel(k: Town, x: number, z: number, r: number) {
  k.drum(0x1c1a1b, x, r, z, r, 0.29, 1, 18, 0, 0, half);
  const side = Math.sign(x);
  k.drum(0x544d49, x + side * 0.146, r, z, r * 0.63, 0.03, 1, 14, 0, 0, half);
  k.drum(ash, x + side * 0.164, r, z, r * 0.43, 0.048, 1, 12, 0, 0, half);
  k.drum(chrome, x + side * 0.19, r, z, r * 0.24, 0.024, 1, 8, 0, 0, half);
  k.shadow(x, z, r * 4, 3 * r);
}

// The burnt-out intercity coach sits broadside to the market and faces spawn.
function coach(k: Town, b: Block) {
  k.at(b.x, b.z);
  const front = b.d / 2;
  k.shadow(0, 0, 7.4, 14);
  k.shadow(0, 0, 5.6, 12, 0.017);
  k.bevel(ash, 0, 0.57, 0, 2.87, 0.49, b.d - 0.12);
  k.bevel(finish(body, 'steel'), 0, 1.03, 0, b.w, 0.86, b.d);
  k.bevel(dark, 0, 1.91, 0, 2.96, 1.02, b.d - 0.12);
  k.bevel(finish(0x756460, 'steel'), 0, 2.49, 0, 3.08, 0.24, b.d);
  k.box(ash, 0, 2.63, -1.32, 1.93, 0.13, 1.61, 0, 0.08, 0.06);
  for (const i of sides) {
    const x = i * 1.5;
    for (const z of [-2.43, 2.38]) {
      k.box(ash, x, 0.71, z, 0.18, 0.31, 1.39);
      wheel(k, x * 0.96, z, 0.56);
    }
    k.face(
      'soot',
      i === -1 ? 0x82523c : 0xdc9237,
      x + i * 0.054,
      1.09,
      0,
      b.d - 0.18,
      0.63,
      i * half,
    );
    k.box(stripe, x + i * 0.069, 1.34, 0, 0.046, 0.175, b.d);
    k.box(chrome, x + i * 0.08, 1.239, 0, 0.024, 0.028, b.d);
    k.box(ash, x, 2.4, 0, 0.137, 0.12, b.d);
    for (let j = -3; j <= 3; j++) {
      const z = j * 1.068;
      k.face(
        j === 1 || j === -3 ? 'cracks' : 'soot',
        j < 0 ? 0x5b504c : 0x897b6d,
        x + i * 0.01,
        1.89,
        z,
        0.97,
        0.84,
        i * half,
      );
      k.box(j <= 0 ? ash : body, x, 1.94, z - 0.5, 0.13, 0.97, 0.105, j === -2 ? 0.21 : 0);
      k.box(j > 0 ? chrome : ash, x + i * 0.025, 2.12, z, 0.086, 0.049, 1, 0.015);
      if (j === -2 || j === 1) k.box(ash, x, 2.61, z, 0.18, 0.16, 1.3, -0.2);
      if (j === 0 || j === -2) k.box(dark, x + i * 0.09, 1.19, z, 0.05, 0.56, 0.34, 0.28);
    }
    k.box(ash, x, 1.94, 3.72, 0.15, 1.02, 0.18);
    k.box(ash, x, 1.94, -3.72, 0.15, 1.02, 0.18);
    k.box(ash, x * 0.91, 1.87, front - 0.055, 0.16, 1, 0.16, 0, 0, i * 0.074);
    k.box(chrome, x * 0.55, 1.404, front + 0.032, 1.38, 0.061, 0.068);
    k.box(ash, x * 0.5, 1.932, front - 0.03, 1.25, 0.87, 0.035);
    k.face(
      i > 0 ? 'cracks' : 'soot',
      i > 0 ? 0x9e948f : 0x362d2b,
      x * 0.46,
      1.911,
      front - 0.004,
      1.19,
      0.79,
    );
    k.box(dark, x * 0.46, 1.88, front + 0.017, 0.79, 0.044, 0.055, 0, 0, i * 0.62);
    k.beam(ash, [x * 0.39, 1.45, front + 0.015], [x * 0.57, 1.91, front + 0.02], 0.021);
    k.box(ash, x * 0.79, 0.946, front + 0.046, 0.53, 0.34, 0.14);
    k.drum(chrome, x * 0.79, 0.946, front + 0.119, 0.149, 0.051, 1, 12, half);
    k.drum(
      i < 0 ? 0xffbf76 : dark,
      x * 0.79,
      0.946,
      front + 0.148,
      0.103,
      0.038,
      1,
      12,
      half,
      0,
      0,
      i < 0,
    );
    k.box(stripe, x * 0.79, 1.27, front + 0.034, 0.61, 0.13, 0.072);
    k.box(0xc33922, x * 0.84, 0.975, -front - 0.015, 0.24, 0.24, 0.083);
    k.box(ash, x * 0.46, 1.89, -front + 0.026, 1.31, 0.99, 0.09);
  }
  k.face('halo', 0xff9632, -1.185, 0.946, front + 0.18, 1.64, 1.64);
  k.face('halo', 0xff993c, -1.185, 0.03, front + 1.2, 2.5, 4.8, 0, true);
  k.box(ash, 0, 1.91, front, 0.126, 1.07, 0.12, 0, 0, -0.041);
  k.box(ash, 0, 2.43, front, 1.94, 0.41, 0.14);
  k.face('sign:HILL LINE', 0xeda46b, 0, 2.43, front + 0.082, 1.88, 0.35);
  k.box(ash, 0, 1.028, front + 0.012, 1.668, 0.57, 0.14);
  for (let i = -2; i <= 2; i++)
    k.box(chrome, 0, 1.05 + i * 0.093, front + 0.084, 1.59, 0.037, 0.04, 0, 0, i === 1 ? 0.07 : 0);
  k.box(finish(0x696564, 'steel'), 0, 0.58, front - 0.02, 3.11, 0.19, 0.38, 0, 0.023, -0.05);
  k.box(ash, 0, 0.57, -front + 0.02, 3.12, 0.2, 0.31);
  k.box(chrome, 0.12, 0.54, front + 0.2, 0.55, 0.15, 0.04, 0, 0, -0.08);
  k.face('shutter', 0x796455, 0, 1.024, -front - 0.038, 1.95, 0.58, Math.PI);
}

function van(k: Town, b: Block) {
  k.at(b.x, b.z, -half);
  k.shadow(0, 0, 4.8, 9.1);
  const teal = 0x476664;
  k.bevel(dark, 0, 0.46, 0, 2.24, 0.36, 4.79);
  k.bevel(finish(teal, 'steel'), 0, 0.822, 0, b.d, 0.74, b.w);
  k.bevel(finish(0xaf926b, 'steel'), 0, 1.43, -0.42, 2.28, 0.81, 3.94);
  k.box(ash, 0, 1.394, 1.608, 2, 0.603, 0.115, -0.37);
  k.box(ash, 0, 0.793, 2.446, 1.33, 0.375, 0.073);
  k.box(chrome, 0, 0.455, 2.4, 2.43, 0.149, 0.216, 0, 0.02, 0.04);
  for (const i of sides) {
    wheel(k, i * 1.07, 1.49, 0.415);
    wheel(k, i * 1.07, -1.48, 0.415);
    k.box(dark, i * 1.13, 1.409, 0.854, 0.092, 0.603, 1.16);
    k.face('board', 0x665450, i * 1.171, 1.445, -1.024, 2.417, 0.663, i * half);
    k.box(0xa08867, i * 1.166, 0.958, -0.42, 0.092, 0.185, 3.848);
    k.box(finish(chrome, 'steel'), i * 0.957, 0.813, 2.467, 0.329, 0.244, 0.075);
    k.box(stripe, i * 0.946, 0.845, -2.449, 0.321, 0.315, 0.064);
    k.box(ash, i * 0.516, 1.46, -2.391, 0.938, 0.455, 0.055);
  }
}

function supplies(k: Town, b: Block) {
  k.at(b.x, b.z);
  k.shadow(0, 0, b.w * 1.85, b.d * 1.85);
  if (b.name === 'sandbags') {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        for (const side of sides)
          k.bevel(
            finish(k.random() > 0.5 ? 0x7b674d : 0x8b7f64, 'canvas'),
            (j - 1.5) * 0.829 + ((i % 2) - 0.5) * 0.16,
            0.137 + i * 0.25,
            side * 0.296,
            0.845,
            0.282,
            0.629,
            k.random() * 0.16 - 0.08,
          );
      }
    }
    return;
  }
  for (const i of sides)
    for (const j of sides) {
      const x = i * 0.746,
        z = j * 0.54;
      k.box(finish(0x966544, 'timber'), x, 0.66, z, 1.452, 1.32, 1.052);
      for (const side of sides) {
        k.box(ash, x + side * 0.477, 0.664, z, 0.088, 1.36, 1.076);
        k.box(0x643e2e, x, 0.68 + side * 0.523, z, 1.489, 0.119, 1.117);
      }
      k.box(0x755238, x, 0.66, z + j * 0.552, 1.562, 0.113, 0.068, 0, 0, i * 0.55);
    }
}

export function buildTown(scene: Scene) {
  const k = new Town(0.96);
  const part = (name: string) => blocks.find((b) => b.name === name)!;
  const walls = blocks.filter((b) => /^(west|north|east|south)/.test(b.name));
  taproom(k, walls, part('counter'), part('roof'));
  coach(k, part('bus'));
  van(k, part('van'));
  supplies(k, part('crates'));
  supplies(k, part('sandbags'));
  streets(k);
  k.finishTown(scene);
}
