import { Pixels, signs } from './arcade-tiles';
import type { Arena } from './types';

const night = '#10121a',
  slate = '#252735',
  amber = '#efac66';
const covers = new Map<string, string>();
function hospital(p: Pixels) {
  const blue = '#254046',
    cold = '#659c93',
    lamp = '#96daca';
  // Receding emergency wings and a flickering beacon.
  for (const x of [0, 259]) {
    p.box(x, 74, 96, 67, blue);
    p.box(x + 8, 66, 37, 10, blue);
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 4; j++)
        p.box(x + i * 10, 78 + j * 15, 7, 10, (i + j * 7) % 8 ? night : cold);
  }
  p.box(88, 45, 184, 100, night);
  p.box(96, 49, 166, 96, '#1b292d');
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 13; i++) {
      const x = 99 + i * 13,
        y = 51 + j * 17;
      p.box(x, y, 11, 14, blue);
      p.box(x, y, 10, 10, (i * 7 + j * 11) % 10 === 3 ? lamp : night);
      p.box(x + 4, y, 1, 12, blue);
    }
  p.box(142, 28, 72, 117, night);
  p.box(146, 30, 63, 115, blue);
  for (let i = 0; i < 12; i++) p.box(149 + i * 5, 32, 3, 98, '#14282a');
  p.box(171, 43, 13, 42, lamp);
  p.box(157, 57, 41, 13, lamp);
  p.glow(177, 63, 55, '#5cffe4');
  p.box(128, 111, 100, 8, night);
  p.box(136, 118, 84, 2, lamp);
  p.box(149, 120, 58, 22, cold);
  for (let i = 0; i < 5; i++) p.box(149 + i * 14, 120, 2, 22, night);
  p.glow(180, 135, 61, '#87ead0', 0.36);
  for (const d of signs) {
    const x = 178 + d * 125;
    p.box(x, 75, 2, 77, night);
    p.line(x, 75, x - 12 * d, 75, night, 2);
    p.box(x - 12 * d, 75, 5, 3, lamp);
    p.glow(x - 12 * d, 76, 27, '#7fefe4');
  }
}
function fort(p: Pixels) {
  for (const x of [34, 239]) {
    for (const d of signs) p.line(x, 145, x + d * 9, 63, night, 3);
    p.line(x - 13, 143, x + 14, 78, night, 3);
    p.line(x + 13, 143, x - 14, 78, night, 3);
    p.box(x - 24, 52, 48, 27, night);
    p.box(x - 26, 49, 52, 5, night);
    p.box(x - 20, 57, 40, 8, amber);
    for (let j = -2; j < 3; j++) p.box(x + 9 * j, 56, 2, 13, night);
    p.box(x - 11, 30, 2, 24, night);
    p.box(x - 12, 26, 4, 4, '#f06b43');
    p.glow(x, 57, 35, '#e3aa57', 0.45);
  }
  p.box(60, 106, 180, 42, slate);
  for (let x = 65; x < 240; x += 11) p.box(x, 113, 7, 9, x % 3 ? night : amber);
  p.box(97, 116, 113, 24, night);
  p.box(115, 98, 61, 20, night);
  p.box(125, 92, 21, 9, night);
  p.line(164, 104, 216, 95, night, 5);
  p.box(213, 93, 10, 7, night);
  p.box(204, 117, 5, 4, amber);
  p.glow(209, 119, 25, amber);
  for (let j = 0; j < 6; j++) p.oval(107 + j * 17, 134, 6, 6, slate);
}
function farm(p: Pixels) {
  const rust = '#72312a';
  p.box(89, 76, 28, 65, slate);
  p.oval(103, 76, 14, 10, slate);
  p.box(128, 87, 113, 59, rust);
  for (let j = 0; j < 20; j++) p.box(129 + j * 6, 89, 2, 49, '#381f24');
  for (let x = -63; x < 64; x++) {
    const y = 54 + Math.abs(x) * 0.63;
    p.box(x + 184, y, 1, 7, night);
    if (Math.abs(x) < 56) p.box(x + 184, y + 7, 1, 93 - y, rust);
  }
  p.box(175, 77, 18, 14, night);
  p.box(177, 78, 14, 10, amber);
  p.box(183, 78, 2, 10, rust);
  p.glow(184, 84, 23, '#ff9948', 0.5);
  p.box(157, 101, 52, 40, night);
  p.box(138, 103, 12, 17, night);
  p.box(217, 103, 12, 17, night);
  p.box(161, 103, 14, 35, '#b54d2b');
  p.glow(172, 122, 29, '#ff8f35');
  for (let x = 0; x < 72; x += 18) p.box(x + 161, 98, 2, 40, night);
  for (const d of signs) p.line(284 + d * 12, 145, 284, 63, night, 3);
  for (let j = 0; j < 10; j++) {
    const a = j * 0.628;
    p.line(284, 63, 284 + 28 * Math.cos(a), 63 + 28 * Math.sin(a), night, 2);
    p.line(
      284 + 15 * Math.cos(a),
      63 + 15 * Math.sin(a),
      284 + 27 * Math.cos(a),
      63 + 27 * Math.sin(a),
      night,
      5,
    );
  }
  p.oval(284, 63, 5, 5, night);
}
function chapel(p: Pixels) {
  const black = '#111111',
    red = '#d93228';
  p.box(99, 93, 138, 49, black);
  for (let i = -61; i <= 61; i++) p.box(173 + i, 64 + Math.abs(i) * 0.53, 1, 35, black);
  p.box(120, 60, 28, 70, black);
  for (let i = -16; i <= 16; i++) p.box(134 + i, 22 + Math.abs(i) * 2.3, 1, 43, black);
  p.box(133, 12, 2, 22, black);
  p.box(129, 16, 10, 2, black);
  for (let x = 121; x < 232; x += 16) {
    p.box(x, 105, 7, 18, '#676767');
    p.oval(x + 3, 106, 3, 6, '#676767');
    p.box(x + 3, 103, 1, 20, black);
  }
  p.oval(177, 86, 10, 10, red);
  p.box(175, 75, 4, 22, black);
  p.box(166, 82, 22, 4, black);
  p.glow(177, 86, 24, red);
  for (let x = 62; x < 340; x += 45) {
    p.box(x, 122, 4, 22, black);
    p.box(x - 6, 129, 16, 4, black);
  }
  for (let i = 0; i < 9; i++) {
    const x = 209 + ((i * 39) % 88),
      y = 26 + ((i * 33) % 49);
    for (const d of signs) p.line(x, y, x + d * 5, y - 3, black, 2);
  }
}

