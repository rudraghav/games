import type { Group } from 'three';
import {
  type Cut,
  type Partition,
  removeReviewedParts,
  splitReviewedParts,
} from './FactorySpoiler';
import type { Car } from './model';

// Complete, paired islands in the detachable front apron. These are
// decoded face intervals, including attached bezels, chrome and backing.
// The OEM lamps that stay on the body can share all of these materials.
const hardware: Record<string, Cut[]> = {
  // Disconnected fog pairs carried by each factory bumper. Keep both
  // main beams and the upper turn signals on the stationary chassis.
  dmitahoe: [['headlight_lenses', 468, 768, 3822114499, [0, 44]]],
  maznb05: [['headlight_2', 13916, 13948, 981739737, [0, 2562, 13946, 13948]]],
  dmind: [['headlight_led', 152, 188, 2232362054, [0, 188]]],
  fordfusion2: [['headlight_20', 5143, 7654, 968152698, [2052, 2296, 7642, 7646]]],
  renlogan04: [['headlight_22', 1094, 1298, 2276877551, [782, 798]]],
  tatapunch: [['headlight_21', 1451, 1536, 3912173756, [914, 1116, 1529, 1531]]],
  toyzenix: [['headlight_21', 1121, 1843, 1061072097, [0, 211, 1841, 1843]]],
  honcity6: [['headlight_17', 3864, 7600, 1402638642, [3502, 5322, 7578, 7584]]],
  // Creta fog units share a material with the bright lower valance
  // strips. Both sets leave with the apron, below the split headlamps.
  hyucreta: [
    [
      'headlight_21',
      11557,
      11014,
      1845891261,
      [605, 914, 1087, 1184, 1228, 1284, 10541, 10952, 11003, 11007],
    ],
  ],
  chechevelle: [['headlight_3', 700, 1208, 4121815021, [0, 64]]],
  kofabiaii: [['headlight_5', 270, 362, 561192559, [132, 178]]],
  toyist: [['headlight_4', 360, 560, 3850770495, [266, 360, 556, 558]]],
  cmu000244: [['headlight_29', 750, 1362, 2871010349, [0, 95, 1261, 1359, 1361, 1362]]],
  cmu000794: [
    ['headlight_4', 4741, 6793, 2173173140, [4539, 4729, 6736, 6746, 6770, 6772]],
    ['headlight_9', 82, 98, 1151034384, [0, 24]],
    ['headlight_18', 512, 836, 3312135037, [0, 418]],
    ['headlight_29', 607, 844, 312777751, [36, 82]],
  ],
  // Volt. Lower corner lenses, their two inserts and seven small vanes per side.
  cmu001085: [
    ['headlight_12', 412, 486, 427844791, [122, 200, 358, 484]],
    ['body_20', 4104, 5395, 3954099208, [1408, 1844]],
  ],
  // Cayenne. The secondary covers stop 314 mm below the main pair.
  cmu000867: [['headlight_29', 184, 264, 231658061, [0, 14, 132, 146]]],
  // Genesis. Low triangular units and their paired surrounds and louvres.
  cmu001130: [
    ['headlight_15', 34, 30, 3981119558, [0, 30]],
    ['headlight_16', 68, 68, 1618971497, [0, 68]],
    ['headlight_18', 834, 1406, 879656183, [1258, 1277, 1345, 1399, 1401, 1402]],
    ['trim_53', 190, 234, 1026702919, [16, 117, 133, 234]],
    ['trim_54', 80, 72, 2022126665, [0, 16, 56, 72]],
    ['body_55', 3273, 4698, 3765028572, [135, 274, 2843, 2863, 2881, 2937, 4601, 4685, 4696, 4697]],
  ],
  // Altima. Two 72 mm round fog lamps with their rings, reflectors and bulbs.
  cmu001153: [
    ['headlight_19', 428, 832, 330970812, [334, 413, 747, 827, 829, 830]],
    ['trim_9', 3702, 6299, 816772519, [3994, 4472, 6264, 6266]],
    ['trim_20', 1547, 2785, 3339041997, [2055, 2319]],
    ['trim_21', 352, 602, 2219502844, [0, 61, 299, 360]],
  ],
  // Murano. Paired fog pods end at 572 mm above ground.
  cmu000871: [
    ['headlight_41', 64, 120, 441257682, [0, 120]],
    ['trim_12', 839, 1417, 3841375808, [0, 88, 679, 767, 1410, 1412, 1415, 1417]],
    ['trim_15', 2630, 4748, 2749869467, [1388, 1528, 4101, 4241]],
  ],
  // BRZ. Remove both fog cans and the strips directly over them, leaving the side markers.
  cmu000671: [
    ['headlight_31', 382, 606, 4240133188, [566, 602]],
    ['headlight_36', 50, 64, 663373936, [0, 64]],
    ['trim_15', 266, 312, 4197652741, [20, 36]],
    ['trim_21', 3280, 5065, 428324330, [2367, 2837, 2863, 2945]],
    ['trim_37', 198, 236, 3084113607, [134, 234]],
    ['chrome_38', 204, 296, 2799892114, [0, 296]],
    ['chrome_39', 352, 490, 2919874089, [472, 490]],
  ],
  // 2500. Only the lower chrome bar moves with the bumper.
  cmu000420: [['chrome_2500_apron', 116, 150, 3273222793, [0, 150]]],
  tra601: [['chrome_601_apron', 460, 452, 2543269719, [0, 452]]],
  linccontinentalmarkiii: [['chrome_1', 8090, 14708, 2898084401, [4354, 8853, 14697, 14702]]],
  fordcountrysquirestandard: [
    ['chrome_squire_apron', 28, 16, 942106698, [0, 16]],
    ['trim_10', 480, 232, 491209470, [68, 70, 127, 129]],
  ],
  oxioniq5: [
    ['trim_shell_ioniq_indicators', 204, 90, 2870861907, [0, 90]],
    ['trim_8', 1266, 903, 607205273, [264, 436, 699, 871]],
  ],
  cmu000609: [
    ['chrome_f350_apron', 130, 188, 2325848860, [0, 188]],
    ['trim_11', 1667, 1611, 2490127133, [499, 527]],
  ],
  cmu000144: [
    ['chrome_deville_apron', 620, 637, 1589113451, [0, 637]],
    ['headlight_marker_deville', 48, 68, 1606572810, [0, 68]],
    ['trim_14', 2008, 2009, 3063740114, [1491, 1952]],
    ['trim_31', 149, 142, 2619437533, [7, 23]],
    ['trim_46', 523, 784, 1138018640, [36, 156, 652, 772]],
    ['trim_56', 32, 26, 2226968184, [0, 10, 16, 26]],
    ['trim_59', 4, 2, 1733757166, [0, 2]],
  ],
  cmu001134: [
    ['headlight_8', 216, 238, 3254271363, [0, 40]],
    ['glass_fusion_apron', 134, 194, 147391305, [0, 194]],
    ['trim_4', 2021, 3159, 4009288119, [40, 894]],
    ['trim_12', 26, 22, 1656107180, [0, 22]],
  ],
  cmu001044: [
    ['headlight_15', 216, 238, 3254271363, [0, 40]],
    ['glass_fusion_apron', 134, 194, 147391305, [0, 194]],
    ['trim_11', 2021, 3159, 4009288119, [40, 894]],
    ['trim_19', 26, 22, 1656107180, [0, 22]],
    ['trim_5', 989, 1034, 1648042024, [232, 284]],
  ],
  cmu001163: [
    ['headlight_12', 42, 34, 1426927603, [4, 34]],
    ['trim_5', 1640, 1736, 3767048650, [170, 318, 1732, 1734]],
  ],
  cmu001165: [
    ['headlight_17', 516, 1008, 268006981, [668, 1004]],
    ['trim_16', 849, 1176, 1709621046, [1079, 1175]],
    ['trim_18', 122, 216, 4090062141, [0, 216]],
    ['trim_41', 444, 720, 1669029385, [476, 716]],
    ['trim_43', 874, 1664, 3644018834, [0, 1664]],
    ['trim_44', 3290, 6139, 285889452, [302, 951, 3650, 4300]],
  ],
  cmu000050: [['headlight_4', 24, 20, 49617165, [0, 20]]],
  cmu000713: [
    ['headlight_9', 944, 1682, 2031854923, [0, 1682]],
    ['glass_20', 1009, 1552, 1509811699, [1035, 1157, 1549, 1551]],
    ['trim_24', 496, 894, 871843553, [0, 894]],
  ],
  cmu000666: [
    ['chrome_m6_apron', 446, 711, 4014596121, [0, 711]],
    ['headlight_fog_mazda6', 132, 224, 313590665, [0, 224]],
    ['trim_7', 1843, 3010, 3851005911, [0, 773, 2274, 3006, 3009, 3010]],
  ],
  // Porsche 911
  p930: [
    [
      'headlight_11',
      1568,
      2604,
      1777803454,
      [0, 423, 838, 1230, 1645, 2068, 2464, 2596, 2600, 2601, 2603, 2604],
    ],
    ['headlight_24', 548, 976, 699612413, [0, 144]],
    ['trim_0', 55626, 81092, 827302194, [76423, 79657, 81034, 81040]],
    [
      'chrome_13',
      9051,
      12189,
      2868020747,
      [858, 1016, 4696, 4984, 9595, 9913, 12170, 12172, 12181, 12183],
    ],
    ['trim_20', 4130, 4926, 2759665960, [4797, 4873]],
  ],
  // BMW 3 Series
  bmw3seriese30: [
    ['headlight_29', 96, 144, 1086251078, [0, 144]],
    ['headlight_30', 2014, 3092, 1936589555, [3020, 3088]],
    ['headlight_31', 132, 60, 1878696101, [0, 60]],
    ['headlight_32', 30, 32, 4147498609, [0, 32]],
  ],
  // Renault 5
  ren5turbo: [
    ['headlight_13', 432, 196, 4179518889, [0, 196]],
    ['trim_0', 710, 312, 2796049169, [86, 114, 240, 268]],
  ],
  // Toyota Crown
  toycrownsuperdeluxe: [['headlight_18', 20, 16, 417816305, [0, 16]]],
  // BMW 5 Series
  bmw5seriese34: [['headlight_2', 8, 4, 2778130937, [0, 4]]],
  // Saab 9-5
  'saa9-5': [
    ['headlight_34', 2829, 4665, 2417390306, [0, 510, 4663, 4665]],
    ['headlight_37', 2050, 2992, 2927688782, [0, 638, 2990, 2992]],
  ],
  // Volvo 480
  vol480: [
    ['headlight_9', 1228, 1748, 3562071818, [0, 110]],
    ['trim_1', 7096, 6783, 2878696693, [3309, 3385]],
  ],
  // Ferrari F40
  ferf40: [['headlight_25', 14548, 7126, 3467072957, [0, 7126]]],
  // Pontiac Firebird
  ponfirebirdtransam: [
    ['headlight_32', 1024, 1888, 1029107055, [0, 415, 943, 1358, 1886, 1888]],
    [
      'chrome_29',
      26782,
      37993,
      1059760206,
      [
        882, 4034, 7497, 10424, 37201, 37354, 37569, 37695, 37904, 37940, 37986, 37988, 37991,
        37993,
      ],
    ],
    ['trim_33', 1408, 2656, 1055522887, [0, 830, 2654, 2656]],
  ],
  // Porsche 718
  por718rs60spyder: [
    ['headlight_15', 678, 566, 1811510120, [0, 56, 112, 254, 564, 566]],
    ['headlight_18', 492, 724, 719306644, [146, 430, 718, 722]],
  ],
  // BMW M5
  bmwm5e34: [
    ['headlight_62', 148, 100, 2387122925, [0, 100]],
    ['trim_56', 3944, 3512, 1069675752, [3162, 3174, 3244, 3256]],
  ],
  // Chevrolet Biscayne
  chevbiscayneclassic: [['headlight_3', 104, 36, 3284879329, [0, 4]]],
  // Peugeot 605
  cmu000435: [
    ['headlight_17', 174, 226, 1247599144, [84, 112, 196, 224]],
    ['glass_2', 154, 154, 2150227554, [36, 44, 142, 150]],
  ],
  // Citroen Xsara
  cmu000439: [
    ['headlight_4', 178, 260, 3328688339, [0, 37, 130, 167]],
    ['trim_6', 26, 22, 965379532, [0, 22]],
  ],
  // Mazda Premacy
  cmu000450: [
    ['headlight_37', 88, 90, 844812869, [0, 60, 88, 90]],
    ['headlight_38', 162, 235, 2674871701, [0, 22]],
    ['trim_1', 970, 1419, 1764958871, [0, 220]],
  ],
  // Ford Focus
  fordfocusstmkiii: [
    ['headlight_43', 332, 214, 3796278267, [0, 54, 101, 155, 202, 214]],
    ['trim_30', 720, 462, 45583519, [37, 132, 264, 359]],
    ['trim_53', 34, 32, 3872033093, [0, 32]],
  ],
  // BMW M3
  bmwm3e30: [
    ['headlight_29', 2014, 3092, 447893443, [0, 66, 3090, 3092]],
    ['headlight_48', 96, 144, 1086251078, [0, 144]],
    ['headlight_49', 132, 60, 1878696101, [0, 60]],
    ['headlight_50', 30, 32, 4147498609, [0, 32]],
  ],
  // FSO Polonez
  fsopolonezmr93: [['headlight_18', 8, 4, 2778130937, [0, 4]]],
  // Nissan Juke
  cmu000103: [
    ['headlight_0', 162, 231, 3876712152, [0, 70, 230, 231]],
    ['headlight_17', 24, 20, 3457921314, [0, 20]],
  ],
  // Tesla Model S
  cmu000710: [
    ['headlight_75', 187, 294, 1197102577, [268, 292]],
    ['trim_6', 302, 434, 1525112730, [401, 433]],
    ['trim_20', 1087, 1269, 1515650328, [627, 639, 862, 896, 1087, 1091]],
    [
      'chrome_53',
      2589,
      4016,
      2401989637,
      [1181, 1287, 1415, 1540, 1759, 1864, 2695, 2820, 4012, 4013],
    ],
  ],
  // Chevrolet Spark
  cmu000792: [
    ['headlight_30', 38, 36, 3252987603, [0, 36]],
    ['chrome_7', 815, 935, 1658161469, [406, 550]],
    ['trim_36', 936, 1132, 4087881345, [0, 72]],
  ],
  // Nissan Maxima
  cmu001146: [
    ['headlight_14', 372, 720, 976138204, [0, 238, 718, 720]],
    ['trim_10', 820, 1406, 1256927365, [1196, 1404]],
    ['trim_11', 260, 452, 1561567583, [0, 126, 450, 452]],
  ],
  // Subaru Impreza
  cmu000577: [
    ['headlight_3', 446, 684, 717116037, [84, 684]],
    ['headlight_4', 2814, 5118, 3405930766, [612, 5116]],
    ['trim_44', 598, 614, 2903198928, [474, 614]],
  ],
  // Kia Optima
  cmu000743: [
    ['headlight_56', 260, 412, 2553249541, [0, 193, 410, 412]],
    ['chrome_38', 1490, 2373, 3118507196, [871, 1273, 2363, 2364]],
  ],
  // Volkswagen Beetle
  cmu000787: [
    ['headlight_29', 530, 926, 2183851569, [0, 24]],
    ['glass_20', 497, 742, 1620611700, [32, 103, 207, 278, 740, 742]],
  ],
  // Peugeot 108
  cmu000694: [
    ['headlight_3', 144, 176, 3606599939, [69, 107]],
    ['trim_7', 2710, 3761, 150995910, [778, 866, 1350, 1438]],
  ],
  // Nissan GT-R continuous lower brightwork, spanning 1.818 m.
  'nisgt-rnismo': [['headlight_16', 135, 176, 3836765119, [0, 176]]],
  // Lancia Delta
  deltahfevo2: [
    [
      'headlight_13',
      5426,
      6072,
      917378184,
      [160, 344, 504, 688, 1852, 2228, 4532, 4908, 6054, 6056, 6066, 6068],
    ],
    ['headlight_17', 1698, 2920, 106631968, [0, 120]],
    ['headlight_19', 1536, 2680, 1046900401, [0, 120]],
    [
      'trim_10',
      29750,
      35524,
      1627337361,
      [
        8264, 8523, 9606, 9865, 22117, 22818, 26662, 27363, 35416, 35421, 35434, 35439, 35486,
        35487, 35493, 35494,
      ],
    ],
  ],
  // Toyota RAV4
  cmu000865: [
    ['headlight_33', 124, 240, 2217257083, [0, 240]],
    ['trim_34', 468, 748, 1890516508, [209, 329]],
    ['trim_37', 264, 468, 917118732, [194, 274]],
  ],
};

