import * as T from 'three';
import { splitReviewedParts, type Partition } from './FactorySpoiler';

// Each full Williams insert comprises two 20-triangle discs, one on each
// side of a wheel. The original node is the rear-left pair after splitting.
const williams: Partition[] = [
  [
    'body_30',
    168,
    160,
    3380599621,
    { rim_insert_rr: [40, 80], rim_insert_fr: [80, 120], rim_insert_fl: [120, 160] },
  ],
];

// Island ownership verified at the joins in the original Draco rig. The
// two unassigned halves of trim_25 / trim_28 become left wheel parts.
const mclaren: Partition[] = [
  ['trim_25', 645, 503, 4105150852, { rim_segment_fr: [0, 247] }],
  ['trim_28', 3982, 7004, 2650646682, { tire_segment_fr: [0, 3488, 7003, 7004] }],
  // Seven brake islands, each sharing 38 to 98 seam points with the
  // corresponding brake shell. Keep the suspension and nose stationary.
  [
    'trim_5',
    38069,
    62828,
    2923496015,
    { brake_segment_fl: [2328, 4558], brake_segment_fr: [0, 2328, 62827, 62828] },
  ],
];
type Key = 'fl' | 'fr' | 'rl' | 'rr';
const fronts = ['fl', 'fr'] as const;
const pins = {
  fl: [
    ['tire_9', 77],
    ['tire_23', 456],
    ['tire_26', 1648],
    ['rim_27', 3029],
    ['rim_24', 932],
    ['brake_45', 16166],
  ],
  fr: [
    ['tire_11', 71],
    ['tire_31', 442],
    ['tire_33', 1660],
    ['rim_34', 3043],
    ['rim_32', 955],
    ['brake_48', 16067],
  ],
} as const;

// Run once on the source GLB before bindPanels. Move the pivot, preserving
// every vertex in body space. Steering and material changes act on clones.
export function prepareFormulaAxles(root: T.Group, id: string): boolean {
  const will = id === 'willfw16f1';
  if (!will && id !== 'mclamcl36gulf') return false;
  const hubs = {} as Record<Key, T.Object3D>;
  for (const side of will ? (['fl', 'fr', 'rl', 'rr'] as const) : fronts) {
    const hub = root.getObjectByName('wheel_' + side);
    if (!hub || hub.parent !== root) return false;
    hubs[side] = hub;
  }
  const partitions = will ? williams : mclaren;
  if (!partitions.every(([name]) => root.getObjectByName(name)?.parent === root)) return false;
  if (!will) {
    for (const side of fronts) {
      const hub = hubs[side];
      if (Math.abs(hub.position.x + 1.2) > 0.001 || Math.abs(hub.position.y - 0.385) > 0.001)
        return false;
      for (const [name, count] of pins[side]) {
        const part = hub.getObjectByName(name);
        if (
          !(part instanceof T.Mesh) ||
          part.parent !== hub ||
          part.geometry.index?.count !== count * 3
        )
          return false;
      }
    }
  }
  if (!splitReviewedParts(root, partitions)) return false;
  root.updateMatrixWorld(true);
  if (will) {
    for (const side of ['fl', 'fr', 'rl', 'rr'] as const) {
      const name = 'rim_insert_' + side;
      const part = root.getObjectByName(side === 'rl' ? 'body_30' : name)!;
      part.name = name;
      hubs[side].attach(part);
    }
  } else {
    for (const side of fronts) {
      const hub = hubs[side];
      const [inside, face, rubber, shoulder] = pins[side].map(
        ([name]) => hub.getObjectByName(name) as T.Mesh,
      );
      const piece = (kind: string, source: string) => {
        const name = kind + '_segment_' + side;
        const part = root.getObjectByName(side === 'fl' ? source : name) as T.Mesh;
        part.name = name;
        hub.attach(part);
        return part;
      };
      piece('rim', 'trim_25');
      piece('brake', 'brake_segment_fl');
      const tread = piece('tire', 'trim_28');
      // One complete front tyre is 8,192 triangles, the same count as
      // either intact rear tyre. The face insert totals 1,644 per wheel.
      inside.name = 'rim_inboard_' + side;
      face.name = 'rim_face_' + side;
      shoulder.name = 'tire_shoulder_' + side;
      shoulder.material = tread.material = rubber.material;
      const envelope = new T.Box3();
      for (const part of [rubber, shoulder, tread]) {
        part.updateMatrix();
        part.geometry.computeBoundingBox();
        envelope.union(part.geometry.boundingBox!.clone().applyMatrix4(part.matrix));
      }
      const delta = envelope.getCenter(new T.Vector3());
      hub.position.add(delta);
      for (const part of hub.children) part.position.sub(delta);
    }
  }
  root.updateMatrixWorld(true);
  return true;
}
