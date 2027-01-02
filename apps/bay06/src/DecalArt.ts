// Each cut is drawn in a 200 × 100 artboard. The subpaths in a single
// pass use even-odd fill, so counters reveal paint or lower decal layers.
type Print = {
  path: string;
  detail?: string;
  typeface?: string;
  width?: number;
  baseline?: number;
  positive?: boolean;
};

function cut(path: string, detail?: string): Print {
  return { path, detail };
}

function plate(
  path: string,
  width: number,
  detail?: string,
  typeface = 'italic 900 66px Arial',
  baseline = 54,
): Print {
  return { path, detail, typeface, width, baseline };
}

function lettering(path: string, typeface: string, width = 154, baseline = 53): Print {
  return { path, typeface, width, baseline, positive: true };
}

const plates = {
  Speedway: plate('M43 9H181L157 91H19Z M5 91L29 9H36L12 91Z M165 91L189 9H195L171 91Z', 102),
  Enduro: plate(
    'M30 4H170V96H30Z',
    111,
    'M36 10H164V27H36Z M36 86H164V90H36Z',
    '900 60px Arial',
    60,
  ),
  'Hex plate': plate(
    'M65 4H135L161 50L135 96H65L39 50Z',
    82,
    'M68 9H132L155 50L132 91H68L45 50Z M70 13H130L150 50L130 87H70L50 50Z',
  ),
  Roadbook: plate(
    'M25 16H175V84H25Z M29 20H171V80H29Z M33 24H167V76H33Z',
    113,
    undefined,
    'bold 56px monospace',
  ),
  Laurel: plate(
    'M100 4A46 46 0 1 0 100 96A46 46 0 1 0 100 4M66 92Q19 85 22 30Q41 45 32 56Q22 59 47 46Q49 61 37 65Q37 68 53 60Q58 74 46 74Q46 76 61 74Z M134 92Q181 85 178 30Q159 45 168 56Q178 59 153 46Q151 61 163 65Q163 68 147 60Q142 74 154 74Q154 76 139 74Z',
    72,
    undefined,
    'bold 60px Georgia',
  ),
  Paddock: plate(
    'M21 6H179V94H21L29 78V22Z',
    85,
    'M39 13H48V87H39Z M152 13H161V87H152Z M35 17H52V26H35Z M148 74H165V83H148Z',
  ),
  'Oval cup': plate(
    'M100 5A75 45 0 1 0 100 95A75 45 0 1 0 100 5',
    102,
    'M100 10A69 40 0 1 0 100 90A69 40 0 1 0 100 10 M100 14A64 36 0 1 0 100 86A64 36 0 1 0 100 14',
    'italic bold 61px Georgia',
  ),
  Shield: plate(
    'M45 4Q100 14 155 4V43Q155 76 100 98Q45 76 45 43Z',
    82,
    'M53 14Q100 23 147 14V19Q100 28 53 19Z M84 81H116L100 89Z',
    '900 56px Arial',
    53,
  ),
  'Jet wing': plate(
    'M5 13H195L175 35H150L145 86H55L50 35H25Z M23 42H46V53H33Z M154 42H177L167 53H154Z M36 60H47V70H43Z M153 60H164L157 70H153Z',
    80,
  ),
  Triumph: plate(
    'M35 9H165L139 90H61Z M5 9H24L49 90H44Z M176 9H195L156 90H151Z',
    81,
    'M62 14H138V18H62Z',
  ),
  Ticket: plate(
    'M30 13H170V39Q146 50 170 61V87H30V61Q54 50 30 39Z',
    92,
    'M45 19H155V23H45Z M45 77H155V81H45Z',
    'bold 59px monospace',
  ),
  'Sand rail': plate(
    'M10 66L46 11H190L154 89H10Z',
    98,
    'M17 75H37L33 82H17Z M150 18H179L172 32H143Z M139 39H169L165 46H135Z',
    'italic 900 60px Arial',
  ),
};

