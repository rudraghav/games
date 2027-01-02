import * as T from 'three';
import { contourBeams, beamStyles, rearStyles, contourTails } from './ContourBeams';
import type { Contour } from './LensSurface';
import { reflectorCells, type CellFinish, type SectionGrid } from './ReflectorCells';

export const bezels = [
  'Graphite',
  'Brushed steel',
  'Body colour',
  'Bronze',
  'Piano black',
] as const;
export type Bezel = (typeof bezels)[number];
export const guides = [
  'Orbital',
  'Double sweep',
  'Afterburner',
  'Edge line',
  'Pixel array',
  'Blade stack',
] as const;
type Material = T.MeshStandardMaterial;
type P = [number, number, number];
type Batch = { points: number[]; indices: number[]; vertices?: Map<P, number> };
type Paint = 'amber' | CellFinish;
type Colours = Record<Paint, Material>;

export function bezelColour(bezel: Bezel, paint: string) {
  if (bezel === 'Graphite') return '#333843';
  return bezel === 'Body colour'
    ? paint
    : bezel === 'Brushed steel'
      ? '#a5b3bf'
      : bezel === 'Bronze'
        ? '#bf8147'
        : '#101219';
}

export function domedGlass(w: number, h: number, round: boolean) {
  return (u: number, v: number, d: number): P => {
    const x = 2 * u - 1;
    const f = round
      ? Math.sqrt(Math.max(0.006, 1 - x * x))
      : Math.pow(Math.max(0.008, 1 - x ** 8), 0.125);
    return [d + 0.006 * (1 - x * x), (v - 0.5) * h * f, (u - 0.5) * (round ? h : w)];
  };
}

