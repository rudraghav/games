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
  lotus,
} from './arcade-tiles';

const lights = ['#75dbbb', '#dd6067', '#f8b556', '#b378b9'];
const ice = '#c4e6ea';
export function venueCover(p: Pixels, id: string) {
  const { w, h } = p,
    m = w / 2,
    y = h * 0.45;
  if (id === 'charminar') {
    p.plate(0, 0, w, h, bronze, gold, 4);
    p.box(3, 4, w - 6, h - 10, '#462447');
    for (let i = 9; i < w - 7; i += 15) {
      p.plate(i - 5, 3, 11, h - 8, dark, gold, 2);
      for (let j = 6; j < h - 9; j += 5) {
        const c = lights[(Math.round(i / 15) + j) % 4];
        p.ring(i, j, 4, 2, c);
        p.box(i - 2, j - 2, 2, 1, white);
      }
      p.box(i - 4, h - 7, 9, 2, red);
      p.box(i - 2, h - 7, 2, 2, rose);
    }
  } else if (id === 'bangkok') {
    p.oval(m, y, m - 1, y, ink);
    p.oval(m, y, m - 4, y - 2, gold);
    p.oval(m, y, m - 6, y - 4, bronze);
    p.line(m * 0.3, y + 1, m * 0.6, h - 3, dark, 3);
    p.line(m * 0.3, y, m * 0.6, h - 4, pale, 2);
    for (let x = 16; x < w - 12; x += 14) {
      p.oval(x, y, 7, 7, ink);
      p.oval(x, y - 1, 6, 6, pale);
      for (let j = 0; j < 7; j++) {
        const u = x + Math.cos(j * 1.72) * Math.sqrt(2.8 * j),
          v = y - 2 + Math.sin(j * 1.72) * Math.sqrt(2.8 * j);
        p.oval(u, v, 2, 2, [coral, leaf, gold, rose][Math.floor(x / 14) % 4]);
        p.dot(u - 1, v - 1, white);
      }
      p.line(x + 1, y - 5, x + 4, y - 8, jade, 2);
    }
  } else if (id === 'vegas') {
    const count = Math.round(w / 29),
      pitch = w / count;
    for (let j = 0; j < count; j++) {
      const x = pitch * j,
        lit = lights[j % 4];
      p.plate(x, 0, pitch, h, '#5d2942', lit, 4);
      p.box(x + 2, 3, pitch - 4, h - 9, ink);
      for (let i = 0; i < 3; i++) {
        const u = x + (pitch * (i + 1)) / 4;
        p.box(u - 3, 5, 6, h - 14, pale);
        p.box(u - 2, 5, 4, 2, white);
        if (!j || i === 1) p.sprite(u, y - 2, ['111', '  1', ' 1 ', ' 1 '], [ink, red]);
        else p.oval(u, y, 2, 2, j % 2 ? jade : red);
        p.box(u - 1, h - 7, 2, 1, lit);
      }
      p.box(x + 4, h - 4, pitch - 8, 1, lit);
      p.glow(x + pitch / 2, h - 4, 9, lit, 0.35);
    }
  } else if (id === 'antarctica') {
    p.plate(0, 0, w, h, steel, ice, 5);
    p.box(3, 3, w - 6, h - 10, '#385679');
    for (let x = 5; x < w - 8; x += 7) {
      p.box(x, 5, 2, h - 14, steel);
      p.box(x + 1, 5, 1, h - 16, stone);
      p.box(x, 3, 7, (x % 4) + 1, ice);
    }
    for (const s of signs) {
      p.plate(m + s * m * 0.56 - 11, y - 5, 22, 11, ink, pale, 2);
      for (let j = -1; j <= 1; j++)
        p.box(m + s * m * 0.56 + 5 * j - 2, y - 3, 4, 5, j ? blue : cyan);
    }
    p.plate(m - 7, 3, 14, h - 7, red, coral);
    for (let j = 0; j < 6; j++) {
      const theta = (j * Math.PI) / 3;
      p.line(m, y - 1, m + Math.sin(theta) * 5, y - 1 + Math.cos(theta) * 5, ice);
    }
    p.oval(m, y - 1, 1, 1, white);
  } else if (id === 'filmcity') {
    for (const s of signs)
      for (const t of signs) p.box(m + s * m * 0.57 - 6, h / 2 + t * (h / 2 - 3) - 2, 13, 5, ink);
    const paint = w > 128 ? '#a64a3e' : w > 98 ? '#286776' : '#c28242';
    p.plate(1, 4, w - 2, h - 7, '#472e37', pale, 3);
    p.box(3, 5, w - 6, h - 12, paint);
    for (const s of signs) {
      const hood = m + s * m * 0.69;
      for (const t of signs) {
        const row = h / 2 + t * (h * 0.5 - 5);
        p.oval(hood, row, m * 0.28, 4, ink);
        p.oval(hood, row, m * 0.26, 3, paint);
        p.line(hood - m * 0.21, row - 1, hood + m * 0.21, row - 1, coral);
        p.box(m + s * m * 0.51 - 2, row - 3, 5, 4, stone);
      }
      p.box(m + s * (m - 3), 8, 2, h - 18, pale);
      p.box(m + s * (m - 4), 10, 1, h - 22, stone);
      for (let k = 0; k < 5; k++) p.box(hood + s * k * 3, 8, 1, h - 18, '#220d215d');
    }
    p.plate(m * 0.46, 3, w * 0.48, h - 7, ink, stone);
    for (const s of signs) {
      p.box(m + s * m * 0.38 - 3, 7, 6, h - 17, blue);
      p.line(m + s * m * 0.38 - 1, 7, m + s * m * 0.38 + 2, h - 11, cyan);
      p.box(m + s * (m - 8), 6, 2, h - 14, pale);
      for (const t of signs) {
        p.oval(m + s * (m - 4), h / 2 + t * (h * 0.23), 2, 2, s < 0 ? red : ivory);
        p.box(m + s * m * 0.3 - 3, h / 2 + t * (h * 0.37), 8, 1, gold);
      }
      p.box(m + s * m * 0.09 - 1, 4, 2, h - 10, steel);
    }
    p.plate(m * 0.72, 5, w * 0.28, h - 11, pale, white);
    p.line(m * 1.64, h / 2, m * 1.88, h / 2, pale, 2);
    p.box(m * 0.76, h - 11, w * 0.235, 1, stone);
    p.box(m * 0.76, 8, w * 0.235, 1, white);
    for (const s of signs) p.oval(m + s * (m - 5), h / 2 - 1, 2, 2, s === 1 ? ivory : red);
  } else if (id === 'singapore') {
    p.plate(0, 0, w, h, blue, cyan, 5);
    p.box(3, 3, w - 6, h - 9, '#173445');
    for (let i = 5; i < w - 5; i += 5) {
      const j = y + Math.sin(i * 0.4) * 4;
      p.oval(i, j, 5, 5, i % 2 ? jade : '#405862');
      p.line(i - 3, j + 2, i + 2, j - 3, leaf);
      if (i % 3 === 1) lotus(p, i, j - 2, i % 2 ? rose : '#945bc2');
    }
    for (let i = 9; i < w - 9; i += 19) p.line(i + 3, 2, i - 4, h - 7, '#97f0fe5a', 3);
    p.box(3, h - 9, w - 6, 2, '#85dffe7e');
    p.box(3, h - 5, w - 6, 1, teal);
  } else if (id === 'berlin') {
    const n = Math.floor(w / 22),
      pitch = w / n;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * pitch,
        r = Math.floor(Math.min(y - 1, pitch * 0.45));
      p.plate(i * pitch, 0, pitch, h, dark, steel, 4);
      p.oval(x, y, r, r, ink);
      p.ring(x, y, r - 1, r - 1, steel);
      p.ring(x, y, r - 4, r - 4, stone);
      p.oval(x, y, 3, 3, steel);
      p.box(x - 1, y - 1, 2, 1, pale);
      p.box(x - 4, h - 5, 8, 1, i % 2 ? cyan : rose);
      p.dot(x + 6, h - 5, red);
    }
  } else if (id === 'kyoto') {
    p.plate(0, 1, w, h - 2, '#373446', pale);
    for (let j = 0; j < h - 9; j += 7) {
      for (let i = 3 - (j % 2) * 8; i < w; i += 17) {
        p.plate(i + 1, j + 1, 16, 8, j % 2 === 1 ? steel : '#5b6070', stone, 2);
        if ((i + j) % 3) p.box(i + 4, j + 5, 4, 1, '#393443');
      }
    }
    for (let i = 1; i < w - 4; i += 4) {
      p.box(i, 1, 5, 3 + (i % 5), '#3f554d');
      p.box(i, 2, 2, 2, leaf);
      if (i % 7 === 0) p.oval(i, h - 5, 2, 1, rose);
    }
  }
}

