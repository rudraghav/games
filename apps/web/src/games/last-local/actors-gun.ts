import type { Matrix4 } from 'three';
import type { Rig } from './actors-rig';
import type { Slot } from './types';

const body = 0x2c3443;
const bevel = 0x8392a5;
const rubber = 0x171823;
const gold = 0xffb02e;
const sides = [-1, 1] as const;

export function carriedGun(rig: Rig, frame: Matrix4, slot: Slot, kick: number, reload: number) {
  const { gun, upgraded } = slot;
  const { family, color } = gun;
  const light = upgraded ? 0x63fff0 : color;
  const short = family === 'Pistol' || family === 'Revolver' || family === 'SMG';
  const heavy = family === 'Launcher' || family === 'LMG' || family === 'Flame';
  const aim = short ? 0.33 : 0.46;
  const width = heavy ? 0.2 : 0.13;
  const muzzle = short ? 0.49 : family === 'Marksman' ? 0.75 : 0.69;
  const energy = family === 'Rail' || family === 'Arc' || family === 'Frost';
  const slide = 0.07 * kick;
  const magY = -0.082 - 0.156 * reload;
  // Origin is the trigger hand. This frame follows both recoil and reload.
  rig.part('plate', rubber, frame, 0, -0.065, 0, 0.09, 0.21, 0.105, -0.25);
  rig.part('plate', body, frame, 0, 0.052, 0.065, width, 0.155, aim, 0);
  rig.part('plate', color, frame, 0, 0.12, 0.047 - slide, width + 0.012, 0.043, aim * 0.9);
  rig.part('shaft', rubber, frame, 0, 0.075, muzzle * 0.66, 0.09, muzzle * 0.68, 0.09, Math.PI / 2);
  rig.part('shaft', bevel, frame, 0, 0.075, muzzle - 0.043, 0.117, 0.08, 0.117, Math.PI / 2);
  if (!short) {
    rig.part('plate', rubber, frame, 0, 0.01, -0.203, 0.118, 0.17, 0.18, 0.18);
    if (family !== 'LMG') {
      rig.part('plate', color, frame, 0, magY, 0.137, 0.092, 0.168, 0.127, 0.22);
      rig.part('plate', rubber, frame, 0, magY - 0.08, 0.117, 0.115, 0.044, 0.142);
    }
    rig.part('plate', color, frame, 0, 0.073, 0.355, 0.127, 0.128, 0.231);
  }
  // The rear sight shows an empty chamber before the next round is seated.
  rig.part('light', slot.ammo ? light : 0xff4627, frame, 0, 0.148, -0.076 - slide, 0.087, 0.035, 0.055);
  switch (family) {
    case 'Shotgun':
    case 'Scatter':
      for (const side of sides) {
        rig.part('shaft', body, frame, 0.057 * side, 0.079, 0.47, 0.097, 0.45, 0.097, Math.PI / 2);
        rig.part('shaft', bevel, frame, 0.057 * side, 0.079, 0.654, 0.111, 0.077, 0.111, Math.PI / 2);
      }
      if (family === 'Scatter')
        rig.part('shaft', color, frame, 0, 0.022, 0.575, 0.26, 0.13, 0.26, Math.PI / 2);
      rig.part('plate', 0x91431b, frame, 0, -0.015, 0.328 - slide, 0.179, 0.096, 0.206);
      break;
    case 'Launcher':
    case 'Flame':
      rig.part('shaft', rubber, frame, 0, 0.089, 0.392, 0.243, 0.556, 0.243, Math.PI / 2);
      rig.part('shaft', color, frame, 0, 0.089, 0.47, 0.26, 0.245, 0.26, Math.PI / 2);
      rig.part('shaft', bevel, frame, 0, 0.089, 0.66, 0.293, 0.079, 0.293, Math.PI / 2);
      if (family === 'Flame') rig.part('light', 0xff7224, frame, 0, 0.089, 0.73, 0.11, 0.11, 0.16);
      break;
    case 'Marksman':
    case 'Rifle':
      rig.part(
        'shaft',
        rubber,
        frame,
        0,
        0.186,
        0.045,
        0.101,
        family === 'Rifle' ? 0.127 : 0.32,
        0.101,
        Math.PI / 2,
      );
      rig.part('light', light, frame, 0, 0.184, family === 'Rifle' ? 0.11 : 0.204, 0.085, 0.085, 0.03);
      if (family === 'Marksman')
        rig.part('shaft', body, frame, 0, 0.075, 0.64, 0.107, 0.224, 0.107, Math.PI / 2);
      break;
    case 'Frost':
    case 'Arc':
    case 'Rail':
      for (const side of sides) {
        rig.part('plate', body, frame, 0.094 * side, 0.082, 0.43, 0.072, 0.14, 0.48);
        rig.part('plate', bevel, frame, 0.094 * side, 0.155, 0.43, 0.058, 0.018, 0.384);
        rig.part('light', light, frame, 0.094 * side, 0.16, 0.409, 0.045, 0.028, 0.315);
      }
      if (family === 'Arc') rig.part('light', light, frame, 0, 0.115, 0.482, 0.116, 0.141, 0.26);
      if (family === 'Frost')
        rig.part('shaft', color, frame, 0, 0.111, 0.42, 0.32, 0.15, 0.32, Math.PI / 2);
      break;
    case 'Pistol':
      rig.part('plate', bevel, frame, 0, 0.089, 0.217 - slide, 0.145, 0.102, 0.29);
      rig.part('plate', color, frame, 0, 0.147, 0.308 - slide, 0.044, 0.056, 0.068);
      rig.part('plate', bevel, frame, 0, magY - 0.075, 0.018, 0.109, 0.053, 0.101);
      break;
    case 'Revolver':
      rig.part('shaft', gold, frame, 0, 0.055, 0.102, 0.184, 0.143, 0.184, Math.PI / 2);
      break;
    case 'LMG':
    case 'SMG':
      rig.part('shaft', color, frame, 0, magY + 0.05, 0.123, 0.243, 0.36, 0.243, 0, Math.PI / 2);
      for (const side of sides)
        rig.part(
          'shaft',
          rubber,
          frame,
          side * 0.182,
          magY + 0.05,
          0.123,
          0.195,
          0.044,
          0.195,
          0,
          Math.PI / 2,
        );
      break;
  }

  if (upgraded) {
    for (const side of sides) {
      rig.part('plate', gold, frame, side * 0.104, 0.115, 0.102, 0.069, 0.099, 0.28);
      rig.part('light', light, frame, side * 0.104, 0.165, 0.123, 0.048, 0.044, 0.212);
    }
    rig.part(
      'shaft',
      gold,
      frame,
      0,
      0.075,
      muzzle - 0.061,
      heavy ? 0.31 : 0.212,
      0.049,
      heavy ? 0.31 : 0.212,
      Math.PI / 2,
    );
    rig.part('light', light, frame, 0, 0.085, muzzle, 0.122, 0.123, 0.116);
  }
  if (kick > 0.42) {
    const flare = energy || upgraded ? light : family === 'Flame' ? 0xff5421 : 0xffad35;
    const length = kick * (family === 'Rail' ? 0.91 : heavy ? 0.67 : short ? 0.36 : 0.52);
    const width = kick * (energy ? 0.09 : heavy ? 0.25 : 0.15);
    rig.part('light', flare, frame, 0, 0.075, muzzle + length * 0.42, width, width, length);
    rig.part('light', 0xfff4cf, frame, 0, 0.075, muzzle + 0.069, width * 1.4, width * 1.4, length * 0.45);
    if (family === 'Scatter' || family === 'Shotgun') {
      for (const s of sides) {
        rig.part(
          'light',
          flare,
          frame,
          s * 0.135,
          0.078,
          muzzle + 0.127,
          0.09,
          0.12,
          length * 0.87,
          0,
          0,
          s * 0.45,
        );
      }
    }
  }
}
