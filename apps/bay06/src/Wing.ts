import * as T from 'three';
import type { Car } from './model';
import { formulaSeats } from './FormulaSeats';
import { extraWings, hasUprights } from './WingStyles';
import { raceWingSpacing } from './WingBacking';
import { hasRaceMast } from './RaceWingMast';

// The outboard section starts at each support. Sweep, taper and tip rise
// remain anchored there when the player changes the span or the uprights.
type Profile = (typeof extraWings)[number];
type Section = { chord: number; sweep: number; rise: number };
const profiles: Record<Profile, (t: number) => Section> = {
  Arrow: (t) => ({ chord: 0.88 - 0.28 * t, sweep: -0.15 * t, rise: 0.024 * t }),
  Crescent: (t) => ({ chord: 1.04 - 0.39 * t ** 2, sweep: 0.15 * t ** 2, rise: 0.012 * t }),
  Gull: (t) => ({ chord: 0.81 + 0.22 * t, sweep: -0.042 * t, rise: 0.091 * Math.sin(2.77 * t) }),
  Delta: (t) => ({ chord: 1.44 - 1.07 * t, sweep: 0.128 * t, rise: 0.035 * t ** 2 }),
  Manta: (t) => ({
    chord: 1.22 - 0.68 * Math.sin(t * Math.PI),
    sweep: -0.035 * Math.sin(t * Math.PI),
    rise: 0.053 * t ** 2,
  }),
  Winglet: (t) => ({ chord: 0.91 - 0.23 * t ** 3, sweep: 0.08 * t ** 4, rise: 0.13 * t ** 7 }),
};
export function wingProfile(style: Car['wing']) {
  return Object.hasOwn(profiles, style) ? profiles[style as Profile] : undefined;
}

export function shapeBlade(
  geometry: T.BufferGeometry,
  profile: (t: number) => Section,
  feet: number,
  half: number,
  pitch: number,
) {
  const points = geometry.attributes.position;
  const cos = Math.cos(pitch),
    sin = Math.sin(pitch);
  for (let i = 0; i < points.count; i++) {
    const outboard = (Math.abs(points.getZ(i)) - feet) / (half - feet);
    const { chord, sweep, rise } = profile(T.MathUtils.clamp(outboard, 0, 1));
    points.setXY(
      i,
      points.getX(i) * chord + cos * sweep + sin * rise,
      points.getY(i) - sin * sweep + cos * rise,
    );
  }
  geometry.computeVertexNormals();
}

// A fine 2x2 twill in model space with filtered mip levels for distant views.
function carbonWeave() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const warp = (Math.floor(x / 8) + Math.floor(y / 8)) % 4 < 2;
      const strand = (warp ? x : y) % 8;
      const light =
        26 + (warp ? 33 : 14) * Math.sin(((strand + 0.5) * Math.PI) / 8) + (strand % 2) * 4;
      pixels.set([light - 2, light, light + 4, 255], 4 * (x + y * 32));
    }
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function wingMaterial(c: Car) {
  switch (c.wingOptions.finish) {
    case 'Original':
      if (formulaSeats[c.model]?.accents)
        return new T.MeshPhysicalMaterial({
          color: c.Boot || c.paint,
          metalness: 0.49,
          roughness: 0.27,
          clearcoat: 1,
          clearcoatRoughness: 0.11,
        });
      return undefined;
    case 'Polished alloy':
      return new T.MeshStandardMaterial({ color: '#cad2de', metalness: 0.95, roughness: 0.16 });
    case 'Carbon fibre':
      return new T.MeshPhysicalMaterial({
        map: carbonWeave(),
        metalness: 0.35,
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.16,
      });
    case 'Body paint':
      return new T.MeshPhysicalMaterial({
        color: c.paint,
        metalness: 0.49,
        roughness: 0.27,
        clearcoat: 1,
        clearcoatRoughness: 0.11,
      });
  }
}

