import type { Effect, Gun } from './types';
import { exoticArt } from './weapon-exotics';
import { guns } from './weapons';

// The armoury, selection tray and pickup popup can all show the same model.
// Keep each silhouette self-contained, with no document-wide gradient or clip IDs.
const ink = '#131822';
const steel = '#465568';
const edge = '#94a4b4';
const pearl = '#f3ede0';
const brass = '#eeb255';

function plate(d: string, fill = steel, weight = 2) {
  return `<path d="${d}Z" fill="${fill}" stroke="${ink}" stroke-width="${weight}"/>`;
}
function stroke(d: string, color = ink, weight = 2) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${weight}"/>`;
}
function strip(x: number, y: number, w: number, h: number, color: string, r = 1) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
}
function dot(x: number, y: number, radius: number, color: string) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;
}
function repeat(count: number, fn: (i: number) => string) {
  return Array.from({ length: count }, (_, i) => fn(i)).join('');
}
function group(x: number, y: number, body: string) {
  return `<g transform="translate(${x} ${y})">${body}</g>`;
}

function stock(variant: number, paint: string) {
  const mount = strip(38, 40, 62, 14, ink) + strip(53, 42, 39, 4, edge);
  switch (variant) {
    case 0:
      return (
        mount +
        plate('M12 34H70L88 43V55H57L18 74H10', paint) +
        plate('M11 32H18L16 75H9', ink) +
        stroke('M22 39H62', pearl) +
        plate('M27 48H46L26 59', ink) +
        dot(66, 48, 2, ink)
      );
    case 1:
      return (
        plate('M9 38H80V45H17L17 60L77 46V52L16 69H9') +
        strip(7, 35, 10, 37, ink, 3) +
        strip(26, 33, 45, 10, paint, 3) +
        strip(29, 34, 38, 2, pearl)
      );
    case 2:
      return (
        mount +
        plate('M14 31H65L77 47L71 57L40 62L25 73H11', steel) +
        plate('M14 33H63L71 45H14', paint) +
        strip(8, 29, 10, 46, ink, 3) +
        stroke('M24 37H55', pearl) +
        stroke('M22 56L53 51', edge) +
        repeat(3, (i) => stroke(`M${27 + i * 7} 62l3 -9`, ink))
      );
    case 3:
      return (
        plate('M38 34H94V56H66Q49 61 46 74H35', paint) +
        strip(32, 32, 9, 44, ink) +
        stroke('M47 38H78', pearl) +
        repeat(4, (i) => stroke(`M${48 + i * 7} 44v8`, ink, 3))
      );
    default:
      return (
        mount +
        plate('M10 39L24 30H71L84 43V59L54 59L31 74H18L24 55H10') +
        plate('M12 40L26 31H67L72 42H28L23 51H12', paint) +
        stroke('M31 36H61', pearl) +
        plate('M33 50H61L30 62', ink) +
        strip(70, 48, 11, 14, paint) +
        strip(72, 49, 3, 11, pearl)
      );
  }
}
function grip(paint: string, variant: number) {
  return (
    stroke('M103 63L98 80H127L135 62M116 64Q111 72 118 74', ink, 4) +
    plate('M88 62L111 64L103 77L99 100H77L86 71', steel) +
    plate('M78 94L99 93L101 100H75', paint) +
    stroke('M92 70L85 89', edge) +
    repeat(variant % 2 ? 3 : 4, (i) => stroke(`M${93 - i * 1.5} ${73 + i * 4}h7`, ink))
  );
}

function magazine(variant: number, paint: string) {
  switch (variant) {
    case 0:
      return (
        plate('M135 57H155Q156 75 170 88L150 100Q134 83 135 57') +
        stroke('M141 68Q142 82 151 90', edge, 3) +
        plate('M147 96L167 83L172 89L150 103', paint)
      );
    case 1:
      return (
        plate('M132 56H154V96H132') +
        strip(135, 69, 4, 21, ink) +
        strip(143, 69, 4, 21, edge) +
        strip(129, 91, 28, 7, paint)
      );
    case 2:
      return (
        dot(147, 80, 22, ink) +
        dot(147, 80, 19, steel) +
        dot(147, 80, 14, ink) +
        dot(147, 80, 9, paint) +
        dot(147, 80, 4, edge) +
        stroke('M133 82Q132 68 146 66', pearl)
      );
    case 3:
      return (
        plate('M133 56H170L168 90L161 97H132', steel) +
        strip(136, 69, 27, 14, ink) +
        repeat(4, (i) => strip(139 + i * 6, 71, 3, 10, i === 0 ? pearl : paint)) +
        strip(134, 88, 26, 5, edge)
      );
    default:
      return (
        plate('M143 57H159L152 101H133') +
        stroke('M147 69L141 90', edge, 3) +
        strip(131, 96, 23, 6, paint)
      );
  }
}
function sight(variant: number, paint: string) {
  if (variant === 0) return plate('M99 35L106 24H121L129 35') + strip(109, 27, 10, 4, paint);
  if (variant === 1)
    return (
      stroke('M91 33V22H146L151 34', ink, 6) +
      strip(88, 17, 49, 5, steel) +
      strip(98, 18, 26, 2, paint)
    );
  if (variant === 2)
    return (
      plate('M107 35V17H128L135 35', ink) +
      strip(111, 20, 14, 11, paint) +
      strip(111, 20, 10, 4, pearl)
    );
  return (
    stroke('M100 37V21M140 36V21', ink, 8) +
    plate('M73 10H89L98 15H141L154 9H173V29H154L141 24H98L89 28H73') +
    strip(78, 13, 10, 4, edge) +
    strip(100, 17, 35, 3, edge) +
    strip(112, 10, 14, 16, ink) +
    strip(156, 10, 6, 17, paint) +
    strip(169, 11, 4, 15, pearl)
  );
}

