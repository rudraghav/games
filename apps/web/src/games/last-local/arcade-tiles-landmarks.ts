import {
  Pixels,
  ink,
  dark,
  red,
  coral,
  rose,
  gold,
  ivory,
  bronze,
  blue,
  cyan,
  jade,
  leaf,
  stone,
  pale,
  steel,
  white,
  signs,
  lotus,
  palm,
} from './arcade-tiles';

// The wedding set is painted into the static floor cache at 16 × 13 texels per unit.
function brassLamp(p: Pixels, x: number, y: number) {
  p.oval(x + 1, y + 1, 5, 2, '#190e22af');
  p.oval(x, y, 4, 1, bronze);
  p.box(x - 2, y - 1, 5, 1, ivory);
  p.box(x - 1, y - 7, 3, 6, bronze);
  p.line(x - 1, y - 6, x - 1, y - 2, gold);
  p.box(x - 2, y - 4, 5, 1, gold);
  p.oval(x, y - 8, 5, 2, '#723522');
  p.box(x - 4, y - 8, 9, 1, gold);
  p.box(x - 3, y - 7, 3, 1, ivory);
  p.glow(x, y - 11, 12, '#ff983c', 0.44);
  for (const d of [-3, 0, 3]) {
    p.oval(x + d, y - 11, 1, d ? 1 : 3, gold);
    p.box(x + d, y - 11, 1, 3, white);
  }
}

function mandap(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 4, w, h - 4, '#401c30', bronze, 4);
  p.box(5, 34, w - 10, 12, '#71243b');
  for (let x = 6; x < w - 6; x += 4) {
    p.line(x, 44, x + 1, 43, bronze);
    p.line(x + 1, 43, x + 2, 44, gold);
    p.dot(x, 46, red);
  }
  // Velvet pleats underneath the garlands and carved pillars.
  for (let x = 12; x < w - 12; x += 6) {
    p.box(x, 7, 4, 24, '#61203a');
    p.box(x, 11, 1, 19, '#8c2d46');
    p.dot(x + 1, x % 4 ? 21 : 18, bronze);
  }
  for (const s of signs) {
    const x = m + s * (m - 9),
      seat = m + s * 13;
    p.line(m + s * 32, 8, x, 24, '#481329', 6);
    p.line(m + s * 32, 8, x, 24, red, 4);
    p.line(m + s * 30, 8, x, 22, coral);
    p.box(x - 5, 5, 11, 39, ink);
    p.box(x - 4, 6, 9, 36, '#683324');
    for (const d of [-3, 0, 2]) p.box(x + d, 9, 1, 30, d === -3 ? ivory : gold);
    for (const y of [10, 14, 32, 37, 40]) {
      p.plate(x - 6, y, 13, 5, bronze, gold, 2);
      p.box(x - 4, y + 1, 4, 1, ivory);
    }
    for (let j = 0; j < 3; j++) {
      p.line(x - 4, 18 + j * 5, x + 4, 21 + j * 5, '#5e2027', 2);
      p.line(x - 4, 18 + j * 5, x + 4, 21 + j * 5, coral);
    }
    p.oval(seat, 37, 14, 4, '#220f24aa');
    p.oval(seat, 26, 13, 12, ink);
    p.oval(seat, 25, 12, 11, bronze);
    p.ring(seat, 25, 11, 10, gold);
    p.oval(seat, 26, 10, 9, '#651c36');
    p.oval(seat, 25, 8, 6, '#9f324a');
    for (const dx of [-4, 0, 4]) {
      p.dot(seat + dx, dx ? 24 : 21, coral);
      p.dot(seat + dx, dx ? 28 : 25, gold);
    }
    p.plate(seat - 11, 30, 23, 9, red, gold);
    p.box(seat - 8, 31, 17, 2, coral);
    for (const dx of [-10, 10]) {
      p.oval(seat + dx, 31, 2, 3, bronze);
      p.box(seat + dx - 1, 29, 2, 2, ivory);
      p.box(seat + dx, 36, 1, 4, bronze);
    }
    brassLamp(p, m + s * 33, 40);
  }
  p.plate(2, 1, w - 4, 8, '#7d233d', gold);
  for (let j = 0; j <= 36; j++) {
    const x = 5 + (j * (w - 10)) / 36,
      y = 5 + Math.abs(Math.sin((j * Math.PI) / 12)) * 7;
    p.oval(x, y + 1, 2, 2, '#642537');
    p.oval(x, y, 2, 1, [gold, coral, ivory, red][j % 4]);
    p.dot(x - 1, y - 1, ivory);
    if (j % 3 === 0) {
      p.line(x, y + 2, x, y + 5, bronze);
      p.dot(x, y + 5, ivory);
    }
  }
  for (const x of [7, m, w - 8]) lotus(p, x, 6, gold);
  // Recessed fire bowl, crossed sandalwood and amber embers.
  p.plate(m - 12, 40, 25, 9, bronze, gold);
  p.plate(m - 9, 37, 19, 9, '#4c1823', ivory);
  for (const s of signs) p.line(m - 6, 40 - 2 * s, m + 5, 40 + 2 * s, '#ac4f27', 2);
  p.glow(m, 38, 17, '#ff733a', 0.55);
  p.sprite(
    m,
    30,
    [
      '      1    ',
      '     11   1',
      '  1  12  1 ',
      '  1 122  11',
      ' 1121221 21',
      ' 1222321121',
      '11223322221',
      ' 123333321 ',
      ' 122333221 ',
      '  1112211  ',
    ],
    [ink, '#dd5025', '#ffac36', white],
  );
  p.dot(m + 3, 28, ivory);
  p.dot(m - 4, 31, gold);
}

