import type { SimState } from './sim-model';
import type { View } from './world';

type Paint = (x: number, y: number, w: number, h: number, colour: string) => void;
const ink = '#151518',
  shadow = '#090a0f85',
  iron = '#43494c',
  steel = '#818580',
  glint = '#d4cdb4',
  heartwood = '#62361f',
  chip = '#e4ad65',
  mint = '#73e9be';

// The landing shoes stay bolted to the concrete even after the boards give way.
function shoe(p: Paint, y: number) {
  p(-14, y, 28, 9, ink);
  p(-13, y + 1, 26, 6, iron);
  p(-13, y + 1, 26, 1, steel);
  for (const x of [-11, 9]) {
    p(x - 1, y + 2, 4, 4, ink);
    p(x, y + 2, 2, 2, glint);
  }
  for (let i = 0; i < 3; i++) {
    p(-6 + 5 * i, y + 2, 3, 2, '#dca74f');
    p(-7 + 5 * i, y + 4, 3, 2, '#ad7431');
  }
}

// Split each board from its own weak point. One spine always spans a closed gap.
function timber(p: Paint, x: number, index: number, condition: number) {
  const face = ['#a26535', '#bf8248', '#8b5430'][index];
  const broken = [3, 0, 2][index] >= condition;
  const cut = [35, 57, 62][index];
  const gap = broken ? (condition === 1 ? 21 : 12) : 0;
  for (const bottom of [false, true]) {
    const y = bottom ? cut + gap : 6;
    const h = bottom ? 98 - y : cut - gap - y;
    p(x, y, 7, h, heartwood);
    p(x, y, 6, h, face);
    p(x, y, 1, h, chip);
    p(x + 3, y + 2, 1, Math.floor(h / 2), heartwood);
    p(x + 4, y + Math.floor(h / 2), 1, 3, heartwood);
    if (broken) {
      const edge = bottom ? y : y + h;
      const dir = bottom ? -1 : 1;
      p(x, edge, 2, 4 * dir, face);
      p(x + 4, edge, 2, 7 * dir, chip);
      p(x + 3, edge, 2, 3 * dir, face);
    }
  }
}

function tie(p: Paint, y: number, slope: number) {
  for (let i = 0; i < 6; i++) {
    const x = -12 + i * 4,
      top = y + slope * i;
    p(x, top + 2, 4, 7, shadow);
    p(x, top, 4, 6, ink);
    p(x, top, 4, 4, iron);
    p(x, top, 4, 1, steel);
    if (i === 0 || i === 5) p(x + 1, top + 1, 2, 2, glint);
  }
}

function barrier(p: Paint, hp: number) {
  const condition = Math.min(4, Math.ceil(hp / 25));
  p(-11, 4, 28, 98, shadow);
  p(-13, 5, 26, 94, ink);
  for (let i = 0; i < 3; i++) timber(p, -11 + i * 8, i, condition);
  tie(p, 28, -2);
  tie(p, 70, 2);
  // Four amber windows extinguish as the barrier weakens.
  p(-13, 46, 26, 12, ink);
  p(-12, 46, 24, 2, steel);
  p(-12, 55, 24, 2, iron);
  for (let i = 0; i < 4; i++) {
    const x = -10 + i * 5;
    p(x, 49, 4, 5, i < condition ? (condition === 1 ? '#fb553e' : '#edac48') : iron);
    if (i < condition) p(x, 49, 4, 1, '#ffe2a0');
  }
  if (condition < 4) {
    p(-13, 30, 7, 14, shadow);
    p(-16, 35, 2, 5, heartwood);
    p(-18, 43, 4, 2, chip);
  }
  if (condition < 3) {
    p(5, 59, 8, 10, shadow);
    p(14, 64, 4, 2, chip);
    p(15, 58, 2, 4, heartwood);
  }
  if (condition === 1) {
    p(-4, 35, 4, 2, ink);
    p(-2, 37, 3, 2, ink);
    p(0, 39, 2, 5, ink);
    p(1, 43, 2, 2, chip);
  }
}

// Leave the centre of the breach clear, even while a repair is in progress.
function rubble(p: Paint) {
  for (let i = 0; i < 6; i++) {
    const x = -11 + (i % 3) * 8;
    const dir = i < 3 ? 1 : -1;
    const y = dir === 1 ? 7 : 97;
    const h = [9, 4, 13, 11, 8, 5][i];
    p(x, y, 7, (h + 2) * dir, ink);
    p(x + 1, y, 5, h * dir, '#86522e');
    p(x + 2, y + h * dir, 2, 4 * dir, heartwood);
    p(x + 4, y + (h - 3) * dir, 1, 4 * dir, chip);
    p(x - 2, y + (h + 9) * dir, 3, 2, shadow);
    p(x - 2, y + (h + 8) * dir, 3, 1, '#99613b');
  }
  p(-16, 22, 10, 4, shadow);
  p(-15, 21, 8, 3, iron);
  p(-13, 21, 2, 1, steel);
}

function mend(p: Paint, amount: number, live: boolean) {
  const fill = Math.min(28, Math.max(1, Math.round(amount * 28)));
  p(-16, 8, 32, 9, ink);
  p(-14, 10, 28, 5, '#29413f');
  p(-14, 10, fill, 5, mint);
  p(-15 + fill, 10, 1, 5, '#eefff2');
  if (live) {
    p(-14 + fill, 5, 1, 2, mint);
    p(-12 + fill, 8, 2, 1, glint);
  }
}

export function drawDoors(c: CanvasRenderingContext2D, v: View, s: SimState, still: boolean) {
  if (!s.doors) return;
  // The 26 × 104 sprite uses the same footprint as the two wall ends.
  const unit = v.scale / 26;
  for (const door of s.doors) {
    const { x, y } = v.project(door);
    if (x < -v.scale || x > v.width + v.scale || y < -2 * v.scale || y > v.height + 2 * v.scale)
      continue;
    c.save();
    c.translate(Math.round(x), Math.round(y - 2 * v.scale));
    c.scale(unit, unit);
    const p: Paint = (a, b, w, h, colour) => {
      c.fillStyle = colour;
      c.fillRect(a, b, w, h);
    };
    if (door.hp > 0) barrier(p, door.hp);
    else rubble(p);
    shoe(p, 0);
    shoe(p, 95);
    if (door.repair > 0) mend(p, door.repair, !still && Math.floor(s.time * 8) % 3 === 0);
    c.restore();
  }
}
