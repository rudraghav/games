import type { Effect, Gun } from './types';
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
        plate('M143 57H159L152 101H133') + stroke('M147 69L141 90', edge, 3) + strip(131, 96, 23, 6, paint)
      );
  }
}
function sight(variant: number, paint: string) {
  if (variant === 0) return plate('M99 35L106 24H121L129 35') + strip(109, 27, 10, 4, paint);
  if (variant === 1)
    return stroke('M91 33V22H146L151 34', ink, 6) + strip(88, 17, 49, 5, steel) + strip(98, 18, 26, 2, paint);
  if (variant === 2)
    return plate('M107 35V17H128L135 35', ink) + strip(111, 20, 14, 11, paint) + strip(111, 20, 10, 4, pearl);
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
function smallArm(paint: string, variant: number, revolver: boolean) {
  const end = revolver ? [250, 225, 230, 238, 260][variant] : 238;
  const start = 158;
  return group(
    (236 - end) / 2,
    0,
    stroke('M110 57Q113 94 151 70L154 56M132 57Q125 65 132 69', ink, 5) +
      plate('M80 43L114 41L132 58L109 76L101 101H68L76 74L89 58') +
      plate('M90 60H114L104 74L95 94H76L81 77', paint) +
      dot(94, 71, 3, ink) +
      dot(88, 87, 3, ink) +
      stroke('M77 88L84 69', pearl) +
      plate('M80 35L66 23L79 21L97 35', steel) +
      strip(end - 21, 22, 10, 11, ink) +
      plate(`M83 30H${end - 5}L${end} 36V54H155L142 62H82L73 50`, steel) +
      plate(`M84 30H${end - 4}L${end} 40H77`, paint) +
      strip(89, 32, end - 102, 3, pearl) +
      strip(start, 42, end - start - 5, 7, ink) +
      strip(end - 10, 29, 8, 29, ink) +
      repeat(variant + 2, (i) => stroke(`M${164 + i * 8} 44v3`, paint, 4)) +
      (revolver
        ? plate('M100 33H145L150 39V56L144 63H101L94 53V39', brass) +
          repeat(3, (i) => strip(104, 37 + i * 8, 33, 5, ink, 2) + strip(104, 37 + i * 8, 25, 2, pearl)) +
          dot(144, 47, 3, ink)
        : strip(110, 35, 39, 12, ink) + strip(112, 37, 29, 8, brass)) +
      (variant === 2 ? group(9, -4, sight(0, paint)) : '') +
      (variant === 3 ? strip(158, 54, 52, 9, ink) + strip(161, 55, 40, 3, edge) : '') +
      (variant === 4 ? group(0, -4, sight(2, paint)) : ''),
  );
}

// Coils, pressure tanks and exposed rails distinguish the elemental guns even
// when their colours are hard to tell apart on a small screen.
function upper(family: string, v: number, paint: string, end: number) {
  const long = [72, 43, 56, 32, 64][v];
  const pump =
    plate(`M155 50h${long + 4}l-9 15H162`, paint) +
    repeat(Math.floor(long / 8) - 1, (i) => stroke(`M${169 + i * 8} 54l-2 7`, ink, 3));
  switch (family) {
    case 'SMG':
      return (
        barrel(end, v, paint) +
        plate(`M153 38h${long - 8}v20l-13 8H150`, paint) +
        vents(177, Math.floor(long / 8) - 3, ink) +
        plate('M174 62H188L197 82L184 86', steel)
      );
    case 'Shotgun':
    case 'Scatter':
      return (
        barrel(end, v, paint, 3) +
        strip(180, 48, end - 185, 11, ink) +
        strip(180, 50, end - 190, 4, edge) +
        strip(end - 18, 31, 8, 7, paint) +
        pump +
        (family === 'Scatter'
          ? group(
              end - 48,
              0,
              plate('M0 37L40 23H48V72H40L0 57', paint) +
                stroke('M11 38L38 29', pearl) +
                stroke('M10 47H38M10 53L38 62', ink, 4) +
                strip(41, 21, 10, 53, ink, 2),
            )
          : '')
      );
    case 'Launcher':
      return (
        plate(`M145 31H${end - 6}V62H145`, steel) +
        strip(160, 33, end - 168, 9, edge) +
        strip(end - 21, 28, 22, 39, ink, 5) +
        strip(end - 18, 31, 8, 32, paint) +
        strip(end - 18, 33, 8, 4, pearl) +
        condenser(168, 31, paint, v + 4) +
        strip(192, 65, 11, 17, ink) +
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
          plate('M3 34L14 26H33L53 36H24L14 43V50L24 57H53L33 67H14L3 60', steel) +
            stroke('M12 36L24 31H33M12 57L24 62H33', paint, 4) +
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
            strip(8, 33, long - 3, 23, ink, 8) +
            strip(13, 36, long - 14, 16, steel, 4) +
            repeat(Math.floor(long / 12) - 1, (i) => stroke(`M${18 + i * 12} 39l2 10`, pearl, 4)) +
            stroke(`M14 29H${long - 5}`, pearl),
        )
      );
    case 'Flame':
      return (
        barrel(end - 20, v, paint, 3) +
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
    case 'LMG':
      return (
        barrel(end, v, paint, 3) +
        plate(`M157 32h${long + 9}l7 11v19H157`, steel) +
        vents(178, Math.floor(long / 8), ink) +
        strip(173, 35, long - 8, 5, paint) +
        stroke('M204 63L226 87M204 63L216 90', ink, 4)
      );
    case 'Marksman':
      return (
        barrel(end, v, paint) +
        plate('M151 38H215V54L190 61H155', steel) +
        strip(170, 41, 42, 6, paint) +
        stroke(`M208 57L${227 + v * 5} 80M208 57L${212 + v * 5} 81`, ink, 4)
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
        plate('M-39 28H-9L10 39H-37M-39 66H-9L10 55H-37', brass) + stroke('M-29 34H-12M-29 60H-12', pearl, 3);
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
        [-10, 10].map((y) => strip(-17, 43 + y, 24, 8, ink) + strip(-14, 45 + y, 19, 3, charge)).join('');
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
    case 'LMG':
      return (
        plate('M85 46H119L130 65H84', steel) +
        strip(91, 50, 31, 13, ink) +
        repeat(5, (i) => strip(92 + i * 6, 52, 4, 13, brass, 2))
      );
    case 'Launcher':
      return plate('M71 38L84 27H145L161 34H94L84 43V59H71', paint) + stroke('M86 30H127', pearl, 2);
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
    case 'Shotgun':
      return (
        strip(85, 40, 34, 17, ink, 2) +
        repeat(4, (i) => strip(88 + i * 8, 42, 6, 13, '#e65839') + strip(88 + i * 8, 52, 6, 5, brass))
      );
    default:
      return '';
  }
}

const trimById = new Map(guns.map((gun, index) => [gun.id, index % 5]));
const drawings = new WeakMap<Gun, { stock?: string; forged?: string }>();

export function gunArt(gun: Gun, upgraded = false): string {
  const variant = upgraded ? 'forged' : 'stock';
  const cache = drawings.get(gun) ?? {};
  if (cache[variant]) return cache[variant];
  const { family, evoEffect } = gun;
  const color = /^#[a-f0-9]{6}$/i.test(gun.color) ? gun.color : edge;
  const v = trimById.get(gun.id) ?? 0;
  const short = family === 'Revolver' || family === 'Pistol';
  const optic =
    family === 'Marksman' ? 3 : family === 'Shotgun' || family === 'SMG' ? v % 3 : [2, 1, 0, 3, 2][v];
  const end = (family === 'SMG' ? 250 : family === 'Rail' ? 304 : 295) - [0, 15, 3, 20, 6][v];
  const back = family === 'SMG' ? [3, 1, 3, 4, 2][v] : v;
  const mag =
    family === 'LMG' || family === 'SMG'
      ? [2, 3, 1, 2, 4][v]
      : family === 'Launcher'
        ? 2
        : family === 'Flame'
          ? 3
          : v;
  const sidearm = family === 'Pistol';
  const content = short
    ? smallArm(color, v, !sidearm) +
      (upgraded && !sidearm ? press([243, 231, 233, 237, 248][v], evoEffect) : '')
    : group(
        Math.round((298 - end - (back === 3 ? 23 : 0)) / 2),
        0,
        stock(back, color) +
          grip(color, v) +
          (family === 'Shotgun' && v !== 2 ? '' : magazine(mag, color)) +
          upper(family, v, color, end) +
          sight(optic, color) +
          receiver(color, v, upgraded) +
          armour(family, color) +
          (upgraded ? press(end, evoEffect) : ''),
      );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 112" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${content}</svg>`;
  cache[variant] = svg;
  drawings.set(gun, cache);
  return svg;
}
