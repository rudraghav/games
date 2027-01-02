import { surveyedHardware, surveyedBars } from './SurveyedHardware';
import { Mesh, type Group } from 'three';
import { type Cut, removeReviewedParts, splitReviewedParts } from './FactorySpoiler';
import type { Car } from './model';
import { separateStudyHardware, changeStudyBumpers } from './StudyHardware';
import { bindFrontMarkers, removeFrontMarkers } from './FrontMarkers';
import { bindRearRoles } from './RearMarkers';
import { removeDiabloReflectors } from './DiabloBumper';
import { bindSupercarLamps, removeSupercarMarkers } from './SupercarLamps';
import { bindYarisLens } from './YarisLights';
import { frontLensNode } from './Reflector';

// Some converters assign the most reflective surface to the lamp role.
// The actual lenses are separately identifiable by mesh, vertex count and
// vehicle. Keep the low auxiliary lights available for tint and fog work.
const detachedFogs: Partial<Record<string, string>> = {
  r107sl: 'headlight_fog_sl',
  c162vette: 'headlight_fog',
  porterbox: 'headlight_fog',
  dmimini: 'headlight_fog_mini',
  dmiv40: 'headlight_fog_v40',
  dmitalon: 'headlight_fog_talon',
  dmia2: 'headlight_fog_a2',
  dmils430: 'headlight_fog_ls430',
  dmi131: 'headlight_fog_131',
  dmifx45: 'headlight_fog_fx45',
  dmiarnage: 'headlight_fog_arnage',
  dmixlr: 'headlight_fog_xlr',
  dmivectra: 'headlight_fog_vectra',
};
const optics: Record<string, [string, number, string][]> = {
  fiapanda: [
    ['trim_17', 24, 'taillight_lower'],
    ['trim_18', 26, 'indicator_rear'],
    ['trim_19', 32, 'taillight_upper'],
    ['trim_20', 46, 'headlight_lenses'],
    ['trim_21', 14, 'indicator_front'],
    ['trim_94', 160, 'indicator_side'],
  ],
  honds2000standard: [
    ['trim_3', 14, 'headlight_s2000'],
    ['trim_1', 16, 'taillight_s2000'],
  ],
  dmi131: [['headlight_reverse', 52, 'taillight_reverse_131']],
  dmiescort: [['headlight_reverse', 16, 'taillight_reverse_escort']],
  dmixlr: [['headlight_reverse', 28, 'taillight_reverse_xlr']],
  dmi360: [['headlight_reverse', 96, 'taillight_reverse_360']],
  dmivectra: [['headlight_reverse', 764, 'taillight_reverse_vectra']],
  dmils430: [['headlight_reverse', 22, 'taillight_reverse_ls430']],
  dmi280: [['headlight_reverse', 54, 'taillight_reverse_280']],
  dmifx45: [['headlight_reverse', 74, 'taillight_reverse_fx45']],
  dmiarnage: [['headlight_plate', 80, 'taillight_reverse_arnage']],
  dmifairmont: [['headlight_reverse', 10, 'taillight_reverse_fairmont']],
  dmismart: [['headlight_reverse', 244, 'taillight_reverse_smart']],
  dmi355: [['headlight_reverse', 56, 'taillight_reverse_355']],
  dmioctavia: [['headlight_reverse', 42, 'taillight_reverse_octavia']],
  dmiizh: [['headlight_reverse', 232, 'taillight_reverse_izh']],
  dmis800: [['headlight_reverse', 96, 'taillight_reverse_s800']],
  dminevada: [['headlight_reverse', 50, 'taillight_reverse_nevada']],
  dmia2: [['headlight_reverse', 36, 'taillight_reverse_a2']],
  dmiprobe: [['headlight_reverse', 8, 'taillight_reverse_probe']],
  dmilebaron: [['headlight_reverse', 16, 'taillight_reverse_lebaron']],
  dmi928: [['headlight_reverse', 54, 'taillight_reverse_928']],
  dmitorino: [['headlight_reverse', 12, 'taillight_reverse_torino']],
  dmimatador: [['headlight_reverse', 28, 'taillight_reverse_matador']],
  dmi3000gt: [['headlight_reverse', 16, 'taillight_reverse_3000gt']],
  cmu000959: [['headlight_3', 8, 'taillight_reverse_f600']],
  'toyogt-onets020': [['glass_8', 92, 'headlight_cover_ts020']],
  hyuix35: [
    ['glass_87', 202, 'headlight_cover_ix_l'],
    ['glass_88', 197, 'headlight_cover_ix_r'],
  ],
  cmu000207: [
    ['trim_14', 64, 'headlight_prior'],
    ['headlight_17', 52, 'headlight_fog_prior'],
  ],
  cmu000529: [
    ['trim_41', 24, 'headlight_s10'],
    ['headlight_0', 4, 'trim_undertray_s10'],
  ],
  cmu000492: [
    ['trim_1', 454, 'headlight_wira'],
    ['headlight_126', 5, 'trim_wira'],
    ['headlight_140', 68, 'headlight_fog_wira'],
  ],
  cmu000780: [
    ['trim_9', 366, 'taillight_911'],
    ['taillight_11', 284, 'trim_911_lower'],
  ],
  // Clear outer covers were previously treated as cabin glass. Keep their
  // transparent stock shader but use the actual cover for replacement fit.
  nisaltima: [['glass_27', 240, 'glass_tail_cover']],
  cmu000750: [['glass_53', 168, 'glass_tail_cover']],
  cmu000580: [['trim_38', 245, 'headlight_transit']],
};

