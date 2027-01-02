import * as T from 'three';

// Reviewed connected components of the original Draco meshes, welded by exact
// position. Ranges are half-open triangle offsets, including uprights, end
// plates, trim replicas and attached brake lamps. Never guess from height or
// trim names. Check every mesh in a set before altering the first one.
export type Cut = [
  node: string,
  points: number,
  faces: number,
  topology: number,
  ranges: number[],
  sideLoops?: number[][],
  projection?: 'xy' | 'xz' | 'strip',
];
const cuts: Record<string, Cut[]> = {
  // The 037 already has six painted deck faces beneath its integral lip.
  lancrally037classic: [['body_0', 1528, 812, 2412996387, [206, 208, 233, 243]]],
  // Close the dorsal fin where its tip joined the upper assembly. The
  // painted lower plane and side plates are part of the main body buffer.
  audr18: [
    [
      'body_8',
      21342,
      34414,
      3897632074,
      [3180, 4380],
      [[3350, 3363, 3362, 3361, 3360, 3359, 3357, 3356, 3355, 3354, 3352, 3351]],
      'xz',
    ],
    ['spoiler_9', 72, 120, 3658579641, [0, 120]],
  ],
  // Connected-island survey on the aligned rigs. Include mounting shoes,
  // adjustment hardware, endplates and inserts, not just the main blade.
  mach1: [
    ['body_2', 46264, 64236, 2003481927, [1544, 5358, 64232, 64234]],
    ['spoiler_29', 644, 1280, 3588183742, [0, 1280]],
  ],
  nissilvias15: [['trim_4', 5149, 8097, 4118668537, [0, 8097]]],
  koenregerastandard: [
    ['body_9', 5857, 2956, 1530688109, [270, 453, 2953, 2954]],
    ['trim_28', 4418, 2336, 4272418525, [0, 70, 2334, 2336]],
  ],
  mercmontegoclassic: [
    ['body_24', 12260, 21921, 2004244023, [0, 5309, 21918, 21921]],
    ['trim_40', 14769, 22682, 3106425173, [19431, 20453, 22499, 22501]],
  ],
  mitslancerevolutionix: [
    ['body_0', 2542, 2558, 3525948219, [0, 190, 2556, 2558]],
    ['trim_1', 2374, 2459, 1263777914, [186, 219, 262, 297, 2454, 2455, 2456, 2457]],
  ],
  masegranturismomcstradale: [['body_47', 8016, 10476, 83846115, [0, 635, 10475, 10476]]],
  bugveyron: [['body_0', 42420, 70080, 2594111100, [43661, 44348, 70076, 70077]]],
  toymr2w20: [
    [
      'body_0',
      7136,
      7698,
      4240050246,
      [684, 939, 1753, 2008, 2628, 2632, 3324, 3645, 7684, 7685, 7688, 7689, 7693, 7694],
    ],
  ],
  audr8lmsgt3: [
    ['body_0', 11242, 9732, 3746145122, [657, 689, 2383, 2579, 3418, 3536, 9708, 9709, 9710, 9713]],
  ],
  por911gt3r: [
    [
      'body_9',
      9168,
      8434,
      2779773413,
      [1321, 1561, 2444, 2617, 3879, 4186, 8404, 8407, 8413, 8414],
    ],
  ],
  formustanggt500kr: [['body_0', 219494, 425380, 236058175, [244481, 256484, 425359, 425360]]],
  plymroadrunnerclassic: [['trim_4', 153, 198, 2656095704, [0, 99, 197, 198]]],
  hennvenomgt: [
    ['body_8', 228972, 144803, 4226137671, [25842, 26933, 27975, 29365, 144797, 144799]],
  ],
  paganizondac12: [
    ['body_17', 86715, 166872, 3310833413, [6027, 6411, 128983, 139955, 166855, 166859]],
    ['trim_37', 5122, 8934, 2959127673, [2399, 3028, 8926, 8927]],
  ],
  fer599gto: [['spoiler_14', 4659, 9274, 3129387275, [0, 9274]]],
  mclap1gtr: [
    ['trim_9', 4993, 8013, 230351572, [1449, 1831, 6480, 6592, 8006, 8008]],
    ['spoiler_62', 419, 804, 1827849773, [0, 804]],
  ],
  maz787b: [
    ['trim_11', 11750, 10880, 3437244127, [8714, 9088, 9198, 9327, 10861, 10864, 10874, 10876]],
  ],
  mer190eevolution: [
    ['trim_15', 5664, 6077, 2373554924, [5587, 6067]],
    ['body_16', 34138, 54559, 1129794430, [47753, 54548]],
  ],
  audr8lmp: [
    ['body_8', 22902, 40447, 2242904823, [37275, 37359, 40396, 40400]],
    ['trim_19', 2555, 3713, 346588880, [3570, 3706]],
  ],
  toycelica: [['body_1', 11780, 16683, 2744786078, [2, 98, 4444, 5479, 16680, 16681]]],
  mcla720scoupe: [
    ['spoiler_14', 54, 40, 4133474599, [0, 40]],
    ['spoiler_15', 206, 216, 1849635546, [0, 216]],
    ['spoiler_16', 20, 14, 2198816508, [0, 14]],
    ['spoiler_17', 12, 14, 105057795, [0, 14]],
  ],
  fordgtlemans: [
    ['body_8', 126707, 236616, 624490854, [212742, 234397, 236576, 236585]],
    ['glass_10', 2547, 4633, 1762112404, [4546, 4631]],
  ],
  'nisgtpzx-t': [['trim_28', 80, 68, 1888391925, [0, 68]]],
  audiquattrour: [['body_15', 16653, 22962, 3110790998, [12190, 12289, 22953, 22954]]],
  z240: [['body_8', 22944, 29147, 1810570030, [18188, 18503, 29107, 29108]]],
  chap2h: [['body_wing', 1544, 2308, 481174808, [0, 2308]]],
  renars19f1: [
    [
      'trim_2',
      41171,
      46167,
      2297052972,
      [
        4595, 4962, 10465, 10744, 11585, 11952, 17495, 17497, 17498, 17763, 19285, 20385, 46059,
        46064, 46071, 46073, 46111, 46112, 46114, 46115, 46153, 46154,
      ],
    ],
    ['trim_5', 2801, 2822, 3811012962, [1865, 1899]],
    ['body_8', 17157, 25133, 1849600760, [0, 810, 1045, 2118, 25129, 25131, 25132, 25133]],
    ['trim_19', 16, 8, 803356585, [0, 8]],
    ['spoiler_20', 12, 8, 3438892978, [0, 8]],
    ['trim_21', 204, 212, 2676023983, [0, 212]],
  ],
  mclamcl36gulf: [
    ['trim_5', 35138, 58269, 625782753, [18944, 18990, 22430, 22729, 58255, 58259]],
    ['chrome_6', 2384, 2299, 869193382, [0, 10, 651, 661, 1358, 1957, 1997, 2179, 2274, 2281]],
    ['body_17', 27881, 53214, 336043558, [28831, 53213]],
  ],
  astodb9standard: [['trim_10', 1382, 1760, 3570653080, [0, 1760]]],
  // The R33 shares its uprights with the boot lid. Keep the centre brake
  // light and boot seam, close the two tapered channels along their contours.
  'nisskyliner33gt-r': [
    ['trim_35', 11564, 6362, 275975078, [780, 936, 1469, 2393]],
    ['trim_54', 568, 341, 2488279682, [0, 4, 111, 341]],
    [
      'body_41',
      6941,
      11854,
      3022964261,
      [
        0, 50, 3914, 3968, 4245, 4412, 4930, 4966, 5018, 5036, 5106, 5135, 5199, 5211, 5289, 5312,
        11850, 11851,
      ],
      [
        [
          2928, 3067, 2480, 3142, 2481, 3141, 2653, 3140, 2654, 3139, 3050, 3227, 3051, 3221, 3129,
          3222,
        ],
        [
          3095, 2723, 3178, 2722, 3179, 2618, 3180, 2737, 3181, 2736, 3182, 2735, 3183, 2734, 3102,
          2741,
        ],
      ],
      'strip',
    ],
  ],
  // The RWB blade and endplates sit on two uprights continuous with
  // the engine cover. Close both six-corner openings at its 971 mm lip.
  pors911rwb: [
    [
      'body_2',
      3058,
      1544,
      3205789543,
      [0, 142, 1069, 1081, 1157, 1164, 1171, 1176, 1542, 1544],
      [
        [2240, 2236, 2264, 2258, 2252, 2246],
        [2435, 2442, 2448, 2457, 2475, 2468],
      ],
      'xz',
    ],
    ['trim_6', 427, 230, 4033119874, [22, 134]],
  ],
  // The RX-7's side fasteners and the GT-One's inside endplate faces
  // share material with the rest of the car. Retain the window and tub.
  'mazrx-7imsagto': [
    ['body_26', 15359, 20100, 2386225881, [2677, 3892, 20092, 20093]],
    [
      'glass_11',
      18547,
      18689,
      3882109491,
      [3425, 3607, 3871, 4205, 4480, 4700, 18647, 18651, 18656, 18660],
    ],
  ],
  'toyogt-onets020': [
    ['body_0', 3856, 3322, 273034502, [294, 350]],
    // Aligned mesh after the stationary arch inserts have been separated.
    ['interior_1', 864, 570, 3225608359, [170, 221, 565, 566]],
  ],
  p919: [['trim_16', 366, 448, 3796897610, [0, 448]]],
  // The Veneno's vertical central stop lamp and its lens live inside
  // the wing spine. Leave both tail clusters on the retained rear fascia.
  lamveneno: [
    ['spoiler_25', 2336, 4312, 3472950929, [0, 4312]],
    ['spoiler_26', 1087, 1594, 1336748923, [0, 1594]],
    ['spoiler_27', 2334, 3887, 2481764135, [0, 3887]],
    ['taillight_69', 330, 608, 2942482235, [0, 608]],
    ['glass_70', 810, 1568, 3240160215, [0, 1568]],
    ['trim_71', 9600, 4800, 3526853941, [0, 4800]],
  ],
  bmw320igranturismo: [
    ['spoiler_4', 273, 480, 1163123854, [0, 480]],
    ['spoiler_47', 1162, 2304, 3375582632, [0, 2304]],
  ],
  // Both race cars combine a painted pylon assembly with a second
  // material for the wing surfaces or thin upper edges of the endplates.
  mclmp46f1: [
    ['body_2', 6212, 5745, 2626442190, [1496, 1747, 5732, 5737]],
    ['glass_22', 360, 328, 3596731214, [0, 328]],
  ],
  renar26f1: [
    ['body_0', 613, 341, 3542669891, [60, 87, 317, 341]],
    ['trim_20', 2141, 2826, 2481170565, [24, 40]],
  ],
  // Retained deck or hatch glazing below the removed parts, verified
  // on the full assemblies, including the Gallardo's inset hardware.
  fiatpuntomkii: [['spoiler_22', 89, 98, 4117607091, [0, 98]]],
  honciviceg6: [['spoiler_27', 96, 48, 62481212, [0, 48]]],
  jiotcaspitaclassic: [['spoiler_0', 10, 8, 2637711697, [0, 8]]],
  koeagerars: [
    ['spoiler_26', 228, 332, 2647015666, [0, 332]],
    ['spoiler_27', 1722, 1932, 1217885024, [0, 1932]],
  ],
  lamgallardo: [
    ['spoiler_1', 2008, 3944, 791650304, [0, 3944]],
    ['spoiler_4', 78, 112, 788771052, [0, 112]],
    ['spoiler_5', 8, 6, 3757732479, [0, 6]],
    ['spoiler_20', 786, 1568, 421137986, [0, 1568]],
    ['spoiler_21', 184, 92, 2175918924, [0, 92]],
    ['spoiler_22', 1848, 840, 3928387363, [0, 840]],
  ],
  opelmanta400: [
    ['spoiler_23', 152, 128, 2560945084, [0, 128]],
    ['spoiler_24', 248, 208, 1815833298, [0, 208]],
    ['spoiler_25', 48, 24, 2942300071, [0, 24]],
  ],
  forp69: [['body_wing', 2071, 2173, 4239293371, [0, 2173]]],
  buigsx455: [['spoiler_29', 3440, 6876, 1941899376, [0, 6876]]],
  niskenmeri: [['spoiler_28', 1375, 2688, 2933467661, [0, 2688]]],
  ponfierogt: [['spoiler_39', 3126, 6240, 173769543, [0, 6240]]],
  toymarkii: [['spoiler_5', 220, 336, 2967219749, [0, 336]]],
  lamdiablosv: [['spoiler_sv', 7950, 13440, 2217502265, [0, 13440]]],
  dmiprobe: [['body_wing', 64, 92, 108603158, [0, 92]]],
  cityrs: [['body_wing', 32, 24, 236083228, [0, 24]]],
  capri3: [['body_wing', 2054, 2808, 2861956492, [0, 2808]]],
  chevc7rz06: [['spoiler_30', 7184, 8876, 1082761930, [0, 8876]]],
  paghroadster: [['spoiler_17', 5787, 9333, 163008943, [0, 9333]]],
  senna18: [['body_wing', 14724, 23780, 3756845540, [0, 23780]]],
  fersf90custom: [['spoiler_17', 1563, 1778, 3922144388, [0, 1778]]],
  dmigalaxy: [['body_wing', 737, 1370, 2780923701, [0, 1370]]],
  dmiallroad: [['body_wing', 2498, 4562, 2453732411, [0, 4562]]],
  dmiblitzen: [['body_wing', 1070, 2026, 611146706, [0, 2026]]],
  fordxr386: [['spoiler_24', 825, 1266, 4009535154, [0, 1266]]],
  dmirx8: [['body_wing', 615, 1226, 4057823663, [0, 1226]]],
  dmiv40: [['body_wing', 36, 64, 920111197, [0, 64]]],
  nisversa10: [['spoiler_18', 288, 368, 810137316, [0, 368]]],
  forshelbys550: [['spoiler_49', 2647, 2132, 94963341, [0, 2132]]],
  fiargohgt: [['spoiler_23', 413, 604, 3461902714, [0, 604]]],
  dmisagaris: [
    ['glass_wing', 177, 350, 599041125, [0, 350]],
    ['chrome_brightwork', 388, 632, 2442553505, [160, 280]],
  ],
  maznb05: [['spoiler_13', 1979, 3942, 1094626624, [0, 3942]]],
  dmiipace: [['body_wing', 1806, 3474, 2618456189, [0, 3474]]],
  porcaygt4: [['spoiler_18', 1502, 2306, 2570599906, [0, 2306]]],
  koeone1: [['spoiler_19', 6475, 10556, 1990909676, [0, 10556]]],
  dmimcf1: [['body_wing', 778, 770, 1809603808, [0, 770]]],
  maz6gg: [['body_wing', 270, 292, 3064365698, [0, 292]]],
  fer488lb: [['spoiler_27', 221, 176, 1090408938, [0, 176]]],
  substi04custom: [['spoiler_26', 549, 784, 891787239, [0, 784]]],
  rbrb19: [['body_wing', 13383, 23882, 858803112, [0, 23882]]],
  merw14study: [
    ['body_wing', 5060, 8064, 1817023963, [0, 8064]],
    ['trim_wing', 4011, 7936, 33797552, [0, 7936]],
  ],
  fersf23: [['body_wing', 14045, 15130, 1605875155, [0, 15130]]],
  mclmcl60: [['body_wing', 9314, 16631, 543737631, [0, 16631]]],
  lotus97t: [
    ['trim_wing_c89d37', 344, 524, 1374068717, [0, 524]],
    ['body_wing', 442, 536, 1065121125, [0, 536]],
  ],
  sauberc34: [
    ['body_wing', 3599, 4166, 3172295878, [0, 4166]],
    ['trim_wing', 768, 652, 3725508573, [0, 652]],
  ],
  brawnbgp001: [
    ['trim_wing', 12089, 9519, 4175846524, [0, 9519]],
    ['body_wing', 8514, 8527, 4038977786, [0, 8527]],
    ['trim_wing_f2f2ef', 585, 569, 150726221, [0, 569]],
    ['trim_wing_d6e62d', 260, 254, 3997171172, [0, 254]],
    ['trim_wing_e72018', 79, 75, 819070310, [0, 75]],
  ],
  alpa522: [['body_wing', 30471, 48725, 3260066979, [0, 48725]]],
  // Rear aerofoil and endplates only, leaving the gearbox stays on the car.
  mclm23: [['body_wing', 725, 814, 1505730413, [0, 814]]],
  mclmp44: [['body_wing', 1306, 1238, 1205716270, [0, 1238]]],
  lot72: [['body_wing', 4048, 5858, 517739343, [0, 5858]]],
  lote21: [
    ['body_wing', 304, 412, 1626656571, [0, 412]],
    ['body_wingtip', 3239, 5020, 4217207537, [0, 5020]],
  ],
  renr28: [['body_wing', 3981, 4451, 1482339839, [0, 4451]]],
  // Both upper Lola planes and their adjusters. Leave the lower
  // beam, rain light and the two full-height endplates on the chassis.
  lola05study: [
    ['body_0', 43104, 83632, 1051311533, [36647, 38053, 83613, 83615]],
    ['trim_1', 9685, 8925, 2371062268, [3648, 4767, 4957, 6076, 8860, 8861, 8863, 8864]],
  ],
  astonamr23: [
    ['body_rearwing', 21604, 42496, 3396433207, [0, 42496]],
    ['trim_rear_support', 2725, 5368, 1168125100, [0, 5368]],
  ],
  fair55: [
    ['body_wing', 16, 8, 2793665874, [0, 8]],
    ['trim_wing_plates', 8, 4, 2778130937, [0, 4]],
    ['trim_wing_script', 239, 235, 3667601567, [0, 235]],
  ],
  dmi3000gt: [['body_wing', 116, 240, 2572863166, [0, 240]]],
  bmwm2: [['body_16', 60176, 54878, 2638763786, [0, 322, 54876, 54878]]],
  bmwm3e36: [['body_18', 5493, 7503, 110976782, [0, 215, 7502, 7503]]],
  bmwm5cs: [
    ['trim_21', 6235, 8457, 1749934205, [5950, 8454]],
    ['trim_28', 6235, 8457, 204771403, [0, 276, 1001, 3229]],
  ],
  checorvette: [
    ['body_8', 46836, 85836, 417363832, [12863, 15805, 36005, 40610, 85828, 85831, 85833, 85835]],
  ],
  dodchallengerdemon: [['trim_30', 5358, 5098, 1311154115, [4837, 5083]]],
  dodchallengerhellcat: [['trim_3', 3122, 3704, 1007541548, [3269, 3512, 3698, 3699]]],
  dodchargersrthellcat: [['trim_23', 15878, 15768, 1083822371, [0, 5140, 15767, 15768]]],
  hondaccordeurorcl7: [['body_0', 45879, 83342, 3619910497, [0, 117, 83341, 83342]]],
  hondcivicsicoupe: [
    ['body_0', 4808, 4566, 3379212466, [0, 2, 41, 174, 4564, 4565]],
    ['trim_2', 2458, 2262, 3170948470, [135, 143, 437, 445]],
  ],
  hondcivicsiem1: [
    ['body_0', 2741, 2337, 1061370032, [917, 1059]],
    ['trim_10', 48, 38, 2668410726, [10, 16]],
    ['trim_15', 1772, 1225, 4242738276, [173, 320, 1223, 1224]],
  ],
  honintegratyperdb8: [['body_0', 3637, 5263, 624367148, [439, 890, 5262, 5263]]],
  mitlancerex: [
    ['trim_10', 4591, 2797, 1055880962, [1776, 2081]],
    ['body_12', 11530, 7286, 1815973165, [124, 347, 7285, 7286]],
  ],
  'nisgt-rnismo': [['trim_12', 13250, 11078, 3428639405, [0, 11078]]],
  nissilvias14: [['body_0', 3095, 4208, 2258908399, [234, 441, 4205, 4206]]],
  'nissskyliner32gt-r': [['body_0', 3386, 1708, 616841766, [319, 327, 333, 424, 1696, 1697]]],
  vol850btcc: [
    ['body_0', 3576, 3942, 584033806, [0, 32, 44, 76]],
    ['trim_1', 3487, 4121, 484546829, [302, 310, 369, 544, 4118, 4119]],
  ],
};
const variants = new WeakMap<T.BufferGeometry, { cut: Cut; geometry: T.BufferGeometry }>();

