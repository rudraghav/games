import { type Group, Mesh } from 'three';
import { splitReviewedParts, type Partition } from './FactorySpoiler';

// Material classification alone assigns red emissive glass to several complete
// exhausts, spare wheels, calipers and liners. Separate their original islands
// before either the lamp picker or a replacement has seen the imported scene.
// A final name, if supplied, applies to the entire unpartitioned remainder.
type Assignment = [...Partition, remainder?: string];
// Both Fusion releases index the same shell and badges. The model with
// larger physical dimensions puts them in different material slots.
function fusionRoles(stop: string, hardware: string): Assignment[] {
  return [
    [stop, 35, 54, 641573231, {}, 'taillight_fusion_stop'],
    [
      hardware,
      1845,
      2778,
      2885532888,
      {
        exhaust_fusion: [0, 584, 2774, 2778],
        trim_shell_rear_marker_sensors: [584, 704],
        trim_shell_trunk: [813, 865, 2055, 2123],
        chrome_fusion_badges: [716, 813, 865, 1610, 2772, 2774],
      },
    ],
  ];
}
const roles: Record<string, Assignment[]> = {
  // Golf: a continuous pair of 30 mm bumper strips, each split across
  // two material slots. Keep the four upper banks and roof stop light.
  cmu000028: [
    ['taillight_6', 166, 148, 2592984872, { taillight_rear_marker: [0, 9, 74, 83] }],
    ['taillight_8', 18, 10, 3211305701, { taillight_rear_marker_ends: [0, 3, 5, 8] }],
    ['trim_2', 14, 10, 1055624313, {}, 'taillight_golf_stop'],
  ],
  // Second Freelander, with differently triangulated reverse lights and
  // surrounds. The carrier cap and tyre stay on the gate at all times.
  cmu001141: [
    ['taillight_20', 48, 70, 1721227177, {}, 'chrome_spare_cap'],
    ['taillight_30', 164, 238, 4073911014, {}, 'trim_shell_spare'],
    ['trim_17', 131, 187, 686549952, { taillight_rear_marker: [170, 187] }, 'taillight_freelander'],
    ['trim_1', 464, 471, 372569668, { trim_rear_marker_reverse: [346, 353, 420, 428] }],
    ['trim_16', 136, 100, 1247875964, { trim_rear_marker_surround: [66, 100] }],
  ],
  // Focus: two complete lower inserts, 467 mm below the main lenses.
  fordfocusstmkiii: [['taillight_59', 108, 82, 1921587133, {}, 'taillight_rear_marker']],
  // Scudo. The sole tagged mesh is a cargo liner extending 1.32 m into
  // the van. The red stacks flank the rear doors, above the bumper.
  cmu000462: [
    ['taillight_63', 70, 79, 3034681258, {}, 'trim_shell_scudo_liner'],
    ['trim_17', 68, 64, 2253198226, {}, 'taillight_scudo'],
    ['trim_34', 6, 2, 3895835998, {}, 'taillight_scudo_return'],
  ],
  // MP4-12C. The two lower housings and their chrome edges share the
  // same outline. A separate 20 mm central light has a glass cover and
  // its own backing, between the diffuser ribs. Keep upper side markers.
  cmu000691: [
    ['taillight_42', 16, 20, 4121221620, {}, 'chrome_plate_lenses'],
    ['taillight_43', 24, 20, 2523403790, {}, 'taillight_rear_marker'],
    ['chrome_44', 48, 68, 3276033197, {}, 'chrome_rear_marker_surround'],
    ['taillight_82', 6, 2, 3895835998, {}, 'taillight_rear_marker_centre'],
    ['glass_80', 178, 284, 3770057143, { glass_rear_marker_centre: [272, 280] }],
    ['trim_83', 8, 6, 4026350925, {}, 'trim_rear_marker_centre'],
  ],
  // Emira source material 9 (aiStandardSurface11) emits red. Its 1,568
  // outer and 448 inner loop faces both landed in neutral trim. Material
  // 22 is the two transparent covers, material 15 a dark lambert1 insert
  // on just one flank, 63 mm below the lowest red emitter.
  lotemira: [
    ['taillight_25', 69, 56, 3387682269, {}, 'trim_shell_emira_insert'],
    ['trim_11', 1016, 2016, 2282061464, {}, 'taillight_emira'],
    ['glass_40', 2522, 4828, 4133791909, {}, 'glass_tail_cover'],
  ],
  // Ferrari F40: the four 93 mm pipes are 1,440 faces in a shared
  // node with a smaller fitting in the engine bay. All five nodes making
  // up the four rear lenses (y >= 583 mm) are already classified correctly.
  ferf40: [
    ['taillight_6', 1091, 1910, 343354686, {}, 'metal_f40_transaxle'],
    ['taillight_10', 84, 80, 3519875093, {}, 'exhaust_f40_inserts'],
    ['taillight_11', 2006, 1510, 1745251326, { exhaust_f40_pipes: [70, 1510] }, 'metal_f40_mount'],
  ],
  // The Polonez boot interior spans 868 mm fore-aft and wraps the rear
  // arches. The two separate pairs of outer lens sections remain untouched.
  fsopolonezmr93: [['taillight_12', 125, 124, 2228460767, {}, 'trim_shell_polonez_liner']],
  // The Volvo's paired liners and two small underfloor inserts share
  // material slots with the upper lens banks. Retain all five upper meshes.
  vol480: [
    ['taillight_2', 2122, 2658, 1783437325, { trim_shell_480_rear_wells: [4, 134] }],
    ['taillight_7', 786, 896, 408185398, { trim_shell_480_inserts: [414, 894] }],
  ],
  // Kombi: the original classifier selected the floor and wheel wells.
  // The red outer lenses and inset backings sit on a different material.
  volkkombit2: [
    ['taillight_24', 120, 102, 741851998, {}, 'trim_shell_kombi_floor'],
    ['trim_28', 284, 400, 3340923748, {}, 'taillight_kombi'],
  ],
  // Juniper: a full-width undertray below the rear bumper, paired low red
  // reflectors with separate bright inserts, and the high light bar. The
  // chrome remainder includes lettering on the tailgate, never a marker.
  scjuniper: [
    [
      'taillight_9',
      17324,
      32500,
      1161253599,
      {
        trim_shell_juniper_floor: [31707, 32491],
        taillight_rear_marker: [31593, 31707, 32491, 32493],
      },
    ],
    ['chrome_10', 1190, 2244, 2891421241, { chrome_rear_marker_inserts: [2118, 2234] }],
  ],
  // Freelander. The carrier projects 210 mm past the bumper. The vertical
  // upper lamps and high stop light share paint with two low red strips.
  cmu000847: [
    ['taillight_28', 48, 70, 1721227177, {}, 'chrome_spare_cap'],
    ['taillight_38', 164, 237, 304172785, {}, 'trim_shell_spare'],
    ['trim_22', 130, 186, 751622467, { taillight_rear_marker: [169, 185] }, 'taillight_freelander'],
    ['trim_11', 277, 294, 1858756618, { trim_rear_marker_reverse: [150, 157, 287, 294] }],
    [
      'trim_7',
      639,
      1035,
      2966234914,
      { trim_shell_rear_marker_surround: [955, 957, 975, 977, 995, 1027] },
    ],
  ],
  // H2. Keep the spare and rear wheel wells intact. The true main pair is
  // 982–1099 mm high, with separate reverse lights beneath it.
  cmu000556: [
    ['taillight_19', 807, 1101, 3741433162, {}, 'trim_shell_spare_h2'],
    ['trim_35', 36, 48, 3366665294, {}, 'taillight_h2'],
    ['trim_70', 16, 12, 4152746427, {}, 'taillight_rear_marker'],
    ['trim_48', 192, 204, 2854820566, { chrome_rear_marker_surround: [26, 51, 53, 78] }],
  ],
  // The tiny C-pillar inserts are sewn to the cabin liner. The red stop
  // strips are in trim_28 together with the two bumper reflectors.
  cmu000817: [
    ['taillight_49', 8, 4, 3410041801, {}, 'trim_shell_c_pillars'],
    ['taillight_35', 42, 40, 1884142625, {}, 'exhaust_mazda'],
    [
      'trim_28',
      166,
      232,
      1749908016,
      { taillight_rear_marker: [0, 9, 92, 101, 226, 227, 231, 232] },
      'taillight_mazda',
    ],
  ],
  // The M5 has three red layers per lamp. In the same slot are a high
  // stop bar, the two 31 mm bumper strips and red belt latches in the cab.
  cmu000806: [
    ['taillight_39', 64, 72, 1299797237, {}, 'exhaust_m5'],
    [
      'trim_77',
      350,
      390,
      852473789,
      { taillight_rear_marker: [0, 24], taillight_m5_bands: [24, 380] },
    ],
  ],
  cmu001053: [
    ['trim_37', 47, 76, 3421651810, {}, 'taillight_qashqai_stop'],
    ['taillight_11', 169, 211, 741459285, { exhaust_qashqai: [13, 109] }, 'trim_shell_undertray'],
    ['taillight_36', 641, 952, 2874621433, { taillight_rear_marker: [704, 880, 936, 948] }],
  ],
  cmu000694: [['taillight_19', 232, 314, 2416169869, { brake_108_rear: [0, 254] }]],
  cmu000808: [
    ['taillight_1', 308, 352, 724756862, { exhaust_insignia: [0, 116, 162, 258] }],
    ['trim_28', 24, 20, 282372969, {}, 'taillight_insignia_inserts'],
  ],
  // CLS: the centre bar and its backing are independent of both tip pairs.
  cmu000814: [
    [
      'taillight_8',
      1316,
      1421,
      1358837292,
      { exhaust_cls: [12, 977, 1419, 1421], taillight_rear_marker_core: [1405, 1419] },
    ],
    ['taillight_24', 605, 906, 754163326, { taillight_rear_marker: [682, 751, 903, 904] }],
  ],
  // Z4: both red reflector inserts include separate transparent covers.
  cmu000667: [
    ['trim_146', 46, 40, 2498432007, { taillight_rear_marker: [10, 40] }, 'taillight_z4_stop'],
    ['trim_150', 24, 24, 3412259761, {}, 'taillight_z4_stop_housing'],
    ['glass_162', 318, 466, 1266320957, { glass_rear_marker: [366, 464] }],
    ['taillight_148', 152, 179, 279193011, { trim_shell_undertray: [101, 103] }],
    ['taillight_144', 682, 998, 2651117671, { chrome_plate_lenses: [992, 996] }],
  ],
  // Fusion. Three circular sensor discs at 632–657 mm are in the painted
  // bumper. The large continuous trunk liner remains with the body.
  cmu001134: fusionRoles('trim_10', 'taillight_2'),
  cmu001044: fusionRoles('trim_17', 'taillight_9'),
  // Volt: both low red layers leave together. The opening in trim_26
  // is continuous with the shell. Two downward plate lights stay in place.
  cmu001085: [
    [
      'trim_23',
      147,
      150,
      3576419436,
      { taillight_rear_marker_inner: [0, 4, 90, 150] },
      'taillight_volt_l',
    ],
    ['trim_24', 109, 105, 2476779489, {}, 'taillight_volt_r'],
    [
      'taillight_13',
      592,
      480,
      1081842964,
      {
        trim_shell_lower_valance: [0, 10, 174, 192],
        taillight_rear_marker: [192, 196, 454, 476],
        chrome_plate_lenses: [476, 480],
      },
    ],
  ],
};