function receiver(paint: string, variant: number, upgraded: boolean) {
  const trim = upgraded ? brass : edge;
  const accent = upgraded ? '#73ffed' : paint;
  return (
    plate('M74 39L83 32H163L184 44V61L171 68H131L121 61H89L74 56', steel) +
    plate('M75 39L82 32H164L179 44H74', paint) +
    stroke('M85 35H157', pearl) +
    strip(90, 47, 30, 10, ink, 2) +
    strip(95, 49, 14, 5, trim) +
    strip(95, 49, 8, 2, pearl) +
    dot(81, 50, 3.5, ink) +
    dot(81, 49, 1.5, trim) +
    plate('M123 45H170L164 63H131', ink) +
    repeat(variant + 2, (i) => stroke(`M${132 + i * 5} 49l3 9`, i ? accent : pearl, 2.5)) +
    dot(166, 51, 3, trim) +
    strip(79, 29, 30, 4, ink) +
    (upgraded
      ? plate('M85 45L72 39L58 42L73 50L63 55L79 56', brass) +
        stroke('M80 47L67 44', accent, 3) +
        strip(108, 39, 44, 4, ink) +
        strip(111, 40, 38, 2, accent)
      : '')
  );
}

function barrel(end: number, variant: number, paint: string, thick = 0) {
  const brake = [17, 29, 23, 40, 13][variant];
  return (
    strip(149, 40 - thick, end - 149, 14 + thick * 2, ink, 2) +
    strip(150, 42 - thick, end - 154, 4 + thick, edge) +
    group(
      end - brake,
      0,
      strip(0, 37 - thick, brake, 20 + thick * 2, ink, 3) +
        strip(2, 39 - thick, brake - 5, 8 + thick, steel) +
        strip(4, 40 - thick, brake - 11, 2, edge) +
        strip(2, 38 - thick, 4, 18 + thick * 2, paint) +
        repeat(Math.floor((brake - 7) / 6), (i) => strip(8 + 6 * i, 43 - thick, 3, 8 + thick, ink)),
    )
  );
}

function vents(x: number, count: number, color: string) {
  return repeat(count, (i) => stroke(`M${x + 8 * i} 44l-4 9`, color, 4));
}
function condenser(x: number, y: number, paint: string, count: number) {
  return group(
    x,
    y,
    strip(-2, -2, 8 * count + 12, 35, ink, 7) +
      strip(0, 0, 8 * count + 8, 15, steel, 5) +
      repeat(count, (i) => strip(5 + i * 8, 2, 5, 25, paint, 2) + strip(5 + i * 8, 6, 5, 6, pearl)),
  );
}
function smallArm(paint: string) {
  return (
    stroke('M110 57Q113 94 151 70L154 56M132 57Q125 65 132 69', ink, 5) +
    plate('M80 43L114 41L132 58L109 76L101 101H68L76 74L89 58') +
    plate('M90 60H114L104 74L95 94H76L81 77', paint) +
    dot(94, 71, 3, ink) +
    dot(88, 87, 3, ink) +
    stroke('M77 88L84 69', pearl) +
    plate('M80 35L66 23L79 21L97 35') +
    strip(217, 22, 10, 11, ink) +
    plate('M83 30H233L238 36V54H155L142 62H82L73 50') +
    plate('M84 30H234L238 40H77', paint) +
    strip(89, 32, 136, 3, pearl) +
    strip(158, 42, 75, 7, ink) +
    strip(228, 29, 8, 29, ink) +
    strip(110, 35, 39, 12, ink) +
    strip(112, 37, 29, 8, brass)
  );
}

function bell(v: number, paint: string) {
  switch (v) {
    case 1:
      return (
        dot(18, 47, 33, ink) +
        dot(18, 47, 30, paint) +
        stroke('M-9 47H45M-6 33H42M-6 61H42M18 18V76M6 21Q-6 47 6 72M30 21Q41 47 30 72', steel, 3) +
        strip(8, 35, 8, 10, pearl) +
        strip(21, 50, 10, 10, pearl) +
        strip(42, 31, 11, 32, ink)
      );
    case 2:
      return (
        plate('M-25 43L30 5L42 13L41 25L50 33V64L40 71L41 81L30 90L-25 54', paint, 3) +
        repeat(7, (i) =>
          stroke(`M-15 47L${[28, 39, 47, 47, 47, 39, 28][i]} ${10 + i * 12}`, ink, 3),
        ) +
        dot(-13, 47, 10, brass) +
        dot(-13, 47, 4, ink)
      );
    case 3:
      return repeat(
        3,
        (i) =>
          `<g transform="rotate(${(i - 1) * 27} -3 47)">` +
          plate('M-7 41L40 34V60L-7 53', paint) +
          stroke('M0 47H37', ink, 4) +
          strip(35, 32, 8, 31, ink) +
          '</g>',
      );
    case 4:
      return (
        plate('M-23 44L12 24L35 4L44 20L30 40H6V53H30L44 73L35 90L12 72L-23 51', paint, 3) +
        stroke('M1 38L28 23M1 55L28 70', steel, 4) +
        dot(28, 47, 11, ink) +
        dot(28, 47, 8, brass) +
        dot(30, 44, 3, pearl)
      );
    default:
      return (
        plate('M0 37L40 23H48V72H40L0 57', paint) +
        stroke('M11 38L38 29', pearl) +
        stroke('M10 47H38M10 53L38 62', ink, 4) +
        strip(41, 21, 10, 53, ink, 2)
      );
  }
}