const letters = {
  Rush: lettering('M1 79H175L167 87H30Z M181 79H199L164 94Z', 'italic 900 72px Arial', 175),
  Heritage: lettering(
    'M5 27Q105 -12 195 27Q91 5 5 27Z M5 73Q105 112 195 73Q91 95 5 73Z',
    'italic bold 52px Georgia',
  ),
  Capsule: lettering(
    'M40 11H160A39 39 0 0 1 160 89H40A39 39 0 0 1 40 11 M40 17H160A33 33 0 0 1 160 83H40A33 33 0 0 1 40 17',
    'bold 53px monospace',
  ),
  'Grid mark': lettering(
    'M6 16H37V21H12V37H6Z M194 16V37H188V21H163V16Z M194 84H163V79H188V63H194Z M6 84V63H12V79H37V84Z',
    'bold 56px monospace',
  ),
  Script: lettering(
    'M4 79Q39 55 96 81T193 67Q170 99 96 87T4 79Z',
    'italic bold 64px "Brush Script MT",Georgia',
    166,
    50,
  ),
  Relay: lettering(
    'M1 75L24 25H35L12 75Z M165 75L188 25H199L176 75Z',
    'italic 900 70px Arial',
    117,
  ),
  Stadium: lettering(
    'M10 13H190V19H10Z M10 81H190V87H10Z M30 5H170V8H30Z M30 92H170V95H30Z',
    '900 62px Georgia',
  ),
  'Pro tour': lettering(
    'M1 21H81L67 12H1Z M119 21H199V12H133Z M85 21L75 12H125L115 21Z M1 80H199V84H1Z',
    'bold 60px Arial',
    180,
  ),
  Orbit: lettering(
    'M24 70C-47 11 143 -10 183 28C137 4 -24 17 24 70Z M176 30C247 89 57 110 17 72C63 96 224 83 176 30Z',
    'italic 900 52px Arial',
    142,
  ),
  Pulse: lettering(
    'M1 60H9L18 21L22 72L27 48H35V55H32L21 92L16 54L12 66H1Z M165 48H173L178 7L186 58L191 31L199 35V41H196L185 84L179 46L177 55H165Z',
    'bold 57px Arial',
    116,
  ),
  Highway: lettering(
    'M7 15H193V20H7Z M7 78H59V86H7Z M72 78H128V86H72Z M141 78H193V86H141Z',
    'bold 60px Verdana',
  ),
  Pennant: lettering(
    'M7 23L100 2L193 23L100 12Z M7 77L100 98L193 77L100 88Z',
    'italic 900 58px Georgia',
    170,
  ),
};

const stripes = {
  Spear: cut('M1 64L169 24L199 36L138 46L151 39Z M28 66L130 52L108 62Z'),
  Switchback: cut('M0 27H112L81 50H200L64 75H28L71 36Z M39 22H143L115 43H100L122 27Z'),
  Canard: cut('M0 43L158 4L104 42L129 14Z M0 49H200L179 59H73Z M58 66H173L90 91L146 72Z'),
  Hairpin: cut(
    'M0 17H153Q194 17 194 49Q194 82 153 82H31L72 60H154Q170 60 170 49Q170 37 154 37Z M42 92H154L87 96Z',
  ),
  Glider: cut('M1 76Q119 63 160 9H197Q145 72 1 76Z M50 85Q126 82 184 47Q148 85 50 85Z'),
  Staircase: cut(
    'M0 62H53L74 41H126L152 15H200V32H162L137 57H87L65 79H0Z M0 85H70L91 64H124L93 70L72 91H0Z',
  ),
  Lance: cut(
    'M0 50L147 16L200 50L147 84Z M41 50L145 31L176 50L145 68Z M82 50L144 44L155 50L144 56Z',
  ),
  'Speed trap': cut(
    'M0 33H127L115 65H0Z M136 33H161L149 65H124Z M170 33H186L174 65H158Z M194 33H200L188 65H182Z M12 72H170L1 83Z',
  ),
  Scissor: cut('M2 18L104 45L190 15L131 49L200 83L103 60L12 91L76 51Z M48 6L100 34L150 3L104 39Z'),
  Talon: cut('M0 17H192L128 61L155 32Z M0 36L137 39L73 80L101 51Z M0 55L79 56L16 94L41 68Z'),
  Chicane: cut(
    'M0 64C40 64 76 19 113 19S172 56 200 48C160 80 146 38 113 38S52 93 0 64Z M28 80C79 80 77 26 140 53Q114 46 83 69T28 80Z',
  ),
  Parallel: cut('M0 29H169L189 8H200L173 36H0Z M0 42H170L152 62H0Z M0 69H145L121 93H107L126 75H0Z'),
};

