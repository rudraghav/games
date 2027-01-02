import { actionDuration, ejectsBrass } from './combat-motion';
import type { Gun } from './types';
import { grit, tone, type Layer } from '../arcade-kit/sound-synthesis';

const shots: Record<string, Layer[]> = {
  Rifle: [grit(3800, 0.09, 0.74), tone(280, 52, 0.13, 0.55), grit(6100, 0.027, 0.3, 0.055)],
  SMG: [grit(5100, 0.056, 0.54), tone(370, 86, 0.081, 0.4), tone(1300, 820, 0.021, 0.1)],
  Shotgun: [
    grit(1800, 0.24, 1.2),
    tone(188, 39, 0.26, 0.72),
    grit(4900, 0.065, 0.41, 0.118),
    grit(3200, 0.05, 0.32, 0.19),
  ],
  Marksman: [
    grit(5400, 0.1, 0.93),
    tone(340, 52, 0.22, 0.6),
    tone(1650, 510, 0.29, 0.12),
    grit(1600, 0.2, 0.36, 0.142),
  ],
  LMG: [tone(196, 62, 0.146, 0.56), grit(2300, 0.11, 0.76), tone(610, 205, 0.041, 0.25, 0.054)],
  Revolver: [grit(4200, 0.13, 0.88), tone(270, 41, 0.19, 0.66), tone(1060, 970, 0.37, 0.11, 0.038)],
  Launcher: [grit(940, 0.24, 0.84), tone(270, 35, 0.36, 0.77), tone(230, 440, 0.21, 0.19, 0.06)],
  Arc: [tone(1400, 138, 0.16, 0.28), tone(720, 65, 0.165, 0.31), grit(6500, 0.069, 0.36)],
  Frost: [
    tone(352, 90, 0.12, 0.36),
    grit(6200, 0.13, 0.46),
    tone(1568, 1520, 0.2, 0.14),
    tone(2349, 2310, 0.2, 0.09, 0.037),
  ],
  Flame: [grit(1200, 0.26, 0.86), tone(152, 47, 0.16, 0.37), grit(4800, 0.046, 0.33, 0.062)],
  Rail: [
    tone(2140, 94, 0.3, 0.3),
    tone(310, 53, 0.24, 0.55),
    grit(3400, 0.061, 0.55),
    tone(1090, 198, 0.19, 0.12, 0.106),
  ],
  Scatter: [
    grit(2800, 0.19, 0.84),
    tone(217, 48, 0.17, 0.58),
    grit(4700, 0.075, 0.53, 0.042),
    tone(550, 122, 0.082, 0.3, 0.077),
  ],
  Pistol: [grit(3800, 0.074, 0.56), tone(400, 85, 0.12, 0.48)],
  Laser: [
    tone(2960, 440, 0.106, 0.43),
    tone(1480, 220, 0.105, 0.48),
    tone(618, 114, 0.11, 0.4, 0.008),
    grit(4100, 0.023, 0.43),
  ],
  Ray: [
    tone(930, 86, 0.3, 0.49),
    tone(958, 92, 0.295, 0.31),
    tone(466, 43, 0.29, 0.48),
    tone(300, 691, 0.151, 0.21, 0.046),
    tone(302, 704, 0.153, 0.17, 0.048),
  ],
};

// Each payload has a recognisable attack even on a small mono speaker. The
// mixer bakes the complete report once and still spends one voice per pull.
const payloadSounds: Partial<Record<Gun['effect'], Layer[]>> = {
  bounce: [
    grit(5700, 0.23, 0.82),
    tone(456, 1010, 0.28, 0.43),
    tone(911, 2022, 0.26, 0.26),
    tone(1365, 3000, 0.24, 0.18),
  ],
  splash: [
    grit(7000, 0.32, 0.99, 0.029),
    tone(733, 210, 0.059, 0.55),
    tone(210, 72, 0.12, 0.6, 0.027),
    tone(550, 1050, 0.048, 0.19, 0.089),
    tone(790, 1150, 0.04, 0.14, 0.12),
  ],
  split: [
    tone(188, 57, 0.21, 0.62),
    grit(2370, 0.21, 0.6),
    tone(360, 1577, 0.094, 0.42),
    tone(1460, 323, 0.132, 0.33, 0.079),
    grit(4900, 0.014, 0.61, 0.089),
  ],
  vortex: [
    tone(420, 51, 0.33, 0.61),
    tone(417, 46, 0.35, 0.32),
    tone(208, 1100, 0.26, 0.29, 0.037),
    grit(870, 0.31, 0.85),
  ],
  burn: [
    grit(1100, 0.35, 1.5),
    tone(185, 57, 0.264, 0.56),
    tone(245, 76, 0.245, 0.43),
    grit(5700, 0.097, 0.98, 0.031),
    grit(2400, 0.19, 0.66, 0.091),
  ],
};

