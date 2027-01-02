import { surveyedHardware } from './SurveyedHardware';
import type { Group } from 'three';
import type { Car } from './model';
import { splitReviewedParts } from './FactorySpoiler';

// The ROXX front plate backing was exported with the lenses. Its lettering
// shares the black exterior trim with the rear plate. Separate complete
// islands once so lamp replacements leave the registration alone.
export function bindPlateRoles(body: Group, model: string) {
  const split = surveyedHardware(model)?.plates?.cuts;
  // The RX-8 exports both 60-face plate frames with the plastic grille.
  // Validate the carrier and the two blanks before making either cut.
  if (model === 'dmirx8' && split?.length)
    return splitReviewedParts(body, [
      ...split,
      [
        'trim_plastic',
        15599,
        25948,
        3893319901,
        {
          trim_frontframe: [59, 118, 25946, 25947],
          trim_rearframe: [0, 59, 25947, 25948],
        },
      ],
    ]);
  if (split?.length) return splitReviewedParts(body, split);
  if (model === 'dmils430')
    return splitReviewedParts(body, [
      ['trim_plates', 48, 52, 2013628013, { trim_frontplate: [0, 26] }],
    ]);
  if (model === 'dmi280')
    return splitReviewedParts(body, [
      ['trim_plates', 485, 864, 3920127355, { trim_frontplate: [432, 864] }],
      ['chrome_plates', 1077, 2016, 3054026469, { chrome_frontplate: [1008, 2016] }],
    ]);
  // The 131's embossed lettering, frames and black backings share four meshes.
  if (model === 'dmi131')
    return splitReviewedParts(body, [
      ['trim_plates', 3420, 5114, 1906074410, { trim_frontplate: [2556, 5113] }],
      ['trim_platedetail', 76, 106, 1055258271, { trim_frontletters: [53, 106] }],
      [
        'chrome_metal',
        1250,
        2200,
        1678217310,
        { chrome_frontplate: [1695, 2197], chrome_rearplate: [1194, 1695, 2197, 2198] },
      ],
      [
        'trim_plastic',
        20944,
        38690,
        2358764133,
        { trim_frontblank: [15433, 15503], trim_rearblank: [15515, 15585] },
      ],
    ]);
  if (model === 'dmiv40')
    return splitReviewedParts(body, [
      ['trim_plates', 16, 12, 1460430965, { trim_frontplate: [6, 12] }],
    ]);
  if (model === 'dmiboxster')
    return splitReviewedParts(body, [
      ['trim_plates', 8, 4, 2778130937, { trim_frontplate: [0, 2] }],
    ]);
  if (model === 'dmiz360')
    return splitReviewedParts(body, [
      ['trim_plates', 32, 56, 3121083205, { trim_frontplate: [0, 27, 55, 56] }],
    ]);
  if (model === 'dmismart')
    return splitReviewedParts(body, [
      ['trim_plates', 1218, 1202, 1652166732, { trim_frontplate: [0, 601] }],
      ['chrome_plates', 16, 12, 1045626617, { chrome_frontplate: [0, 6] }],
    ]);
  if (model === 'dmiizh')
    return splitReviewedParts(body, [
      ['trim_plates', 16, 24, 3689728319, { trim_frontplate: [11, 23] }],
      ['chrome_plates', 766, 734, 3689986484, { chrome_frontplate: [367, 734] }],
    ]);
  if (model === 'dmioctavia')
    return splitReviewedParts(body, [
      ['trim_plates', 8, 4, 2472793413, { trim_frontplate: [2, 4] }],
    ]);
  if (model === 'dmismx')
    return splitReviewedParts(body, [
      ['trim_plates', 1514, 1994, 4034267346, { trim_frontplate: [0, 989] }],
    ]);
  if (model === 'dmit360')
    return splitReviewedParts(body, [
      ['trim_plates', 24, 20, 1438569545, { trim_frontplate: [10, 20] }],
    ]);
  if (model === 'maz6gg')
    return splitReviewedParts(body, [
      ['trim_plate', 48, 24, 3112612182, { trim_frontplate: [0, 11, 23, 24] }],
    ]);
  if (model === 'dkwmonza')
    return splitReviewedParts(body, [
      [
        'trim_plate',
        8,
        4,
        2778130937,
        {
          trim_frontplate: [2, 4],
        },
      ],
    ]);
  if (model !== 'mahroxx') return false;
  return splitReviewedParts(body, [
    [
      'headlight_21',
      11961,
      19192,
      2442074855,
      {
        trim_registration_blank: [15312, 15465, 18229, 18279, 19183, 19184],
      },
    ],
    [
      'trim_23',
      57775,
      66842,
      1692563680,
      {
        trim_registration_front: [
          31475, 31606, 36344, 36475, 36606, 36737, 36911, 36954, 37065, 37176, 37355, 37534, 37903,
          38205, 38320, 38643, 66567, 66568, 66569, 66570, 66572, 66573, 66574, 66575, 66576, 66577,
          66579, 66580, 66581, 66582, 66584, 66585,
        ],
        trim_registration_rear: [
          32729, 32937, 36213, 36344, 36475, 36606, 36737, 36911, 36954, 37065, 37176, 37355, 37601,
          37903, 38205, 38320, 66309, 66512, 66522, 66523, 66568, 66569, 66570, 66571, 66573, 66574,
          66575, 66576, 66577, 66579, 66580, 66581, 66582, 66583,
        ],
      },
    ],
  ]);
}
// Keep the backing hardware on the F-1 and Packard when only the
// lettering changes. Their original carriers sit away from the body.
const hardware: Record<string, [string[], string[]]> = {
  fiapanda: [
    ['trim_frontplate', 'trim_frontletters'],
    ['trim_rearplate', 'trim_rearletters'],
  ],
  cheblazerk5: [[], ['trim_rearplate']],
  dmifx4: [
    ['trim_frontplate', 'chrome_frontplate'],
    ['trim_rearplate', 'chrome_rearplate'],
  ],
  dmim20: [
    ['trim_frontplate', 'chrome_frontplateletters'],
    ['trim_rearplate', 'chrome_rearplateletters'],
  ],
  must68cvt: [['trim_frontplate'], ['trim_rearplate']],
  raf2203: [[], ['trim_plate', 'chrome_plate']],
  dmifairmont: [[], ['trim_rearplate']],
  dmiboxster: [['trim_frontplate'], ['trim_plates']],
  dmixlr: [[], ['trim_rearplate']],
  ulster31: [['trim_plate'], []],
  dmivectra: [['trim_frontplate'], ['trim_rearplate']],
  dmi360: [['trim_plate'], []],
  mercw123: [[], ['trim_plate']],
  dmiarnage: [['trim_frontplate'], ['trim_rearplate']],
  dmi280: [
    ['trim_frontplate', 'chrome_frontplate'],
    ['trim_plates', 'chrome_plates'],
  ],
  dmifx45: [['trim_frontplate'], []],
  dmils430: [['trim_frontplate'], ['trim_plates']],
  dmi131: [
    ['trim_frontplate', 'trim_frontletters', 'chrome_frontplate', 'trim_frontblank'],
    ['trim_plates', 'trim_platedetail', 'chrome_rearplate', 'trim_rearblank'],
  ],
  dmiallroad: [['trim_frontplate'], ['trim_rearplate']],
  c162vette: [['chrome_plate'], []],
  dmiv40: [['trim_frontplate'], ['trim_plates']],
  dmiz360: [['trim_frontplate'], ['trim_plates']],
  dmismart: [
    ['trim_frontplate', 'chrome_frontplate'],
    ['trim_plates', 'chrome_plates'],
  ],
  dmiizh: [
    ['trim_frontplate', 'chrome_frontplate'],
    ['trim_plates', 'chrome_plates'],
  ],
  dmioctavia: [['trim_frontplate'], ['trim_plates']],
  esteem98: [[], ['trim_plate']],
  dmis800: [['trim_frontplate'], ['trim_rearplate']],
  dmismx: [['trim_frontplate'], ['trim_plates']],
  dmit360: [['trim_frontplate'], ['trim_plates']],
  fi500f: [[], ['chrome_plate', 'trim_plate']],
  dminevada: [['trim_frontplate'], ['trim_rearplate']],
  dmia2: [['trim_frontplate'], ['trim_rearplate']],
  dmi406: [['trim_frontplate'], ['trim_rearplate']],
  maz6gg: [['trim_frontplate'], ['trim_plate']],
  dkwmonza: [['trim_frontplate'], ['trim_plate']],
  dmi2cv: [
    ['trim_frontplate', 'chrome_frontplate'],
    ['trim_rearplate', 'chrome_rearplate'],
  ],
  dmi206cc: [
    ['trim_frontplate', 'trim_frontplateblue', 'trim_frontplateletters'],
    ['trim_rearplate', 'trim_rearplateblue', 'trim_rearplateletters'],
  ],
  dmipack: [['trim_plateletters'], []],
  dmif1: [[], ['trim_rearplate']],
  dmilebaron: [['chrome_frontplate'], []],
  dmi928: [
    ['trim_frontplate', 'trim_frontplateletters'],
    ['trim_rearplate', 'trim_rearplateletters'],
  ],
  dmimatador: [[], ['chrome_rearplate']],
};
export function retirePlates(body: Group, c: Car) {
  const selected = c.plate.trim() ? c.registration.mount : undefined;
  if (
    c.model === 'honds2000standard' &&
    (c.rearBumper !== 'Stock' || selected === 'Rear' || selected === 'Both')
  )
    body.getObjectByName('trim_5')?.removeFromParent();
  const pieces =
    surveyedHardware(c.model)?.plates?.names ??
    (Object.hasOwn(hardware, c.model) ? hardware[c.model] : undefined);
  if (pieces) {
    const [front, rear] = pieces;
    if (c.frontBumper !== 'Stock' || selected === 'Front' || selected === 'Both')
      for (const node of front) body.getObjectByName(node)?.removeFromParent();
    if (c.rearBumper !== 'Stock' || selected === 'Rear' || selected === 'Both')
      for (const node of rear) body.getObjectByName(node)?.removeFromParent();
    if (c.model === 'dmirx8') {
      if (c.frontBumper !== 'Stock' || selected === 'Front' || selected === 'Both')
        body.getObjectByName('trim_frontframe')?.removeFromParent();
      if (c.rearBumper !== 'Stock' || selected === 'Rear' || selected === 'Both')
        body.getObjectByName('trim_rearframe')?.removeFromParent();
    }
    if (c.model === 'dmipack' && c.frontBumper !== 'Stock')
      body.getObjectByName('trim_frontplate')?.removeFromParent();
    if (c.model === 'dmif1' && c.rearBumper !== 'Stock')
      body.getObjectByName('chrome_rearplate')?.removeFromParent();
  }
  if (c.model !== 'mahroxx') return;
  if (c.frontBumper !== 'Stock' || selected === 'Both' || selected === 'Front') {
    body.getObjectByName('trim_registration_blank')?.removeFromParent();
    body.getObjectByName('trim_registration_front')?.removeFromParent();
  }
  if (c.rearBumper !== 'Stock' || selected === 'Both' || selected === 'Rear')
    body.getObjectByName('trim_registration_rear')?.removeFromParent();
}
