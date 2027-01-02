// The sounds of Cinder Cross, made from short tones and bursts of noise. No recordings.
import { grit, notes, tone, type Layer } from '../arcade-kit/sound-synthesis';
import type { Gun } from './model';

type GunSounds = { shot: Layer[]; forged: Layer[]; reload: Layer[] };

/** The crack, body and falling brass that every shot ends with. */
const rifle = [
  grit(4047, 0.09, 0.7091),
  tone(298.2, 55.38, 0.13, 0.5271),
  grit(6496.5, 0.027, 0.2875, 0.055),
  grit(6550, 0.016, 1.4662),
  tone(470, 80, 0.049, 0.7571),
  grit(1660, 0.2687, 1.2554, 0.006),
  tone(181, 48, 0.2096, 0.4408, 0.012),
  grit(1880, 0.2177, 0.5175, 0.042),
  tone(913, 235, 0.034, 0.345, 0.003),
  grit(2510, 0.027, 0.5175, 0.0625),
  tone(3380, 3244.8, 0.048, 0.0882, 0.0813),
  tone(4833.4, 4630.6, 0.032, 0.0498, 0.0883),
];
const pistol = [
  grit(3923.5, 0.074, 0.56),
  tone(413, 87.7625, 0.12, 0.48),
  grit(6550, 0.016, 1.53),
  tone(470, 80, 0.049, 0.79),
  grit(1660, 0.28, 1.31, 0.006),
  tone(181, 48, 0.2184, 0.46, 0.012),
  grit(1880, 0.2268, 0.54, 0.042),
  tone(913, 235, 0.034, 0.36, 0.003),
  grit(2510, 0.027, 0.54, 0.076),
  tone(3380, 3244.8, 0.048, 0.092, 0.13),
  tone(4833.4, 4630.6, 0.032, 0.052, 0.137),
];
const shotgun = [
  grit(1814.04, 0.24, 1.2),
  tone(189.4664, 39.3042, 0.26, 0.72),
  grit(4938.22, 0.065, 0.41, 0.118),
  grit(3224.96, 0.05, 0.32, 0.19),
  grit(5100, 0.016, 1.53),
  tone(345, 80, 0.049, 0.79),
  grit(1020, 0.42, 1.31, 0.006),
  tone(136, 48, 0.3276, 0.46, 0.012),
  grit(1880, 0.3402, 0.54, 0.042),
  tone(642, 235, 0.034, 0.36, 0.003),
  grit(2510, 0.027, 0.54, 0.076),
  grit(2370, 0.084, 0.52, 0.055),
  tone(605, 290, 0.064, 0.18, 0.055),
  grit(3960, 0.059, 0.46, 0.22),
  tone(368, 108, 0.075, 0.23, 0.222),
  tone(1380, 1324.8, 0.048, 0.092, 0.22),
  tone(1973.4, 1890.6, 0.032, 0.052, 0.227),
];

/** Magazine out after `at` seconds, then in. */
const magazine = (pitch: number, at: number) => [
  grit(4800, 0.055, 0.62),
  tone(pitch, 247, 0.048, 0.22),
  grit(1570, at, 0.5, 0.033),
  grit(3400, 0.079, 0.81, at),
  tone(pitch * (2 / 3), 114, 0.088, 0.37, at),
];
const bolt = (at: number) => [grit(5500, 0.042, 0.53, at), tone(721, 324, 0.053, 0.17, at)];

export const gunSounds: Record<Gun, GunSounds> = {
  rifle: {
    shot: rifle,
    forged: [...rifle, tone(1920, 420, 0.117, 0.1687, 0.019)],
    reload: [...magazine(690, 0.2), ...bolt(0.246)],
  },
  pistol: {
    shot: pistol,
    // Only the rifle and the shotgun can be forged.
    forged: pistol,
    reload: [...magazine(966, 0.144), ...bolt(0.19)],
  },
  shotgun: {
    shot: shotgun,
    forged: [...shotgun, tone(215, 54, 0.194, 0.42, 0.036)],
    reload: [
      ...magazine(690, 0.28),
      tone(360, 107, 0.128, 0.32, 0.1316),
      grit(1970, 0.076, 0.7, 0.1372),
    ],
  },
};

/** Louder cues keep room below them: `level` is how loud each one plays. */
export const cues = {
  hit: {
    layers: [grit(1230, 0.106, 0.87), tone(268, 71, 0.09, 0.39), grit(4410, 0.047, 0.38)],
    level: 0.68,
  },
  kill: {
    layers: [
      tone(228, 53, 0.21, 0.59),
      grit(1140, 0.2, 0.91),
      grit(3100, 0.059, 0.51),
      tone(704, 355, 0.071, 0.22, 0.045),
      grit(2370, 0.072, 0.46, 0.053),
    ],
    level: 0.8,
  },
  hurt: {
    layers: [tone(144, 46, 0.25, 0.64), tone(206, 74, 0.26, 0.33), grit(750, 0.21, 0.72)],
    level: 1,
  },
  buy: { layers: notes([440, 659], 0.07, 0.21), level: 1 },
  forged: { layers: [...notes([294, 440, 587, 880, 1175]), grit(2800, 0.32, 0.38)], level: 1 },
  wave: { layers: [tone(184, 73, 0.45, 0.42), ...notes([294, 440, 587], 0.115)], level: 1 },
  over: {
    layers: [294, 220, 147, 73].map((hz, i) => tone(hz, hz * 0.7, 0.72, 0.34, i * 0.16)),
    level: 1,
  },
  /** Something is close behind. */
  behind: {
    layers: [
      grit(5300, 0.055, 0.42),
      tone(1680, 1610, 0.12, 0.16),
      grit(3150, 0.086, 0.45, 0.091),
      tone(816, 780, 0.23, 0.23, 0.091),
      tone(245, 110, 0.24, 0.26, 0.092),
    ],
    level: 1,
  },
} satisfies Record<string, { layers: Layer[]; level: number }>;

export type CueName = keyof typeof cues;