const flames = {
  Bonfire: cut(
    'M100 4C102 53 60 47 85 84Q82 56 108 43Q105 71 121 61Q135 77 115 95Q167 83 136 29Q141 55 123 50Q131 22 100 4Z M91 95Q59 93 56 64T39 27Q59 32 69 50Q57 68 91 95Z',
  ),
  'Fire trail': cut(
    'M0 87Q15 50 50 47Q71 44 50 19Q100 44 122 22Q146 1 200 17Q170 11 148 36T92 51Q73 49 77 63Q112 56 139 81Q87 66 48 79Q34 82 45 64Z',
  ),
  Fangs: cut(
    'M1 74L23 9L37 41L80 30L100 88L53 47L34 61L23 41Z M199 74L177 9L163 41L120 30L100 88L147 47L166 61L177 41Z M86 19L100 58L114 19L100 6Z',
  ),
  Wildfire: cut(
    'M4 59C78 65 70 9 14 27C75 -11 120 57 149 15Q144 44 106 40Q94 53 133 54T198 39Q166 79 107 67Q68 67 83 87Q55 84 76 57Q47 72 4 59Z',
  ),
  Riptide: cut(
    'M8 72Q63 78 82 34T143 21Q109 23 120 45Q132 67 192 33Q173 59 145 66Q112 73 99 46Q77 88 8 72Z M56 88Q98 74 98 61Q105 79 150 78Q129 91 100 81Z',
  ),
  Whiplash: cut(
    'M0 81Q13 50 71 50Q111 48 88 29Q62 12 15 30Q52 4 94 15Q125 24 108 49Q148 27 200 43Q152 43 151 64Q156 83 195 53Q180 96 126 77Q111 68 131 51Q88 84 54 65Q29 60 0 81Z',
  ),
  'Sun flare': cut(
    'M99 4L107 35Q151 3 189 12L123 41L199 54L136 60Q165 71 176 92Q134 64 108 65L90 96L86 66L2 87L73 56L0 45L69 41L32 7L88 34Z M99 37A13 13 0 1 0 99 63A13 13 0 1 0 99 37',
  ),
  Thorn: cut(
    'M0 83Q74 77 90 54L48 55L108 31L93 20L159 22L128 6L200 13L154 50L164 35L108 72L116 54Q75 96 0 83Z',
  ),
  Sickle: cut(
    'M4 87Q0 25 90 13Q157 8 190 45Q140 16 111 41L153 47L103 55Q139 85 187 60Q149 95 101 69Q77 58 86 31Q22 42 4 87Z M32 88Q43 56 75 52Q69 69 92 82Q53 64 32 88Z',
  ),
  Scorch: cut(
    'M4 73Q40 78 70 36T122 6Q87 12 99 46Q118 29 167 19Q121 34 127 58Q144 42 196 49Q162 56 134 75Q108 94 110 62Q84 89 79 54Q45 93 4 73Z',
  ),
  Maelstrom: cut(
    'M104 4Q59 33 98 59Q43 60 52 20Q34 74 95 68Q115 71 104 97Q145 72 104 48Q154 44 153 81Q168 33 105 39Q89 27 104 4Z',
  ),
  Knuckles: cut(
    'M0 49L57 11L37 39L93 15L68 44L118 22L101 47L200 6L144 55L161 48L132 83L138 61L80 92L91 65L47 84L56 61L7 79L28 49Z',
  ),
};