// Align picking, stock materials and lens replacement before the first clone.
export function bindLensRoles(body: Group, id: string) {
  // On the Panda the slats, five centre bars, sill covers, mirrors and
  // plate lettering are independent assemblies under numbered trim names.
  if (
    id === 'fiapanda' &&
    splitReviewedParts(body, [
      ['trim_0', 868, 1716, 103510389, {}],
      ['trim_1', 16, 24, 353586255, {}],
      ['trim_62', 160, 60, 691891683, {}],
      ['trim_86', 1250, 640, 1996037159, {}],
      ['trim_87', 16, 28, 4188726540, {}],
      ['trim_88', 16, 28, 4188726540, {}],
      ['trim_89', 16, 28, 4188726540, {}],
      ['trim_90', 16, 28, 4188726540, {}],
      ['trim_91', 16, 28, 4188726540, {}],
      ['trim_95', 868, 1716, 103510389, {}],
      ['trim_96', 16, 24, 353586255, {}],
      ['trim_102', 171, 264, 2293423699, {}],
    ])
  ) {
    const roles = {
      trim_0: 'trim_rearletters',
      trim_1: 'trim_rearplate',
      trim_62: 'trim_sill_pair',
      trim_86: 'grill_panda',
      trim_95: 'trim_frontletters',
      trim_96: 'trim_frontplate',
      trim_102: 'trim_wingmirror_panda',
    };
    for (const [before, after] of Object.entries(roles)) body.getObjectByName(before)!.name = after;
    for (let i = 0; i < 5; i++)
      body.getObjectByName('trim_' + (87 + i))!.name = 'chrome_panda_' + i;
  }
  // The K5 has a single grey fascia. Its five crossbars share triangles
  // with the painted frame. The round glass, bezels and tail lenses are
  // complete nodes. Only recast the assembly when all sources match.
  if (
    id === 'cheblazerk5' &&
    splitReviewedParts(body, [
      [
        'trim_48',
        559,
        471,
        1247272236,
        {
          chrome_grille: [
            204, 205, 234, 235, 237, 239, 245, 250, 254, 255, 257, 259, 265, 270, 274, 275, 277,
            279, 285, 290, 294, 295, 297, 299, 306, 311, 315, 317, 319, 321, 353, 356,
          ],
        },
      ],
      ['trim_49', 368, 280, 2928593133, {}],
      ['trim_50', 964, 1920, 1711276013, {}],
      ['trim_18', 24, 12, 80104531, {}],
      ['trim_19', 24, 12, 80104531, {}],
      ['trim_33', 408, 236, 1938567777, {}],
      ['trim_34', 408, 236, 908831845, {}],
      ['trim_26', 20, 10, 1430600856, {}],
      ['trim_27', 40, 20, 2309725663, {}],
    ])
  ) {
    const roles = {
      trim_48: 'body_front_frame',
      trim_49: 'chrome_light_surround',
      trim_50: 'headlight_lenses',
      trim_18: 'taillight_left',
      trim_19: 'taillight_right',
      trim_33: 'mirror_left',
      trim_34: 'mirror_right',
      trim_26: 'trim_rearplate',
      trim_27: 'body_boot_blazer',
    };
    for (const [before, after] of Object.entries(roles)) body.getObjectByName(before)!.name = after;
  }
  // Separate eight rail sections from the Kia's painted shell. The original
  // four outer cover skins on the GT conceal two complete reflector assemblies.
  // The convertible shares one chrome mesh across the windscreen, badges,
  // bumpers and front overriders. Split both ends while the indices are
  // still original so changing one end cannot invalidate the other.
  if (id === 'must68cvt')
    splitReviewedParts(body, [
      [
        'chrome_17',
        62691,
        61534,
        1398114598,
        {
          chrome_front: [14936, 21078, 26333, 47194, 61510, 61513, 61520, 61522],
          chrome_rear: [6363, 10714, 61524, 61525],
        },
      ],
      [
        'trim_20',
        11430,
        19324,
        164982952,
        {
          trim_frontplate: [0, 4351, 19323, 19324],
          trim_rearplate: [4351, 11070, 19322, 19323],
        },
      ],
      ['headlight_21', 16014, 26240, 222596272, { headlight_fog: [0, 3712] }],
      ['taillight_22', 14890, 9276, 827873504, { taillight_reverse: [60, 8762, 9274, 9276] }],
    ]);
  const profile = surveyedHardware(id);
  if (profile?.corner) {
    const corners = body.getObjectByName('headlight_reverse');
    if (corners instanceof Mesh && corners.geometry.attributes.position.count === profile.corner)
      corners.name = 'indicator_corner';
  }
  if (profile?.reverseSplit && splitReviewedParts(body, [profile.reverseSplit]))
    body.getObjectByName('headlight_reverse')!.name = 'indicator_corner';
  if (profile?.fog) splitReviewedParts(body, [profile.fog]);
  // On this SL the three full-width slats are labelled as lamps.
  // The real rectangular pair shares the high beam trim material.
  if (
    id === 'r107sl' &&
    splitReviewedParts(body, [
      ['headlight_fog', 204, 210, 2981652916, {}],
      ['trim_headlights', 1162, 1376, 2413944692, { headlight_fog_sl: [202, 270] }],
    ])
  )
    body.getObjectByName('headlight_fog')!.name = 'trim_lower_slats';
  if (id === 'dmind' && splitReviewedParts(body, [['headlight_plate', 40, 60, 3156755754, {}]]))
    body.getObjectByName('headlight_plate')!.name = 'trim_plate_lights';
  // The charge gauge on the left front fender is not a headlamp.
  if (
    id === 'dmiipace' &&
    splitReviewedParts(body, [
      ['headlight_white', 196, 252, 2431066834, { headlight_fog_strip: [170, 242] }],
    ])
  )
    body.getObjectByName('headlight_white')!.name = 'chrome_charge_gauge';
  // The Allroad's side markers and reverse lenses use a single clear
  // material. The bulbs beneath are mixed with the front fog lights.
  if (
    id === 'dmiallroad' &&
    splitReviewedParts(body, [
      ['headlight_reverse', 200, 328, 3759878422, { taillight_reverse_allroad: [0, 10, 164, 174] }],
      [
        'headlight_bulbs',
        868,
        1680,
        1161376478,
        {
          taillight_bulbs_allroad: [0, 714, 1674, 1680],
          headlight_fog_bulbs_allroad: [714, 952, 1672, 1674],
          trim_sidebulbs_allroad: [1428, 1668],
        },
      ],
      ['headlight_lenses', 3634, 6690, 2586364297, { headlight_fog_allroad: [6226, 6652] }],
    ])
  )
    body.getObjectByName('headlight_reverse')!.name = 'trim_markers_allroad';
  if (id === 'dmimini')
    splitReviewedParts(body, [
      ['headlight_lenses', 504, 736, 2576383511, { headlight_fog_mini: [656, 728] }],
    ]);
  if (
    id === 'dmiv40' &&
    splitReviewedParts(body, [
      ['headlight_reverse', 40, 38, 922696661, { taillight_reverse_v40: [22, 38] }],
      ['headlight_lenses', 3630, 6840, 2544045787, { headlight_fog_v40: [34, 56] }],
    ])
  )
    body.getObjectByName('headlight_reverse')!.name = 'trim_rooflamp_v40';
  if (id === 'dmi131')
    splitReviewedParts(body, [
      ['headlight_lenses', 758, 1360, 3134793507, { headlight_fog_131: [1056, 1360] }],
    ]);
  if (id === 'dmils430')
    splitReviewedParts(body, [
      ['headlight_lenses', 642, 1054, 1212547743, { headlight_fog_ls430: [788, 886] }],
    ]);
  if (id === 'dmifx45')
    splitReviewedParts(body, [
      ['headlight_lenses', 1242, 2004, 1332440012, { headlight_fog_fx45: [0, 108] }],
    ]);
  if (id === 'dmiarnage')
    splitReviewedParts(body, [
      [
        'headlight_lenses',
        2746,
        5296,
        1889159899,
        { headlight_fog_arnage: [0, 501, 860, 1219, 5291, 5292, 5293, 5296] },
      ],
    ]);
  if (id === 'dmixlr')
    splitReviewedParts(body, [
      ['headlight_lenses', 2030, 3140, 3935242717, { headlight_fog_xlr: [2426, 3138] }],
    ]);
  if (id === 'dmivectra')
    splitReviewedParts(body, [
      ['headlight_lenses', 1446, 2218, 703440254, { headlight_fog_vectra: [1936, 2218] }],
    ]);
  if (id === 'dmia2')
    splitReviewedParts(body, [
      ['headlight_lenses', 560, 872, 3763786762, { headlight_fog_a2: [0, 12, 432, 444] }],
    ]);
  if (id === 'dmitalon')
    splitReviewedParts(body, [
      [
        'headlight_lenses',
        150,
        166,
        3643909267,
        { taillight_reverse_talon: [154, 162], headlight_fog_talon: [0, 14, 77, 91] },
      ],
    ]);
  if (id === 'km420')
    splitReviewedParts(body, [
      ['body_main', 20619, 16482, 3324224150, { trim_lamp_cages: [8994, 9282, 9666, 9954] }],
    ]);
  if (id === 'fer599gto')
    splitReviewedParts(body, [
      ['headlight_7', 2730, 4900, 1045949857, { headlight_cover_599: [0, 1830, 4898, 4900] }],
    ]);
  if (id === 'mustang05gt')
    splitReviewedParts(body, [
      ['headlight_19', 2078, 1782, 3518276388, { headlight_cover_gt: [1587, 1633, 1683, 1729] }],
    ]);
  // Keep the plated rim of the six recesses separate from the red lens
  // material. It must not illuminate when the lights turn on.
  if (id === 'mach1')
    splitReviewedParts(body, [
      [
        'taillight_15',
        2000,
        3136,
        1774783479,
        { taillight_surround_mach: [510, 1656, 2424, 2806, 3126, 3134] },
      ],
    ]);
  // F30. The windshield, lower fog lenses and both outer headlight
  // shells use one glass material. Separate only the two upper covers.
  if (id === 'cmu000802')
    splitReviewedParts(body, [
      [
        'glass_13',
        1242,
        2096,
        335690872,
        { headlight_cover_f30: [171, 837, 1215, 1881, 2089, 2091, 2093, 2095] },
      ],
    ]);
  if (id === 'toyaris10') bindYarisLens(body);
  if (id === 'audr8lmsgt3')
    splitReviewedParts(body, [['glass_3', 442, 440, 1640414747, { glass_tail_cover: [154, 208] }]]);
  if (id === 'toyogt86standard')
    splitReviewedParts(body, [
      [
        'glass_1',
        7238,
        13112,
        3243435856,
        { glass_tail_cover: [8179, 8378, 10793, 10992, 13058, 13059, 13070, 13071] },
      ],
    ]);
  // The Alfa shares a clear material between the windscreen, two
  // round lenses and the shaped polycarbonate covers in the front wings.
  if (id === 'alftipo33tt12')
    splitReviewedParts(body, [
      [
        'trim_13',
        1155,
        1628,
        309443174,
        {
          headlight_cover_tipo_lens: [0, 884, 1624, 1628],
          headlight_cover_tipo_screen: [1329, 1623],
        },
      ],
    ]);
  bindRearRoles(body, id);
  bindSupercarLamps(body, id);
  separateStudyHardware(body, id);
  bindFrontMarkers(body, id);
  const rename: [string, number, string][] | undefined = profile?.reverse
    ? [['headlight_reverse', profile.reverse, 'taillight_reverse']]
    : Object.hasOwn(optics, id)
      ? optics[id]
      : undefined;
  if (rename) {
    const set = rename.map(([from, count, to]) => ({
      mesh: body.getObjectByName(from),
      from,
      count,
      to,
    }));
    if (
      set.every(
        ({ mesh, count }) =>
          mesh instanceof Mesh && mesh.geometry.attributes.position.count === count,
      )
    )
      for (const { mesh, from, to } of set) {
        mesh!.userData.original = from;
        mesh!.name = to;
      }
  }
  const name = frontLensNode(id);
  if (!name) return;
  const lens = body.getObjectByName(name);
  const bar = body.getObjectByName('headlight_11');
  if (!lens || !bar) return;
  lens.userData.original = lens.name;
  bar.userData.original = bar.name;
  lens.name = 'headlight_' + lens.name;
  bar.name = 'trim_' + bar.name;
}

