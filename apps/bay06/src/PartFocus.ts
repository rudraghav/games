import * as T from 'three';
import type { AeroKey } from './AeroFields';
import type { Car, Vehicle } from './model';

export type PartRange = { part: AeroKey; first: number; end: number };

// A single draw call can contain a grille, a skirt and two bumpers.
// The ray's faceIndex addresses the rendered index buffer, including
// cut sheets, not the order in which materials appear on screen.
export function partAt(hit: Pick<T.Intersection, 'object' | 'faceIndex'>) {
  const ranges: PartRange[] | undefined = hit.object.userData.partRanges;
  const id = hit.faceIndex;
  if (id == null || !ranges) return;
  return ranges.find((r) => r.first <= id && id < r.end)?.part;
}
export function visiblePick(hit: Pick<T.Intersection, 'object'>) {
  for (let n: T.Object3D | null = hit.object; n; n = n.parent) if (!n.visible) return false;
  return true;
}

export function partCamera(
  body: T.Group,
  info: Vehicle,
  part: AeroKey,
  deck: boolean,
  aspect: number,
  fov: number,
  skirt: Car['skirtStyle'] = 'Stock',
) {
  const runningBoard = part === 'skirtStyle' && skirt === 'Step';
  const side = part === 'skirtStyle' || part === 'widebody';
  const rear = part === 'rearBumper' || part === 'exhaustStyle';
  const top = part === 'hoodScoop' || part === 'roofScoop';
  const pod =
    part === 'roofScoop' && deck && (info.id === 'honra300f1' || info.id === 'renars19f1');
  const extent = new T.Box3(),
    point = new T.Vector3();
  const axle = body.getObjectByName('wheel_fl')?.position.x ?? -info.length * 0.29;
  const depth = info.length * 0.5,
    width = info.width;
  body.updateWorldMatrix(true, true);
  body.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return;
    const ranges: PartRange[] | undefined = o.userData.partRanges;
    if (!ranges) return;
    const g: T.BufferGeometry = o.geometry;
    const p = g.attributes.localCar;
    if (!p) return;
    for (const range of ranges) {
      if (range.part !== part) continue;
      for (let i = 3 * range.first; i < 3 * range.end; i++) {
        const vertex = g.index ? g.index.getX(i) : i;
        point.fromBufferAttribute(p, vertex);
        if (side && point.z < 0) continue;
        if (part === 'widebody' && point.x > 0) continue;
        extent.expandByPoint(point);
      }
    }
  });
  const fallback: Record<AeroKey, number[]> = {
    frontBumper: [-depth + 0.115, info.waist * 0.39, 0],
    rearBumper: [depth - 0.11, info.waist * 0.403, 0],
    grilleStyle: [-depth + 0.044, info.waist * 0.407, 0],
    exhaustStyle: [depth - 0.03, info.waist * 0.296, 0],
    skirtStyle: [0, info.waist * 0.28, width * 0.481],
    widebody: [axle, info.arch * 1.45, width * 0.472],
    hoodScoop: [axle + 0.16, info.waist * 0.79, 0],
    roofScoop: deck ? [depth * 0.61, info.deck, 0] : [0, info.height * 0.94, 0],
  };
  const centre = extent.isEmpty() ? new T.Vector3(...fallback[part]) : extent.getCenter(point);
  // Leave enough body in view to judge how the seams meet the original
  // paint. The frame is acquired once and stays fixed through edits.
  const offset = pod
    ? new T.Vector3(-0.69, 0.53, centre.z < 0 ? -1 : 1)
    : side
      ? runningBoard
        ? new T.Vector3(-0.49, 0.86, 1)
        : new T.Vector3(-0.34, 0.18, 1)
      : top
        ? new T.Vector3(part === 'roofScoop' && deck ? 1 : -1, 0.67, 0.537)
        : new T.Vector3(
            rear ? 1 : -1,
            part === 'exhaustStyle' ? 0.083 : 0.183,
            part === 'grilleStyle' ? 0.23 : 0.398,
          );
  const minSpan = pod
    ? 0.92
    : side
      ? part === 'widebody'
        ? info.arch * 4.4
        : info.length * (runningBoard ? 0.48 : 0.634)
      : top
        ? width * 0.825
        : part === 'grilleStyle'
          ? width * 0.704
          : part === 'exhaustStyle'
            ? width * 0.887
            : width * 1.04;
  const size = extent.getSize(new T.Vector3());
  const span = Math.max(
    minSpan,
    side ? size.x : size.z,
    top ? size.x : 0,
    (size.y + 0.15) * Math.min(1.8, aspect),
  );
  const scale = body.getWorldScale(new T.Vector3());
  const target = body.localToWorld(centre.clone());
  const distance =
    (span * Math.max(scale.x, scale.z) * 0.648) /
    (Math.tan(T.MathUtils.degToRad(fov) / 2) * Math.max(0.55, aspect));
  const eye = target
    .clone()
    .addScaledVector(
      offset.transformDirection(body.matrixWorld),
      T.MathUtils.clamp(distance, 1.18, 10),
    );
  return { target, eye };
}
