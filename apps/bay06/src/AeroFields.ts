import { z } from 'zod';
const bumpers = [
  'Stock',
  'Street',
  'Circuit',
  'Rally',
  'Touring',
  'Sprint',
  'GT',
  'Drift',
  'Heritage',
] as const;
const scoops = [
  'Stock',
  'Ram',
  'Twin',
  'Louvres',
  'NACA',
  'Triple',
  'Shaker',
  'Slotted',
  'Competition',
  'Spine',
  'Staggered',
] as const;
export const aeroOptions = {
  frontBumper: bumpers,
  rearBumper: bumpers,
  skirtStyle: [
    'Stock',
    'Blade',
    'Step',
    'Vented',
    'Fluted',
    'Touring',
    'Ducts',
    'Canard',
    'Rail',
    'Gills',
    'Club',
    'Riveted',
    'Tunnel',
  ],
  grilleStyle: [
    'Stock',
    'Slats',
    'Mesh',
    'Vertical',
    'Honeycomb',
    'Crossbar',
    'Intercooler',
    'Split',
    'Vane',
    'Billet',
    'Eggcrate',
    'Chevron',
    'Cascade',
    'Twin ports',
    'Portholes',
    'Fangs',
    'Scales',
    'Turbines',
  ],
  exhaustStyle: ['Stock', 'Single', 'Dual', 'Quad', 'Centre', 'Triple', 'Stacked', 'Hex', 'Oval'],
  widebody: [
    'Stock',
    'Smooth',
    'Riveted',
    'Box',
    'Touring',
    'Rally',
    'Tucked',
    'Twin lip',
    'Louvred',
  ],
  hoodScoop: [
    ...scoops,
    'Cowl',
    'Power dome',
    'Twin ridge',
    'Trident',
    'Arrowhead',
    'Extractor',
    'Biplane',
  ],
  roofScoop: scoops,
} as const;
export type AeroKey = keyof typeof aeroOptions;
// Change the free edge and retain the measured mounting seam. Units are
// millimetres on bumper and sill extensions, percentages on the other slots.
export const shapeControls = {
  frontBumper: ['Chin extension', 0, 80, 0, ' mm'],
  rearBumper: ['Valance extension', 0, 55, 0, ' mm'],
  skirtStyle: ['Sill flare', 0, 55, 0, ' mm'],
  grilleStyle: ['Grille relief', 40, 160, 100, '%'],
  widebody: ['Arch band width', 80, 125, 100, '%'],
  exhaustStyle: ['Tip diameter', 70, 115, 100, '%'],
  hoodScoop: ['Bonnet rise', 60, 150, 100, '%'],
  roofScoop: ['Intake rise', 60, 150, 100, '%'],
} as const satisfies Record<AeroKey, readonly [string, number, number, number, string]>;
const dim = (slot: AeroKey) => {
  const [, min, max, base] = shapeControls[slot];
  return z.number().int().min(min).max(max).catch(base);
};
const shaping = z.object({
  frontBumper: dim('frontBumper'),
  rearBumper: dim('rearBumper'),
  grilleStyle: dim('grilleStyle'),
  skirtStyle: dim('skirtStyle'),
  exhaustStyle: dim('exhaustStyle'),
  widebody: dim('widebody'),
  hoodScoop: dim('hoodScoop'),
  roofScoop: dim('roofScoop'),
});
export const defaults = shaping.parse({});
export const intakeScreens = ['Vertical', 'Open', 'Blades', 'Diamond mesh'] as const;
export const intakeSize = { min: 65, max: 125, base: 100 };
const extent = z.number().int().min(intakeSize.min).max(intakeSize.max).catch(intakeSize.base);
const intake = z.object({
  width: extent,
  length: extent,
  screen: z.enum(intakeScreens).catch('Vertical'),
});
const stockIntake = intake.parse({});
export const grilleFinishes = [
  'Original',
  'Black chrome',
  'Chrome',
  'Brushed steel',
  'Bronze',
  'Body colour',
  'Painted',
] as const;
export const pitchRange = { min: 32, max: 88 };
export const gaugeRange = { min: 2, max: 7 };
const grille = z.object({
  pitch: z.number().int().min(pitchRange.min).max(pitchRange.max).catch(48),
  gauge: z.number().int().min(gaugeRange.min).max(gaugeRange.max).catch(4),
  finish: z.enum(grilleFinishes).catch('Original'),
  colour: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .catch('#715240'),
});
const intakes = z.object({
  grille: grille.catch(grille.parse({})),
  hoodScoop: intake.catch(stockIntake),
  roofScoop: intake.catch(stockIntake),
});
export const stockIntakes = intakes.parse({});
export const aeroFields = {
  intakes: intakes.catch(stockIntakes),
  shaping: shaping.catch(defaults),
  frontBumper: z.enum(aeroOptions.frontBumper).catch('Stock'),
  rearBumper: z.enum(aeroOptions.rearBumper).catch('Stock'),
  skirtStyle: z.enum(aeroOptions.skirtStyle).catch('Stock'),
  grilleStyle: z.enum(aeroOptions.grilleStyle).catch('Stock'),
  exhaustStyle: z.enum(aeroOptions.exhaustStyle).catch('Stock'),
  widebody: z.enum(aeroOptions.widebody).catch('Stock'),
  hoodScoop: z.enum(aeroOptions.hoodScoop).catch('Stock'),
  roofSide: z.enum(['Centre', 'Left', 'Right']).catch('Centre'),
  roofScoop: z.enum(aeroOptions.roofScoop).catch('Stock'),
};
