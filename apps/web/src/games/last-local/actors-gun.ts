import { Matrix4 } from 'three';
import type { Rig } from '../arcade-kit/actors-rig';
import { actionDuration, ejectsBrass } from './combat-motion';
import type { Player, Slot } from './types';

const body = 0x2c3443;
const bevel = 0x8392a5;
const rubber = 0x171823;
const gold = 0xffb02e;
const sides = [-1, 1] as const;

export function carriedGun(
  rig: Rig,
  frame: Matrix4,
  slot: Slot,
  kick: number,
  reload: number,
  cycle: number,
) {
  const { gun, upgraded } = slot;
  const { family, color } = gun;
  const light = upgraded ? 0x63fff0 : color;
  const short = family === 'Pistol' || family === 'Revolver' || family === 'SMG';
  const heavy =
    family === 'Launcher' || family === 'LMG' || family === 'Flame' || family === 'Oddity';
  const aim = short ? 0.33 : 0.46;
  const width = heavy ? 0.2 : 0.13;
  const muzzle = short ? 0.49 : family === 'Laser' ? 0.86 : family === 'Marksman' ? 0.75 : 0.69;
  const energy =
    family === 'Rail' ||
    family === 'Arc' ||
    family === 'Frost' ||
    family === 'Laser' ||
    family === 'Ray';
  // The casing cycle peaks after the report. Keep the flash on the shot.
  const slide = 0.07 * cycle;
  const magY = -0.082 - 0.156 * reload;
  // Read ammo status from above. The last few rounds turn the strip
  // amber and a dry gun shows a dark rail behind the red rear sight.
  const fill = slot.ammo / gun.mag;
  if (family === 'LMG' || family === 'SMG' || family === 'Rifle' || energy) {
    const rail = heavy ? 0.126 : 0.092;
    rig.part('plate', rubber, frame, rail, 0.115, 0.097, 0.061, 0.056, 0.301);
    if (fill > 0)
      rig.part(
        'light',
        fill <= 0.2 ? 0xff6a2b : light,
        frame,
        rail,
        0.146,
        0.24 - 0.14 * fill,
        0.046,
        0.026,
        0.28 * fill,
      );
  }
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
  rig.part(
    'light',
    slot.ammo ? light : 0xff4627,
    frame,
    0,
    0.148,
    -0.076 - slide,
    0.087,
    0.035,
    0.055,
  );
  switch (family) {
    case 'Shotgun':
    case 'Scatter':
      for (const side of sides) {
        rig.part('shaft', body, frame, 0.057 * side, 0.079, 0.47, 0.097, 0.45, 0.097, Math.PI / 2);
        rig.part(
          'shaft',
          bevel,
          frame,
          0.057 * side,
          0.079,
          0.654,
          0.111,
          0.077,
          0.111,
          Math.PI / 2,
        );
      }
      if (family === 'Scatter')
        rig.part('shaft', color, frame, 0, 0.022, 0.575, 0.26, 0.13, 0.26, Math.PI / 2);
      rig.part('plate', 0x91431b, frame, 0, -0.015, 0.328 - 0.118 * cycle, 0.179, 0.096, 0.206);
      break;
    case 'Launcher':
    case 'Flame':
      for (const side of sides) {
        // Split top rails, with vents on the thrower and fins on the launcher.
        if (family === 'Flame') {
          for (let i = 0; i < 3; i++)
            rig.part(
              'light',
              0xff7634,
              frame,
              0.097 * side,
              0.186,
              0.352 + i * 0.088,
              0.048,
              0.053,
              0.048,
            );
        } else
          rig.part(
            'plate',
            bevel,
            frame,
            0.123 * side,
            0.128,
            0.29,
            0.051,
            0.131,
            0.27,
            0,
            side * 0.35,
          );
      }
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
      rig.part(
        'light',
        light,
        frame,
        0,
        0.184,
        family === 'Rifle' ? 0.11 : 0.204,
        0.085,
        0.085,
        0.03,
      );
      if (family === 'Marksman')
        rig.part('shaft', body, frame, 0, 0.075, 0.64, 0.107, 0.224, 0.107, Math.PI / 2);
      break;
    case 'Laser':
      // Exposed optical channel and two collars around the focusing lens.
      rig.part('plate', rubber, frame, 0, 0.087, 0.39, 0.19, 0.125, 0.54);
      rig.part('light', light, frame, 0, 0.154, 0.44, 0.086, 0.049, 0.56);
      for (const side of sides) {
        rig.part('plate', bevel, frame, side * 0.103, 0.122, 0.32, 0.042, 0.089, 0.31);
        rig.part(
          'shaft',
          body,
          frame,
          0,
          0.08,
          0.69 + side * 0.094,
          0.226,
          0.072,
          0.226,
          Math.PI / 2,
        );
      }
      rig.part('light', light, frame, 0, 0.08, 0.714, 0.128, 0.13, 0.35);
      break;
    case 'Ray':
      // A rounded pressure vessel, swept fins and stepped emitter.
      rig.part('cloth', color, frame, 0, 0.094, 0.252, 0.34, 0.286, 0.52);
      rig.part('light', light, frame, 0, 0.22, 0.286, 0.109, 0.082, 0.216);
      for (const side of sides)
        rig.part(
          'fang',
          bevel,
          frame,
          side * 0.138,
          0.105,
          0.216,
          0.106,
          0.39,
          0.151,
          -Math.PI / 2,
          0,
          -side * 0.41,
        );
      rig.part('shaft', bevel, frame, 0, 0.08, 0.495, 0.35, 0.055, 0.35, Math.PI / 2);
      rig.part('shaft', body, frame, 0, 0.08, 0.61, 0.248, 0.056, 0.248, Math.PI / 2);
      rig.part('light', light, frame, 0, 0.08, 0.606, 0.166, 0.164, 0.306);
      break;
    case 'Oddity': {
      const rotary = gun.effect === 'bounce' || gun.effect === 'split';
      // A broad disc feed, pressurised bottle or oversized bell on a common grip.
      rig.part('shaft', rubber, frame, 0, 0.08, 0.471, 0.269, 0.409, 0.269, Math.PI / 2);
      if (rotary) {
        rig.part(
          'shaft',
          gun.effect === 'bounce' ? bevel : rubber,
          frame,
          0,
          0.146,
          0.365,
          0.46,
          0.169,
          0.46,
        );
        rig.part('shaft', color, frame, 0, 0.235, 0.365, 0.221, 0.036, 0.221);
        rig.part('light', light, frame, 0, 0.258, 0.365, 0.097, 0.044, 0.097);
      } else if (gun.effect === 'splash') {
        rig.part('shaft', color, frame, 0, 0.151, 0.286, 0.323, 0.374, 0.323);
        rig.part('shaft', bevel, frame, 0, 0.342, 0.286, 0.27, 0.034, 0.27);
        rig.part('plate', rubber, frame, 0, 0.365, 0.29, 0.072, 0.021, 0.133);
      } else {
        rig.part('shaft', color, frame, 0, 0.075, 0.583, 0.4, 0.163, 0.4, Math.PI / 2);
        rig.part('light', light, frame, 0, 0.075, 0.67, 0.25, 0.25, 0.115);
        if (gun.effect === 'burn')
          for (const side of sides)
            rig.part('fang', gold, frame, side * 0.147, 0.164, 0.405, 0.091, 0.414, 0.132, -1.22);
      }
      break;
    }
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
      if (gun.id !== 'pistol') {
        rig.part('plate', color, frame, 0, 0.155, 0.128 - slide, 0.153, 0.054, 0.322);
        rig.part('shaft', body, frame, 0, 0.08, 0.426, 0.176, 0.142, 0.176, Math.PI / 2);
        if (gun.effect === 'bounce')
          rig.part('shaft', gold, frame, 0, 0.113, 0.13, 0.234, 0.135, 0.234, Math.PI / 2);
        if (gun.effect === 'shove')
          rig.part('plate', color, frame, 0, -0.056, 0.283, 0.211, 0.22, 0.139, 0.23);
        if (gun.effect === 'seek')
          for (const side of sides)
            rig.part(
              'shaft',
              color,
              frame,
              0.081 * side,
              0.084,
              0.36,
              0.081,
              0.224,
              0.081,
              Math.PI / 2,
            );
        if (gun.id === 'black-ice')
          rig.part('shaft', rubber, frame, 0, 0.211, 0.101, 0.101, 0.267, 0.101, Math.PI / 2);
      }
      rig.part('plate', bevel, frame, 0, 0.089, 0.217 - slide, 0.145, 0.102, 0.29);
      rig.part('plate', color, frame, 0, 0.147, 0.308 - slide, 0.044, 0.056, 0.068);
      rig.part('plate', bevel, frame, 0, magY - 0.075, 0.018, 0.109, 0.053, 0.101);
      break;
    case 'Revolver': {
      // Swing the cylinder out toward the support hand during reload.
      const swing = 0.147 * reload;
      rig.part('shaft', 0x6c4a39, frame, swing, 0.075, 0.102, 0.218, 0.178, 0.218, Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const wheel = ((i + cycle) * Math.PI) / 3;
        rig.part(
          'shaft',
          i < Math.ceil(fill * 6) ? gold : rubber,
          frame,
          swing + 0.089 * Math.cos(wheel),
          0.075 + 0.089 * Math.sin(wheel),
          0.102,
          0.064,
          0.185,
          0.064,
          Math.PI / 2,
        );
      }
      rig.part('plate', bevel, frame, 0, 0.145, 0.343, 0.079, 0.045, 0.324);
      break;
    }
    case 'LMG':
    case 'SMG':
      if (family === 'LMG') {
        // Short, offset brass belt; links travel into the receiver on recoil.
        rig.part('plate', rubber, frame, -0.182, 0.072, 0.122, 0.21, 0.059, 0.139);
        for (let i = 0; i < Math.min(4, slot.ammo); i++) {
          const x = -0.125 - 0.048 * (i + 1 - cycle);
          rig.part(
            'shaft',
            0xdbae60,
            frame,
            x,
            0.106 - 0.008 * i * i,
            0.123,
            0.041,
            0.119,
            0.041,
            Math.PI / 2,
          );
        }
      }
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
    const length =
      kick * (family === 'Rail' || family === 'Laser' ? 0.91 : heavy ? 0.67 : short ? 0.36 : 0.52);
    const width = kick * (energy ? 0.09 : heavy ? 0.25 : 0.15);
    rig.part('light', flare, frame, 0, 0.075, muzzle + length * 0.42, width, width, length);
    rig.part(
      'light',
      0xfff4cf,
      frame,
      0,
      0.075,
      muzzle + 0.069,
      width * 1.4,
      width * 1.4,
      length * 0.45,
    );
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

// Use spare limb slots only after posing living characters. Save the port
// position once per actual trigger, so a turn cannot drag airborne brass.
export function brassCast(rig: Rig) {
  const frame = new Matrix4();
  const shells = Array.from({ length: 8 }, () => ({
    start: -Infinity,
    x: 0,
    z: 0,
    yaw: 0,
    hull: false,
  }));
  let last = -Infinity,
    expires = -Infinity,
    index = 0;
  return (p: Player, time: number, quiet: boolean) => {
    const at = p.lastShotAt ?? -Infinity;
    if (quiet || at < last) {
      if (expires !== -Infinity) {
        for (const shell of shells) shell.start = -Infinity;
        expires = -Infinity;
        index = 0;
      }
      last = at;
      if (quiet) return;
    }
    const { gun } = p.sidearm || !p.primary ? p.backup : p.primary;
    if (at !== last && time >= at) {
      last = at;
      if (p.hp > 0 && gun.id === p.lastShotGun && ejectsBrass(gun.family)) {
        const shell = shells[index++ % shells.length];
        shell.start = at + 0.25 * actionDuration(gun);
        expires = Math.max(expires, shell.start + 0.39);
        shell.x = p.x;
        shell.z = p.y;
        shell.yaw = Math.PI / 2 - p.angle;
        shell.hull = gun.family === 'Shotgun' || gun.family === 'Scatter';
      }
    }
    if (time >= expires) return;
    rig.wash(0, 0);
    for (let i = 0; i < shells.length; i++) {
      const { start, x, z, yaw, hull } = shells[i];
      const t = time - start;
      if (t < 0 || t >= 0.39) continue;
      const lift = 1.08 + t * (2.7 - 14 * t);
      const side = 0.13 + t * (2.85 + (i % 3) * 0.37);
      const forward = 0.42 - t * (1.05 + (i % 4) * 0.23);
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw);
      rig.frame(
        frame,
        null,
        x + side * cos + forward * sin,
        lift,
        z - side * sin + forward * cos,
        yaw + t * 15,
        t * (31 + i),
        0.78,
      );
      const size = hull ? 0.096 : 0.063;
      rig.part('shaft', hull ? 0xcd453b : 0xf9bd4c, frame, 0, 0, 0, size, size * 2.3, size);
      rig.part('shaft', 0xffe592, frame, 0, -size, 0, size * 1.19, size * 0.5, size * 1.19);
    }
  };
}