function flowerUrn(p: Pixels) {
  const x = p.w / 2;
  p.oval(x, 21, 15, 5, '#1b1025');
  p.oval(x, 20, 14, 4, '#542337');
  p.ring(x, 20, 13, 4, bronze);
  p.oval(x, 22, 7, 2, bronze);
  p.box(x - 5, 21, 11, 1, gold);
  p.oval(x, 15, 10, 6, '#542723');
  p.oval(x - 1, 15, 8, 5, bronze);
  p.oval(x - 5, 15, 2, 4, gold);
  p.box(x - 7, 16, 15, 1, '#5e2a23');
  p.box(x - 6, 17, 13, 1, gold);
  p.box(x - 6, 14, 2, 2, ivory);
  for (const s of signs) {
    p.ring(x + s * 10, 14, 3, 3, gold);
    p.line(x, 9, x + s * 14, 3, '#284336', 2);
    p.line(x + s * 4, 9, x + s * 13, 11, leaf, 2);
  }
  p.oval(x, 10, 11, 3, bronze);
  p.oval(x, 9, 11, 3, gold);
  for (const [dx, y, tint] of [
    [-8, 7, coral],
    [7, 6, rose],
    [-1, 4, gold],
    [3, 9, coral],
    [-5, 10, gold],
  ] as const)
    lotus(p, x + dx, y, tint);
}