// Coils, pressure tanks and exposed rails distinguish the elemental guns even
// when their colours are hard to tell apart on a small screen.
function upper(family: string, v: number, paint: string, end: number) {
  const long = [72, 43, 56, 32, 64][v];
  const pump =
    plate(`M155 50h${long + 4}l-9 15H162`, paint) +
    repeat(Math.floor(long / 8) - 1, (i) => stroke(`M${169 + i * 8} 54l-2 7`, ink, 3));
  switch (family) {
    case 'Scatter':
      return (
        barrel(end, v, paint, 3) +
        strip(180, 48, end - 185, 11, ink) +
        strip(180, 50, end - 190, 4, edge) +
        strip(end - 18, 31, 8, 7, paint) +
        pump +
        group(end - 48, 0, bell(v, paint))
      );
    case 'Launcher':
      return (
        plate(`M145 31H${end - 6}V62H145`, steel) +
        strip(160, 33, end - 168, 9, edge) +
        strip(end - 21, 28, 22, 39, ink, 5) +
        strip(end - 18, 31, 8, 32, paint) +
        strip(end - 18, 33, 8, 4, pearl) +
        condenser(168, 31, paint, v + 4) +
        plate('M186 61H206L202 82L194 88H184', steel) +
        stroke('M195 65L192 79', paint, 3) +
        plate('M182 31L197 17H226L234 31', ink) +
        strip(199, 21, 22, 4, paint) +
        repeat(3, (i) => stroke(`M${end - 29 - i * 7} 40l-3 12`, ink, 3))
      );
    case 'Rail':
      return (
        strip(157, 44, end - 160, 6, paint) +
        strip(168, 46, end - 178, 2, pearl) +
        [29, 53]
          .map((y, i) =>
            group(
              end,
              y,
              plate('M-158 0H-21L-10 4H0V11H-158', steel) +
                strip(-117, i ? 1 : 7, 103, 3, paint) +
                strip(-125, 1, 86, 2, edge) +
                strip(-10, 3, 7, 7, ink),
            ),
          )
          .join('') +
        condenser(160, 30, paint, 3 + v)
      );
    case 'Arc':
      return (
        barrel(end - 35, v, paint) +
        condenser(168, 32, paint, 4 + v) +
        group(
          end - 53,
          0,
          plate('M3 34L9 15H24L53 36H24L14 43V50L24 57H53L24 79H9L3 60', steel) +
            stroke('M12 34L16 22L34 31M12 57L16 72L34 62', paint, 4) +
            stroke('M46 35L34 46H48L39 56', pearl, 3),
        )
      );
    case 'Frost':
      return (
        barrel(end, v, paint, 4) +
        group(
          164,
          0,
          plate(`M0 35L11 24H${long}L${long + 12} 35V58L${long} 68H11L0 57`, paint) +
            plate('M12 25L19 6L25 20L34 11L39 24', paint) +
            plate('M14 66L17 86L26 71L30 79L36 66', paint) +
            strip(8, 33, long - 3, 23, ink, 8) +
            strip(13, 36, long - 14, 16, steel, 4) +
            repeat(Math.floor(long / 12) - 1, (i) => stroke(`M${18 + i * 12} 39l2 10`, pearl, 4)) +
            stroke(`M14 29H${long - 5}`, pearl),
        )
      );
    case 'Flame':
      return (
        barrel(end - 20, v, paint, 3) +
        strip(179, 24, 44, 47, ink, 9) +
        strip(182, 26, 38, 40, paint, 7) +
        stroke(`M89 57 Q${135 + v * 8} 119 231 53`, ink, 7) +
        stroke(`M89 57 Q${135 + v * 8} 119 231 53`, brass, 3) +
        condenser(160, 32, paint, 3 + v) +
        group(
          end,
          0,
          plate('M-48 40L-16 31V62L-48 55', steel) +
            strip(-25, 29, 7, 35, paint) +
            plate('M-14 48L-5 39L0 44L13 43Q-1 59 -14 48', '#ff8750', 1) +
            stroke('M-12 47L2 46', '#ffe574', 4),
        )
      );
    case 'Marksman':
      return (
        barrel(end, v, paint) +
        plate('M151 38H215V54L190 61H155', steel) +
        strip(170, 41, 42, 6, paint) +
        stroke('M206 55L237 91M206 55L190 91M184 92H195M232 92H243', ink, 7) +
        stroke('M206 57L235 88M206 57L192 88', edge, 3) +
        strip(244, 39, 8, 17, paint)
      );
    default:
      return (
        barrel(end, v, paint) +
        plate(`M157 35h${long}l11 8v12l-9 6H163`, paint) +
        vents(177, Math.floor(long / 8) - 1, ink) +
        strip(173, 37, long - 13, 3, pearl) +
        (v === 3 || v === 4 ? plate('M175 60H191L183 79H168', steel) : '')
      );
  }
}