const teal = '#248391';
export function venuePost(p: Pixels, id: string) {
  const { w, h } = p,
    x = w / 2,
    y = h * 0.44;
  p.plate(0, 1, w, h - 1, dark, steel);
  if (id === 'charminar' || id === 'singapore' || id === 'kyoto') {
    const stoneLamp = id === 'kyoto',
      bloom = id === 'singapore',
      light = bloom ? cyan : ivory;
    p.plate(x - 8, h - 9, 17, 8, stoneLamp ? steel : bronze, stoneLamp ? pale : gold);
    p.plate(x - 6, 4, 13, h - 10, stoneLamp ? stone : dark, bloom ? jade : pale);
    p.box(x - 4, 6, 9, h - 15, stoneLamp ? coral : bloom ? teal : gold);
    p.box(x - 2, 7, 5, h - 17, light);
    p.box(x, 6, 1, h - 15, bloom ? jade : bronze);
    if (stoneLamp) {
      for (let i = 0; i < 6; i++) p.box(x - 2 * i, 2 + i, 4 * i + 1, 1, i % 2 ? stone : steel);
      p.oval(x, 2, 2, 2, pale);
    } else if (bloom) {
      for (let i = 0; i < 7; i++)
        p.oval(x + Math.cos(i * 1.62) * 10, 8 + Math.sin(i * 1.62) * 6, 2, 2, jade);
    } else {
      p.oval(x, 4, 7, 3, bronze);
      p.oval(x, 3, 4, 2, gold);
      p.box(x - 9, 6, 19, 2, ivory);
    }
    p.glow(x, y, 13, light, 0.5);
  } else if (id === 'bangkok' || id === 'antarctica') {
    const polar = id === 'antarctica';
    p.plate(x - 9, 5, 19, h - 6, polar ? red : bronze, polar ? coral : gold);
    p.oval(x, 6, 9, 5, ink);
    p.oval(x, 6, 8, 4, polar ? steel : gold);
    p.ring(x, 5, 8, 3, polar ? ice : pale);
    p.oval(x + 3, 7, 2, 1, ink);
    for (const j of [12, h - 8]) p.box(x - 9, j, 19, 2, polar ? pale : steel);
    if (polar) p.box(x - 6, 2, 11, 3, ice);
  } else if (id === 'vegas') {
    p.plate(x - 10, y - 9, 21, 22, '#9b2547', rose, 4);
    p.oval(x, y, 2, 2, white);
    for (const s of signs) for (const t of signs) p.oval(x + 5 * s, y + 5 * t, 2, 2, ivory);
    p.box(x - 7, y + 10, 5, 1, pale);
  } else if (id === 'filmcity') {
    for (const s of signs) {
      p.line(x, y, x + s * 10, h - 4, stone, 2);
      p.box(x + s * 11 - 1, y - 8, 3, 15, steel);
    }
    p.oval(x, y - 1, 10, 9, ink);
    p.oval(x, y - 2, 8, 7, bronze);
    p.oval(x, y - 2, 6, 5, ivory);
    p.oval(x - 1, y - 3, 3, 3, white);
    p.glow(x, y - 4, 16, ivory, 0.5);
  } else if (id === 'berlin') {
    const r = Math.floor(y) - 2;
    p.oval(x, y, r + 1, r + 1, ink);
    p.ring(x, y, r, r, steel);
    for (let j = 0; j < 5; j++) {
      const a = j * 1.257;
      p.line(x - 1, y - 1, x + Math.sin(a) * r * 0.65, y + Math.cos(a) * r * 0.65, stone, 3);
    }
    p.oval(x, y, 3, 3, steel);
    p.ring(x, y, 2, 2, rose);
  }
}
