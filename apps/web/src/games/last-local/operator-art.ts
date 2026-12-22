import { seam, steel, trim, type Brush } from './actor-paint';

export const aqua = '#5de9cc';
export function suit(b: Brush, teammate: boolean) {
  const { c, shape, oval, line, box, dome, shade } = b;
  const yellow = teammate ? '#18bba8' : '#ee9719';
  const edge = teammate ? '#91fff0' : '#ffdb75';
  const bronze = teammate ? '#0d4c57' : '#77341a';
  const cloth = shade(-9, 18, '#657777', '#313d44', '#101820');
  // Battered field pack, radio aerial and webbing.
  shape('M-6-8L-11-7Q-13-7-13-3V3Q-13 7-11 7L-6 8Z', cloth, edge, 0.75);
  box(-13.3, -3.4, 3.3, 6.8, 0.85, '#293642');
  line(-12.7, -2, -12.7, 1.4, steel);
  line(-10.7, -6, -16, -10, seam, 1.1);
  line(-10.7, -6, -16, -10, steel, 0.42);
  box(-10, -8, 16, 16, 3.2, cloth);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    box(-12, 3.5, 4, 1.8, 0.42, steel);
    box(-10, 0.5, 9, 2.1, 0.3, '#182029');
    // Ribbed fatigues with the elbow contour tucked around the grip.
    shape(
      'M0 6Q4 5 6 3L11 0L13 5Q9 10 4 10Q1 10 0 6',
      shade(2, 8, '#899391', '#384853', '#1e2430'),
      seam,
      1,
    );
    line(6.8, 4.3, 8.2, 8.1, seam, 0.85);
    line(5, 5.4, 6.4, 8.7, '#687479');
    shape(
      'M-6 6Q-8 8-6 10.8Q-1 14 3 11L4 7.8L1 5Z',
      dome(-1, 8, 5.2, edge, yellow, bronze),
      edge,
      0.8,
    );
    line(-5.5, 9.2, -2, 10.9, bronze, 1.25);
    line(-5, 8.2, -1.6, 9.5, edge, 0.65);
    box(0.8, 6, 1.8, 5.7, 0.65, '#263340');
    line(1.5, 8, 1.5, 10, steel);
    c.restore();
  }
  // Drop lip, visor and hard shell. Large areas of connected colour keep
  // the operator recognisable inside a full pack.
  oval(-0.5, 0.3, 8.2, 7.1, '#0c1119');
  shape('M1-6Q8-6 8 0Q8 6 1 6Z', shade(-6, 12, trim, '#1f495f', '#101724'));
  shape('M3-4L7-2L7.4 0L6.1 3L3 4Z', '#0a2337');
  line(6.4, -2, 6.9, 0, '#87efff', 1.15);
  line(6.6, 0.7, 6, 2, '#42bde1');
  shape(
    'M-7-2Q-6.2-6.8-1-6.7Q4-7 5.1-4L4.5-2Q3.7 0 4.5 2L5 4Q4 6.6-1 6.4Q-6.3 6.1-7 1Z',
    dome(-1, 0, 7.1, '#fff4d5', yellow, bronze),
    edge,
    0.75,
  );
  // Two lacquered panel seams and reflective tape across the ridge.
  shape('M-5-3Q-3-4 3-4L3-3Q-3-3.5-5-1Z', '#ffffe9a8', seam, 0);
  line(-5.6, 2.3, -1.3, 4.9, bronze, 0.65);
  line(-5.8, 1.5, -3.6, 2.7, edge, 0.6);
  box(-7.4, -3.5, 1.8, 7, 0.6, '#293543');
  line(-6.7, -1.8, -6.7, 1.8, trim, 0.54);
  for (const side of [-1, 1]) {
    box(-4, side * 6.4 - 1, 4.8, 2, 0.7, '#263944');
    line(-3, side * 6.4, -0.6, side * 6.4, '#9aa8a5', 0.6);
  }
  line(-2.7, -4.8, 0.3, -5.2, bronze, 0.58);
  line(-1, 4.9, 1.8, 4, bronze, 0.48);
  line(-1.8, 3.7, -0.9, 2.2, '#fae2aa', 0.42);
  line(2.4, 3.7, 3.6, 2.4, '#462f1db9', 0.7);
  // Off-centre ridge rail, rivets and crown vents.
  box(-4.8, -4, 4.2, 1.35, 0.6, '#373b42', seam, 0.25);
  for (const x of [-4, -2.8, -1.6]) line(x, -3.8, x, -3.1, steel, 0.45);
  for (const y of [-2, 2]) oval(-6.5, y, 0.46, 0.46, trim, seam, 0.25);
  if (teammate) {
    // Two white chevrons distinguish the ally even without colour.
    for (const n of [-2.5, 0]) {
      line(n, -1.8, n + 1.5, 0, '#edfff8', 0.9);
      line(n, 1.8, n + 1.5, 0, '#edfff8', 0.9);
    }
  }
}

export function glove(b: Brush) {
  const { box, line, shade } = b;
  box(-3.4, -2.2, 6.3, 4.3, 1.3, shade(-2, 4, '#9a9e94', '#455460', '#1d2734'));
  for (let n = -1; n <= 1; n++) line(n * 1.24, -1.4, n * 1.24 + 0.15, 0.1, '#a0ada5', 0.55);
  box(-3.8, -2.5, 1.8, 5.1, 0.5, '#202a34');
}
export function boot(b: Brush) {
  const { box, line, shade } = b;
  box(-3.9, -2.1, 10.6, 4.2, 1.8, shade(-2, 4, '#5b6d73', '#2c3740', '#151921'));
  line(3.5, -1.9, 3.8, 1.8, seam, 1.2);
  line(4, -1.1, 5.3, -0.7, steel, 0.48);
  for (const x of [0, 1.5]) line(x, -1.5, x, 1.5, '#111824', 0.7);
}
export function contact(b: Brush) {
  const shadow = b.c.createRadialGradient(0, 0, 1, 0, 0, 15.8);
  shadow.addColorStop(0, '#06080ed4');
  shadow.addColorStop(0.55, '#090a0dae');
  shadow.addColorStop(1, '#08090f00');
  b.oval(0, 0, 16, 16, shadow, seam, 0);
}
