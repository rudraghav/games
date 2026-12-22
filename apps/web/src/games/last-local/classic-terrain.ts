import { drawEvent } from './classic-effects';
import { Pixels, signs } from './arcade-tiles';
import { paintBlock } from './classic-props';
import { treatments, type Treatment } from './direction';
import type { SimState } from './sim-model';
import type { Arena, Point } from './types';
import type { View } from './world';

const U = 20,
  W = 800,
  H = 600,
  margin = 100;
const black = '#0d1014',
  gold = '#e1a44c',
  cold = '#86dece';

function perimeter(p: Pixels, a: Arena) {
  const ward = a.id === 'ward',
    hollow = a.id === 'hollow',
    farm = a.id === 'farm';
  for (let i = 0; i < 4; i++) {
    const width = i % 2 ? H : W;
    p.c.save();
    p.c.translate(i === 1 || i === 2 ? W : 0, i >= 2 ? H : 0);
    p.c.rotate((i * Math.PI) / 2);
    for (let x = 0; x < width; x += 20) {
      if (Math.abs(x + 10 - width / 2) < 40) {
        p.box(x, -50, 20, 50, a.floor);
        p.box(x, -2, 20, 2, a.trim);
        for (let j = 0; j < 3; j++) {
          p.line(x + 3, -28 + j * 10, x + 10, -22 + j * 10, '#ae827766', 2);
          p.line(x + 16, -28 + j * 10, x + 10, -22 + j * 10, '#ae827766', 2);
        }
        continue;
      }
      if (ward) {
        p.plate(x, -29, 20, 30, '#38474a', '#788887');
        p.box(x + 3, -20, 14, 11, '#13272b');
        p.box(x + 3, -15, 14, 1, a.trim);
      } else if (farm) {
        p.box(x, -20, 20, 3, '#503826');
        p.box(x, -6, 20, 5, '#60462f');
        p.plate(x + 7, -24, 7, 25, '#876447', '#b18855');
        for (let j = 0; j < 8; j++)
          p.line(x + j * 3, -2, x + j * 3 - 4, -5 - ((j * 19) % 9), '#938358');
      } else {
        for (let j = 0; j < 20; j += 5) {
          p.box(x + j, -20, 2, 20, a.trim);
          p.box(x + j - 1, -22, 4, 4, a.trim);
          p.box(x + j, -24, 2, 2, a.trim);
        }
        p.box(x, -15, 20, 2, a.trim);
        p.box(x, -4, 20, 4, a.trim);
        if (!hollow) p.ring(x + 9, -21, 9, 7, '#878579');
        if (x % 40 === 0) p.box(x, -28, 6, 28, a.trim);
      }
      if (x % 100 === 0 && ward) {
        p.box(x + 2, -5, 15, 3, '#d6ece0');
        p.glow(x + 10, -2, 70, '#8ccac5', 0.3);
      }
    }
    for (const s of signs) {
      const x = width / 2 + s * 45;
      p.box(x - 5, -20, 10, 20, a.trim);
      p.box(x - 3, -7, 6, 5, '#ff7563');
      p.glow(x, -4, 43, '#ed4539', 0.5);
    }
    p.c.restore();
  }
}

