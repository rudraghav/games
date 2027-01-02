import { z } from 'zod';
import rails from './bedRails.json';

// Coordinates are in the level, closed vehicle's metre frame. The two
// support lines run along the tops of the rails, not the outer bed walls.
export type Bed = {
  front: number;
  back: number;
  side: number;
  pad?: number;
  wedge?: { drop: number; slope: number };
  yFront: number;
  yBack: number;
  floor: number;
  gate?: { x: number; y: number; width: number; floorSlope: number; panels: string[] };
};

export const ranger = (id: string) => id === 'rangerxp' || id === 'rangerev';
const truckBeds: Record<string, Bed> = {
  ...rails,
  che3100: {
    ...rails.che3100,
    gate: {
      x: 2.306,
      y: 0.564,
      width: 1.194,
      floorSlope: 0,
      panels: ['body_boot', 'body_boot_inner', 'chrome_gate'],
    },
  },
  c10step66: {
    ...rails.c10step66,
    gate: {
      x: 2.3,
      y: 0.684,
      width: 1.37,
      floorSlope: 0.024,
      panels: ['body_boot', 'body_boot_inner'],
    },
  },
  carry19: {
    ...rails.carry19,
    gate: {
      x: 2.072,
      y: 0.738,
      width: 1.684,
      floorSlope: 0,
      panels: ['body_boot', 'body_boot_inner'],
    },
  },
  rangerxp: {
    ...rails.rangerxp,
    gate: {
      x: 1.389375,
      y: rails.rangerxp.floor,
      width: 1.508,
      floorSlope: 0,
      panels: ['body_boot', 'body_boot_inner'],
    },
  },
  rangerev: {
    ...rails.rangerev,
    gate: {
      x: 1.267465,
      y: rails.rangerev.floor,
      width: 1.186,
      floorSlope: 0,
      panels: ['body_boot', 'body_boot_inner'],
    },
  },
};
export const truckBed = (id: string): Bed | undefined =>
  Object.hasOwn(truckBeds, id) ? truckBeds[id] : undefined;
// Only these two pickups have the custom bumper profiles in PickupFit.
// Separate that capability from a working tailgate and bed hardware.
export const pickup = (id: string) => id === 'ram150018' || id === 'chesilverado14';
export const bedCovers = [
  'Open',
  'Roll top',
  'Tri-fold',
  'Hard shell',
  'Canvas',
  'Ribbed',
] as const;
export const bedRacks = ['None', 'Sport bar', 'Chase rack', 'Ladder rack', 'Overland'] as const;
export const rackLights = ['Off', 'Four spots', 'LED strip', 'Amber'] as const;
export const bedLoads = ['Empty', 'Tool chest', 'Twin boxes', 'Spare tyre'] as const;
const color = z.string().regex(/^#[\da-f]{6}$/i);
export const guards = [
  'None',
  'Recovery eyes',
  'Nudge bar',
  'Bull bar',
  'Baja hoop',
  'Winch cradle',
] as const;
export const guardSurfaces = ['Powder coat', 'Brushed steel', 'Chrome', 'Body paint'] as const;
export const guardLights = ['Off', 'White pods', 'Amber pods', 'White strip'] as const;
const guard = z.object({
  style: z.enum(guards).catch('None'),
  finish: z.enum(guardSurfaces).catch('Powder coat'),
  light: z.enum(guardLights).catch('Off'),
  paint: color.catch('#242830'),
});
export const defaultGuard = guard.parse({});
export const guardField = guard.catch(() => ({ ...defaultGuard }));
export const bedFields = {
  bedLiner: z.enum(['Body paint', 'Rubber', 'Spray-on', 'Alloy']).catch('Body paint'),
  linerPaint: color.catch('#292a30'),
  bedCover: z.enum(bedCovers).catch('Open'),
  coverPaint: color.catch('#292c32'),
  coverSlide: z.number().min(0).max(100).catch(0),
  coverFold: z.number().int().min(0).max(2).catch(0),
  bedRack: z.enum(bedRacks).catch('None'),
  rackPaint: color.catch('#34373a'),
  rackLift: z.number().min(-12).max(20).catch(0),
  rackLight: z.enum(rackLights).catch('Off'),
  bedLoad: z.enum(bedLoads).catch('Empty'),
};
export function railHeight(b: Bed, x: number) {
  return b.yFront + ((b.yBack - b.yFront) * (x - b.front)) / (b.back - b.front);
}

export function bedView(b: Bed, aspect: number) {
  // Frame the furthest point of the horizontal gate and the front roof
  // lamps together. Match the stage's horizontal field of view on phones.
  const right = b.gate ? b.gate.x + b.yBack - b.gate.y + 0.03 : b.back + 0.09;
  const tx = (b.front + right) / 2;
  const ty = (b.yFront + b.yBack) / 2 + (b.gate ? -0.038 : 0.065);
  const tanY = (Math.tan(Math.PI / 12) * 1.4) / Math.min(1.84, Math.max(0.72, aspect));
  const tanX = tanY * aspect;
  const az = 0.679,
    el = 0.553;
  const sin = Math.sin,
    cos = Math.cos;
  let dist = 0;
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [b.front, b.yFront + 0.91],
      [b.front, b.yFront],
      [b.back, b.yBack + 0.85],
      [right, b.gate ? b.gate.y - 0.12 : b.yBack - 0.1],
    ]) {
      const z = side * (b.side + 0.03);
      const along = (x - tx) * cos(az) + z * sin(az);
      const across = (x - tx) * sin(az) - z * cos(az);
      const up = (y - ty) * cos(el) - along * sin(el);
      const depth = (y - ty) * sin(el) + along * cos(el);
      dist = Math.max(dist, depth + 1.12 * Math.max(Math.abs(up) / tanY, Math.abs(across) / tanX));
    }
  }
  const eye: [number, number, number] = [
    tx + dist * cos(az) * cos(el),
    ty + dist * sin(el),
    dist * sin(az) * cos(el),
  ];
  const target: [number, number, number] = [tx, ty, 0];
  return [eye, target] as const;
}
