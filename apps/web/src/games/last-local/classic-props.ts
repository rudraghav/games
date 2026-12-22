import { Pixels, signs } from './arcade-tiles';
import type { Block } from './types';

const black = '#101318',
  steel = '#455457',
  rim = '#91aba8',
  chalk = '#b7bfb2',
  blood = '#692c30';
function cross(p: Pixels, x: number, y: number, s: number, c: string) {
  p.box(x - s, y - 3 * s, s * 2, s * 6, c);
  p.box(x - 3 * s, y - s, s * 6, s * 2, c);
}

// An operating island with tiled sinks and twin surgical lamps. The
// silhouettes, including rails and wheels, stay inside the collision box.
function hospital(p: Pixels, b: Block, w: number, h: number) {
  if (b.prop === 2) {
    p.plate(2, 0, w - 4, h, steel, rim, 4);
    p.plate(6, 4, w - 12, h - 11, '#8b9b93', chalk);
    p.plate(10, 6, 20, 11, '#adb3a7', '#dadbcd', 2);
    p.plate(7, 25, 26, 26, '#447b74', '#81b3a5');
    for (const x of [1, 35]) {
      p.plate(x, 10, 4, 32, steel, rim);
      for (const y of [4, 46]) p.box(x, y, 4, 8, black);
    }
    if (b.x < 20) {
      p.oval(18, 22, 7, 4, blood);
      p.line(17, 20, 11, 13, blood, 3);
      for (let j = 0; j < 11; j++) p.box(8 + ((j * 17) % 21), 17 + j * 2, 2, 2, '#551621ae');
    } else cross(p, 20, 37, 2, chalk);
    return;
  }
  p.plate(0, 0, w, h, '#447272', rim, 7);
  for (let x = 4; x < w - 6; x += 20) {
    p.plate(x, h - 9, 18, 8, '#395456', rim, 2);
    p.box(x + 5, h - 7, 7, 1, chalk);
  }
  if (b.prop === 1) {
    for (let x = 5; x < w - 20; x += 25) {
      p.plate(x, 4, 20, h - 16, steel, black, 2);
      if (x === 5) {
        p.box(x + 2, 6, 16, h - 20, '#142525');
        p.line(x + 2, 10, x + 6, 10, '#72dfad');
        p.line(x + 7, 13, x + 9, 6, '#72dfad');
        p.line(x + 10, 13, x + 16, 10, '#72dfad');
      } else {
        for (let i = 0; i < 3; i++) p.box(x + 4 + i * 5, 7, 3, h - 23, i === 1 ? chalk : rim);
      }
    }
    return;
  }
  p.plate(6, 6, w - 12, h - 20, '#243437', rim, 2);
  for (let y = 10; y < 62; y += 14) {
    p.plate(9, y, 19, 13, '#637678', rim, 2);
    p.box(18, y + 4, 3, 3, steel);
    p.plate(w - 28, y, 19, 13, '#354c50', steel, 2);
    for (let j = 0; j < 3; j++) p.box(w - 24 + j * 5, y + 2, 3, 7, j === 1 ? '#9e5e4e' : rim);
  }
  p.plate(36, 24, w - 72, 29, '#537579', rim);
  p.plate(42, 27, 12, 20, chalk, rim);
  cross(p, w / 2 + 4, 38, 3, '#b4d7c8');
  for (const d of signs) {
    const x = w / 2 + d * 20,
      y = d > 0 ? 18 : 55;
    p.line(w / 2, y + 6 * d, x, y, steel, 5);
    p.line(w / 2, y + 6 * d, x, y, rim, 2);
    p.oval(x, y, 11, 11, black);
    p.oval(x, y, 9, 9, rim);
    p.oval(x, y, 8, 8, steel);
    for (let j = 0; j < 5; j++)
      p.oval(x + 5 * Math.cos(j * 1.257), y + 5 * Math.sin(j * 1.257), 2, 2, '#dafff4');
    p.glow(x, y, 46, '#7bedd2', 0.32);
  }
}

