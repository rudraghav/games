import * as T from 'three';
import { stockCoordinates } from './Replace';

type Point = { x: number; y: number };
const sections = 256;
const traces = new WeakMap<
  T.BufferAttribute | T.InterleavedBufferAttribute,
  { index: T.BufferAttribute | null; edge: number; rows: Point[] }
>();

// The Pontiac's plated bar and painted lower apron are separate meshes.
// Intersect the actual lower edge with transverse planes, including the
// steps under the stacked headlights and the returns by the overriders.
function chromeTrace(mesh: T.Mesh, pose: T.Matrix4, edge: number) {
  const p = stockCoordinates(mesh, pose);
  const index = mesh.geometry.index as T.BufferAttribute | null;
  const found = traces.get(p);
  if (found && found.index === index && found.edge === edge) return found.rows;
  const lines = Array.from({ length: sections + 1 }, () => [] as Point[]);
  const indices = index?.array,
    n = indices?.length ?? p.count;
  for (let i = 0; i + 2 < n; i += 3) {
    for (let j = 0; j < 3; j++) {
      const k = i + j,
        m = i + ((j + 1) % 3);
      const a = indices?.[k] ?? k,
        b = indices?.[m] ?? m;
      const za = p.getZ(a),
        zb = p.getZ(b);
      if (za === zb) continue;
      const start = Math.max(0, Math.ceil(((Math.min(za, zb) / edge + 1) * sections) / 2));
      const end = Math.min(sections, Math.floor(((Math.max(za, zb) / edge + 1) * sections) / 2));
      for (let col = start; col <= end; col++) {
        const t = (((2 * col) / sections - 1) * edge - za) / (zb - za);
        lines[col].push({
          x: Math.abs(T.MathUtils.lerp(p.getX(a), p.getX(b), t)),
          y: T.MathUtils.lerp(p.getY(a), p.getY(b), t),
        });
      }
    }
  }
  if (lines.some((row) => !row.length)) return;
  const rows = lines.map((row) => {
    const low = Math.min(...row.map((p) => p.y));
    const lip = Math.max(...row.filter((p) => p.y <= low + 0.001).map((p) => p.x));
    // Tuck the last four millimetres into the underside of the bar.
    return { x: lip - 0.004, y: low + 0.004 };
  });
  traces.set(p, { index, edge, rows });
  return rows;
}
export function gtoValance(body: T.Group, front: boolean) {
  const bar = body.getObjectByName(front ? 'chrome_54' : 'chrome_21');
  const apron = body.getObjectByName(front ? 'body_front_bumper_53' : 'body_rear_bumper_20');
  if (!(bar instanceof T.Mesh) || !(apron instanceof T.Mesh)) return;
  const edge = front ? 0.902 : 0.911;
  body.updateWorldMatrix(true, true);
  const rows = chromeTrace(bar, body.matrixWorld.clone().invert(), edge);
  if (!rows) return;
  detach(apron);
  // The centre bar has many short embossed edges. Keep them at the joint
  // without transferring each small ripple to the whole painted face.
  const shoulder = rows.map((point, i) => {
    let sum = 0,
      weight = 0;
    for (let j = -9; j <= 9; j++) {
      const w = 10 - Math.abs(j);
      sum += (rows[i + j] ?? point).x * w;
      weight += w;
    }
    return sum / weight;
  });
  return {
    sections,
    edge,
    back: front ? 2.094 : 2.175,
    top: front ? 0.429 : 0.427,
    surface(u: number, v: number, bow: number, d: number, low: number): [number, number, number] {
      const t = Math.abs(u),
        i = T.MathUtils.clamp((u + 1) * sections * 0.5, 0, sections),
        k = Math.min(sections - 1, Math.floor(i));
      const x = T.MathUtils.lerp(rows[k].x, rows[k + 1].x, i - k);
      const y = T.MathUtils.lerp(rows[k].y, rows[k + 1].y, i - k);
      // Let each kit's lower kick and duct shape taper out before meeting
      // the original brightwork. Both ends roll back around the quarter.
      const nose = front
        ? 2.507 - 0.082 * t * t - 0.115 * t ** 18
        : 2.495 + 0.012 * t * t - 0.138 * t ** 18;
      const line = T.MathUtils.lerp(shoulder[k], shoulder[k + 1], i - k);
      const bend = T.MathUtils.lerp(nose + bow, line, T.MathUtils.smoothstep(v, 0.45, 0.96));
      const depth = T.MathUtils.lerp(bend, x, T.MathUtils.smoothstep(v, 0.945, 1));
      return [
        (front ? -1 : 1) * (depth + d),
        T.MathUtils.lerp(low, y, v),
        u * edge * (1 - 0.014 * (1 - v) ** 3),
      ];
    },
  };
}

// A grille change replaces the pair of factory inserts inside
// the original chrome surrounds. The divided nose and both lamps stay put.
export function gtoGrille(body: T.Group) {
  const lattice = body.getObjectByName('trim_grille_67');
  const back = body.getObjectByName('trim_grille_2');
  if (!(lattice instanceof T.Mesh) || !(back instanceof T.Mesh)) return;
  detach(lattice);
  detach(back);
  return (side: number) =>
    (u: number, v: number, d: number): [number, number, number] => {
      const inset = 0.071 + 0.045 * v ** 3;
      const z = T.MathUtils.lerp(inset, 0.698, u);
      const upper = 0.696 + 0.052 * Math.sqrt(Math.max(0, u));
      return [
        -(2.516 - 0.181 * z + d),
        T.MathUtils.lerp(0.535 + 0.026 * (1 - u) ** 4, upper, v),
        side * z,
      ];
    };
}

function detach(mesh: T.Mesh) {
  mesh.visible = false;
  mesh.userData = {
    ...mesh.userData,
    removedTriangles: (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3,
  };
}
