import type { Group, Mesh } from 'three';
import type { Contour } from './LensSurface';
import { measureLens } from './LensSurface';
import { shoulderDepth } from './LampSeat';

// Some sources label a reflector or light pipe behind a second body skin.
// Keep the traced aperture and form its outside over the visible carrier.
// Each record names the foremost obstruction measured in the stock rig.
// A new asset without that part keeps its original contour pending review.
type End = 'front' | 'rear';
const carriers: Record<string, Partial<Record<End, string>>> = {
  mer190eevolution: { front: 'body_16', rear: 'trim_28' },
  cadct6: { rear: 'body_6' },
  jeegladiator: { front: 'trim_2' },
  'jagf-typer': { front: 'trim_0' },
  mazchantez: { rear: 'trim_10' },
  merclsamg: { front: 'trim_21' },
  nisaltima: { front: 'trim_41' },
  bentcontinentalgt: { rear: 'trim_34' },
  cmu000077: { front: 'trim_8' },
  cmu000439: { front: 'trim_3', rear: 'trim_0' },
  cmu000557: { front: 'trim_17' },
  ferr512trstandard: { front: 'body_0' },
  gaz21volga: { rear: 'trim_2' },
  cmu000128: { rear: 'trim_37' },
  cmu000133: { rear: 'trim_35' },
  skod110supersport: { rear: 'trim_1' },
  cmu000103: { front: 'trim_13' },
  cmu000172: { rear: 'trim_23' },
  cmu000919: { front: 'trim_52' },
  cmu000096: { rear: 'trim_29' },
  cmu000801: { front: 'trim_70' },
  cmu000817: { rear: 'trim_3' },
  cmu000902: { front: 'trim_75' },
  cmu000891: { front: 'trim_45' },
  oxdelical300: { rear: 'trim_11' },
};
const { abs, max, min, round, ceil } = Math;
const cache = new WeakMap<Contour, WeakMap<object, Contour>>();

export function onCarrier(
  body: Group,
  id: string,
  end: End,
  outline: Contour | undefined,
  lenses: Mesh[],
) {
  if (!outline) return;
  const name = carriers[id]?.[end];
  if (!name) return outline;
  const panel = body.getObjectByName(name) as Mesh | undefined;
  if (!panel?.isMesh || !panel.visible) return outline;
  // These rigs have complete outer lenses under a trim label. Prefer
  // the full outer contour to a smaller reflector under the cover.
  if (
    [
      'nisaltima',
      'cmu000902',
      'merclsamg',
      'cmu000077',
      'cmu000096',
      'cmu000128',
      'cmu000133',
      'cmu000172',
      'cmu000557',
      'cmu000801',
      'cmu000891',
    ].includes(id) ||
    (end === 'rear' && id === 'cmu000439')
  ) {
    const cover = measureLens(body, id, end, [panel]);
    if (cover) return cover;
  }
  const key = panel.geometry;
  const hits = cache.get(outline) ?? new WeakMap<object, Contour>();
  const previous = hits.get(key);
  if (previous) return previous;
  const { width, height, x, y, z } = outline;
  const step = max(0.003, width / 76, height / 42);
  const grid = shoulderDepth(
    body,
    end === 'front' ? -1 : 1,
    y,
    z,
    x - max(0.36, width),
    new Set(lenses),
    step,
    84,
    50,
  );
  const cols = min(52, max(12, ceil(width / 0.007)));
  const rows = min(22, max(8, ceil(height / 0.008)));
  const idx = (i: number, j: number) => j * (cols + 1) + i;
  const field = new Float32Array((cols + 1) * (rows + 1));
  let samples = 0;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [dx, dy, dz] = outline.point(i / cols, j / rows, 0);
      const a = round((z + dz - grid.start) / step),
        b = round((y + dy - grid.floorY) / step);
      if (a < 0 || b < 0 || a > grid.cols || b > grid.rows) continue;
      const left = grid.data[grid.address(0, a, b)],
        right = grid.data[grid.address(1, a, b)];
      if (!left || !right || abs(left - right) > 0.03) continue;
      const difference = max(left, right) - x - dx;
      if (difference < -0.04 || difference > 0.45) continue;
      field[idx(i, j)] = max(0, difference - 0.0075);
      samples++;
    }
  if (samples < field.length * 0.63) return outline;
  // Smooth in lens coordinates, preserving positive relief while spreading the
  // transition across adjacent columns. The cut test stays on the old lens.
  for (let pass = 0; pass < 2; pass++) {
    const src = field.slice();
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        let sum = 0,
          weight = 0;
        for (let b = max(0, j - 1); b <= min(rows, j + 1); b++)
          for (let a = max(0, i - 1); a <= min(cols, i + 1); a++) {
            const w = (a === i ? 2 : 1) * (b === j ? 2 : 1);
            sum += w * src[idx(a, b)];
            weight += w;
          }
        const mean = sum / weight;
        field[idx(i, j)] = min(mean + 0.005, max(src[idx(i, j)], mean));
      }
  }
  const result: Contour = {
    ...outline,
    point(u, v, d) {
      const p = outline.point(u, v, d);
      const a = min(cols, max(0, u * cols)),
        b = min(rows, max(0, v * rows));
      const i = min(cols - 1, Math.floor(a)),
        j = min(rows - 1, Math.floor(b));
      const mix = (k: number) => (1 - a + i) * field[idx(i, k)] + (a - i) * field[idx(i + 1, k)];
      return [p[0] + (1 - b + j) * mix(j) + (b - j) * mix(j + 1), p[1], p[2]];
    },
  };
  if (key.userData.shared) {
    hits.set(key, result);
    cache.set(outline, hits);
  }
  return result;
}
