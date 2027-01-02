import * as T from 'three';
import { connected } from './LampIslands';
import { lensType } from './OpticsFit';
import { matchesCut, splitReviewedParts, type Partition } from './FactorySpoiler';
import { sectionSources } from './LampSectionSources';
import { chrFrontOpening } from './CHRLamps';
import type { Contour } from './LensSurface';

type End = 'front' | 'rear';
type Island = ReturnType<typeof connected>[number];
const { lerp, clamp } = T.MathUtils;
const cols = 44,
  rows = 10;
type Span = { low: number; high: number; start: number; stop: number };

// A quarter lamp looks very narrow viewed head-on. Use the major horizontal
// axis of the actual island, including its outboard return, for the section
// plane. Work on the two sides separately until the apertures agree.
function project(
  g: T.BufferGeometry,
  part: Island,
  sign: number,
  s: number,
  c: number,
  up: number,
  level: number,
  vertical: boolean,
) {
  const indices = g.index!.array,
    p = g.attributes.position;
  const vertices = new Map<number, T.Vector3>();
  const box = new T.Box3();
  for (const f of part.faces)
    for (let j = 3 * f; j < 3 * f + 3; j++) {
      const i = indices[j];
      if (vertices.has(i)) continue;
      const x = sign * p.getX(i),
        z = Math.abs(p.getZ(i));
      const d = c * x + s * z,
        y = p.getY(i);
      const v = new T.Vector3(c * z - s * x, level * y - up * d, level * d + up * y);
      if (vertical) v.set(v.y, -v.x, v.z);
      vertices.set(i, v);
      box.expandByPoint(v);
    }
  return { vertices, box };
}

type Projection = ReturnType<typeof project>;

