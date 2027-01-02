import * as T from 'three';
import type { Car } from './model';

// The inboard arch is a second opening above the low nose, separate from
// the wheel cutout on the outside. Match the two edges by their XY stations
// in millimetres, then build from the actual unrounded, referenced vertices.
type Station = [x: number, y: number];
const arch: Station[] = [
  [-1847, 662],
  [-1819, 801],
  [-1758, 884],
  [-1607, 955],
  [-1431, 1013],
  [-1288, 995],
  [-1158, 950],
  [-1029, 876],
  [-926, 701],
];
const deck: Station[] = [
  arch[0],
  [-1703, 673],
  [-1589, 690],
  [-1443, 706],
  [-1314, 708],
  [-1185, 704],
  [-1055, 701],
  arch[arch.length - 1],
];

function opening(g: T.BufferGeometry, side: number) {
  // The donor's centreline is 90 mm to the right of the scene origin.
  const plane = side > 0 ? 0.59349 : -0.77385;
  const p = g.attributes.position,
    index = g.index;
  const anchors = new Map<string, T.Vector3>();
  for (let i = 0; i < (index?.count ?? p.count); i++) {
    const k = index ? index.getX(i) : i;
    if (Math.abs(p.getZ(k) - plane) > 0.0001) continue;
    const key = Math.round(p.getX(k) * 1000) + '/' + Math.round(p.getY(k) * 1000);
    if (!anchors.has(key)) anchors.set(key, new T.Vector3().fromBufferAttribute(p, k));
  }
  const find = (rows: Station[]) => rows.flatMap(([x, y]) => anchors.get(x + '/' + y) ?? []);
  const top = find(arch),
    bottom = find(deck);
  if (top.length !== arch.length || bottom.length !== deck.length) return;
  return { top, bottom, side };
}

function height(points: T.Vector3[], x: number) {
  const end = points.findIndex((p) => p.x >= x);
  if (end === 0) return points[0].y;
  const a = points[end - 1],
    b = points[end];
  return T.MathUtils.lerp(a.y, b.y, (x - a.x) / (b.x - a.x));
}

function cheek({ top, bottom, side }: NonNullable<ReturnType<typeof opening>>) {
  const positions: number[] = [],
    faces: number[] = [];
  const stations = Array.from(new Set([...top, ...bottom].map((p) => p.x))).sort((a, b) => a - b);
  const steps = 16;
  const z = top[0].z;
  const boundary: number[] = [];
  let previous: number[] = [];
  function column(x: number, tip = false) {
    const lower = height(bottom, x),
      upper = height(top, x);
    const span = upper - lower;
    const start = positions.length / 3;
    const next: number[] = [];
    if (tip) positions.push(x, lower, z);
    else boundary.push(start);
    for (let j = 0; j <= steps; j++) {
      if (!tip) {
        // A rounded foot rolls up from the nose surface. The crown is
        // tangent to the inboard face, with no bulge into the tyre envelope.
        const t = j / steps,
          bend = (1 - t) ** 2;
        const rise = span * t * t * (2 - t);
        const inset = span * 0.26 * bend * (1 + 0.5 * t);
        // Tuck the lower seam just below the deck's smoothing deviation.
        const overlap = Math.min(0.0007, 0.024 * span) * bend;
        positions.push(x, lower + rise - overlap, z - side * inset);
      }
      next.push(tip ? start : start + j);
      if (!previous.length || !j) continue;
      const a = previous[j - 1],
        b = next[j - 1],
        c = previous[j],
        d = next[j];
      if (a !== c) faces.push(a, b, c);
      if (b !== d) faces.push(b, d, c);
    }
    previous = next;
  }
  column(stations[0], true);
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i],
      n = Math.ceil((b - a) / 0.022);
    for (let j = 1; j < n; j++) column(T.MathUtils.lerp(a, b, j / n));
    column(b, i === stations.length - 1);
  }
  if (side > 0)
    for (let i = 0; i < faces.length; i += 3) [faces[i], faces[i + 1]] = [faces[i + 1], faces[i]];
  const g = new T.BufferGeometry();
  g.setIndex(faces);
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('localCar', g.attributes.position.clone());
  g.computeVertexNormals();
  const normals = g.attributes.normal;
  for (const start of boundary) {
    const tangent = new T.Vector3(normals.getX(start), normals.getY(start), 0).normalize();
    normals.setXYZ(start, tangent.x, tangent.y, 0);
    normals.setXYZ(start + steps, 0, 0, -side);
  }
  return g;
}

export function dressGTOneFenders(body: T.Group, c: Car) {
  if (
    c.model !== 'toyogt-onets020' ||
    c.bodySurface === 'Original' ||
    body.getObjectByName('body_gtone_cheek_l')
  )
    return;
  const donor = body.getObjectByName('body_0');
  if (!(donor instanceof T.Mesh) || !donor.visible) return;
  const left = opening(donor.geometry, 1),
    right = opening(donor.geometry, -1);
  if (!left || !right) return;
  for (const edge of [left, right]) {
    const panel = new T.Mesh(cheek(edge), donor.material);
    panel.name = 'body_gtone_cheek_' + (edge.side > 0 ? 'l' : 'r');
    panel.userData = { tab: 'Paint', panel: 'Body' };
    body.add(panel);
  }
}