// The two low indicators travel with the pressed bumper. They share
// headlight_2 with the fixed main lenses, 109 mm higher up the nose.
const lower: Cut[] = [
  ['headlight_2', 1984, 3048, 554797735, [1003, 1522, 2523, 3043, 3045, 3046]],
  ['trim_10', 960, 1504, 3722437074, [439, 750, 1189, 1501, 1502, 1503]],
];
// Lower reflectors share the same red material as the continuous 930
// lens. Keep only the strip when replacing the two rubber overriders.
const rear: Cut[] = [
  [
    'taillight_9',
    3046,
    4655,
    3828004916,
    [0, 46, 733, 778, 1466, 1803, 2530, 2544, 4476, 4641, 4650, 4651, 4652, 4653],
  ],
];
// Each end is a single change. On these cars the chrome and rubber
// are separate from the body and extend past a normal fascia cut.
const originalBars: Partial<Record<string, [Cut[], Cut[]]>> = {
  cheblazerk5: [
    [['trim_47', 82, 44, 1975698034, [0, 44]]],
    [['trim_20', 40, 20, 2309725663, [0, 20]]],
  ],
  must68cvt: [
    [
      ['chrome_front', 22881, 27008, 2537995165, [0, 27008]],
      ['headlight_fog', 3718, 3712, 434268537, [0, 3712]],
    ],
    [
      ['chrome_rear', 2244, 4352, 3003456794, [0, 4352]],
      ['taillight_reverse', 14520, 8704, 3452940539, [0, 8704]],
    ],
  ],
  peu206h: [
    [
      ['trim_front', 657, 816, 650430077, [0, 816]],
      ['headlight_fog', 84, 78, 1406087776, [0, 78]],
    ],
    [['trim_rear', 243, 306, 350103980, [0, 306]]],
  ],
  c10step66: [
    [['chrome_bumper', 141, 224, 4278375052, [0, 224]]],
    [['chrome_rear', 233, 352, 774538153, [0, 352]]],
  ],
  dmi93: [
    [
      ['headlight_lenses', 942, 1710, 2465706608, [1682, 1710]],
      ['headlight_fog', 80, 124, 1667731489, [0, 124]],
    ],
    [],
  ],
  dmi325i: [
    [
      ['trim_front', 453, 726, 40307848, [0, 726]],
      ['headlight_lenses', 496, 756, 4256467572, [0, 88]],
      ['headlight_fog', 119, 160, 527881545, [0, 160]],
    ],
    [],
  ],
  mercw202: [
    [
      ['trim_front', 809, 1456, 1597526078, [0, 1456]],
      ['chrome_front', 666, 1188, 4195163389, [0, 1188]],
    ],
    [
      ['trim_rear', 1766, 3236, 2525376482, [0, 3236]],
      ['chrome_rear', 497, 880, 2567522042, [0, 880]],
    ],
  ],
  mercw123: [
    [['trim_front', 3603, 5548, 3167771602, [0, 5548]]],
    [['trim_rear', 3103, 4864, 2840130548, [0, 4864]]],
  ],
  mustang19gt: [
    [
      ['trim_vents', 18178, 30176, 3702176559, [0, 30176]],
      [
        'headlight_lenses',
        39680,
        19200,
        2040188729,
        [0, 8631, 9590, 18221, 19181, 19190, 19191, 19200],
      ],
      [
        'headlight_reflector_mustang',
        4352,
        7408,
        3239360589,
        [0, 90, 120, 210, 240, 2928, 3824, 6512],
      ],
    ],
    [
      ['trim_diffuser', 705, 1184, 2670738163, [0, 1184]],
      ['trim_carbon', 18146, 28272, 369152795, [0, 6878, 28270, 28272]],
    ],
  ],
  dmismx: [
    [['trim_front', 353, 462, 2765679678, [0, 462]]],
    [['trim_rear', 342, 348, 1090208856, [0, 348]]],
  ],
  capri3: [
    [['trim_front', 5880, 7602, 1810231385, [0, 7602]]],
    [['trim_rear', 6550, 8348, 188551556, [0, 8348]]],
  ],
  fi500f: [
    [['chrome_front', 445, 400, 1434614058, [0, 400]]],
    [['chrome_rear', 447, 400, 2365999338, [0, 400]]],
  ],
  // TR4 driving lamps bolt to the valance. The two black inserts labelled
  // plate in the import sit inside its rear bumper overriders.
  tr4: [
    [
      ['trim_front', 108, 68, 539388287, [0, 68]],
      ['chrome_front', 327, 320, 3309596918, [0, 320]],
    ],
    [
      ['trim_plate', 12, 8, 4271342352, [0, 8]],
      ['chrome_rear', 1308, 1496, 3049159621, [0, 1496]],
    ],
  ],
  dmifx4: [
    [['chrome_front', 691, 1125, 3448968149, [0, 1125]]],
    [['chrome_rear', 496, 832, 1976247270, [0, 832]]],
  ],
  dmim20: [
    [['chrome_front', 363, 636, 4181883303, [0, 636]]],
    [['chrome_rear', 332, 562, 543287973, [0, 562]]],
  ],
  dmiescort: [
    [
      ['chrome_front', 37, 38, 2749046853, [0, 38]],
      ['trim_front', 138, 214, 3348227353, [0, 214]],
    ],
    [
      ['chrome_rear', 37, 38, 3202203049, [0, 38]],
      ['trim_rear', 138, 208, 1865907973, [0, 208]],
    ],
  ],
  dkwmonza: [
    [
      ['chrome_front', 506, 704, 3752562682, [0, 704]],
      ['trim_front', 236, 128, 334927863, [0, 128]],
    ],
    [
      ['chrome_rear', 338, 512, 1410919082, [0, 512]],
      ['trim_rear', 182, 128, 2065403935, [0, 128]],
    ],
  ],
  dmitorino: [
    [
      ['chrome_front', 150, 244, 3408016795, [0, 244]],
      ['trim_front', 50, 48, 2633037496, [0, 48]],
    ],
    [
      ['chrome_rear', 108, 174, 2953064799, [0, 174]],
      ['trim_rear', 34, 32, 1159122174, [0, 32]],
    ],
  ],
  dmilebaron: [
    [
      ['chrome_front', 55, 62, 1627880839, [0, 62]],
      ['trim_front', 136, 195, 4059003199, [0, 195]],
    ],
    [
      ['chrome_rear', 206, 304, 876433568, [0, 304]],
      ['trim_rear', 141, 160, 3990523530, [0, 160]],
    ],
  ],
  dmijetta: [
    [['trim_front', 98, 168, 1388233034, [0, 168]]],
    [['trim_rear', 107, 170, 74051793, [0, 170]]],
  ],
};