// Intersect triangles with a vertical plane. Keep the furthest skin at each
// height, including when a sealed lens has a second, recessed sheet.
function section(
  indices: ArrayLike<number>,
  part: Island,
  map: Projection,
  left: number,
  width: number,
) {
  const lines = Array.from({ length: cols + 1 }, () => [] as Span[]);
  for (const f of part.faces) {
    const points = [0, 1, 2].map((j) => map.vertices.get(indices[f * 3 + j])!);
    points.sort((l, r) => l.x - r.x);
    const [a, b, d] = points;
    const end = Math.min(cols, Math.floor(((d.x - left) * cols) / width));
    if (d.x - a.x < 1e-8) continue;
    for (let k = Math.max(0, Math.ceil(((a.x - left) * cols) / width)); k <= end; k++) {
      const u = left + (k * width) / cols;
      const f = (u - a.x) / (d.x - a.x);
      const [l, r] = u < b.x ? [a, b] : [b, d];
      if (r.x - l.x < 1e-8) continue;
      const t = (u - l.x) / (r.x - l.x);
      const y0 = lerp(a.y, d.y, f),
        y1 = lerp(l.y, r.y, t);
      if (Math.abs(y0 - y1) < 1e-8) continue;
      const z0 = lerp(a.z, d.z, f),
        z1 = lerp(l.z, r.z, t);
      lines[k].push(
        y0 < y1
          ? { low: y0, high: y1, start: z0, stop: z1 }
          : { low: y1, high: y0, start: z1, stop: z0 },
      );
    }
  }
  return lines;
}
function outer(spans: Span[], y: number) {
  let depth = -Infinity;
  for (const v of spans)
    if (v.low - 1e-6 <= y && y <= v.high + 1e-6)
      depth = Math.max(depth, lerp(v.start, v.stop, clamp((y - v.low) / (v.high - v.low), 0, 1)));
  return depth;
}
function slice(
  g: T.BufferGeometry,
  a: Island,
  b: Island,
  sign: number,
  theta: number,
  pitch: number,
  rotate: boolean,
) {
  const c = Math.cos(theta),
    s = Math.sin(theta);
  const level = Math.cos(pitch),
    up = Math.sin(pitch);
  const p = project(g, a, sign, s, c, up, level, rotate),
    q = project(g, b, sign, s, c, up, level, rotate);
  if (p.box.min.distanceTo(q.box.min) > 0.02 || p.box.max.distanceTo(q.box.max) > 0.02) return;
  // Inset the first and last columns by a fraction of a millimetre to
  // avoid an ambiguous ray exactly along a tangent edge.
  const first = Math.max(p.box.min.x, q.box.min.x) + 0.0004;
  const width = Math.min(p.box.max.x, q.box.max.x) - 0.0004 - first;
  if (width < 0.044 || width > 0.89) return;
  const left = section(g.index!.array, a, p, first, width),
    right = section(g.index!.array, b, q, first, width);
  const columns: { low: number; high: number; face: number[] }[] = [];
  let bottom = Infinity,
    top = -Infinity;
  for (let k = 0; k <= cols; k++) {
    const A = left[k],
      B = right[k];
    if (!A.length || !B.length) return;
    const low = Math.max(Math.min(...A.map((w) => w.low)), Math.min(...B.map((w) => w.low)));
    const high = Math.min(Math.max(...A.map((w) => w.high)), Math.max(...B.map((w) => w.high)));
    if (high <= low) return;
    bottom = Math.min(bottom, low);
    top = Math.max(top, high);
    const face: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const y = lerp(low, high, clamp(j / rows, 0.018, 0.982));
      const a = outer(A, y),
        b = outer(B, y);
      if (!Number.isFinite(a + b) || Math.abs(a - b) > 0.022) return;
      const depth = Math.max(a, b);
      if (
        (j && Math.abs(depth - face[j - 1]) > 0.085) ||
        (k && Math.abs(depth - columns[k - 1].face[j]) > 0.075)
      )
        return;
      face.push(depth);
    }
    columns.push({ low, high, face });
  }
  const mid = columns[cols / 2].face[rows / 2],
    along = first + width / 2,
    rise = (top + bottom) / 2;
  const lateral = rotate ? -rise : along,
    vertical = rotate ? along : rise,
    d0 = level * mid - up * vertical;
  const x = c * d0 - s * lateral,
    z = c * lateral + s * d0,
    y = level * vertical + up * mid;
  const at = (u: number, v: number) => {
    const i = clamp(u, 0, 1) * cols,
      j = clamp(v, 0, 1) * rows;
    const l = columns[Math.floor(i)],
      r = columns[Math.ceil(i)];
    const f = i - Math.floor(i);
    const depth = (d: number[]) => lerp(d[Math.floor(j)], d[Math.ceil(j)], j - Math.floor(j));
    const low = lerp(l.low, r.low, f),
      high = lerp(l.high, r.high, f);
    return { low, high, depth: lerp(depth(l.face), depth(r.face), f) };
  };
  const contour: Contour & { sectionGrid: readonly [number, number] } = {
    sectionGrid: [cols, rows],
    x,
    y,
    z,
    width,
    height: top - bottom,
    bottom: a.bounds.min.y,
    point(u, v, relief) {
      const h = at(u, v);
      const depth = h.depth - mid + relief;
      const j = lerp(h.low, h.high, v) - rise;
      const i = (u - 0.5) * width;
      const dy = rotate ? i : j,
        t = rotate ? -j : i;
      const d = depth * level - dy * up;
      return [c * d - s * t, level * dy + up * depth, c * t + s * d];
    },
    inside(dx, dy, dz) {
      const d = c * dx + s * dz,
        t = c * dz - s * dx,
        h = dy * level - up * d;
      const u = (rotate ? h : t) / width + 0.5;
      if (u < 0 || u > 1) return false;
      const { low, high } = at(u, 0.5),
        v = ((rotate ? -t : h) + rise - low) / (high - low);
      return v >= 0 && v <= 1 && Math.abs(at(u, v).depth - mid - (d * level + up * dy)) < 0.028;
    },
  };
  return { contour, theta, pitch, vertical: rotate };
}
export function sectionPair(
  g: T.BufferGeometry,
  groups: Island[],
  end: End,
  seed: number,
  chrFront = false,
) {
  const a = groups.find((p) => p.faces[0] === seed);
  if (!a || a.bounds.min.z < 0.12 || a.faces.length > 10000) return;
  const { min, max } = a.bounds;
  const minB = new T.Vector3(min.x, min.y, -max.z),
    maxB = new T.Vector3(max.x, max.y, -min.z);
  const choices = groups.filter((p) => {
    const low = p.bounds.min.clone().sub(minB);
    const high = p.bounds.max.clone().sub(maxB);
    if (low.length() < 0.018 && high.length() < 0.018) return true;
    // A shifted tailgate can offset the entire matching shell. Require
    // the same topology size and agreement of both ends of the offset.
    return (
      p.faces.length === a.faces.length &&
      low.length() < 0.045 &&
      high.length() < 0.045 &&
      low.distanceTo(high) < 0.003
    );
  });
  if (choices.length !== 1) return;
  const b = choices[0],
    sign = end === 'front' ? -1 : 1;
  if (chrFront) {
    const primary = chrFrontOpening(a),
      opposite = chrFrontOpening(b);
    if (!primary || !opposite) return;
    // The clear sheet rolls from the grille around the wing. This axis
    // keeps the original faces directed outward along the entire opening.
    const pair = slice(g, primary, opposite, sign, 0.68, 0.32, false);
    if (!pair) return;
    return { ...pair, opposite: pair.contour, faces: a.faces.concat(b.faces) };
  }
  const p = g.attributes.position,
    mid = a.bounds.getCenter(new T.Vector3());
  let xx = 0,
    zz = 0,
    xz = 0;
  for (const f of a.faces)
    for (let j = f * 3; j < f * 3 + 3; j++) {
      const i = g.index!.getX(j),
        x = sign * (p.getX(i) - mid.x),
        z = p.getZ(i) - mid.z;
      xx += x * x;
      zz += z * z;
      xz += x * z;
    }
  const yaw = clamp(0.5 * Math.atan2(-2 * xz, zz - xx), -0.35, 1.31);
  const motion = b.bounds.min.clone().sub(minB);
  const shifted =
    motion.length() >= 0.018 ||
    b.bounds.max.distanceTo(maxB) >= 0.018 ||
    (motion.length() > 0.003 &&
      a.faces.length === b.faces.length &&
      motion.distanceTo(b.bounds.max.clone().sub(maxB)) < 0.003);
  for (const turn of [false, true])
    for (const pitch of [0, 0.3, -0.3, 0.66])
      for (const theta of new Set([yaw, yaw * 0.65, 0])) {
        const pair = slice(g, a, shifted ? a : b, sign, theta, pitch, turn);
        if (!pair) continue;
        const opposite = shifted ? slice(g, b, b, sign, theta, pitch, turn) : pair;
        if (!opposite) continue;
        if (shifted && !sameShape(pair.contour, opposite.contour)) continue;
        return { ...pair, opposite: opposite.contour, faces: a.faces.concat(b.faces) };
      }
}