function buffet(p: Pixels) {
  const { w, h } = p,
    y = Math.floor((h - 5) / 2);
  p.plate(0, 0, w, h, '#4e2334', bronze, 3);
  for (let x = 2; x < w - 3; x += 5) {
    p.box(x, 3, 1, h - 7, '#59293d');
    p.box(x, h - 7, 2, 5, '#34172c');
    p.box(x + 2, h - 6, 2, 3, '#80304a');
    p.dot(x + 1, 3, gold);
    p.dot(x + 2, h - 5, bronze);
  }
  p.box(2, h - 8, w - 4, 1, bronze);
  // Stacked thalis, copper handis of greens and biryani, a domed lid and a tray of sweets.
  for (let j = 0; j < 3; j++) {
    p.oval(10, y + 4 - 2 * j, 6, 4, ink);
    p.oval(10, y + 3 - 2 * j, 6, 4, pale);
  }
  p.ring(10, y - 1, 4, 2, bronze);
  for (let j = 0; j < 3; j++) {
    const x = Math.round(26 + (j * (w - 56)) / 3);
    p.oval(x + 1, y + 4, 9, 5, '#22101dcd');
    p.oval(x, y + 2, 8, 5, '#732e23');
    p.box(x - 5, y + 5, 5, 2, bronze);
    for (const s of signs) p.ring(x + s * 8, y, 2, 2, gold);
    p.oval(x, y - 1, 8, 5, gold);
    p.oval(x, y - 1, 7, 4, '#6e3524');
    p.box(x - 6, y - 5, 4, 1, ivory);
    if (j === 1) {
      p.oval(x, y - 2, 7, 5, bronze);
      p.oval(x - 1, y - 3, 5, 4, '#b96c3e');
      p.line(x - 5, y - 4, x - 3, y - 6, ivory);
      p.box(x - 1, y - 8, 3, 2, gold);
    } else {
      p.oval(x, y - 1, 6, 3, j ? '#c08040' : '#33533f');
      for (let i = 0; i < 14; i++)
        p.box(
          x + Math.cos(i * 2.4) * Math.sqrt(i) * 1.4,
          y - 1 + Math.sin(i * 2.4) * Math.sqrt(i) * 0.7,
          (i % 2) + 1,
          1,
          (j ? [ivory, gold, pale, red] : [leaf, ivory, jade, coral])[i % 4],
        );
      p.line(x + 3, y, x + 8, y - 6, pale);
      p.box(x + 2, y, 3, 2, stone);
    }
  }
  p.plate(w - 30, y - 6, 18, 14, '#52312c', gold);
  for (let i = 0; i < 6; i++) {
    const x = w - 26 + (i % 3) * 5,
      row = y - 3 + Math.floor(i / 3) * 5;
    p.oval(x, row, 2, 2, i % 2 ? bronze : '#ad5226');
    p.box(x - 1, row - 1, 2, 1, i % 2 ? ivory : gold);
  }
  brassLamp(p, w - 7, y + 6);
}

function aquarium(p: Pixels) {
  const { w, h } = p;
  p.plate(0, 1, w, h - 1, steel, pale, 6);
  p.plate(4, 4, w - 8, h - 11, blue, cyan);
  for (let i = 0; i < 11; i++) {
    const x = 10 + i * 7;
    p.line(x, 7, x - 5, 14, cyan);
    p.box(x, 9, 4, 1, '#91ffff61');
    p.box(x, h - 16, 4, 4, i % 3 ? jade : coral);
    p.box(x + 2, h - 18 - (i % 4), 2, 6, i % 3 ? leaf : rose);
  }
  p.glow(w * 0.65, 15, 41, cyan, 0.47);
  for (let i = 0; i < 14; i++)
    p.ring(9 + ((i * 7) % 79), 14 + ((i * 13) % 42), (i % 2) + 1, (i % 2) + 1, '#77dbde99');
  p.sprite(
    w / 2,
    17,
    [
      '              00          ',
      '             0110         ',
      '0           01110         ',
      '01       00012210000      ',
      '0110  0002222222221200    ',
      ' 01200112222222121222200  ',
      '  01111111111221212102110 ',
      ' 011000111111111111111100 ',
      ' 010   00033333333304040  ',
      '01         011113333300   ',
      '0         01110000000     ',
      '         01100            ',
      '         000              ',
    ],
    [ink, steel, '#9ebaca', pale, white],
    3,
  );
  for (let j = 0; j < 4; j++)
    p.sprite(
      24 + 15 * j,
      h - 21 + (j % 2) * 3,
      ['2 11 ', '21110', '2 11 '],
      [ink, ivory, coral],
      2,
    );
  for (const s of signs) p.box(w / 2 + s * (w / 2 - 3), 9, 1, h - 22, cyan);
}