const creatures = {
  Fox: cut(
    'M48 4L89 27H111L152 4L137 52L146 62L117 76L100 96L83 76L54 62L63 52Z M61 15L73 43L78 29Z M139 15L127 43L122 29Z M64 49L91 57L95 68L81 63Z M136 49L109 57L105 68L119 63Z M92 79L100 89L108 79Z',
  ),
  'Night owl': cut(
    'M48 6Q100 34 152 6L140 40Q151 83 107 89L100 98L93 89Q49 83 60 40Z M63 38Q90 33 97 58Q65 77 63 38Z M137 38Q110 33 103 58Q135 77 137 38Z M78 42A8 8 0 1 0 78 58A8 8 0 1 0 78 42 M122 42A8 8 0 1 0 122 58A8 8 0 1 0 122 42 M93 64H107L100 80Z',
  ),
  Shark: cut(
    'M2 85L29 56L5 28L57 42Q88 24 117 28L85 3Q135 5 145 28Q185 34 198 60L166 54L161 62L154 53L146 60L140 51L123 49L142 71L152 64L161 74L176 66L191 75L133 79L119 68L95 95L81 70L53 59Z M159 39L176 48L157 46Z M104 37L111 60L115 39L121 57L123 36Z',
  ),
  Moth: cut(
    'M97 41Q55 -4 11 5Q10 41 52 55Q22 87 71 94L98 64L100 93L102 64L129 94Q178 87 148 55Q190 41 189 5Q145 -4 103 41L108 20H92Z M30 17L81 44L48 42Z M170 17L119 44L152 42Z M70 60A10 10 0 1 0 70 80A10 10 0 1 0 70 60 M130 60A10 10 0 1 0 130 80A10 10 0 1 0 130 60',
  ),
  Manta: cut(
    'M0 9Q47 14 85 32L93 22L100 38L107 22L115 32Q153 14 200 9Q144 44 127 73L105 65L100 97L95 65L73 73Q56 44 0 9Z M41 24L86 40L67 40Z M159 24L114 40L133 40Z M83 49L97 55L95 60Z M117 49L103 55L105 60Z',
  ),
  Hornet: cut(
    'M87 23L76 5L95 19H105L124 5L113 23L101 34L120 34Q146 1 191 12Q191 39 128 47Q169 54 160 82Q137 80 117 54L116 73L100 97L84 73L83 54Q63 80 40 82Q31 54 72 47Q9 39 9 12Q54 1 80 34L99 34Z M90 48H110V55H90Z M90 63H110V70H90Z',
  ),
  Serpent: cut(
    'M2 64Q40 23 95 52Q122 67 136 47L103 36Q109 5 144 6Q182 6 185 36L153 42L158 68Q102 96 70 65Q45 41 2 64Z M118 23L134 26L141 37Z M174 23L158 26L151 37Z M164 69Q189 65 180 50L197 64L187 61L181 73Z',
  ),
  Snowcat: cut(
    'M59 4L82 25Q94 15 118 25L141 4L143 58L127 80L100 95L73 80L57 58Z M62 33L87 43L77 34L97 46L90 58L72 52L85 52Z M138 33L113 43L123 34L103 46L110 58L128 52L115 52Z M91 67H109L100 77Z M26 55L83 65L32 62Z M174 55L117 65L168 62Z M31 78L80 70L50 80Z M169 78L120 70L150 80Z',
  ),
  Falcon: cut(
    'M16 26Q88 -9 141 19L179 26L162 32Q189 37 183 65Q162 46 130 57L152 67L107 65L54 96L73 73L13 84L57 58L20 55L65 37Z M82 25L145 37L129 44L115 41Z M151 40L166 43L154 45Z',
  ),
  'Ray fin': cut(
    'M5 81Q30 42 13 12L57 40Q86 23 113 27L141 6L133 30Q178 38 193 62L176 62L185 69Q138 85 99 66L84 91L76 64L59 56Z M154 43A6 6 0 1 0 154 55A6 6 0 1 0 154 43 M81 47Q101 32 121 42L104 60Z M142 36Q119 49 140 70Q131 50 142 36Z',
  ),
  Stag: cut(
    'M99 96L80 71L75 49L51 51L27 35L55 33L33 14L40 2L45 18L63 31L71 4L76 27L88 39L112 39L124 27L129 4L137 31L155 18L160 2L167 14L145 33L173 35L149 51L125 49L120 71Z M81 53L95 60L92 66Z M119 53L105 60L108 66Z M93 80H107L100 87Z',
  ),
  Crane: cut(
    'M5 81L81 47L31 6L93 33L125 9L142 11L105 44L140 52L153 34L167 32L198 44L163 42L150 63L110 70L72 94L83 74Z M68 57L104 48L127 59L108 57L94 66Z',
  ),
};

