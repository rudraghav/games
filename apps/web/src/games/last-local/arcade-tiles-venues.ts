import {
  type Pixels,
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
} from './arcade-tiles';

const plum = '#763357',
  aqua = '#99d2df',
  ice = '#c4e6ea',
  teal = '#248391',
  pine = '#214440';
type Painter = (p: Pixels) => void;

// Nested arches behind the four light towers.
function bazaar(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 18, w, h - 18, bronze, gold, 6);
  function arch(x: number, y: number, r: number, length: number) {
    for (const u of [r + 2, r + 1, r]) {
      const c = u === r ? ink : u === r + 1 ? ivory : '#85422b';
      p.box(x - u, y, 2 * u + 1, length, c);
      for (let i = 1; i < u * 1.36; i++) {
        const z = Math.floor(Math.sqrt(Math.max(0, (1.5 * u) ** 2 - i * i)) - 0.5 * u);
        p.box(x - z, y - i, 2 * z + 1, 1, c);
      }
    }
  }
  for (const s of signs) {
    p.plate(m + s * 23 - 7, 12, 15, 32, '#936240', gold);
    p.oval(m + s * 23, 12, 6, 5, bronze);
    p.ring(m + s * 23, 12, 6, 5, gold);
    p.line(m + s * 23, 4, m + s * 23, 11, ivory);
  }
  p.plate(11, 21, w - 22, h - 28, '#bc7d46', ivory);
  for (let j = -3; j <= 3; j++) arch(m + j * 8, 31, 2, 4);
  p.plate(11, 35, w - 22, 5, bronze, ivory, 2);
  arch(m, h - 16, 15, 10);
  arch(m, h - 13, 10, 6);
  for (const s of signs) {
    const x = m + s * 36;
    p.box(x - 7, 16, 15, h - 22, ink);
    p.box(x - 6, 14, 13, h - 24, '#ad7646');
    p.box(x - 3, 16, 4, h - 26, '#f2b865');
    p.oval(x, 11, 6, 6, bronze);
    p.ring(x, 11, 6, 6, gold);
    p.oval(x - 2, 10, 2, 4, ivory);
    p.box(x, 1, 1, 6, ivory);
    for (const r of [16, 29, 42, 65]) {
      p.plate(x - 9, r, 19, 6, bronze, ivory, 2);
      for (let i = -2; i <= 2; i++) p.box(x + i * 3, r + 2, 2, 1, s === 1 ? gold : white);
    }
    arch(x, 55, 3, 6);
    p.glow(x, 53, 12, coral);
    p.box(x - 1, 54, 3, 5, ivory);
    p.box(m + s * 22 - 3, 45, 6, 21, bronze);
    for (let k = 0; k < 4; k++) p.box(m + s * 22 - 1, 46 + k * 5, 2, 3, ivory);
  }
  p.oval(m, 40, 5, 5, ink);
  p.oval(m, 40, 4, 4, ivory);
  p.box(m, 37, 1, 4, bronze);
  p.box(m, 40, 3, 1, bronze);
  p.line(4, h - 5, w - 6, h - 5, gold);
}

function pier(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 6, w, h - 6, bronze, pale, 5);
  for (let i = 4; i < w; i += 9) p.box(i, 13, 1, h - 14, '#4d2938');
  for (const s of signs) {
    for (const t of [13, 30, 47]) {
      const x = m + s * t;
      p.plate(x - 7, 22, 14, 22, dark, gold);
      p.box(x - 3, 22, 6, 12, bronze);
      p.oval(x, 32, 6, 5, ink);
      p.oval(x, 31, 5, 5, s < 0 ? red : plum);
      p.box(x - 2, 28, 3, 6, s < 0 ? coral : rose);
      p.box(x, 36, 1, 4, gold);
      p.glow(x, 31, 12, s < 0 ? coral : rose, 0.26);
    }
    p.line(m, 4, m + s * 53, 15, ink, 3);
    p.line(m, 5, m + s * 54, 16, gold, 2);
  }
  for (let y = 4; y < 24; y++) {
    const span = w * 0.3 + y * 0.96;
    p.box(m - span, y, span * 2, 1, y % 5 === 0 ? ink : y % 5 === 1 ? '#569092' : pine);
    for (let i = -6; i <= 6; i++) p.dot(m + i * (span / 7), y, teal);
  }
  for (const s of signs) {
    p.line(m + s * 45, 22, m + s * 59, 16, ink, 3);
    p.line(m + s * 46, 20, m + s * 60, 14, ivory, 2);
  }
  p.plate(4, 22, w - 8, 5, red, gold, 2);
  p.plate(m - 13, 11, 27, 12, red, gold);
  for (let i = -1; i <= 1; i++) p.oval(m + i * 7, 16, 2, 2, ivory);
}

