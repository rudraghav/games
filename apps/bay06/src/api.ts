import { z } from 'zod';
import type { components } from './wire';

type Schema = components['schemas'];
export type Player = Pick<Schema['Player'], 'id' | 'name'>;
export type Design = Schema['Design'];
export type Save = Schema['Save'];

const message = z.strictObject({
  type: z.literal('bay06:player'),
  id: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\x00-\x1f\x7f]+$/),
});

export function playerFromParent(
  event: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  parent: Window,
  origin: string,
): Player | null {
  if (event.source !== parent || event.origin !== origin || origin === 'null') return null;
  const parsed = message.safeParse(event.data);
  if (!parsed.success) return null;
  const { id, name } = parsed.data;
  return { id, name };
}