// Primary covers and non-luminous hardware that need distinct roles
// before either optical measurements or shared material assignment.
type Fixture = { parts: Partition[]; rest: Record<string, string> };
const roles: Record<string, Fixture> = {
  // The Argo shares one reflective material across fog lamps, mirror
  // repeaters, main covers and the badge in the middle of the grille.
  fiargohgt: {
    parts: [
      [
        'headlight_19',
        1827,
        1807,
        692981332,
        {
          headlight_fog_argo: [308, 420, 640, 731, 1800, 1802, 1806, 1807],
          chrome_grille_crest: [1368, 1562, 1794, 1795],
          indicator_mirror: [0, 6, 1111, 1116, 1133, 1151, 1780, 1792],
        },
      ],
    ],
    rest: {},
  },
  // The Crown Victoria's broad plated bumpers were exported with the lamps.
  // The narrow reverse strip is all that stays on the rear lamp assembly.
  cmu000136: {
    parts: [
      ['headlight_8', 280, 344, 2250821237, {}],
      ['taillight_9', 168, 182, 2984340126, { body_rear_bumper: [36, 182] }],
    ],
    rest: { headlight_8: 'body_front_bumper', taillight_9: 'taillight_reverse_taxi' },
  },
  cmu000851: {
    parts: [['headlight_26', 137, 142, 55598714, { chrome_bumper_harrier: [48, 58, 82, 142] }]],
    rest: { headlight_26: 'chrome_grille_harrier' },
  },
  cmu000549: {
    parts: [
      ['headlight_52', 44, 44, 2612669863, {}],
      ['headlight_55', 236, 302, 922928421, { headlight_fog_fuego: [0, 22, 151, 173] }],
    ],
    rest: { headlight_55: 'headlight_fuego' },
  },
  fer550: {
    parts: [
      [
        'headlight_lenses',
        2948,
        5880,
        2056414155,
        { headlight_fog_maranello: [0, 4486, 5878, 5880] },
      ],
    ],
    rest: { headlight_lenses: 'headlight_lenses_maranello' },
  },
  // Genesis. The 168 mm wide centre ornament shares the light material.
  cmu001130: {
    parts: [['headlight_58', 14, 10, 289886902, {}]],
    rest: { headlight_58: 'chrome_genesis_badge' },
  },
  // Murano. Four inner beams and two covers were grouped with rear glass.
  cmu000871: {
    parts: [
      [
        'glass_4',
        334,
        580,
        1094207489,
        { headlight_murano: [0, 236, 576, 580], headlight_cover_murano: [256, 576] },
      ],
    ],
    rest: {},
  },
  // 2500. The chrome surround and a left fender plate were labelled as lights.
  // All four 380 mm lamp panes are packed in with the windscreen.
  cmu000420: {
    parts: [
      [
        'headlight_14',
        307,
        423,
        1251192745,
        { chrome_2500_apron: [0, 32, 36, 42, 171, 214, 315, 384] },
      ],
      ['headlight_18', 14, 12, 3419970784, {}],
      ['glass_7', 82, 78, 883790231, { headlight_cover_2500: [0, 16] }],
    ],
    rest: { headlight_14: 'chrome_2500_grille', headlight_18: 'trim_2500_fender' },
  },
  // Baja. No factory front lenses in the open frame. The labelled triangles sit on the
  // suspension arms and two central braces. Keep them clear of both lamp replacement and
  // bumper clipping.
  subcrosstrekbaja: {
    parts: [['headlight_4', 1283, 1176, 2248646545, { frame_baja_brace: [0, 2] }]],
    rest: { headlight_4: 'suspension_baja' },
  },
  // 601. Two 157 mm circular glass beams above separate rectangular indicators. The former
  // light mesh contains the grille slats and bumper.
  tra601: {
    parts: [
      ['headlight_0', 4208, 3108, 3968537767, { chrome_601_apron: [0, 451, 3107, 3108] }],
      [
        'glass_14',
        610,
        616,
        1330970577,
        { headlight_601: [0, 352], headlight_marker_601: [372, 466, 614, 616] },
      ],
    ],
    rest: { headlight_0: 'chrome_601_grille' },
  },
  // Continental Mark III. The source Bottom panel stops at 304 mm. The LightGlass faces and
  // Light1 bulbs sit behind chrome guards. Remove just the two bars and uprights when
  // replacing the bumper.
  linccontinentalmarkiii: {
    parts: [
      ['headlight_11', 42, 26, 1265598082, {}],
      ['headlight_13', 1762, 3440, 1014231249, {}],
    ],
    rest: { headlight_11: 'trim_shell_lincoln_undertray', headlight_13: 'headlight_cover_lincoln' },
  },
  // Country Squire. Seven faces span the paired 235 mm high rectangular lenses. The same
  // material also runs up the grille and across the bumper.
  fordcountrysquirestandard: {
    parts: [
      [
        'headlight_12',
        57,
        33,
        727421085,
        { chrome_squire_grille: [16, 21, 28, 33], chrome_squire_apron: [7, 16, 21, 28] },
      ],
    ],
    rest: {},
  },
  // IONIQ 5. The black plastic Lamp_Housings node includes rear reflector pockets and lower
  // turn signal carriers. The front amber indicators have 172 triangles per side, separate
  // from door and rear signals.
  oxioniq5: {
    parts: [
      [
        'headlight_liner_49',
        388,
        172,
        3283249373,
        { trim_shell_ioniq_reflectors: [0, 34], trim_shell_ioniq_indicators: [34, 124] },
      ],
    ],
    rest: {},
  },
  // F-350. The 1,840 mm lower plated bumper, upper grille and Ford oval were lit. The two
  // stacked beams per side live outside that grille.
  cmu000609: {
    parts: [
      ['headlight_74', 277, 403, 928240850, { chrome_f350_apron: [215, 403] }],
      ['headlight_91', 48, 70, 3740053448, {}],
      ['trim_85', 60, 60, 1750710754, {}],
      ['trim_86', 108, 113, 1665429218, {}],
    ],
    rest: {
      headlight_74: 'chrome_f350_grille',
      headlight_91: 'chrome_f350_oval',
      trim_85: 'headlight_f350',
      trim_86: 'headlight_cover_f350',
    },
  },
  // DeVille. Keep both corner lamps and the two long upper lenses. The lower yellow
  // markers, plated bumper, plate and lettering move together.
  cmu000144: {
    parts: [
      [
        'headlight_15',
        850,
        923,
        4278970141,
        {
          chrome_deville_flank: [90, 98, 237, 245],
          chrome_deville_apron: [41, 53, 86, 90, 191, 237, 245, 257, 357, 920],
          headlight_marker_deville: [53, 86, 98, 131, 921, 923],
        },
      ],
    ],
    rest: {},
  },
  // Fusion. Shared grille, mouldings and hood trim precede both high reflectors. The lower
  // bulbs have separate windows and black pockets.
  cmu001134: {
    parts: [
      [
        'headlight_1',
        854,
        1412,
        3874551566,
        {
          chrome_fusion_grille: [0, 360],
          trim_fusion_mouldings: [360, 436],
          chrome_fusion_hood: [436, 466],
        },
      ],
      [
        'glass_36',
        609,
        764,
        2060288455,
        { headlight_cover_fusion: [110, 185, 272, 347], glass_fusion_apron: [402, 522, 690, 764] },
      ],
    ],
    rest: {},
  },
  // Second Fusion export. Same lower fittings at a different scale. The single horizontal
  // insert below the bonnet is 20 mm tall.
  cmu001044: {
    parts: [
      [
        'headlight_8',
        854,
        1412,
        3874551566,
        {
          chrome_fusion_grille: [0, 360],
          trim_fusion_mouldings: [360, 436],
          chrome_fusion_hood: [436, 466],
        },
      ],
      [
        'glass_41',
        609,
        764,
        2060288455,
        { headlight_cover_fusion: [110, 185, 272, 347], glass_fusion_apron: [402, 522, 690, 764] },
      ],
      ['headlight_65', 128, 135, 783149460, {}],
    ],
    rest: { headlight_65: 'trim_fusion_insert' },
  },
  // Phaeton. The named pair includes only two small corner strips above the fog lamps.
  // Restore the four 94 mm reflectors behind the upper covers.
  cmu001163: {
    parts: [
      ['trim_19', 2192, 2438, 1218339459, { headlight_phaeton: [64, 224, 316, 476] }],
      ['trim_20', 58, 54, 273997732, {}],
    ],
    rest: { trim_20: 'headlight_cover_phaeton' },
  },
  // Pacifica. Six bulbs share one node. Retain four in the high assemblies and detach the
  // lower pair with their two rings and side markers.
  cmu001165: {
    parts: [['trim_22', 186, 320, 3293769513, {}]],
    rest: { trim_22: 'headlight_cover_pacifica' },
  },
  // X-Type. The four round lamps are packed beside the grille. Keep the separate side
  // markers on the retained front corners.
  cmu000050: {
    parts: [['trim_8', 319, 423, 2949260366, { headlight_xtype: [43, 201, 422, 423] }]],
    rest: {},
  },
  // Mazda3. Both labelled assemblies sit below 449 mm. The upper lamp housings begin at 600
  // mm and wrap around each fender.
  cmu000713: {
    parts: [['trim_30', 598, 1084, 2828412283, {}]],
    rest: { trim_30: 'headlight_mazda3' },
  },
  // Mazda6. The former light node is the centre badge and grille bars. The real paired
  // upper lenses and lower fog lenses share the cabin glass.
  cmu000666: {
    parts: [
      ['headlight_37', 2294, 3589, 3020522339, { chrome_m6_apron: [0, 709, 3587, 3589] }],
      [
        'glass_0',
        1324,
        2143,
        3982198992,
        { headlight_mazda6: [453, 1196], headlight_fog_mazda6: [1196, 1418, 2139, 2141] },
      ],
    ],
    rest: { headlight_37: 'chrome_m6_grille' },
  },
  // Calipers on the Peugeot and matching front wheel centres on
  // the 7 Series were incorrectly lit alongside the headlights.
  cmu000694: {
    parts: [['headlight_18', 172, 290, 1257989336, { brake_108_r: [0, 144, 289, 290] }]],
    rest: { headlight_18: 'brake_108_l' },
  },
  cmu000703: {
    parts: [['headlight_1', 1336, 2090, 1030146933, { chrome_bmw_hubs: [0, 1018] }]],
    rest: {},
  },
  cmu000556: {
    parts: [['headlight_18', 111, 120, 1806107980, { trim_shell_h2_well_l: [0, 60] }]],
    rest: { headlight_18: 'trim_shell_h2_well_r' },
  },
  // The two Audi front mouldings surround the grille and lower
  // radiator openings. Keep the upper surround when swapping aprons.
  cmu000801: {
    parts: [['headlight_77', 352, 514, 3562094386, { trim_shell_rs3_lower: [0, 285, 513, 514] }]],
    rest: { headlight_77: 'trim_shell_rs3_grille' },
  },
  // E34: four 142 mm round lenses are packed into the windows. The bonnet
  // roundel shares a group with the two narrow strips behind the front arch.
  bmwm5e34: {
    parts: [
      [
        'glass_36',
        1208,
        1532,
        3701824474,
        { headlight_e34_pair: [214, 414, 864, 1264, 1282, 1482] },
      ],
      ['headlight_64', 736, 1228, 1446614774, { chrome_e34_roundel: [216, 1010, 1226, 1228] }],
    ],
    rest: { headlight_64: 'trim_e34_side_markers' },
  },
  // Volvo 480: the supposed secondary lamps are curved wheel liners
  // straddling the front tyres, spanning 341 mm vertically.
  vol480: {
    parts: [['headlight_21', 92, 108, 3988959657, { trim_shell_480_well_r: [0, 54] }]],
    rest: { headlight_21: 'trim_shell_480_well_l' },
  },
  // RAV4: outer mouldings over separate inner lenses. The sole labelled
  // pair is actually low in the bumper, 177 mm below the main opening.
  cmu000865: {
    parts: [
      ['trim_38', 160, 243, 4193156100, { headlight_rav4_l: [0, 121] }],
      ['trim_39', 200, 352, 1128716372, { headlight_cover_rav4_l: [0, 177] }],
    ],
    rest: { trim_38: 'headlight_rav4_r', trim_39: 'headlight_cover_rav4_r' },
  },
};