const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join(' ');
const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ring = (r: number, hole: number) => dot(100, 50, r) + dot(100, 50, hole);
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;

const racing = {
  Redline: cut(
    'M30 80A70 70 0 0 1 170 80H156A56 56 0 0 0 44 80Z M98 67L159 21L111 80Z M52 55L65 62L62 68L49 61Z M77 32L85 45L79 48L70 36Z M111 30L108 44L101 43L104 29Z' +
      dot(100, 80, 11),
  ),
  Piston: cut(
    'M63 6H137V13H63Z M63 17H137V22H63Z M63 26H137V55H117L112 74L116 84L107 97H93L84 84L88 74L83 55H63Z M68 32H73V49H68Z M93 53L100 72L107 53Z' +
      dot(100, 39, 9) +
      dot(100, 84, 7),
  ),
  'Start tree': cut(
    rect(69, 4, 62, 92) +
      repeat(3, (i) => dot(100, 21 + 29 * i, 12)) +
      'M39 10H63V31Z M39 39H63V60Z M39 68H63V89Z M161 10H137V31Z M161 39H137V60Z M161 68H137V89Z',
  ),
  'Shift gate': cut(
    'M53 22H61V46H96V22H104V46H139V22H147V78H139V54H104V78H96V54H61V78H53Z' +
      repeat(3, (i) => dot(57 + 43 * i, 14, 10) + dot(57 + 43 * i, 86, 10)),
  ),
  Apex: cut(
    'M0 91C60 81 94 71 130 49Q151 36 128 26L66 9L125 10Q210 18 194 44Q172 76 100 91Z M38 77Q132 51 101 38L47 16Q106 25 116 41Q126 55 38 77Z',
  ),
  Stopwatch: cut(
    'M83 1H117V9H104V13H96V9H83Z M135 24L145 14L150 20L139 30Z M65 24L55 14L50 20L61 30Z M100 54L114 31L109 61L79 64Z' +
      dot(100, 56, 41) +
      dot(100, 56, 34),
  ),
  Podium: cut(
    'M75 19H125V92H75Z M19 45H69V92H19Z M131 60H181V92H131Z M88 37L100 26H107V58H97V38L88 44Z M26 52H62V58H26Z M138 67H174V73H138Z',
  ),
  Bucket: cut(
    'M50 56Q50 6 100 6Q143 6 156 48H95L117 65H162V85L125 94L62 86Z M60 62Q60 28 84 22L67 54Z M91 73H109V78H91Z' +
      dot(80, 49, 6),
  ),
  Spanner: cut(
    'M25 17L51 32L68 22L39 4Q78 -2 82 34L132 58Q151 48 180 67L157 66L145 75L169 94Q128 102 120 77L66 52Q30 57 25 17Z M78 45L121 65L118 69L75 49Z',
  ),
  Fork: cut(
    'M60 17H87V40H60Z M113 17H140V40H113Z M65 43H80L99 64L119 43H135L110 76L110 94H90V76Z M60 5H87V13H60Z M113 5H140V13H113Z',
  ),
  Boost: cut(
    'M155 20C129 -8 57 -4 55 47C51 90 100 116 132 81Q152 56 134 36L136 29L187 43L192 19Z M70 44Q77 14 117 20Q88 23 80 44Z M9 25H49L43 35H19Z M18 48H43L41 57H29Z' +
      dot(103, 60, 23) +
      dot(103, 60, 12),
  ),
  Brakes: cut(
    ring(46, 17) +
      dot(100, 50, 8) +
      repeat(12, (i) =>
        dot(
          100 + Math.round(Math.sin((i * Math.PI) / 6) * 33),
          50 + Math.round(Math.cos((i * Math.PI) / 6) * 33),
          4,
        ),
      ),
    'M117 13Q158 51 117 86L107 69Q123 50 107 32Z',
  ),
};

