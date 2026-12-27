import type { Brush } from './actor-paint';

// Coordinates are relative to the top centre of the attachment. The tiny
// footprint lets these share the face's atlas cell, even during a leap.
export type Kit =
  | 'pauldron'
  | 'mantle'
  | 'shag'
  | 'wraps'
  | 'spray'
  | 'crest'
  | 'helmet'
  | 'cap'
  | 'garland'
  | 'horns'
  | 'bell'
  | 'headphones'
  | 'fins'
  | 'crystal'
  | 'straw'
  | 'fedora'
  | 'hood'
  | 'comb'
  | 'trumpet'
  | 'plate'
  | 'tube';

export function angledKit(b: Brush, p: Record<string, string>, piece: Kit) {
  const { shape, line, box, oval, shade, dome } = b;
  const edge = p['#'];
  switch (piece) {
    case 'helmet':
      shape('M-7 6Q-6 0 0 0Q6 0 7 6L6 10L4 8L4 6H-5L-6 9Z', dome(-1, 5, 7, p.b, p.a, p.d), edge);
      box(-7.2, 4.8, 14.4, 1.6, 0.5, p.G, edge);
      line(-1.3, 0.5, -1.3, 4.7, p.b, 1.5);
      line(-6, 5.1, 1.4, 5.1, p.W, 0.68);
      break;
    case 'headphones':
      shape('M-7 6Q-7-1 1 0Q7 0 7 6H5Q5 1.8 0 2Q-5 1-5 6Z', p.a, edge);
      for (const s of [-1, 1]) {
        box(s * 7 - 2.1, 4.5, 4.2, 6, 1.5, shade(5, 6, p.b, p.a, p.d), edge);
        line(s * 7.5, 6, s * 7.5, 8, p.i, 1.1);
      }
      break;
    case 'fins':
      shape(
        'M-9 10L-10 1L-4 4L-5 0L-1 3L1 0L4 4L9 1L8 9L5 6L0 5L-5 6Z',
        shade(0, 8, p.b, p.a, p.d),
        edge,
      );
      line(-8, 3, -5, 5, p.b);
      line(7, 3, 5, 5, p.b);
      break;
    case 'crest':
      shape('M-6 6L-7 1L-3 3L-1 0L1 2L4 0L4 3L7 2L5 6Z', shade(0, 6, p.b, p.i, p.a), edge);
      line(-2, 2, 0, 5, p.b, 1.15);
      break;
    case 'spray':
      for (const s of [-1, 1, 0])
        oval(3 * s, 2 + Math.abs(s), 2.6, 2.8, dome(3 * s, 2, 3, p.W, p.i, p.a), edge);
      break;
    case 'mantle':
    case 'pauldron':
      shape(
        piece === 'mantle'
          ? 'M-7 9L-7 0L-3 3L0 0L3 3L7 0L6 10L0 7Z'
          : 'M-5 7Q-6-1 0 0Q6-1 5 7L0 9Z',
        shade(1, 7, p.b, p.a, p.d),
        edge,
      );
      line(-4, 3, 3, 4, p.G, 1.3);
      line(-3, 5, 2, 6, p.d, 1.3);
      break;
    case 'shag':
      shape(
        'M-6 9L-7 4L-5 1L-3 2L-2 0L5 1L7 4L5 8L3 5L1 7L0 5L-4 6Z',
        shade(0, 7, p.G, p.g, p.k),
        edge,
      );
      line(-5, 4, -1, 2, p.G, 0.8);
      break;
    case 'wraps':
      shape('M-7 6Q-6 0 0 1Q7 0 7 7Q0 5-6 9Z', shade(1, 8, p.W, p.p, p.m), edge);
      line(-5, 3, 6, 6, p.m, 1.1);
      line(-6, 7, 4, 2, p.W, 1.2);
      break;
    case 'cap':
      shape('M-6 5Q-6-1 1 0Q7 0 7 5L8 7L1 6L-5 7Z', shade(0, 6, p.b, p.a, p.d), edge);
      line(-4, 4, 6, 4, p.d, 1.2);
      oval(0, 3.4, 1.3, 1.3, p.b, edge);
      break;
    case 'garland':
      shape('M-7 0Q0 4 7 0L7 3Q0 7-7 3Z', p.a, edge);
      for (const n of [-2, -1, 0, 1, 2]) {
        const x = n * 3,
          y = 3 - Math.abs(n) * 0.7;
        oval(x, y, 1.85, 1.88, dome(x, y, 2, p.W, n % 2 ? p.Y : p.b, p.a), edge, 0.58);
      }
      break;
    case 'horns':
      shape('M-10 0Q-6 6 0 5Q7 6 10 0Q8 9 0 8Q-9 9-10 0Z', shade(0, 8, p.W, p.p, p.m), edge);
      line(-6, 5, -2, 6, p.p);
      break;
    case 'bell':
      shape('M-9 10L-6 7Q-5 1 0 1Q6 2 6 7L9 10Z', shade(1, 9, p.W, p.Y, p.d), edge);
      box(-9, 9, 18, 2.2, 0.85, p.Y, edge);
      box(-2, 0, 4, 2, 0.8, p.b, edge);
      line(-3.5, 4, -4, 7, p.W, 1);
      break;
    case 'crystal':
      shape('M-7 8L-9 3L-4 6L0 0L4 6L8 3L6 9Z', shade(0, 10, p.W, p.b, p.a), edge);
      shape('M0 1L3 6L0 8Z', p.a, edge, 0.5);
      break;
    case 'straw':
      shape('M-9 5L-1 0L9 5L6 7H-5Z', shade(0, 7, p.b, p.Y, p.a), edge);
      line(0, 1, -4, 5, p.d);
      line(0, 1, 4, 5, p.d);
      break;
    case 'fedora':
      shape('M-6 7L-5 1Q-4-1 0 1Q5-1 5 2L6 6Z', shade(0, 6, p.G, p.g, p.k), edge);
      line(-5, 5, 5, 5, p.b, 1.3);
      box(-8.4, 6, 16.8, 1.5, 0.7, p.k, edge);
      break;
    case 'hood':
      shape('M-7 10Q-10 1-1 0Q8 0 7 10L5 9Q5 5 0 5Q-5 5-5 10Z', shade(0, 8, p.W, p.b, p.G), edge);
      line(-4, 4, 3, 4, p.a, 1.1);
      break;
    case 'comb':
      shape('M-6 1L-3 4L0 1L3 4L6 1L5 6H-5Z', p.a, edge);
      for (const x of [-5, 0, 5]) oval(x, 1.7, 1.65, 1.65, p.b, edge, 0.6);
      break;
    case 'trumpet':
      shape('M-5 2H-1L4 0V7L-1 5H-5Z', shade(0, 7, p.W, p.b, p.d), edge);
      oval(4, 3.5, 1.4, 3.5, p.k, p.b, 0.7);
      break;
    case 'plate':
      shape('M-5 1L0 0L5 1V7L0 12L-5 7Z', shade(0, 11, p.b, p.a, p.d), edge);
      shape('M-3 3L0 2L3 3V7L0 10L-3 7Z', p.g, p.G, 0.7);
      line(-1, 4, 1, 4, p.i, 1.3);
      break;
    case 'tube':
      oval(0, 3.6, 3.8, 3.9, p.a, edge);
      oval(0, 3.6, 2.7, 2.6, p.k, p.b, 0.85);
      oval(0, 3.6, 1.25, 1.25, p.i, edge, 0);
      break;
  }
}
