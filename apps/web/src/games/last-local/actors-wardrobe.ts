import type { Matrix4 } from 'three';
import { costumes, headdress } from './actors-costume';
import type { Rig } from '../arcade-kit/actors-rig';

// Clothing reads mainly from above. Give each crowd its own fabric swatches
// and two local profiles alongside the district's signature headpiece.
type Hat = 'wrap' | 'straw' | 'peak' | 'knit' | 'phones' | 'crest' | 'visor' | 'knot';
type Wardrobe = [number, number, number, Hat, Hat];
const wardrobe: Record<string, Wardrobe> = {
  wedding: [0x395555, 0xab614c, 0xad916f, 'wrap', 'knot'],
  dubai: [0x28364f, 0x926e57, 0x417a79, 'peak', 'visor'],
  bali: [0x895545, 0x395761, 0x978255, 'straw', 'wrap'],
  moon: [0x2c586e, 0x8f4058, 0x506177, 'crest', 'phones'],
  tokyo: [0x333151, 0x485f78, 0x914055, 'phones', 'crest'],
  paris: [0x3c445a, 0x886354, 0x455965, 'knit', 'knot'],
  rome: [0x3c504e, 0x905a48, 0xaf9678, 'straw', 'knot'],
  london: [0x754552, 0x424c48, 0x656782, 'knit', 'peak'],
  venice: [0x6e4447, 0x434264, 0x9b805f, 'straw', 'knot'],
  depot: [0x805542, 0x4e5668, 0x86794d, 'peak', 'knit'],
  seoul: [0x295669, 0x924963, 0x766391, 'crest', 'visor'],
  miami: [0x2b646c, 0x9b564f, 0x7f82a3, 'phones', 'straw'],
  cairo: [0x3b5157, 0x86513c, 0xa78969, 'wrap', 'visor'],
  rio: [0x355375, 0x9b594a, 0x95984f, 'visor', 'straw'],
  manhattan: [0x56353f, 0x565f67, 0x8a603a, 'peak', 'knit'],
  santorini: [0x376a6c, 0x806255, 0x919ba6, 'straw', 'knot'],
  jaipur: [0x284f52, 0x9a5040, 0xb98d62, 'wrap', 'knot'],
  reykjavik: [0x43535e, 0x633c51, 0x688697, 'knit', 'visor'],
  sydney: [0x3f5864, 0x934b44, 0xbb966d, 'peak', 'straw'],
  charminar: [0x365859, 0x965440, 0xbda17f, 'wrap', 'knot'],
  bangkok: [0x38535b, 0x945561, 0x9b8152, 'visor', 'straw'],
  vegas: [0x41334f, 0x6b4b68, 0x9c7153, 'peak', 'crest'],
  antarctica: [0x455570, 0x9a5138, 0x8c9cab, 'knit', 'visor'],
  filmcity: [0x283646, 0x77535a, 0xa3784e, 'peak', 'phones'],
  singapore: [0x494565, 0x885046, 0x787f9c, 'knot', 'visor'],
  berlin: [0x2d4352, 0x5e363c, 0x605a75, 'crest', 'knit'],
  kyoto: [0x304a52, 0x843747, 0xa17461, 'knot', 'straw'],
  mexico: [0x344a49, 0x904048, 0xa68351, 'straw', 'crest'],
};
const street: Wardrobe = [0x354759, 0x7e5148, 0x71806c, 'peak', 'knit'];
const skin = [0xddd1b9, 0xb58d83, 0xb9c6b0, 0x989499];
const hair = [0x3a3045, 0x332636, 0x513638, 0x666178];
const sides = [-1, 1];

// Mix the bits of a stable simulation ID. Different bits pick shape,
// cloth, face and posture so culling or losing a neighbour never rerolls one.
export function appearanceCode(id: number) {
  const n = Math.imul(id, 0x9e3779b1);
  return Math.imul(n ^ (n >>> 16), 0x3b74bde7);
}

export const pallor = (code: number) => skin[(code >>> 4) & 3];
export const locks = (code: number) => hair[(code >>> 6) & 3];

export function jacket(map: string, code: number) {
  const color = (code >>> 8) & 3;
  return color === 3
    ? (costumes[map]?.coat ?? 0x464373)
    : (wardrobe[map] ?? street)[color as 0 | 1 | 2];
}

