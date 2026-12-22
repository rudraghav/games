import type { Gun } from './types';

// Local paths and solid inks keep the same silhouette at the armory and pickup scales.
const ink = '#10131e',
  gunmetal = '#48536a',
  silver = '#a9bdcc',
  cream = '#fff1cd';
const amber = '#ffaf32',
  mint = '#75ffdb',
  scarlet = '#e34041';
const panel = (d: string, color = gunmetal, weight = 2.6) =>
  `<path d="${d}Z" fill="${color}" stroke="${ink}" stroke-width="${weight}"/>`;
const line = (d: string, color = ink, width = 3) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const disk = (x: number, y: number, r: number, color: string, border = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${ink}" stroke-width="${border}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, color: string, width = 3) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const place = (x: number, y: number, body: string, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})">${body}</g>`;
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('');
const cuts = (x: number, y: number, n: number, paint = ink) =>
  place(
    x,
    y,
    repeat(n, (i) => line(`M${i * 7} 0l-4 8`, paint, 3.6)),
  );
const pin = (x: number, y: number) => disk(x, y, 3.5, ink) + disk(x, y - 0.4, 1.8, silver);
function grip(x: number, y: number, paint: string, forged: boolean) {
  return place(
    x,
    y,
    line('M10 1H57V13L51 21H23M37 0Q35 12 43 13', ink, 5) +
      line('M54 13L50 18H34', silver, 1.7) +
      panel('M0 0H32L26 13L22 19L17 28L14 39L19 43L15 49H-18L-22 43L-6 12Z', gunmetal) +
      panel('M0 9H20L5 41H-14Z', paint) +
      line('M-4 21L11 17M-7 27L8 23M-10 33L5 29', ink, 2) +
      line('M-17 45H13', forged ? amber : silver, 3) +
      pin(6, 14),
  );
}
function plasma(x: number, y: number, r: number, paint: string) {
  return place(
    x,
    y,
    `<g transform="scale(${r / 20})">` +
      disk(0, 0, 20, paint, 3) +
      panel('M-16 4Q-6 21 17 -3Q13 14 0 17Q-14 16 -16 4', ink, 0) +
      line('M-13 -6Q-10 -14 -2 -14', cream, 4) +
      disk(7, -12, 2, cream) +
      disk(-4, 2, 4, cream) +
      '</g>',
  );
}

