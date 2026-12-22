// The overhead camera sees each weapon's spine and barrel. The hands
// overlap the first two units, and every barrel points east in the atlas.
import { guns } from './weapons';
import type { Gun } from './types';
import { seam, steel, trim, type Brush } from './actor-paint';

const paints = new Map(guns.map((gun, i) => [gun.id, i % 5]));
const sizes: Record<string, number> = {
  Pistol: 12,
  Revolver: 14,
  SMG: 15,
  Rifle: 18,
  Marksman: 21,
  Shotgun: 19,
  Scatter: 17,
  Launcher: 18,
  LMG: 19,
  Rail: 21,
  Laser: 20,
  Frost: 17,
  Arc: 18,
  Flame: 17,
  Oddity: 17,
  Ray: 17,
};
const optics = [3, 4.8, 2.6, 5.8, 3.8];
export function fittings(gun: Gun) {
  return {
    length: sizes[gun.family] ?? 18,
    height: ['LMG', 'Frost', 'Launcher', 'Ray', 'Scatter', 'Oddity'].includes(gun.family) ? 9 : 7,
    pistol: gun.family === 'Pistol' || gun.family === 'Revolver',
    arc: gun.family === 'Arc',
    glow: ['Laser', 'Rail', 'Arc', 'Ray', 'Frost', 'Oddity'].includes(gun.family),
    fan: gun.family === 'Shotgun' || gun.family === 'Scatter' || gun.family === 'Flame',
  };
}
export function carried(b: Brush, gun: Gun, upgraded: boolean) {
  const { c, oval, box, shape, line, dome, shade } = b;
  const { length: l, pistol, glow } = fittings(gun);
  const accent = upgraded ? '#65eedd' : gun.color;
  const v = paints.get(gun.id) ?? 0;
  const finish = shade(-3, 6, trim, accent, '#252433');
  const dark = shade(-2, 4, steel, '#424e60', seam);
  const metal = shade(-1.4, 2.8, trim, steel, '#293346');
  c.save();
  c.translate(-11, 0);
  box(0.3, -1.8, l - 0.5, 3.6, 0.7, dark);
  box(5, -1.3, l - 5, 2.6, 0.4, metal);
  box(1, -2.8, pistol ? 6.6 : 9.5, 5.6, 1, finish);
  switch (gun.family) {
    case 'Pistol':
      box(3, -2.4, l - 3, 4.8, 0.6, finish);
      line(7, -0.9, l - 1, -0.9, trim);
      break;
    case 'SMG':
      box(7, -2.9, 6, 5.8, 0.5, finish);
      for (let i = 0; i < 3; i++) line(8 + i * 1.5, -2, 8.4 + i * 1.5, 2, seam);
      break;
    case 'Revolver':
      oval(6, 0, 3.2, 3.6, dome(6, 0, 3.6, '#fff3d6', accent, steel));
      for (const y of [-1.2, 1.1]) line(4, y, 8, y, '#4d453d', 0.7);
      break;
    case 'LMG':
      box(3, 0, 7, 5.3, 1.2, dark);
      for (let i = 0; i < 4; i++) line(4 + i * 1.7, 2.6, 4 + i * 1.7, 4.8, '#eeae60', 0.9);
      box(4, -4, 6, 2, 0.65, metal);
      break;
    case 'Shotgun':
      for (const side of [-1, 1]) box(5, side * 1.5 - 1.35, l - 5, 2.7, 0.48, metal);
      box(7, -3.3, 4, 6.6, 0.8, finish);
      for (const x of [8.3, 9.6]) line(x, -2, x, 2, '#332535');
      break;
    case 'Scatter':
      shape('M7-2L17-5V5L7 2Z', finish);
      for (const side of [-1, 0, 1]) line(11, side * 1.7, l - 0.5, side * 2.7, seam);
      break;
    case 'Marksman':
      box(11, -1.1, l - 11, 2.2, 0.3, metal);
      box(l - 5, -2.1, 5, 4.2, 0.5, dark);
      break;
    case 'Launcher':
      box(2, -4, l - 2, 8, 1.5, shade(-4, 8, trim, accent, '#3c2a35'));
      box(l - 5, -4.4, 2, 8.8, 0.5, dark);
      line(l - 1, -3.1, l - 1, 3.1, seam);
      break;
    case 'Frost':
      for (const x of [6, 8.5, 11, 13.5])
        box(x, -4.4, 2.6, 8.8, 1.2, shade(-4, 8, '#e9ffff', accent, '#31517b'));
      break;
    case 'Flame':
      for (const y of [-2.6, 2.6]) box(4, y - 1.6, 6, 3.2, 1, finish);
      box(l - 4, -2.6, 3, 5.2, 0.7, dark);
      oval(l - 0.5, 0, 1.3, 1.3, '#ffd66e');
      break;
    case 'Arc':
      for (const side of [-1, 1]) {
        line(9, 0, 14, 4 * side, seam, 3.6);
        line(9, 0, 14, 4 * side, accent, 1.8);
        box(13, 4 * side - 1.4, 5, 2.8, 0.8, finish);
      }
      break;
    case 'Laser':
      for (const x of [9, 13, 17]) box(x, -3, 1.75, 6, 0.5, finish);
      break;
    case 'Rail':
      for (const y of [-2.3, 2.3]) box(6, y - 1, 15, 2, 0.5, metal);
      break;
    case 'Oddity':
    case 'Ray':
      oval(8.5, 0, 5, 5, dome(8.5, 0, 5, trim, '#723b61', seam));
      oval(8.5, 0, 3.4, 3.4, dome(8.5, 0, 3.6, '#fffbea', accent, seam), accent);
      if (gun.family === 'Ray') box(14, -3, 2, 6, 1, finish);
      else for (const y of [-4.2, 4.2]) oval(10, y, 2.5, 1.4, accent);
      break;
    default:
      box(7, -2.4, 7, 4.8, 1, finish);
      for (let x = 9; x < 14; x += 1.6) line(x, -1.4, x + 0.35, 1.4, seam);
  }
  if (glow) line(7.8, 0, l, 0, accent, 1.5);
  const sight = optics[v] * (pistol ? 0.68 : 1);
  box(1.8, -1.3, sight, 2.6, 0.6, dark);
  line(1.9 + sight, -0.9, 1.9 + sight, 0.9, accent, 0.9);
  if (upgraded) {
    for (const x of [3.5, 5]) line(x, -2.8, x - 0.65, -1.4, '#e4fffc', 0.8);
    line(l - 2.5, -2, l - 2.5, 2, '#7afcec', 0.8);
  }
  c.restore();
}