function foundation(p: Pixels, a: Arena, look: Treatment) {
  let seed = 72138;
  const rand = (m: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) % m;
  };
  const ward = a.id === 'ward',
    hollow = a.id === 'hollow',
    base = a.id === 'base';
  p.box(-margin, -margin, W + 2 * margin, H + 2 * margin, hollow ? '#101010' : black);
  p.box(0, 0, W, H, a.floor);
  if (ward || base) {
    const size = ward ? 20 : 50;
    for (let y = 0; y < H; y += size)
      for (let x = 0; x < W; x += size) {
        const tile = ward ? ((x + y) % 40 ? '#374649' : '#3c4d4f') : '#444746';
        p.box(x + 1, y + 1, size - 1, size - 1, tile);
        p.box(x + 1, y + 1, size - 1, 1, '#eeeeee16');
        if (rand(10) === 0) {
          const m = x + rand(size - 10);
          p.line(m, y, m + 7, y + 8, '#0c0c0c70');
          p.line(m + 7, y + 8, m + 4, y + 14, '#0c0c0c70');
        }
      }
    if (ward) {
      for (const d of signs) {
        const x = 400 + d * 43,
          y = 300 + d * 43;
        for (const u of [0, 446]) p.box(x, u, 4, 154, '#80cfbd60');
        for (const u of [0, 576]) p.box(u, y, 224, 4, '#80cfbd60');
        for (const u of [48, 502]) {
          p.box(x + 8 * d, u, 2, 45, '#a1bfb950');
          p.line(x + 8 * d, u + 20, x + 18 * d, u + 25, '#a1bfb950', 2);
        }
      }
      // Drag marks and pages from broken clipboards.
      for (const b of a.blocks.filter((b) => b.prop === 2)) {
        const x = b.x * U,
          y = b.y * U;
        for (let i = 0; i < 17; i++) {
          p.box(x + rand(57) - 28, y + rand(85) - 42, 4 + rand(4), 6, '#bbcabc60');
          if (b.x < 20)
            p.oval(x + rand(28) - 14, y + rand(48), 1 + rand(7), rand(9) + 2, '#59172062');
        }
      }
    } else {
      for (const d of signs) {
        for (let x = 6; x < W; x += 31) p.box(x, 300 + d * 37, 19, 3, '#e3c77d65');
        p.box(400 + d * 37, 0, 3, 253, '#e3c77d65');
        p.box(400 + d * 37, 347, 3, 253, '#e3c77d65');
        for (let x = 0; x < W; x += 7) p.line(x, 300 + d * 14, x + 3, 300 + d * 25, '#141b1c4f', 3);
      }
      // Weathered helipad and runway paint.
      p.ring(400, 300, 45, 45, '#d4ca9c59', 3);
      for (const x of [379, 413]) p.box(x, 274, 8, 52, '#d4ca9c4a');
      p.box(380, 296, 38, 8, '#d4ca9c4a');
    }
  } else {
    // A low-contrast texture for walkable areas. Crop rows stop at the
    // two intersecting dirt paths. The estate uses worn flagstones.
    if (hollow) {
      for (let y = 0; y < H; y += 12)
        for (let x = 0; x < W; x += 20) {
          const lane = Math.abs(x - 390) < 40 || Math.abs(y - 294) < 32;
          const radius = Math.hypot(x - 390, y - 294);
          if (!lane && Math.abs(radius - 158) > 19) continue;
          p.box(x + (y % 24 ? 4 : -4), y, 19, 11, rand(2) ? '#454545' : '#414141');
          p.box(x + (y % 24 ? 5 : -3), y, 18, 1, '#626262');
        }
      for (let i = 0; i < 5; i++) {
        const r = 46 - 5 * i;
        p.ring(400, 300, r, r, '#95959542');
      }
    } else {
      p.box(0, 255, W, 90, '#4f4031');
      p.box(353, 0, 94, H, '#4f4031');
      for (let y = 2; y < H; y += 15) {
        if (Math.abs(y - 300) < 46) continue;
        for (const x of [0, 450]) {
          p.box(x, y, 350, 6, '#18161340');
          p.box(x, y + 7, 350, 3, '#86754636');
        }
      }
      for (const d of signs)
        for (let y = 0; y < H; y += 5) {
          const x = 400 + d * 20 + Math.sin(y / 60) * 9;
          p.line(x - 3, y, x + 4, y + 3, '#2419166e', 2);
        }
    }
    for (let i = 0; i < 4600; i++) {
      const x = rand(W),
        y = rand(H);
      if (Math.abs(x - 400) < 45 || Math.abs(y - 300) < 45) continue;
      if (hollow && Math.abs(Math.hypot(x - 400, y - 300) - 158) < 23) continue;
      const c = hollow ? '#7272726c' : rand(2) ? '#be9a4f62' : '#96914b62';
      p.line(x, y, x - 2, y - rand(6), c);
      p.line(x, y, x + 2, y - rand(5), c);
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = rand(W),
      y = rand(H);
    if (i % 4 === 0) p.oval(x, y, rand(20) + 1, rand(13) + 1, i % 12 ? '#0000000f' : '#ffffff0b');
    p.box(x, y, 1 + rand(6), rand(2) + 1, i % 2 ? '#00000033' : '#ffffff1e');
  }
  for (const z of a.hazards) {
    const x = z.x * U,
      y = z.y * U;
    if (ward) {
      p.box(x - 24, y - 7, 48, 14, '#81d8c875');
      p.box(x - 7, y - 24, 14, 48, '#81d8c875');
      p.ring(x, y, 34, 34, '#6eada999', 2);
    } else if (base) {
      for (const r of [14, 32]) p.ring(x, y, r, r, '#d5935780', 2);
      for (const d of signs) {
        p.box(x - 1, y + d * 34 - 10, 2, 20, '#d5935780');
        p.box(x + d * 34 - 10, y - 1, 20, 2, '#d5935780');
      }
    } else if (hollow) {
      for (let i = 0; i < 15; i++)
        p.oval(x + rand(94) - 47, y + rand(68) - 34, rand(17) + 9, rand(6) + 5, '#d8d8d815');
    } else {
      for (let j = -25; j <= 25; j += 10) {
        p.box(x - 58, y + j, 116, 5, '#21150f6c');
        for (let i = -58; i < 58; i += 5)
          p.line(x + i, y + j, x + i + 2, y + j - rand(9), '#d5a35869', 2);
      }
    }
  }
  if (!hollow) p.box(0, 0, W, H, treatments[look].dust + '0d');
  perimeter(p, a);
  for (const b of a.blocks) paintBlock(p, a.id, b);
}