// Compact pixel illustrations are drawn once, without loading textures or
// allocating a full arena just to show a thumbnail in the destination list.
export function classicPoster(a: Arena) {
  const prev = covers.get(a.id);
  if (prev) return prev;
  const p = new Pixels(352, 198);
  const hollow = a.id === 'hollow',
    farmMap = a.id === 'farm',
    ward = a.id === 'ward';
  const sky = hollow ? '#191919' : farmMap ? '#3b202c' : ward ? '#122325' : '#192230';
  const hue = hollow ? '#a6a6a6' : farmMap ? '#ec7f49' : ward ? '#6fbbb5' : '#b97b57';
  const x = farmMap || ward ? 78 : 229;
  let seed = a.id.charCodeAt(0);
  const pick = (m: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) % m;
  };
  try {
    p.box(0, 0, 352, 198, sky);
    p.glow(175, 130, 232, hue, 0.88);
    p.glow(x, 65, 98, hue, 0.86);
    p.oval(x, 65, 34, 34, hollow ? '#dedede' : farmMap ? '#ffc17e' : ward ? '#93c6b8' : '#e3a469');
    for (let j = 0; j < 100; j++)
      p.box(pick(350) - 27, 20 + pick(77), pick(100), pick(5), sky + '42');
    for (let j = 0; j < 3; j++)
      for (let u = 0; u < 352; u++) {
        const y =
          93 + 14 * j + Math.sin(u / 25 + 3 * j) * 11 + Math.sin(u / 61 + 2 * j) * 17 + pick(4);
        p.box(u, y, 1, 152 - y, sky + '91');
      }
    (hollow ? chapel : farmMap ? farm : ward ? hospital : fort)(p);
    p.box(0, 141, 352, 57, sky);
    p.glow(172, 141, 96, hue, 0.25);
    for (let i = 0; i < 80; i++) p.box(pick(352) - 10, 140 + pick(58), 3 + pick(19), 1, hue + '33');
    const ink = hollow ? '#090909' : '#0b0d13';
    // Irregular files of shamblers. Stagger scale, stride and reach with depth.
    for (let i = 0; i < 5; i++) {
      const u = 75 + i * 50 + pick(28) - 14,
        v = 150 + pick(34);
      const k = (v - 125) / 50,
        lean = i % 2 ? 3 : -4;
      p.oval(u, v + 1, 14 * k, 2 * k, ink + '8b');
      p.oval(u + lean, v - 25 * k, 3 * k, 4 * k, ink);
      p.line(u + lean - 4 * k, v - 22 * k, u - 4 * k, v - 16 * k, ink, 8 * k);
      for (const d of signs) {
        p.line(u + d * 2 * k, v - 11 * k, u + d * (2 + i) * k, v, ink, 3 * k);
        p.line(
          u + lean + d * 3 * k,
          v - 19 * k,
          u + d * 8 * k + lean,
          v - (i === 2 ? 19 : 12) * k,
          ink,
          2 * k,
        );
      }
    }
    for (const d of signs) {
      if (ward || a.id === 'base') {
        // Broken entry barriers frame the flooded road.
        const x = d < 0 ? -4 : 275;
        p.box(x, 168, 84, 9, ink);
        for (let j = 4; j < 77; j += 13) p.line(x + j, 168, x + j + 7, 174, hue + '88', 3);
        for (const offset of [16, 65]) p.box(x + offset, 174, 5, 26, ink);
        p.box(x + 40, 162, 6, 6, '#f05238');
        p.glow(x + 43, 164, 21, '#f75440', 0.54);
        continue;
      }
      for (let i = 0; i < 167; i++) {
        const u = 176 + d * (72 + pick(113)),
          h = pick(41) * Math.pow(Math.abs(u - 176) / 176, 2) + 12;
        p.line(u, 198, u - 5, 198 - h, ink, 3);
        if (farmMap) p.line(u - 5, 198 - h, u - 8, 189 - h, '#744329', 3);
      }
      if (hollow) {
        const x = 176 + d * 132;
        p.box(x - 4, 118, 8, 80, ink);
        p.box(x - 19, 131, 38, 7, ink);
        p.box(x - 13, 171, 26, 24, ink);
      }
    }
    const url = p.canvas.toDataURL('image/png');
    covers.set(a.id, url);
    return url;
  } finally {
    p.dispose();
  }
}