// Forged hardware telegraphs the new trait through shape as well as colour.
function press(end: number, effect: Effect) {
  const charge = '#7dffeb';
  let attachment: string;
  switch (effect) {
    case 'pierce':
      attachment =
        plate('M-39 28H-9L10 39H-37M-39 66H-9L10 55H-37', brass) +
        stroke('M-29 34H-12M-29 60H-12', pearl, 3);
      break;
    case 'chain':
      attachment =
        plate('M-33 43L-40 20H-14L5 33H-22L-18 46M-33 51L-40 74H-14L5 61H-22L-18 48', brass) +
        stroke('M-4 33L-13 47H1L-7 60', charge, 3);
      break;
    case 'frost':
      attachment =
        plate('M-35 31L-22 16L-11 26L0 18L6 47L0 76L-11 68L-22 78L-35 63', brass) +
        plate('M-24 32L-22 24L-5 33V61L-22 70L-24 60', charge);
      break;
    case 'burn':
      attachment =
        plate('M0 34L-13 20L-13 28L-34 19L-23 37H-11V57H-23L-34 75L-13 66V74L0 60', brass) +
        strip(-26, 36, 24, 22, ink, 6) +
        strip(-22, 39, 10, 16, charge) +
        plate('M0 45L6 39L7 46L13 49L1 54', '#ff9c47', 1);
      break;
    case 'burst':
      attachment =
        plate('M-25 25H-7L0 34V60L-7 69H-25', brass) +
        [-10, 10]
          .map((y) => strip(-17, 43 + y, 24, 8, ink) + strip(-14, 45 + y, 19, 3, charge))
          .join('');
      break;
    case 'drain':
      attachment =
        dot(-15, 47, 23, ink) +
        dot(-15, 47, 21, brass) +
        plate('M-15 29Q3 49 -15 61Q-33 49 -15 29', '#fc8596');
      break;
    case 'vortex':
      attachment =
        dot(-15, 47, 27, ink) +
        dot(-15, 47, 24, brass) +
        dot(-15, 47, 20, ink) +
        stroke('M-28 57C-46 27 4 22 -1 47C-4 65 -31 57 -17 45', charge, 4);
      break;
    case 'seek':
      attachment =
        plate('M-25 41L-32 13L-16 22L-13 32H0V62H-13L-16 72L-32 81L-25 53', brass) +
        dot(-8, 47, 14, ink) +
        dot(-8, 47, 12, charge);
      break;
    case 'split':
      attachment =
        plate('M-32 39L0 18L-2 32L-14 47L-2 62L0 76L-32 55', brass) +
        stroke('M-17 47L3 37M-17 47L3 57', charge, 4);
      break;
    case 'shove':
      attachment =
        plate('M-31 33H-15L-10 21H4L9 47L4 73H-10L-15 61H-31', brass) +
        stroke('M-4 29L0 47L-4 65', ink, 7) +
        stroke('M-4 29L0 47L-4 65', charge, 3);
      break;
    case 'bounce':
      attachment =
        plate('M-25 31L-2 19L10 31L-6 47L10 63L-2 75L-25 63', brass) +
        stroke('M-14 31L0 25L5 30M-14 63L0 69L5 64', ink, 3);
      break;
    default:
      attachment =
        plate('M-29 29L-43 17L-17 21L-11 27H-4V65H-11L-17 72L-43 76L-29 64', brass) +
        strip(-23, 32, 21, 29, ink, 3) +
        strip(-19, 35, 5, 23, charge) +
        strip(-8, 35, 4, 23, charge);
  }
  return group(end, 0, attachment + strip(-24, 43, 30, 8, ink, 2) + stroke('M-20 47H5', charge, 3));
}

function armour(family: string, paint: string) {
  switch (family) {
    case 'Launcher':
      return (
        plate('M71 38L84 27H145L161 34H94L84 43V59H71', paint) + stroke('M86 30H127', pearl, 2)
      );
    case 'Arc':
    case 'Frost':
    case 'Rail':
      return (
        plate('M93 27H145L162 44H107', ink) +
        stroke('M104 31H143L151 39H112Z', paint, 3) +
        stroke('M99 68H164L174 58', ink, 7) +
        stroke('M113 68H162L171 60', paint, 3)
      );
    case 'Flame':
      return (
        strip(44, 22, 36, 47, ink, 10) +
        strip(48, 25, 28, 42, paint, 8) +
        strip(47, 35, 30, 20, ink) +
        stroke('M53 30H65', pearl, 3) +
        plate('M60 37C44 59 78 55 63 41L61 46', brass, 1)
      );
    default:
      return '';
  }
}

// Each enamel transfer occupies a 60 × 24 plate. Keep its main graphic bold
// enough to survive downsampling to the pickup sprite. Small nicks are for the bench.
function enamel(v: number, color: string, forged: boolean) {
  const foil = forged ? '#7dffeb' : pearl;
  const line = forged ? brass : ink;
  const border = plate('M-1 6L4 0H59L55 19L50 24H2L-1 19', color, 2.4);
  switch (v) {
    case 0:
      // Painted bomber nose, a squinting eye and two rows of chipped teeth.
      return (
        border +
        plate('M2 2L21 6L16 10H9', ink, 1) +
        dot(14, 7, 1.7, foil) +
        plate('M4 12Q28 17 58 4L53 18Q18 28 4 12', '#be2c3f', 1.8) +
        plate('M12 14L17 18L20 14L25 19L28 13L34 18L36 11L42 16L44 9L49 14L55 6', foil, 0.6) +
        plate('M24 21L28 17L32 21L36 16L40 20L44 15L47 19L51 13L53 18', foil, 0.6)
      );
    case 1:
      // Comic inks, staggered halftone and a two-colour lightning strike.
      return (
        border +
        repeat(4, (row) =>
          repeat(4, (col) => dot(5 + col * 5 + (row % 2) * 2, 4 + row * 5, 2.1 - col * 0.4, ink)),
        ) +
        plate('M33 0H49L38 9L52 11L25 24L33 15H18', '#ed4264', 1.5) +
        plate('M29 0H44L33 9L46 10L20 23L28 13H15', foil, 1.6) +
        stroke('M50 4l4 -1M49 16l3 1', line, 1.6)
      );
    case 2:
      // Three claw cuts expose bright metal under the chipped finish.
      return (
        border +
        plate('M0 9L7 3H57L52 19L5 21', ink, 0) +
        repeat(3, (i) =>
          group(
            14 * i,
            0,
            plate('M7 23L15 11L13 12L24 1H32L22 10L25 9', color, 0) +
              stroke('M11 20L22 7M26 3h3', foil, 1.5),
          ),
        ) +
        stroke('M4 9l3 -3M4 16l2 -2M47 20l4 -3M43 5h2', edge, 1.6)
      );
    case 3:
      // Hand-painted deco wings with a graduated central stone.
      return (
        border +
        plate('M2 5L28 10L57 4L52 14L28 21L4 14', ink, 0) +
        stroke('M6 10L28 16L50 10M10 6L28 11L47 6', brass, 2) +
        plate('M29 0L38 11L29 23L20 11', foil, 1.7) +
        plate('M29 5L34 11L29 18L24 11', color, 1.5) +
        dot(28, 9, 1.7, pearl)
      );
    default:
      return (
        border +
        stroke('M1 12H34M41 12H54', ink, 13) +
        stroke('M2 8H53M3 16H51', foil, 3) +
        plate('M9 21L17 3H32L22 21', '#cc3656', 1) +
        plate('M29 21L37 3H52L42 21', ink, 1) +
        stroke('M17 18L23 6M37 18L43 6', foil, 2)
      );
  }
}
function decal(x: number, y: number, v: number, paint: string, forged: boolean, scale = 1) {
  return group(x, y, `<g transform="scale(${scale})">${enamel(v, paint, forged)}</g>`);
}

