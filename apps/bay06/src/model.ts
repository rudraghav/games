import { z } from 'zod';
import { recoveredGlass } from './RecoveredGlass';
import { lighting, defaultLighting } from './BeamFields';
import { bedFields, guardField, pickup, ranger, truckBed } from './TruckSpecs';
import { formulaSeats } from './FormulaSeats';
import { defaultRoom, type RoomSpec } from './room';

import { profileFields, untouched, slots } from './Profiles';
import { gaugeFields } from './GaugeStyles';
import { extraWings, wingFields } from './WingStyles';
import { decalTypes } from './DecalArt';
import { wheelFields, extraWheels } from './WheelStyles';
import { linings } from './ArchLiner';
import { aeroFields } from './AeroFields';
import { opticsFields } from './Optics';
import { specOf, specById, estimatedSetup, entryId } from './specs';
import fleet from './FleetDimensions';
import { factoryGlass, glassFields, panes } from './WindowFields';
import { hasSurrounds } from './ReplacementGlass';
import { bodySurfaces, surfaceOptions } from './Surface';

const original = [
  {
    id: 'r34',
    make: 'Nissan',
    name: 'Skyline GT-R',
    edition: 'R34 V-Spec II',
    year: 2002,
    type: 'Sports',
    country: 'Japan',
    color: '#1658c9',
    length: 4.6,
    height: 1.34,
    width: 1.76,
    waist: 0.94,
    arch: 0.345,
    deck: 0.98,
    open: true,
  },
  {
    id: 'fuelprius',
    make: 'Toyota',
    name: 'Prius',
    edition: 'XW50 · Hybrid',
    year: 2016,
    type: 'Hatchback',
    country: 'Japan',
    color: '#1b6895',
    length: 4.644,
    height: 1.543,
    width: 1.87,
    waist: 0.985,
    arch: 0.31,
    deck: 1.176,
    open: false,
  },
  {
    id: 'scsmart16',
    make: 'Smart',
    name: 'Fortwo',
    edition: 'Coupé · 453',
    year: 2016,
    type: 'Hatchback',
    country: 'Germany',
    color: '#ce3631',
    length: 2.743,
    height: 1.553,
    width: 1.67,
    waist: 1.034,
    arch: 0.298,
    deck: 1.436,
    open: false,
  },
  {
    id: 'scgto67',
    make: 'Pontiac',
    name: 'GTO',
    edition: 'Hardtop',
    year: 1967,
    type: 'Muscle',
    country: 'USA',
    color: '#a72821',
    length: 5.248,
    height: 1.364,
    width: 1.897,
    waist: 0.918,
    arch: 0.332,
    deck: 0.929,
    open: false,
  },
  {
    id: 'mustang',
    make: 'Ford',
    name: 'Mustang',
    edition: 'Fastback',
    year: 1967,
    type: 'Muscle',
    country: 'USA',
    color: '#315c48',
    length: 4.66,
    height: 1.36,
    width: 1.87,
    waist: 0.976,
    arch: 0.325,
    deck: 1.05,
    open: true,
  },
  {
    id: '458',
    make: 'Ferrari',
    name: '458 Spider',
    edition: 'V8',
    year: 2011,
    type: 'Supercar',
    country: 'Italy',
    color: '#d01c13',
    length: 4.52,
    height: 1.24,
    width: 1.94,
    waist: 0.82,
    arch: 0.358,
    deck: 0.9,
    open: true,
  },
  {
    id: 'quattro',
    make: 'Audi',
    name: 'Quattro',
    edition: 'Rally · Group B',
    year: 1985,
    type: 'Rally',
    country: 'Germany',
    color: '#eae7da',
    length: 4.52,
    height: 1.361,
    width: 1.85,
    waist: 0.94,
    arch: 0.32,
    deck: 1.08,
    open: false,
  },
  {
    id: 'swift',
    make: 'Suzuki',
    name: 'Swift',
    edition: 'Five-door',
    year: 2022,
    type: 'Hatchback',
    country: 'Japan',
    color: '#fbb419',
    length: 3.84,
    height: 1.624,
    width: 1.76,
    waist: 1.12,
    arch: 0.327,
    deck: 1.5,
    open: false,
  },
  {
    id: 'supra',
    make: 'Toyota',
    name: 'Supra',
    edition: 'A80 · Modified',
    year: 1993,
    type: 'Sports',
    country: 'Japan',
    color: '#e3e2dc',
    length: 4.52,
    height: 1.34,
    width: 1.8,
    waist: 0.93,
    arch: 0.328,
    deck: 0.98,
    open: false,
  },
  {
    id: 'defender',
    make: 'Land Rover',
    name: 'Defender',
    edition: '110 · Expedition',
    year: 1991,
    type: 'SUV',
    country: 'UK',
    color: '#a48f69',
    length: 4.75,
    height: 2.408,
    width: 1.93,
    waist: 1.33,
    arch: 0.402,
    deck: 1.92,
    open: true,
  },
  {
    id: 'cobra',
    make: 'Shelby',
    name: 'Cobra',
    edition: '427',
    year: 1965,
    type: 'Roadster',
    country: 'USA',
    color: '#238c8b',
    length: 3.96,
    height: 1.277,
    width: 1.76,
    waist: 0.81,
    arch: 0.319,
    deck: 0.86,
    open: true,
  },
  {
    id: '280z',
    make: 'Datsun',
    name: '280Z',
    edition: 'S30',
    year: 1975,
    type: 'Classic',
    country: 'Japan',
    color: '#df6d18',
    length: 4.42,
    height: 1.26,
    width: 1.86,
    waist: 0.83,
    arch: 0.33,
    deck: 0.88,
    open: false,
  },
];
export type Vehicle = (typeof original)[number] & { artwork?: boolean; glass?: boolean };
export const cars: Vehicle[] = [
  ...original,
  ...fleet.map((car) =>
    recoveredGlass(car.id) || car.id === 'nissskyliner32gt-r' ? { ...car, glass: true } : car,
  ),
];
const byId = new Map(cars.map((c) => [c.id, c]));
export const carById = (id: string) => byId.get(id) ?? cars[0];
export const colors = [
  '#f5f4ed',
  '#bcbfca',
  '#525862',
  '#171b24',
  '#ab122a',
  '#ed3926',
  '#fd7335',
  '#f9bd27',
  '#cbc090',
  '#a77943',
  '#45895d',
  '#0b897c',
  '#7dc7dc',
  '#1658c9',
  '#1d265e',
  '#794caa',
  '#d15890',
  '#683930',
];
export const panels = ['Body', 'Bonnet', 'Roof', 'Doors', 'Bumpers', 'Mirrors', 'Boot'] as const;
export type Panel = (typeof panels)[number];
export function hasSedanPanels(id: string) {
  return id === 'toyaris10' || id === 'toycamry12';
}
export function hasStudyCabin(id: string) {
  return (
    ranger(id) ||
    [
      'venza',
      'taurus',
      'f250',
      'hmmwv',
      'explorer',
      'patrol',
      'f800',
      'xkss',
      'alfa33',
      'eld73',
      'duessj',
      'fer550',
      'must65',
      'wrangleryj',
    ].includes(id)
  );
}
export function hasEngineeringPanels(id: string) {
  return hasSedanPanels(id) || id === 'nisrogue20';
}
const raceAreas = {
  Body: 'Chassis',
  Bonnet: 'Nose',
  Roof: 'Airbox',
  Doors: 'Sidepods',
  Bumpers: 'Front wing',
  Mirrors: 'Mirrors',
  Boot: 'Rear wing',
};
export function paintArea(id: string, p: Panel) {
  if (formulaSeats[id]?.accents) return raceAreas[p];
  if (p === 'Body') return 'Full body';
  if (p === 'Doors' && ranger(id)) return 'Roll cage';
  if (p === 'Boot' && truckBed(id)?.gate) return 'Tailgate';
  return p;
}
// These atlases originally stored the complete painted car and its trim
// in one material. The loader now assigns individual panels before painting.
export function hasAtlasPanels(id: string) {
  return id === 'toyogrsupraa90' || id === 'nisssilvias13' || id === 'merc560secclassic';
}
export function paintable(id: string) {
  const v = carById(id);
  return panels.filter((p) => {
    if (p === 'Body') return true;
    const accents = formulaSeats[id]?.accents;
    if (accents) return p === 'Bonnet' || p === 'Doors' || !!accents[p];
    if (p === 'Roof')
      return ![
        'cobra',
        '458',
        'lotusseven',
        'cmu000892',
        'cmu000905',
        'cmu000899',
        'wilmbjeep',
        'xkss',
        'alfa33',
        'eld73',
        'duessj',
        'must65',
        'fer550',
        'wrangleryj',
        'lola05study',
      ].includes(id);
    if (p === 'Mirrors')
      return (
        (id !== 'cobra' && v.open) ||
        id === 'mach1' ||
        id === 'bmw1m' ||
        hasAtlasPanels(id) ||
        id === 'cmu000680' ||
        id === 'cmu000759' ||
        id === 'neon' ||
        id === 'caravan' ||
        hasStudyCabin(id) ||
        hasEngineeringPanels(id) ||
        pickup(id) ||
        id === 'bmwm6e63' ||
        id === 'lamdiablosv' ||
        id === 'fuelprius' ||
        id === 'scsmart16' ||
        id === 'scane350' ||
        id === 'scani8' ||
        id === 'scjuniper' ||
        id === 'niss240sxclassic' ||
        id === 'scgto67'
      );
    return true;
  });
}
export const finishes = [
  'Gloss',
  'Metallic',
  'Satin',
  'Matte',
  'Pearl',
  'Chrome',
  'Flake',
  'Candy',
  'Prism',
  'Flip',
  'Brushed',
  'Anodised',
] as const;
const hex = z.string().regex(/^#[\da-f]{6}$/i);
const num = (a: number, b: number, value: number) => z.number().min(a).max(b).catch(value);
const swatch = (value: string) => hex.catch(value);
const optional = hex.or(z.literal('')).catch('');
const paintMix = z.object({
  edge: swatch('#851cc2'),
  crossover: num(15, 75, 48),
  polish: num(0, 100, 50),
  fleck: num(25, 200, 100),
  angle: num(-90, 90, 0),
  dye: num(0, 100, 50),
});
export const stockMix = () => paintMix.parse({});
const flag = z.boolean().catch(false);
export const artTypes = [
  'Roundel',
  'Text',
  'Stripe',
  'Twin stripe',
  'Lightning',
  'Chevrons',
  'Flames',
  'Checkers',
  'Slashes',
  'Rays',
  'Speed lines',
  'Circle',
  'Rectangle',
  ...decalTypes,
] as const;
export const surfaces = ['Left', 'Right', 'Both', 'Top', 'Front', 'Rear', ...panes] as const;
const layerSchema = z.object({
  type: z.enum(artTypes),
  surface: z.enum(surfaces),
  text: z.string().max(24),
  color: hex,
  x: num(-110, 110, 0),
  y: num(-80, 80, 0),
  size: num(5, 240, 45),
  turn: num(-180, 180, 0),
  alpha: num(1, 100, 100),
  stretch: num(20, 300, 100),
  skew: num(-60, 60, 0),
  flip: z.boolean().catch(false),
  hidden: z.boolean().catch(false),
});
export type Layer = z.infer<typeof layerSchema>;
export const newLayer = (i: number): Layer => ({
  type: 'Roundel',
  text: String(6 + i).padStart(2, '0'),
  surface: 'Both',
  color: '#ffffff',
  x: 0,
  y: 0,
  size: 48,
  turn: 0,
  alpha: 100,
  stretch: 100,
  skew: 0,
  flip: false,
  hidden: false,
});
export const carbonOptions = [
  'Off',
  'Bonnet',
  'Roof',
  'Boot',
  'Bonnet + roof',
  'Full body',
] as const;
export const wheels = [
  'Stock',
  'Five star',
  'Track',
  'Turbine',
  'Mesh',
  'Split six',
  ...extraWheels,
] as const;
export const wings = [
  'Stock',
  'Delete',
  'Touring',
  'GT',
  'Ducktail',
  'Swan neck',
  'Twin plane',
  'Clubsport',
  'Riser',
  'Whale tail',
  'Gurney',
  ...extraWings,
] as const;
export const plates = ['Black', 'Porcelain', 'Yellow', 'Vintage', 'Euro', 'Custom'] as const;
export const mounts = ['Rear', 'Front', 'Both'] as const;
export const plateSizes = ['Fitted', 'Long', 'Short', 'Compact', 'Tall'] as const;
export const plateFrames = ['Graphite', 'Chrome', 'Body colour', 'Brass', 'Frameless'] as const;
export const plateFonts = ['Block', 'Condensed', 'Slab', 'Sport'] as const;
const registration = z.object({
  mount: z.enum(mounts).catch('Rear'),
  style: z.enum(plates).catch('Black'),
  size: z.enum(plateSizes).catch('Fitted'),
  frame: z.enum(plateFrames).catch('Graphite'),
  font: z.enum(plateFonts).catch('Block'),
  rearLift: num(-250, 300, 0),
  frontLift: num(-250, 300, 0),
  frontOffset: num(-450, 450, 0),
  field: swatch('#151d38'),
  ink: swatch('#f1bc4c'),
});
export const kits = [
  'Factory',
  'Street',
  'Circuit',
  'Heritage',
  'Clubsport',
  'Rallycross',
] as const;
const storage = z.object({
  ...bedFields,
  trunk: swatch('#2a2b2e'),
  box: swatch('#262932'),
  subs: num(0, 3, 0),
  subRing: swatch('#ff713d'),
});
const axleFields = {
  ...wheelFields,
  rim: swatch('#847364'),
  caliper: swatch('#efb12d'),
  lug: swatch('#d2cfca'),
  wheel: z.enum(wheels).catch('Stock'),
  rimSize: num(75, 109, 100),
  tyreWidth: num(-20, 25, 0),
  offset: num(-30, 65, 0),
};
const axle = z.object(axleFields);
export type WheelSetup = z.infer<typeof axle>;
export const mouldings = ['Bright', 'Pinstripe', 'Body colour', 'Trim colour', 'Delete'] as const;
const arches = z.object({
  moulding: z.enum(mouldings).optional().catch(undefined),
  flare: num(0, 75, 0),
  lining: z.enum(linings).catch('Felt'),
});
const schema = z.object({
  ...aeroFields,
  arches: arches.catch(() => arches.parse({})),
  guard: guardField,
  cargo: storage.catch(() => storage.parse({})),
  ...axleFields,
  rearWheels: axle.optional().catch(undefined),
  ...wingFields,
  ...gaugeFields,
  ...profileFields,
  glass: glassFields.catch(factoryGlass),
  graphics: flag,
  bodySurface: z.enum(bodySurfaces).catch('Original'),
  carbon: z.enum(carbonOptions).catch('Off'),
  ...opticsFields,
  model: z.string().refine((v) => byId.has(v)),
  spec: z.string().optional().catch(undefined),
  paint: swatch('#1658c9'),
  Bonnet: optional,
  Roof: optional,
  Doors: optional,
  Bumpers: optional,
  skirtPaint: optional,
  Mirrors: optional,
  Boot: optional,
  finish: z.enum(finishes).catch('Metallic'),
  paintMix: paintMix.catch(stockMix),
  tint: num(0, 98, 42),
  trim: swatch('#242830'),
  aero: swatch('#24252b'),
  splitter: num(0, 100, 0),
  skirts: num(0, 100, 0),
  diffuser: num(0, 100, 0),
  wing: z.enum(wings).catch('Stock'),
  wingWidth: num(100, 205, 155),
  wingHeight: num(6, 42, 24),
  wingPitch: num(-15, 25, 4),
  ride: num(-80, 65, 0),
  camber: num(-10, 4, 0),
  rearCamber: num(-10, 4, 0),
  steer: num(-35, 35, 0),
  layers: z.array(layerSchema).max(30).catch([]),
  wrapFit: z
    .object({ angle: num(5, 90, 90), depth: num(1, 100, 100) })
    .catch({ angle: 90, depth: 100 }),
  seats: swatch('#292831'),
  leather: swatch('#39373c'),
  stitch: swatch('#e85930'),
  dash: swatch('#282634'),
  carpet: swatch('#242328'),
  steering: swatch('#222127'),
  fabric: z.enum(['Leather', 'Suede', 'Sport weave']).catch('Leather'),
  cage: flag,
  harness: flag,
  engine: swatch('#bf2c19'),
  pipes: swatch('#a5a8aa'),
  brace: swatch('#dadce1'),
  hose: swatch('#244480'),
  strut: flag,
  lamps: flag,
  light: swatch('#f6f7fe'),
  lighting: lighting.catch(defaultLighting),
  ambient: swatch('#eb602f'),
  doors: flag,
  hood: flag,
  boot: flag,
  registration: registration.catch(() => registration.parse({})),
  plate: z.string().max(10).catch(''),
  exhaust: swatch('#88888e'),
});
export type Car = z.infer<typeof schema>;
// Parsing the explicit field list also deep-copies the lip and tyre lettering.
// A rear setup cannot carry body fields or another nested rear setup.
export const copyWheels = (car: Car) => axle.parse(car);
export function wheelAt(car: Car, rear: boolean): Car {
  return rear && car.rearWheels ? { ...car, ...car.rearWheels } : car;
}
export function readCar(obj: unknown) {
  // Older designs saved the boot audio and lining at the top level.
  // Read only known fields into the new group, leaving the original intact.
  const saved = obj && typeof obj === 'object' ? obj : undefined;
  const car = schema.parse(
    saved
      ? {
          ...saved,
          arches:
            'arches' in saved
              ? saved.arches
              : {
                  flare: 'flare' in saved ? saved.flare : undefined,
                  lining: 'archLining' in saved ? saved.archLining : undefined,
                },
          lip:
            'lip' in saved
              ? saved.lip
              : {
                  color: 'lipColor' in saved ? saved.lipColor : undefined,
                  finish: 'lipFinish' in saved ? saved.lipFinish : undefined,
                },
          registration:
            'registration' in saved
              ? saved.registration
              : {
                  style: 'plateStyle' in saved ? saved.plateStyle : undefined,
                  rearLift: 'plateLift' in saved ? saved.plateLift : undefined,
                },
          cargo: 'cargo' in saved ? saved.cargo : saved,
          lighting:
            'lighting' in saved
              ? saved.lighting
              : {
                  under: 'under' in saved ? saved.under : false,
                  neon: 'neon' in saved ? saved.neon : undefined,
                },
          glass:
            'glass' in saved
              ? saved.glass
              : { colour: 'glassColor' in saved ? saved.glassColor : undefined },
        }
      : obj,
  );
  if (!specOf(car)) delete car.spec;
  if (
    car.bodySurface === 'Pressed' &&
    !surfaceOptions(car.model).some((mode) => mode === 'Pressed')
  )
    car.bodySurface = 'Crisp';
  car.forms = { ...car.forms };
  for (const slot of slots)
    if (car.model !== 'bmw1m' || car[slot] !== 'Stock') car.forms[slot] = { ...untouched[slot] };
  return car;
}
// Compared in the garage after the paint edge survey. Rebuild the
// vertex normals at shallow panel joins while preserving hard folds.
const crispPaint = new Set([
  'dodgpolarastandard',
  'peug504coupe',
  'koenregerastandard',
  'toyogrsupraa90',
  'chevcorvettec3',
  'ren5turbo',
  'zaz965classic',
  'volktransportert3',
  'toyocorollaae92',
  'vaz2102',
  'rena4lclassic',
  // Same-paint studio comparisons of the decoded shallow-edge survey.
  'rena8gordini',
  'toycorollae90',
  'zil130',
  'chevbiscayneclassic',
  'fordfiestaxr2',
  'pors911rwb',
  'lancrally037classic',
  'saabsonettiii',
  'lexulfastandard',
  'ferr512trstandard',
  'nissskyliner32gt-r',
  'ferrf430standard',
]);
export function factory(id: string): Car {
  const spec = specById(id),
    model = spec?.base ?? id;
  return readCar({
    model,
    // At the imported ride height the R34 tyre crowns intersect all four inner arches.
    ride: model === 'r34' ? 25 : 0,
    wheelDetail: 'Refined',
    ...(hasSurrounds(model) && { glass: { surround: 'Rubber' } }),
    ...(model === 'cheblazerk5' && { arches: { moulding: 'Bright' } }),
    graphics: !!((formulaSeats[model]?.tub || model === 'fordgt40mk2') && carById(model).artwork),
    paint: model === 'ferr312f1' ? '#bc1018' : (formulaSeats[model]?.paint ?? carById(model).color),
    bodySurface:
      model === 'fiapanda' ||
      model === 'cheblazerk5' ||
      model === 'nisssilvias13' ||
      model === 'merc560secclassic'
        ? 'Pressed'
        : model === 'checamarozl1' || crispPaint.has(model)
          ? 'Crisp'
          : model === 'honds2000standard' ||
              model === 'kaj370z' ||
              model === 'niss240sxclassic' ||
              model === 'ferr312f1' ||
              model === 'toyogt-onets020'
            ? 'Smooth'
            : 'Original',
    rim: formulaSeats[model]
      ? '#2a2c33'
      : model === 'r34'
        ? '#997450'
        : model === 'ferr312f1'
          ? '#d9a443'
          : '#c2c3c6',
    // These closed scale bodies and two exterior studies have no interior tub.
    // Smoke the factory glass, leaving the player's per-window film editable.
    tint:
      recoveredGlass(model) ||
      [
        '280z',
        'toyogrsupraa90',
        'nisssilvias13',
        'merc560secclassic',
        'fiapanda',
        'cheblazerk5',
        'dodgpolarastandard',
        'mitsfusocanter',
        'mahroxx',
        'mahthar3custom',
        'linmarkiv',
        'por907lh',
        'biz5300',
        'chap2d',
        'chap2h',
        'dmi406',
        'honds2000standard',
      ].includes(model)
        ? 88
        : model === 'dmc12classic'
          ? 80
          : 39,
    ...formulaSeats[model]?.accents,
    ...(hasEngineeringPanels(model) || pickup(model) ? { tint: 32, plate: 'BAY 06' } : {}),
    ...(model === 'silver33'
      ? {
          sidewall: 'Custom band',
          sidewallColor: '#f3efdc',
          sidewallBand: { width: 100, placement: 0, edge: '#983229' },
        }
      : {}),
    ...(model === 'special55'
      ? {
          sidewall: 'Custom band',
          sidewallColor: '#f7f3e5',
          sidewallBand: { width: 28, placement: 27, edge: '#9c181e' },
        }
      : {}),
    ...(model === 'isetta57'
      ? {
          rim: '#e7dbbe',
          sidewall: 'Custom band',
          sidewallColor: '#f6f0db',
          sidewallBand: { width: 74, placement: 14, edge: '#b7201c' },
        }
      : {}),
    ...(model === 'senna18' ? { rim: '#4e5053', caliper: '#bd251b', lug: '#828487' } : {}),
    ...(model === 'nissskyliner32gt-r'
      ? { rim: '#6b6b6b', caliper: '#474849', lip: { color: '#787a7e' } }
      : model === 'toyogrsupraa90'
        ? { rim: '#292c33', caliper: '#b31017', lip: { color: '#c5c8ce' } }
        : model === 'lexulfastandard'
          ? { rim: '#64676a', caliper: '#b7201c', lip: { color: '#747679' } }
          : {}),
    ...(model === 'bmwm6e63' ? { carbon: 'Roof', tint: 22 } : {}),
    ...(model === 'ferr312f1'
      ? { tint: 12, stitch: '#a08560', dash: '#282827', engine: '#474343', hose: '#942518' }
      : {}),
    ...(model === 'xkss'
      ? { tint: 11, seats: '#7a3d28', dash: '#242322', steering: '#874c24' }
      : {}),
    ...(model === 'alfa33' ? { tint: 17, seats: '#3e2d25', dash: '#202020' } : {}),
    ...(model === 'eld73'
      ? { tint: 13, seats: '#a77951', leather: '#6c4024', dash: '#442b1e', steering: '#c49b70' }
      : {}),
    ...(model === 'duessj'
      ? { tint: 9, seats: '#965331', leather: '#6e3620', dash: '#34231c', steering: '#2e211e' }
      : {}),
    ...(model === 'must65'
      ? { tint: 19, seats: '#272834', leather: '#323237', dash: '#1f2226', steering: '#352523' }
      : {}),
    ...(model === 'fer550'
      ? { tint: 17, seats: '#a46033', leather: '#794d34', dash: '#242226', steering: '#1c1d21' }
      : {}),
    ...(model === 'wrangleryj'
      ? { tint: 15, seats: '#aa8057', leather: '#684937', dash: '#392c23', steering: '#2e261f' }
      : {}),
    ...(model === 'dmc12classic' ? { finish: 'Satin' } : {}),
    // The MGB rear lights begin at 624 mm from centre. The lip's end
    // bevel adds 7 mm per side to its displayed span. Preserve saved spans.
    ...(model === 'lotusseven'
      ? { tint: 14, wingWidth: 108, seats: '#7d3821', dash: '#26262a' }
      : {}),
    // These original assemblies combine the sidewall with bright hub
    // polygons. Start on a round cast and tread, with Stock still available.
    ...([
      'peug504coupe',
      'rena4lclassic',
      'volktransportert3',
      'dodgpolarastandard',
      'mitsfusocanter',
    ].includes(model)
      ? { wheel: 'Steelie', tyreTread: 'Asymmetric', rimSize: 85, rim: '#a8a7a1' }
      : {}),
    ...(model === 'volpassat' ? { lampFit: { insert: 'Crystal', count: 2 } } : {}),
    ...(model === 'toyc-hr' ? { lampFit: { insert: 'Matrix', count: 3 } } : {}),
    ...(model === 'mgbgtstudy' ? { wingWidth: 116 } : {}),
    // The early 240SX import has a faceted tyre and blank rim inserts.
    ...(model === 'niss240sxclassic'
      ? { wheel: 'Teardrop', tyreTread: 'Sport', rimSize: 88, plate: 'BAY 06' }
      : {}),
    ...(spec && estimatedSetup(spec, carById(model))),
  });
}
// Allow cosmetic outlets in Parts, but keep kit presets free of pipes
// on battery-electric cars. A trim can differ from the base model.
const batteryModels = new Set([
  'rangerev',
  'scjuniper',
  'nissylphyev',
  'nissim01formulae',
  'lamterzostudy',
  'tescybertruck',
  'tesroadster',
  'dmiipace',
  'tesmodel3',
  'hyukonaelectric',
  'tesmodelx',
  'cmu000710',
  'nissleafstandard',
  'oxioniq5',
  'oxex30',
]);
export const applyKit = (c: Car, kit: (typeof kits)[number]): Car => {
  if (formulaSeats[c.model] && kit !== 'Factory') {
    // Road presets put a second wing across the factory rear plane and
    // cover the open suspension. Keep the racing chassis and tyre widths.
    const layouts: Record<typeof kit, [Car['frontBumper'], Car['grilleStyle'], number]> = {
      Street: ['Street', 'Slats', 45],
      Circuit: ['Circuit', 'Cascade', 85],
      Clubsport: ['GT', 'Vane', 32],
      Rallycross: ['Rally', 'Split', 16],
      Heritage: ['Heritage', 'Stock', 25],
    };
    const [frontBumper, grilleStyle, splitter] = layouts[kit];
    return { ...applyKit(c, 'Factory'), frontBumper, grilleStyle, splitter };
  }
  const stock = z
    .object({ ...aeroFields, ...wingFields, ...profileFields, guard: guardField })
    .parse({});
  const kitWing = (wing: Car['wing']) => (truckBed(c.model) ? 'Stock' : wing);
  const spec = specOf(c);
  const electric = spec ? /^electric/i.test(spec.fuel) : batteryModels.has(c.model);
  switch (kit) {
    case 'Factory':
      return {
        ...c,
        ...stock,
        splitter: 0,
        skirts: 0,
        diffuser: 0,
        arches: factory(entryId(c)).arches,
        ride: factory(entryId(c)).ride,
        ...copyWheels(factory(entryId(c))),
        rearWheels: undefined,
        wing: 'Stock',
        camber: 0,
        rearCamber: 0,
        ...(specOf(c) && estimatedSetup(specOf(c)!, carById(c.model))),
      };
    case 'Street':
      return {
        ...c,
        ...stock,
        frontBumper: 'Street',
        rearBumper: 'Street',
        skirtStyle: 'Blade',
        grilleStyle: 'Slats',
        exhaustStyle: electric ? 'Stock' : 'Dual',
        splitter: 45,
        skirts: 34,
        diffuser: 24,
        arches: { ...c.arches, flare: 16 },
        ride: -26,
        offset: 14,
        wing: kitWing('Touring'),
        wheel: 'Split six',
        camber: -2,
        rearCamber: -2,
        rim: '#bb9160',
      };
    case 'Circuit':
      return {
        ...c,
        ...stock,
        frontBumper: 'Circuit',
        rearBumper: 'Circuit',
        skirtStyle: 'Vented',
        grilleStyle: 'Mesh',
        widebody: 'Riveted',
        hoodScoop: 'Louvres',
        exhaustStyle: electric ? 'Stock' : 'Quad',
        splitter: 85,
        skirts: 77,
        diffuser: 80,
        arches: { ...c.arches, flare: 30 },
        ride: -38,
        offset: 26,
        wing: kitWing('GT'),
        wheel: 'Track',
        camber: -4,
        rearCamber: -2,
        rim: '#383c44',
      };
    case 'Clubsport':
      return {
        ...c,
        ...stock,
        frontBumper: 'GT',
        rearBumper: 'Touring',
        skirtStyle: 'Fluted',
        grilleStyle: 'Honeycomb',
        exhaustStyle: electric ? 'Stock' : 'Quad',
        hoodScoop: 'Twin ridge',
        wing: kitWing('Manta'),
        wingOptions: { mount: 'Pedestal', finish: 'Carbon fibre' },
        wheel: 'Snowflake',
        splitter: 32,
        skirts: 16,
        diffuser: 36,
        arches: { ...c.arches, flare: 0 },
        ride: -22,
        offset: 12,
        camber: -2,
        rearCamber: -1,
        rim: '#393b42',
      };
    case 'Rallycross':
      return {
        ...c,
        ...stock,
        frontBumper: 'Rally',
        rearBumper: 'Rally',
        skirtStyle: 'Rail',
        grilleStyle: 'Intercooler',
        exhaustStyle: electric ? 'Stock' : 'Dual',
        hoodScoop: 'Extractor',
        roofScoop: 'Ram',
        widebody: 'Rally',
        wing: kitWing('Gull'),
        wingOptions: { mount: 'Fork', finish: 'Body paint' },
        wheel: 'Rally vent',
        splitter: 16,
        skirts: 20,
        diffuser: 25,
        arches: { ...c.arches, flare: 28 },
        ride: 18,
        offset: 22,
        camber: -1,
        rearCamber: -1,
        rim: '#eaebdf',
      };
    case 'Heritage':
      return {
        ...c,
        ...stock,
        grilleStyle: 'Vertical',
        exhaustStyle: electric ? 'Stock' : 'Single',
        splitter: 25,
        skirts: 10,
        diffuser: 0,
        arches: { ...c.arches, flare: 0 },
        ride: -20,
        offset: 8,
        wing: kitWing('Ducktail'),
        wheel: 'Mesh',
        camber: 0,
        rearCamber: 0,
        rim: '#d9c08b',
      };
  }
};
export const cameraNames = [
  'Free',
  'Front',
  'Side',
  'Right',
  'Rear',
  'Top',
  'Beams',
  'Headlamp',
  'Rear lamp',
  'Fog lamp',
  'Part detail',
  'Front plate',
  'Rear plate',
  'Wheels',
  'Rear wheels',
  'Cabin',
  'Driver',
  'Engine',
  'Boot',
  'Room',
] as const;
export type Shot = (typeof cameraNames)[number];
export type Spot = { x: number; z: number; rotation: number };
export const blankSpots = (): Spot[] => [
  { x: 0, z: 0, rotation: 0 },
  { x: 0, z: -4, rotation: -0.12 },
  { x: 5.5, z: 0, rotation: 0.15 },
];
export type Layout = { room: RoomSpec; carIds: string[]; display: Spot[] };
export const freshRoom = (): Layout => ({
  room: structuredClone(defaultRoom),
  carIds: ['', '', ''],
  display: blankSpots(),
});
export { readLayout as readRoom } from './room-read';
export type Work = { car: Car; layout: Layout };
export type ShownCar = { car: Car; spot: Spot };
export const start: Work = { car: factory('r34'), layout: freshRoom() };
export const tabs = [
  'Paint',
  'Body',
  'Parts',
  'Wheels',
  'Decals',
  'Stance',
  'Cabin',
  'Engine',
  'Boot',
  'Lights',
] as const;
export type Tab = (typeof tabs)[number];
export function doorLabel(v: Vehicle) {
  if (v.id === 'mach1') return 'Open right door';
  return v.open ? 'Open doors' : undefined;
}
export function availableTab(v: Vehicle, t: Tab) {
  return (
    v.open ||
    !['Cabin', 'Engine', 'Boot'].includes(t) ||
    (t === 'Engine' && v.id === 'ferr312f1') ||
    (t === 'Boot' && !!truckBed(v.id)) ||
    (t === 'Cabin' &&
      (v.id === 'mach1' ||
        hasEngineeringPanels(v.id) ||
        pickup(v.id) ||
        hasStudyCabin(v.id) ||
        [
          'lotusseven',
          'niss240sxclassic',
          'ferr312f1',
          'bmwm6e63',
          'fuelprius',
          'chechevelle',
          'neon',
          'caravan',
        ].includes(v.id)))
  );
}
export const roomTabs = ['Room', 'Lights', 'Objects', 'Cars'] as const;
export type RoomTab = (typeof roomTabs)[number];
export const collision = (spot: Spot, car: Vehicle, prop: Spot, open = false) => {
  const x = prop.x - spot.x,
    z = prop.z - spot.z,
    sin = Math.sin(spot.rotation),
    cos = Math.cos(spot.rotation);
  const dx = Math.abs(x * cos - z * sin),
    dz = Math.abs(x * sin + z * cos);
  return dx < car.length / 2 + 0.32 && dz < car.width / 2 + 0.31 + (open && dx < 1 ? 1 : 0);
};
