import type { Destination } from '@/shared/lounge-path';
import { gardenPlan } from './model/garden';
import { seeded } from './model/random';

// The same horizon appears on the door chooser and behind the tables. No separate
// thumbnails or additional downloads. Colours here are game art, not interface text.
export const skies = {
  beach: ['#1d6f86', '#2f9fae', '#ffe2a3'],
  fair: ['#141a38', '#4b2c5e', '#ffc56b'],
  lodge: ['#16283f', '#4f7c97', '#ffd9a0'],
  dunes: ['#191636', '#9c4a52', '#ffbe62'],
  frat: ['#13233a', '#641e2f', '#ffdf8b'],
  salon: ['#341d35', '#d25732', '#ffca63'],
  terrace: ['#28264a', '#c76258', '#ffbd73'],
  garden: ['#09243e', '#438f8c', '#b5f4ca'],
  reef: ['#0b687e', '#093554', '#7ee9df'],
  stars: ['#171439', '#55428a', '#ffdb94'],
} as const;
const floors = {
  beach: ['#d8b98a', '#e2c799', '#f3dfb6'],
  fair: ['#5c5862', '#6b6671', '#c9a46b'],
  lodge: ['#cfdde6', '#dde8ee', '#ffffff'],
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
      const y = 128 + r() * 34;
      halo(c, a, y + 24, 62, '#ff9d4a66');
      // A far-off tent with its lamp lit, then a camel train on the ridge.
      c.fillStyle = '#241530';
      c.beginPath();
      c.moveTo(a - 40, y + 40);
      c.lineTo(a - 3, y - 18);
      c.lineTo(a + 3, y - 18);
      c.lineTo(a + 40, y + 40);
      c.closePath();
      c.fill();
      c.fillStyle = light;
      c.beginPath();
      c.moveTo(a - 11, y + 40);
      c.lineTo(a, y + 4);
      c.lineTo(a + 11, y + 40);
      c.closePath();
      c.fill();
      line(c, '#241530', 2, a, y - 32, a, y);
      for (let k = 0; k < 3; k++) {
        const x = a + 66 + k * 24;
        disc(c, x, y + 28, 8, '#241530', 0.6);
        disc(c, x + 1, y + 23, 4, '#241530');
        line(c, '#241530', 3, x + 7, y + 27, x + 12, y + 16, x + 16, y + 17);
        for (const leg of [-5, 5]) line(c, '#241530', 2, x + leg, y + 30, x + leg, y + 42);
      }
    }
  } else if (id === 'frat') {
    for (let y = 0; y < 186; y += 17)
      for (let a = y % 2 ? -27 : 0; a < w; a += 54) {
        c.fillStyle = r() < 0.25 ? '#633740' : '#4d2d39';
        c.fillRect(a, y, 52, 15);
      }
    // Panelled oak below, and four different things on the wall above it.
    c.fillStyle = '#4a2b24';
    c.fillRect(0, 186, w, 70);
    line(c, '#b77a4a', 5, 0, 186, w, 186);
    for (let a = 6; a < w; a += 43) {
      c.fillStyle = '#5f3a2e';
      c.fillRect(a, 197, 33, 48);
      line(c, '#7d5039', 2, a, 197, a + 33, 197);
    }
    for (let a = 64, i = 0; a < w; a += 128, i++) {
      halo(c, a, 92, 92, '#fd994052');
      if (i % 4 === 0) {
        // A felt pennant.
        c.fillStyle = '#9c2b42';
        c.beginPath();
        c.moveTo(a - 46, 52);
        c.lineTo(a + 52, 90);
        c.lineTo(a - 46, 128);
        c.closePath();
        c.fill();
        line(c, light, 6, a - 46, 50, a - 46, 130);
        c.fillStyle = light;
        c.font = '900 34px Georgia';
        c.textAlign = 'center';
        c.fillText('27', a - 16, 101);
      } else if (i % 4 === 1) {
        // The house photograph.
        c.fillStyle = '#d9a25c';
        c.fillRect(a - 46, 48, 92, 76);
        c.fillStyle = '#6f93a4';
        c.fillRect(a - 40, 54, 80, 64);
        c.fillStyle = '#4c7150';
        c.fillRect(a - 40, 96, 80, 22);
        for (let k = 0; k < 9; k++) {
          const back = k < 4;
          const x = a - (back ? 25 : 32) + (back ? k * 17 : (k - 4) * 16);
          const y = back ? 80 : 92;
          disc(c, x, y + 19, 8, k % 2 ? '#8d2f42' : '#1d4058', 1.3);
          disc(c, x, y, 5.4, ['#8a5a40', '#c98d64', '#5d3b2e'][k % 3]);
        }
      } else if (i % 4 === 2) {
        // The crest: crossed cues over a cup.
        c.fillStyle = '#12344a';
        c.beginPath();
        c.moveTo(a - 38, 44);
        c.lineTo(a + 38, 44);
        c.lineTo(a + 38, 104);
        c.lineTo(a, 140);
        c.lineTo(a - 38, 104);
        c.closePath();
        c.fill();
        c.strokeStyle = light;
        c.lineWidth = 3;
        c.stroke();
        for (const s of [-1, 1]) line(c, '#d9a25c', 4, a - s * 26, 118 - 14, a + s * 26, 54);
        c.fillStyle = light;
        c.beginPath();
        c.moveTo(a - 15, 68);
        c.lineTo(a + 15, 68);
        c.lineTo(a + 9, 98);
        c.lineTo(a - 9, 98);
        c.closePath();
        c.fill();
      } else {
        // A neon star.
        halo(c, a, 90, 60, '#ff5f9a88');
        for (const [ink, width] of [
          ['#ff5f9a', 8],
          ['#ffe3ee', 3],
        ] as const) {
          c.strokeStyle = ink;
          c.lineWidth = width;
          c.beginPath();
          for (let k = 0; k < 10; k++) {
            const reach = k % 2 ? 15 : 36;
            c.lineTo(a + reach * Math.sin((k * tau) / 10), 90 - reach * Math.cos((k * tau) / 10));
          }
          c.closePath();
          c.stroke();
        }
      }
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

/**
 * The garden's walls: a misty grove that joins at both ends, because the long wall shows it
 * twice. It has no moon in it. The one moon hangs over the pool.
 */
function paintGrove(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  const r = seeded(211);
  const w = canvas.width - 8;
  const h = canvas.height - 8;
  c.translate(4, 4);
  // Draw anything near an end at both ends.
  const twice = (x: number, reach: number, draw: (x: number) => void) => {
    draw(x);
    if (x < reach) draw(x + w);
    if (x > w - reach) draw(x - w);
  };
  const sky = c.createLinearGradient(0, 0, 0, h);
  for (const [at, ink] of [
    [0, '#10314c'],
    [0.45, '#2c6673'],
    [0.8, '#5b9a90'],
    [1, '#2a5c57'],
  ] as const)
    sky.addColorStop(at, ink);
  c.fillStyle = sky;
  c.fillRect(-4, -4, w + 8, h + 8);
  for (let i = 0; i < w / 9; i++) disc(c, r() * w, r() * h * 0.4, 0.5 + r() * 0.9, '#e8fff099');
  for (let j = 0; j < 3; j++) {
    // Hills, each nearer line darker, with mist between them.
    c.fillStyle = ['#3c7a7d', '#28616a', '#1a4b54'][j];
    c.beginPath();
    c.moveTo(-4, h + 4);
    for (let x = -4; x <= w + 4; x += 4) {
      const a = (x / w) * tau;
      c.lineTo(
        x,
        h * (0.45 + 0.13 * j) -
          13 * Math.sin(a * (2 + j) + j) -
          7 * Math.sin(a * (5 + j * 2) + 2 * j),
      );
    }
    c.lineTo(w + 4, h + 4);
    c.fill();
    for (let i = 0; i < 9; i++) {
      const y = h * (0.56 + 0.13 * j) + r() * 10;
      const far = 30 + r() * 50;
      twice(r() * w, far * 2, (x) => disc(c, x, y, far, '#a9dccb12', 0.16));
    }
  }
  for (let i = 0; i < w / 15; i++) {
    const near = i / (w / 15);
    const thick = 2 + near * 4.5;
    const lean = (r() - 0.5) * 22;
    const ink = near < 0.35 ? '#3b7d73' : near < 0.7 ? '#245f58' : '#153f40';
    const lit = near < 0.35 ? '#6cb09c80' : near < 0.7 ? '#5c9f8480' : '#6fb58a80';
    const leaves = Array.from({ length: 9 }, () => [r(), r(), r(), r()]);
    twice(r() * w, 60, (x) => {
      line(c, ink, thick, x, h + 4, x + lean, -6);
      line(c, lit, thick * 0.26, x - thick * 0.3, h, x + lean - thick * 0.3, 0);
      for (let y = 22 + 30 * near; y < h; y += 34 + 13 * near) {
        const at = x + lean * (1 - y / h);
        line(c, '#0c2f33aa', 1.6, at - thick * 0.62, y, at + thick * 0.62, y);
      }
      for (const [a, b, d, e] of leaves) {
        const y = a * h * 0.62;
        const at = x + lean * (1 - y / h) + (b - 0.5) * 34;
        disc(c, at, y, 5 + 9 * d, d > 0.72 ? '#7fbf8a' : ink, 0.2, 0.5 + e * 2);
      }
    });
  }
  // Fireflies low in the grove, and a fence rail that ties the wall to the ground.
  for (let i = 0; i < w / 34; i++) {
    const y = h * (0.5 + r() * 0.36);
    twice(r() * w, 20, (x) => {
      halo(c, x, y, 13, '#e9ff9a66');
      disc(c, x, y, 1.6, '#fdffc4');
    });
  }
  c.fillStyle = '#143534';
  c.fillRect(-4, h - 17, w + 8, 25);
  c.fillStyle = '#4e8272';
  c.fillRect(-4, h - 19, w + 8, 3);
}

/** Lantern light and night shade over the garden floor, in the salon light map's own format. */
function gardenLight() {
  const map = document.createElement('canvas');
  map.width = 256;
  map.height = 176;
  const c = map.getContext('2d')!;
  c.fillStyle = '#8fa9b4';
  c.fillRect(0, 0, 256, 176);
  c.setTransform(248 / 36, 0, 0, 168 / 24, 4 + 124, 4 + 84);
  const pool = (x: number, z: number, far: number, ink: string) => halo(c, x, z, far, ink);
  pool(0, 0.5, 6.2, '#f3fbf4ff');
  pool(-4.5, -9.5, 4.6, '#d8ecf0cc');
  for (const { x, z } of gardenPlan.lamps) pool(x, z, 3.7, '#fff1d6ff');
  for (const { x, z } of Object.values(gardenPlan.tables)) pool(x, z, 4.2, '#e9f0e6dd');
  pool(17.6, 0.5, 5, '#ffe9c4ff');
  return map;
}

/** Small, seamless material tiles. A single texture is instanced at all six tables. */
export function surfaceFor(name: string, id: Destination) {
  if (id === 'salon') return null;
  if (id === 'garden' && name === 'lightmap.webp') return gardenLight();
  if (name === 'doorway-arch.webp') return doorFor(id);
  if (name === 'teak-side.webp') return wallCap(id);
  const sky = name === 'wall-north.webp' || name === 'wall-side.webp';
  const rug = name === 'rug.webp';
  const runner = name === 'runner.webp';
  if (!sky && !rug && !runner && name !== 'floor-teak.webp') return null;
  const tile = document.createElement('canvas');
  tile.width = name === 'wall-north.webp' ? 1024 : 512;
  tile.height = sky ? 256 : 512;
  if (sky) {
    if (id === 'garden') paintGrove(tile);
    else paintHorizon(tile, id);
    return tile;
  }
  const [base, shade, trim] = floors[id];
  const gold = skies[id][2];
  const c = tile.getContext('2d')!;
  const r = seeded(16);
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 512);
  if (rug && id === 'garden') {
    // A ring of set stones under each table. The raked gravel round it is part of the ground.
    c.fillStyle = '#5d6f68';
    c.fillRect(0, 0, 512, 512);
    for (const [from, to, count] of [
      [0, 76, 6],
      [80, 164, 11],
      [168, 250, 17],
    ])
      for (let i = 0; i < count; i++) {
        const a = (i * tau) / count + from;
        const half = (tau / count) * 0.47;
        c.fillStyle = ['#94a398', '#83938c', '#a2ac9b'][Math.floor(r() * 3)];
        c.beginPath();
        c.arc(256, 256, to, a - half, a + half);
        c.arc(256, 256, from, a + half, a - half, true);
        c.fill();
      }
  } else if (rug && id === 'terrace') {
    // A round jute mat, coiled from the middle, with a red binding.
    c.translate(256, 256);
    disc(c, 0, 0, 256, '#1b142a88');
    disc(c, 0, 0, 247, '#8f3b3f');
    disc(c, 0, 0, 232, '#b98253');
    c.strokeStyle = '#7d5135';
    c.lineWidth = 2;
    for (let i = 14; i < 230; i += 9) {
      c.beginPath();
      c.arc(0, 0, i, 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 700; i++) {
      const a = r() * tau;
      const far = 8 + r() * 220;
      line(
        c,
        i % 2 ? '#e7b57a55' : '#5f3b2a55',
        2,
        far * Math.cos(a),
        far * Math.sin(a),
        far * Math.cos(a + 9 / far),
        far * Math.sin(a + 9 / far),
      );
    }
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36);
      disc(c, 0, 240, 4, '#f0c27c');
    }
    c.resetTransform();
  } else if (rug) {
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
      if (id === 'reef') disc(c, 0, 218, i % 2 ? 4 : 10, colour);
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
  } else if (id === 'garden') {
    // Moss, seen only until the garden's own ground is ready.
    c.fillStyle = '#4b7a58';
    c.fillRect(0, 0, 512, 512);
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
    if (id === 'stars')
      for (let i = 0; i < 36; i++) disc(c, r() * 512, r() * 512, 1 + r() * 1.8, '#ffeec280');
  }
  for (let i = 0; i < 8500; i++) {
    c.fillStyle = r() < 0.5 ? '#fff1cf0e' : '#0b143117';
    c.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r());
  }
  return tile;
}