// Short, open stocks, tall stick magazines and a fist-sized pump grip.
function machinePistol(v: number, paint: string, forged: boolean) {
  if (v === 1)
    return (
      grip(paint, v) +
      magazine(4, paint) +
      barrel(280, 1, paint, 8) +
      plate('M36 25H64L72 35H102V56L44 82H30', steel, 3) +
      plate('M40 33H72L44 54', paint) +
      group(6, -5, sight(2, paint)) +
      plate('M73 30H193L208 43V58L175 65H88L71 49', paint, 3) +
      strip(80, 34, 103, 7, ink) +
      decal(107, 40, 0, paint, forged) +
      plate('M185 58L214 56L199 97H181', steel) +
      stroke('M198 64L191 89', paint, 4)
    );
  if (v === 4)
    return (
      plate('M25 32Q67 5 121 30L193 24L226 37V62L180 93H154L182 58H108L50 86H20', steel, 3) +
      plate('M33 38Q66 12 114 34L198 27L224 42H111L38 65', paint) +
      plate('M40 48L81 43L44 70', ink) +
      strip(18, 30, 12, 57, ink) +
      grip(paint, v) +
      plate('M123 61H188L165 79H126', ink) +
      stroke('M135 72H158', edge, 4) +
      strip(209, 34, 63, 24, ink) +
      strip(228, 37, 38, 5, edge) +
      strip(257, 30, 10, 32, paint) +
      strip(85, 12, 112, 23, ink, 6) +
      repeat(12, (i) => strip(91 + i * 8, 16, 5, 13, brass, 3)) +
      decal(119, 37, 2, paint, forged) +
      vents(189, 4, ink)
    );
  const stockwire =
    v === 3
      ? ''
      : stroke('M102 39L57 33H38V68L65 56H106', ink, 10) +
        stroke('M100 39L57 33H38V68L65 56H106', edge, 3) +
        strip(28, 25, 12, 54, ink, 4) +
        strip(29, 32, 5, 36, paint);
  const clip =
    v === 0
      ? dot(160, 82, 25, ink) +
        dot(160, 82, 21, paint) +
        dot(160, 82, 17, ink) +
        dot(160, 82, 12, steel) +
        dot(160, 82, 5, pearl) +
        repeat(
          7,
          (i) => `<g transform="rotate(${(i * 360) / 7} 160 82)">${dot(160, 68, 2, paint)}</g>`,
        )
      : plate('M139 61H159L174 101L154 106') +
        stroke('M147 70L157 97', edge, 4) +
        plate('M151 99L173 93L177 101L152 107', paint);
  const end = [266, 280, 260, 255, 272][v];
  return group(
    v === 3 ? -20 : 0,
    0,
    stockwire +
      grip(paint, v) +
      clip +
      barrel(end, v, paint, 1) +
      plate('M190 57H214L225 85L218 90H206L195 74') +
      (v === 2 ? plate('M185 26L194 15H216L222 33', paint) + stroke('M199 20H210', ink, 3) : '') +
      stroke('M202 67L210 83', paint, 4) +
      group(8, -3, sight(v % 3, paint)) +
      plate('M79 36L103 26H184L195 31H218V58L201 67H139L129 60H78L68 49', steel, 3) +
      plate('M73 40L103 27H184L196 33H221V51H177L162 42H105L91 51H72', paint) +
      stroke('M100 31H181M191 37H215', pearl, 3) +
      vents(189, 4, ink) +
      strip(82, 42, 24, 12, ink) +
      stroke('M86 46H98', edge, 3) +
      decal(115, 39, [1, 0, 4, 3, 2][v], paint, forged) +
      (v === 3 ? plate('M210 30L278 28H291V56H210', steel) + vents(226, 8, paint) : ''),
  );
}