function roulette(p: Pixels) {
  const { w, h } = p,
    m = w / 2,
    n = h / 2 - 1;
  p.plate(0, 0, w, h, '#48253c', gold, 6);
  p.plate(4, 4, w - 8, h - 12, '#123032', jade);
  for (const s of signs)
    for (let j = 0; j < 7; j++) {
      p.box(m + s * (m - 7), 8 + j * 7, 2, 2, j % 2 ? coral : ivory);
      p.box(13 + j * 11, n + s * (n - 5), 3, 1, ivory);
    }
  p.oval(m, n, 36, 25, ink);
  p.ring(m, n, 35, 24, gold, 2);
  for (let k = 0; k < 24; k++)
    for (let i = 0; i < 7; i++) {
      const a = ((k + i / 7) * Math.PI) / 12,
        c = Math.cos(a),
        s = Math.sin(a);
      p.line(
        m + 20 * c,
        n + 13 * s,
        m + 32 * c,
        n + 21 * s,
        k === 8 ? jade : k % 2 ? red : dark,
        2,
      );
      if (i === 0) p.line(m + 20 * c, n + 13 * s, m + 32 * c, n + 21 * s, gold);
    }
  p.oval(m, n, 18, 12, '#8d3d28');
  p.ring(m, n, 18, 12, ivory);
  p.ring(m, n, 15, 9, bronze);
  for (let d = -1; d <= 1; d += 2) p.line(m + d * 9, n - 6, m - d * 9, n + 6, ivory, 2);
  p.oval(m, n, 5, 4, bronze);
  p.oval(m, n - 2, 4, 3, gold);
  p.oval(m - 1, n - 3, 2, 1, white);
  p.glow(m - 29, n + 19, 22, rose, 0.32);
}

function dish(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 6, w, h - 6, steel, ice, 8);
  p.plate(3, 9, w - 6, h - 17, dark, aqua, 4);
  for (const s of signs) {
    p.box(m + s * (m - 8) - 2, 12, 5, 37, steel);
    for (let j = 0; j < 7; j++) p.box(m + s * (m - 8) - 1, 14 + j * 5, 3, 2, teal);
    p.line(m - 1, 26, m + s * 17, h - 16, steel, 5);
    p.line(m - 1, 25, m + s * 17, h - 17, ice, 2);
  }
  p.plate(m - 19, h - 19, 40, 11, steel, pale);
  p.oval(m, 28, 28, 16, ink);
  p.oval(m, 26, 27, 16, steel);
  p.oval(m, 19, 27, 14, '#66889d');
  p.ring(m, 19, 26, 14, white, 2);
  for (let j = 0; j < 16; j++)
    p.line(m, 23, m + Math.cos(j * 0.393) * 25, 19 + Math.sin(j * 0.393) * 13, aqua);
  p.oval(m, 22, 10, 6, blue);
  for (const s of signs) p.line(m + s * 19, 25, m + 6, 6, ink, 2);
  p.line(m, 23, m + 6, 7, ink, 4);
  p.line(m + 1, 21, m + 6, 6, pale, 2);
  p.oval(m + 7, 6, 4, 4, ink);
  p.oval(m + 7, 6, 3, 3, red);
  p.oval(m + 7, 5, 2, 2, coral);
  p.glow(m + 7, 5, 14, coral, 0.55);
  p.box(m - 11, h - 16, 22, 3, ink);
  p.box(m - 9, h - 15, 11, 1, cyan);
  for (let i = 0; i < 8; i++) p.box(i * 6 + 3, h - 6, 5, (i % 3) + 2, i % 3 ? ice : aqua);
}

