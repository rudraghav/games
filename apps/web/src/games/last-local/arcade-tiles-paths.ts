import type { Arena } from './types';
import {
  type Pixels,
  ink,
  cyan,
  gold,
  jade,
  ivory,
  rose,
  coral,
  pale,
  signs,
} from './arcade-tiles';

// Paint the inlaid paths into the ground cache, below enemies, loot and hazard telegraphs.
export function venueFloor(p: Pixels, a: Arena, rand: (n: number) => number) {
  const { id } = a;
  if (id === 'charminar') {
    for (let x = 0; x <= 640; x += 64)
      for (let y = 0; y <= 390; y += 52) {
        for (const s of signs)
          for (const t of signs) {
            p.line(x + s * 32, y, x, y + t * 26, gold + '32');
            p.line(x + 17 * s, y, x + 6 * s, y + 4 * t, gold + '45');
            p.line(x + 6 * s, y + 4 * t, x, y + 13 * t, gold + '45');
            p.line(x + 10 * s, y + 8 * t, x + 5 * s, y, rose + '54');
            p.line(x + 10 * s, y + 8 * t, x, y + 4 * t, rose + '54');
          }
        p.oval(x, y, 2, 2, ivory + '52');
      }
    for (const b of a.blocks)
      if (b.prop === 2) {
        p.glow(b.x * 16, b.y * 13 + 6, 46, coral, 0.33);
        for (let j = 0; j < 30; j++)
          p.box(
            b.x * 16 + rand(64) - 32,
            b.y * 13 + rand(42) - 18,
            2,
            1,
            j % 2 ? gold + '80' : rose + '70',
          );
      }
  } else if (id === 'bangkok') {
    for (const x of [103, 256, 465]) {
      p.box(x - 39, 0, 79, 390, ink + '92');
      for (let y = 0; y < 390; y += 8) {
        p.box(x - 34, y, 69, 7, rand(2) ? '#473132' : '#3e2e35');
        p.box(x - 34, y, 69, 1, '#734745');
        p.box(x + rand(39) - 26, y + 4, rand(17) + 5, 1, ink + '66');
        for (const s of signs) p.dot(x + s * 31, y + 3, pale + '60');
      }
    }
    for (let j = 0; j < 180; j++) {
      const x = rand(640),
        y = rand(390);
      if ([103, 256, 465].some((q) => Math.abs(x - q) < 44)) continue;
      p.box(x, y, rand(10) + 2, 1, cyan + '38');
      if (j % 6 === 0) {
        p.oval(x, y, 7, 4, ink + '70');
        p.oval(x, y - 1, 6, 3, jade + '88');
        p.line(x, y, x + 5, y - 2, ink + '90');
        p.oval(x - 4, y - 4, 2, 2, rose + '99');
      }
    }
  } else if (id === 'vegas') {
    p.box(0, 0, 640, 390, '#45123788');
    for (let x = 0; x < 690; x += 49)
      for (let y = 0; y < 425; y += 42) {
        for (const s of signs)
          for (const t of signs) {
            p.line(x + s * 23, y, x, y + t * 19, rose + '49');
            p.line(x + s * 5, y, x, y + t * 8, gold + '61');
            p.box(x + s * 13, y + t * 4, 2, 2, rose + '69');
          }
        p.line(x, y - 4, x, y + 4, coral + '4d', 2);
      }
    for (const x of [72, 320, 568])
      for (const n of [0, 4, 72, 76]) {
        p.box(x + n - 38, 0, 1, 390, gold + '8c');
        for (let y = 3; y < 390; y += 12) p.box(x + n - 39, y, 3, 3, ivory + '5e');
      }
  } else if (id === 'antarctica') {
    for (let j = 0; j < 80; j++) {
      let x = rand(640),
        y = rand(390);
      p.oval(x, y, rand(42) + 16, rand(12) + 5, '#a5e5f214');
      for (let i = 0; i < 6; i++) {
        const u = x + rand(17) - 5,
          v = y + rand(11);
        p.line(x, y, u, v, '#030e2555', 2);
        p.line(x - 1, y, u - 1, v, '#9bcadd48');
        x = u;
        y = v;
      }
    }
    for (const x of [113, 349, 507])
      for (const s of signs)
        for (let y = 0; y < 390; y += 6) {
          p.line(x + s * 11, y, x + s * 20, y + 3, '#09142770', 2);
          p.line(x + s * 11, y + 2, x + s * 20, y + 5, '#aec8df2b');
        }
  } else if (id === 'filmcity') {
    for (const x of [85, 354, 556]) {
      p.box(x - 34, 0, 68, 390, ink + 'ad');
      for (let y = 0; y < 390; y += 48) {
        p.box(x - 25, y + 1, 50, 45, '#4a2b36');
        for (let j = 0; j < 6; j++)
          for (const s of signs) p.box(x + s * 30 - 2, y + j * 8, 4, 4, ivory + '47');
        for (let i = 0; i < 5; i++) {
          const theta = i * 1.257;
          p.line(
            x + 15 * Math.sin(theta),
            y + 24 - 13 * Math.cos(theta),
            x + 15 * Math.sin(theta + 2.513),
            y + 24 - 13 * Math.cos(theta + 2.513),
            gold + '77',
          );
        }
      }
    }
    for (const b of a.blocks)
      if (b.prop === 2) {
        for (let i = 0; i < 67; i++)
          p.box(b.x * 16 - i * 0.42, b.y * 13 + i, 1 + i * 0.84, 1, ivory + '18');
      }
  } else if (id === 'singapore') {
    for (const x of [112, 320, 528])
      for (const y of [67, 247]) {
        for (const r of [48, 51, 91, 95]) p.ring(x, y, r, 0.81 * r, cyan + '3c');
        for (let i = 0; i < 12; i++) {
          const angle = (i * Math.PI) / 6;
          for (const s of signs) {
            const u = x + 27 * Math.cos(angle + s * 0.31),
              v = y + 22 * Math.sin(angle + s * 0.31);
            p.line(x, y, u, v, jade + 'b2');
            p.line(u, v, x + 47 * Math.cos(angle), y + 38 * Math.sin(angle), jade + 'b2');
          }
          p.oval(
            x + 72 * Math.cos(angle),
            y + 59 * Math.sin(angle),
            2,
            2,
            i % 2 ? rose + '6a' : cyan + '5d',
          );
        }
      }
  } else if (id === 'berlin') {
    for (let x = 0; x < 640; x += 40)
      for (let y = 0; y < 390; y += 33) {
        p.box(x, y, 40, 33, ink + 'b0');
        p.box(x + 1, y + 1, 38, 31, rand(2) ? '#292733' : '#242433');
        p.box(x + 3, y + 2, 34, 1, '#62596558');
        for (const s of signs) p.dot(x + 20 + s * 16, y + 27, pale + '44');
        if (x % 160 === 0) for (let i = 4; i < 36; i += 3) p.box(x + i, y + 4, 2, 21, ink + 'be');
        if ((x / 40 + y / 33) % 4 === 0) p.box(x + 11, y + 28, 18, 1, rose + '78');
      }
  } else if (id === 'kyoto') {
    for (const x of [93, 336, 526]) {
      for (let y = 0; y < 390; y += 12) {
        p.box(x - 39, y, 78, 12, ink + 'a8');
        for (let i = -1; i <= 1; i++) {
          const u = x - 12 + i * 25;
          p.box(u, y, 23, 11, rand(2) ? '#37344a' : '#403747');
          p.box(u + 1, y + 1, 19, 1, pale + '2c');
          p.box(u + rand(15), y + 8, 7, 2, jade + '58');
        }
      }
      for (const s of signs)
        for (let y = 0; y < 390; y += 26) p.oval(x + s * 40, y, 2, 2, coral + '8c');
    }
    for (let i = 0; i < 48; i++) {
      const x = rand(640),
        y = rand(390);
      for (let j = 0; j < 20; j++)
        p.box(
          x + rand(56) - 28,
          y + rand(32) - 16,
          2,
          (j % 2) + 1,
          j % 3 ? rose + '58' : '#ffc8b867',
        );
    }
  }
}