export function matchesCut(source: T.BufferGeometry, cut: Cut) {
  const [, points, faces, topology] = cut;
  const indices = source.index?.array;
  if (!indices || indices.length !== faces * 3 || source.attributes.position?.count !== points)
    return false;
  if (variants.get(source)?.cut === cut) return true;
  let hash = 0x811c9dc5;
  for (let i = 0; i < indices.length; i++) hash = Math.imul(hash ^ indices[i], 16777619);
  return hash >>> 0 === topology;
}

// Drop unused vertices too. The deck and decal probes sample unindexed
// positions, so merely dropping triangles would leave a phantom mount.
function strip(source: T.BufferGeometry, cut: Cut, cache = true) {
  const cached = variants.get(source);
  if (cached?.cut === cut) return cached.geometry;
  const indices = source.index!.array,
    ranges = cut[4];
  const remap = new Int32Array(cut[1]).fill(-1);
  const keep: number[] = [],
    next: number[] = [];
  for (let i = 0, r = 0; i < indices.length;) {
    if (i === ranges[r] * 3) {
      i = ranges[r + 1] * 3;
      r += 2;
      continue;
    }
    const v = indices[i++];
    if (remap[v] === -1) {
      remap[v] = keep.length;
      keep.push(v);
    }
    next.push(remap[v]);
  }
  // The outer edge of a moulded stay can lose every incident triangle.
  // Recover each pair of original vertices and its UVs. Derive the new
  // normal from the lid slope rather than the removed upright's side.
  const capStart = keep.length,
    normals: T.Vector3[] = [];
  if (cut[6] === 'strip')
    for (const strip of cut[5] ?? []) {
      const point = (i: number) =>
        new T.Vector3().fromBufferAttribute(source.attributes.position, strip[i]);
      for (let j = 0; j < strip.length; j += 2) {
        const a = keep.length;
        keep.push(strip[j], strip[j + 1]);
        const tangent = point(Math.min(j + 2, strip.length - 2)).sub(point(Math.max(0, j - 2)));
        const normal = point(j + 1)
          .sub(point(j))
          .cross(tangent)
          .normalize();
        normals.push(normal, normal);
        if (j) next.push(a - 2, a - 1, a, a, a - 1, a + 1);
      }
    }
  const geometry = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(source.attributes)) {
    const data = new T.BufferAttribute(
      new Float32Array(keep.length * attr.itemSize),
      attr.itemSize,
    );
    for (let i = 0; i < keep.length; i++)
      for (let j = 0; j < attr.itemSize; j++)
        data.setComponent(i, j, attr.getComponent(keep[i], j));
    if (name === 'normal') normals.forEach((v, i) => data.setXYZ(capStart + i, v.x, v.y, v.z));
    geometry.setAttribute(name, data);
  }
  // A side exit can leave a real opening. Reuse the panel's rim vertices,
  // including their paint coordinates, normals and UVs. Input loops have
  // the required exterior winding, while the triangulator emits CCW.
  if (cut[6] !== 'strip')
    for (const rim of cut[5] ?? []) {
      const p = source.attributes.position;
      const outline = rim.map(
        (v) => new T.Vector2(p.getX(v), cut[6] === 'xz' ? p.getZ(v) : p.getY(v)),
      );
      const reverse = T.ShapeUtils.isClockWise(outline);
      for (const tri of T.ShapeUtils.triangulateShape(outline, [])) {
        if (reverse) tri.reverse();
        for (const i of tri) next.push(remap[rim[i]]);
      }
    }
  geometry.setIndex(next);
  if (cache && source.userData.shared) {
    geometry.userData.shared = true;
    variants.set(source, { cut, geometry });
    const release = () => {
      geometry.dispose();
      variants.delete(source);
      source.removeEventListener('dispose', release);
    };
    source.addEventListener('dispose', release);
  }
  return geometry;
}