export function bindFrontMarkers(body: Group, id: string) {
  if (!Object.hasOwn(roles, id)) return false;
  const { parts, rest } = roles[id];
  if (!splitReviewedParts(body, parts)) return false;
  for (const [old, name] of Object.entries(rest)) {
    const mesh = body.getObjectByName(old)!;
    mesh.userData.original = old;
    mesh.name = name;
  }
  // Group metadata follows the shared-source clone. A matching name by
  // itself does not establish that the entire source partition passed.
  body.userData.reviewedFrontAssembly = id;
  return true;
}

export function removeFrontMarkers(body: Group, car: Pick<Car, 'model' | 'frontBumper'>) {
  if (car.frontBumper === 'Stock') return 0;
  if (Object.hasOwn(roles, car.model) && body.userData.reviewedFrontAssembly !== car.model)
    return 0;
  const apron =
    car.model === 'fiargohgt'
      ? 'headlight_fog_argo'
      : car.model === 'fer550'
        ? 'headlight_fog_maranello'
        : car.model === 'cmu000549'
          ? 'headlight_fog_fuego'
          : car.model === 'cmu000851'
            ? 'chrome_bumper_harrier'
            : undefined;
  if (apron) {
    const lamp = body.getObjectByName(apron);
    if (!lamp) return 0;
    lamp.removeFromParent();
    if (car.model === 'cmu000549') body.getObjectByName('headlight_52')?.removeFromParent();
    return car.model === 'fiargohgt'
      ? 206
      : car.model === 'fer550'
        ? 4488
        : car.model === 'cmu000549'
          ? 88
          : 70;
  }
  if (car.model === 'cmu000801') {
    const lower = body.getObjectByName('trim_shell_rs3_lower');
    if (!lower) return 0;
    lower.removeFromParent();
    return 286;
  }
  if (!Object.hasOwn(hardware, car.model)) return 0;
  return removeReviewedParts(body, hardware[car.model]);
}
