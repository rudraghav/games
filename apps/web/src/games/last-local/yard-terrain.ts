import { Pixels, signs } from './arcade-tiles';
import { treatments, type Treatment } from './direction';
import type { SimState } from './sim-model';
import type { Arena, Block, Point, Rect } from './types';
import type { View } from './world';

// One undistorted plan, baked once per stop. World projection and hit boxes share the same origin.
const U = 20,
  W = 40 * U,
  H = 30 * U,
  margin = 8 * U;
const iron = '#1a2027',
  soot = '#0e1218',
  zinc = '#728083',
  edge = '#98a7a4';
const rust = '#6b4232',
  brass = '#b88139',
  amber = '#e5a541',
  lamp = '#ffe7ac';
const teal = '#579b9a',
  cold = '#abf2e3';

function caution(p: Pixels, x: number, y: number, w: number, h: number) {
  p.box(x, y, w, h, iron);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if ((i + j) % 10 < 5 && (j * 19 + i * 23) % 29 > 1) p.dot(x + i, y + j, brass);
}
function pipe(p: Pixels, x: number, y: number, w: number, paint: string) {
  p.box(x, y + 2, w, 7, '#08091498');
  p.box(x, y, w, 6, iron);
  p.box(x, y + 1, w, 4, paint);
  p.box(x, y + 1, w, 1, '#d2d3c75d');
  for (let i = 3; i < w - 3; i += 28) {
    p.box(x + i, y - 1, 4, 8, soot);
    p.box(x + i, y, 3, 6, zinc);
    p.dot(x + i, y + 1, edge);
  }
}

function grate(p: Pixels, x: number, y: number, w: number, h: number) {
  p.box(x, y + 1, w, h, '#888676');
  p.box(x, y, w, h, iron);
  for (let i = 2; i < w - 2; i += 4) {
    p.box(x + i, y + 1, 2, h - 2, '#41494b');
    p.box(x + i, y + 1, 1, h - 2, '#636762');
  }
  p.box(x + 1, y + 1, w - 2, 1, '#16192084');
}

function bayNumber(p: Pixels, x: number, y: number, n: number) {
  const digits = [
    '111101101101111',
    '010110010010111',
    '111001111100111',
    '111001011001111',
    '101101111001001',
    '111100111001111',
    '111100111101111',
  ];
  for (let i = 0; i < 2; i++) {
    const d = digits[i ? n : 0];
    for (let j = 0; j < 15; j++)
      if (d[j] === '1') {
        const left = x + i * 17 + (j % 3) * 4,
          top = y + Math.floor(j / 3) * 4;
        p.box(left, top, 4, 4, '#dfc58371');
        p.dot(left + (j % 4), top + 1, '#3e4242a1');
      }
  }
  p.box(x - 4, y + 24, 37, 1, '#ddab527f');
}

function tracks(p: Pixels, z: Rect) {
  const horizontal = z.w > z.h;
  const w = Math.round(Math.max(z.w, z.h) * U),
    h = Math.round(Math.min(z.w, z.h) * U);
  p.c.save();
  p.c.translate(z.x * U, z.y * U);
  if (!horizontal) p.c.rotate(Math.PI / 2);
  p.box(-w / 2, -h / 2, w, h, '#18191f85');
  const gauge = Math.min(17, Math.floor(h * 0.27));
  for (let i = -w / 2 + 5; i < w / 2 - 1; i += 13) {
    p.box(i - 1, -gauge - 7, 7, 2 * gauge + 14, '#17191c');
    p.box(i, -gauge - 6, 5, 2 * gauge + 12, '#55443a');
    p.box(i + 1, -gauge - 6, 1, 2 * gauge + 12, '#796254');
    p.box(i + 3, -gauge + 3, 1, 11, '#392c26');
    for (const s of signs) p.box(i, s * gauge - 4, 6, 8, iron);
  }
  for (const s of signs) {
    const yy = s * gauge;
    p.box(-w / 2, yy - 2, w, 6, soot);
    p.box(-w / 2, yy - 2, w, 4, '#766253');
    p.box(-w / 2, yy - 2, w, 1, '#bbc0b1');
    for (let i = -w / 2 + 5; i < w / 2 - 1; i += 13) {
      p.box(i + 2, yy - 3, 2, 2, zinc);
      p.box(i + 2, yy + 2, 2, 2, rust);
    }
    p.box(-w / 2, s * (h / 2 - 2), w, 2, '#c88a3b99');
  }
  p.c.restore();
}

