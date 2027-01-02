import { z } from 'zod';

export const panes = ['Windscreen', 'Rear glass', 'Left windows', 'Right windows'] as const;
export type Pane = (typeof panes)[number];
export const regions = ['front', 'rear', 'left', 'right'] as const;
export type Region = (typeof regions)[number];
export const regionOf = (label: Pane) => regions[panes.indexOf(label)];
export const pane = (surface: string): surface is Pane => panes.some((p) => p === surface);

export const films = ['Dyed', 'Mirror', 'Iridescent', 'Gradient'] as const;
export const surrounds = [
  'Rubber',
  'Polished',
  'Satin alloy',
  'Body colour',
  'Trim colour',
  'Delete',
] as const;
const surround = z.enum(surrounds).optional().catch(undefined);
const colour = z.string().regex(/^#[\da-f]{6}$/i);
const film = z.enum(films);
const darkness = z.number().min(0).max(98);
const override = z
  .object({
    colour: colour.optional().catch(undefined),
    tint: darkness.optional().catch(undefined),
    film: film.optional().catch(undefined),
    surround,
  })
  .optional()
  .catch(undefined);

export const glassFields = z.object({
  surround,
  colour: colour.catch('#162330'),
  film: film.catch('Dyed'),
  front: override,
  rear: override,
  left: override,
  right: override,
  band: z.number().min(0).max(45).catch(0),
  stripe: colour.catch('#0d192c'),
  fade: z.boolean().catch(true),
  frit: z.boolean().catch(true),
  heater: z.boolean().catch(false),
});
export const factoryGlass = () => glassFields.parse({});
export type Glass = z.infer<typeof glassFields>;
export function windowSurround(glass: Glass, key?: Region) {
  return (key && glass[key]?.surround) ?? glass.surround ?? 'Delete';
}
export type Coating = { colour: string; tint: number; film: (typeof films)[number] };

export function coating({ glass, tint }: { glass: Glass; tint: number }, key?: Region): Coating {
  const layer = key ? glass[key] : undefined;
  return {
    colour: layer?.colour ?? glass.colour,
    tint: layer?.tint ?? tint,
    film: layer?.film ?? glass.film,
  };
}
