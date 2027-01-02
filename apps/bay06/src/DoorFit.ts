import * as T from 'three';
import type { Vehicle } from './model';

type SidePane = { piece: { box: T.Box3 }; zone: number };

// Roles are reviewed per body. Do not infer a hidden rear door from the
// number of windows, or a coupe from a single surviving handle.
// The last two columns are corrections in mm measured against the
// painted shoulder and sill after the pull and axle offsets are known.
export const doorBodies: Record<
  string,
  [paintOrTrim: string, doorsPerSide: 1 | 2, edgeMM?: number, sillMM?: number]
> = {
  abarth500: ['chrome_2', 1, 0, 17],
  alf8ccompetizione: ['trim_12', 1],
  artscalosuperelletra: ['trim_15', 1],
  audiquattrour: ['trim_14', 1, -18, 17],
  ausminicooper: ['trim_37', 1],
  bmw733iclassic: ['body_8', 2],
  bugaveyrongrandsportvitesse: ['body_4', 1],
  buigsx455: ['trim_22', 1],
  cadcts: ['trim_29', 2],
  camaropt70: ['body_0', 1],
  cheaveo: ['body_0', 2],
  checamarofifthgeneratio: ['body_0', 1],
  chechevelle: ['chrome_10', 1],
  chemontecarloss: ['body_12', 1],
  chevcamaross: ['body_0', 1],
  chevelcaminostandard: ['chrome_4', 1],
  dodchallengerdemon: ['trim_28', 1, 0, 17],
  fordxr386: ['trim_16', 1],
  honcity6: ['chrome_20', 2, 0, 17],
  honds2000standard: ['body_0', 1],
  hyukonaelectric: ['chrome_0', 2, 0, 41],
  hyunsonata09: ['chrome_20', 2],
  jiotcaspitaclassic: ['trim_7', 1],
  lad2101: ['trim_4', 2],
  lada2104classic: ['body_5', 2],
  ladsamara2108: ['body_17', 1],
  lexulc500: ['trim_9', 1],
  lotemira: ['body_37', 1],
  mercmontegoclassic: ['trim_11', 1],
  mitlancerevolutionx: ['body_8', 2, -18],
  mitlancerex: ['body_12', 2],
  mustang05gt: ['body_16', 1],
  niskenmeri: ['chrome_18', 1],
  'nisskyliner33gt-r': ['trim_49', 1, 46, 17],
  nisskylinewagon: ['body_29', 2],
  peu205gti: ['body_12', 1],
  ponfirebirdtransam: ['chrome_29', 1],
  por911gt3r: ['body_9', 1],
  toycresta: ['body_4', 2],
  toymarkii: ['trim_4', 2, 0, 41],
  toyogt86standard: ['body_0', 1, -28],
  vol850btcc: ['trim_2', 2, -18, 17],
  volbeetle: ['chrome_0', 1, 0, 17],
};

const aligned = (a: T.Box3, b: T.Box3) =>
  Math.abs(a.min.x - b.min.x) < 0.035 &&
  Math.abs(a.max.x - b.max.x) < 0.035 &&
  Math.abs(a.min.y - b.min.y) < 0.025 &&
  Math.abs(a.max.y - b.max.y) < 0.035;