type DoorCell = (c: Brush, sway: number) => void;
/** Each room's own way out, 248 by 504 pixels, painted twice: still, and moved by an arrival. */
const doors: Partial<Record<Destination, DoorCell>> = {
  // A roofed timber gate with a short cloth and two lanterns.
  garden(c, sway) {
    for (const x of [14, 212]) {
      c.fillStyle = '#6b4a35';
      c.fillRect(x, 92, 22, 412);
      c.fillStyle = '#93694a';
      c.fillRect(x + 3, 92, 5, 412);
      c.fillStyle = '#5b6d66';
      c.fillRect(x - 6, 478, 34, 26);
    }
    c.fillStyle = '#553a2b';
    c.fillRect(4, 116, 240, 17);
    c.fillStyle = '#7d5a41';
    c.fillRect(4, 116, 240, 5);
    // Roof: two curved eaves under a ridge.
    for (const [y, ink] of [
      [4, '#1d3833'],
      [0, '#3d6258'],
    ] as const) {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(0, 92 + y);
      c.quadraticCurveTo(62, 74 + y, 82, 26 + y);
      c.lineTo(166, 26 + y);
      c.quadraticCurveTo(186, 74 + y, 248, 92 + y);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 19; i++) line(c, '#25433d', 2.4, 88 + i * 4, 28, 8 + i * 12.9, 90);
    c.fillStyle = '#6d9284';
    c.fillRect(74, 17, 100, 11);
    // Cloth panels that lift when somebody comes in.
    for (let i = 0; i < 4; i++) {
      const x = 38 + i * 43.4;
      const lift = sway * (9 + 5 * Math.sin(i * 1.7));
      c.fillStyle = i % 2 ? '#29506a' : '#234459';
      c.beginPath();
      c.moveTo(x, 133);
      c.lineTo(x + 41, 133);
      c.lineTo(x + 41 + lift, 232 - lift * 1.6);
      c.quadraticCurveTo(x + 20 + lift, 240 - lift, x + lift, 230 - lift * 1.5);
      c.closePath();
      c.fill();
    }
    disc(c, 124 + sway * 5, 182, 27, '#f3e8c6');
    disc(c, 133 + sway * 5, 175, 23, '#29506a');
    for (const x of [25, 223]) {
      halo(c, x, 176, 25, '#ffb45c99');
      disc(c, x + sway * 3, 176, 12, '#ffcf80', 1.35);
      for (const y of [168, 176, 184])
        line(c, '#b56a35', 1.4, x - 11 + sway * 3, y, x + 11 + sway * 3, y);
    }
  },
  // Two panelled doors with warm glass; the far leaf swings when somebody comes in.
  frat(c, sway) {
    c.fillStyle = '#4a261f';
    c.fillRect(0, 34, 248, 470);
    c.fillStyle = '#8a4d34';
    c.fillRect(6, 40, 236, 464);
    c.fillStyle = '#ffce7c';
    c.fillRect(24, 56, 200, 50);
    for (let i = 1; i < 5; i++) line(c, '#5b2f25', 5, 24 + i * 40, 56, 24 + i * 40, 106);
    c.fillStyle = '#ffb765';
    c.fillRect(22, 118, 204, 386);
    for (const side of [0, 1]) {
      const width = side && sway ? 58 : 100;
      const x = side ? 226 - width : 22;
      c.fillStyle = '#1f5049';
      c.fillRect(x, 118, width, 386);
      c.fillStyle = '#2f6d61';
      c.fillRect(x + 5, 123, width - 10, 5);
      const k = width / 100;
      halo(c, x + width / 2, 210, 52 * k, '#ffd98a99');
      disc(c, x + width / 2, 210, 32 * k, '#d9a25c', 1 / k);
      disc(c, x + width / 2, 210, 26 * k, '#ffe6a8', 1 / k);
      for (const y of [288, 388]) {
        c.fillStyle = '#173d38';
        c.fillRect(x + 14 * k, y, width - 28 * k, 82);
        line(c, '#3f8273', 3, x + 14 * k, y + 82, x + width - 14 * k, y + 82);
      }
      line(
        c,
        '#f0c274',
        7,
        side ? x + 9 * k : x + width - 9 * k,
        262,
        side ? x + 9 * k : x + width - 9 * k,
        336,
      );
    }
  },
  // A scalloped sandstone arch hung with marigolds.
  dunes(c, sway) {
    const arch = (inset: number, ink: string) => {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(inset, 504);
      c.lineTo(inset, 190);
      const half = 124 - inset;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + ((i + 0.5) * Math.PI) / 9;
        c.arc(
          124 + half * 0.93 * Math.cos(a),
          190 + half * 1.12 * Math.sin(a),
          half * 0.19,
          a - 1.5,
          a + 1.5,
        );
      }
      c.lineTo(248 - inset, 190);
      c.lineTo(248 - inset, 504);
      c.closePath();
      c.fill();
    };
    c.fillStyle = '#a85a41';
    c.fillRect(0, 20, 248, 484);
    c.fillStyle = '#d98a58';
    c.fillRect(0, 12, 248, 20);
    for (let i = 0; i < 9; i++) disc(c, 14 + i * 27.5, 12, 10, '#e9a568');
    arch(18, '#f0b872');
    arch(30, '#7c3a35');
    arch(38, '#ffcf7e');
    halo(c, 124, 300, 120, '#fff0c0aa');
    for (let i = 0; i < 7; i++) {
      const x = 44 + i * 26.6;
      const fall = 62 + 46 * Math.abs(i - 3);
      for (let j = 0; j < fall / 11; j++)
        disc(
          c,
          x + sway * j * 1.3,
          96 + (3 - Math.abs(i - 3)) * -12 + j * 11,
          6.4,
          j % 3 ? '#ff9b34' : '#f2602c',
        );
    }
    for (const x of [9, 239]) for (let y = 200; y < 490; y += 48) disc(c, x, y, 5, '#2f8c84', 1.6);
  },
  // A teak frame with a rain blind and a wet umbrella beside it.
  terrace(c, sway) {
    c.fillStyle = '#54302a';
    c.fillRect(6, 40, 236, 464);
    c.fillStyle = '#8f5640';
    c.fillRect(6, 40, 236, 9);
    c.fillStyle = '#ffc27a';
    c.fillRect(26, 62, 196, 442);
    halo(c, 124, 240, 130, '#fff1c4bb');
    // Split-bamboo blind, rolled a little higher when somebody comes in.
    const drop = sway ? 150 : 232;
    for (let y = 62; y < 62 + drop; y += 9) {
      c.fillStyle = y % 2 ? '#b98a55' : '#a57546';
      c.fillRect(26, y, 196, 7);
    }
    for (const x of [62, 186]) line(c, '#6b3f2e', 3, x, 62, x, 62 + drop);
    disc(c, 124, 62 + drop + 4, 98, '#8a5c38', 0.08);
    line(c, '#26344a', 6, 196, 330, 208, 500);
    disc(c, 200, 410, 13, '#3d6f8a', 5.4, -0.07);
    disc(c, 195, 410, 5, '#6fa6bd', 9, -0.07);
    c.fillStyle = '#d4553e';
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(20 + i * 35, 50);
      c.lineTo(52 + i * 35, 50);
      c.lineTo(36 + i * 35, 78 + 5 * sway);
      c.closePath();
      c.fill();
    }
  },
  // A scallop shell over a tunnel of light, with kelp that streams.
  reef(c, sway) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + ((i + 0.5) * Math.PI) / 9;
      c.fillStyle = i % 2 ? '#f3a68d' : '#ffc9ad';
      c.beginPath();
      c.moveTo(124, 206);
      c.arc(124, 150, 122, a - 0.19, a + 0.19);
      c.closePath();
      c.fill();
      disc(c, 124 + 122 * Math.cos(a), 150 + 122 * Math.sin(a), 21, i % 2 ? '#f3a68d' : '#ffc9ad');
    }
    c.fillStyle = '#e58d7c';
    c.fillRect(8, 178, 232, 326);
    c.fillStyle = '#0d5a70';
    c.beginPath();
    c.moveTo(34, 504);
    c.lineTo(34, 230);
    c.arc(124, 230, 90, Math.PI, 0);
    c.lineTo(214, 504);
    c.closePath();
    c.fill();
    halo(c, 124, 290, 116, '#9ffbe8ee');
    disc(c, 124, 300, 46, '#dffff5cc', 1.5);
    for (const x of [44, 66, 188, 206]) {
      const lean = sway * (x < 124 ? 15 : -15);
      line(c, '#1c8f7a', 9, x, 504, x + 6, 420, x - 5 + lean * 0.5, 350, x + lean, 270);
      for (let y = 300; y < 500; y += 34) disc(c, x + 9, y, 11, '#3fbf96', 0.42, -0.5);
    }
    for (let i = 0; i < 9; i++)
      disc(c, 98 + ((i * 37) % 60), 470 - i * 34, 4 + (i % 3) * 2, '#e9fffbaa');
  },
  // A brass iris: two leaves that part along a bright line.
  stars(c, sway) {
    c.fillStyle = '#221c4a';
    c.beginPath();
    c.moveTo(4, 504);
    c.lineTo(4, 126);
    c.arc(124, 126, 120, Math.PI, 0);
    c.lineTo(244, 504);
    c.closePath();
    c.fill();
    for (const [reach, ink] of [
      [112, '#e0ac62'],
      [102, '#5d3f63'],
      [96, '#ffe6b0'],
    ] as const) {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(124 - reach, 504);
      c.lineTo(124 - reach, 126);
      c.arc(124, 126, reach, Math.PI, 0);
      c.lineTo(124 + reach, 504);
      c.closePath();
      c.fill();
    }
    const gap = 3 + sway * 26;
    for (const s of [-1, 1]) {
      c.save();
      c.beginPath();
      if (s < 0) c.rect(28, 0, 96 - gap, 504);
      else c.rect(124 + gap, 0, 96 - gap, 504);
      c.clip();
      c.fillStyle = '#34307a';
      c.beginPath();
      c.moveTo(28, 504);
      c.lineTo(28, 126);
      c.arc(124, 126, 96, Math.PI, 0);
      c.lineTo(220, 504);
      c.closePath();
      c.fill();
      for (const reach of [30, 52, 76]) {
        c.strokeStyle = '#e0ac62';
        c.lineWidth = reach === 52 ? 4 : 2;
        c.beginPath();
        c.arc(124, 210, reach, 0, tau);
        c.stroke();
      }
      for (let i = 0; i < 16; i++)
        disc(c, 38 + ((i * 53) % 172), 60 + ((i * 97) % 420), 1.4 + (i % 3), '#fff0c8');
      c.restore();
    }
    disc(c, 124, 210, 13, '#ffd98a');
    disc(c, 124 + 52, 210, 8, '#79e1dc');
    disc(c, 124 - 66, 172, 6, '#f2957a');
  },
};

