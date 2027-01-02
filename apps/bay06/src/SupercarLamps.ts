import { Mesh, type Group } from 'three';
import {
  removeReviewedParts,
  splitReviewedParts,
  type Partition,
  type Cut,
} from './FactorySpoiler';
import type { Car } from './model';

// Some converted names matched "lamb" in Lamborghini or Lambert. Restore
// the distinct source finishes before picking, editing or measuring lamps.
// Each split is by decoded triangle order and keeps the original vertices.
type Review = {
  parts?: Partition[];
  roles: [string, number, string][];
};
// Each of the Exige's 44 bezel segments has two white triangles (0 and
// 8), nine dark side faces, and its final rear face packed at 15442+.
const segments = [
  [12521, 10],
  [12641, 11],
  [12770, 11],
  [12901, 11],
  [13030, 1],
].flatMap(([start, count]) => Array.from({ length: count }, (_, i) => start + i * 11));
const reviews: Record<string, Review> = {
  // The Exige's original headlights_lightLeft and headlights_lightRight
  // nodes each contain two circular projector assemblies. The rig's colour
  // segmentation sent their barrels and part of each white centre to paint,
  // while labelling 501 grey front and tyre-guard faces as emitters.
  lotuexigesport420: {
    parts: [
      ['headlight_9', 1045, 513, 4234060501, { body_exige_nose: [0, 12, 24, 513] }],
      [
        'body_8',
        33206,
        16572,
        3272502371,
        {
          headlight_exige_centres: [
            12631,
            12641,
            12762,
            12770,
            12891,
            12901,
            13022,
            13030,
            ...segments.flatMap((i) => [i, i + 1, i + 8, i + 9]),
          ],
          headlight_liner_exige: [
            ...segments.flatMap((i) => [i + 1, i + 8, i + 9, i + 11]),
            15442,
            15486,
          ],
        },
      ],
    ],
    roles: [],
  },
  // The Kombi's Lambert material covers the floor and wheel wells. The
  // emitted yellow Blinn material contains two main lights and two signals.
  volkkombit2: {
    roles: [
      ['headlight_23', 68, 'trim_shell_kombi_front_floor'],
      ['trim_27', 568, 'headlight_kombi'],
    ],
  },
  lamhuracn: {
    // lambert16SG packs the projector pairs and light bars alongside the
    // inner wheel wells, engine and lettering. lambert11SG is grille mesh.
    parts: [
      [
        'headlight_0',
        1903,
        2573,
        3193117380,
        {
          trim_shell_huracan_wells: [2524, 2557],
          headlight_cover_huracan: [0, 12],
        },
      ],
      [
        'taillight_1',
        20044,
        28190,
        3608544122,
        {
          taillight_huracan: [27022, 27204, 28141, 28150],
        },
      ],
    ],
    roles: [
      ['taillight_1', 20044, 'trim_shell_huracan_engine'],
      ['headlight_20', 665, 'badge_huracan'],
      ['headlight_21', 19892, 'trim_shell_huracan_intake'],
      ['taillight_22', 22847, 'trim_shell_huracan_outlet'],
    ],
  },
  lammiura: {
    // Chrome, Misc and Grill span both ends. Lights includes the two
    // 48-face upper rounds plus two lower 160-face auxiliary lamps.
    parts: [
      [
        'headlight_10',
        418,
        416,
        2468816108,
        { headlight_fog_miura_round: [0, 159, 206, 365, 413, 414, 415, 416] },
      ],
    ],
    roles: [
      ['headlight_1', 397, 'chrome_miura'],
      ['headlight_7', 2528, 'trim_shell_miura_front'],
      ['taillight_8', 674, 'trim_shell_miura_rear'],
      ['headlight_12', 296, 'headlight_fog_miura'],
      ['headlight_13', 36, 'trim_shell_miura_intake'],
      ['taillight_14', 119, 'trim_shell_miura_outlet'],
      ['taillight_22', 4, 'chrome_miura_wordmark'],
      ['taillight_23', 4, 'chrome_miura_script'],
      ['headlight_24', 4, 'chrome_miura_badge'],
    ],
  },
  lamsestoelemento: {
    // Red wire_135006006 contains 96 Y-lens faces and the rear script.
    // The front optical group shares its material with three intake panels.
    parts: [
      ['taillight_22', 2318, 4344, 743652735, { chrome_sesto_script: [94, 4342] }],
      [
        'headlight_9',
        11373,
        20049,
        4131727627,
        {
          trim_shell_sesto_intake: [3752, 3842, 20039, 20041],
          headlight_cover_sesto: [3354, 3752, 19649, 20021, 20041, 20043],
        },
      ],
    ],
    roles: [
      ['taillight_8', 506, 'trim_shell_sesto_badge_mount'],
      ['taillight_11', 6341, 'trim_shell_sesto_rear'],
      ['taillight_23', 1835, 'metal_sesto_mechanical'],
      ['headlight_20', 332, 'trim_shell_sesto_nose'],
      ['headlight_25', 138, 'accent_sesto_hood'],
    ],
  },
  lambegoistastandard: {
    // Preserve both pairs of white emitters (27) and red rear blades
    // (29). Material 20Mtl forms the round black pod and the floor.
    parts: [
      [
        'headlight_9',
        1160,
        1086,
        3657284807,
        {
          headlight_liner_egoista: [699, 1049, 1081, 1083],
        },
      ],
    ],
    roles: [
      ['headlight_9', 1160, 'trim_shell_egoista_floor'],
      ['headlight_20', 299, 'trim_shell_egoista_side'],
      ['taillight_10', 1146, 'trim_shell_egoista_deck'],
      ['taillight_21', 949, 'trim_shell_egoista_frame'],
      ['taillight_23', 5531, 'accent_egoista_rear'],
      ['taillight_25', 224, 'trim_shell_egoista_arch'],
      ['taillight_28', 35, 'chrome_egoista_badge'],
    ],
  },
  lamveneno: {
    // The outer veneno2 holders are fixed black supports. The optical
    // stack remains replaceable, including the bar and directional LEDs.
    roles: [
      ['taillight_18', 1900, 'chrome_veneno_script'],
      ['headlight_32', 710, 'trim_shell_veneno_support'],
      ['headlight_56', 5992, 'headlight_liner_veneno'],
      ['headlight_57', 3001, 'headlight_cover_veneno_bar'],
      ['headlight_59', 2288, 'headlight_reflector_veneno'],
      ['headlight_60', 770, 'headlight_cover_veneno_projector'],
      ['headlight_64', 881, 'headlight_cover_veneno'],
      ['taillight_65', 1213, 'glass_tail_cover'],
      ['taillight_67', 3261, 'trim_shell_veneno_carbon'],
      ['taillight_68', 432, 'trim_shell_veneno_bracket'],
    ],
  },
};