function station(p: Pixels, q: Point, shop: boolean) {
  const x = q.x * U,
    y = q.y * U,
    color = shop ? cold : gold;
  p.glow(x, y, 47, color, 0.28);
  p.ring(x, y, 21, 21, color);
  p.plate(x - 15, y - 15, 30, 30, '#35444a', color, 5);
  p.plate(x - 12, y - 12, 24, 22, black, color);
  p.sprite(
    x,
    y - 9,
    shop
      ? [' 1  1  1 ', ' 2  2  2 ', ' 2  2  2 ', ' 1  1  1 ', '         ', '111111111', '222222222']
      : [' 1111111 ', '111111111', '111111111', '   222   ', '   111   ', ' 1111111 ', ' 2222222 '],
    [black, color, '#ffe4af'],
    2,
  );
}
function bake(a: Arena, look: Treatment) {
  const base = new Pixels(W + 2 * margin, H + 2 * margin);
  base.c.translate(margin, margin);
  foundation(base, a, look);
  station(base, a.press, false);
  station(base, a.shop, true);
  return base;
}
export function classicTerrain(a: Arena, look: Treatment) {
  const base = bake(a, look),
    g = a.gate;
  const door = new Pixels(g.w * U, g.h * U);
  door.plate(0, 0, door.w, door.h, a.trim, '#aea89c');
  for (let x = 4; x < door.w - 3; x += 6) door.box(x, 1, 3, door.h - 4, black);
  door.box(0, 8, door.w, 4, '#9f7448');
  door.sprite(
    door.w / 2,
    1,
    ['0011100', '0100010', '0100010', '1111111', '1110111', '1110111', '1111111'],
    [black, '#ffe7b3'],
    2,
  );
  let opened: number | undefined;
  return {
    draw(c: CanvasRenderingContext2D, view: View, s: SimState, still: boolean) {
      const origin = view.project({ x: 0, y: 0 });
      c.save();
      c.fillStyle = black;
      c.fillRect(0, 0, view.width, view.height);
      c.imageSmoothingEnabled = false;
      c.translate(origin.x, origin.y);
      c.scale(view.scale / U, view.scale / U);
      c.drawImage(base.canvas, -margin, -margin);
      drawEvent(c, s, U, still);
      if (!s.gateOpen) opened = undefined;
      else opened ??= s.time;
      const gap = opened === undefined ? 0 : still ? 1 : Math.min(1, (s.time - opened) / 0.24);
      const w = Math.round((door.w * (1 - gap)) / 2);
      if (w > 0)
        for (const d of signs) {
          const src = d < 0 ? door.w / 2 - w : door.w / 2;
          const dest = d < 0 ? 0 : door.w - w;
          c.drawImage(
            door.canvas,
            src,
            0,
            w,
            door.h,
            g.x * U - door.w / 2 + dest,
            g.y * U - door.h / 2,
            w,
            door.h,
          );
        }
      if (!still) {
        const tick = Math.floor(s.time * 12),
          farm = a.id === 'farm',
          hollow = a.id === 'hollow';
        c.fillStyle = farm ? '#f5b5619b' : hollow ? '#dddddd61' : '#bcdfed52';
        for (let i = 0; i < 46; i++) {
          const x = (i * 213 + Math.floor((tick * ((i % 3) + 1)) / 2)) % W;
          const y = (i * 139 + (farm ? H - (tick % H) : tick % H)) % H;
          c.fillRect(x, y, hollow ? 4 : 1, a.id === 'base' ? 4 : 1);
        }
        c.fillStyle = '#ffcb71';
        for (let i = 0; i < (s.forging ? 10 : 2); i++)
          c.fillRect(
            a.press.x * U + ((i * 13 + tick) % 17) - 8,
            a.press.y * U - ((i * 11 + tick) % 20),
            1,
            2,
          );
      }
      c.restore();
    },
    dispose() {
      base.dispose();
      door.dispose();
    },
  };
}

export { classicPoster } from './classic-poster';
