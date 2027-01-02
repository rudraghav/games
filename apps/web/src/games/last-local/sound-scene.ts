import { grit, render, sampleRate, tone, type Layer } from '../arcade-kit/sound-synthesis';
import { stream } from '../arcade-kit/stream';

// Two bars repeat with a different answer on the fourth. The quiet continuous
// layer is filtered air, surf or machinery depending on the two cutoff frequencies.
type Scene = [bpm: number, root: number, airHz: number, rhythm: string];
const scenes: Record<string, Scene> = {
  ward: [75, 100, 580, 'E.......E.....o. E.......E...w...'],
  base: [106, 82.41, 2040, 'r.r.....R......r ..r..r..D...r.r.'],
  farm: [81, 146.83, 3030, 'c....c..w....... ...c..c.....w...'],
  hollow: [71, 87.31, 935, 'H...........f... ....w.......H...'],
  field: [84, 82.41, 1650, 'b.......o....... ....b.......o...'],
  wedding: [112, 146.83, 800, 'D..t.tD.D.t..tD. D..tDt..D.t.t.Dt'],
  dubai: [76, 185, 1250, '..o....b.....o.. ....o.o......p..'],
  bali: [88, 196, 2450, 'b.....o.w...t... ...b...o..b.....'],
  moon: [122, 65.41, 1850, 'K.h.K.h.K.h.K.hh K.phK.h.Kph.K.ph'],
  tokyo: [128, 146.83, 2900, 'p..h..p.h...p.h. ..p..h..w..p...h'],
  paris: [92, 220, 1150, 'b......h....b... ...b....b.......'],
  rome: [79, 97.99, 530, 'D....r....D..... .........r...D..'],
  london: [72, 73.42, 410, 'f...........r... .....r......b...'],
  venice: [85, 164.81, 1380, 'o....b...o...... ..w......b..o...'],
  yard: [93, 65.4, 745, 'r.r.....f....rr. r...D...r.r...b.'],
  depot: [111, 92.5, 1800, 'rr....rr...r..r. rr....rr..f...r.'],
  seoul: [118, 207.65, 950, 'K..p..h.p..h.p.. K..p.h..p.b...h.'],
  miami: [105, 82.41, 2150, 'K...h..p.K..h... ..p.h..p.K..h..h'],
  cairo: [87, 110, 3140, 'w...t..D.......t ....D.....t.D...'],
  rio: [116, 130.81, 1080, 'D.h.t..tD.h.t.t. D.t.h.t.DD.ht..t'],
  manhattan: [98, 87.31, 2750, '..r....w...r.... f.....r.r...w...'],
  santorini: [90, 246.94, 1900, '....w..b.....o.. .b.....o.......b'],
  jaipur: [100, 174.61, 1750, 'o..t.b..o...t... .o....b...t.o.t.'],
  reykjavik: [78, 277.18, 3650, '.....b.........o .....w......b...'],
  sydney: [89, 123.47, 1420, 'w.......o...f... .o..w.....o.....'],
  mexico: [96, 155.56, 620, 'b...t...D..t.... ..t..b..D.....t.'],
  charminar: [104, 164.81, 1350, 'D..J..t.t..D..J. D.t..J.Dt...t.t.'],
  bangkok: [86, 174.61, 1730, 'L...o.L..w..L... .L...o..L..L.w..'],
  vegas: [125, 220, 920, 'C..p.h..C....q.. p...C...q..C..q.'],
  antarctica: [74, 110, 3340, 'w......I........ f...I......w....'],
  filmcity: [120, 130.81, 560, 'M...M..tM...M... M...M.t.M..tM.t.'],
  singapore: [93, 246.94, 1290, 'G.....w..b...... ...G...o....G...'],
  berlin: [132, 55, 770, 'K.BhK.B.K.BhK.Bh K.B.K.BhK.B.KhBh'],
  kyoto: [82, 146.83, 2090, 'T.......Y.....Y. ....Y......T....'],
};