// Deep butt, wrist stock and twin tubes. Two Tickets breaks the pump silhouette
// with a sawn-off double barrel. The shell rack follows the rear of the action.
function pumpAction(v: number, paint: string, forged: boolean, end: number) {
  const wood = ['#934525', '#755139', '#6d2e2b', '#76375a', '#8b5326'][v];
  if (v === 1)
    return (
      stock(1, paint) +
      grip(paint, 1) +
      barrel(end, v, paint, 6) +
      plate('M56 31H188L202 48L179 64H69L56 52', steel) +
      plate('M74 32L82 17H129L146 32', ink) +
      strip(87, 20, 34, 6, paint) +
      strip(63, 35, 46, 22, ink, 3) +
      repeat(
        4,
        (i) => strip(67 + i * 10, 38, 7, 15, '#d4382e') + strip(67 + i * 10, 48, 7, 6, brass),
      ) +
      drum(142, 79, 29, paint) +
      decal(116, 32, v, paint, forged) +
      plate('M179 34H231L242 52L224 68H208L215 90H193L178 62', paint, 3) +
      vents(190, 6, ink) +
      stroke('M195 66L202 83', ink, 4)
    );
  if (v === 3)
    return (
      plate('M16 34Q44 21 97 41L80 64Q41 58 16 76', wood, 3) +
      plate('M19 36Q42 30 80 43L19 52', paint) +
      stroke('M14 32V81', brass, 6) +
      stroke('M67 52C12 115 151 113 142 60M71 51Q47 92 110 64', ink, 9) +
      stroke('M67 52C12 115 151 113 142 60M71 51Q47 92 110 64', brass, 4) +
      strip(97, 30, end - 97, 31, ink) +
      strip(102, 35, end - 112, 8, edge) +
      strip(102, 49, end - 113, 6, brass) +
      plate('M71 40Q93 3 126 34L174 29L194 50L164 68H84L66 53', wood, 3) +
      decal(90, 36, v, paint, forged) +
      repeat(3, (i) =>
        group(
          143 + i * 27,
          0,
          plate('M2 39Q-6 27 11 12L18 29L12 40', paint) +
            plate('M2 53Q-6 64 11 81L18 61L12 53', paint),
        ),
      ) +
      strip(end - 19, 24, 13, 44, brass)
    );
  if (v === 4)
    return (
      stock(4, paint) +
      grip(paint, v) +
      group(4, -1, sight(3, paint)) +
      plate('M70 33H176L194 46L163 65H83L66 54', steel) +
      strip(158, 32, end - 158, 25, ink) +
      strip(166, 35, end - 180, 8, edge) +
      strip(175, 49, 66, 6, brass) +
      strip(137, 59, 22, 26, ink) +
      strip(140, 72, 16, 8, paint) +
      plate('M149 41H239L225 62L173 70H150', paint, 3) +
      vents(179, 7, ink) +
      strip(end - 33, 26, 32, 36, ink, 3) +
      strip(end - 29, 28, 7, 31, paint) +
      decal(78, 35, v, paint, forged)
    );
  const back =
    v === 2
      ? plate('M60 36L102 39L97 60Q69 70 65 97L32 91L48 62', wood, 3) +
        stroke('M42 86Q57 55 75 51', brass, 4) +
        dot(61, 70, 4, ink)
      : plate('M8 50L55 39L85 40L102 49L86 62Q61 67 54 82L12 91', wood, 3) +
        plate('M9 50L56 39H91L77 49L12 73', paint) +
        stroke('M19 77Q38 58 69 55M24 82Q46 61 62 61', ink, 2) +
        stroke('M20 54L56 44H73', pearl, 3) +
        dot(35, 64, 2, ink) +
        strip(5, 47, 13, 48, ink, 2) +
        strip(7, 52, 4, 37, steel);
  return (
    back +
    stroke('M85 57Q78 88 124 73L133 56M100 61Q101 71 109 69', ink, 5) +
    stroke('M85 63Q81 84 120 74M103 64Q105 69 109 69', edge, 2) +
    strip(113, 30, end - 113, 29, ink) +
    strip(143, 33, end - 147, 7, edge) +
    strip(149, 35, end - 163, 2, pearl) +
    strip(155, 45, end - 163, 9, steel) +
    strip(163, 46, end - 185, 3, edge) +
    strip(end - 18, 22, 11, 9, paint) +
    strip(end - 10, 29, 9, 32, ink) +
    strip(end - 19, 31, 5, 27, paint) +
    plate('M76 34L93 28H152L174 42L158 62H78L69 53', steel, 3) +
    strip(76, 34, 46, 23, ink, 4) +
    repeat(
      4,
      (i) =>
        strip(79 + 10 * i, 36, 8, 18, '#d4382e', 3) +
        strip(79 + 10 * i, 49, 8, 7, brass) +
        strip(80 + 10 * i, 37, 2, 10, pearl),
    ) +
    plate('M126 32H154L169 42H127', paint) +
    stroke('M131 49H150', ink, 7) +
    (v === 2
      ? plate('M154 53H210L193 68H151', wood) + decal(144, 43, v, paint, forged)
      : plate('M149 46H244L236 69L223 75H166L149 65', wood, 3) +
        vents(158, 3, brass) +
        decal(173, 47, v, paint, forged))
  );
}

// A carry handle and exposed brass belt feed into a broad ammunition box.
function beltFed(v: number, paint: string, forged: boolean, end: number) {
  return (
    stock(v, paint) +
    grip(paint, v) +
    stroke('M104 35L114 12H173L188 36', ink, 10) +
    stroke('M104 35L114 12H173L188 36', edge, 4) +
    strip(117, 5, 55, 14, ink, 4) +
    strip(122, 8, 42, 5, paint) +
    barrel(end, v, paint, 6) +
    plate('M62 37L80 26H199L212 31H247V65H203L188 72H128L114 62H64', steel, 3) +
    plate('M73 35L82 26H194L211 32H244L230 44H82', paint) +
    stroke('M86 30H188M217 35H234', pearl, 3) +
    strip(178, 45, 65, 15, ink) +
    vents(188, 7, edge) +
    stroke('M221 63L201 95M221 63L246 96M194 96H207M242 96H253', ink, 7) +
    stroke('M220 65L202 91M223 65L244 92', edge, 3) +
    plate('M114 53H188V96L177 106H119L109 96V71', steel, 3) +
    strip(114, 70, 69, 30, ink, 3) +
    decal(120, 73, [4, 0, 2, 1, 3][v], paint, forged) +
    strip(72, 39, 100, 20, ink, 5) +
    repeat(10, (i) =>
      group(
        77 + i * 9,
        42 + Math.round(10 * Math.sin(i * 0.37)),
        plate('M0 0H7V15L4 22L0 15', brass, 1.5) +
          strip(1, 4, 5, 4, steel) +
          strip(2, 9, 2, 6, pearl),
      ),
    )
  );
}