function pistol(v: number, paint: string, f: boolean) {
  const edge = f ? amber : silver;
  const lower =
    grip(v === 2 ? 100 : 105, 54, paint, f) +
    panel('M76 36H199L208 44L199 59H148L136 62H92L75 53', gunmetal) +
    pin(109, 53) +
    line('M124 53H156', edge, 3);
  switch (v) {
    case 0:
      return (
        lower +
        panel('M77 18H101L108 24H217L223 15H233V43L224 48H78L69 36', paint) +
        panel('M74 34H155L146 44H77', ink) +
        line('M93 28H213', cream, 2) +
        cuts(91, 36, 6, edge) +
        cuts(182, 34, 5) +
        panel('M175 48H226L219 60H170', ink) +
        line('M183 54H216', paint, 4) +
        panel('M119 59L161 55L213 81L156 68', edge) +
        (f
          ? panel('M212 19L280 12L270 26H243V39H272L282 49L214 51', amber) +
            line('M232 32H271', mint, 5) +
            cuts(225, 21, 3) +
            panel('M79 23L57 6L94 12L107 24', amber)
          : '')
      );
    case 1:
      return (
        lower +
        panel('M92 43L71 27L60 12L91 17L126 30', edge) +
        panel('M88 28H149L170 20H226L239 30V57H152L92 45', paint) +
        disk(134, 39, 25, ink) +
        disk(134, 39, 21, edge) +
        disk(134, 39, 16, gunmetal) +
        repeat(6, (i) => place(134, 39, disk(0, 11, 4, ink) + disk(0, 11, 2.2, paint), i * 60)) +
        pin(134, 39) +
        line('M165 32H226M163 48H227', ink, 8) +
        line('M170 30H224M170 46H224', cream, 2) +
        panel('M225 20H246V57H225', edge) +
        line('M237 25V51', ink, 4) +
        cuts(175, 37, 4, edge) +
        (f
          ? repeat(2, (i) =>
              place(245, 24 + 16 * i, panel('M0 0H50L44 12H0', amber) + cuts(27, 2, 3)),
            ) + panel('M162 23L184 7H221L202 21', mint)
          : '')
      );
    case 2:
      return (
        lower +
        panel('M74 24L87 13H141L168 21H207V49H70', gunmetal) +
        panel('M70 32L77 19H156L168 31H136L121 44H70', paint) +
        line('M82 24H141', cream, 2) +
        cuts(87, 30, 5) +
        panel('M169 31H220V49H169', edge) +
        panel('M158 48H192L203 82L174 90L161 73', paint) +
        cuts(172, 64, 4) +
        pin(186, 81) +
        (f
          ? disk(186, 72, 30, ink) +
            disk(186, 72, 25, amber) +
            disk(186, 72, 19, gunmetal) +
            plasma(186, 72, 12, mint) +
            panel('M206 23L288 27V47L213 54L205 47', gunmetal) +
            cuts(227, 34, 8, amber)
          : panel('M202 23H234L245 32V48L231 55H202', paint) + cuts(217, 34, 4))
      );
    case 3:
      return (
        lower +
        panel('M74 41Q86 16 130 28L156 22H264L271 36L254 46H114L85 53', paint) +
        line('M150 35H260', ink, 8) +
        line('M170 33H259', cream, 2) +
        panel('M100 26V15H118L125 27M152 25V16H177V24', gunmetal) +
        panel('M81 8H112L123 13H162L176 7H205V24H176L163 19H121L112 24H81', edge) +
        line('M93 12V21M182 10V20M194 10V20', ink, 4) +
        cuts(91, 34, 3, ink) +
        pin(118, 40) +
        panel('M212 25H275L280 31V46H212', ink) +
        line('M217 30H273', silver, 3) +
        line('M223 35V42M232 35V42M241 35V42', paint, 2) +
        (f
          ? panel('M159 49H246L298 65L221 61L184 74', amber) +
            panel('M240 20L296 12L304 25L272 44H242', gunmetal) +
            cuts(262, 23, 5, mint)
          : '')
      );
    default:
      return (
        lower +
        panel('M64 19H192L207 37L185 54H71L57 42', gunmetal) +
        panel('M67 25H139L130 46H63', paint) +
        cuts(82, 31, 6) +
        panel('M153 11H226L243 23V57L223 68H149L134 52V25', paint) +
        repeat(3, (i) =>
          place(157, 20 + i * 14, line('M0 0H81', ink, 9) + line('M4 -2H71', edge, 2)),
        ) +
        panel('M197 9L214 9L222 68H201', edge) +
        pin(207, 18) +
        pin(211, 59) +
        (f
          ? repeat(3, (i) =>
              place(243, 15 + i * 15, panel('M0 0H34L55 11H0', amber) + line('M0 6H27', ink)),
            ) + panel('M66 16L25 7L51 31L20 36L64 48', amber)
          : '')
      );
  }
}