export function flare(b: Brush, gun: Gun) {
  const { oval, dome, shape, line } = b;
  const { fan, glow } = fittings(gun);
  const tone = glow ? gun.color : '#ff952d';
  oval(1, 0, 14, 11, dome(1, 0, 14, tone + 'e8', tone + '6b', tone + '00'), seam, 0);
  shape(
    fan
      ? 'M-2 0L8-6L6-2L14 0L6 2L8 6Z'
      : glow
        ? 'M-2-1L8-3L5-1L18 0L5 1L8 3L-2 1Z'
        : 'M-2-1L5-3L4-1L13 0L4 1L6 4L-2 1Z',
    tone,
    tone,
    0.45,
  );
  if (glow) {
    oval(4, 0, 2.2, 5.7, '#ffffff00', '#ecffff', 0.72);
    oval(8, 0, 1.5, 4.2, '#ffffff00', tone, 0.85);
  } else {
    for (const side of [-1, 1]) {
      line(4, side * 2.3, 9, side * (fan ? 8 : 4.2), '#ffcd74', 1.1);
      line(11, side * 2, fan ? 16 : 18, side * (fan ? 4.7 : 2.8), '#ffb639', 0.85);
    }
  }
  shape('M-1-1L6-1L11 0L5 1L-1 1Z', '#fff9dd', tone, 0);
}