function accent(key: string, root: number): Layer[] {
  switch (key) {
    // Monitor behind a closed door, distant radio squelch, crickets and a
    // slow toll with a slightly detuned upper partial in the churchyard.
    case 'E':
      return [
        tone(740, 740, 0.15, 0.044),
        tone(740, 740, 0.17, 0.012, 0.124),
        tone(116, 84, 0.25, 0.07),
      ];
    case 'R':
      return [
        grit(2840, 0.34, 0.21),
        tone(694, 694, 0.079, 0.045, 0.065),
        tone(928, 928, 0.086, 0.043, 0.16),
        grit(3700, 0.16, 0.14, 0.246),
      ];
    case 'c':
      return [0, 0.059, 0.121, 0.21].map((at) => tone(2820 + root, 2970 + root, 0.041, 0.031, at));
    case 'H':
      return [
        tone(2 * root, 2 * root, 2.75, 0.083),
        tone(2.012 * root, 2.012 * root, 2.78, 0.051),
        tone(4.81 * root, 4.81 * root, 1.46, 0.038),
        grit(1600, 0.63, 0.13),
      ];
    // The cluster from a string of bangles rings over the two drum tones.
    case 'J':
      return [0, 0.032, 0.079].flatMap((at, i) => [
        tone(root * (9 + i), root * (9 + i), 0.18, 0.041, at),
        tone(root * (14 + i), root * (14 + i), 0.12, 0.019, at),
        grit(6150, 0.036, 0.068, at),
      ]);
    // A hollow hull knock followed by the splash against a nearby pier.
    case 'L':
      return [
        tone(root * 1.84, root * 1.58, 0.23, 0.096),
        tone(root * 4.1, root * 3.95, 0.13, 0.05),
        grit(1920, 0.37, 0.14, 0.074),
      ];
    case 'C':
      return [0, 0.042, 0.076].map((at) => grit(2660, 0.052, 0.155, at));
    case 'q':
      return [tone(root * 3, root * 3, 0.23, 0.046), tone(root * 5, root * 5, 0.29, 0.048, 0.065)];
    // An isolated transponder ping, with a delayed return over the wind.
    case 'I':
      return [
        tone(root * 6, root * 6, 0.28, 0.063),
        tone(root * 6, root * 6, 0.45, 0.024, 0.37),
        grit(3380, 0.14, 0.07, 0.23),
      ];
    case 'M':
      return Array.from({ length: 12 }, (_, i) =>
        grit(i % 3 ? 1250 : 2060, 0.021, i % 3 ? 0.065 : 0.118, i / 24),
      );
    case 'G':
      return [3, 4, 5, 6].map((n, i) => tone(n * root, n * root, 0.67, 0.046, 0.106 * i));
    case 'B':
      return [
        tone(root * 1.5, root, 0.202, 0.19),
        tone(root * 3, root * 2, 0.18, 0.066),
        grit(440, 0.19, 0.16),
      ];
    case 'T':
      return [
        tone(root * 2, root * 2, 1.65, 0.086),
        tone(root * 2.03, root * 2.03, 1.53, 0.035),
        tone(root * 4.2, root * 4.2, 0.81, 0.038),
      ];
    case 'Y':
      return [
        tone(root * 5, root * 4.77, 0.17, 0.067),
        tone(root * 2.5, root * 2.385, 0.24, 0.063),
        grit(900, 0.042, 0.19),
      ];
    case 'D':
      return [tone(188, 76, 0.34, 0.15), grit(1530, 0.12, 0.19)];
    case 't':
      return [tone(390, 224, 0.13, 0.087), grit(3100, 0.08, 0.114)];
    case 'K':
      return [tone(141, 49, 0.35, 0.14), grit(2100, 0.04, 0.096)];
    case 'h':
      return [grit(6200, 0.093, 0.095)];
    case 'r':
      return [grit(2100, 0.13, 0.16), tone(407, 114, 0.091, 0.08)];
    case 'b':
      return [tone(root * 4, root * 4, 0.85, 0.055), tone(root * 6.05, root * 6.05, 0.4, 0.022)];
    case 'o':
      return [tone(root * 2, root * 5.2, 0.135, 0.054), grit(2300, 0.26, 0.06)];
    case 'w':
      return [grit(1500, 1.45, 0.146), grit(2360, 0.78, 0.069, 0.26)];
    case 'p':
      return [tone(root, root, 0.26, 0.082), tone(root * 2, root * 1.95, 0.19, 0.039)];
    case 'f':
      return [tone(root, root * 0.93, 1.44, 0.075), tone(root * 1.5, root * 1.4, 1.26, 0.045)];
    default:
      return [];
  }
}

// A single bounded loop, with wrapped tails to avoid cuts at the seam.
export function soundscape(id: string, arcade: boolean) {
  const [bpm, root, air, pattern] = scenes[id] ?? scenes.depot;
  const beat = 15 / bpm;
  const length = Math.round(64 * beat * sampleRate);
  const out = new Float32Array(length);
  const fast = 1 - Math.exp((-2 * Math.PI * air) / sampleRate);
  const slow = 1 - Math.exp((-2 * Math.PI * 125) / sampleRate);
  const noise = stream(Math.floor(root * 412));
  let high = 0,
    low = 0;
  const cycles = Math.round(((root / 2) * length) / sampleRate);
  for (let i = 0; i < length; i++) {
    const turn = (i / length) * 2 * Math.PI;
    const white = noise.next() * 2 - 1;
    high += fast * (white - high);
    low += slow * (white - low);
    const swell = 0.72 + 0.28 * Math.sin(turn * 3);
    const pad = Math.sin(turn * cycles) + 0.43 * Math.sin(turn * (cycles * 2 + 1));
    const airFade = Math.min(1, i / 260, (length - i) / 260);
    out[i] = 0.018 * pad * swell + (high - low) * 0.09 * (1.3 - 0.8 * swell) * airFade;
  }
  const rhythm = pattern.replace(' ', '').repeat(2);
  for (let step = 0; step < rhythm.length; step++) {
    const note = rhythm[step];
    if (note === '.') continue;
    const answer = step >= 48 ? 1.5 : step >= 32 ? 1.125 : 1;
    const layers = accent(note, root * answer);
    if (!layers.length) continue;
    const hit = render(layers, step + 13);
    const position = Math.round(step * beat * sampleRate);
    const gain = (step % 4 ? 0.76 : 1) * (arcade ? 1.24 : 1);
    for (let i = 0; i < hit.length; i++) out[(position + i) % length] += hit[i] * gain;
  }
  // Taper only the final millisecond on either side of noisy wrapped tails.
  for (let i = 0; i < 24; i++) {
    out[i] *= i / 24;
    out[length - 1 - i] *= i / 24;
  }
  return out;
}