export function bindSupercarLamps(body: Group, id: string) {
  if (!Object.hasOwn(reviews, id)) return;
  const { parts, roles } = reviews[id];
  const changes = [];
  for (const [key, points, role] of roles) {
    const mesh = body.getObjectByName(key);
    if (!(mesh instanceof Mesh) || mesh.geometry.attributes.position?.count !== points) return;
    changes.push({ mesh, role });
  }
  if (parts && !splitReviewedParts(body, parts)) return;
  for (const { mesh, role } of changes) {
    mesh.userData.original = mesh.name;
    mesh.name = role;
    // Two source accents are cut by the rig's longitudinal boundary.
    // Reuse the other half's original material instead of tinting it.
    const donor =
      role === 'accent_egoista_rear' ? 'trim_24' : role === 'accent_sesto_hood' ? 'trim_26' : null;
    if (donor) {
      const target = body.getObjectByName(donor);
      if (target instanceof Mesh) mesh.material = target.material;
    }
  }
}

// The Diablo has two low driving lights and two inset round lamps, all on
// the removable apron. Their closed-back housings share Body_02_MAT with
// fixed trim. Leave the full upper indicators and wing repeaters in place.
const diablo: Cut[] = [
  ['headlight_14', 1569, 2224, 950215613, [636, 1082, 2152, 2216, 2218, 2220]],
  ['body_5', 50153, 72531, 532886508, [16135, 16458]],
];
// The two 39 mm white_headlight_glass fog lenses and their plastic rings
// sit at y=0.187–0.241. The other glass at y=0.336 and above stays fixed.
const zonda: Cut[] = [
  ['headlight_25', 5351, 8505, 2720157125, [4199, 4270, 8407, 8495, 8499, 8500]],
  [
    'trim_33',
    30624,
    53584,
    884407106,
    [1616, 1621, 1813, 1819, 7436, 7796, 19165, 19546, 53557, 53558, 53579, 53580],
  ],
];
export function removeSupercarMarkers(body: Group, car: Pick<Car, 'model' | 'frontBumper'>) {
  if (car.frontBumper === 'Stock') return 0;
  if (car.model === 'lamdiablosv') {
    // The seam-preserving import isolates these sockets before reduction.
    if (body.getObjectByName('trim_sv_lower'))
      return removeReviewedParts(body, [
        diablo[0],
        ['trim_sv_lower', 860, 832, 2757294569, [0, 832]],
      ]);
    return removeReviewedParts(body, diablo);
  }
  if (car.model === 'paganizondac12') return removeReviewedParts(body, zonda);
  return 0;
}