// A paint buffer can also contain both pulls, mirrors and door skins.
// Collect connected islands around the belt, preserving the source mesh.
function handles(mesh: T.Mesh, width: number, glass: T.Box3[]) {
  const p = mesh.geometry.attributes.position,
    index = mesh.geometry.index;
  if (!p || !index) return [];
  const low = Math.min(...glass.map((v) => v.min.y)) - 0.31,
    high = Math.max(...glass.map((v) => v.min.y)) + 0.03;
  const first = glass[0].min.x,
    last = Math.max(...glass.map((v) => v.max.x));
  const roots = new Int32Array(p.count);
  const weld = new Map<string, number>();
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    roots[i] = i;
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (
      v.x < first - 0.2 ||
      v.x > last + 0.3 ||
      v.y < low ||
      v.y > high ||
      Math.abs(v.z) < width * 0.36
    )
      continue;
    const k = v
      .toArray()
      .map((q) => Math.round(q * 3000))
      .join('/');
    const existing = weld.get(k);
    if (existing === undefined) weld.set(k, i);
    else roots[i] = existing;
  }
  const root = (i: number) => {
    while (roots[i] !== i) {
      roots[i] = roots[roots[i]];
      i = roots[i];
    }
    return i;
  };
  for (let j = 0; j < index.count; j += 3) {
    const a = root(index.getX(j));
    roots[root(index.getX(j + 1))] = a;
    roots[root(index.getX(j + 2))] = a;
  }
  const islands = new Map<number, T.Box3>();
  for (const i of weld.values()) if (!islands.has(root(i))) islands.set(root(i), new T.Box3());
  for (let i = 0; i < p.count; i++) {
    const box = islands.get(root(i));
    if (box) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  }
  const candidates = [...islands.values()].filter((b) => {
    const size = b.getSize(new T.Vector3());
    return (
      size.x > 0.077 &&
      size.x < 0.275 &&
      size.y > 0.008 &&
      size.y < 0.105 &&
      size.z < 0.11 &&
      size.x > size.y * 1.32 &&
      Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) > width * 0.412 &&
      Math.min(Math.abs(b.min.z), Math.abs(b.max.z)) > width * 0.348 &&
      glass.some(
        (a) =>
          Math.abs(a.max.x - b.max.x) < 0.278 &&
          a.min.y - b.max.y > 0.012 &&
          a.min.y - b.max.y < 0.242 &&
          b.max.x - a.min.x > 0.46,
      )
    );
  });
  const paired = candidates.filter(
    (a) =>
      a.min.z > 0 &&
      candidates.some(
        (b) =>
          b.max.z < 0 &&
          aligned(a, b) &&
          Math.abs(a.max.z + b.min.z) < 0.026 &&
          Math.abs(a.min.z + b.max.z) < 0.026,
      ),
  );
  const result: T.Box3[] = [];
  for (const a of paired.sort((a, b) => b.max.z - a.max.z))
    if (!result.some((h) => Math.abs(h.max.x - a.max.x) < 0.3)) result.push(a);
  return result.sort((a, b) => a.min.x - b.min.x);
}

export function fitDoorLines(parts: SidePane[], info: Vehicle, source: T.Group) {
  if (
    info.open ||
    !Object.hasOwn(doorBodies, info.id) ||
    source.getObjectByName('door_l') ||
    source.getObjectByName('door_r')
  )
    return;
  const [name, count, edgeMM = 0, sillMM = 0] = doorBodies[info.id];
  const mesh = source.getObjectByName(name),
    front = source.getObjectByName('wheel_fl'),
    rear = source.getObjectByName('wheel_rl');
  if (!(mesh instanceof T.Mesh) || !mesh.visible || !front || !rear) return;
  const [left, right] = [2, 3].map((zone) =>
    parts
      .filter((p) => p.zone === zone)
      .map((p) => p.piece.box)
      .filter((b) => b.max.x - b.min.x > 0.315 && b.max.y - b.min.y > 0.155)
      .sort((a, b) => a.min.x - b.min.x),
  );
  if (
    left.length < count ||
    left.length !== right.length ||
    left.length > 4 ||
    left.some((a, i) => !aligned(a, right[i]))
  )
    return;
  const pulls = handles(mesh, info.width, left);
  if (pulls.length !== count) return;
  const [a, b] = left,
    first = pulls[0],
    last = pulls[count - 1],
    back = left[count - 1];
  if (Math.abs(first.max.x - a.max.x) > 0.278 || Math.abs(last.max.x - back.max.x) > 0.278) return;
  if (
    count === 2 &&
    (Math.abs(last.max.y - first.max.y) > 0.135 ||
      last.max.x - first.max.x < 0.625 ||
      last.max.x - first.max.x > 1.42 ||
      b.min.x < a.max.x - 0.125)
  )
    return;
  const start = Math.max(a.min.x - 0.047, front.position.x + info.arch + 0.085);
  const divider = count === 2 ? Math.max(first.max.x + 0.052, (a.max.x + b.min.x) / 2) : 0;
  const edge = Math.max(last.max.x + 0.059, back.max.x + 0.024),
    end = edge + edgeMM / 1000;
  const base = info.arch + 0.047 + sillMM / 1000;
  if (
    start > a.min.x + 0.11 ||
    end - start < (count === 1 ? 0.77 : 1.39) ||
    end > rear.position.x + 0.085
  )
    return;
  if (
    count === 2 &&
    (divider - start < 0.607 || end - divider < 0.607 || last.min.x - divider < 0.33)
  )
    return;
  const tail = left[left.length - 1];
  const belt = new T.Vector4(
    a.min.y - 0.016,
    tail.min.y - 0.016,
    Math.max(edge, end, tail.max.x),
    info.width * 0.348,
  );
  const clearance = Math.max(0.081, edge - (rear.position.x - info.arch) - 0.082);
  const returnX =
    Math.min(edge, rear.position.x - info.arch - clearance) + Math.min(edgeMM, 0) / 1000;
  if (
    returnX - (count === 1 ? start : divider) < 0.38 ||
    base > belt.x - 0.245 ||
    belt.y - belt.x > 0.185 ||
    belt.y - belt.x < -0.09
  )
    return;
  const rails = {
    doors: new T.Vector4(start, divider, end, base),
    returnX,
    belt,
    single: count === 1,
  };
  if (onShell(source, rails)) return rails;
}

