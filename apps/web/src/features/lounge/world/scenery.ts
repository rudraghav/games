import type { Destination } from '@/shared/lounge-path';
import { seeded } from './model/random';

// The same horizon appears on the door chooser and behind the tables. No separate
// thumbnails or additional downloads. Colours here are game art, not interface text.
export const skies = {
  dunes: ['#191636', '#9c4a52', '#ffbe62'],
  frat: ['#13233a', '#641e2f', '#ffdf8b'],
  salon: ['#341d35', '#d25732', '#ffca63'],
  terrace: ['#28264a', '#c76258', '#ffbd73'],
  garden: ['#09243e', '#438f8c', '#b5f4ca'],
  reef: ['#0b687e', '#093554', '#7ee9df'],
  stars: ['#171439', '#55428a', '#ffdb94'],
} as const;
const floors = {
  dunes: ['#865445', '#915949', '#dabb87'],
  frat: ['#623b35', '#86503a', '#cc9668'],
  terrace: ['#663836', '#783f36', '#ea9570'],
  garden: ['#174e47', '#215e52', '#98c88c'],
  reef: ['#105069', '#106078', '#69d7d6'],
  stars: ['#292450', '#343067', '#9987da'],
} as const;
const tau = 2 * Math.PI;
type Brush = CanvasRenderingContext2D;
function disc(c: Brush, x: number, y: number, r: number, colour: string, ratio = 1, angle = 0) {
  c.fillStyle = colour;
  c.beginPath();
  c.ellipse(x, y, r, r * ratio, angle, 0, tau);
  c.fill();
}
function halo(c: Brush, x: number, y: number, r: number, colour: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, colour.slice(0, 7) + '00');
  c.fillStyle = light;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function line(c: Brush, colour: string, width: number, ...coords: number[]) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.stroke();
}