// Short signatures trail the initial transient so the forged payload
// stays recognisable on different frames. Burst already repeats below.
const forged: Record<Gun['evoEffect'], Layer[]> = {
  burst: [grit(4900, 0.08, 0.45, 0.029)],
  plain: [tone(1180, 275, 0.124, 0.15)],
  pierce: [tone(1920, 420, 0.117, 0.176, 0.019)],
  chain: [0.024, 0.061, 0.108].map((at) => tone(1680, 390, 0.048, 0.16, at)),
  burn: [grit(880, 0.2, 0.77, 0.027), grit(3970, 0.086, 0.34, 0.051)],
  frost: [tone(1568, 1530, 0.149, 0.127, 0.025), tone(2350, 2340, 0.085, 0.085, 0.057)],
  splash: [grit(2560, 0.171, 0.56, 0.021), tone(460, 76, 0.114, 0.29, 0.039)],
  shove: [tone(215, 54, 0.194, 0.42, 0.036)],
  split: [tone(870, 1730, 0.116, 0.14, 0.019), tone(870, 325, 0.116, 0.14, 0.019)],
  seek: [tone(760, 1180, 0.069, 0.155, 0.031), tone(1180, 650, 0.071, 0.131, 0.087)],
  bounce: [tone(710, 2180, 0.147, 0.142, 0.035)],
  drain: [tone(624, 118, 0.17, 0.188, 0.028), tone(632, 121, 0.162, 0.106, 0.036)],
  vortex: [tone(211, 670, 0.177, 0.17, 0.031), tone(197, 650, 0.169, 0.145, 0.027)],
  reap: [grit(3800, 0.123, 0.44, 0.025), tone(1084, 256, 0.141, 0.153, 0.041)],
  nova: [tone(1070, 203, 0.15, 0.153, 0.024), tone(1610, 313, 0.153, 0.14, 0.024)],
};

