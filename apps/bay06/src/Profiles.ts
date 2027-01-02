import { z } from 'zod';
import type { AeroKey } from './AeroFields';

export const profiles = {
  frontBumper: ['Lower chin', 'Club nose', 'Apex lip'],
  rearBumper: ['Rear valance', 'Corner fins', 'Centre kick'],
  hoodScoop: ['Twin crown', 'Spine rise', 'V channels'],
} as const;
export type ProfileSlot = keyof typeof profiles;
export const slots = Object.keys(profiles) as ProfileSlot[];
export const canShape = (model: string, part: AeroKey): part is ProfileSlot =>
  model === 'bmw1m' && Object.hasOwn(profiles, part);
function form(labels: readonly [string, ...string[]]) {
  return z
    .object({
      name: z.enum(['', ...labels]).catch(''),
      amount: z.number().int().min(0).max(100).catch(100),
    })
    .catch({ name: '', amount: 100 });
}
export const untouched = {
  frontBumper: { name: '', amount: 100 },
  rearBumper: { name: '', amount: 100 },
  hoodScoop: { name: '', amount: 100 },
};
export const profileFields = {
  forms: z
    .object({
      frontBumper: form(profiles.frontBumper),
      rearBumper: form(profiles.rearBumper),
      hoodScoop: form(profiles.hoodScoop),
    })
    .catch(untouched),
};