const outdoors = {
  Summit: cut(
    'M2 85L46 29L58 44L85 7L120 58L143 25L198 85Z M74 39L86 22L103 48L89 38L82 45Z M125 63L144 39L158 60L141 53Z M38 53L46 42L57 58Z' +
      dot(120, 20, 13),
  ),
  Surf: cut(
    'M7 76C37 89 57 -10 125 17Q168 34 130 62Q137 36 111 42Q94 49 119 70T194 76Q140 106 97 70Q69 46 103 32Q58 37 67 75Q54 98 7 76Z' +
      dot(151, 22, 5) +
      dot(165, 39, 8) +
      dot(180, 20, 3),
  ),
  Sunset: cut(
    'M53 51A47 47 0 0 1 147 51Z M56 57H144L136 66H64Z M69 72H131L112 80H88Z M40 86H160L99 94Z M1 48H47L11 54Z M153 48H199L189 54Z',
  ),
  Crescent: cut(
    'M116 4A47 47 0 1 0 153 68Q71 85 116 4Z M144 14L149 32L167 37L149 42L144 60L139 42L121 37L139 32Z',
  ),
  Forest: cut(
    repeat(
      5,
      (i) =>
        'M' +
        (16 + 42 * i) +
        ' ' +
        (12 + Math.abs(i - 2) * 9) +
        'l-14 26h7l-10 15h8l-8 18h13v7h8v-7h13l-8 -18h8l-10 -15h7Z',
    ),
  ),
  Canyon: cut(
    'M5 19H71L82 44L106 53L92 79L122 94H5Z M194 5H129L120 29L109 37L128 48L113 75L144 94H194Z M23 28H63L45 37V62L37 37Z M138 15H181L162 21L155 58L149 23Z',
  ),
  Palm: cut(
    'M82 90Q88 51 124 32Q91 34 75 64Q67 25 109 23Q70 12 48 30Q66 2 115 11L126 20Q153 -1 184 17Q156 12 143 26Q181 23 176 62Q163 36 139 36Q151 55 138 76Q132 52 126 42Q100 63 97 90L139 95H42Z',
  ),
  Storm: cut(
    'M45 53Q13 51 26 28Q34 14 55 18Q86 -8 111 18Q151 4 153 31Q181 32 175 53H117L141 25H89L69 53Z M93 33H125L101 58H124L75 96L91 66H72Z',
  ),
  City: cut(
    'M5 88V55H28V36H49V73H57V21H74V7H81V21H98V64H111V33H128V52H141V13H166V75H175V62H195V88Z' +
      repeat(4, (i) => rect(66, 28 + 12 * i, 22, 6)) +
      repeat(5, (i) => rect(147, 20 + 12 * i, 13, 6)),
  ),
  Slalom: cut(
    'M2 94L84 30H111L79 53Q176 29 128 8Q201 24 144 57Q124 68 172 94H117Q64 67 103 57Q43 61 56 94Z',
  ),
  Meteor: cut(
    'M18 67Q17 47 43 38L187 2L79 45L190 26L68 82Q29 108 18 67Z M28 67Q29 52 47 49Q35 57 28 67Z M105 79L179 46L137 75Z',
  ),
  Aurora: cut(
    'M1 81Q32 1 89 26Q150 58 198 5Q174 63 107 48T1 81Z M24 91Q72 48 115 59T178 53Q159 89 96 71Q53 65 24 91Z',
  ),
};

