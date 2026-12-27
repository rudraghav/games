import type { Brush } from './actor-paint';
import { angledKit, type Kit } from './angled-kit';

type Ink = Record<string, string>;
export type Piece =
  | Kit
  | 'pilot'
  | 'profile'
  | 'rear'
  | 'dead'
  | 'deadBack'
  | 'deadSide'
  | 'rags'
  | 'jacket'
  | 'pack'
  | 'sleeve'
  | 'reach'
  | 'claw'
  | 'arm'
  | 'glove'
  | 'boot'
  | 'operatorRing'
  | 'shadow'
  | 'mag';

// Match the existing wardrobe's top-centre attachment points. A flat
// edge palette goes through these same outlines for the crowd highlight.
function operator(b: Brush, p: Ink, side: boolean, rear: boolean) {
  const { shape, line, oval, box, dome, shade } = b;
  const edge = p['#'];
  shape(
    'M-6 5Q-7 0-1 0Q6-1 7 5L6 11Q5 14 1 14H-2Q-6 13-6 9Z',
    dome(0, 7, 8, p.p, p.s, p.m),
    edge,
    1.1,
  );
  if (!rear) {
    oval(-5.5, 9, 1.65, 2.1, p.m, edge, 0.75);
    if (side) shape('M5 7L8 10L5 11Z', p.s, edge, 0.65);
    // Dark, wide eye sockets retain direction even behind the scavenged visor.
    for (const sign of side ? [1] : [-1, 1]) {
      const x = sign * (side ? 4 : 3);
      line(x - sign * 2, 8.7, x + sign * 1.6, 7.65, edge, 1.05);
      oval(x, 9, 1.45, 1.32, edge, edge, 0.35);
      line(x, 9.2, x + 0.7, 8.65, p.W, 0.72);
    }
    const x = side ? 3 : 0;
    line(x - 1.6, 12.2, x + 1.8, 11.8, edge, 0.8);
    line(x - 1, 13, x + 0.8, 12.9, p.m, 0.64);
    line(-4.5, 10.4, -3.5, 11.6, p.r, 0.65);
  }
  shape(
    rear
      ? 'M-7 6Q-7-1 0 0Q8-1 7 7L5 12L3 11L1 13L-2 12L-4 13L-6 10Z'
      : side
        ? 'M-7 5Q-6-1 1 0L7 0L6 2L7 5L1 6L0 9L-3 10L-3 13L-6 11Z'
        : 'M-7 5Q-7 0-1 0L6 0L5 2L7 1L6 9L4 6L-3 6L-5 10L-7 8Z',
    dome(-1, 4, 8, p.G, p.k, edge),
    edge,
    0.85,
  );
  line(-5, 3, -2, 1.5, p.G, 0.6);
  line(-2.7, 3.7, 0.6, 1.8, p.g, 0.8);
  shape('M-7 5Q0 3.6 7 5L7 7Q0 6.3-7 7Z', shade(4, 3, p.b, p.Y, p.r), edge, 0.65);
  line(-4, 5.1, 1, 4.9, p.W, 0.55);
  if (rear || side) {
    shape('M-6 6L-10 10L-7 9L-8 14L-4 9L-4 6Z', p.r, edge, 0.6);
    line(-6, 8.7, -7, 11, p.Y, 0.45);
  }
  // A low radio earcup, amber bandana knot and swept locks keep the
  // operator distinct from the pale infected from each viewing angle.
  shape('M-5 6Q-9 5-10 7L-14 6L-12 9L-14 11Q-9 11-6 9Z', shade(6, 5, p.Y, p.r, p.d), edge);
  line(-11, 8, -7, 7.5, p.b, 0.85);
  box(-6.8, 6.2, 2.9, 4.8, 1.1, shade(6, 5, p.G, p.g, edge), edge);
  line(-6, 8, -5, 8, p.b, 0.88);
  if (!rear) {
    line(-5.9, 10.1, -3.2, 12.6, edge, 1.3);
    line(-3.2, 12.6, -1, 12.6, p.G, 0.8);
  }
}