function splitGate(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 18, w, h - 18, '#334248', steel);
  for (let j = 0; j < 7; j++) p.plate(m - 10 - j, 27 + j * 5, 20 + j * 2, 7, steel, stone);
  for (const s of signs) {
    for (let j = 0; j < 6; j++) {
      const d = 12 + j * 4,
        x = m + (s < 0 ? -d - 5 : 5);
      p.plate(x, 5 + j * 7, d, 10, j % 2 ? '#3a424a' : '#616051', gold);
      p.line(x + 2, 9 + j * 7, x + d - 3, 9 + j * 7, ink);
      p.box(x + (s < 0 ? 0 : d - 4), 8 + j * 7, 4, 4, jade);
      p.box(x + (s < 0 ? 0 : d - 4), 7 + j * 7, 2, 3, leaf);
    }
    const x = m + s * 25;
    p.plate(x - 8, 41, 16, 17, ink, gold);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++) if ((i + r) % 2) p.box(x - 6 + i * 3, 45 + r * 3, 3, 3, pale);
    p.oval(x, 39, 7, 3, bronze);
    p.oval(x, 35, 3, 5, coral);
    p.box(x - 1, 33, 3, 6, ivory);
    p.glow(x, 34, 11, gold);
    lotus(p, x + 7 * s, 53, coral);
  }
}

function concert(p: Pixels, moon: boolean) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 4, w, h - 4, '#24223e', moon ? cyan : rose, 5);
  p.plate(19, 5, w - 38, 28, ink, steel);
  for (let x = 24; x < w - 24; x += 5) {
    for (let j = 0; j <= 2 + Math.sin(x * 2.36) * 2; j++)
      p.box(x, 24 - j * 4, 3, 3, j > 2 ? rose : cyan);
  }
  if (moon) {
    p.oval(m, 16, 17, 15, ink);
    p.oval(m, 16, 15, 14, rose);
    p.oval(m, 16, 13, 12, ivory);
    for (let i = 0; i < 6; i++)
      p.oval(m + Math.sin(i) * 8, 16 + Math.cos(i) * 8, (i % 2) + 1, (i % 2) + 1, '#deb475');
    p.glow(m, 14, 32, ivory, 0.25);
  }
  p.plate(m - 32, h - 22, 64, 18, dark, rose);
  for (const s of signs) {
    const x = m + s * (m - 13);
    p.plate(x - 10, 4, 21, h - 8, steel, stone);
    for (const y of [16, 33]) {
      p.oval(x, y, 8, 8, ink);
      p.ring(x, y, 6, 6, stone);
      p.oval(x, y, 3, 3, steel);
      p.box(x - 1, y - 2, 2, 1, cyan);
    }
    p.oval(m + s * 18, h - 14, 10, 6, ink);
    p.ring(m + s * 18, h - 14, 8, 5, s === 1 ? cyan : rose);
    p.box(m + s * 18 - 1, h - 15, 3, 3, pale);
  }
  for (let j = 0; j < 4; j++) p.box(m - 5, h - 18 + j * 3, 10, 1, j % 2 ? cyan : rose);
}
function luckyCat(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 1, w, h - 1, '#482d67', rose, 7);
  for (const s of signs) {
    const x = m + s * (m - 4);
    p.box(x, 5, 2, h - 17, cyan);
    for (let j = 0; j < 6; j++) p.box(x - s * 4, 12 + j * 10, 2, 4, j % 2 ? rose : cyan);
  }
  p.sprite(
    m,
    7,
    [
      ' 00           00 ',
      ' 010         010 ',
      ' 021000000000120 ',
      ' 021111111111120 ',
      ' 001113111311100 ',
      ' 011111111111110 ',
      '01110011111001110',
      '01110411111041110',
      '01111111211111110',
      '01221113031112210',
      ' 011111111111110 ',
      '  0001111111000  ',
      ' 010222555222010 ',
      ' 010333555333010 ',
      '  0011333331100  ',
      '    000000000    ',
    ],
    [ink, '#facfae', rose, '#75527f', white, gold],
    3,
  );
  for (let j = 0; j < 5; j++) p.box(12 + j * 8, 61, 6, 5, j % 2 ? rose : ivory);
  p.glow(m, 36, 32, rose, 0.13);
}