function army(p: Pixels, b: Block, w: number, h: number) {
  const olive = '#63654b',
    light = '#9c9e75',
    shadow = '#393c33';
  if (b.prop === 2) {
    p.plate(0, 0, w, h, shadow, light, 5);
    for (let x = 4; x < w - 2; x += 7) p.box(x, 4, 4, h - 11, olive);
    for (const x of [4, w - 10]) p.plate(x, 1, 6, h - 3, steel, rim);
    p.plate(w / 2 - 9, h / 2 - 8, 18, 12, black, olive);
    for (let j = 0; j < 3; j++) p.box(w / 2 - 5 + j * 4, h / 2 - 6, 3, 6, '#c59856');
    return;
  }
  if (b.prop === 1) {
    for (let y = 0; y < h; y += 10)
      for (let x = 0; x < w; x += 20) {
        const j = (x / 20 + y / 10) % 3;
        p.plate(x, y, 20, 10, ['#79694f', '#6c634c', '#7e715a'][j], '#ac9871', 2);
        p.box(x + 3, y + 5, 10, 1, '#523e31a0');
        p.box(x + 16, y + 2, 1, 5, '#342f2a80');
      }
    return;
  }
  // Two opposing hulls, with barrels pointing towards the outer wall.
  if (b.y > 15) {
    p.c.translate(w, h);
    p.c.rotate(Math.PI);
  }
  for (const y of [0, 62]) {
    p.plate(0, y, 112, 18, black, steel);
    for (let i = 3; i < 110; i += 6) p.plate(i, y + 1, 5, 16, '#343932', '#626453', 2);
  }
  p.plate(3, 11, 110, 58, olive, light, 6);
  for (const y of [15, 53])
    for (let x = 8; x < 110; x += 15) p.plate(x, y, 14, 11, shadow, light, 2);
  p.plate(9, 24, 27, 28, shadow, light);
  for (let x = 12; x < 34; x += 4) p.box(x, 27, 2, 20, black);
  p.plate(80, 22, 25, 33, shadow, light);
  p.plate(78, 32, 62, 13, olive, light);
  p.plate(124, 30, 16, 17, shadow, light);
  p.plate(32, 18, 55, 42, olive, light, 5);
  p.plate(36, 22, 19, 32, shadow, olive);
  for (let i = 0; i < 3; i++) p.box(40, 27 + i * 9, 11, 2, light);
  p.oval(65, 36, 14, 14, black);
  p.oval(65, 35, 12, 12, light);
  p.oval(65, 36, 11, 11, olive);
  p.plate(59, 30, 12, 8, shadow, light);
  for (const y of [14, 58]) {
    p.box(105, y, 4, 6, '#e4b366');
    p.glow(111, y + 2, 30, '#ef9839', 0.44);
  }
}

function harvest(p: Pixels, b: Block, w: number, h: number) {
  const iron = '#423533',
    straw = '#a07c40',
    sun = '#c89f58',
    rust = '#853a29',
    red = '#bd5434';
  if (b.prop === 2) {
    p.plate(0, 0, w, h, iron, straw, 5);
    const r = w / 2 - 3;
    p.oval(w / 2, w / 2, r, r, straw);
    for (let i = 3; i < r; i += 5) p.ring(w / 2, w / 2, i, i, '#7a562a', 2);
    for (let i = 0; i < r * 4; i++) {
      const x = Math.sin(i * 1.22) * (r - 2),
        y = Math.cos(i * 1.22) * (r - 2);
      p.line(r + 3 + x, r + 3 + y, r + 3 + x * 1.12, r + 3 + y * 1.12, sun);
    }
    p.box(w / 2 - 1, 2, 3, h - 4, '#54432e');
    return;
  }
  if (b.prop === 1) {
    for (let y = 0; y < h; y += 40)
      for (let x = 0; x < w; x += 20) {
        p.plate(x, y, 20, 40, '#90703e', sun, 5);
        for (let j = 0; j < 48; j++)
          p.box(
            x + ((j * 13) % 17) + 1,
            y + ((j * 3) % 32) + 2,
            1,
            2,
            j % 3 ? '#65492590' : '#e3b9688c',
          );
        for (const i of [7, 28]) p.box(x + 1, y + i, 18, 2, '#523b2e');
      }
    return;
  }
  p.plate(0, 11, 136, 58, iron, '#916443', 6);
  for (const y of [0, 56]) {
    p.plate(26, y, 47, 24, black, iron);
    for (let j = 29; j < 69; j += 6) {
      p.line(j, y + 3, j + 4, y + 10, '#48423a', 3);
      p.line(j + 4, y + 11, j, y + 20, '#48423a', 3);
    }
    p.plate(96, y + 4, 28, 16, black, iron);
    for (let j = 98; j < 121; j += 5) p.box(j, y + 6, 2, 11, '#48423a');
  }
  p.plate(57, 22, 70, 36, rust, red, 5);
  p.plate(79, 26, 39, 24, red, '#db784a');
  for (let x = 99; x < 116; x += 4) p.box(x, 30, 2, 14, iron);
  p.plate(18, 11, 60, 58, rust, red);
  p.plate(22, 15, 51, 47, '#344740', black);
  p.plate(26, 14, 39, 42, '#a54b32', '#d87849');
  for (let y = 20; y < 50; y += 6) p.box(30, y, 30, 2, rust);
  p.box(67, 24, 3, 21, '#62837c');
  p.oval(90, 30, 6, 6, iron);
  p.oval(90, 30, 4, 4, black);
  for (const y of [24, 51]) {
    p.box(124, y, 4, 5, '#f6d085');
    p.glow(128, y, 30, '#f99835');
  }
}

