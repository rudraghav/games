import type { Group } from 'three';
import {
  type Cut,
  type Partition,
  removeReviewedParts,
  splitReviewedParts,
} from './FactorySpoiler';
import type { Car } from './model';

// These two models share material groups between lamp lenses, protection
// bars and brightwork. Ranges are decoded triangle offsets, not vertices.
const mgb: Partition[] = [
  [
    'body_8',
    43655,
    61330,
    2673190671,
    {
      chrome_mg_front: [20663, 21602, 60909, 61305, 61320, 61321],
      chrome_mg_rear: [18843, 20663, 58883, 60289, 61306, 61308],
      trim_mg_plate: [60289, 60909, 61305, 61306],
    },
  ],
  [
    'trim_10',
    8180,
    10638,
    3747498941,
    {
      trim_mg_front: [6170, 6985],
      trim_mg_rear: [5646, 6170],
      trim_mg_letters: [10609, 10632],
    },
  ],
  [
    'headlight_9',
    2652,
    3571,
    3650548636,
    {
      chrome_mg_rails: [247, 1100, 2687, 3571],
      chrome_mg_rings: [0, 247, 1394, 1398, 1407, 1567, 2047, 2207],
      indicator_mg: [1100, 1394, 1398, 1407],
    },
  ],
  ['taillight_13', 355, 599, 831239021, { taillight_mg_marker: [585, 597] }],
];
const terzo: Partition[] = [
  [
    'headlight_8',
    2302,
    3864,
    3713058672,
    {
      headlight_terzo_bumper: [659, 2001, 2512, 3856, 3857, 3859],
    },
  ],
  [
    'taillight_1',
    2627,
    4872,
    4026383809,
    {
      taillight_terzo_centre: [768, 840],
      accent_terzo_deck: [0, 768],
    },
  ],
];

// The Ford's 2.164 m channel extends beyond the nominal body width on
// both sides. Its stays, bolt heads and twin raised indicators belong to
// that assembly. Retain the fender-mounted headlights and radiator trim.
const fordBumper: Cut[] = [
  ['trim_8', 3928, 5706, 350161836, [0, 473, 5703, 5706]],
  ['chrome_7', 11537, 18952, 2537847782, [0, 3402, 18942, 18952]],
  ['trim_6', 6147, 9216, 2916212767, [0, 96]],
  ['trim_13', 72, 116, 2005362544, [0, 116]],
];

// The Ferrari artist used one finish for glass, brightwork, radiator
// and monocoque. These are separately connected pieces in the Draco file.
const gp: Partition[] = [
  ['body_16', 1979, 1091, 3051592799, { glass_gp_screen: [506, 633, 1089, 1090] }],
  [
    'body_19',
    638,
    520,
    3494991272,
    { grill_gp_core: [0, 14, 39, 53], steering_gp_rim: [53, 264], chrome_gp_hoop: [264, 520] },
  ],
];
// The M6 source puts both mirror housings, bases, a fuel flap and
// the bonnet jets in a single paint group. Preserve the last three.
const m6: Partition[] = [['body_1', 16304, 31488, 2735945362, { mirror_m6: [509, 31485] }]];
export function separateStudyHardware(body: Group, id: string) {
  if (id === 'bmwm6e63') {
    const roof = body.getObjectByName('trim_roof');
    if (!roof || !splitReviewedParts(body, m6)) return false;
    roof.name = 'body_roof_m6';
    return true;
  }
  if (id === 'ferr312f1') {
    if (!splitReviewedParts(body, gp)) return false;
    const dash = body.getObjectByName('body_19')!;
    dash.name = 'dash_gp';
    return true;
  }
  if (id === 'mgbgtstudy') return splitReviewedParts(body, mgb);
  if (id === 'lamterzostudy') return splitReviewedParts(body, terzo);
  return false;
}
export function changeStudyBumpers(
  body: Group,
  car: Pick<Car, 'model' | 'frontBumper' | 'rearBumper'>,
) {
  if (car.model === 'fordv3000s') {
    if (car.frontBumper !== 'Stock') removeReviewedParts(body, fordBumper);
    return;
  }
  const mg = car.model === 'mgbgtstudy';
  if (!mg && car.model !== 'lamterzostudy') return;
  if (car.frontBumper !== 'Stock') {
    for (const name of mg
      ? ['chrome_mg_front', 'trim_mg_front', 'chrome_mg_rails', 'trim_mg_plate', 'trim_mg_letters']
      : ['headlight_terzo_bumper'])
      body.getObjectByName(name)?.removeFromParent();
  }
  if (car.rearBumper !== 'Stock') {
    for (const name of mg
      ? ['chrome_mg_rear', 'trim_mg_rear', 'taillight_mg_marker']
      : ['taillight_terzo_centre'])
      body.getObjectByName(name)?.removeFromParent();
  }
}
