import { z } from 'zod';

export const patterns = ['Dipped', 'High beam', 'Wide fog', 'Touring', 'Pencil', 'Rally'] as const;
export const shoulders = ['Left', 'Right'] as const;
const field = (min: number, max: number, n: number) => z.number().min(min).max(max).catch(n);

export const lighting = z.object({
  pattern: z.enum(patterns).catch('Dipped'),
  shoulder: z.enum(shoulders).catch('Right'),
  power: field(20, 180, 100),
  elevation: field(-8, 4, -1),
  spread: field(55, 145, 100),
  under: z.boolean().catch(false),
  neon: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .catch('#28bdff'),
});
export type Lighting = z.infer<typeof lighting>;
export const defaultLighting = () => lighting.parse({});