function cemetery(p: Pixels, b: Block, w: number, h: number) {
  const ash = '#575759',
    chalk = '#a9a9a9',
    charcoal = '#282829',
    bone = '#828282';
  const slab = (x: number, y: number, w: number, h: number) => {
    p.box(x, y, w, h, '#101010');
    p.box(x + 2, y + 2, w - 4, h - 7, ash);
    p.box(x + 2, y + 2, w - 4, 2, bone);
    p.box(x + 2, y + 2, 2, h - 7, bone);
    p.box(x + 3, y + h - 5, w - 6, 3, charcoal);
  };
  if (b.prop !== 0) {
    for (let x = 0; x < w; x += w === 140 ? 35 : 40) {
      const size = w === 140 ? 35 : 40;
      slab(x, 0, size, h);
      slab(x + 4, 3, size - 8, h - 7);
      const cx = x + Math.floor(size / 2);
      p.box(cx - 2, 8, 5, 20, charcoal);
      p.box(cx - 8, 13, 17, 5, charcoal);
      p.box(cx - 2, 8, 4, 19, bone);
      p.box(cx - 8, 13, 16, 4, bone);
      p.box(cx - 2, 8, 1, 19, chalk);
      p.box(cx - 8, 13, 16, 1, chalk);
      if (b.prop === 2) {
        p.box(cx + 10, 25, 3, 5, '#b1b1b1');
        p.box(cx + 10, 21, 2, 4, '#ff8063');
        p.glow(cx + 11, 23, 18, '#f74629', 0.44);
      }
    }
    return;
  }
  slab(0, 0, w, h);
  slab(6, 6, w - 12, h - 20);
  for (const d of signs) for (const e of signs) slab(50 + d * 48, 46 + e * 44, 20, 20);
  for (let i = 0; i < 9; i++) slab(15 + i * 4, 15 + i * 4, 90 - i * 8, 80 - i * 8);
  p.box(44, 89, 32, 21, '#161616');
  p.box(48, 91, 24, 20, '#070707');
  for (let y = 108; y < h; y += 4) {
    p.box(38, y, 44, 3, ash);
    p.box(38, y, 44, 1, bone);
  }
  p.box(53, 21, 14, 60, charcoal);
  p.box(35, 37, 50, 14, charcoal);
  p.box(55, 22, 9, 55, bone);
  p.box(36, 38, 46, 9, bone);
  p.box(55, 22, 2, 55, chalk);
  p.box(36, 38, 46, 2, chalk);
  for (const x of [37, 81]) {
    p.box(x, 93, 3, 9, bone);
    p.box(x, 87, 3, 6, '#ff8b65');
    p.glow(x, 90, 30, '#ef372a', 0.43);
  }
}

export function paintBlock(p: Pixels, id: string, b: Block) {
  const w = b.w * 20,
    h = b.h * 20;
  p.c.save();
  p.c.translate(b.x * 20 - w / 2, b.y * 20 - h / 2);
  p.box(4, 6, w, h, '#00000059');
  p.box(1, 2, w, h, '#0000004a');
  const draw = id === 'ward' ? hospital : id === 'farm' ? harvest : id === 'base' ? army : cemetery;
  draw(p, b, w, h);
  p.c.restore();
}