export function landmark(p: Pixels, id: string) {
  const { w, h } = p,
    m = w / 2,
    b = h - 6;
  switch (id) {
    case 'wedding':
      return mandap(p);
    case 'dubai':
      return aquarium(p);
    case 'bali':
      return splitGate(p);
    case 'moon':
    case 'seoul':
      return concert(p, id === 'moon');
    case 'tokyo':
      return luckyCat(p);
  }
  p.plate(0, h * 0.31, w, h * 0.69, steel, stone, 5);
  switch (id) {
    case 'paris':
      for (const s of signs) {
        for (let i = 0; i < 7; i++) {
          const x = m + s * (9 + i * 4),
            y = 8 + i * 5;
          p.line(x - 5, y, x - 1, y + 6, bronze, 4);
          p.line(x + 2, y, x + 5, y + 6, gold, 3);
          p.line(x - 4, y, x + 6, y + 5, ivory);
          p.line(x + 3, y, x - 3, y + 4, ivory);
          p.dot(x + 2, y - 2, white);
        }
        p.plate(m + s * 32 - 9, b - 7, 19, 9, bronze, ivory);
      }
      p.plate(m - 28, 23, 56, 6, bronze, gold);
      p.plate(m - 18, 6, 36, 9, bronze, ivory);
      p.box(m - 5, 0, 10, 6, gold);
      break;
    case 'rome':
    case 'jaipur': {
      const palace = id === 'jaipur',
        c = palace ? coral : pale;
      const n = palace ? 3 : 6;
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) * w) / n,
          y = palace ? (j === 1 ? 13 : 22) : 3;
        p.plate((j * w) / n, y, w / n + 1, h - y, c, ivory, 5);
        p.oval(x, y + 13, 6, 7, bronze);
        p.box(x - 6, y + 13, 13, 9, bronze);
        p.oval(x, y + 14, 5, 6, dark);
        p.box(x - 5, y + 14, 11, 8, dark);
        p.box(x - 8, y + 8, 2, h - y - 14, ivory);
        if (palace) {
          p.oval(x, y - 2, 8, 6, red);
          p.line(x, y - 11, x, y - 5, gold, 2);
          p.plate(x - 6, y + 24, 13, 13, red, gold);
        }
      }
      break;
    }
    case 'london':
      p.plate(14, 7, w - 28, b, bronze, gold);
      p.oval(m, 30, 20, 20, ink);
      p.oval(m, 30, 18, 18, ivory);
      for (let j = 0; j < 12; j++)
        p.box(m + Math.sin(j * 0.524) * 15 - 1, 29 + Math.cos(j * 0.524) * 15, 2, 2, ink);
      p.line(m, 30, m - 8, 24, ink, 2);
      p.line(m, 30, m + 6, 19, ink, 2);
      for (const s of signs) {
        p.plate(m + s * 23 - 4, 7, 8, 52, gold, ivory);
        p.line(m + s * 23, 0, m + s * 23, 8, gold, 2);
      }
      break;
    case 'venice':
      for (let i = 0; i < 3; i++) {
        const r = m - 7 - i * 11,
          y = b - 13 - i * 10;
        p.oval(m, y + 3, r, r * 0.39, bronze);
        p.oval(m, y, r, r * 0.39, pale);
        p.oval(m, y, r - 4, r * 0.31, blue);
        for (let j = -2; j <= 2; j++)
          p.line(m + j * r * 0.34, y + 2, m + j * r * 0.36, y + 10, cyan);
      }
      break;
    case 'depot':
      p.plate(1, 1, w - 2, h - 3, red, pale, 6);
      p.plate(7, 5, w - 14, b - 16, steel, pale);
      for (let j = 0; j < 7; j++) p.box(12, 10 + j * 6, w - 24, 3, dark);
      p.oval(m, 73, 16, 17, ink);
      p.oval(m, 72, 12, 13, stone);
      p.oval(m, 72, 7, 8, dark);
      for (const s of signs) p.box(m + s * 17 - 4, b - 9, 8, 4, ivory);
      break;
    case 'miami':
      p.plate(7, 8, w - 14, b - 5, rose, ivory);
      p.plate(11, 20, w - 22, 12, blue, cyan);
      p.plate(3, 5, w - 6, 13, jade, cyan);
      for (let j = 0; j < 5; j++) p.box(8 + j * 10, 7, 5, 8, pale);
      p.ring(m, 36, 7, 7, ink, 5);
      p.ring(m + 1, 37, 7, 7, white, 3);
      for (const s of signs) p.box(m + s * 7, 36, 4, 5, red);
      break;
    case 'cairo':
      for (let i = 0; i < 11; i++) {
        const f = i / 12;
        p.plate(
          m * f,
          (i * (h - 7)) / -11 + ((h - 7) * 10) / 11,
          w * (1 - f),
          9,
          i % 2 ? bronze : '#a97546',
          gold,
        );
      }
      p.plate(m - 8, h - 15, 16, 14, ink, gold);
      break;
    case 'rio':
      for (let j = -8; j <= 8; j++) {
        const x = m + j * 7,
          y = 4 + Math.abs(j) * 2;
        p.line(m, 43, x, y, ink, 5);
        p.line(m, 41, x, y, [jade, rose, cyan, gold][(j + 8) % 4], 4);
        p.oval(x, y, 2, 3, ivory);
      }
      p.oval(m, 40, 38, 17, gold);
      for (const s of signs) {
        p.oval(m + s * 16, 39, 13, 8, jade);
        p.oval(m + s * 16, 39, 10, 5, ink);
        p.oval(m + s * 16, 40, 4, 3, cyan);
      }
      p.oval(m, 47, 6, 11, coral);
      break;
    case 'manhattan':
      p.plate(2, 2, w - 4, h - 6, dark, steel);
      for (let j = 0; j < 9; j++) p.plate(10, 16 + j * 6, w - 20, 7, j < 3 ? dark : steel, stone);
      p.plate(4, 4, w - 8, 13, ink, jade);
      for (let i = 0; i < 4; i++) p.oval(m - 18 + 12 * i, 10, 4, 4, [blue, gold, red, leaf][i]);
      for (const s of signs) {
        p.box(m + s * 26 - 2, 19, 4, 47, jade);
        p.oval(m + s * 26, 59, 4, 5, cyan);
      }
      break;
    case 'santorini':
      p.plate(4, 22, w - 8, h - 22, pale, white);
      p.oval(m, 25, 24, 20, blue);
      p.oval(m - 4, 22, 17, 16, '#3578a6');
      p.line(m, 0, m, 9, gold, 2);
      p.box(m - 4, 3, 10, 2, ivory);
      for (let j = -2; j <= 2; j++) p.box(m + j * 12 - 3, 47, 6, 10, blue);
      break;
    case 'reykjavik':
      for (let j = -6; j <= 6; j++) {
        const y = 3 + Math.abs(j) * 7;
        p.plate(m - 6 + j * 11, y, 12, h - y, stone, pale);
        p.box(m + j * 11 - 1, y + 7, 2, 13, dark);
      }
      p.oval(m, b - 14, 10, 9, ink);
      p.box(m - 10, b - 14, 21, 15, ink);
      break;
    case 'sydney':
      for (let i = 0; i < 3; i++)
        for (let n = 0; n < 22; n++) {
          const x = ((i + 0.11 + n / 27) * w) / 3,
            y = 9 + i * 4 + Math.pow(n / 22, 2) * 29;
          p.line(x, y, x, b - 4, n % 3 ? stone : steel, 2);
          p.line(x, y, x, y + (22 - n) * 0.52, n % 4 ? pale : white, 2);
        }
      break;
    case 'mexico':
      p.plate(2, 7, w - 4, h - 7, '#742244', gold);
      for (let j = 0; j < 17; j++)
        lotus(p, 6 + (j * (w - 12)) / 16, 6 + Math.abs(8 - j), j % 2 ? gold : coral);
      p.oval(m, 26, 16, 13, pale);
      p.box(m - 9, 33, 18, 10, pale);
      for (const s of signs) {
        p.oval(m + s * 7, 26, 5, 5, ink);
        p.oval(m + s * 7, 26, 2, 2, rose);
      }
      for (let j = -2; j <= 2; j++) p.box(m + j * 3, 38, 1, 6, ink);
      break;
  }
}