function foundation(p: Pixels, a: Arena, look: Treatment) {
  let n = 342541;
  const random = (m: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return (n >>> 8) % m;
  };
  p.box(-margin, -margin, W + 2 * margin, H + 2 * margin, '#0d1015');
  p.box(0, 0, W, H, '#2a2f32');
  // Patched expansion joints, washed concrete and fractured corners.
  const slabs = ['#454849', '#474b4b', '#444749', '#494b4a', '#454948'];
  for (let y = 0; y < H; y += 40)
    for (let x = 0; x < W; x += 40) {
      p.box(x + 1, y + 1, 39, 39, slabs[random(slabs.length)]);
      p.box(x + 1, y + 1, 39, 1, '#c7c7b128');
      p.box(x + 1, y + 1, 1, 39, '#aca99c23');
      if (!random(3)) {
        const u = x + 1 + random(17),
          v = y + 1;
        p.line(u, v, u + 6, v + 6, '#21242a99');
        p.line(u + 6, v + 6, u + 5, v + 11, '#21242a99');
        p.line(u + 5, v + 11, u + 14, v + 15, '#22252980');
        p.line(u + 6, v + 6, u + 15, v + 5, '#c4c4b628');
        p.line(u + 7, v + 7, u + 15, v + 6, '#26262978');
      }
    }
  for (let i = 0; i < 610; i++) {
    const x = random(W),
      y = random(H),
      size = random(18) + 2;
    p.oval(x, y, size, Math.ceil(size * 0.7), i % 5 ? '#12131b0c' : '#ccb8910d');
    if (i % 11 === 0)
      for (let j = 0; j < 17; j++)
        p.oval(x + random(26) - 13, y + random(19) - 9, 1 + random(6), 1 + random(4), '#140e0e23');
  }
  // Maintenance lanes. Bare rubber tracks lead into both doors.
  for (const x of [260, 540]) {
    for (let j = 0; j < 2; j++) p.box(x + 5 * j, 76, j ? 1 : 3, 448, '#ce963e7c');
    for (let y = 86; y < 515; y += 33) p.box(x - 3, y, 8, 1, '#e8c58070');
  }
  for (const y of [100, 474]) for (const x of [60, 245, 493, 680]) grate(p, x, y, 42, 9);
  for (const x of [276, 482]) for (const y of [274, 323]) caution(p, x, y, 42, 4);
  for (const y of [285, 312]) {
    for (let x = 0; x < W; x += 5) {
      p.line(x, y, x + 2, y + 4, '#11151d27', 2);
      p.line(x, y + 8, x + 2, y + 4, '#11151d20', 2);
    }
  }
  for (const [j, [x, y]] of [
    [68, 164],
    [700, 224],
    [350, 229],
    [426, 366],
    [327, 441],
    [427, 89],
  ].entries())
    bayNumber(p, x, y, j + 1);
  for (const z of a.hazards) tracks(p, { ...z, y: 15, h: 30 });
  for (const x of [12, 28]) {
    for (const y of [6, 24]) {
      const u = x * U,
        v = y * U;
      p.oval(u, v, 4, 4, iron);
      p.line(u, v, u + 14, v + 19, '#141922', 3);
      p.line(u + 14, v + 19, u + 24, v + 22, '#141922', 2);
      p.line(u + 24, v + 22, u + 29, v + 44, '#141922', 2);
      p.ring(u + 31, v + 48, 8, 7, iron, 2);
      p.ring(u + 33, v + 51, 9, 6, iron, 2);
    }
  }
  for (let i = 0; i < 14900; i++) {
    const x = random(W),
      y = random(H);
    p.box(x, y, random(3) + 1, 1, i % 3 ? '#10172029' : '#e0d5b11a');
    if (i % 11 === 0) p.line(x, y, x + random(8), y - random(3), '#13131820');
  }
  p.box(0, 0, W, H, treatments[look].ink + '25');
  // Sodium light and cold maintenance fluorescents catch different floor patches.
  for (const [i, [x, y]] of [
    [190, 90],
    [372, 268],
    [659, 410],
    [290, 412],
    [550, 159],
    [717, 70],
  ].entries()) {
    p.glow(x, y, 125, i % 2 ? '#9accce' : '#ffc478', 0.155);
    p.glow(x, y, 64, i % 2 ? '#b5dcda' : '#e4ac65', 0.09);
  }
}