// The trigger, report and action live in the same clip. A fast automatic
// gets less sustain, while a heavy weapon leaves room to hear its mechanism.
const cells: Record<string, number> = {
  Laser: 880,
  Arc: 365,
  Rail: 180,
  Ray: 520,
  Frost: 660,
  Flame: 121,
  Oddity: 258,
};
export function shot(gun: Gun, upgraded: boolean, arcade: boolean) {
  const suppressed = gun.id === 'black-ice';
  const pitch =
    0.96 + gun.rate * 0.009 - Math.min(gun.damage, 100) * 0.0015 + Math.min(gun.speed, 52) * 0.002;
  const speedTrim = Math.min(1, (7.5 / gun.rate) ** 0.66);
  const model = gun.family === 'Oddity' ? payloadSounds[gun.effect] : shots[gun.family];
  const layers = (model ?? shots.Pistol).map((layer) => ({
    ...layer,
    level: layer.level * (suppressed && layer.noise ? 0.34 : 1),
    from: layer.from * pitch,
    to: layer.to * pitch,
  }));
  const heavy = gun.damage > 55 || gun.pellets > 1;
  const tail = Math.min(heavy ? 0.42 : 0.28, 2.15 / gun.rate);
  const electric = cells[gun.family];
  const casing = !electric && gun.family !== 'Launcher';
  if (!casing || suppressed) {
    // No cartridge clank on a capacitor discharge. Keep a short low attack.
    layers.push(grit(2870, 0.035, 0.52), tone(352, 64, 0.082, 0.52));
    if (suppressed) layers.push(tone(520, 104, 0.079, 0.55), grit(2200, 0.052, 0.69, 0.053));
    if (arcade) layers.push(tone(870, 436, 0.064, 0.17, 0.031));
  } else {
    // Short high-pressure crack, low thump and a longer, darker reflected report.
    layers.push(
      grit(heavy ? 5100 : 6550, 0.016, 1.53),
      tone(heavy ? 345 : 470, 80, 0.049, 0.79),
      grit(heavy ? 1020 : 1660, tail, 1.31, 0.006),
      tone(heavy ? 136 : 181, 48, tail * 0.78, 0.46, 0.012),
      grit(1880, tail * 0.81, 0.54, 0.042),
      // Short upper harmonic to keep the initial impact on phone speakers.
      tone(heavy ? 642 : 913, 235, 0.034, 0.36, 0.003),
      grit(2510, 0.027, 0.54, Math.min(0.076, 0.5 / gun.rate)),
    );
  }
  if (gun.family === 'Pistol') {
    if (gun.effect === 'bounce') layers.push(tone(1350, 1940, 0.125, 0.205, 0.029));
    if (gun.effect === 'shove') layers.push(tone(170, 48, 0.248, 0.68), grit(1120, 0.18, 0.76));
    if (gun.effect === 'seek') layers.push(tone(610, 162, 0.128, 0.38, 0.021));
  }
  if (gun.family === 'Shotgun' || gun.family === 'Marksman' || gun.family === 'Scatter') {
    // Rack back, then a heavier bolt closing on the return.
    const close = actionDuration(gun),
      rack = close * 0.25;
    layers.push(
      grit(2370, 0.084, 0.52, rack),
      tone(605, 290, 0.064, 0.18, rack),
      grit(3960, 0.059, 0.46, close),
      tone(368, 108, 0.075, 0.23, close + 0.002),
    );
  }
  if (!arcade && ejectsBrass(gun.family) && !suppressed) {
    // A short case tap, baked into the same voice. Keep fast fire short
    // enough not to occupy the slots reserved for melee and charge warnings.
    const close = actionDuration(gun);
    const tap = Math.min(close, 0.65 / gun.rate);
    const pitch = gun.family === 'Shotgun' || gun.family === 'Scatter' ? 1380 : 3380;
    layers.push(
      tone(pitch, pitch * 0.96, 0.048, 0.092, tap),
      tone(pitch * 1.43, pitch * 1.37, 0.032, 0.052, tap + 0.007),
    );
  }
  if (arcade && casing && !suppressed && gun.family !== 'Revolver') {
    const drop = Math.min(0.165, 1.12 / gun.rate);
    layers.push(
      grit(4800, 0.08, 0.87),
      tone(260, 48, 0.078, 0.56),
      tone(2988, 2750, 0.102, 0.125, drop),
      tone(4247, 4110, 0.062, 0.071, drop),
      grit(5600, 0.052, 0.31, drop),
      tone(2810, 2580, 0.06, 0.065, drop + 0.073),
    );
  }
  if (gun.effect === 'burst' || (upgraded && gun.evoEffect === 'burst')) {
    const step = Math.min(0.054, 0.27 / gun.rate);
    for (const delay of [step, 2 * step]) {
      if (electric) layers.push(tone(electric * 2, 163, 0.107, 0.32, delay));
      else layers.push(grit(3400, 0.052, 0.45, delay), tone(270, 91, 0.068, 0.31, delay));
    }
  }
  if (upgraded) for (const layer of forged[gun.evoEffect]) layers.push({ ...layer });
  for (const layer of layers) layer.level *= speedTrim;
  return layers;
}

// Keep the latch near the start. The player may have stacked reload perks or
// hit the quick-load window, so this sound never signals 'ready to fire'.
export function reload(gun: Gun) {
  const cell = cells[gun.family];
  const end = Math.min(0.28, gun.reload * 0.16);
  if (cell)
    return [
      grit(1410, end, 0.72),
      tone(cell * 1.5, cell * 0.55, 0.094, 0.22),
      tone(cell * 0.48, cell * 1.9, end, 0.19, 0.041),
      grit(3620, 0.047, 0.55, end),
    ];
  const weight =
    gun.family === 'LMG' || gun.family === 'Launcher' ? 0.6 : gun.family === 'Pistol' ? 1.4 : 1;
  const layers = [
    grit(4800, 0.055, 0.62),
    tone(690 * weight, 247, 0.048, 0.22),
    grit(1570, end, 0.5, 0.033),
    grit(3400, 0.079, 0.81, end),
    tone(460 * weight, 114, 0.088, 0.37, end),
  ];
  if (gun.family === 'Revolver' || gun.family === 'LMG') {
    // Cylinder ticks or belt links.
    for (let i = 1; i <= 5; i++) {
      const at = (i * end) / 6;
      layers.push(grit(5100, 0.029, 0.44, at), tone(1050 * weight, 684 * weight, 0.038, 0.14, at));
    }
  } else if (gun.pellets > 1 || gun.family === 'Launcher') {
    layers.push(tone(360, 107, 0.128, 0.32, end * 0.47), grit(1970, 0.076, 0.7, end * 0.49));
  } else {
    layers.push(grit(5500, 0.042, 0.53, end + 0.046), tone(721, 324, 0.053, 0.17, end + 0.046));
  }
  return layers;
}