function star(points: number, inset: number) {
  return (
    repeat(points * 2, (i) => {
      const r = i % 2 ? inset : 46;
      return (
        (i ? 'L' : 'M') +
        Math.round(100 + r * Math.sin((i * Math.PI) / points)) +
        ' ' +
        Math.round(50 - r * Math.cos((i * Math.PI) / points))
      );
    }) + 'Z'
  );
}

const symbols = {
  North: cut(
    star(4, 15) +
      dot(100, 50, 9) +
      'M81 35L63 13L85 31Z M119 35L137 13L115 31Z M81 65L63 87L85 69Z M119 65L137 87L115 69Z',
  ),
  Medal: cut(
    star(5, 22) +
      'M15 24H63L57 30H29Z M137 24H185L171 30H143Z M32 63H67L61 69H43Z M133 63H168L157 69H139Z',
  ),
  Asterisk: cut(star(9, 17) + dot(100, 50, 10)),
  Heart: cut(
    'M100 94L56 53C27 14 78 -15 100 24C122 -15 173 14 144 53Z M62 35Q64 14 82 23Q67 24 62 35Z',
  ),
  Target: cut(
    ring(39, 34) +
      ring(24, 18) +
      dot(100, 50, 6) +
      rect(97, 2, 6, 32) +
      rect(97, 66, 6, 32) +
      rect(45, 47, 40, 6) +
      rect(115, 47, 40, 6),
  ),
  Crown: cut(
    'M44 29L80 52L100 14L120 52L156 29L141 76H59Z M60 82H140V90H60Z M100 43L110 56L100 68L90 56Z' +
      dot(42, 23, 5) +
      dot(158, 23, 5) +
      dot(100, 9, 5),
  ),
  Prism: cut('M100 3L181 92H19Z M100 17L149 80H79L96 58H112L94 72H130L100 32L62 80H41Z'),
  Infinity: cut(
    'M100 40C189 -61 240 167 100 60C-40 167 11 -61 100 40Z M91 50C32 -14 -4 114 91 50Z M109 50C168 -14 204 114 109 50Z',
  ),
  Danger: cut('M100 5L157 93H43Z M100 21L140 84H60Z M95 41H105L103 64H97Z' + dot(100, 73, 5)),
  Diamond: cut(
    'M33 36L61 8H139L167 36L100 96Z M48 32H75L69 16Z M152 32H125L131 16Z M84 32H116L100 15Z M86 40L100 80L114 40Z M50 40L89 78L75 40Z M150 40L111 78L125 40Z',
  ),
  Wings: cut(
    'M0 9H72L94 46H40Z M42 55H93L96 71H60Z M66 78H98V93H84Z M200 9H128L106 46H160Z M158 55H107L104 71H140Z M134 78H102V93H116Z M20 17H65L73 30Z M180 17H135L127 30Z',
  ),
  Dice: cut(
    'M100 3L146 27V73L100 97L54 73V27Z M60 28L100 47L140 28L100 55Z M97 52H103V91H97Z' +
      dot(100, 25, 6) +
      dot(68, 46, 5) +
      dot(84, 73, 5) +
      dot(131, 45, 5) +
      dot(121, 59, 5) +
      dot(112, 74, 5),
  ),
};