function wall(p: Pixels, w: number, h: number) {
  p.box(0, 0, w, h, soot);
  p.box(1, 1, w - 2, h - 2, '#484e51');
  for (let x = 1; x < w - 12; x += 20) {
    p.box(x, 1, 19, h - 4, '#5c6362');
    p.box(x, 1, 19, 1, edge);
    p.box(x + 1, 3, 1, 3, zinc);
    p.box(x, 14, 19, 3, '#363d42');
    p.dot(x + 4, 15, edge);
    if (x % 60 === 1) grate(p, x + 1, 2, 17, 10);
    else {
      p.box(x + 2, 3, 15, 9, '#3c4549');
      p.line(x + 4, 4, x + 14, 10, zinc, 2);
      p.line(x + 4, 10, x + 14, 4, zinc, 2);
    }
  }
  pipe(p, 3, 8, w - 6, '#4f3530');
  for (const x of [1, w - 9]) {
    p.plate(x, 0, 8, h, iron, zinc);
    caution(p, x + 1, 2, 6, h - 5);
  }
  for (let x = 27; x < w - 18; x += 80) {
    p.box(x - 1, 14, 14, 4, iron);
    p.box(x, 15, 12, 2, cold);
    p.glow(x + 6, 17, 30, teal, 0.36);
  }
}
function cargo(p: Pixels, x: number, y: number, w: number, h: number) {
  const type = (x / 20 + y / 20) % 3;
  p.plate(0, 0, w, h, '#40312b', '#a6754d', 5);
  for (let i = 3; i < w - 4; i += 5) {
    p.box(i, 3, 4, h - 9, i % 2 ? '#7c563b' : '#845c40');
    p.box(i + 1, 3, 1, 8, '#bd8c553f');
  }
  for (const s of signs) {
    p.line(3, s < 0 ? 3 : h - 10, w - 7, s < 0 ? h - 10 : 3, '#432f2a', 4);
    p.line(4, s < 0 ? 3 : h - 10, w - 7, s < 0 ? h - 10 : 3, '#ae794c', 2);
  }
  for (const i of [6, w - 10]) {
    p.box(i, 1, 4, h - 2, iron);
    p.box(i, 1, 1, h - 4, zinc);
    p.dot(i + 1, 4, edge);
    p.dot(i + 1, h - 8, edge);
  }
  p.box(12, 8, 8, 5, '#cdb796');
  p.box(13, 9, 5, 1, rust);
  p.box(13, 11, 3, 1, iron);
  if (type === 0) {
    p.plate(12, 13, 26, 23, '#41524f', teal);
    for (let i = 0; i < 5; i++) p.box(17 + i * 4, 17, 1, 10, iron);
    p.box(20, 28, 9, 2, brass);
  } else if (type === 2) {
    p.oval(26, 22, 12, 12, iron);
    p.oval(26, 20, 11, 11, '#732f25');
    p.ring(26, 20, 10, 10, '#be6544');
    p.ring(26, 20, 7, 7, rust);
    p.oval(29, 16, 2, 2, iron);
    p.dot(28, 15, edge);
  }
}
function generator(p: Pixels, w: number, h: number) {
  p.plate(0, 0, w, h, '#304548', zinc, 6);
  for (const i of [21, 54]) {
    p.oval(i, 19, 16, 16, soot);
    p.ring(i, 19, 15, 15, zinc);
    for (let j = 0; j < 6; j++)
      p.line(
        i - 2,
        17,
        i - 2 + Math.sin(j * 1.047) * 10,
        17 + Math.cos(j * 1.047) * 10,
        '#4b595d',
        4,
      );
    p.oval(i, 19, 4, 4, iron);
    p.oval(i, 19, 2, 2, edge);
    p.ring(i, 19, 9, 9, iron);
  }
  p.plate(w - 27, 4, 24, 31, iron, teal);
  for (let i = 0; i < 4; i++) {
    p.box(w - 23, 8 + i * 4, 10, 2, zinc);
    p.box(w - 10, 8 + i * 4, 3, 2, i === 1 ? amber : cold);
  }
  caution(p, w - 24, 25, 18, 5);
  pipe(p, 3, h - 13, w - 6, rust);
}

