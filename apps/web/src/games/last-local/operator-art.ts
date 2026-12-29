import { seam, steel, trim, type Brush } from './actor-paint';

export const aqua = '#5de9cc';
/** One colour for each seat in a co-op run, the same on every screen. */
export const crew = ['#ffe27a', aqua, '#ff9be0', '#8ec5ff'];
// Shoulder, head and trailing fabric have different pivots. All three layers
// stay in the operator atlas, including the medic's roll and emergency tabs.
export function trail(b: Brush, teammate: boolean) {
  const { shape, line, shade } = b;
  const upper = teammate ? '#def7db' : '#ffe397';
  const dye = teammate ? '#209084' : '#e7542e';
  const fold = teammate ? '#113648' : '#702336';
  shape(
    'M1 -2 Q-6 -7 -12 -3 L-18 -4 L-15 -1 L-19 2 Q-11 0 -8 2 L0 2Z',
    shade(-5, 8, upper, dye, fold),
    seam,
    1.1,
  );
  shape(
    'M0 0 Q-6 -2 -10 3 L-16 6 L-12 6 L-13 9 L-5 5 L0 2Z',
    shade(0, 8, dye, fold, '#1c2028'),
    seam,
    0.85,
  );
  shape('M-13 -2 Q-8 -5 -5 -3 L-1 -2 Q-10 -2 -14 0Z', upper, seam, 0);
  line(-9, 3, -7, 5, dye, 1);
  if (teammate) {
    line(-10, -2.5, -9, 1.1, upper, 1.2);
    line(-11.5, 0, -7.6, -1, upper, 1.2);
  } else {
    line(-13, -2.5, -12.3, 0, fold, 0.95);
    line(-14, -2.7, -13.5, -1.2, upper);
  }
}

// Ten units from the shoulder pivot to the wrist. Stretch the cloth
// only along the arm so the cuff doesn't widen on a long gun.
export function forearm(b: Brush) {
  const { shape, box, line, shade } = b;
  shape(
    'M-1 -2 Q2 -3 4 -2.2 L9 -2 L11 1 Q5 4 1 2.9 L-1 1Z',
    shade(-3, 6, '#adbbb1', '#465864', '#1c202a'),
    seam,
    1,
  );
  shape('M2 1L5 -1L4 0.7L7 0.3L4 2Z', '#293640', seam, 0);
  box(6.3, -2.5, 2.2, 4.8, 0.5, '#172637');
  line(7.5, -1.2, 7.5, 0.7, '#7bbfc1', 0.9);
}
export function suit(b: Brush, teammate: boolean) {
  const { c, shape, line, box, dome, shade } = b;
  const yellow = teammate ? '#1ab79e' : '#ef9b21';
  const edge = teammate ? '#91fff0' : '#ffdb75';
  const bronze = teammate ? '#10495a' : '#70311c';
  const cloth = shade(-9, 18, '#657777', '#313d44', '#101820');
  // Trailing scarf and split radio harness break up a round silhouette.
  // The medic has a compact square pack so the two read differently at dusk.
  if (teammate) {
    box(-15, -5.5, 7, 11, 2, shade(-5, 10, '#86dccc', '#328583', '#1a424c'), edge, 0.85);
    line(-14, -2.8, -11, -2.8, '#d1fff2', 1.45);
    line(-14, 2.8, -11, 2.8, '#d1fff2', 1.45);
  }
  // Battered field pack, radio aerial and webbing.
  shape('M-6-8L-11-7Q-13-7-13-3V3Q-13 7-11 7L-6 8Z', cloth, edge, 0.75);
  box(-13.3, -3.4, 3.3, 6.8, 0.85, '#293642');
  line(-12.7, -2, -12.7, 1.4, steel);
  line(-11.2, -1.75, -11.2, 1.75, edge, 1.25);
  line(-10.7, -6, -16, -10, seam, 1.1);
  line(-10.7, -6, -16, -10, steel, 0.42);
  box(-10, -8, 16, 16, 3.2, cloth);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    box(-12, 3.5, 4, 1.8, 0.42, steel);
    box(-10, 0.5, 9, 2.1, 0.3, '#182029');
    // Canvas tool roll and snap fastener on each side of the pack.
    box(-11.6, 5.2, 4.6, 3.2, 0.8, '#53615e', seam, 0.8);
    box(-10.1, 5, 1.5, 3.6, 0.4, '#2c3138', seam, 0.3);
    line(-9.4, 5.8, -9.4, 6.5, trim, 0.84);
    shape(
      'M-6 6L-7.2 9L-5.5 12Q-1 14.6 3.6 11.5L4.2 7.8L1 5Z',
      dome(-1, 8, 5.2, edge, yellow, bronze),
      edge,
      0.8,
    );
    shape('M-6.4 9L-4 11.1Q-1.2 12.4 2.5 10L2.2 11.7Q-1 14-5.2 11.6Z', bronze, edge, 0);
    line(-5.5, 9.2, -2, 10.9, bronze, 1.25);
    line(-5, 8.2, -1.6, 9.5, edge, 0.65);
    box(0.8, 6, 1.8, 5.7, 0.65, '#263340');
    line(1.5, 8, 1.5, 10, steel);
    c.restore();
  }
  // Asymmetric shoulder pauldron with exposed tabs. Long light and dark
  // facets stay legible after rotation at phone scale.
  shape(
    'M-5.5 7L-4 5L1 6L4.5 9L2.5 12L-3 13L-6 10Z',
    shade(5, 8, trim, '#364858', '#171f31'),
    edge,
    0.85,
  );
  shape('M-4 7L-1.5 6.8L2.5 9.2L1.5 11.3L-2.5 11.7L-4.2 9.8Z', yellow, bronze, 0.5);
  line(-2.4, 7.8, 0.5, 10.5, edge, 1.2);
  // A three-round sleeve on the far shoulder catches the light.
  for (const x of [-4.3, -2.6, -0.9]) {
    line(x, -11.5, x + 0.6, -8, seam, 1.65);
    line(x, -11.2, x + 0.42, -9.4, '#f7c46f', 0.95);
    line(x + 0.5, -8.7, x + 0.6, -8.1, trim);
  }
}