type Rails = { doors: T.Vector4; belt: T.Vector4; returnX: number; single: boolean };

// Check both sides against the stored body triangles. Only look at the
// cells crossed by a seam. A position crossing an arch or missing the
// outside panel on either side suppresses the complete proposed layout.
function onShell(source: T.Group, { doors: d, belt: b, returnX, single }: Rails) {
  type Probe = { x: number; y: number; sides: number };
  const grid = new Map<number, Probe[]>();
  const upper = (x: number) =>
    T.MathUtils.lerp(b.x, b.y, T.MathUtils.clamp((x - d.x) / (b.z - d.x), 0, 1));
  const add = (x: number, y: number) => {
    const k = Math.floor(x * 10) * 100 + Math.floor(y * 10);
    const cell = grid.get(k) ?? [];
    cell.push({ x, y, sides: 0 });
    grid.set(k, cell);
  };
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const lead = d.x - 0.022 * Math.sin(t * Math.PI) + 0.046 * (1 - t) ** 6;
    const tail = T.MathUtils.lerp(returnX, d.z, T.MathUtils.smoothstep(t, 0.01, 0.66));
    const panel = (x: number) => add(x, T.MathUtils.lerp(d.w, upper(x), t));
    panel(lead);
    panel(tail);
    if (!single) panel(d.y + 0.016 * (1 - t));
    add(T.MathUtils.lerp(d.x + 0.046, returnX, t), d.w);
    const x = T.MathUtils.lerp(d.x, b.z, t);
    add(x, upper(x));
  }
  source.traverseVisible((n) => {
    if (!(n instanceof T.Mesh)) return;
    const tyre = n.name.startsWith('tire') && n.parent?.name.startsWith('wheel_');
    if (!tyre && !n.name.startsWith('body')) return;
    const p = tyre
        ? n.geometry.attributes.position.clone().applyMatrix4(n.matrixWorld)
        : n.geometry.attributes.localCar,
      idx = n.geometry.index;
    if (!p || !idx) return;
    for (let j = 0; j < idx.count; j += 3) {
      const a = idx.getX(j),
        u = idx.getX(j + 1),
        v = idx.getX(j + 2);
      const az = p.getZ(a),
        uz = p.getZ(u),
        vz = p.getZ(v);
      if (Math.max(Math.abs(az), Math.abs(uz), Math.abs(vz)) < b.w) continue;
      const ax = p.getX(a),
        ux = p.getX(u),
        vx = p.getX(v);
      const x0 = Math.max(d.x - 0.025, Math.min(ax, ux, vx)),
        x1 = Math.min(b.z, Math.max(ax, ux, vx));
      if (x0 > x1) continue;
      const ay = p.getY(a),
        uy = p.getY(u),
        vy = p.getY(v);
      const y0 = Math.max(d.w, Math.min(ay, uy, vy)),
        y1 = Math.min(Math.max(b.x, b.y), Math.max(ay, uy, vy));
      if (y0 > y1) continue;
      const ex = ux - ax,
        ey = uy - ay,
        fx = vx - ax,
        fy = vy - ay,
        det = ex * fy - fx * ey;
      if (Math.abs(det) < 1e-11) continue;
      for (let i = Math.floor(x0 * 10); i <= Math.floor(x1 * 10); i++)
        for (let r = Math.floor(y0 * 10); r <= Math.floor(y1 * 10); r++) {
          const cell = grid.get(i * 100 + r);
          if (!cell) continue;
          for (const q of cell) {
            if (q.sides === 3 && !tyre) continue;
            const s = ((q.x - ax) * fy - (q.y - ay) * fx) / det,
              t = ((q.y - ay) * ex - (q.x - ax) * ey) / det;
            if (s < 0 || t < 0 || s + t > 1) continue;
            const z = az + (uz - az) * s + (vz - az) * t;
            // Reject a projected tyre even if paint exists deeper in the arch.
            if (Math.abs(z) > b.w) q.sides |= tyre ? 4 : z > 0 ? 1 : 2;
          }
        }
    }
  });
  for (const cell of grid.values()) if (cell.some((q) => q.sides !== 3)) return false;
  return true;
}
