import { z } from 'zod';

export const extraWings = ['Arrow', 'Crescent', 'Gull', 'Delta', 'Manta', 'Winglet'] as const;
export const mounts = ['Original', 'Fork', 'Pedestal', 'Centre pair'] as const;
export const wingFinishes = ['Original', 'Body paint', 'Carbon fibre', 'Polished alloy'] as const;

export const hasUprights = (style: string) =>
  !['Stock', 'Delete', 'Ducktail', 'Whale tail', 'Gurney'].includes(style);

const options = z.object({
  mount: z.enum(mounts).catch('Original'),
  finish: z.enum(wingFinishes).catch('Original'),
});

export const wingFields = { wingOptions: options.catch({ mount: 'Original', finish: 'Original' }) };