export function removeBumperLamps(
  body: Group,
  car: Pick<Car, 'model' | 'frontBumper' | 'rearBumper'> &
    Partial<Pick<Car, 'splitter' | 'roofScoop'>>,
) {
  // Both are complete source nodes. The stock roof is continuous below
  // the raised inlet. Detach the lip when either the lip or valance changes.
  if (car.model === 'dmimcf1') {
    const scoop =
      car.roofScoop && car.roofScoop !== 'Stock'
        ? removeReviewedParts(body, [['body_scoop', 657, 960, 2586241012, [0, 960]]])
        : 0;
    const lip =
      car.splitter || car.frontBumper !== 'Stock'
        ? removeReviewedParts(body, [['body_splitter', 306, 516, 3956278197, [0, 516]]])
        : 0;
    return scoop + lip;
  }
  if (car.model === 'dmiallroad' && car.frontBumper !== 'Stock') {
    const fog = body.getObjectByName('headlight_fog_allroad');
    const bulbs = body.getObjectByName('headlight_fog_bulbs_allroad');
    if (fog instanceof Mesh && bulbs instanceof Mesh) {
      fog.removeFromParent();
      bulbs.removeFromParent();
      return (fog.geometry.index.count + bulbs.geometry.index.count) / 3;
    }
  }
  const bars = originalBars[car.model] ?? surveyedBars(car.model);
  let removed = 0;
  if (bars) {
    const front = car.frontBumper === 'Stock' ? 0 : removeReviewedParts(body, bars[0]);
    const rear = car.rearBumper === 'Stock' ? 0 : removeReviewedParts(body, bars[1]);
    removed = front + rear;
  }
  // The low pair sits in the Talon's removable front fascia. The parking
  // lights on the corners and reverse lamps on the tail stay on the car.
  const fog = surveyedHardware(car.model)?.fog ? 'headlight_fog' : detachedFogs[car.model];
  if (fog && car.frontBumper !== 'Stock') {
    const pair = body.getObjectByName(fog);
    if (pair instanceof Mesh) {
      pair.removeFromParent();
      if (car.model === 'r107sl') {
        const grille = body.getObjectByName('trim_lower_slats');
        if (grille instanceof Mesh) {
          grille.removeFromParent();
          removed += grille.geometry.index.count / 3;
        }
      }
      return removed + pair.geometry.index.count / 3;
    }
  }
  if (bars) return removed;
  changeStudyBumpers(body, car);
  removeFrontMarkers(body, car);
  removeSupercarMarkers(body, car);
  if (car.model === 'lamdiablosv' && car.rearBumper !== 'Stock')
    return removeDiabloReflectors(body, car);
  if (car.model === 'p930' && car.rearBumper !== 'Stock') return removeReviewedParts(body, rear);
  return car.model === 'mazchantez' && car.frontBumper !== 'Stock'
    ? removeReviewedParts(body, lower)
    : 0;
}
