import { z } from 'zod';
import bars from './surveyedBars.json';
import survey from './surveyedHardware.json';

// Only explicitly reviewed, baked vehicle-space meshes appear here.
// Both lamp and plate islands use the same topology guard as factory wings.
const seat = z.tuple([z.number(), z.number(), z.number().positive(), z.number()]);
const ranges = z
  .array(z.number().int().nonnegative())
  .min(2)
  .refine((v) => v.length % 2 === 0 && v.every((x, i) => i === 0 || x > v[i - 1]));
const count = z.number().int().positive();
const partition = z.tuple([
  z.string(),
  count,
  count,
  z.number().int().nonnegative(),
  z.record(z.string(), ranges),
]);
const profile = z
  .object({
    plates: z
      .object({
        names: z.tuple([z.array(z.string()), z.array(z.string())]),
        seats: z.tuple([seat.nullable(), seat.nullable()]),
        cuts: z.array(partition),
      })
      .optional(),
    lenses: z.record(z.string(), z.array(seat).min(1).max(3)).optional(),
    reverse: count.optional(),
    reverseSplit: partition.optional(),
    corner: count.optional(),
    fog: partition.optional(),
  })
  .strict();
export type HardwareProfile = z.infer<typeof profile>;
const records = z.record(z.string(), profile).parse(survey);
export function surveyedHardware(id: string): HardwareProfile | undefined {
  return Object.hasOwn(records, id) ? records[id] : undefined;
}

// Both bar assemblies must be present and each cut spans its full index.
const whole = z
  .tuple([z.string(), count, count, z.number().int().nonnegative(), z.tuple([z.literal(0), count])])
  .refine((row) => row[2] === row[4][1]);
const assembly = z.array(whole).min(1);
const barRecords = z.record(z.string(), z.tuple([assembly, assembly])).parse(bars);
export function surveyedBars(id: string) {
  return Object.hasOwn(barRecords, id) ? barRecords[id] : undefined;
}