// The surroundings colour the first two reflections. Bake taps into
// the cached clip so an automatic still costs one voice, with no feedback.
const rooms: Record<string, [number, number, number]> = {
  ward: [0.026, 0.055, 0.31],
  dubai: [0.042, 0.104, 0.3],
  london: [0.031, 0.069, 0.22],
  berlin: [0.033, 0.067, 0.26],
  base: [0.022, 0.086, 0.24],
  depot: [0.023, 0.046, 0.29],
  hollow: [0.055, 0.126, 0.27],
  vegas: [0.037, 0.062, 0.22],
  tokyo: [0.025, 0.062, 0.24],
  field: [0.097, 0.14, 0.043],
  farm: [0.069, 0.12, 0.077],
  bali: [0.089, 0.142, 0.06],
  moon: [0.082, 0.142, 0.058],
  antarctica: [0.107, 0.18, 0.092],
};

export function reflections(pcm: Float32Array, rate: number, arena: string, gun: Gun) {
  const [near, far, gain] = rooms[arena] ?? [0.045, 0.09, 0.145];
  const a = Math.round(rate * near),
    b = Math.round(rate * far);
  const send = gain * (gun.id === 'black-ice' ? 0.34 : gun.rate > 9 ? 0.68 : 1);
  // Read backwards. Earlier dry samples are still untouched when used
  // as echoes. Low-pass the distant tap, taper into the existing decay.
  for (let i = pcm.length - 1; i >= a; i--) {
    const echo = pcm[i - a] + (i > b ? 0.29 * (pcm[i - b] + pcm[i - b - 1]) : 0);
    const edge = Math.min(1, (pcm.length - i - 1) / (rate * 0.026));
    const level = send * edge * (1 - Math.abs(pcm[i]));
    pcm[i] += echo * level * 0.9;
  }
}

// A hit remembers the projectile, even when its owner has switched guns.
export function strike(family: string, hard: boolean) {
  switch (family) {
    case 'Frost':
      return [
        tone(2720, 2430, 0.17, 0.19),
        tone(3540, 3400, 0.101, 0.12, 0.012),
        grit(7100, 0.053, 0.6),
      ];
    case 'Flame':
      return [grit(950, 0.19, 0.72), grit(6900, 0.12, 0.5, 0.016)];
    case 'Laser':
      return [tone(3140, 490, 0.057, 0.33), tone(1470, 295, 0.068, 0.24, 0.012)];
    case 'Ray':
      return [
        tone(690, 106, 0.178, 0.41),
        tone(703, 121, 0.16, 0.24),
        tone(830, 1110, 0.062, 0.16, 0.021),
      ];
    case 'Arc':
      return [
        grit(6600, 0.052, 0.41),
        tone(1600, 140, 0.045, 0.24),
        tone(1280, 105, 0.044, 0.19, 0.035),
      ];
    case 'Rail':
      return [tone(1910, 411, 0.162, 0.19), grit(5350, 0.08, 0.62), tone(334, 67, 0.14, 0.38)];
    case 'Launcher':
      return [tone(143, 49, 0.21, 0.43), grit(835, 0.155, 0.88)];
    case 'Oddity':
      return [tone(172, 697, 0.067, 0.24), tone(618, 114, 0.11, 0.3, 0.022)];
    case 'Scatter':
    case 'Shotgun':
      return [0, 0.013, 0.035].map((at, i) =>
        grit((hard ? 4400 : 2180) - i * 560, 0.089, 0.65, at),
      );
    default: {
      const heavy = family === 'Marksman' || family === 'Revolver' || family === 'LMG';
      return hard
        ? [tone(heavy ? 1140 : 1780, 690, 0.113, 0.18), grit(4800, 0.029, 0.55, 0.029)]
        : [
            tone(heavy ? 231 : 370, 64, heavy ? 0.15 : 0.08, heavy ? 0.4 : 0.27),
            grit(2100, 0.075, 0.39, 0.012),
          ];
    }
  }
}
