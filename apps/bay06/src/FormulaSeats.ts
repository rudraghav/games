import type { Cut } from './FactorySpoiler';

// Whole connected islands after welding identical decoded positions.
// Cut ranges are half-open triangle offsets in the unmodified Draco index.
// Dimensions are metres in body space. The post target sits just inside
// both surviving mounts at ±postZ, measured upwards from below the car.
type FormulaSeat = {
  cuts: Cut[];
  // A one-piece shell shares the nose and sidepods with the tub.
  tub?: string;
  afterRearWing?: Cut[];
  paint: string;
  // Existing save slots map to the panels available on each open chassis.
  accents?: {
    Bumpers: string;
    Boot: string;
    Doors: string;
    Bonnet?: string;
    Mirrors?: string;
    Roof?: string;
    rim: string;
  };
  frontTyre: [axle: number, radius: number, halfWidth: number];
  lead: number;
  trailing: number;
  halfSpan: number;
  floor: number;
  height: number;
  postX: number;
  postY: number;
  postZ: number;
};

export const formulaSeats: Partial<Record<string, FormulaSeat>> = {
  rbrb19: {
    tub: 'body_2',
    paint: '#202548',
    accents: { Bumpers: '#202548', Boot: '#202548', Doors: '', rim: '#242632' },
    frontTyre: [-1.472, 0.362, 0.177],
    cuts: [['body_front', 16730, 30597, 2136531495, [0, 30597]]],
    lead: -2.75,
    trailing: -1.933,
    halfSpan: 0.963,
    floor: 0.138,
    height: 0.354,
    postX: -2.36,
    postY: 0.274,
    postZ: 0.05,
  },
  merw14study: {
    tub: 'body_0',
    paint: '#23252c',
    accents: { Bumpers: '#23252c', Boot: '#23252c', Doors: '', rim: '#222429' },
    frontTyre: [-1.477, 0.36, 0.1835],
    cuts: [['body_front', 848, 848, 717743671, [0, 848]]],
    lead: -2.702,
    trailing: -1.902,
    halfSpan: 1.023,
    floor: 0.071,
    height: 0.374,
    postX: -2.36,
    postY: 0.216,
    postZ: 0.05,
  },
  fersf23: {
    tub: 'body_4',
    paint: '#bd181a',
    accents: { Bumpers: '#b41215', Boot: '#b41215', Doors: '', rim: '#202129' },
    frontTyre: [-1.508, 0.334, 0.159],
    cuts: [['body_front', 25375, 37856, 845144192, [0, 37856]]],
    lead: -2.772,
    trailing: -1.954,
    halfSpan: 0.98,
    floor: 0.094,
    height: 0.354,
    postX: -2.36,
    postY: 0.213,
    postZ: 0.05,
  },
  mclmcl60: {
    tub: 'body_2',
    paint: '#f58c21',
    accents: { Bumpers: '#262632', Boot: '#262632', Doors: '', rim: '#23252b' },
    frontTyre: [-1.595, 0.347, 0.165],
    cuts: [['body_front', 67048, 57520, 1423466173, [0, 57520]]],
    lead: -2.746,
    trailing: -1.924,
    halfSpan: 0.946,
    floor: 0.101,
    height: 0.36,
    postX: -2.36,
    postY: 0.158,
    postZ: 0.05,
  },
  lotus97t: {
    tub: 'body_19',
    accents: { Bumpers: '#181921', Boot: '#181921', Doors: '', rim: '#4b5058' },
    paint: '#181921',
    frontTyre: [-1.192, 0.31, 0.145],
    cuts: [
      ['trim_front_c89d37', 128, 120, 548348367, [0, 120]],
      ['body_front', 352, 460, 3632543872, [0, 460]],
    ],
    lead: -2.038,
    trailing: -1.497,
    halfSpan: 0.76,
    floor: 0.034,
    height: 0.184,
    postX: -1.85,
    postY: 0.087,
    postZ: 0.05,
  },
  sauberc34: {
    tub: 'body_12',
    accents: { Bumpers: '#1658be', Boot: '#1658be', Doors: '', rim: '#4b5058' },
    paint: '#1658be',
    frontTyre: [-1.626, 0.319, 0.152],
    cuts: [['body_front', 4656, 4919, 216389427, [0, 4919]]],
    lead: -2.65,
    trailing: -2.119,
    halfSpan: 0.799,
    floor: 0.088,
    height: 0.259,
    postX: -2.42,
    postY: 0.278,
    postZ: 0.05,
  },
  brawnbgp001: {
    tub: 'body_25',
    accents: { Bumpers: '#ecedee', Boot: '#ecedee', Doors: '', rim: '#4b5058' },
    paint: '#ecedee',
    frontTyre: [-1.477, 0.328, 0.171],
    cuts: [
      ['trim_front', 1722, 1619, 1746777634, [0, 1619]],
      ['trim_front_dd341d', 2005, 1977, 2992384591, [0, 1977]],
      ['body_front', 10476, 9928, 1087916163, [0, 9928]],
      ['trim_front_d6e62d', 469, 457, 4133264336, [0, 457]],
    ],
    lead: -2.35,
    trailing: -1.901,
    halfSpan: 0.819,
    floor: 0.124,
    height: 0.191,
    postX: -2.145,
    postY: 0.289,
    postZ: 0.05,
  },
  alpa522: {
    tub: 'body_16',
    accents: { Bumpers: '#1560ba', Boot: '#1560ba', Doors: '', rim: '#4b5058' },
    paint: '#1560ba',
    frontTyre: [-1.379, 0.352, 0.185],
    cuts: [['body_front', 4080, 6556, 3344846109, [0, 6556]]],
    lead: -2.405,
    trailing: -1.754,
    halfSpan: 0.896,
    floor: 0.069,
    height: 0.345,
    postX: -2.19,
    postY: 0.24,
    postZ: 0.05,
  },
  // MP4/4. The complete front assembly lifts clear of the flat 86 mm
  // underside of the nose. Keep the new first plane below the plug.
  mclmp44: {
    accents: {
      Bumpers: '#e84a26',
      Boot: '#e5381d',
      Doors: '#e4381d',
      Mirrors: '#e4391d',
      rim: '#343337',
    },
    paint: '#eeece7',
    frontTyre: [-1.26176, 0.30704, 0.16638],
    cuts: [['body_front', 1319, 1288, 3803129756, [0, 1288]]],
    lead: -2.164,
    trailing: -1.661,
    halfSpan: 0.725,
    floor: 0.03,
    height: 0.17,
    postX: -1.997,
    postY: 0.096,
    postZ: 0.063,
  },
  // The M23 carries the nose plane as one part. The 72 shares its
  // index with the tub. Cap the two openings along the welded root rims.
  mclm23: {
    accents: { Bumpers: '#e74414', Boot: '#e74414', Doors: '#d63112', rim: '#70645c' },
    paint: '#ebe9db',
    frontTyre: [-1.3541, 0.2615, 0.13475],
    cuts: [['body_front', 625, 617, 4209923817, [0, 617]]],
    lead: -2.104,
    trailing: -1.713,
    halfSpan: 0.731,
    floor: 0.086,
    height: 0.19,
    postX: -1.945,
    postY: 0.129,
    postZ: 0.112,
  },
  lot72: {
    accents: {
      Bumpers: '#b38b48',
      Boot: '#24232a',
      Doors: '#3d3330',
      Mirrors: '#dba852',
      Roof: '#262329',
      rim: '#bd9352',
    },
    paint: '#191820',
    frontTyre: [-1.08125, 0.2425, 0.13075],
    cuts: [
      [
        'body_main',
        17034,
        25697,
        4231521737,
        [
          9788, 10832, 10890, 10892, 10893, 10940, 11022, 11073, 11077, 11103, 11121, 11172, 11174,
          11207, 24870, 25094, 25109, 25687,
        ],
        [
          [
            7600, 7601, 7604, 7606, 7608, 7611, 7613, 7615, 7625, 7623, 7621, 7619, 7627, 16624,
            7737, 7735, 7734, 7733, 7732, 7731, 7730, 7729, 7743, 7724, 7721, 7716, 7688, 7689,
            7709, 7760, 7680, 7683, 7782, 16773, 16776, 16778, 7585, 7588, 7590, 7593, 7594, 7583,
            7582, 7580,
          ],
          [
            7430, 7432, 7433, 7435, 7436, 7439, 7440, 7441, 7442, 7443, 7444, 7445, 7447, 16224,
            7551, 1246, 1248, 1250, 1252, 1254, 1256, 1258, 1260, 1263, 1265, 1267, 1269, 1271,
            1273, 1275, 1276, 1279, 1281, 1282, 1285, 1287, 7573, 7498, 7500, 7423, 7424, 7425,
            7426, 7427, 7428, 7429,
          ],
        ],
      ],
    ],
    lead: -1.99,
    trailing: -1.596,
    halfSpan: 0.696,
    floor: 0.082,
    height: 0.185,
    postX: -1.86,
    postY: 0.111,
    postZ: 0.11,
  },
  lote21: {
    accents: {
      Bumpers: '#c0291a',
      Boot: '#bb2818',
      Doors: '#ab7f3a',
      Mirrors: '#de3115',
      rim: '#b48e54',
    },
    paint: '#202025',
    frontTyre: [-1.4421, 0.3421, 0.17745],
    cuts: [
      ['body_front', 1708, 1956, 2537439881, [0, 1956]],
      ['body_braces', 264, 342, 2263855690, [0, 342]],
      ['body_endplates', 3045, 3932, 4074884072, [0, 3932]],
      ['body_vanes', 936, 872, 1481563770, [0, 872]],
    ],
    lead: -2.442,
    trailing: -1.878,
    halfSpan: 0.868,
    floor: 0.081,
    height: 0.267,
    postX: -2.29,
    postY: 0.438,
    postZ: 0.087,
  },
  renr28: {
    accents: {
      Bumpers: '#e66712',
      Boot: '#135888',
      Doors: '#1b739e',
      Mirrors: '#f07b19',
      Roof: '#175683',
      Bonnet: '#f49624',
      rim: '#30323a',
    },
    paint: '#f3f0e8',
    frontTyre: [-1.44265, 0.31185, 0.1606],
    cuts: [['body_front', 3622, 3072, 2228468623, [0, 3072]]],
    lead: -2.38,
    trailing: -1.752,
    halfSpan: 0.78,
    floor: 0.082,
    height: 0.25,
    postX: -2.158,
    postY: 0.195,
    postZ: 0.036,
  },
  // The Lola nose and tail share one Draco index. Remove the two
  // planes, end plates and pylons only, accounting for either tail state.
  lola05study: {
    paint: '#d42922',
    frontTyre: [-1.328331, 0.32725, 0.15939],
    cuts: [
      ['body_0', 43104, 83632, 1051311533, [0, 1405, 24238, 30731, 83619, 83622, 83629, 83632]],
    ],
    afterRearWing: [
      ['body_0', 42312, 82224, 3428819164, [0, 1405, 24238, 30731, 82211, 82214, 82221, 82224]],
    ],
    lead: -2.22,
    trailing: -1.685,
    halfSpan: 0.728,
    floor: 0.091,
    height: 0.306,
    postX: -2.13,
    postY: 0.369,
    postZ: 0.034,
  },
  // AMR23. Both endplates and all wing planes come off with the
  // metal adjusters. The carbon nose remains solid at both supports.
  astonamr23: {
    paint: '#00665b',
    frontTyre: [-1.531218, 0.3616, 0.181],
    cuts: [
      ['body_frontwing', 20740, 41488, 724816465, [0, 41488]],
      ['trim_frontwing', 6288, 12015, 1687543020, [0, 12015]],
    ],
    lead: -2.75679,
    trailing: -1.953,
    halfSpan: 0.9436,
    floor: 0.16722,
    height: 0.37051,
    postX: -2.605,
    postY: 0.269,
    postZ: 0.05,
  },
  // F2001. Three planes and two end plates (760 faces). The front tyres
  // start at X -1.610. The thin inner pylon walls meet Y .1679 / .1687.
  ferf2001f1: {
    paint: '#cc1920',
    frontTyre: [-1.293, 0.318, 0.147],
    cuts: [['body_18', 7810, 8786, 1702408358, [683, 1438, 8780, 8785]]],
    lead: -2.17146,
    trailing: -1.6241,
    halfSpan: 0.76301,
    floor: 0.0868,
    height: 0.23647,
    postX: -2.095,
    postY: 0.17,
    postZ: 0.122,
  },
  // R.S.19. Remove the planes, fences, fasteners, end-plate skins and
  // centre trim together (6,362 faces). The retained posts have an open
  // underside. The inner wall on each side meets the wing at Y .0798.
  renars19f1: {
    paint: '#f9bd0e',
    frontTyre: [-1.601, 0.328, 0.187],
    cuts: [
      [
        'trim_2',
        41171,
        46167,
        2297052972,
        [17763, 19284, 20385, 23199, 46051, 46059, 46064, 46071],
      ],
      ['trim_5', 2801, 2822, 3811012962, [1134, 1865, 1899, 2630, 2788, 2810]],
      ['body_8', 17157, 25133, 1849600760, [810, 1045, 2118, 2353, 25128, 25129, 25131, 25132]],
      ['trim_12', 392, 514, 2441514950, [392, 448]],
    ],
    afterRearWing: [
      ['trim_2', 38841, 43777, 3587946513, [16483, 18004, 18005, 20819, 43671, 43686]],
      ['trim_5', 2765, 2788, 913996597, [1134, 2596, 2754, 2776]],
      ['body_8', 15569, 23247, 3196161466, [0, 470, 23245, 23247]],
      ['trim_12', 392, 514, 2441514950, [392, 448]],
    ],
    lead: -2.75,
    trailing: -2.03052,
    halfSpan: 0.99003,
    floor: 0.04708,
    height: 0.23215,
    postX: -2.538,
    postY: 0.082,
    postZ: 0.143,
  },
  // FW16. The complete wing is one separate node (1,664 faces).
  // The solid nose extends below the main plane. It spans Y .0845–.309
  // at both anchors, crossing the original main plane at Y .163–.198.
  willfw16f1: {
    paint: '#184dba',
    frontTyre: [-1.315, 0.33, 0.163],
    cuts: [['trim_25', 1147, 1664, 710912899, [0, 1664]]],
    lead: -2.22,
    trailing: -1.65635,
    halfSpan: 0.70575,
    floor: 0.12595,
    height: 0.23448,
    postX: -1.965,
    postY: 0.087,
    postZ: 0.048,
  },
  // MCL36. Wing, end plates and metal adjusters (30,132 faces). Retain
  // the nose in trim_0 and the inboard suspension in trim_5. The nose
  // underside sits at Y .1841 / .1855 at these mirrored positions.
  mclamcl36gulf: {
    paint: '#f47411',
    frontTyre: [-1.415, 0.352, 0.201],
    cuts: [
      ['chrome_6', 2384, 2299, 869193382, [10, 651, 661, 1302, 2281, 2299]],
      ['body_17', 27881, 53214, 336043558, [0, 28831, 53213, 53214]],
    ],
    afterRearWing: [
      ['chrome_6', 1728, 1491, 1484481121, [0, 1282, 1473, 1491]],
      ['body_17', 15022, 28832, 2473693931, [0, 28832]],
    ],
    lead: -2.75,
    trailing: -1.83856,
    halfSpan: 0.96796,
    floor: 0.09587,
    height: 0.38052,
    postX: -2.605,
    postY: 0.187,
    postZ: 0.05,
  },
};
