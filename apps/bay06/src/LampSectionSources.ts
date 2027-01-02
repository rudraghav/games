// Topology signatures and one seed triangle per positive-Z shell, with
// measured centres in mm. No face ranges or generated shape data required.
export type SectionKey = [
  node: string,
  points: number,
  triangles: number,
  signature: number,
  ...seeds: [number, number, number, number][],
];
export const sectionSources: Record<string, Partial<Record<'front' | 'rear', SectionKey>>> = {
  '280z': {
    front: ['trim_280z_lens', 1442, 2346, 1706617785, [1283, 1578, 616, 642]],
    rear: ['trim_280z_lens', 1442, 2346, 1706617785, [226, 2204, 658, 518]],
  },
  alfgiulietta: {
    front: ['headlight_recovered', 2852, 3315, 3102094553, [0, 1808, 787, 687]],
    rear: [
      'taillight_recovered',
      1449,
      2080,
      618640731,
      [797, 1888, 941, 722],
      [1596, 2021, 966, 484],
    ],
  },
  audrs6avant: { front: ['headlight_35', 460, 266, 2389077605, [133, 2230, 675, 690]] },
  bentflyspur: { rear: ['taillight_27', 469, 882, 3516516073, [413, 2302, 832, 805]] },
  bmwm5cs: {
    rear: ['glass_41', 18550, 21757, 693151566, [6917, 2272, 917, 665], [11173, 2389, 839, 426]],
  },
  bugaveyrongrandsportvitesse: {
    front: ['glass_1', 2294, 3050, 2729408386, [1004, 1938, 584, 602]],
  },
  buigsx455: { rear: ['taillight_26', 64, 40, 1845548286, [19, 2560, 614, 544]] },
  cadeldoradobiarritz: {
    front: ['headlight_0', 548, 896, 1138758157, [0, 2805, 650, 678], [224, 2805, 650, 902]],
    rear: ['taillight_21', 1316, 2624, 1313474619, [1311, 2593, 783, 915]],
  },
  // One shared cover primitive. Keep the low reflectors and cabin glass intact.
  cadxt4: {
    front: ['glass_20', 10630, 5861, 2582057299, [4262, 1889, 843, 795]],
    rear: ['glass_20', 10630, 5861, 2582057299, [3548, 1966, 1254, 619], [3906, 2158, 1045, 538]],
  },
  cheblazerk5: { front: ['headlight_lenses', 964, 1920, 1711276013, [959, 2250, 1012, 766]] },
  checruze: {
    front: ['headlight_recovered', 46, 54, 2126501138, [0, 1995, 732, 746]],
    rear: ['glass_11', 76, 92, 2326655961, [0, 2175, 906, 529], [15, 2041, 900, 825]],
  },
  cheequinox: {
    rear: ['glass_3', 5314, 7679, 3323835541, [5095, 2245, 1056, 519], [6283, 2085, 1080, 802]],
  },
  cobra289: { rear: ['taillight_cover', 112, 104, 226808551, [51, 1840, 519, 515]] },
  dodchallengerfirstgener: { rear: ['taillight_12', 4354, 8618, 509060279, [7, 2343, 713, 461]] },
  dodgcaliberstandard: { rear: ['trim_1', 96, 84, 1672226487, [0, 1969, 945, 709]] },
  fiaducato: { rear: ['taillight_6', 256, 280, 534878285, [139, 2582, 1237, 1021]] },
  fiapuntogt: { rear: ['trim_16', 442, 658, 1936312566, [341, 1554, 1046, 578]] },
  forp69: {
    rear: ['taillight_cover', 436, 576, 282490649, [144, 1956, 533, 661], [432, 1956, 456, 656]],
  },
  fuelprius: {
    front: [
      'headlight_cover_16',
      1050,
      1218,
      3151253939,
      [213, 2194, 588, 571],
      [1014, 2089, 732, 656],
    ],
  },
  hondintegrasj: {
    rear: ['glass_10', 62, 66, 4127509385, [33, 2112, 878, 490], [45, 2028, 878, 697]],
  },
  honnsx: { rear: ['taillight_4', 79, 92, 899325204, [50, 2100, 815, 436]] },
  'isud-max': { rear: ['taillight_23', 2974, 4592, 1572415771, [0, 2427, 1011, 823]] },
  jeecompass: {
    rear: ['glass_27', 574, 876, 3575075558, [197, 2093, 1081, 511], [633, 1935, 1063, 768]],
  },
  koengemerastandard: { rear: ['taillight_56', 252, 496, 3041115539, [247, 2087, 790, 776]] },
  kokamiqgt: { front: ['headlight_40', 510, 480, 2983530751, [238, 1890, 874, 705]] },
  lamgallardo: { front: ['headlight_11', 1356, 2272, 169266979, [1195, 1758, 588, 722]] },
  'mazbt-50': { rear: ['taillight_15', 46, 52, 2790127298, [26, 2544, 1002, 1018]] },
  mer170s: { rear: ['taillight_15', 362, 640, 4140718794, [319, 2063, 469, 644]] },
  mustang19gt: { front: ['glass_covers', 1067, 1792, 858408869, [895, 1989, 695, 838]] },
  'nisgt-rnismo': { front: ['headlight_20', 28, 24, 1548899912, [12, 1829, 784, 743]] },
  nismicrak14: { front: ['headlight_32', 1071, 1472, 2318187294, [712, 1692, 785, 661]] },
  niss240sxclassic: { rear: ['taillight_11', 16, 8, 2793665874, [0, 2044, 741, 554]] },
  honds2000standard: {
    front: ['headlight_s2000', 14, 10, 1670985307, [5, 1745, 643, 559]],
    rear: ['taillight_s2000', 16, 8, 2793665874, [4, 1927, 736, 553]],
  },
  nissentrab17: {
    front: ['headlight_recovered', 62, 86, 3713598746, [43, 2043, 720, 629]],
    rear: ['glass_6', 1454, 2668, 3675573691, [0, 2083, 995, 681], [956, 2182, 898, 475]],
  },
  nissylphyev: {
    rear: ['glass_29', 2355, 2843, 1771858830, [2014, 2186, 874, 540], [2217, 2011, 891, 783]],
  },
  nisversa10: {
    front: ['headlight_22', 282, 434, 4019651907, [0, 1807, 741, 704], [210, 1680, 833, 717]],
  },
  peu5008: { front: ['trim_16', 2948, 5798, 2350170455, [0, 1859, 859, 825]] },
  por959: {
    rear: ['taillight_50', 1570, 1899, 3269293555, [636, 2100, 615, 440], [642, 2022, 614, 742]],
  },
  quattro: {
    rear: [
      'taillight_brake_light_cover',
      260,
      248,
      2749704429,
      [3, 2249, 591, 660],
      [69, 2141, 709, 727],
    ],
    front: ['trim_headlight_cover', 396, 340, 3078679136, [170, 1957, 677, 625]],
  },
  rangerev: { rear: ['taillight_bed', 8, 4, 2778130937, [2, 1335, 1002, 627]] },
  ransportsvr: { rear: ['trim_11', 997, 1284, 1344858626, [697, 2115, 1074, 853]] },
  scgto67: {
    rear: [
      'taillight_28',
      1070,
      1996,
      1526068842,
      [1098, 2553, 675, 390],
      [1276, 2553, 598, 390],
      [1474, 2553, 598, 651],
      [1730, 2553, 675, 652],
    ],
  },
  supra: { front: ['trim_body.001', 332, 560, 1373703449, [496, 2013, 566, 594]] },
  swift: { front: ['headlight_mesh63', 4792, 4045, 1915949574, [4, 1641, 781, 696]] },
  tesmodelx: { front: ['trim_13', 112, 170, 2389140345, [85, 2187, 862, 764]] },
  'toyc-hr': {
    front: ['headlight_16', 268, 434, 1186947802, [216, 1883, 924, 610]],
    rear: ['taillight_13', 646, 1022, 1048428752, [372, 1933, 1054, 640]],
  },
  toyogt86standard: {
    front: ['glass_1', 6966, 12712, 2406963820, [10366, 1852, 644, 613]],
  },
  volxc90: { front: ['headlight_recovered', 336, 586, 272663197, [0, 2147, 849, 707]] },
  toycresta: {
    rear: ['taillight_33', 82, 82, 795368105, [41, 2289, 665, 582], [64, 2306, 665, 304]],
  },
  tr4: { rear: ['taillight_cover', 200, 158, 2425565913, [0, 1858, 646, 595]] },
  ulster31: { rear: ['taillight_cover', 240, 384, 4049134841, [0, 1301, 443, 494]] },
  volvtp21classic: {
    rear: ['taillight_12', 84, 80, 3519875093, [40, 1835, 915, 661], [60, 1835, 915, 744]],
  },
  vwup5: { rear: ['taillight_29', 1049, 1029, 3545486321, [743, 1612, 910, 565]] },
  zil130: { rear: ['taillight_cover', 8, 4, 2778130937, [2, 3186, 836, 458]] },
};