// The R34 uses a dedicated visibility group. Other cars only expose
// removal when the factory assembly has a reviewed topology signature.
export function canDeleteWing(id: string) {
  return id === 'r34' || Object.hasOwn(cuts, id);
}

// Call on the rig clone before any subdivision or panel cutting.
export function removeStockSpoiler(body: T.Group, c: { model: string; wing: string }) {
  if (c.wing === 'Stock' || !Object.hasOwn(cuts, c.model)) return 0;
  return removeReviewedParts(body, cuts[c.model]);
}

// Check the complete assembly before changing the first mesh. The result
// counts removed source triangles, independently of replacement caps.
export function removeReviewedParts(body: T.Group, assembly: Cut[]) {
  const parts: { mesh: T.Mesh; cut: Cut }[] = [];
  for (const cut of assembly) {
    const mesh = body.getObjectByName(cut[0]) ?? body.getObjectByName('body_' + cut[0]);
    if (!(mesh instanceof T.Mesh) || !matchesCut(mesh.geometry, cut)) return 0;
    parts.push({ mesh, cut });
  }
  let removed = 0;
  for (const { mesh, cut } of parts) {
    if (cut[4].length === 2 && cut[4][0] === 0 && cut[4][1] === cut[2]) {
      mesh.removeFromParent();
    } else {
      mesh.geometry = strip(mesh.geometry, cut);
    }
    const ranges = cut[4];
    for (let i = 0; i < ranges.length; i += 2) removed += ranges[i + 1] - ranges[i];
  }
  return removed;
}