function walker(b: Brush, p: Ink, side: boolean, rear: boolean) {
  const { shape, oval, line, box, dome } = b;
  const edge = p['#'];
  shape(
    'M-6.2 6Q-6.4 0 0 0Q6.2 0 6.2 5L6.2 8L5 10L4.5 12L2 13.5L-2 13L-4 11L-6 9Z',
    dome(0, 6, 7, p.p, p.s, p.m),
    edge,
    0.95,
  );
  shape('M-4 4Q-3 1 1 1L3 2L0 2L-2 3.6Z', p.p, edge, 0);
  line(1, 1.8, 0, 3.5, p.m, 0.54);
  line(0, 3.5, 1.6, 4.6, p.m, 0.5);
  line(-4.5, 5.3, -3.2, 4.4, p.m);
  shape('M-5 6L-4 3L-2 4L-2.8 5Z', p.m, edge, 0);
  shape('M1 5L3 2L5 5L3 4Z', p.p, edge, 0);
  if (rear) {
    shape('M-5 7L-1 9L3 8L5 6L4 10L1 12L-3 11Z', p.m, edge, 0.45);
    line(-2, 9, 1, 10.7, p.k);
    line(-1.5, 8.7, -2.5, 11, p.g);
    return;
  }
  for (const s of side ? [1] : [-1, 1]) {
    const x = s * (side ? 4 : 2.95);
    oval(x, 7.5, 2.22, 1.91, p.k, edge);
    line(x - s * 1.5, 6.5, x + s * 1.5, 5.55, p.m, 0.9);
    oval(x, 7.5, 1.31, 1.14, p.i, p.i, 0.4);
    oval(x + 0.35, 7.25, 0.56, 0.55, p.E, p.E, 0);
  }
  const x = side ? 3 : 0;
  box(x - 2.6, 10, 5.2, 2.15, 0.6, p.k, edge);
  for (const i of [-1.5, -0.25, 1.35]) line(x + i, 10.2, x + i, 11, p.W, 0.68);
  line(x, 8.4, x - 0.55, 9.2, edge);
  if (side) line(-3.5, 8, 0, 10, p.m, 1.2);
  else {
    line(-5, 9, -3.5, 10, p.m, 1.1);
    line(4, 9, 3.1, 10.5, p.m, 1.1);
  }
}

function coat(b: Brush, p: Ink, pack: boolean, torn: boolean) {
  const { shape, line, box, shade } = b;
  const edge = p['#'];
  shape(
    torn
      ? 'M-6 3Q-5-1 0 1Q5 0 6 3L5 10L2 8L1 11L-1 8L-4 10L-5 8Z'
      : 'M-7 4Q-6 0-2 0H2Q7 0 7 5L5 12H-5Z',
    shade(1, 10, p.b, p.a, p.d),
    edge,
    1,
  );
  if (torn) {
    shape('M-3 1L0 3L3 1L2 5L0 7L-1 5Z', p.m, edge, 0.6);
    line(-4, 4, -1.8, 6, p.d, 1.3);
    line(4, 5, 2, 8, p.d, 0.8);
    shape('M-5 4L-2 6L0 6L-3 9L-3 7Z', p.d, edge, 0);
    shape('M1 6L5 4L4 5L2 7Z', p.b, edge, 0);
    line(-3.1, 2.8, -2, 4.5, p.b, 0.83);
    return;
  }
  box(-5.5, 3, 11, 7.4, 1.5, shade(3, 7, p.g, p.k, edge), edge);
  for (const side of [-1, 1]) {
    const x = side * 4.7;
    line(x, 1, x * 0.66, 9, p.k, 1.8);
    line(x, 2, x * 0.66, 9, p.G, 0.55);
    box(x - 1.4, 6, 2.8, 3, 0.45, p.g, edge, 0.48);
  }
  if (pack) {
    box(-3.5, 1, 7, 8, 1, shade(1, 8, p.G, p.g, p.k), edge);
    line(-3, 4, 3, 4, p.k, 1.5);
    line(0, 2, 0, 7, p.k, 1.5);
    line(0, 3.5, 0, 4.5, p.b, 1);
  } else {
    shape('M-3 2L0 4L3 2L2 5L0 6Z', p.r, edge, 0.6);
    line(-2.4, 7, 2.4, 7, p.G, 0.8);
  }
  box(-5.8, 9, 11.6, 2, 0.35, p.k, edge);
  box(-1.4, 9, 2.8, 2, 0.45, p.b, edge, 0.55);
}

