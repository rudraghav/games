import { z } from 'zod';
import type { Car } from './model';
import * as T from 'three';
import { fixings } from './ForgedSpokes';
import { brakeRotors } from './BrakeKit';
import { alloys, drawing } from './Alloy';

export const extraWheels = [
  'Triad',
  'Scallop',
  'Web',
  'Fan',
  'Y forged',
  'Monoblock',
  'Rally vent',
  'Wire',
  'Steelie',
  'Petal',
  'Hurricane',
  'Cross lock',
  'Aero disc',
  'Split V',
  'Braid',
  'Chicane',
  'Compass',
  'Halo',
  'Recurve',
  'Sickle',
  'Rail',
  'Clover',
  'Snowflake',
  'Vortex',
  'Dogleg',
  'Orbit',
  'Marquise',
  'Teardrop',
  'Sprint',
  'Delta',
  'Cathedral',
  'Thunder',
  'Interceptor',
  'Sunburst',
  'Keyhole',
  ...alloys,
] as const;
export type Face = (typeof extraWheels)[number];
export const finishes = ['Polished', 'Brushed', 'Chrome', 'Satin', 'Matte'] as const;
export const sidewalls = [
  'Plain',
  'Pinstripe',
  'Double line',
  'Whitewall',
  'Race lettering',
  'Chequer',
  'Triple band',
  'Rally blocks',
  'Endurance',
  'Orbit',
  'Custom band',
  'Bordered band',
] as const;
export const treads = [
  'Stock',
  'Sport',
  'Rain',
  'Semi slick',
  'Slick',
  'Rally',
  'Gravel',
  'Mud',
  'Zigzag',
  'Asymmetric',
  'Winter',
] as const;
const colour = z.string().regex(/^#[a-f0-9]{6}$/i);
export function tyreText(s: string) {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .slice(0, 12);
}
const lettering = z.string().transform(tyreText);
export const wheelFields = {
  wheelDetail: z.enum(['Original', 'Refined']).catch('Original'),
  tyreLabel: z
    .object({
      top: lettering.catch('BAY 06'),
      bottom: lettering.catch('RACING'),
      rotation: z.number().int().min(-180).max(180).catch(0),
    })
    .catch({ top: 'BAY 06', bottom: 'RACING', rotation: 0 }),
  fixing: z.enum(fixings).catch('Five studs'),
  brakeRotor: z.enum(brakeRotors).catch('Drilled'),
  tyreTread: z.enum(treads).catch('Stock'),
  lip: z
    .object({
      color: colour.catch('#c2c6c9'),
      finish: z.enum(finishes).catch('Polished'),
      depth: z.number().int().min(0).max(100).catch(0),
    })
    .catch(() => ({ color: '#c2c6c9', finish: 'Polished' as const, depth: 0 })),
  spokeFinish: z.enum(finishes).catch('Brushed'),
  sidewall: z.enum(sidewalls).catch('Plain'),
  sidewallColor: colour.catch('#f5f3e8'),
  sidewallBand: z
    .object({
      width: z.number().int().min(5).max(100).catch(50),
      placement: z.number().int().min(0).max(100).catch(50),
      edge: colour.catch('#b7201c'),
    })
    .catch(() => ({ width: 50, placement: 50, edge: '#b7201c' })),
};
const properties = {
  Polished: [0.94, 0.2],
  Brushed: [0.86, 0.28],
  Chrome: [0.985, 0.068],
  Satin: [0.58, 0.435],
  Matte: [0.14, 0.76],
};
function metal(color: string, finish: (typeof finishes)[number]) {
  const [metalness, roughness] = properties[finish];
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export const spokeMaterial = (c: Car) => metal(c.rim, c.spokeFinish);
export const lipMaterial = (c: Car) => metal(c.lip.color, c.lip.finish);

// Wheel drawings and cast faces share the same outlines, in millimetres
// relative to a 100 mm reference radius.
export const faces: Record<Face, { count: number; path: string; cut?: string }> = {
  Twenty: drawing('Twenty'),
  Backsweep: drawing('Backsweep'),
  Parasol: drawing('Parasol'),
  Chisel: drawing('Chisel'),
  Triad: {
    count: 3,
    path: 'M-16 12 Q-19 37 -35 86 Q-10 98 17 92 Q5 63 18 17 Z',
    cut: 'M-13 49 L-22 81 L-15 83 L-7 48 Z',
  },
  Scallop: { count: 8, path: 'M-11 17 Q-27 62 -9 94 L28 89 Q-11 79 8 19 Z' },
  Web: { count: 12, path: 'M-7 18 L-4 51 L-30 88 L-24 90 L0 58 L24 90 L30 88 L4 51 L7 18 Z' },
  Fan: { count: 16, path: 'M-3 21 Q4 64 18 93 L43 83 Q15 64 5 19 Z' },
  'Y forged': {
    count: 5,
    path: 'M-10 15 L-10 50 L-34 87 L-21 92 L0 63 L21 92 L34 87 L10 50 L10 15 Z',
    cut: 'M-3 27 L-3 48 L0 53 L3 48 L3 27 Z',
  },
  'Rally vent': { count: 16, path: 'M-8 57 L-11 84 L11 84 L8 57 Z' },
  Wire: { count: 28, path: 'M-4 20 L-1 18 L34 84 L31 86 Z' },
  Steelie: { count: 8, path: 'M0 55 Q12 55 12 67 Q12 79 0 79 Q-12 79 -12 67 Q-12 55 0 55 Z' },
  Petal: {
    count: 5,
    path: 'M-7 18 Q-38 49 -25 84 Q-19 97 0 93 Q19 97 25 84 Q38 49 7 18 Z',
    cut: 'M0 41 Q-21 66 0 76 Q21 66 0 41 Z',
  },
  Hurricane: { count: 7, path: 'M-7 15 Q-10 47 4 69 L37 87 L62 68 Q12 72 9 15 Z' },
  'Cross lock': {
    count: 4,
    path: 'M-13 14 L-13 58 L-29 86 L-13 93 L0 77 L13 93 L29 86 L13 58 L13 14 Z',
    cut: 'M-5 33 L-5 53 L5 53 L5 33 Z',
  },
  'Aero disc': { count: 5, path: 'M-37 73 Q-8 89 33 78 L36 67 Q4 76 -23 65 Z' },
  'Split V': { count: 9, path: 'M-4 19 L-9 47 L-25 89 L-17 93 L0 48 L17 93 L25 89 L9 47 L4 19 Z' },
  Braid: { count: 13, path: 'M-6 16 Q-15 35 2 55 Q14 72 4 93 L16 93 Q23 71 9 52 Q-4 31 5 18 Z' },
  Monoblock: { count: 12, path: 'M-6 60 Q-12 71 -8 83 Q0 89 8 83 Q12 71 6 60 Z' },
  Chicane: {
    count: 5,
    path: 'M-8 15 L-13 48 L14 69 L4 94 L22 91 L31 63 L5 45 L10 16 Z',
    cut: 'M-4 47 L19 65 L23 62 L0 45 Z',
  },
  Compass: {
    count: 6,
    path: 'M-8 17 L-6 56 L-19 54 L-5 94 L5 94 L19 54 L6 56 L8 17 Z',
    cut: 'M0 59 L-8 63 L0 81 L8 63 Z',
  },
  Halo: {
    count: 6,
    path: 'M-6 18 Q-4 33 -18 51 Q-35 72 -13 92 L13 92 Q35 72 18 51 Q4 33 6 18 Z',
    cut: 'M0 53 Q-16 53 -16 69 Q-16 85 0 85 Q16 85 16 69 Q16 53 0 53 Z',
  },
  Recurve: {
    count: 9,
    path: 'M-4 20 Q-18 42 -1 70 Q9 85 -19 92 L3 94 Q24 86 8 65 Q-9 44 5 20 Z',
  },
  Sickle: {
    count: 10,
    path: 'M-6 18 Q-26 48 -12 93 L13 93 Q-23 72 6 19 Z',
  },
  Rail: {
    count: 8,
    path: 'M-8 19 L-14 93 L-5 94 L-3 43 L3 43 L5 94 L14 93 L8 19 Z',
  },
  Clover: {
    count: 4,
    path: 'M-12 16 L-24 57 Q-38 74 -17 92 L17 92 Q38 74 24 57 L12 16 Z',
    cut: 'M0 36 Q-27 69 -13 80 Q0 91 13 80 Q27 69 0 36 Z',
  },
  Snowflake: {
    count: 8,
    path: 'M-5 18 L-5 49 L-27 89 L-18 92 L-4 66 L-4 94 L4 94 L4 66 L18 92 L27 89 L5 49 L5 18 Z',
  },
  Vortex: {
    count: 6,
    path: 'M-8 18 Q-4 46 -45 82 L-12 93 Q18 50 9 18 Z',
    cut: 'M0 44 Q-5 63 -27 82 L-18 84 Q1 61 5 45 Z',
  },
  Dogleg: {
    count: 3,
    path: 'M-15 13 L-7 62 L35 87 L57 74 L19 48 L14 13 Z',
    cut: 'M-3 30 L0 57 L36 78 L43 73 L10 54 L7 30 Z',
  },
  Orbit: {
    count: 5,
    path: 'M-30 56 Q-43 71 -15 79 Q0 84 15 79 Q43 71 30 56 Q0 66 -30 56 Z',
  },
  // Radiused windows in a dished centre, a forged six with an open rib,
  // and an asymmetric tri-spoke with a cutaway trailing edge.
  Teardrop: {
    count: 7,
    path: 'M-5 36 Q-18 49 -22 66 Q-26 80 -9 81 Q16 81 20 70 Q25 58 7 37 Q1 31 -5 36 Z',
  },
  Sprint: {
    count: 6,
    path: 'M-10 17 Q-8 55 -15 93 L15 93 Q8 55 10 17 Z',
    cut: 'M-3 37 L-5 81 L5 81 L3 37 Z',
  },
  Delta: {
    count: 3,
    path: 'M-17 11 L-30 90 Q-7 98 19 92 L43 81 Q17 54 20 12 Z',
    cut: 'M-5 29 L-14 82 L8 82 L6 47 Z',
  },
  Cathedral: {
    count: 10,
    path: 'M-5 19 L-5 54 Q-5 65 -25 89 L-16 93 Q-6 78 0 76 Q6 78 16 93 L25 89 Q5 65 5 54 L5 19 Z',
  },
  Thunder: {
    count: 5,
    path: 'M-10 17 L-27 58 L-7 58 L-25 91 L-3 94 L21 42 L0 42 L9 17 Z',
  },
  Interceptor: {
    count: 12,
    path: 'M-4 47 Q-13 54 -12 78 Q-11 85 4 83 L15 78 L8 53 Z',
  },
  Sunburst: {
    count: 18,
    path: 'M-3 20 L-3 63 L-8 93 L8 93 L3 63 L3 20 Z',
  },
  Keyhole: {
    count: 5,
    path: 'M-7 32 L-9 48 Q-30 51 -30 64 Q-30 79 0 81 Q30 79 30 64 Q30 51 9 48 L7 32 Z',
  },
  Marquise: {
    count: 7,
    path: 'M0 34 Q-12 57 -20 69 L0 85 L20 69 Q12 57 0 34 Z',
  },
};

export const discFaces = new Set<string>([
  'Monoblock',
  'Aero disc',
  'Steelie',
  'Rally vent',
  'Orbit',
  'Marquise',
  'Teardrop',
  'Keyhole',
  'Interceptor',
]);