export function headwear(rig: Rig, head: Matrix4, map: string, code: number, wave: number) {
  const set = wardrobe[map] ?? street;
  const district = costumes[map];
  const trim = district?.trim ?? 0xc39e71;
  const inlay = district?.inlay ?? 0x859b93;
  const fabric = code & 8 ? set[0] : set[1];
  const hair = locks(code);
  const profile = code & 7;
  if (district && profile < 2) {
    headdress(rig, head, district, wave);
    return;
  }
  const hat =
    profile === 2
      ? 'hood'
      : profile === 3
        ? 'knot'
        : profile === 4
          ? 'band'
          : profile === 5
            ? set[3]
            : set[4];
  switch (hat) {
    case 'wrap': {
      const silk = code & 8 ? 0xd1ae83 : 0x933c4e;
      rig.part('shaft', silk, head, 0, 0.224, -0.042, 0.613, 0.216, 0.606, -0.1, -0.125);
      rig.part('shaft', fabric, head, 0, 0.196, -0.042, 0.636, 0.075, 0.626, -0.21, 0.185);
      rig.part('plate', 0xe6b36b, head, 0.109, 0.257, 0.221, 0.106, 0.13, 0.072, -0.26, 0.49);
      rig.part(
        'plate',
        silk,
        head,
        -0.127,
        0.018,
        -0.349,
        0.176,
        0.542,
        0.09,
        0.36 + wave * 0.12,
        -0.22,
      );
      break;
    }
    case 'straw':
      rig.part('shaft', 0xa47743, head, 0, 0.18, -0.063, 0.861, 0.055, 0.79, -0.19, -0.12);
      rig.part('shaft', fabric, head, 0, 0.245, -0.065, 0.517, 0.121, 0.493, -0.19, -0.12);
      rig.part('shaft', 0xc09d65, head, 0.015, 0.31, -0.084, 0.459, 0.092, 0.454, -0.19, -0.12);
      break;
    case 'peak':
      rig.part('shaft', set[0], head, 0, 0.23, -0.054, 0.598, 0.202, 0.558, -0.21, 0.071);
      rig.part('plate', 0x251f32, head, 0, 0.154, 0.238, 0.435, 0.062, 0.226, 0.04);
      rig.part('plate', trim, head, 0, 0.249, 0.204, 0.134, 0.115, 0.068, -0.38, 0.1);
      break;
    case 'knit':
      rig.part('cloth', fabric, head, 0, 0.206, -0.064, 0.578, 0.434, 0.581, -0.145);
      rig.part('shaft', set[2], head, 0, 0.174, -0.04, 0.606, 0.108, 0.597, -0.145);
      rig.part('cloth', fabric, head, 0.04, 0.409, -0.139, 0.197, 0.19, 0.205);
      break;
    case 'phones':
      rig.part('plate', hair, head, 0, 0.225, -0.053, 0.532, 0.108, 0.173);
      for (const s of sides) {
        rig.part(
          'shaft',
          set[0],
          head,
          0.243 * s,
          0.047,
          -0.039,
          0.303,
          0.148,
          0.31,
          -0.125,
          1.4 * s,
        );
        rig.part(
          'shaft',
          trim,
          head,
          0.316 * s,
          0.039,
          -0.039,
          0.17,
          0.039,
          0.185,
          -0.125,
          1.4 * s,
        );
      }
      break;
    case 'crest':
      for (let i = 0; i < 3; i++)
        rig.part(
          'fang',
          i === 1 ? inlay : fabric,
          head,
          0,
          0.298 - 0.056 * i,
          0.072 - 0.153 * i,
          0.167,
          0.384,
          0.219,
          -0.38 - i * 0.53,
          0.166,
        );
      break;
    case 'visor':
      rig.part('shaft', fabric, head, 0, 0.174, -0.042, 0.566, 0.11, 0.542, -0.138);
      rig.part('plate', set[2], head, 0, 0.16, 0.221, 0.517, 0.07, 0.273, -0.091);
      rig.part('plate', inlay, head, 0, 0.171, 0.35, 0.48, 0.041, 0.039);
      break;
    case 'hood':
      rig.part('cloth', fabric, head, 0, 0.07, -0.08, 0.66, 0.674, 0.587);
      rig.part('cloth', hair, head, 0, 0.036, 0.061, 0.538, 0.553, 0.344);
      rig.part('shaft', set[0], head, 0, -0.124, -0.125, 0.668, 0.173, 0.582, -0.32);
      break;
    case 'knot':
      rig.part('cloth', hair, head, 0, 0.155, -0.112, 0.523, 0.312, 0.499, -0.165);
      rig.part('shaft', trim, head, 0.106, 0.235, -0.267, 0.21, 0.127, 0.21, -0.89);
      rig.part('cloth', hair, head, 0.133, 0.29, -0.336, 0.299, 0.295, 0.295);
      break;
    case 'band':
      rig.part('shaft', fabric, head, 0, 0.136, -0.045, 0.538, 0.094, 0.564, -0.253, -0.12);
      rig.part(
        'fang',
        inlay,
        head,
        -0.237,
        0.118,
        -0.346,
        0.137,
        0.427,
        0.129,
        -1.48 + 0.13 * wave,
        0.44,
      );
      break;
  }
}