export function paintHorizon(canvas: HTMLCanvasElement, id: Destination) {
  const c = canvas.getContext('2d');
  if (!c) return;
  const [top, bottom, light] = skies[id];
  const r = seeded(73);
  const h = 256;
  const w = Math.round((h * canvas.width) / canvas.height);
  c.save();
  c.scale(canvas.width / w, canvas.height / h);
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, top);
  sky.addColorStop(0.79, bottom);
  sky.addColorStop(1, top);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 2; i++) disc(c, r() * w, r() * h, r() ** 4 * 1.8 + 0.35, '#fff7d6a6');
  const x = w * 0.64;
  if (id === 'dunes') {
    // The panorama repeats along long walls.
    for (let i = 0; i < 16; i++) halo(c, r() * w, 108 + r() * 48, 36, '#f7a46726');
    for (let j = 0; j < 3; j++) {
      const ink = ['#8e4454', '#60344b', '#301e3a'][j];
      for (let a = 0; a < w; a += 2) {
        const b = 149 + 36 * j + 18 * Math.sin(a * 0.019 + j) + 9 * Math.sin(a * 0.028 + j);
        c.fillStyle = ink;
        c.fillRect(a, b, 3, h);
      }
    }
    for (let a = 44; a < w; a += 152) {
      const y = 111 + r() * 45;
      disc(c, a, y, 25, '#301e3a');
      c.fillStyle = '#301e3a';
      c.fillRect(a - 1, y - 35, 2, 20);
      c.fillRect(a - 25, y, 50, 125);
      for (let k = -16; k < 18; k += 16) {
        disc(c, a + k, y + 6, 4, light);
        c.fillStyle = light;
        c.fillRect(a + k - 4, y + 6, 8, 13);
      }
    }
  } else if (id === 'frat') {
    for (let y = 0; y < h; y += 17)
      for (let a = y % 2 ? -27 : 0; a < w; a += 54) {
        c.fillStyle = r() < 0.25 ? '#593138' : '#462834';
        c.fillRect(a, y, 52, 15);
      }
    for (let a = 50; a < w; a += 128) {
      halo(c, a, 60, 92, '#fd994066');
      c.beginPath();
      c.moveTo(a - 40, 25);
      c.lineTo(a + 40, 25);
      c.lineTo(a + 40, 133);
      c.lineTo(a, 174);
      c.lineTo(a - 40, 133);
      c.closePath();
      c.fillStyle = a % 256 === 50 ? '#84223b' : '#12344a';
      c.fill();
      c.strokeStyle = light;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = light;
      c.font = '900 44px Georgia';
      c.textAlign = 'center';
      c.fillText(a % 256 === 50 ? '27' : '91', a, 102);
    }
  } else if (id === 'salon') {
    // Keep the tiled arch and pendant lamps in the centre of the square crop.
    const mid = w / 2;
    c.fillStyle = '#432539';
    c.fillRect(0, 0, w, h);
    for (const offset of [0, 14, 28]) {
      const width = 126 - offset;
      c.beginPath();
      c.moveTo(mid - width, h);
      c.lineTo(mid - width, 126);
      c.bezierCurveTo(mid - width, 48, mid - 30, 44, mid, offset + 2);
      c.bezierCurveTo(mid + 30, 44, mid + width, 48, mid + width, 126);
      c.lineTo(mid + width, h);
      c.fillStyle = offset === 0 ? '#b65c36' : offset === 14 ? '#f4b85e' : '#702735';
      c.fill();
    }
    for (const dx of [-60, 0, 60]) {
      const a = mid + dx,
        y = dx === 0 ? 102 : 146;
      line(c, '#edb86b', 3, a, 0, a, y);
      halo(c, a, y, 72, '#ff993bd0');
      disc(c, a, y, 17, '#ffbb49', 1.5);
      disc(c, a, y, 9, '#ffefaf', 2.2);
      line(c, '#2c1931', 5, a - 12, y - 22, a + 12, y - 22);
      line(c, '#2c1931', 5, a - 12, y + 22, a + 12, y + 22);
    }
    c.fillStyle = '#302133';
    c.fillRect(mid - 88, 202, 176, 54);
    for (let i = 0; i < 26; i++)
      disc(c, mid - 74 + 148 * r(), 254, 5 + r() * 7, i % 2 ? '#ffb435' : '#eb623b', 1 + r() * 3);
  } else if (id === 'terrace') {
    halo(c, x, 115, 120, '#ffc364a0');
    disc(c, x, 115, 47, '#ffe0a0');
    for (let i = 0; i < 3; i++) {
      const colour = ['#7a4259', '#452b48', '#271c38'][i];
      for (let left = -4; left < w;) {
        const width = 13 + r() * 35;
        const y = 133 + i * 31 - r() * 90;
        c.fillStyle = colour;
        c.fillRect(left, y, width, h - y);
        if (r() < 0.22) c.fillRect(left + width * 0.5, y - 20, 2, 23);
        for (let a = left + 4; a < left + width - 4; a += 8)
          for (let b = y + 6; b < 236; b += 10)
            if (r() < 0.48) {
              c.fillStyle = r() < 0.4 ? '#f7b76da8' : '#ee8b6760';
              c.fillRect(a, b, 4, 5);
            }
        left += width;
      }
    }
    for (let i = 0; i < 130; i++) {
      const a = r() * w,
        b = r() * h;
      line(c, '#abc6ef42', 1.4, a, b, a - 6, b + 18);
    }
    c.strokeStyle = '#2d1a30';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 10);
    c.quadraticCurveTo(w / 2, 90, w, 10);
    c.stroke();
    for (let a = 20; a < w; a += 58) {
      const b = 23 + 160 * (a / w) * (1 - a / w);
      line(c, '#311838', 2, a, b - 14, a, b);
      halo(c, a, b, 37, '#ff984aaa');
      disc(c, a, b, 8, light, 1.26);
      disc(c, a - 2, b - 1, 4, '#fff2bb', 1.55);
    }
  } else if (id === 'garden') {
    halo(c, x, 77, 125, '#bdffe098');
    disc(c, x, 77, 42, '#fff7c8');
    for (let j = 0; j < 3; j++) {
      const pine = ['#27576a', '#143e50', '#0c303a'][j];
      for (let a = -40; a < w + 50; a += 14) {
        const y = 140 + j * 36 + Math.sin(a * 0.02 + j * 2) * 20;
        disc(c, a, y + 45, 52, pine, 1 + r());
      }
    }
    for (let a = 15; a < w; a += 120) {
      const b = 103 + r() * 84;
      line(c, '#0c272f', 7, a, 245, a + 15, b, a - 16, b - 33);
      for (let j = 0; j < 46; j++) {
        const angle = r() * tau;
        disc(
          c,
          a + Math.sin(angle) * 52 * r(),
          b - 26 + Math.cos(angle) * 28 * r(),
          6 + r() * 12,
          j < 25 ? '#165553' : j < 39 ? '#358274' : '#7fba85',
          0.59,
          angle,
        );
      }
    }
    for (let j = 0; j < 56; j++) {
      const a = r() * w,
        b = 95 + r() * 136;
      halo(c, a, b, 14, '#cdff8470');
      disc(c, a, b, 1.9, '#fff8a7');
    }
  } else if (id === 'reef') {
    for (let a = 10; a < w + 90; a += 95) {
      line(c, '#75fff51c', 12 + 35 * r(), a, -8, a - 123, 256);
      halo(c, a, 0, 148, '#74fccc65');
    }
    for (let i = 0; i < 24; i++) {
      const a = r() * w,
        b = 50 + r() * 122;
      const size = 3 + r() * 10;
      const colour = i % 4 ? '#052e46' : '#ffac74';
      disc(c, a, b, size, colour, 0.43, -0.2);
      line(
        c,
        colour,
        size * 0.52,
        a - size * 1.35,
        b - size * 0.08,
        a - size * 0.85,
        b + size * 0.2,
        a - size * 1.2,
        b + size * 0.71,
      );
    }
    for (let a = 0; a < w; a += 14) {
      const b = 170 + 75 * r(),
        colour = r() < 0.68 ? '#092b46' : '#b25469';
      line(c, colour, 6, a, h, a + 6, b, a + 3, b - 9);
      line(c, colour, 4, a + 2, b + 20, a - 9, b + 12, a - 9, b - 3);
      disc(c, a + 3, b - 9, 4, colour);
    }
  } else {
    for (let i = 0; i < 104; i++) {
      const a = r() * w;
      halo(
        c,
        a,
        190 - (a / w) * 160 + 80 * (r() - 0.5),
        22 + 100 * r(),
        i % 4 ? '#ad75ed18' : '#f797c72a',
      );
    }
    halo(c, x, 110, 111, '#ef9d7185');
    disc(c, x, 110, 54, '#da835e');
    disc(c, x - 9, 99, 43, '#ffb675');
    c.strokeStyle = '#ffe4ae';
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(x, 110, 97, 14, -0.35, 0, Math.PI);
    c.stroke();
    disc(c, x - 152, 157, 13, '#79e1dc');
    for (let j = 0; j < 32; j++) {
      const a = r() * w,
        b = r() * h;
      halo(c, a, b, 14, '#a29aff');
      disc(c, a, b, 2.2, '#fffbcb');
      line(c, '#ffebc6a0', 1, a, b - 7, a, b + 7);
      line(c, '#ffebc6a0', 1, a - 6, b, a + 6, b);
    }
  }
  line(c, '#192338', 14, 0, h - 5, w, h - 5);
  line(c, light, 2, 0, h - 12, w, h - 12);
  c.restore();
}