// Crystal cores sit in open rails, with an unobstructed optical axis.
function laser(v: number, p: string, f: boolean) {
  const hot = f ? amber : p;
  const stocks = [
    'M11 22H88L120 37L93 58H56L15 83H7',
    'M10 45L63 20H87L125 59H83L21 78L39 50',
    'M8 69L19 32H102V54H47L27 79H8',
    'M11 26H55L74 38H99L82 57L39 47L12 77',
    'M5 17L54 15L113 45L83 69L38 61L12 91L22 41',
  ];
  const stock =
    panel(stocks[v], gunmetal) +
    line(
      [
        'M16 29H83L98 37',
        'M23 45L66 26H83',
        'M18 57L24 39H74',
        'M18 32H48L71 43',
        'M16 22H54L89 40',
      ][v],
      hot,
      6,
    ) +
    line('M31 41L54 43', ink, 4) +
    pin(42, 43);
  const core =
    stock +
    grip(92, 54, p, f) +
    panel('M68 42L95 29H137L163 40L152 64H75L63 53', p) +
    panel('M82 43H135L124 57H76', ink) +
    cuts(93, 46, 5, f ? mint : silver) +
    line('M94 34H126', cream, 2);
  const ray =
    line('M140 46H291', ink, 12) + line('M140 46H291', p, 8) + line('M140 46H294', cream, 2);
  const crystal =
    panel('M135 46L172 20L201 35L218 46L183 75L145 61', p) +
    panel('M135 46L179 38L218 46L171 55', cream, 1) +
    line('M172 20L179 38L201 35M171 55L183 75', ink, 2);
  switch (v) {
    case 0:
      return (
        core +
        ray +
        panel('M115 35L154 19L269 27L298 37H162L141 44', silver) +
        panel('M137 59H260L236 71H169L148 88', gunmetal) +
        line('M154 30H238M171 64H209', p, 5) +
        cuts(204, 28, 5) +
        panel('M244 37L255 22H279L267 37M239 54H272L278 68H259', hot) +
        (f
          ? panel('M78 32L130 6L195 8L136 23M158 76L247 74L296 58L258 85L196 90', amber) +
            cuts(116, 13, 3)
          : '')
      );
    case 1:
      return (
        core +
        ray +
        crystal +
        panel('M195 31L230 16H273L296 36H251L224 29L209 41', silver) +
        panel('M194 76L224 60H284L261 75H230L208 88', p) +
        line('M224 52L278 62', scarlet, 3) +
        line('M221 40L278 29', mint, 3) +
        (f
          ? place(180, 0, '<g transform="scale(.5)">' + crystal + '</g>') +
            '<g transform="translate(180 55) scale(.5)">' +
            crystal +
            '</g>' +
            cuts(238, 18, 4)
          : '')
      );
    case 2:
      return (
        core +
        ray +
        repeat(12, (i) => place(167, 45, panel('M-6 -22L0 -40L7 -21', hot), 30 * i)) +
        plasma(167, 45, 29, p) +
        panel('M215 25L240 18L261 29H283V62H258L237 76L215 64', silver) +
        line('M222 46H281', ink, 13) +
        line('M222 46H284', hot, 5) +
        repeat(3, (i) =>
          place(231 + i * 14, 46, oval(0, 0, 6, 24, ink, 6) + oval(0, 0, 6, 24, p, 3)),
        ) +
        (f
          ? repeat(5, (i) => place(276, 46, panel('M0 -7L39 0L0 6', amber), i * 34 - 68)) +
            line('M116 27L92 10L55 9', amber, 7)
          : '')
      );
    case 3:
      return (
        core +
        line('M128 45L168 18H285M128 49L168 78H285', ink, 13) +
        line('M125 43L167 17H285M125 48L168 76H285', silver, 5) +
        repeat(f ? 5 : 3, (i) => {
          const y = 19 + i * (f ? 14 : 28);
          return (
            line(`M145 45L194 ${y}H297`, p, 5) +
            line(`M145 45L194 ${y}H297`, cream, 1.5) +
            plasma(285, y, 8, hot)
          );
        }) +
        panel('M183 12H199L190 37V56L199 83H183L172 60V36', hot) +
        pin(182, 46)
      );
    default:
      return (
        core +
        ray +
        repeat(
          2,
          (i) =>
            `<g transform="${i ? 'translate(0 92) scale(1 -1)' : ''}">` +
            panel('M102 31L149 10H223L278 26L303 13L282 41L208 36L167 23L128 40', gunmetal) +
            line('M144 19L202 20L254 32', hot, 5) +
            cuts(172, 18, 5) +
            (f ? panel('M206 13L231 5L277 18L293 6L275 26', amber) : '') +
            '</g>',
        ) +
        plasma(176, 46, 19, p) +
        plasma(230, 46, 12, hot) +
        plasma(277, 46, 8, cream)
      );
  }
}

