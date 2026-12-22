import type { Arena, Point } from './types';
import type { View } from './world';
import type { SimState } from './sim-model';
import { treatments, type Treatment } from './direction';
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
  stone,
  pale,
  steel,
  white,
  signs,
} from './arcade-tiles';
import { venueLandmarks } from './arcade-tiles-venues';
import { venueCover, venuePost } from './arcade-tiles-stalls';
import { venueFloor, venueMotion } from './arcade-tiles-paths';
import { landmark, cover, post } from './arcade-tiles-landmarks';

const X = 16,
  Y = 13,
  W = 40 * X,
  H = 30 * Y,
  margin = 8;
const coastal = new Set([
  'bali',
  'moon',
  'venice',
  'santorini',
  'sydney',
  'miami',
  'rio',
  'reykjavik',
  'bangkok',
  'antarctica',
]);
const street = new Set(['tokyo', 'london', 'miami', 'manhattan']);
// Baked at load time. Wear and light follow each set of collision footprints.
// Floor variation has a private random stream and cannot affect enemy spawns.
function patina(p: Pixels, a: Arena) {
  const wedding = a.id === 'wedding';
  const road = street.has(a.id) || a.id === 'depot' || a.id === 'berlin';
  let seed = 6813 + a.id.length * 227 + a.id.charCodeAt(0);
  const roll = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed * n) / 4294967296);
  };
  if (wedding) {
    // Cool stone on either side of a threadbare velvet aisle.
    p.box(0, 0, 258, H, '#101b29a6');
    p.box(382, 0, 258, H, '#101b29a6');
    p.box(258, 0, 124, H, '#220b1c48');
    for (let y = 0; y < H; y += 3) {
      p.box(257, y, 126, 1, y % 9 ? '#ffa3720a' : '#0a091b29');
      for (const s of signs) p.box(320 + 64 * s - 2, y, roll(5), 1, '#e3b06755');
    }
    for (const s of signs) {
      const x = 320 + 46 * s;
      for (let y = 0; y < H; y += 13) {
        p.line(x, y, x + 3 * s, y + 6, '#eab05f46');
        p.line(x + 3 * s, y + 6, x, y + 12, '#f8c57648');
        p.dot(x, y + 6, '#ffbe7282');
      }
      // Scattered petals and brass lamps lining the ceremonial aisle.
      for (let i = 0; i < 294; i++) {
        const u = 320 + (55 + roll(19) - roll(12)) * s,
          y = roll(H);
        p.box(u, y + 1, 2, 1, '#11081486');
        p.box(u, y, 1 + roll(2), 1, [gold + '99', rose + 'a6', '#eb5824b5', '#ffca7880'][i % 4]);
      }
      for (let y = 14; y < H; y += 39) {
        const x = 320 + 66 * s;
        p.glow(x, y, 23, '#ff7e2a', 0.25);
        p.oval(x, y + 1, 5, 2, '#100513ac');
        p.oval(x, y, 4, 2, bronze);
        p.line(x - 3, y, x + 3, y, gold);
        p.oval(x, y - 2, 2, 2, '#f37624');
        p.line(x, y - 5, x, y - 2, ivory);
        p.dot(x, y - 2, white);
      }
    }
    p.glow(320, 144, 85, '#ff9531', 0.15);
    for (const h of a.hazards) {
      const x = (h.x - h.w / 2) * X,
        y = (h.y - h.h / 2) * Y;
      for (let i = 0; i < h.w; i++)
        for (let j = 0; j < h.h; j++) {
          p.box(x + i * X, y + j * Y, X - 1, Y - 1, (i + j) % 2 ? '#75434a53' : '#2421319c');
          p.box(x + i * X + 1, y + j * Y, 8, 1, '#fff7d829');
        }
    }
  }
  // Low contrast cracks, chips and scuff marks between fixed props.
  if (road || wedding || ['dubai', 'rome', 'charminar', 'jaipur'].includes(a.id)) {
    for (let i = 0; i < 102; i++) {
      let x = roll(W),
        y = roll(H);
      const dx = roll(2) ? 1 : -1;
      for (let j = 0; j < 7; j++) {
        if (wedding && Math.abs(x - 320) < 68) break;
        const u = x + dx * (1 + roll(7)),
          v = y + roll(9) - 4;
        p.line(x, y + 1, u, v + 1, '#e7ebfb10');
        p.line(x, y, u, v, '#04060c69');
        if (j === 2) p.line(x, y, x + dx * roll(4), y - roll(8), '#04060c77');
        if (j === 4) p.box(x - 1, y, 3, 2, '#04060c6e');
        x = u;
        y = v;
      }
    }
    for (let i = 0; i < 110; i++) {
      const x = roll(W),
        y = roll(H);
      p.oval(x, y, 8 + roll(22), 4 + roll(10), '#08071126');
      p.oval(x + 5, y - 3, 5 + roll(9), 3, '#0609111b');
    }
  }
  for (const b of a.blocks) {
    const x = b.x * X,
      y = b.y * Y;
    const w = b.w * X,
      h = b.h * Y;
    const depth = b.prop === 0 ? 17 : b.prop === 1 ? 8 : 11;
    const dx = x > 320 ? 1 : -1;
    p.c.save();
    p.c.fillStyle = '#05030f64';
    p.c.beginPath();
    p.c.moveTo(x - w / 2, y - h / 2);
    p.c.lineTo(x + w / 2, y - h / 2);
    p.c.lineTo(x + w / 2 + depth * dx, y - h / 2 + depth);
    p.c.lineTo(x + w / 2 + depth * dx, y + h / 2 + depth);
    p.c.lineTo(x - w / 2 + depth * dx, y + h / 2 + depth);
    p.c.lineTo(x - w / 2, y + h / 2);
    p.c.fill();
    p.c.restore();
    if (wedding || road) {
      for (let i = 0; i < (b.prop === 2 ? 17 : 44); i++) {
        const u = x + roll(w + 24) - w / 2 - 12,
          v = y + h / 2 + roll(17);
        p.box(u, v + 1, 2, 1, ink + '94');
        p.box(u, v, roll(3) + 1, 1, wedding ? (i % 2 ? '#ff99229e' : '#ff436a80') : '#aed6ff36');
      }
    }
  }
}

