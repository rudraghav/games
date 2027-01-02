import * as T from 'three';
import type { Car } from './model';
import { fitTailSections } from './RogueTail';
import type { Contour } from './LensSurface';

const { clamp, lerp } = T.MathUtils;
type Point = Contour['point'];
type Sheet = { arrow: Point; blade: Point };
const centre: [number, number, number] = [2.19, 0.885, 0.7];
const slope = 0.633,
  gain = 1 / Math.hypot(1, slope);
const cache = new WeakMap<T.BufferGeometry, { trim: T.BufferGeometry; sheet: Sheet }>();

// Use the same diagonal section as scans/prius.py. The body turns past
// its widest point here, so a purely axial trace would miss the side.
function outline(descending: boolean, u: number, v: number) {
  if (descending) {
    const y = lerp(0.938, 0.695, u);
    return [0.875 + 0.2 * (y - 0.959) + 0.072 * (v - 0.5), y];
  }
  const w = lerp(0.482, 1.158, u);
  const bottom = 0.922 + 0.13 * (w - 0.602) + 0.426 * Math.max(0.588 - w, 0);
  const top = 1.066 + 0.025 * (w - 0.583) - 0.74 * Math.max(0.599 - w, 0);
  // At the turn the lower rim steps up under the end of the chrome.
  const bevel = 0.01 * (1 - T.MathUtils.smoothstep(Math.abs(w - 0.945), 0.004, 0.024));
  return [w, lerp(bottom + 0.006 + bevel, top - 0.006, v)];
}

// The chrome stripe is a cut through the red skin. Its triangles complete
// the glass seat. Ignore non-lamp chrome on the centreline and lower hatch.
function pairedDepth(lens: T.BufferGeometry, trim: T.BufferGeometry) {
  // Cache the inverse of each triangle's 2D edges for barycentric
  // interpolation. The depth grids below are the only retained buffers.
  const faces: {
    minW: number;
    maxW: number;
    minY: number;
    maxY: number;
    wa: number;
    ya: number;
    sw: number;
    sy: number;
    tw: number;
    ty: number;
    xa: number;
    ab: number;
    ac: number;
    positive: boolean;
  }[] = [];
  for (const geom of [lens, trim]) {
    const p = geom.attributes.position,
      ix = geom.index!;
    const w = (i: number) => Math.abs(p.getZ(i)) - slope * (p.getX(i) - centre[0]);
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i),
        b = ix.getX(i + 1),
        c = ix.getX(i + 2);
      const wa = w(a),
        wb = w(b),
        wc = w(c),
        ya = p.getY(a),
        yb = p.getY(b),
        yc = p.getY(c);
      const u = wb - wa,
        v = wc - wa,
        r = yb - ya,
        t = yc - ya,
        det = u * t - v * r;
      if (Math.abs(det) < 1e-12 || Math.max(wa, wb, wc) < 0.47) continue;
      const xa = p.getX(a);
      faces.push({
        minW: Math.min(wa, wb, wc),
        maxW: Math.max(wa, wb, wc),
        minY: Math.min(ya, yb, yc),
        maxY: Math.max(ya, yb, yc),
        wa,
        ya,
        sw: t / det,
        sy: -v / det,
        tw: -r / det,
        ty: u / det,
        xa,
        ab: p.getX(b) - xa,
        ac: p.getX(c) - xa,
        positive: p.getZ(a) > 0,
      });
    }
  }
  return (w: number, y: number) => {
    let left = 0,
      right = 0;
    for (const f of faces) {
      if (w < f.minW || w > f.maxW || y < f.minY || y > f.maxY) continue;
      const dw = w - f.wa,
        dy = y - f.ya;
      const s = dw * f.sw + dy * f.sy,
        t = dw * f.tw + dy * f.ty;
      if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
      const x = f.xa + s * f.ab + t * f.ac;
      if (f.positive) left = Math.max(left, x);
      else right = Math.max(right, x);
    }
    return left && right && Math.abs(left - right) < 0.002 ? Math.max(left, right) : undefined;
  };
}

function sample(descending: boolean, depth: ReturnType<typeof pairedDepth>): Point | undefined {
  const n = descending ? 28 : 78,
    m = 12,
    stride = n + 1;
  const grid = new Float32Array(stride * (m + 1));
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const [w, y] = outline(descending, i / n, j / m);
      const x = depth(w, y);
      if (x === undefined) return;
      grid[j * stride + i] = x;
    }
  return (u, v, d) => {
    u = clamp(u, 0, 1);
    v = clamp(v, 0, 1);
    const [w, y] = outline(descending, u, v);
    const i = Math.min(n - 1, Math.floor(u * n)),
      j = Math.min(m - 1, Math.floor(v * m));
    const at = (k: number) => lerp(grid[k], grid[k + 1], u * n - i);
    const base = j * stride + i;
    const dx = lerp(at(base), at(base + stride), v * m - j) - centre[0] + gain * d;
    return [dx, y - centre[1], w + slope * dx - centre[2]];
  };
}

function original(body: T.Group, name: string, count: number, faces: number) {
  const mesh = body.getObjectByName(name);
  if (!(mesh instanceof T.Mesh) || !mesh.visible) return;
  const g = mesh.geometry as T.BufferGeometry;
  if (g.attributes.position?.count !== count || g.index?.count !== faces * 3) return;
  for (let node: T.Object3D | null = mesh; node && node !== body; node = node.parent) {
    if (
      node.position.lengthSq() ||
      Math.abs(node.quaternion.w) !== 1 ||
      node.scale.x !== 1 ||
      node.scale.y !== 1 ||
      node.scale.z !== 1
    )
      return;
  }
  return mesh;
}

export function replacePriusTail(body: T.Group, c: Car) {
  if (c.model !== 'fuelprius' || c.tailStyle === 'Stock') return false;
  const lens = original(body, 'taillight_11', 1276, 1896),
    trim = original(body, 'chrome_5', 361, 418);
  if (!lens || !trim) return false;
  const stored = cache.get(lens.geometry);
  let sheet = stored?.trim === trim.geometry ? stored?.sheet : undefined;
  if (!sheet) {
    const depth = pairedDepth(lens.geometry, trim.geometry);
    const arrow = sample(false, depth),
      blade = sample(true, depth);
    if (!arrow || !blade) return false;
    sheet = { arrow, blade };
    cache.set(lens.geometry, { trim: trim.geometry, sheet });
  }
  // This lamp is the body skin itself. Keep its uncut boundary as the
  // dark rubber carrier, including when the user offsets the assembly.
  lens.material = new T.MeshStandardMaterial({
    color: '#1b0c12',
    roughness: 0.3,
    metalness: 0.36,
    side: T.DoubleSide,
  });
  fitTailSections(body, c, centre, 0.695, [
    { point: sheet.arrow, width: 0.716, height: 0.126 },
    { point: sheet.blade, width: 0.245, height: 0.069 },
  ]);
  return true;
}