function raygun(v: number, p: string, f: boolean) {
  const edge = f ? amber : silver;
  const body =
    grip(85, 56, p, f) +
    panel('M48 56Q48 13 122 26L191 41V61L109 72Q51 71 48 56', edge) +
    panel('M48 47Q58 17 129 29L177 41Q105 37 93 51L68 67Q49 62 48 47', p) +
    line('M62 38Q74 28 108 30', cream) +
    cuts(105, 48, 6) +
    pin(78, 52) +
    line('M150 50H266', ink, 16) +
    line('M150 47H267', edge, 6);
  const rings = (x: number, y: number, r: number, n: number) =>
    repeat(n, (i) =>
      place(
        x + i * 16,
        y,
        oval(0, 0, 6, r - i * 3, ink, 8) + oval(0, 0, 6, r - i * 3, i % 2 ? p : edge, 4),
      ),
    );
  switch (v) {
    case 0:
      return (
        body +
        plasma(124, 30, 24, p) +
        panel('M48 43Q122 11 196 43Q115 68 48 43', edge) +
        repeat(7, (i) => disk(68 + i * 18, 41, 4, f ? mint : p, 2)) +
        rings(193, 50, 29, 4) +
        plasma(271, 50, 16, p) +
        (f ? place(271, 50, oval(0, 0, 38, 12, amber, 5), -32) + plasma(35, 47, 14, mint) : '')
      );
    case 1:
      return (
        body +
        panel('M44 52L14 8L109 25L59 40M51 53L17 85L71 69', p) +
        line('M35 21L57 26', cream) +
        pin(48, 30) +
        line('M40 69L51 61', edge, 3) +
        rings(165, 50, 21, 3) +
        plasma(238, 50, 34, p) +
        place(238, 50, oval(0, 0, 58, 13, ink, 7) + oval(0, 0, 58, 13, edge, 3), -21) +
        (f ? place(238, 50, oval(0, 0, 60, 13, amber, 5), 32) + plasma(296, 50, 10, mint) : '')
      );
    case 2:
      return (
        body +
        panel('M62 24L90 12H136L157 30', p) +
        panel(
          'M142 31L171 11L198 17L222 10L249 30L284 31L301 51L274 70L251 67L224 86L209 68L187 90L162 66L143 59',
          p,
        ) +
        panel('M166 46L199 19L224 49L194 61', cream) +
        line('M228 25L268 46L239 65M257 51H281', cream, 5) +
        line('M174 45L195 39L198 20M195 39L213 45M195 39L191 59M232 74L243 64', silver, 3) +
        rings(145, 50, 30, 2) +
        (f ? repeat(3, (i) => place(219, 49, panel('M18 -8L92 0L20 8', amber), i * 24 - 24)) : '')
      );
    case 3:
      return (
        body +
        line('M109 28Q112 3 158 11L201 38M145 64Q193 94 211 55', ink, 10) +
        line('M109 28Q112 3 158 11L201 38M145 64Q193 94 211 55', p, 4) +
        panel('M149 39H188L266 13V87L191 62H149', gunmetal) +
        line('M171 48L252 30M171 56L253 70', p, 6) +
        oval(266, 50, 16, 37, ink, 9) +
        oval(266, 50, 16, 37, edge, 5) +
        plasma(270, 50, 19, p) +
        (f ? rings(288, 50, 32, 2) + plasma(132, 21, 12, amber) : '')
      );
    default:
      return (
        body +
        repeat(3, (i) =>
          place(60, 34, line('M0 0L-29 -9', edge, 5) + plasma(-32, -9, 7, p), i * 26 - 29),
        ) +
        rings(157, 50, 22, 2) +
        panel(
          'M190 49Q170 18 205 23Q215 2 242 17Q272 5 280 32Q305 47 282 66Q277 91 244 82Q207 96 203 71Q182 71 190 49',
          p,
        ) +
        line(
          'M209 28Q221 21 226 37Q206 49 215 58Q228 77 234 59M248 19Q235 31 249 44Q259 59 251 76M273 35Q260 36 272 52L264 61',
          ink,
          5,
        ) +
        (f
          ? plasma(214, 44, 18, amber) + plasma(258, 44, 21, mint) + line('M234 69H273', cream, 5)
          : '')
      );
  }
}

