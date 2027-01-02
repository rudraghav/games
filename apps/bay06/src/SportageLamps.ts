import * as T from 'three';
import { matchesCut, type Cut } from './FactorySpoiler';
import { connected } from './LampIslands';
import { sectionPair } from './LampSections';
import type { Contour } from './LensSurface';
import { tailGlass } from './TailGlass';
import type { Car } from './model';

// The SL uses one primitive for four red surrounds and a second for
// their clear inserts. Neither surface on its own spans the aperture.
const surround: Cut = ['glass_34', 775, 684, 3726585709, []];
const clear: Cut = ['glass_35', 122, 134, 2306229678, []];
const seals: Cut = ['trim_29', 91, 80, 1020827925, []];

function source(body: T.Group, cut: Cut) {
  const m = body.getObjectByName(cut[0]);
  if (!(m instanceof T.Mesh) || !m.visible || !matchesCut(m.geometry, cut)) return;
  m.updateWorldMatrix(true, false);
  if (!body.matrixWorld.equals(m.matrixWorld)) return;
  return m as T.Mesh<T.BufferGeometry>;
}

// The weatherstrip curves out by 6 mm along the tailgate. Intersect
// both edges at each change of height and keep even the recessed walls
// on the correct side of the moving joint.
function splitLine(g: T.BufferGeometry, side: number) {
  const strip = connected(g).find(
    ({ faces, bounds }) => faces.length === 32 && bounds.min.y > 1 && bounds.min.z * side > 0.6,
  );
  if (!strip) return;
  const p = g.attributes.position;
  const edges = strip.faces.flatMap((f) =>
    [0, 1, 2].map((j) => {
      const i = g.index!.getX(f * 3 + j),
        k = g.index!.getX(f * 3 + ((j + 1) % 3));
      return [p.getY(i), p.getY(k), p.getZ(i) * side, p.getZ(k) * side];
    }),
  );
  const levels = [...new Set(edges.map((e) => e[0]))].sort((a, b) => a - b);
  const line = levels.map((y) => {
    const values = edges
      .filter(([a, b]) => a !== b && (y - a) * (y - b) <= 0)
      .map(([a, b, s, t]) => T.MathUtils.lerp(s, t, (y - a) / (b - a)));
    return { y, low: Math.min(...values), high: Math.max(...values) };
  });
  if (
    line.length < 2 ||
    Math.abs(line[0].y - 1.022) > 0.003 ||
    Math.abs(line.at(-1)!.y - 1.195) > 0.003 ||
    line[0].low < 0.614 ||
    line.at(-1)!.high > 0.627 ||
    line.some((q) => !Number.isFinite(q.low + q.high) || q.high - q.low > 0.004)
  )
    return;
  return (f: Contour, outside: boolean) => ({
    ...f,
    flushCover: true,
    point(u: number, v: number, relief: number): [number, number, number] {
      const [x, y, z] = f.point(u, v, relief);
      const height = y + f.y;
      let i = 1;
      while (i < line.length - 1 && line[i].y < height) i++;
      const a = line[i - 1],
        b = line[i];
      const key = outside ? 'high' : 'low';
      const limit =
        T.MathUtils.lerp(a[key], b[key], T.MathUtils.clamp((height - a.y) / (b.y - a.y), 0, 1)) -
        f.z;
      return [x, y, outside ? Math.max(z, limit + 0.00035) : Math.min(z, limit - 0.00035)];
    },
  });
}

// Join only matching edge vertices on a private measuring surface. The
// two materials have independent Draco quantisation. A wider weld risks
// bridging the painted gap between the hatch and the fixed quarter.
function measure(red: T.BufferGeometry, insert: T.BufferGeometry, strip: T.BufferGeometry) {
  const left = splitLine(strip, 1),
    right = splitLine(strip, -1);
  if (!left || !right) return;
  const a = red.attributes.position,
    b = insert.attributes.position;
  const shell = Array.from({ length: a.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(a, i),
  );
  const points = shell.flatMap((v) => v.toArray());
  const v = new T.Vector3();
  let seam = 0;
  for (let i = 0; i < b.count; i++) {
    v.fromBufferAttribute(b, i);
    const q = shell.find((p) => p.distanceToSquared(v) < 1e-8);
    if (q) seam++;
    points.push(...(q ?? v).toArray());
  }
  if (seam !== 88) return;
  const joined = new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(points, 3))
    .setIndex([...red.index!.array, ...Array.from(insert.index!.array, (n) => n + a.count)]);
  const groups = connected(joined);
  if (groups.length !== 4) return;
  const pairs = [];
  for (const [seed, size, x, y, z] of [
    [0, 190, 2.087, 1.112, 0.52],
    [300, 219, 1.874, 1.117, 0.784],
  ]) {
    const pair = sectionPair(joined, groups, 'rear', seed);
    if (!pair || pair.faces.length !== 2 * size) return;
    const { contour, opposite } = pair;
    if (Math.hypot(contour.x - x, contour.y - y, contour.z - z) > 0.005) return;
    // Both shells open into a deep cavity behind the cover. Recess the
    // bed by 9 mm so the replacement lens stays on the original surface.
    pairs.push({
      contour: left(contour, seed === 300),
      opposite: right(opposite, seed === 300),
    });
  }
  return pairs;
}
type Pairs = NonNullable<ReturnType<typeof measure>>;
const cache = new WeakMap<
  T.BufferGeometry,
  { insert: T.BufferGeometry; strip: T.BufferGeometry; pairs: Pairs; revisions: string }
>();

export function sportageLamps(body: T.Group, c: Car) {
  if (c.model !== 'kiasportagesl') return;
  const lens = source(body, surround),
    backing = source(body, clear);
  const strip = source(body, seals)?.geometry;
  if (!lens || !backing || !strip) return;
  const red = lens.geometry,
    insert = backing.geometry;
  const revisions = [red, insert, strip]
    .map((g) => {
      const p = g.attributes.position;
      return 'data' in p ? p.data.version : p.version;
    })
    .join('/');
  let result = cache.get(red);
  if (result?.insert !== insert || result.strip !== strip || result.revisions !== revisions) {
    const pairs = measure(red, insert, strip);
    if (!pairs) return;
    result = { insert, strip, pairs, revisions };
    cache.set(red, result);
  }
  // Only the edit clone changes roles. Keep the original geometry,
  // order, hierarchy and materials intact for subsequent stock builds.
  lens.name = 'taillight_section';
  backing.name = 'glass_tail_cover';
  if (c.tailStyle === 'Stock') {
    lens.material = tailGlass(c.model, lens, c.lamps) ?? lens.material;
    backing.material = new T.MeshPhysicalMaterial({
      color: '#b7bcc0',
      clearcoat: 1,
      clearcoatRoughness: 0.11,
      metalness: 0.36,
      roughness: 0.23,
      side: T.DoubleSide,
    });
    lens.userData.tab = backing.userData.tab = 'Lights';
  }
  return { lens, backing, pairs: result.pairs };
}