function cinema(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 0, w, h, red, gold, 5);
  p.plate(5, 4, w - 10, h - 11, ink, ivory);
  for (const s of signs) {
    for (let j = 0; j < 6; j++) {
      const x = m + s * (m - 11 - 3 * j);
      p.box(x - 1, 6, 3, h - 17, j % 2 ? red : '#661a36');
      p.box(x, 6, 1, h - 25, j % 2 ? coral : red);
    }
    for (let j = 0; j < 10; j++) {
      p.box(m + s * (j * 6 + 4), 2, 2, 2, white);
      p.box(m + s * (j * 6 + 4), h - 7, 2, 2, gold);
    }
  }
  for (const s of signs) {
    const x = m + s * 10;
    p.oval(x, 15, 10, 10, bronze);
    p.oval(x, 14, 9, 9, ivory);
    for (let j = 0; j < 5; j++)
      p.oval(x + 5 * Math.sin(j * 1.256), 14 + 5 * Math.cos(j * 1.256), 2, 2, ink);
  }
  p.plate(m - 19, 23, 39, 17, gold, white);
  p.box(m - 13, 27, 8, 6, bronze);
  for (let i = 0; i < 11; i++) p.box(m + 19 + i, 28 - i * 0.5, 1, 5 + i, ivory);
  for (const s of signs) p.line(m, 37, m + s * 9, 42, pale, 2);
  p.glow(m + 30, 32, 16, gold, 0.49);
}
function supertree(p: Pixels) {
  const { w, h } = p,
    m = w / 2,
    n = h * 0.34;
  p.oval(m, h - 14, m - 1, 13, ink);
  p.oval(m, h - 14, m - 4, 10, pine);
  p.ring(m, h - 14, m - 7, 8, cyan);
  for (let k = -7; k <= 7; k++) {
    const color = [plum, rose, teal, '#975aab'][Math.abs(k) % 4];
    p.line(m + k * 1.1, h - 12, m + k * 1.8, n + 17, color, 3);
    p.line(m + k * 1.8, n + 17, m + k * 6, n + 2, color, 2);
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 0.185;
    const x = m + Math.cos(a) * 39,
      y = n + Math.sin(a) * 14;
    p.oval(x, y, 8, 7, ink);
    p.oval(x, y - 1, 7, 6, i % 3 ? pine : jade);
    p.oval(x - 2, y - 3, 4, 2, i % 4 ? teal : leaf);
    p.dot(x + 2, y, cyan);
    p.box(x + 3, y - 1, 1, 2, i % 3 ? rose : white);
  }
  p.oval(m, n, 30, 11, '#30224d');
  p.ring(m, n, 29, 10, rose, 2);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    p.line(
      m + Math.cos(a) * 30,
      n + Math.sin(a) * 10,
      m + Math.cos(a) * 8,
      n + Math.sin(a) * 5,
      '#ae69b7',
    );
  }
  p.oval(m, n, 10, 5, dark);
  p.ring(m, n, 8, 4, cyan);
  p.glow(m, n, 25, rose, 0.39);
}

function bunker(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 0, w, h, steel, stone, 6);
  p.plate(3, 4, w - 6, h - 12, ink, steel);
  for (let i = -5; i <= 5; i++) {
    const y = 5 + ((i * i) % 11);
    p.box(m + i * 3, y, 2, 18 - y, i % 3 ? cyan : rose);
    p.box(m + i * 3, 2, 2, 2, red);
    p.box(m + i * 3, 22, 2, 16, steel);
    p.box(m + i * 3, 21 + ((i + 8) % 5) * 3, 2, 2, pale);
  }
  for (const s of signs) {
    const x = m + s * 37,
      y = h * 0.42;
    p.plate(x - 18, 4, 37, 37, dark, stone);
    p.oval(x, y, 15, 15, ink);
    for (const r of [6, 10, 13]) p.ring(x, y, r, r, steel);
    p.oval(x, y, 5, 5, s === 1 ? rose : cyan);
    p.line(x - 10, y - 13, x + 6, y, stone, 2);
    p.box(x + 4, y - 1, 5, 4, ivory);
    p.glow(x, y, 18, s === 1 ? rose : cyan, 0.31);
  }
}

function shrine(p: Pixels) {
  const { w, h } = p,
    m = w / 2;
  p.plate(0, 4, w, h - 5, '#502939', red);
  for (let j = 2; j < w; j += 6) {
    p.box(j, 16, 1, h - 21, ink);
    p.box(j + 1, 16, 1, h - 21, '#a34b427e');
  }
  p.box(0, h - 8, w, 3, red);
  for (const s of signs) {
    p.oval(m + s * 46, 22, 5, 7, ink);
    p.oval(m + s * 46, 22, 4, 6, red);
    p.box(m + s * 46 - 2, 18, 3, 7, coral);
    p.box(m + s * 46, 28, 1, 4, gold);
    p.glow(m + s * 46, 22, 14, coral, 0.43);
  }
  for (const s of signs) {
    const u = m + s * 33;
    p.plate(u - 6, 4, 13, h - 4, red, coral);
    p.box(u - 4, 18, 2, h - 22, coral);
    p.plate(u - 7, h - 9, 15, 9, steel, stone);
    p.line(m, 16, m + s * 25, 13, ink, 2);
    p.line(m, 17, m + s * 25, 14, gold);
    for (let i = 1; i <= 3; i++) {
      const x = m + s * i * 7,
        y = 17 - i;
      p.line(x, y, x - 2, y + 5, pale, 2);
      p.line(x - 2, y + 5, x, y + 10, ivory, 2);
    }
  }
  p.plate(7, 10, w - 14, 6, red, coral, 2);
  for (let i = -m; i < m; i++) {
    const y = Math.round(4 - 4 * (i / m) ** 4);
    p.box(m + i, y, 1, 7, ink);
    p.box(m + i, y + 1, 1, 1, stone);
    p.box(m + i, y + 5, 1, 2, coral);
  }
  p.plate(m - 7, 6, 15, 14, ink, gold);
  p.box(m - 1, 9, 3, 7, gold);
  p.box(m - 3, 11, 7, 2, gold);
}

export const venueLandmarks: Partial<Record<string, Painter>> = {
  charminar: bazaar,
  bangkok: pier,
  vegas: roulette,
  antarctica: dish,
  filmcity: cinema,
  singapore: supertree,
  berlin: bunker,
  kyoto: shrine,
};