function obstacle(p: Pixels, b: Block) {
  const x = Math.round(b.x * U),
    y = Math.round(b.y * U);
  const w = Math.round(Math.max(b.w, b.h) * U),
    h = Math.round(Math.min(b.w, b.h) * U);
  p.c.save();
  p.c.translate(x, y);
  if (b.h > b.w) p.c.rotate(Math.PI / 2);
  p.c.translate(-Math.floor(w / 2), -Math.floor(h / 2));
  p.box(-2, -2, w + 6, h + 8, '#080b13a1');
  p.box(-4, -4, w + 10, h + 14, '#0b0a1335');
  if (b.prop === 1) wall(p, w, h);
  else if (b.prop === 2) cargo(p, x, y, w, h);
  else generator(p, w, h);
  p.c.restore();
}
function station(p: Pixels, point: Point, shop: boolean) {
  const x = point.x * U,
    y = point.y * U,
    c = shop ? teal : amber;
  p.glow(x, y, 42, c, 0.32);
  p.ring(x, y, 20, 20, c);
  p.plate(x - 15, y - 15, 31, 31, '#343b40', zinc, 5);
  p.plate(x - 11, y - 11, 23, 21, soot, c);
  if (shop) {
    for (let j = 0; j < 2; j++)
      for (let i = -2; i <= 2; i++) {
        p.box(x + i * 3 - 1, y - 8 + j * 7, 2, 5, brass);
        p.box(x + i * 3 - 1, y - 8 + j * 7, 2, 2, lamp);
      }
    p.box(x - 8, y + 8, 17, 2, cold);
  } else {
    p.box(x - 8, y - 5, 17, 11, '#a04321');
    for (let i = -2; i <= 2; i++) p.box(x + i * 3, y - 3, 1, 8, lamp);
    p.box(x - 3, y - 11, 7, 6, zinc);
    p.box(x - 6, y - 6, 13, 3, edge);
    p.glow(x, y + 1, 13, amber, 0.41);
  }
  for (const s of signs) p.box(x + s * 13, y - 5, 1, 12, c);
}
function perimeter(p: Pixels, a: Arena) {
  for (let i = 0; i < 4; i++) {
    const w = i % 2 ? H : W;
    p.c.save();
    p.c.translate(i === 1 || i === 2 ? W : 0, i >= 2 ? H : 0);
    p.c.rotate((i * Math.PI) / 2);
    const pt = a.portals.find((q) => [q.y, 40 - q.x, 30 - q.y, q.x][i] <= 1);
    const gap = pt ? [pt.x, pt.y, 40 - pt.x, 30 - pt.y][i] * U : -100;
    for (let x = 0; x < w; x += 20) {
      if (Math.abs(x + 10 - gap) < 30) {
        p.box(x, -38, 20, 38, '#1b2228');
        caution(p, x, -5, 20, 4);
        continue;
      }
      p.plate(x, -22, 20, 24, '#344049', zinc, 6);
      grate(p, x + 2, -18, 16, 10);
      if (x % 80 === 0) {
        p.box(x + 2, -4, 13, 2, lamp);
        p.glow(x + 8, -2, 51, amber, 0.29);
      }
    }
    pipe(p, 0, -31, w, '#51453e');
    pipe(p, 0, -43, w, '#2d4a4b');
    p.c.restore();
  }
}
export function yardTerrain(a: Arena, look: Treatment) {
  const base = new Pixels(W + margin * 2, H + margin * 2, 2);
  base.c.translate(margin, margin);
  foundation(base, a, look);
  perimeter(base, a);
  for (const b of a.blocks) obstacle(base, b);
  station(base, a.press, false);
  station(base, a.shop, true);
  const g = a.gate;
  const door = new Pixels(Math.round(g.w * U), Math.round(g.h * U));
  door.plate(0, 0, door.w, door.h, '#515863', zinc);
  for (let x = 3; x < door.w - 3; x += 5) door.box(x, 1, 2, door.h - 4, iron);
  caution(door, 1, door.h - 7, door.w - 2, 5);
  door.sprite(
    door.w / 2,
    2,
    ['0011100', '0100010', '0100010', '1111111', '1110111', '1110111', '1111111'],
    [iron, lamp],
    2,
  );
  let opening: number | undefined;
  return {
    draw(c: CanvasRenderingContext2D, view: View, s: SimState, still: boolean) {
      const origin = view.project({ x: 0, y: 0 });
      c.save();
      c.fillStyle = soot;
      c.fillRect(0, 0, view.width, view.height);
      c.imageSmoothingEnabled = true;
      c.translate(origin.x, origin.y);
      c.scale(view.scale / U, view.scale / U);
      c.drawImage(base.canvas, -margin, -margin, base.w, base.h);
      if (!s.gateOpen) opening = undefined;
      else if (opening === undefined) opening = s.time;
      const left =
        opening === undefined ? 1 : still ? 0 : Math.max(0, 1 - (s.time - opening) / 0.21);
      const width = Math.round((left * door.w) / 2);
      if (width > 0)
        for (const side of signs) {
          const start = side < 0 ? 0 : door.w - width;
          c.drawImage(
            door.canvas,
            side < 0 ? door.w / 2 - width : door.w / 2,
            0,
            width,
            door.h,
            g.x * U - door.w / 2 + start,
            g.y * U - door.h / 2,
            width,
            door.h,
          );
        }
      if (!still) {
        const tick = Math.floor(s.time * 7);
        for (let i = 0; i < (s.forging ? 8 : 2); i++) {
          c.fillStyle = i % 2 ? lamp : amber;
          c.fillRect(
            a.press.x * U + ((i * 13 + tick) % 19) - 9,
            a.press.y * U - ((i * 3 + tick) % 15),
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