// Cartridge windows follow the rim of the pan, so it still reads as a
// drum if the housing obscures part of it.
function drum(x: number, y: number, r: number, paint: string) {
  return group(
    x,
    y,
    dot(0, 0, r, ink) +
      dot(0, 0, r - 3, paint) +
      dot(0, 0, r - 7, ink) +
      repeat(
        12,
        (i) =>
          `<g transform="rotate(${i * 30})">${strip(-2.5, 9, 5, r - 18, i % 3 === 0 ? pearl : brass, 2)}</g>`,
      ) +
      dot(0, 0, 10, steel) +
      dot(0, 0, 6, paint) +
      dot(0, 0, 3, ink),
  );
}

function heavyBody(v: number, paint: string, forged: boolean, end: number) {
  const tab = decal(92, 34, [4, 0, 2, 1, 3][v], paint, forged);
  const upper =
    plate('M57 34L80 25H168L183 35V58L170 67H87L59 54', steel, 3) +
    plate('M59 35L81 24H171L181 36H74', paint) +
    stroke('M87 28H149', pearl, 3) +
    strip(68, 40, 18, 9, ink) +
    strip(71, 42, 10, 3, edge) +
    tab;
  switch (v) {
    case 1:
      // Heat Check. Slotted furnace jacket and exposed ember fins.
      return (
        barrel(end, 1, paint, 8) +
        stock(1, paint) +
        grip(paint, v) +
        upper +
        plate('M158 25H240L254 36V59L234 69H155', ink) +
        repeat(6, (i) =>
          group(
            166 + 13 * i,
            0,
            plate('M0 36L8 19H14L12 47L4 68H-3', paint) + stroke('M3 47L9 29', pearl, 3),
          ),
        ) +
        drum(139, 78, 31, paint) +
        plate('M203 69H227L235 95H217', steel) +
        stroke('M216 74L223 89', paint, 3)
      );
    case 2:
      // Turnstile. A pan magazine sits on top, above an unusually long jacket.
      return (
        stock(2, paint) +
        grip(paint, v) +
        barrel(end, 2, paint, 4) +
        plate('M140 32H248L257 39V56L247 61H140', steel) +
        repeat(8, (i) => dot(179 + i * 9, 46, 4, ink) + dot(178 + i * 9, 45, 1.5, pearl)) +
        stroke('M234 59L210 92M234 59L254 93', ink, 8) +
        stroke('M234 59L210 92M234 59L254 93', edge, 3) +
        upper +
        plate('M46 12L71 5H173L195 12V23L166 30H70L46 24', ink) +
        strip(52, 12, 136, 10, paint, 4) +
        repeat(10, (i) => strip(68 + i * 11, 12, 5, 10, steel)) +
        plate('M133 65H167L160 82H140', paint) +
        strip(141, 69, 18, 5, ink)
      );
    case 3:
      // Stream Team. The four rotating barrels orbit a common shaft.
      return (
        plate('M25 34H85V62H57L25 79', steel) +
        strip(21, 27, 12, 55, ink) +
        strip(24, 32, 5, 40, paint) +
        grip(paint, v) +
        stroke('M61 43L75 11H144L162 34', ink, 11) +
        stroke('M63 43L77 11H140L160 34', paint, 5) +
        strip(81, 4, 46, 15, steel, 5) +
        plate('M105 57H180V99L164 106H113', steel, 3) +
        repeat(
          5,
          (i) => strip(119 + i * 11, 69, 7, 26, ink) + strip(120 + i * 11, 71, 4, 17, brass),
        ) +
        repeat(4, (i) =>
          group(
            155,
            19 + i * 15,
            strip(0, 0, end - 155, 13, ink, 3) +
              strip(1, 2, end - 160, 6, edge) +
              strip(1, 3, end - 165, 2, pearl),
          ),
        ) +
        upper +
        [155, 201, 249]
          .map((x, i) =>
            group(
              x,
              0,
              strip(-3, 13, i === 0 ? 31 : 18, 70, ink, 5) +
                strip(0, 17, i === 0 ? 21 : 9, 61, paint, 4) +
                repeat(4, (j) => strip(1, 24 + j * 13, i === 0 ? 18 : 7, 5, steel)),
            ),
          )
          .join('')
      );
    case 4:
      // Side B. Duplex barrels and a vinyl record spool.
      return (
        stock(4, paint) +
        grip(paint, v) +
        repeat(2, (i) =>
          group(
            162,
            21 + i * 30,
            strip(0, 0, end - 162, 22, ink, 3) +
              strip(6, 4, end - 179, 11, steel) +
              strip(11, 5, end - 191, 4, edge) +
              strip(end - 200, -3, 39, 27, ink, 5) +
              strip(end - 196, -1, 9, 23, paint) +
              repeat(3, (j) => strip(end - 183 + j * 7, 4, 4, 12, steel)),
          ),
        ) +
        upper +
        plate('M157 17H205L217 30V66L204 78H157', paint, 3) +
        strip(165, 24, 32, 46, ink, 4) +
        repeat(5, (i) => strip(170, 30 + i * 8, 23, 4, edge)) +
        dot(134, 79, 30, ink) +
        repeat(
          3,
          (i) => dot(134, 79, 27 - i * 6, i === 0 ? paint : steel) + dot(134, 79, 25 - i * 6, ink),
        ) +
        dot(134, 79, 11, brass) +
        dot(134, 79, 3, ink) +
        tab
      );
    default:
      return beltFed(v, paint, forged, end);
  }
}

