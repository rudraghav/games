// East-facing, assembled once per pose. Identification at game scale relies
// on the low trailing spine, the split pennant and the squared shield.
type Stamp = (rows: string[], x: number, y: number) => void;
const talon = ['..###..##', '#ppPs##P#', '#ssmmm##.', '#smpPssP#', '.##mrk##.', '...###...'];
const spindle = [
  '....##..###.',
  '.##mPs##Pm#.',
  '#m#msmrrms##',
  '#rsssPssPsp#',
  '.#mssr#s#mm#',
  '...#m#..##..',
];
const chest = [
  '...##.###..',
  '.##ms#spm#.',
  '#m#mr#s#rs#',
  '#sp#s#srps#',
  '#mrrs#rm#r#',
  '#PpPpPpPPp#',
  '#mrrs#rm#r#',
  '#sp#s#srps#',
  '#m#mr#s#rs#',
  '.##ms#spm#.',
  '...##.###..',
];
const streak = [
  '............##..',
  '.....####.##ba#.',
  '.###baaabbaaai#.',
  '...##dadddaaak#.',
  '......#d####ad#.',
  '............##..',
];
const shell = [
  '...#######..',
  '..#bGaaaag#.',
  '.#Gaaaaggag#',
  '#Gaaaga#kkg#',
  '#gaWaa#diik#',
  '#gaaaa#kEEk#',
  '#gaggg#diik#',
  '#gagggg#kkg#',
  '.#ggdgddadg#',
  '..#ddddddg#.',
  '...#######..',
];
const guard = [
  '...###..',
  '..#gGa#.',
  '.#gGaa#.',
  '.#Gaaa#.',
  '.#aaag#.',
  '#kWWaa#.',
  '#dGGaa#.',
  '#gaaag#.',
  '#gkkkg#.',
  '#kEiEk#.',
  '#gkkkg#.',
  '#gaaag#.',
  '#gGaag#.',
  '#dWWag#.',
  '.#ggaa#.',
  '.#agag#.',
  '.#dgag#.',
  '..#ddg#.',
  '...###..',
];
export function crawler(stamp: Stamp, phase: number) {
  // The extended arm catches the ground, the opposite elbow folds.
  for (const side of [-1, 1]) {
    const stride = side * phase;
    const y = side * (9 - stride);
    stamp(['..#####..', '#Ppssmk##', '#smmrgga#', '.##gdd##.'], -17 + stride, side * 3 - 2);
    stamp(
      ['..#######.', '#mmssPPss#', '#PpPsmsrm#', '.##mms###.', '...###....'],
      -4 + stride,
      y - 2,
    );
    stamp(spindle, 1 + stride * 2, y - 3);
    stamp(talon, 10 + stride * 3, y - 2);
  }
  stamp(spindle, -15, -3);
  stamp(chest, -8, -5);
}
export function athlete(stamp: Stamp, swing: number, pose: number) {
  const launch = pose === 5,
    crouch = pose === 4;
  for (const side of [-1, 1]) {
    stamp(streak, (launch ? -23 : crouch ? -11 : -17) + swing * side, side * (crouch ? 9 : 5) - 3);
    stamp(['..######.', '.#baaaWb#', '#baaiWWa#', '#aaiWWad#', '.##ddd##.'], -5, side * 8 - 2);
  }
  stamp(['....#######.', '..##WWaaak#.', '.#WWbaaaib#.', '#WaaaiiibW#.', '.##dddd###..'], -9, -2);
}
export function armor(stamp: Stamp, broken: boolean, swing: number) {
  for (const side of [-1, 1]) {
    stamp(
      [
        '....######.',
        '..##Gaaaag#',
        '.#GGaaaaag#',
        '#Gaaagkdgg#',
        '#kkWWaakgg#',
        '#kdGGakddk#',
        '.##ddkkkk#.',
        '...######..',
      ],
      -8,
      side * 9 - 4,
    );
    stamp(['.#####.', '#GGgag#', '#akkkg#', '#akkag#', '.#####.'], -12, side * 4 - 2);
  }
  if (!broken) {
    stamp(shell, -5, -5 + swing);
    stamp(guard, 7, -9);
  } else {
    stamp(
      ['...##.##.', '.##GG#g#.', '#Ggagg#..', '#gg##....', '#kgk#....', '#dd##....', '.##......'],
      -6,
      -6,
    );
    stamp(['.##....', '#Ga#..#', '#aag##g', '#dgkag#', '.#####.'], 6, 5);
  }
}