export function mapWeave(geometry: T.BufferGeometry) {
  const { position: p, uv } = geometry.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    uv.setXY(i, (x + y * 0.44 - z) * 30, (x - y * 0.76 + z) * 30);
  }
}

const originalSpacing: Partial<Record<string, number>> = {
  alpia110classic: 0.29,
  bmw320igranturismo: 0.38,
  fia126p: 0.21,
  'mazrx-7imsagto': 0.33,
  ulster31: 0.12,
};

export function wingFoot(c: Car, width: number, span: number) {
  const mount = hasUprights(c.wing) ? c.wingOptions.mount : 'Original';
  const ratio = { Original: 0.28, Fork: 0.235, Pedestal: 0.34, 'Centre pair': 0.098 }[mount];
  const fixed = raceWingSpacing(c.model);
  if (fixed !== undefined && hasUprights(c.wing)) return fixed;
  if (hasRaceMast(c.model) && hasUprights(c.wing)) {
    return { Original: 0.14, Fork: 0.115, Pedestal: 0.17, 'Centre pair': 0.078 }[mount];
  }
  // Original uprights on narrow engine covers, a short roof or a rear
  // mounting panel. Keep the span independent of the two shoe centres.
  if (mount === 'Original' && hasUprights(c.wing)) {
    const max = originalSpacing[c.model];
    if (max !== undefined) return Math.min(span * ratio, max);
  }
  // The Ulster narrows to a central tail between the separate mudguards.
  // The Auburn's rear deck ends in a point between the mudguards.
  if (c.model === 'aub851') return Math.min(0.152, span * ratio);
  if (c.model === 'ulster31' && mount === 'Fork') return Math.min(0.282, span * ratio);
  // The Probe's first painted shoulder under the fork is 390 mm out.
  if (c.model === 'dmiprobe' && mount === 'Fork')
    return Math.min(span * 0.32, Math.max(0.39, span * ratio), width * 0.248);
  if (c.model === 'lola05study') return Math.min(span * ratio, 0.435);
  if (c.model === 'astonamr23' && hasUprights(c.wing)) {
    // The blade spans the rear tyres. The support bolts stay on the
    // narrow central structure, independent of changes to blade span.
    return { Original: 0.165, Fork: 0.18, Pedestal: 0.14, 'Centre pair': 0.13 }[mount];
  }
  return Math.min(span * ratio, width * Math.min(ratio + 0.013, 0.32));
}

// Alternate feet share the stock bolt pattern and end at the pitched
// blade's centre line. The two tines of the fork meet it at different heights.
export function customMount(c: Car, x: number, height: number, pitch: number) {
  const type = c.wingOptions.mount;
  if (type === 'Original') return;
  const shape = new T.Shape();
  const at = (dx: number) => height + dx * Math.tan(pitch);
  if (type === 'Fork') {
    shape.moveTo(-0.042, 0);
    shape.lineTo(x - 0.082, at(-0.082));
    shape.lineTo(x - 0.052, at(-0.052));
    shape.lineTo(x * 0.25, height * 0.32);
    shape.lineTo(x + 0.046, at(0.046));
    shape.lineTo(x + 0.073, at(0.073));
    shape.lineTo(0.041, 0);
  } else if (type === 'Pedestal') {
    shape.moveTo(-0.065, -0.008);
    shape.quadraticCurveTo(x - 0.019, height * 0.57, x - 0.079, at(-0.079));
    shape.lineTo(x + 0.077, at(0.077));
    shape.quadraticCurveTo(x + 0.01, height * 0.41, 0.068, -0.008);
  } else {
    shape.moveTo(-0.041, -0.005);
    shape.lineTo(x - 0.019, at(-0.019));
    shape.lineTo(x + 0.063, at(0.063));
    shape.lineTo(0.007, -0.005);
  }
  shape.closePath();
  return { shape, depth: type === 'Pedestal' ? 0.088 : type === 'Fork' ? 0.026 : 0.041 };
}