export function lightGuides(
  face: T.Group,
  style: (typeof guides)[number] | (typeof beamStyles)[number] | (typeof rearStyles)[number],
  rear: boolean,
  lit: boolean,
  smoke: boolean,
  w: number,
  h: number,
  round: boolean,
  emitter: Material,
  surface?: Pick<Contour, 'point'> & {
    sectionGrid?: SectionGrid;
    flushCover?: boolean;
    pocket?: { bed: number; height: number };
  },
  bezel: Bezel = 'Graphite',
  paint = '#ffffff',
) {
  const tint = emitter.color;
  const finishes: Colours = {
    housing: new T.MeshStandardMaterial({
      color: rear ? '#250609' : '#090d14',
      metalness: 0.39,
      roughness: 0.33,
    }),
    trim: new T.MeshStandardMaterial({ color: '#333843', metalness: 0.68, roughness: 0.29 }),
    metal: new T.MeshStandardMaterial({ color: '#b1bfcb', metalness: 0.93, roughness: 0.19 }),
    reflector: new T.MeshStandardMaterial({
      color: rear ? '#e65b55' : '#c6d2dd',
      metalness: 0.86,
      roughness: 0.15,
      flatShading: true,
      emissive: tint,
      emissiveIntensity: lit ? 0.2 : 0.006,
    }),
    signal: emitter,
    amber: new T.MeshStandardMaterial({
      color: '#ffaa22',
      emissive: '#ff8e18',
      emissiveIntensity: lit ? 1.92 : 0.085,
      metalness: 0.24,
      roughness: 0.15,
    }),
    low: new T.MeshStandardMaterial({
      color: tint.clone().multiplyScalar(rear ? 0.35 : 0.65),
      emissive: tint,
      emissiveIntensity: lit ? 0.54 : 0.02,
      roughness: 0.29,
      metalness: 0.43,
    }),
    pane: new T.MeshPhysicalMaterial({
      color: smoke ? '#1a2435' : rear ? '#d40717' : '#b1c3d1',
      metalness: 0.25,
      roughness: 0.078,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: smoke ? 0.41 : 0.15,
      depthWrite: false,
    }),
  };
  if (bezel !== 'Graphite') {
    const coat = bezelColour(bezel, paint);
    finishes.housing.color.set(coat);
    finishes.housing.metalness = bezel === 'Brushed steel' || bezel === 'Bronze' ? 0.84 : 0.47;
    finishes.housing.roughness = bezel === 'Piano black' ? 0.095 : 0.24;
    finishes.metal.color.set(coat).multiplyScalar(1.56);
    finishes.trim.color.set(coat).multiplyScalar(0.43);
  }
  const batches = new Map<Paint, Batch>();
  // A non-scanned opening keeps the standard lamp socket but gets a
  // purpose-built return, recessed bed and a curved clear lens.
  const skin = surface?.point ?? domedGlass(w, h, round);
  const batchFor = (paint: Paint): Batch => {
    const batch = batches.get(paint) ?? { points: [], indices: [] };
    batches.set(paint, batch);
    return batch;
  };
  const sample = (paint: Paint, nx: number, ny: number, at: (i: number, j: number) => P) => {
    const batch = batchFor(paint);
    const start = batch.points.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        batch.points.push(...at(i / nx, j / ny));
        if (i === nx || j === ny) continue;
        const a = start + j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1;
        batch.indices.push(a, c, b, b, c, c + 1);
      }
  };
  const cols = surface ? T.MathUtils.clamp(Math.ceil(w / 0.007), 24, 86) : 36;
  // On a cut shell, depth zero is the outside of the original glass.
  // Seat the reflector bed just inside the opening, leaving room for
  // the original bowls behind it and the clear lens in front.
  const scale = surface?.pocket ? surface.pocket.height / 0.009 : 1;
  const recess =
    surface?.pocket?.bed ??
    (surface?.sectionGrid
      ? surface.flushCover
        ? -0.009
        : -0.003
      : surface
        ? 'inside' in surface
          ? 0.008
          : 0.006
        : 0.009);
  if (
    surface?.sectionGrid &&
    (style === 'Matrix LED' || style === 'Edge line' || style === 'Pixel array')
  ) {
    // The insert has a different finish per facet. Index its shared points
    // once per material to keep the dome smooth and the mirror facets sharp.
    finishes.pane.forceSinglePass = true;
    reflectorCells(
      style,
      surface.sectionGrid,
      w,
      round,
      skin,
      recess,
      scale,
      sample,
      (key, a, b, c) => {
        const batch = batchFor(key);
        const vertices = (batch.vertices ??= new Map<P, number>());
        for (const p of [a, b, c]) {
          let index = vertices.get(p);
          if (index === undefined) {
            index = batch.points.length / 3;
            vertices.set(p, index);
            batch.points.push(...p);
          }
          batch.indices.push(index);
        }
      },
    );
    return finish();
  }
  // Keep the side returns inside the old socket. Scale only the relief
  // between the bed and the cover when fitting a shallow lens.
  const point: Contour['point'] =
    scale === 1 ? skin : (u, v, d) => skin(u, v, d <= recess ? d : recess + (d - recess) * scale);
  sample('housing', cols, 10, (u, v) => point(u, v, recess));
  for (const end of [0, 1]) {
    sample('trim', cols, 2, (u, j) => point(u, end, recess - 0.027 * j));
    sample('trim', 2, 10, (i, v) => point(end, v, recess - 0.027 * i));
    sample('metal', cols, 3, (u, j) =>
      point(u, end + (end ? -1 : 1) * j * 0.035, recess + 0.0017 * Math.sin(j * Math.PI)),
    );
  }
  // Each prismatic bar has two sloping shoulders, bright core and a dark
  // lower return. Batch by finish regardless of the number of LED cells.
  const rail = (
    key: Paint,
    left: number,
    right: number,
    base: (u: number) => number,
    size: number,
    depth: number,
    slant = 0,
    res = cols,
  ) => {
    sample(key, res, 4, (i, j) => {
      const t = left + (right - left) * i;
      const u = t + slant * (j - 0.5);
      const v = base(t) + (j - 0.5) * size;
      return point(u, v, recess + depth + 0.002 * (1 - Math.abs(2 * j - 1) ** 2));
    });
  };
  for (let i = 0; i < 6; i++) rail('trim', 0.04, 0.96, () => 0.15 + 0.139 * i, 0.011, 0.0007);
  const beam = beamStyles.find((s) => s === style);
  const tail = rear && rearStyles.find((s) => s === style);
  if (tail) {
    if (tail === 'Blackout' && !lit) emitter.color.multiplyScalar(0.13);
    contourTails(tail, point, recess, sample, rail);
  } else if (beam) {
    if (beam === 'Blackout' && !lit) emitter.color.multiplyScalar(0.13);
    contourBeams(beam, w, point, recess, sample, rail);
  } else if (style === 'Orbital' || style === 'Afterburner') {
    // The rings and turbine vanes follow the housing, including on lights
    // that taper sharply at the outside of a curved quarter.
    const turbo = style === 'Afterburner';
    const count = round
      ? 1
      : T.MathUtils.clamp(Math.round(w / (h * (turbo ? 1.15 : 1.42))), 1, turbo ? 4 : 3);
    for (let n = 0; n < count; n++) {
      const centre = 0.5 + ((n - (count - 1) / 2) * 0.91) / count;
      function arc(
        key: Paint,
        inner: number,
        outer: number,
        height: number,
        from = 0,
        to = 1,
        sweep = 0,
      ) {
        sample(key, Math.max(4, Math.ceil((to - from) * 48)), 4, (i, j) => {
          const angle = (from + (to - from) * i + sweep * j) * 2 * Math.PI;
          const r = inner + (outer - inner) * j;
          const along = centre + (Math.cos(angle) * r * 0.396) / count;
          const up = 0.5 + Math.sin(angle) * r * 0.395;
          return point(along, up, recess + height + 0.0013 * Math.sin(Math.PI * j));
        });
      }
      arc('metal', 0.88, 1, 0.002);
      arc('trim', 0.33, 0.89, 0.003);
      arc('low', 0.05, 0.42, 0.0035);
      arc('signal', 0, 0.225, 0.005);
      if (turbo) {
        for (let i = 0; i < 10; i++) {
          arc('low', 0.43, 0.92, 0.004, i / 10, i / 10 + 0.084, 0.061);
          arc('signal', 0.5, 0.88, 0.0058, i / 10 + 0.012, i / 10 + 0.058, 0.061);
        }
      } else {
        arc('low', 0.62, 0.91, 0.004);
        arc('signal', 0.685, 0.846, 0.0057, -0.105, 0.607);
        arc('signal', 0.453, 0.541, 0.0057, 0.416, 1.08);
        arc('metal', 0.238, 0.324, 0.004);
      }
    }
  } else if (style === 'Double sweep') {
    for (const side of [-1, 1]) {
      const line = (t: number) =>
        0.5 + side * (0.061 + 0.21 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t + 0.075))));
      rail('trim', 0.056, 0.95, line, 0.22, 0.002);
      rail('low', 0.06, 0.946, line, 0.158, 0.003);
      rail('signal', 0.066, 0.938, line, 0.072, 0.006);
      rail('metal', 0.078, 0.93, (u) => line(u) + side * 0.104, 0.018, 0.003);
    }
    for (const x of [0.125, 0.195, 0.76, 0.83]) {
      rail('metal', x - 0.025, x + 0.025, () => 0.5, 0.174, 0.002, 0.032, 6);
      rail('signal', x - 0.014, x + 0.014, () => 0.5, 0.138, 0.005, 0.032, 6);
    }
  } else if (style === 'Edge line') {
    const top = (t: number) => 0.79 - 0.59 * Math.max(0, (t - 0.72) / 0.187) ** 2;
    rail('low', 0.066, 0.907, top, 0.194, 0.001);
    rail('signal', 0.068, 0.904, top, 0.093, 0.004);
    rail('signal', 0.23, 0.903, () => 0.205, 0.097, 0.004);
    rail('metal', 0.07, 0.355, () => 0.262, 0.026, 0.005);
    const cells = round ? 2 : Math.max(3, Math.min(6, Math.round(w / 0.068)));
    for (let i = 0; i < cells; i++) {
      const l = 0.09 + (i * 0.6) / cells,
        r = l + 0.52 / cells;
      rail('metal', l, r, () => 0.494, 0.301, 0.002, 0.021, 5);
      rail('trim', l + 0.005, r - 0.005, () => 0.494, 0.242, 0.004, 0.021, 5);
      rail('signal', l + 0.009, r - 0.009, () => 0.494, 0.145, 0.006, 0.021, 5);
    }
  } else if (style === 'Pixel array') {
    const count = T.MathUtils.clamp(Math.round(w / 0.035), 4, 16);
    const rows = round ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const l = 0.062 + (i * 0.884) / count,
        r = l + 0.747 / count;
      for (let j = 0; j < rows; j++) {
        const level = 0.185 + (0.63 * j) / (rows - 1);
        const bar = (i + j) % 3 === 0 || j === rows - 1 ? 'signal' : 'low';
        rail('trim', l - 0.003, r + 0.003, () => level, 0.72 / rows, 0.002, 0, 4);
        rail(bar, l, r, () => level, 0.514 / rows, 0.004, 0, 4);
        rail('metal', l, r, () => level - 0.277 / rows, 0.019, 0.003, 0, 4);
      }
    }
  } else {
    const count = round ? 3 : Math.max(4, Math.min(9, Math.floor(w / 0.058)));
    for (let i = 0; i < count; i++) {
      const l = 0.126 + (i * 0.78) / count,
        r = l + 0.5 / count;
      const level = 0.49 + 0.04 * Math.cos((i / count) * Math.PI);
      const slope = 0.57 + 0.2 * Math.sin(((i + 0.5) / count) * Math.PI);
      rail('metal', l - 0.008, r + 0.008, () => level, slope + 0.022, 0.002, 0.131, 6);
      rail('low', l, r, () => level, slope, 0.004, 0.132, 6);
      rail('signal', l + 0.21 / count, r, () => level, slope, 0.006, 0.132, 5);
    }
  }
  sample('pane', cols, 10, (u, v) =>
    point(u, v, recess + 0.009 + 0.004 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)),
  );
  finish();
  function finish() {
    for (const [key, batch] of batches) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(batch.points, 3));
      g.setIndex(batch.indices);
      g.computeVertexNormals();
      finishes[key].side = T.DoubleSide;
      const node = new T.Mesh(g, finishes[key]);
      node.name = 'Guide ' + key;
      node.userData.tab = 'Lights';
      face.add(node);
    }
  }
}