export function post(p: Pixels, id: string) {
  const { w, h } = p,
    m = w / 2;
  if (id === 'wedding') return flowerUrn(p);
  p.plate(0, h * 0.51, w, h * 0.49, steel, stone);
  switch (id) {
    case 'dubai':
    case 'bali':
      palm(p, m, 10, m - 2);
      break;
    case 'moon':
    case 'mexico':
    case 'paris':
      for (let j = -1; j <= 1; j++) {
        const y = 4 + Math.abs(j) * 5;
        p.box(m + j * 8 - 2, y, 4, h - y - 5, bronze);
        p.oval(m + j * 8, y + 1, 4, 5, id === 'paris' ? pale : coral);
        p.oval(m + j * 8, y, 2, 4, ivory);
        p.glow(m + j * 8, y, 11, gold);
      }
      break;
    case 'tokyo':
    case 'london':
      p.plate(2, 0, w - 4, h - 1, red, coral);
      p.box(5, 3, w - 10, 2, id === 'london' ? ivory : cyan);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++)
          p.box(
            5 + i * 5,
            7 + j * 6,
            4,
            5,
            id === 'tokyo' ? [rose, cyan, gold, leaf][(i + j) % 4] : dark,
          );
      break;
    case 'miami':
    case 'rio':
      p.oval(m, 12, m - 2, 11, rose);
      for (let j = 0; j < 12; j++)
        p.line(m, 12, m + Math.cos(j * 0.524) * (m - 2), 12 + Math.sin(j * 0.524) * 10, ivory, 2);
      break;
    case 'seoul':
    case 'manhattan':
    case 'depot':
      p.plate(1, 1, w - 2, h - 2, id === 'depot' ? bronze : steel, stone);
      for (let i = -2; i <= 2; i++) p.box(m + 4 * i - 1, 5, 2, h - 12, ink);
      if (id === 'seoul') {
        p.oval(m, 11, 8, 8, ink);
        p.ring(m, 11, 5, 5, rose);
      }
      break;
    default:
      for (let i = -1; i <= 1; i++) {
        const y = 2 + Math.abs(i) * 5;
        p.plate(
          m + i * 7 - 4,
          y,
          9,
          h - y - 3,
          id === 'santorini' ? jade : id === 'cairo' ? bronze : stone,
          id === 'santorini' ? leaf : pale,
        );
      }
  }
}

