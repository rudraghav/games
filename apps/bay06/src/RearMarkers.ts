import type { Group } from 'three';
import { type Cut, removeReviewedParts } from './FactorySpoiler';
import type { Car } from './model';
import { detachRearHardware } from './RearRoles';
export { bindRearRoles } from './RearRoles';

// Detached bumper reflectors, fog/reverse lights and matching bezels.
// These are complete connected islands reviewed in rear projection. Some
// are packed with a main lens, window glass or chrome trim. Several other
// cars label exhausts or wheel wells as taillights, so never crop by height.
const markers: Record<string, Cut[]> = {
  fiargohgt: [['taillight_17', 1423, 1252, 958186309, [881, 892, 1117, 1128]]],
  dmisoarer: [
    ['taillight_high', 52, 50, 858500131, [0, 16, 34, 50]],
    ['chrome_rear', 514, 746, 1468099445, [262, 342]],
  ],
  maznb05: [['taillight_7', 8620, 10792, 40234210, [8938, 10428, 10788, 10790]]],
  dmind: [
    ['taillight_rear', 845, 1382, 2705159705, [0, 138]],
    ['taillight_reverse', 249, 372, 3365984157, [0, 61, 371, 372]],
    ['trim_plate_lights', 40, 60, 3156755754, [0, 60]],
  ],
  dmiipace: [['taillight_led', 592, 708, 3040160966, [368, 708]]],
  dmigalaxy: [['taillight_rear', 782, 1198, 1522018720, [1138, 1198]]],
  fersf90custom: [['taillight_26', 7321, 11719, 49967505, [720, 1828, 11717, 11719]]],
  fordfusion2: [['taillight_19', 15195, 20532, 3220027928, [19921, 20455]]],
  dmimini: [['taillight_rear', 423, 710, 2814688511, [321, 389]]],
  dmiek: [
    ['taillight_rear', 174, 246, 251419375, [0, 34]],
    ['chrome_rear', 250, 334, 3037491024, [224, 334]],
  ],
  dmieverest: [['taillight_rear', 386, 472, 2967086601, [0, 284, 470, 472]]],
  honcity6: [['taillight_18', 12452, 15338, 3166392182, [0, 1564, 15336, 15338]]],
  // The Sonata rear valance carries three thin reflector strips per side.
  // The FJ's matching pair shares an atlas with the high centre brake lamp.
  cmu000697: [['taillight_4', 1158, 1800, 2851918351, [0, 186]]],
  cmu000846: [
    ['taillight_16', 1578, 2798, 2893150323, [0, 2720, 2796, 2798]],
    ['taillight_35', 308, 408, 3241428265, [0, 408]],
  ],
  // Escalade ESV. The 65 faces under the rear valance are separated
  // by a 250 mm gap from the rest of the lamp and trim assembly.
  cmu000794: [['taillight_5', 3841, 5767, 3221277527, [5670, 5735]]],
  // M6 E63. Two 48-face reflectors share a material with the rear lenses.
  bmwm6e63: [['taillight_8', 3642, 7232, 4180761001, [7134, 7230]]],
  scani8: [
    [
      'taillight_7',
      1360,
      1405,
      4179618043,
      [
        0, 2, 29, 30, 32, 37, 40, 47, 49, 52, 55, 60, 67, 69, 72, 76, 78, 80, 83, 84, 86, 88, 90,
        93, 103, 106, 107, 108, 109, 111, 116, 122, 125, 127, 326, 327, 328, 587, 807, 809, 813,
        816, 818, 819, 820, 821, 823, 825, 1161, 1164, 1165, 1366,
      ],
    ],
  ],
  hyuix35: [
    ['trim_28', 998, 828, 1433504623, [554, 593]],
    ['taillight_29', 769, 749, 816418839, [439, 623]],
    ['trim_34', 2940, 1882, 1227169540, [921, 961]],
    ['taillight_53', 912, 1082, 851346726, [0, 109, 289, 398, 1079, 1080, 1081, 1082]],
  ],
  tesmodel3: [
    ['glass_2', 2389, 4336, 293910594, [0, 255, 1829, 2084, 4332, 4333, 4335, 4336]],
    ['taillight_10', 3828, 3600, 2951479234, [0, 1278, 3598, 3600]],
  ],
  'mazcx-5': [['taillight_0', 3360, 6432, 1726667327, [2590, 5020, 6428, 6430]]],
  // Mazda Demio
  cmu000029: [['taillight_27', 34, 26, 3321667809, [5, 13, 18, 26]]],
  // Geely Borui
  cmu000030: [['taillight_32', 78, 104, 3031109755, [0, 104]]],
  linccontinentalclassic: [['taillight_4', 30, 18, 3200576632, [0, 4]]],
  toyogt86standard: [
    ['glass_1', 7238, 13112, 3243435856, [0, 64]],
    ['taillight_6', 216, 392, 2465283157, [0, 392]],
  ],
  // Lada Priora
  cmu000172: [['taillight_12', 70, 74, 2799365176, [50, 74]]],
  // Aston Martin Rapide
  cmu000767: [
    ['taillight_33', 326, 470, 3143147594, [0, 42]],
    ['taillight_65', 32, 42, 4033879048, [0, 42]],
  ],
  // Nissan X-Trail
  cmu000869: [
    ['taillight_15', 214, 262, 2521357415, [0, 48]],
    ['taillight_30', 42, 37, 1293381371, [0, 37]],
  ],
  // Mercedes-Benz G 550
  cmu000764: [
    ['trim_14', 104, 104, 2203622630, [90, 104]],
    ['taillight_16', 40, 34, 3443614308, [0, 34]],
  ],
  // Audi R8
  cmu000676: [
    ['taillight_32', 33, 44, 114295269, [0, 44]],
    ['trim_33', 28, 32, 4111326733, [0, 32]],
  ],
  // Subaru BRZ
  cmu000671: [
    ['chrome_29', 34, 46, 3726567558, [0, 46]],
    ['taillight_30', 10, 12, 2374316651, [0, 12]],
    ['taillight_32', 276, 454, 1096221465, [436, 454]],
  ],
  opeastragtc: [
    ['taillight_2', 2590, 3540, 3616679645, [155, 273, 3537, 3539]],
    ['chrome_10', 15421, 7322, 543864201, [0, 2370]],
  ],
};

export function removeRearMarkers(body: Group, car: Pick<Car, 'model' | 'rearBumper'>) {
  if (car.rearBumper === 'Stock') return 0;
  if (!Object.hasOwn(markers, car.model)) {
    const removed = detachRearHardware(body, car.model);
    if (removed) body.userData.rearMarkersRemoved = true;
    return removed;
  }
  // The GT86's upper tail covers are partitioned at load. The 64 lower
  // marker faces occupy the same first rows in the compact remainder.
  const removed =
    car.model === 'toyogt86standard' && body.getObjectByName('glass_tail_cover')
      ? removeReviewedParts(body, [
          ['glass_1', 6966, 12712, 2406963820, [0, 64]],
          markers[car.model][1],
        ])
      : removeReviewedParts(body, markers[car.model]);
  if (removed) body.userData.rearMarkersRemoved = true;
  return removed;
}