/** Paint a room's own door, in the two-pose sheet that the salon's curtained arch uses. */
function doorFor(id: Destination) {
  const paint = doors[id];
  if (!paint) return null;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 512;
  const c = sheet.getContext('2d')!;
  for (const [i, x] of [4, 260].entries()) {
    c.save();
    c.beginPath();
    c.rect(x, 4, 248, 504);
    c.clip();
    c.translate(x, 4);
    paint(c, i);
    c.restore();
  }
  return sheet;
}

/** The outer faces and tops of the walls. They are drawn over a brown, so paint lighter. */
const caps: Partial<Record<Destination, readonly [string, string]>> = {
  dunes: ['#b86f52', '#cf8a60'],
  frat: ['#8a4d34', '#a3623f'],
  terrace: ['#7c4636', '#96583f'],
  garden: ['#4fa8c8', '#66c0d8'],
  reef: ['#3cc4ff', '#5fdcff'],
  stars: ['#6f86ff', '#8a9cff'],
};
function wallCap(id: Destination) {
  const ink = caps[id];
  if (!ink) return null;
  const cap = document.createElement('canvas');
  cap.width = cap.height = 64;
  const c = cap.getContext('2d')!;
  c.fillStyle = ink[0];
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = ink[1];
  for (let i = 0; i < 4; i++) c.fillRect(i * 16, 0, 14, 64);
  return cap;
}