export function bindRearRoles(body: Group, id: string) {
  if (!Object.hasOwn(roles, id)) return false;
  const parts = roles[id];
  if (
    !splitReviewedParts(
      body,
      parts.map(([name, n, f, pin, groups]) => [name, n, f, pin, groups]),
    )
  )
    return false;
  for (const [name, , , , groups, next] of parts) {
    const node = body.getObjectByName(name)!;
    node.userData.original = name;
    for (const label of Object.keys(groups)) body.getObjectByName(label)!.userData.original = name;
    if (next) node.name = next;
  }
  return true;
}

// Only the detached light strips, their fitted bezels and bumper-specific
// fittings follow a bumper swap. Never remove a piece on a partial match.
export function detachRearHardware(body: Group, id: string) {
  if (!Object.hasOwn(roles, id)) return 0;
  const items = [];
  for (const [name, , total, , groups, next] of roles[id]) {
    for (const role of [...Object.keys(groups), next]) {
      if (!role?.includes('_rear_marker')) continue;
      const mesh = body.getObjectByName(role);
      if (!(mesh instanceof Mesh) || mesh.userData.original !== name) return 0;
      // Source signatures were validated before splitting. A missing or
      // edited fitting on a clone must leave the rest of that assembly intact.
      const ranges = groups[role];
      let faces = 0;
      if (ranges) for (let i = 0; i < ranges.length; i += 2) faces += ranges[i + 1] - ranges[i];
      else faces = total; // Standalone part, e.g. the H2's reflector pair.
      if (mesh.geometry.index?.count !== faces * 3) return 0;
      items.push(mesh);
    }
  }
  let count = 0;
  for (const mesh of items) {
    count += mesh.geometry.index!.count / 3;
    mesh.removeFromParent();
  }
  return count;
}