function oddity(v: number, p: string, f: boolean) {
  const edge = f ? amber : silver;
  const body =
    grip(93, 56, p, f) +
    panel('M12 31L51 22L91 38L124 25L173 32V65L109 62L99 69H69L50 55L13 77', gunmetal) +
    panel('M15 35L48 28L83 44L71 54L49 44L13 56', p) +
    line('M17 38L51 32', cream) +
    pin(33, 45) +
    panel('M72 52L99 32L153 28L179 63H81', p) +
    cuts(104, 44, 6) +
    line('M81 57H122', ink);
  switch (v) {
    case 0: {
      const saw =
        repeat(16, (i) => place(0, 0, panel('M-11 -30L5 -47L6 -30', edge, 2), i * 22.5)) +
        disk(0, 0, 33, silver, 3) +
        disk(0, 0, 25, gunmetal, 3) +
        repeat(8, (i) => place(0, 0, disk(0, 19, 4, ink), 45 * i)) +
        plasma(0, 0, 12, p);
      return (
        body +
        line('M122 34L267 44M132 63H260', ink, 13) +
        (f ? place(261, 57, saw) : panel('M243 31L292 22L266 52L303 81L224 76', p)) +
        place(f ? 182 : 209, 54, saw) +
        panel('M136 30L167 44L203 48L197 61H171L143 77H119L151 54', p) +
        pin(189, 54)
      );
    }
    case 1: {
      const can =
        panel('M-44 -22H40L49 -16V17L39 23H-44L-51 18V-16', scarlet) +
        line('M-50 -20V20M49 -19V18', silver, 6) +
        panel('M-44 6Q-19 -22 5 -4T42 -14V3Q20 25 -4 10T-44 17', cream, 1) +
        line('M-41 -16H25', cream, 2) +
        disk(31, 15, 3, amber);
      return (
        body +
        panel('M97 30L113 17H243L274 29L268 76H144L116 63', edge) +
        (f ? place(197, 29, can, -3) + place(202, 78, can, 2) : place(196, 47, can)) +
        panel('M133 15H147L155 79H137M238 22H249V75H234', ink) +
        pin(141, 23) +
        pin(146, 72) +
        pin(243, 29) +
        pin(241, 70) +
        panel('M259 25L297 16V84L259 70', p) +
        cuts(273, 42, 3) +
        repeat(4, (i) => disk(305 + (i % 2) * 6, 26 + i * 13, 3 + (i % 2), cream, 1))
      );
    }
    case 2:
      return (
        body +
        panel('M75 28L124 16H270L292 30L281 65L241 81H143L126 63H90', p) +
        repeat(f ? 2 : 1, (i) =>
          place(
            (f ? 168 : 185) + i * 71,
            51,
            disk(0, 0, 44, ink, 3) +
              repeat(5, (j) => oval(0, 0, 22 + j * 4, 22 + j * 4, gunmetal, 1.4)) +
              panel('M-15 -14L-26 -32L-4 -40L-2 -20M13 14L22 33L6 39L4 20', silver, 0) +
              disk(0, 0, 16, edge) +
              disk(0, 0, 10, p) +
              pin(0, 0),
          ),
        ) +
        cuts(109, 26, 3) +
        pin(119, 55) +
        line('M192 62L237 59L267 21', edge, 5) +
        pin(270, 21) +
        panel('M253 37H307V62H260L280 51', gunmetal) +
        line('M276 50H306', p, 5)
      );
    case 3:
      return (
        body +
        line('M100 30Q165 5 194 33M121 69Q171 103 194 67', p, 6) +
        panel('M126 32L173 10H240L204 24L173 48L195 76L240 94H167L134 68', edge) +
        pin(145, 45) +
        cuts(163, 20, 3) +
        line('M153 72L172 88H192', ink, 4) +
        disk(225, 52, 40, p, 5) +
        disk(225, 52, 33, ink) +
        place(
          225,
          52,
          oval(0, 0, 85, 15, ink, 10) + oval(0, 0, 85, 15, p, 6) + oval(0, 0, 66, 11, cream, 2),
          -15,
        ) +
        disk(225, 52, 23, '#060413') +
        line('M201 52Q201 27 229 28', cream, 4) +
        (f ? repeat(6, (i) => place(225, 55, plasma(51, 0, 7, amber), 60 * i)) : '')
      );
    default:
      return (
        body +
        panel(
          'M54 46Q30 18 6 14L69 16L90 31L74 8L124 28L160 17L223 44L151 79L128 69L102 82L117 61L69 72',
          p,
        ) +
        repeat(5, (i) => place(53 + i * 19, 37, panel('M0 0L24 10L8 22L13 10', edge))) +
        panel(
          'M148 49L111 9L177 24L161 7L211 22L221 12L229 34L269 39L276 52L244 55L200 51L222 69L264 68L248 81H195L175 66L138 75',
          p,
        ) +
        line('M143 22L169 39L154 47L174 52L157 60M172 14L206 25', amber, 3) +
        panel('M165 24L211 37L198 48L186 44', ink) +
        line('M186 36L200 39', amber, 4) +
        repeat(4, (i) => place(222 + i * 11, 54, panel('M0 0H9L3 10', cream, 1.5))) +
        pin(189, 58) +
        disk(258, 45, 3, ink) +
        (f
          ? panel(
              'M228 64Q270 54 300 18L292 42L316 37L300 60L314 77L294 73L298 98Q265 66 228 64',
              scarlet,
            ) +
            panel('M240 63L295 48L283 60L297 69', amber, 0) +
            panel('M183 27L126 5L150 25L112 15L164 44', amber)
          : '')
      );
  }
}

export function exoticArt(g: Gun, v: number, forged: boolean): string {
  const color = /^#[\da-f]{6}$/i.test(g.color) ? g.color : silver;
  switch (g.family) {
    case 'Pistol':
      return pistol(v, color, forged);
    case 'Laser':
      return laser(v, color, forged);
    case 'Ray':
      return raygun(v, color, forged);
    case 'Oddity':
      return oddity(v, color, forged);
    default:
      return '';
  }
}