export function angledPart(b: Brush, p: Ink, name: Piece, x: number, y: number, dx = 0, dy = 0) {
  const { c, shade, box, line, oval, shape } = b;
  const edge = p['#'];
  c.save();
  c.translate(x, y);
  switch (name) {
    case 'pilot':
    case 'profile':
    case 'rear':
      operator(b, p, name === 'profile', name === 'rear');
      break;
    case 'dead':
    case 'deadBack':
    case 'deadSide':
      walker(b, p, name === 'deadSide', name === 'deadBack');
      break;
    case 'rags':
    case 'jacket':
    case 'pack':
      coat(b, p, name === 'pack', name === 'rags');
      break;
    case 'sleeve':
      box(-3.1, 0.5, 6.2, 8.5, 2.8, shade(1, 7, p.b, p.a, p.d), edge);
      box(-2.2, 6.5, 4.4, 2.4, 0.7, p.k, edge, 0.5);
      line(-2, 3, 1.3, 4, p.d, 0.7);
      line(-2, 1.8, 1.5, 2.3, p.b, 0.83);
      break;
    case 'reach':
      line(0, 0, dx, dy, edge, 4.9);
      line(0, 0, dx, dy, p.m, 3.4);
      line(0, -0.5, dx, dy - 0.5, p.s, 1.85);
      line(0, -1.2, dx * 0.75, dy * 0.75 - 1.2, p.p, 0.66);
      break;
    case 'claw':
      oval(0, 3, 2.8, 3, shade(0, 6, p.p, p.s, p.m), edge);
      for (const side of [-1, 0, 1]) {
        line(side * 1.35, 4, side * 2.25, 7 - Math.abs(side) * 0.8, edge, 1.85);
        line(side * 1.35, 4, side * 2.25, 7 - Math.abs(side) * 0.8, p.p, 0.88);
      }
      break;
    case 'arm':
      box(-6, 0.5, 11, 5, 2.4, shade(0, 5, p.b, p.a, p.d), edge);
      box(2, 1, 4, 4, 1, p.g, edge);
      break;
    case 'glove':
      box(-3, 0, 6, 4, 1.5, shade(0, 4, p.G, p.g, p.k), edge);
      line(0, 1, 0, 3, p.k);
      break;
    case 'boot':
      shape('M-2 0L2 1L2 5L3 6L3 8Q0 9-3 8L-3 6L-2 5Z', shade(0, 8, p.g, p.k, p.g), edge);
      line(-2, 5, 2, 5, p.G, 0.52);
      line(-1.4, 2, 1.3, 2.8, p.G, 0.56);
      line(-2, 7.3, 2.3, 7.3, p.k, 1.16);
      break;
    case 'shadow': {
      c.scale(1, 0.42);
      const soft = c.createRadialGradient(0, 9, 1, 0, 9, 13);
      soft.addColorStop(0, '#0a0914dc');
      soft.addColorStop(0.55, '#100d19ac');
      soft.addColorStop(1, '#0b0b1100');
      oval(0, 9, 13, 13, soft, edge, 0);
      break;
    }
    case 'operatorRing':
      shape('M-14 6C-14 0-6 0-3 0 M3 0Q14 1 14 6', 'transparent', p.G, 0.95);
      shape('M-13 8C-7 14 7 14 13 8', 'transparent', p.W, 1.3);
      break;
    case 'mag':
      box(-2.15, 0, 4.3, 7, 0.8, shade(0, 7, p.b, p.g, p.k), edge);
      line(-1, 2, 1, 2, p.a, 1.1);
      line(-1, 4, 1, 4, p.G, 0.65);
      break;
    default:
      angledKit(b, p, name);
  }
  c.restore();
}