// Low-frequency atmospheric details move in whole pixels; reduced-motion mode skips them.
export function venueMotion(c: CanvasRenderingContext2D, a: Arena, t: number) {
  const { id } = a;
  if (id === 'antarctica' || id === 'kyoto') {
    const snow = id === 'antarctica';
    c.fillStyle = snow ? '#b9edff8a' : '#f799a893';
    for (let i = 0; i < (snow ? 92 : 48); i++) {
      const x = (i * 167 + t * (snow ? 5 : 1) + Math.round(8 * Math.sin(i + t * 0.17))) % 640;
      const y = (i * i * 103 + t * (1 + (i % 3))) % 390;
      c.fillRect(x, y, snow ? 3 : 2, 1 + (i % 2));
    }
  } else if (id === 'charminar' || id === 'singapore') {
    // Moths above the street lamps and fireflies in the gardens.
    c.fillStyle = id === 'charminar' ? ivory : cyan;
    for (const b of a.blocks)
      if (b.prop === 2)
        for (let j = 0; j < 3; j++) {
          const phase = t * 0.17 + b.y + j * 2.09;
          c.fillRect(
            Math.round(b.x * 16 + Math.sin(phase) * 14),
            Math.round(b.y * 13 - 7 + Math.sin(phase * 1.5) * 8),
            1 + (j % 2),
            1,
          );
        }
  } else if (id === 'filmcity') {
    const b = a.blocks[0];
    c.fillStyle = ivory;
    for (const s of signs) {
      const x = b.x * 16 + s * ((t % 10) * 6 + 4);
      c.fillRect(Math.round(x), Math.round(b.y * 13) + 19, 2, 2);
      c.fillRect(Math.round(x), Math.round(b.y * 13) - 24, 2, 2);
    }
  } else if (id === 'bangkok') {
    c.fillStyle = cyan + '83';
    for (const b of a.blocks)
      if (b.prop === 1) {
        const x = Math.round(b.x * 16),
          y = Math.round(b.y * 13);
        for (const r of signs) {
          const u = b.w > b.h ? x + ((t + Math.round(b.y) * 4) % 28) - 14 : x + r * (b.w * 8 + 2);
          const v = b.w > b.h ? y + r * (b.h * 6.5 + 2) : y + ((t + Math.round(b.x) * 4) % 28) - 14;
          c.fillRect(Math.round(u) - 2, Math.round(v), 5, 1);
        }
      }
  } else if (id === 'berlin' || id === 'vegas') {
    const b = a.blocks[0],
      x = Math.round(b.x * 16),
      y = Math.round(b.y * 13);
    if (id === 'vegas') {
      c.fillStyle = ivory;
      c.fillRect(
        x + Math.round(28 * Math.cos(0.29 * t)) - 1,
        y + Math.round(18 * Math.sin(0.29 * t)) - 2,
        3,
        3,
      );
    } else {
      for (let i = -5; i <= 5; i++) {
        c.fillStyle = i % 3 ? cyan : rose;
        c.fillRect(x + i * 3, y - 22, 2, (t + i * i) % 9);
      }
    }
  }
}