/** Small, seamless material tiles. A single texture is instanced at all six tables. */
export function surfaceFor(name: string, id: Destination) {
  if (id === 'salon') return null;
  const sky = name === 'wall-north.webp' || name === 'wall-side.webp';
  const rug = name === 'rug.webp';
  const runner = name === 'runner.webp';
  if (!sky && !rug && !runner && name !== 'floor-teak.webp') return null;
  const tile = document.createElement('canvas');
  tile.width = name === 'wall-north.webp' ? 1024 : 512;
  tile.height = sky ? 256 : 512;
  if (sky) {
    paintHorizon(tile, id);
    return tile;
  }
  const [base, shade, trim] = floors[id];
  const gold = skies[id][2];
  const c = tile.getContext('2d')!;
  const r = seeded(16);
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 512);
  if (rug) {
    c.translate(256, 256);
    for (const [radius, colour] of [
      [256, '#190f2566'],
      [246, gold],
      [240, shade],
      [230, base],
      [204, trim],
      [200, base],
      [185, shade],
    ] as const)
      disc(c, 0, 0, radius, colour);
    for (let i = 0; i < 32; i++) {
      c.rotate(tau / 32);
      const colour = i % 2 ? trim : gold;
      if (id === 'garden') disc(c, 0, 216, 14, colour, 0.5, 0.45);
      else if (id === 'reef') disc(c, 0, 218, i % 2 ? 4 : 10, colour);
      else if (id === 'stars') line(c, colour, 3, 0, 205, 0, i % 2 ? 218 : 232);
      else line(c, colour, 4, -21, 205, 0, 229, 21, 205);
      line(c, base, 2, 0, 185, 0, 116);
    }
    c.resetTransform();
  } else if (runner) {
    c.fillStyle = shade;
    c.fillRect(0, 0, 512, 512);
    for (const b of [12, 23, 489, 500]) line(c, trim, 3, 0, b, 512, b);
    for (let i = 0; i < 8; i++) for (const b of [43, 469]) disc(c, 32 + i * 64, b, 5, gold);
    for (let i = 0; i < 4; i++)
      line(
        c,
        base,
        4,
        i * 128,
        256,
        i * 128 + 64,
        193,
        i * 128 + 128,
        256,
        i * 128 + 64,
        319,
        i * 128,
        256,
      );
  } else if (id === 'terrace') {
    // Deck boards follow the trestles. Cool puddles break the reflected lamp light.
    for (let y = 0; y < 512; y += 64) {
      c.fillStyle = y % 128 ? shade : '#733c35';
      c.fillRect(0, y + 2, 512, 58);
      line(c, '#fbb87648', 2, 0, y + 3, 512, y + 3);
      const x = y % 128 ? 128 : 384;
      line(c, base, 5, x, y, x, y + 61);
      for (const k of [-12, 12]) disc(c, x + k, y + 32, 3, '#3b2528');
      for (let i = 0; i < 8; i++) {
        const offset = 8 + r() * 374;
        const grain = y + 6 + r() * 46;
        line(c, '#e89c7416', 1.5, offset, grain, offset + r() * 120, grain + 2);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = 76 + r() * 358,
        y = 35 + r() * 442;
      disc(c, x, y, 44 + r() * 31, '#4c538139', 0.37);
      disc(c, x - 16, y - 6, 15 + r() * 20, '#ffc57f39', 0.19);
    }
  } else if (id === 'frat') {
    for (let y = 0; y < 512; y += 64)
      for (let a = y % 128 ? -128 : 0; a < 512; a += 256) {
        c.fillStyle = r() > 0.45 ? shade : '#724234';
        c.fillRect(a, y, 254, 62);
        for (let i = 0; i < 20; i++) {
          const y0 = y + r() * 61;
          line(c, '#f2ae720f', 1, a + 8, y0, a + 117, y0 + 1, a + 220, y0);
        }
        disc(c, a + 11, y + 8, 2, '#2c1e24');
        disc(c, a + 11, y + 55, 2, '#2c1e24');
      }
  } else if (id === 'dunes') {
    for (let i = 0; i < 86; i++)
      disc(c, r() * 512, r() * 512, r() * 11 + 3, '#ffce9519', 0.18, r() * 0.28);
  } else {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = (i + j) % 2 ? shade : base;
        c.fillRect(i * 128, j * 128, 126, 126);
      }
    if (id === 'reef') {
      for (let j = 0; j < 12; j++) {
        c.beginPath();
        c.strokeStyle = '#b4fff524';
        c.lineWidth = 2 + r() * 3;
        for (let i = 0; i <= 512; i++)
          c.lineTo(i, j * 42 + 21 + 13 * Math.sin((i * tau) / 256 + j));
        c.stroke();
      }
    }
    if (id === 'garden')
      for (let i = 0; i < 26; i++)
        disc(c, 12 + r() * 488, 12 + r() * 488, 5 + r() * 6, '#abe19836', 0.47, r() * tau);
    if (id === 'stars')
      for (let i = 0; i < 36; i++) disc(c, r() * 512, r() * 512, 1 + r() * 1.8, '#ffeec280');
  }
  for (let i = 0; i < 8500; i++) {
    c.fillStyle = r() < 0.5 ? '#fff1cf0e' : '#0b143117';
    c.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r());
  }
  return tile;
}