function sixShooter(v: number, paint: string, forged: boolean) {
  const metal = forged ? brass : [brass, edge, '#cecddb', '#c9a578', steel][v];
  const end = [265, 225, 255, 250, 278][v];
  const body =
    stroke('M112 52Q113 94 162 71L169 47M136 55Q128 65 139 69', ink, 5) +
    stroke('M114 64Q123 84 157 72M132 61Q132 67 139 69', metal, 2) +
    plate('M86 41L126 49L99 69Q92 89 104 102H55Q47 87 75 56', metal, 3) +
    plate('M82 54L106 57Q79 79 96 97H61Q57 81 82 54', paint) +
    stroke('M65 88Q71 69 86 62', pearl, 3) +
    dot(79, 81, 5, ink) +
    dot(79, 81, 2, brass) +
    plate('M81 44L56 18L69 19L89 30H136L150 43L117 62L72 58', metal, 3) +
    plate(`M132 25H${end - 18}L${end - 11} 14H${end}V53H164L151 60H132`, metal, 3) +
    strip(156, 30, end - 169, 6, ink) +
    strip(160, 30, end - 189, 2, pearl) +
    strip(151, 41, end - 158, 8, steel) +
    strip(end - 10, 25, 7, 27, ink) +
    plate('M99 18H149L157 29V54L149 65H99L89 54V30', ink, 3) +
    plate('M101 20H145L151 25V58L144 63H100L95 57V26', paint) +
    repeat(
      3,
      (i) => strip(101, 25 + 12 * i, 42, 9, ink, 5) + strip(104, 26 + 12 * i, 34, 3, pearl),
    ) +
    dot(83, 46, 6, ink) +
    dot(83, 46, 3, brass) +
    decal(159, 35, [3, 4, 1, 0, 2][v], paint, forged, 0.83) +
    (v === 2
      ? group(13, -9, sight(0, paint))
      : v === 4
        ? strip(204, 54, 56, 8, ink) + strip(212, 55, 33, 3, paint)
        : '');
  return { body, end };
}
function panelArt(gun: Gun, v: number, paint: string, forged: boolean) {
  const { family, evoEffect } = gun;
  if ((family === 'Pistol' && gun.id !== 'pistol') || ['Laser', 'Ray', 'Oddity'].includes(family))
    return exoticArt(gun, v, forged);
  if (family === 'Pistol') return smallArm(paint);
  if (family === 'Revolver') {
    const { body, end } = sixShooter(v, paint, forged);
    return group(Math.round((265 - end) / 2), 0, body + (forged ? press(end, evoEffect) : ''));
  }
  if (family === 'SMG')
    return (
      machinePistol(v, paint, forged) +
      (forged ? press([266, 280, 260, 271, 272][v], evoEffect) : '')
    );
  const end = (family === 'Rail' || family === 'Marksman' ? 304 : 295) - [0, 15, 3, 20, 6][v];
  const mod = forged ? press(end, evoEffect) : '';
  if (family === 'Shotgun')
    return group(
      v === 2 ? 4 : 10,
      0,
      pumpAction(v, paint, forged, v === 2 ? 253 : end) +
        (forged ? press(v === 2 ? 253 : end, evoEffect) : ''),
    );
  if (family === 'LMG') return group(6, 0, heavyBody(v, paint, forged, end) + mod);
  const optic = family === 'Marksman' ? 3 : [2, 1, 0, 3, 2][v];
  const mag = family === 'Launcher' ? 2 : family === 'Flame' ? 3 : v;
  const rifle = family === 'Rifle';
  const custom = rifle
    ? decal(120, 42, v, paint, forged) +
      (v === 0
        ? plate('M205 36L217 16H225L236 42H226L220 28L214 36', steel) +
          stroke('M209 33L219 19H223L231 37', edge, 2)
        : '') +
      (v === 1 ? plate('M183 60H203L214 86H197', steel) + stroke('M194 64L201 80', paint, 3) : '') +
      (v === 2 ? stroke('M192 37L182 56M201 37L191 56M210 37L200 56', pearl, 4) : '') +
      (v === 4
        ? strip(231, 31, 49, 30, ink, 3) + strip(234, 34, 42, 9, paint) + vents(248, 4, edge)
        : '')
    : decal(
        119,
        44,
        (v +
          (family === 'Arc'
            ? 1
            : family === 'Frost'
              ? 3
              : family === 'Rail'
                ? 2
                : family === 'Marksman'
                  ? 4
                  : 0)) %
          5,
        paint,
        forged,
        0.82,
      );
  return group(
    Math.round((298 - end - (v === 3 ? 23 : 0)) / 2),
    0,
    stock(v, paint) +
      grip(paint, v) +
      magazine(mag, paint) +
      upper(family, v, paint, end) +
      sight(optic, paint) +
      receiver(paint, v, forged) +
      armour(family, paint) +
      custom +
      mod,
  );
}

const trimById = new Map(guns.map((gun, index) => [gun.id, index % 5]));
const drawings = new WeakMap<Gun, { stock?: string; forged?: string }>();

export function gunArt(gun: Gun, upgraded = false): string {
  const variant = upgraded ? 'forged' : 'stock';
  const cache = drawings.get(gun) ?? {};
  if (cache[variant]) return cache[variant];

  const color = /^#[a-f0-9]{6}$/i.test(gun.color) ? gun.color : edge;
  const v = trimById.get(gun.id) ?? 0;
  const content = panelArt(gun, v, color, upgraded);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 112" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${content}</svg>`;
  cache[variant] = svg;
  drawings.set(gun, cache);
  return svg;
}