export function cover(p: Pixels, id: string) {
  const { w, h } = p,
    m = w / 2,
    y = Math.round(h * 0.42);
  switch (id) {
    case 'wedding':
      return buffet(p);
    case 'dubai':
    case 'jaipur':
      p.plate(0, 1, w, h - 2, id === 'dubai' ? dark : blue, cyan);
      for (let i = 0; i < 3; i++) {
        const x = ((i + 0.5) * w) / 3;
        p.plate(x - 11, 5, 22, h - 12, steel, bronze);
        for (let j = -6; j <= 6; j++)
          p.box(x + j, y - 6 + Math.abs(j), 1, 13 - 2 * Math.abs(j), [cyan, rose, ivory][i]);
        p.box(x - 2, y - 3, 3, 2, white);
      }
      break;
    case 'bali':
    case 'moon':
    case 'venice':
    case 'sydney':
    case 'reykjavik':
    case 'santorini':
      p.plate(0, 2, w, h - 3, blue, steel);
      p.oval(m, h / 2, m - 2, h * 0.39, ink);
      p.oval(m, h / 2, m - 5, h * 0.32, id === 'moon' ? rose : gold);
      p.oval(m, h / 2, m - 11, h * 0.26, bronze);
      for (let i = -2; i <= 2; i++)
        p.box(m + i * w * 0.127 - 2, h * 0.25, 4, h * 0.5, id === 'moon' ? cyan : pale);
      if (id === 'bali')
        for (const s of signs) p.line(m - 14, h / 2, m + 26, h / 2 + s * h * 0.4, pale, 2);
      if (id === 'sydney' || id === 'reykjavik') {
        p.plate(w * 0.2, 5, w * 0.61, h - 9, id === 'sydney' ? jade : red, gold);
        for (let i = -2; i <= 2; i++) p.box(m + i * 8 - 3, 8, 5, 5, dark);
        p.ring(m, y + 3, 5, 5, white, 2);
        p.box(m, y - 2, 2, 2, red);
      }
      if (id === 'moon') {
        p.line(4, y, m * 0.34, 2, ivory, 2);
        for (let j = 0; j < 3; j++) p.box(4 + j * 4, y - j * 2, 4, 4, j % 2 ? rose : cyan);
        p.plate(w - 28, y - 5, 13, 13, steel, stone);
      }
      if (id === 'venice') {
        p.plate(m - 21, 5, 42, h - 9, red, gold);
        for (const s of signs) p.box(m + s * 13 - 2, 7, 4, h - 16, coral);
      }
      if (id === 'santorini') {
        for (let i = 0; i < 24; i++)
          p.box(m + i, y - i * 0.39, 1, 1 + i * 0.79, i % 5 ? white : pale);
        p.box(m + 24, 1, 2, h - 3, gold);
      }
      break;
    case 'london':
    case 'miami':
    case 'manhattan': {
      const c = id === 'london' ? red : id === 'miami' ? cyan : gold;
      p.plate(1, 0, w - 2, h, c, ivory);
      p.plate(m - w * 0.32, 2, w * 0.64, h - 5, ink, steel);
      p.box(m - w * 0.2, 3, w * 0.4, h - 10, c);
      for (const s of signs) {
        const x = m + s * (m - 6);
        p.box(x, y - 7, 3, 4, s > 0 ? white : coral);
        p.box(x, y + 4, 3, 4, s > 0 ? white : coral);
        p.box(m + s * w * 0.26, 5, 2, h - 14, steel);
        p.box(m + s * w * 0.35 - 4, 0, 8, 3, ink);
        p.box(m + s * w * 0.35 - 4, h - 5, 8, 5, ink);
      }
      if (id === 'london') {
        for (let i = 0; i < 9; i++) p.box(7 + (i * (w - 12)) / 9, h - 8, 8, 4, dark);
        p.plate(m - 12, 5, 24, h - 15, steel, stone);
        for (let i = -2; i <= 2; i++) p.box(m + i * 4, 8, 2, h - 22, dark);
      }
      if (id === 'miami') {
        p.plate(m - 17, 3, 34, h - 10, dark, steel);
        for (const s of signs) p.plate(m - 9, y + s * 4 - 3, 14, 8, rose, coral);
        p.box(w - 16, 4, 4, h - 14, rose);
      }
      if (id === 'manhattan')
        for (let i = -4; i <= 4; i++) p.box(m + i * 4, y, 4, 5, i % 2 ? ink : pale);
      break;
    }
    case 'paris':
    case 'rome':
      p.plate(0, 3, w, h - 4, bronze, stone);
      for (let j = 0; j < 4; j++) {
        const x = ((j + 0.5) * w) / 4;
        if (id === 'paris') {
          p.oval(x, y, 12, 10, ink);
          p.oval(x, y, 11, 9, pale);
          lotus(p, x, y, red);
        } else p.plate(x - 11, 2 + (j % 2) * 3, 22, h - 8, pale, white);
      }
      break;
    case 'seoul':
      p.plate(0, 1, w, h - 2, ink, rose);
      for (let i = 2; i < w - 6; i += 7) {
        p.box(i, 5, 6, h - 11, pale);
        if (i % 3) p.box(i + 4, 5, 4, h * 0.36, dark);
      }
      break;
    default: {
      const c = id === 'tokyo' ? red : id === 'rio' ? jade : id === 'mexico' ? rose : bronze;
      p.plate(0, 0, w, h, c, pale);
      for (let i = 2; i < w - 6; i += 7) {
        p.box(i, 2, 7, h - 9, i % 2 ? c : pale);
        p.oval(i + 3, h - 7, 3, 2, i % 2 ? c : pale);
        p.box(i + 5, 3, 2, h - 9, '#14122439');
        p.box(i, h - 4, 4, 2, i % 2 ? gold : coral);
      }
      if (id === 'tokyo') {
        p.plate(m - 24, 1, 49, h - 4, dark, gold);
        p.sprite(
          m,
          4,
          [' 1 1 1 ', '  1 1 1', ' 1 1 1 ', '2222222', ' 22222 ', '  111  '],
          [ink, pale, coral],
          2,
        );
        for (const s of signs) p.oval(m + s * 18, 12, 3, 5, rose);
      }
    }
  }
}