const patterns = {
  Halftone: cut(repeat(6, (y) => repeat(12, (x) => dot(12 + x * 16, 10 + y * 16, 7.5 - 0.57 * x)))),
  Honeycomb: cut(
    repeat(3, (y) =>
      repeat(
        6,
        (x) =>
          `M${15 + 30 * x + (y % 2) * 15} ${8 + 29 * y}l12 6v14l-12 6l-12 -6v-14Z m0 5l7 4v8l-7 4l-7 -4v-8Z`,
      ),
    ),
  ),
  Piano: cut(repeat(14, (i) => rect(4 + i * 14, 19, i % 4 === 2 ? 4 : 10, i % 3 ? 60 : 45))),
  Tread: cut(repeat(7, (i) => 'M' + (18 + i * 27) + ' 50l-17 -37h13l17 37l-17 37h-13Z')),
  Argyle: cut(
    repeat(
      12,
      (i) =>
        'M' + (19 + (i % 6) * 32) + ' ' + (5 + Math.floor(i / 6) * 46) + 'l14 22l-14 22l-14 -22Z',
    ),
  ),
  Soundwave: cut(
    repeat(25, (i) => {
      const r = Math.round(3 + 40 * Math.abs(Math.sin(i * 0.57) * Math.cos(i * 0.88)));
      return rect(3 + i * 8, 50 - r, 5, 2 * r);
    }),
  ),
  Bubbles: cut(
    repeat(
      7,
      (i) =>
        dot(16 + i * 28, 48 + 20 * (i % 2), 12) +
        dot(16 + i * 28, 48 + 20 * (i % 2), 8) +
        dot(16 + i * 28, 20, 3 + i),
    ),
  ),
  Sawtooth: cut(
    repeat(
      5,
      (i) => 'M' + i * 40 + ' 40l30 -30l10 10l-40 40Z M' + i * 40 + ' 88l30 -30l10 10l-30 30Z',
    ),
  ),
  Ripples: cut(
    repeat(
      4,
      (i) =>
        'M2 ' + (18 + i * 20) + 'q25 -21 49 0t49 0t49 0t49 0v9q-25 21 -49 0t-49 0t-49 0t-49 0Z',
    ),
  ),
  Afterburn: cut(
    repeat(9, (i) => {
      const half = 10 + 4 * i;
      return `M${14 + i * 21} ${50 - half}l-11 ${half}l11 ${half}h5l-7 -${half}l7 -${half}Z`;
    }),
  ),
  Confetti: cut(
    repeat(32, (i) =>
      rect(
        6 + (i % 8) * 24 + (i % 5),
        8 + Math.floor(i / 8) * 22 + ((5 * i) % 14),
        4 + ((i * 3) % 13),
        3 + ((i * 7) % 11),
      ),
    ),
  ),
  Crosses: cut(
    repeat(4, (y) =>
      repeat(
        9,
        (x) =>
          'M' + (10 + x * 22 + (y % 2) * 4) + ' ' + (6 + y * 22) + 'h5v6h6v5h-6v6h-5v-6h-6v-5h6Z',
      ),
    ),
  ),
};

export const decalCollections = {
  'Race plates': plates,
  Lettering: letters,
  Striping: stripes,
  'Flames & cuts': flames,
  Creatures: creatures,
  Motorsport: racing,
  Scenery: outdoors,
  Symbols: symbols,
  Patterns: patterns,
};

type Catalog = typeof decalCollections;
type Design = { [Key in keyof Catalog]: keyof Catalog[Key] }[keyof Catalog];
const designs: Record<string, Print> = Object.assign({}, ...Object.values(decalCollections));
export const decalTypes = Object.keys(designs) as Design[];

export function usesDecalText(type: string) {
  return type === 'Text' || type === 'Roundel' || Boolean(designs[type]?.typeface);
}

export function darkInk(color: string) {
  const rgb = parseInt(color.slice(1), 16);
  return (rgb >> 16) * 0.299 + ((rgb >> 8) & 255) * 0.587 + (rgb & 255) * 0.114 < 127;
}

// Shared between the wrap atlas and the thumbnail grid. Positive lettering
// keeps the selected vinyl color; number plates use a contrasting overprint.
export function drawDecal(
  ctx: CanvasRenderingContext2D,
  layer: { type: string; text: string; color: string },
  size: number,
) {
  const art = designs[layer.type];
  if (!art) return;
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.translate(-100, -50);
  ctx.fillStyle = layer.color;
  ctx.fill(new Path2D(art.path), 'evenodd');
  if (!art.positive) ctx.fillStyle = darkInk(layer.color) ? '#f6f6f8' : '#0d0f12';
  if (art.detail) ctx.fill(new Path2D(art.detail), 'evenodd');
  if (art.typeface) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = art.typeface;
    ctx.fillText(layer.text, 100, art.baseline ?? 50, art.width);
  }
  ctx.restore();
}