// One-time role split at load. A single material can cover several pieces
// of hardware. Validate the complete partition before touching the source.
export type Partition = [
  node: string,
  vertices: number,
  faces: number,
  checksum: number,
  groups: Record<string, number[]>,
];
export function splitReviewedParts(body: T.Group, parts: Partition[]) {
  const jobs = [];
  for (const [key, n, total, hash, groups] of parts) {
    const mesh = body.getObjectByName(key);
    const cut: Cut = [key, n, total, hash, []];
    if (!(mesh instanceof T.Mesh) || !mesh.parent || !matchesCut(mesh.geometry, cut)) return false;
    const owner = new Int16Array(total);
    const names = [key, ...Object.keys(groups)];
    for (const [i, ranges] of Object.values(groups).entries()) {
      if (!ranges.length || ranges.length % 2) return false;
      for (let j = 0; j < ranges.length; j += 2) {
        const lo = ranges[j],
          hi = ranges[j + 1];
        if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 0 || hi > total || lo >= hi)
          return false;
        for (let k = lo; k < hi; k++) {
          if (owner[k]) return false;
          owner[k] = i + 1;
        }
      }
    }
    if (!owner.includes(0)) return false;
    jobs.push({ mesh, parent: mesh.parent, cut, names, owner });
  }
  for (const { mesh, parent, cut, names, owner } of jobs) {
    const original = mesh.geometry;
    // The original node becomes the remainder. Every additional group owns
    // its compact attributes and therefore has its own bounds and centres.
    for (let i = names.length - 1; i >= 0; i--) {
      const ranges: number[] = [];
      let skip = false;
      for (let j = 0; j <= owner.length; j++) {
        const next = j < owner.length && owner[j] !== i;
        if (next !== skip) ranges.push(j);
        skip = next;
      }
      const child = i ? mesh.clone(false) : mesh;
      child.name = names[i];
      child.geometry = strip(original, [cut[0], cut[1], cut[2], cut[3], ranges], false);
      if (i) parent.add(child);
    }
  }
  return true;
}
