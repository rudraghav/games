import specs from './derivatives.json';
import type { Car, Vehicle } from './model';

// The stable ID of an engine row travels alongside its compatible donor.
// An edited or stale build must never load that row on a different shell.
export type Spec = {
  id: string;
  base: string;
  make: string;
  model: string;
  generation: string;
  year: number;
  engine: string;
  power: number;
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  drive: string;
  fuel: string;
};
export const variants: Spec[] = specs;
const index = new Map(variants.map((s) => [s.id, s]));
export function specOf(body: { model?: unknown; spec?: unknown }) {
  const spec = typeof body.spec === 'string' ? index.get(body.spec) : undefined;
  return spec && spec.base === body.model ? spec : undefined;
}
export const specById = (id: string) => index.get(id);
export const entryId = (c: Car) => c.spec ?? c.model;

// Use bounded dimension ratios so a suspect measurement never collapses a
// donor. Axle distance and total length independently constrain the fit.
export function sizeFor(v: Vehicle, s: Spec, wheelbase: number) {
  const ratios = (mm: number, m: number) => (mm && m ? mm / (m * 1000) : 0);
  const bound = (n: number) => Math.min(1.1, Math.max(0.9, n));
  const length = ratios(s.length, v.length),
    axle = ratios(s.wheelbase, wheelbase);
  const x = bound(length && axle ? 0.55 * length + 0.45 * axle : length || axle || 1);
  const axis = (ratio: number) => Math.min(x * 1.045, Math.max(x * 0.955, bound(ratio || x)));
  return { x, y: axis(ratios(s.height, v.height)), z: axis(ratios(s.width, v.width)) };
}

// These are garage presets, not claims about an OEM wheel or paint code.
// Deterministic options can still be changed independently after selection.
export function estimatedSetup(s: Spec, v: Vehicle): Partial<Car> {
  const hp = s.power;
  const awd = s.drive === 'AWD';
  const utility = ['SUV', 'Truck', 'Van'].includes(v.type);
  const old = s.year < 1990;
  const sport = hp >= 240 || v.type === 'Sports' || v.type === 'Supercar';
  const electric = /^electric/i.test(s.fuel);
  const diesel = /diesel/i.test(s.fuel);
  const automatic = /\b(?:\d*AT|CVT|DSG|DCT|auto)\b/i.test(s.engine);
  const wheel: Car['wheel'] = old
    ? sport
      ? 'Mesh'
      : 'Wire'
    : electric
      ? 'Aero disc'
      : utility
        ? awd
          ? 'Cross lock'
          : 'Monoblock'
        : hp >= 440
          ? 'Y forged'
          : sport
            ? awd
              ? 'Split six'
              : automatic
                ? 'Split V'
                : 'Track'
            : diesel
              ? automatic
                ? 'Turbine'
                : 'Monoblock'
              : hp < 95
                ? 'Steelie'
                : awd
                  ? 'Web'
                  : automatic
                    ? 'Petal'
                    : 'Five star';
  const size = Math.min(
    106,
    Math.max(80, Math.round(84 + Math.sqrt(hp) * 0.88) - (utility ? 6 : 0) - (old ? 5 : 0)),
  );
  // Higher torque packages get a wider contact patch. Contrast the polished
  // lips of automatic trims with the dark barrels on manual sport packages.
  const width = Math.max(
    -10,
    Math.min(17, Math.round((hp - 145) / 27) + (awd ? 3 : 0) + (diesel ? 2 : 0)),
  );
  const polished = automatic || old;
  return {
    model: s.base,
    spec: s.id,
    wheel,
    rimSize: size,
    tyreWidth: width,
    lip: {
      finish: polished ? 'Polished' : 'Satin',
      color: polished ? '#c9c8c5' : sport ? '#484951' : '#86929b',
      depth: 0,
    },
    offset: Math.min(6, Math.max(-5, Math.round(width / 2) || 0)),
    tint: old ? 30 : utility ? 59 : sport ? 51 : 44,
    tyreTread: utility && awd ? 'Gravel' : sport ? 'Sport' : 'Rain',
    ride: utility && awd ? 12 : sport ? -14 : 0,
    caliper: hp >= 400 ? '#b8231c' : sport ? '#34373c' : '#67686b',
    rim: old ? '#c9bbb0' : sport ? '#555960' : diesel ? '#93989f' : '#bac0c9',
    spokeFinish: old ? 'Chrome' : sport ? 'Satin' : 'Brushed',
    exhaustStyle: electric
      ? 'Stock'
      : hp >= 400
        ? 'Quad'
        : sport
          ? 'Dual'
          : diesel
            ? 'Oval'
            : 'Single',
    finish: old ? 'Gloss' : electric ? 'Pearl' : 'Metallic',
  };
}