function ground(p: Pixels, a: Arena, look: Treatment) {
  const { id, accent, trim } = a;
  const coast = coastal.has(id);
  let seed = 235 + id.charCodeAt(1);
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  p.box(-128, -104, W + 256, H + 208, coast ? '#122637' : '#121120');
  for (let i = 0; i < 1600; i++)
    p.box(
      rand(W + 256) - 128,
      rand(H + 208) - 104,
      3 + rand(14),
      coast ? 1 : 3,
      coast ? '#71b5d81a' : '#8d799d0c',
    );
  p.box(0, 0, W, H, a.floor);
  p.box(0, 0, W, H, '#0808184e');
  p.c.save();
  p.c.beginPath();
  p.c.rect(0, 0, W, H);
  p.c.clip();
  const tile = coast ? 25 : id === 'wedding' ? 36 : 32;
  const th = id === 'sydney' ? 8 : coast ? 13 : 24;
  for (let j = 0; j < H; j += th)
    for (let x = -((j / th) % 2) * tile * 0.5; x < W; x += tile) {
      p.box(x, j, tile, th, '#0c0e1c52');
      p.box(x + 1, j + 1, tile - 1, th - 1, rand(2) ? '#ffffff09' : '#ffffff04');
      p.box(x + 1, j + 1, tile - 2, 1, '#ffffff0d');
      p.box(x + 2, j + 4, rand(9), 1, '#ffffff0d');
    }
  venueFloor(p, a, rand);
  if (street.has(id)) {
    for (const vertical of id === 'manhattan' ? [true, false] : [id === 'tokyo']) {
      p.c.save();
      p.c.translate(W / 2, H / 2);
      if (vertical) p.c.rotate(Math.PI / 2);
      p.box(-320, -54, 640, 108, '#151629');
      for (const s of signs) {
        p.box(-320, 51 * s, 640, 2, trim + '8c');
        p.box(-320, 47 * s, 640, 1, trim + 'a2');
        for (let j = -4; j < 5; j++) p.box(95 * s + j * 3, j * 10 - 2, 31, 5, '#aaa6b94c');
      }
      for (let x = -300; x < 320; x += 40) p.box(x, 0, 17, 1, '#e7dfab49');
      p.c.restore();
    }
  }
  if (id === 'wedding') {
    p.box(258, 0, 124, H, '#671d39');
    for (const s of signs) {
      const x = W / 2 + s * 56;
      for (let i = -1; i <= 1; i++) p.box(x + i * 5, 0, 1, H, gold + 'a8');
      for (let j = 5; j < H; j += 10) p.oval(x, j, 2, 3, gold + '78');
    }
    for (const z of a.hazards)
      for (let i = 0; i < z.w; i++)
        for (let j = i % 2; j < z.h; j += 2)
          p.box((z.x - z.w / 2 + i) * X, (z.y - z.h / 2 + j) * Y, X, Y, '#ffcdad15');
  }
  if (id === 'depot')
    for (const z of a.hazards) {
      const x = z.x * X;
      p.box(x - 24, 0, 48, H, ink);
      for (let i = 0; i < H; i += 10) p.box(x - 18, i, 36, 4, bronze);
      for (const s of signs) {
        p.box(x + 12 * s, 0, 2, H, stone);
        p.box(x + 27 * s, 0, 1, H, gold);
      }
    }
  if (
    id === 'moon' ||
    id === 'seoul' ||
    id === 'dubai' ||
    id === 'rome' ||
    id === 'paris' ||
    id === 'venice'
  ) {
    const b = a.blocks[0];
    for (const r of [62, 67, 106, 111, 161]) p.ring(b.x * X, b.y * Y, r, r * 0.8, accent + '30');
    for (let i = 0; i < 60; i++)
      p.line(
        b.x * X + 69 * Math.cos(i * 0.105),
        b.y * Y + 55 * Math.sin(i * 0.105),
        b.x * X + 78 * Math.cos(i * 0.105),
        b.y * Y + 62 * Math.sin(i * 0.105),
        accent + '3b',
      );
  }
  if (['wedding', 'mexico', 'jaipur', 'cairo', 'santorini'].includes(id)) {
    for (const x of [84, 320, 556])
      for (let y = 39; y < H; y += 78) {
        const c = (id === 'wedding' ? gold : accent) + '4b';
        p.ring(x, y, 36, 29, c);
        p.ring(x, y, 33, 26, c);
        for (let t = 0; t < 12; t++) {
          const r = (t * Math.PI) / 6;
          for (const s of signs) {
            const u = x + 18 * Math.sin(r + s * 0.178),
              v = y + 15 * Math.cos(r + s * 0.178);
            p.line(x, y, u, v, c);
            p.line(u, v, x + 30 * Math.sin(r), y + 24 * Math.cos(r), c);
          }
        }
      }
  }
  if (coast)
    for (let j = 0; j < 16; j++)
      for (let x = 0; x < W; x++) p.dot(x, j * 26 + Math.sin(x * 0.057 + j) * 6, '#6dd2de1c');
  for (let i = 0; i < 5700; i++) {
    const x = rand(W),
      y = rand(H);
    p.box(x, y, rand(4) + 1, 1, i % 3 ? '#06081846' : '#dfdbca19');
    if (i % 50 === 0)
      for (let j = 0; j < 6; j++)
        p.box(
          x + rand(21),
          y + rand(14),
          rand(2) + 1,
          1,
          id === 'wedding' ? gold + '7f' : accent + '48',
        );
  }
  for (const b of a.blocks)
    p.glow(
      b.x * X,
      b.y * Y,
      b.prop === 0 ? 87 : 44,
      b.prop === 0 ? accent : trim,
      b.prop === 0 ? 0.19 : 0.22,
    );
  // The light trails belong to the floor, well below the loot and HUD.
  for (const b of a.blocks) {
    const x = b.x * X,
      y = (b.y + b.h * 0.5) * Y;
    if (id === 'tokyo' || id === 'dubai' || id === 'moon') {
      const color =
        id === 'dubai' ? cyan : id === 'moon' && b.prop === 2 ? coral : x > W / 2 ? rose : cyan;
      p.glow(x, y, 62, color, 0.21);
      for (let j = 0; j < 16; j++) {
        const left = x + rand(19) - 9;
        p.box(left, y + j * 2, 2 + rand(5), 1, color + (j < 5 ? '35' : '18'));
      }
    } else if (id === 'bali' && b.prop === 2) {
      for (let j = 0; j < 7; j++) {
        const angle = j * 0.897;
        for (let k = 2; k < 29; k += 2) {
          const u = x + 11 + k * Math.cos(angle),
            v = y + k * Math.sin(angle) * 0.63;
          p.line(u, v, u + Math.cos(angle + 1) * 6, v + Math.sin(angle + 1) * 4, ink + '6b', 2);
        }
      }
    } else if (id === 'wedding') {
      p.glow(x, y, 38, coral, 0.21);
      for (let j = 0; j < 31; j++)
        p.box(x + rand(36) - 18, y + rand(14), 2, 1, j % 2 ? gold + '77' : rose + '88');
    }
  }
  patina(p, a);
  p.c.restore();
  // Interrupt the wall at the map's actual entry points.
  for (let i = 0; i < 4; i++) {
    p.c.save();
    p.c.translate(i === 1 || i === 2 ? W : 0, i >= 2 ? H : 0);
    p.c.rotate((i * Math.PI) / 2);
    const portal = a.portals.find((v) => [v.y, 40 - v.x, 30 - v.y, v.x][i] < 1.6);
    const gap = portal
      ? [portal.x * X, portal.y * Y, (40 - portal.x) * X, (30 - portal.y) * Y][i]
      : -200;
    for (let x = 0; x < (i % 2 ? H : W); x += 16) {
      if (Math.abs(x + 8 - gap) < 19) {
        p.box(x, -5, 15, 3, '#d0526540');
        continue;
      }
      p.plate(x, -10, 16, 11, steel, stone);
      if (x % 64 === 0) {
        p.plate(x - 1, -13, 9, 14, dark, stone);
        p.box(x + 1, -10, 5, 3, accent);
        p.glow(x + 3, -8, 15, accent);
      }
    }
    p.c.restore();
  }
  p.box(0, 0, W, H, treatments[look].ink + '18');
  const key = { rain: blue, vhs: rose, ember: coral, ink: stone, jade: cyan }[look];
  p.glow(140, 75, 249, key, 0.082);
  p.glow(506, 279, 232, key, 0.084);
}
function station(p: Pixels, point: Point, shop: boolean) {
  const x = point.x * X,
    y = point.y * Y,
    c = shop ? cyan : gold;
  p.glow(x, y, 44, c, 0.35);
  p.oval(x, y + 4, 18, 12, ink);
  p.ring(x, y + 3, 17, 11, c);
  p.plate(x - 13, y - 12, 27, 21, steel, c, 5);
  p.box(x - 10, y - 9, 21, 13, ink);
  if (shop) {
    for (let i = -3; i <= 3; i++) {
      p.box(x + i * 4 - 2, y - 15, 4, 7, i % 2 ? jade : pale);
      p.box(x + i * 4 - 2, y - 8, 4, 2, i % 2 ? cyan : white);
    }
    for (let j = -2; j <= 2; j++) {
      p.box(x + j * 3, y - 2, 2, 5, gold);
      p.box(x + j * 3, y - 3, 2, 2, ivory);
    }
  } else {
    p.plate(x - 14, y - 16, 29, 8, bronze, ivory);
    p.box(x - 3, y - 9, 7, 5, stone);
    p.box(x - 6, y - 5, 13, 3, pale);
    p.box(x - 8, y, 17, 4, red);
    for (let i = -3; i <= 3; i++) p.box(x + i * 2, y, 1, 4, ivory);
    p.glow(x, y, 9, coral);
  }
}
export function arcadeTerrain(a: Arena, look: Treatment) {
  const base = new Pixels(W + margin * 2 * X, H + margin * 2 * Y, 2);
  base.c.translate(margin * X, margin * Y);
  ground(base, a, look);
  for (const b of a.blocks) {
    const x = b.x * X,
      y = b.y * Y,
      w = Math.round(b.w * X),
      h = Math.round(b.h * Y);
    const vertical = b.prop === 1 && b.h > b.w;
    const tile = new Pixels(vertical ? h : w, vertical ? w : h, 2);
    const special = venueLandmarks[a.id];
    if (b.prop === 0) (special ?? landmark)(tile, a.id);
    else if (b.prop === 1) (special ? venueCover : cover)(tile, a.id);
    else (special ? venuePost : post)(tile, a.id);
    base.box(x - w / 2 + 4, y - h / 2 + 5, w, h, '#08061768');
    base.box(x - w / 2 - 1, y - h / 2 + 3, w + 3, h, '#08061772');
    base.c.save();
    base.c.translate(Math.round(x), Math.round(y));
    if (vertical) base.c.rotate(Math.PI / 2);
    base.c.drawImage(tile.canvas, -Math.round(tile.w / 2), -Math.round(tile.h / 2), tile.w, tile.h);
    base.c.restore();
    tile.dispose();
  }
  station(base, a.press, false);
  station(base, a.shop, true);
  const g = a.gate,
    door = new Pixels(Math.round(g.w * X), Math.round(g.h * Y));
  door.plate(0, 0, door.w, door.h, steel, stone);
  for (let i = 3; i < door.h - 2; i += 5) door.box(2, i, door.w - 4, 2, dark);
  for (let i = 0; i < door.w - 5; i += 8) door.line(i + 1, 2, i + 4, 6, gold, 3);
  door.sprite(
    door.w / 2,
    Math.round(door.h / 2) - 7,
    ['  111  ', ' 1   1 ', ' 1   1 ', '1111111', '1110111', '1110111', '1111111'],
    [ink, ivory],
    2,
  );
  return {
    draw(c: CanvasRenderingContext2D, view: View, s: SimState, still: boolean) {
      const origin = view.project({ x: 0, y: 0 }),
        end = view.project({ x: 40, y: 30 });
      c.save();
      c.imageSmoothingEnabled = true;
      c.fillStyle = ink;
      c.fillRect(0, 0, view.width, view.height);
      c.translate(origin.x, origin.y);
      c.scale((end.x - origin.x) / W, (end.y - origin.y) / H);
      c.drawImage(base.canvas, -margin * X, -margin * Y, base.w, base.h);
      if (!s.gateOpen) c.drawImage(door.canvas, g.x * X - door.w / 2, g.y * Y - door.h / 2);
      if (!still) {
        const t = Math.floor(s.time * 6);
        venueMotion(c, a, t);
        if (a.id === 'wedding') {
          for (const h of a.hazards) {
            if (s.time < h.offset || (s.time - h.offset) % h.period >= h.duration) continue;
            for (let y = 0; y < h.h; y++)
              for (let x = 0; x < h.w; x++) {
                const k = (x + y + Math.floor(t / 2)) % 5;
                c.fillStyle = k === 0 ? '#80fbcd3d' : k === 1 ? '#26c29524' : '#101a292e';
                c.fillRect((h.x - h.w / 2 + x) * X, (h.y - h.h / 2 + y) * Y, X - 1, Y - 1);
              }
          }
          for (let i = 0; i < 20; i++) {
            const x = 320 + (i % 2 ? 66 : -66),
              y = 14 + 39 * Math.floor(i / 2);
            c.fillStyle = (i + t) % 4 === 0 ? ivory : '#fff9b1';
            c.fillRect(x, y - 5, 1, 1 + ((i + t) % 3));
          }
        }
        for (const b of a.blocks) {
          const j = (t + Math.floor(b.x)) % 17;
          if (j < 4) {
            c.fillStyle = ivory;
            c.fillRect(Math.round(b.x * X) + j - 3, Math.round((b.y - b.h * 0.38) * Y), 2, 1);
          }
        }
        for (let j = 0; j < (s.forging ? 7 : 2); j++) {
          c.fillStyle = j % 2 ? gold : white;
          c.fillRect(
            a.press.x * X + ((j * 13 + t) % 19) - 9,
            a.press.y * Y - 16 - ((j * 3 + t) % 12),
            1,
            2,
          );
        }
      }
      c.restore();
    },
    dispose() {
      base.dispose();
      door.dispose();
    },
  };
}