export function helmet(b: Brush, teammate: boolean) {
  const { shape, oval, box, line, dome, shade } = b;
  const yellow = teammate ? '#1ab79e' : '#ef9b21';
  const edge = teammate ? '#91fff0' : '#ffdb75';
  const bronze = teammate ? '#10495a' : '#70311c';
  // Drop lip, visor and hard shell. Large areas of connected colour keep
  // the operator recognisable inside a full pack.
  oval(-0.5, 0.3, 8.2, 7.1, '#0c1119');
  shape('M1-6Q8-6 8 0Q8 6 1 6Z', shade(-6, 12, trim, '#1f495f', '#101724'));
  shape('M3-4L7-2L7.4 0L6.1 3L3 4Z', '#0a2337');
  shape(
    'M4-4.2L7.8-2.5L8 0L6.6 3.8L4.1 4.5L5.1 0Z',
    shade(-4, 8, '#8be2ef', '#346886', '#14263e'),
    seam,
    0.65,
  );
  line(6.4, -2.5, 6.9, 0, '#b1f4f3', 1.55);
  line(6.6, 0.7, 6, 2, '#42bde1');
  shape('M4.7 -3.8L7.2 -2.6L5 0.2Z', '#d2fffb99', seam, 0);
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
  if (!teammate) {
    // A cream racing stripe ends above the visor rather than circling
    // the face. Leave the crown centre free on the medic for rank marks.
    shape('M-5.7-1.5L-0.6-1.9L3.7-1.5L3.4 1.5L0 1.3L-5.6 1.4Z', '#fff1c1', bronze, 0.38);
    line(-3.9, -1.1, -3.5, 0.7, bronze, 0.7);
  }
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
  box(-1.6, 0.3, 3.5, 1.4, 0.35, shade(0, 2, trim, steel, seam), seam, 0.38);
}
export function boot(b: Brush) {
  const { box, line, shade } = b;
  box(-5.2, -2.5, 12.4, 5.3, 1.7, '#141a20', seam, 0.65);
  box(-4.8, -2.4, 11.3, 4.6, 1.65, shade(-2, 4, '#829692', '#36434b', '#151921'));
  box(-4.3, -2.7, 3.7, 5.2, 1, shade(-2, 4, '#94a19c', '#515f6a', '#212d37'), seam, 0.7);
  line(-2.5, -1.4, -2.5, 0.8, '#2b3744', 1);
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
