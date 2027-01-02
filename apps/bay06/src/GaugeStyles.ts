import { z } from 'zod';

export const gaugeFaces = [
  'Touring',
  'Heritage',
  'Rally',
  'Dual scale',
  'Orbit',
  'Shift lights',
  'Bar graph',
  'Ribbon',
  'Drum',
  'Seven segment',
] as const;

export const defaultGauge = {
  style: 'Touring',
  needle: '#ff7038',
  marks: '#edf3fa',
  face: '#121820',
} as const;
const colour = z.string().regex(/^#[a-f0-9]{6}$/i);
const gauge = z.object({
  style: z.enum(gaugeFaces).catch(defaultGauge.style),
  needle: colour.catch(defaultGauge.needle),
  marks: colour.catch(defaultGauge.marks),
  face: colour.catch(defaultGauge.face),
});

export type Gauge = z.infer<typeof gauge>;
export const gaugeFields = { gauge: gauge.catch(defaultGauge) };