function sameShape(a: Contour, b: Contour) {
  for (const u of [0, 0.25, 0.5, 0.75, 1])
    for (const v of [0, 0.5, 1]) {
      const p = a.point(u, v, 0),
        q = b.point(u, v, 0);
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.005) return false;
    }
  return true;
}

type Pair = NonNullable<ReturnType<typeof sectionPair>>;
type Data = { contour: Contour; opposite: Contour; theta: number; pitch: number };
const bank = new WeakMap<T.BufferGeometry, Data[]>();
function rangesFor(pairs: Pair[]) {
  const faces = pairs.flatMap((p) => p.faces).sort((a, b) => a - b);
  const ranges: number[] = [];
  for (const face of faces) {
    if (face === ranges.at(-1)) ranges[ranges.length - 1]++;
    else ranges.push(face, face + 1);
  }
  return ranges;
}
function role(end: End, name: string) {
  if (end === 'rear')
    return name.startsWith('glass_') || name.includes('_lens')
      ? 'glass_tail_cover'
      : 'taillight_section';
  return /^(glass_|headlight_cover)|_lens$|_headlight_cover$/.test(name)
    ? 'headlight_cover_section'
    : 'headlight_section';
}

// Distances along the measured section normal. A shallower insert reduces
// the crown at grazing angles while leaving the fitted outline untouched.
function pocketFor(id: string, lens: string) {
  // The GT86 loses its stock bowl with the cover. Seat the new clear edge
  // flush in that open cavity, with the reflector recessed by 6 mm.
  if (id === 'toyogt86standard' && lens === 'headlight_cover_section')
    return { bed: -0.006, height: 0.006 };
  // The Giulietta retains a chrome liner within 3 mm of the glass.
  if (id === 'alfgiulietta' && lens === 'headlight_recovered')
    return { bed: -0.0015, height: 0.0045 };
  // On the C-HR the liner almost touches both covers.
  if (id === 'toyc-hr') return { bed: 0.0005, height: 0.004 };
}
// At load, keep the non-lamp content of a shared primitive on its source
// node. Both the original and the edit then share immutable compact buffers.
export function bindSections(body: T.Group, id: string) {
  const spec = sectionSources[id];
  if (!spec) return;
  const splits = new Map<string, Partition>();
  const fits: { node: T.Mesh; label: string; whole: boolean; pairs: Pair[] }[] = [];
  for (const end of ['front', 'rear'] as const) {
    const key = spec[end];
    if (!key) continue;
    const [name, n, count, hash, ...seeds] = key;
    const node = body.getObjectByName(name);
    if (
      !(node instanceof T.Mesh) ||
      !node.visible ||
      !matchesCut(node.geometry, [name, n, count, hash, []])
    )
      continue;
    node.updateWorldMatrix(true, false);
    if (!body.matrixWorld.clone().invert().multiply(node.matrixWorld).equals(new T.Matrix4()))
      continue;
    const groups = connected(node.geometry);
    const pairs: Pair[] = [];
    for (const [seed, x, y, z] of seeds) {
      const pair = sectionPair(
        node.geometry,
        groups,
        end,
        seed,
        id === 'toyc-hr' && end === 'front',
      );
      if (!pair) break;
      const s = pair.contour;
      if (Math.hypot(s.x * 1000 - x, s.y * 1000 - y, s.z * 1000 - z) > 9) break;
      pairs.push(pair);
    }
    if (!pairs.length || pairs.length !== seeds.length) continue;
    const ranges = rangesFor(pairs);
    const whole = ranges.length === 2 && ranges[0] === 0 && ranges[1] === count;
    const label = whole && lensType(name) === end ? name : role(end, name);
    if (label !== name && body.getObjectByName(label)) continue;
    if (!whole) {
      const split: Partition = splits.get(name) ?? [name, n, count, hash, {}];
      split[4][label] = ranges;
      splits.set(name, split);
    }
    fits.push({ node, label, whole, pairs });
  }
  if (splits.size && !splitReviewedParts(body, [...splits.values()])) return;
  for (const { node, label, whole, pairs } of fits) {
    if (whole) node.name = label;
    const lens = body.getObjectByName(label) as T.Mesh;
    // Only recessed cavities can accept the whole 9 mm insert. The
    // Giulietta keeps a separate chrome liner behind the front sheet.
    const flushCover =
      whole &&
      ((label === 'headlight_recovered' && id !== 'alfgiulietta') ||
        label === 'headlight_s2000' ||
        (id === 'alfgiulietta' && label === 'taillight_recovered'));
    const pocket = pocketFor(id, label);
    bank.set(
      lens.geometry,
      pairs.map(({ contour, opposite, theta, pitch }) => ({
        contour: { ...contour, flushCover, pocket },
        opposite: { ...opposite, flushCover, pocket },
        theta,
        pitch,
      })),
    );
  }
}
export function sectionBank(body: T.Group, id: string, end: End) {
  const key = sectionSources[id]?.[end];
  if (!key) return;
  for (const label of [key[0], role(end, key[0])]) {
    const lens = body.getObjectByName(label);
    if (!(lens instanceof T.Mesh) || !lens.visible) continue;
    const pairs = bank.get(lens.geometry);
    if (!pairs) continue;
    // On the GT86 the stock projectors and bowls are a separate primitive
    // behind the clear cover. Replace both together or leave both intact.
    if (id === 'toyogt86standard' && end === 'front') {
      const backing = body.getObjectByName('headlight_5');
      if (
        !(backing instanceof T.Mesh) ||
        !backing.visible ||
        !matchesCut(backing.geometry, ['headlight_5', 10004, 12224, 2300043432, []])
      )
        return;
      backing.updateWorldMatrix(true, false);
      if (!body.matrixWorld.clone().invert().multiply(backing.matrixWorld).equals(new T.Matrix4()))
        return;
      return { lens, pairs, backing };
    }
    return { lens, pairs };
  }
}
