import * as T from 'three';
import { splitReviewedParts } from './FactorySpoiler';
import faces from './SilviaFaces.json';

// The S13 export stores both headlamps, the mirrors, the exhaust and
// every painted panel in body_8. Its 19 constant atlas samples identify
// materials. Separate parts sharing a sample along welded source edges.
export function bindSilviaPanels(scene: T.Group) {
  if (!splitReviewedParts(scene, [['body_8', 6088, 6670, 4115133809, faces]])) return;
  const frame = scene.getObjectByName('trim_windowtrim') as T.Mesh;
  frame.geometry.userData.silviaFrame = true;
  // The lower return is stored with the wipers and cabin. Let the
  // bumper cutter reach this underside without cutting interior trim.
  splitReviewedParts(scene, [
    ['interior_9', 334, 228, 674800797, { trim_chin: [122, 133, 137, 170] }],
  ]);
  return true;
}

// Pulling the stalks out of the triangular sail panels leaves a pentagon
// on each side. The first eight faces of the compacted frame are their
// returns (source faces 1166, 1172–1174, 1371, 1377 and 1380–1381).
// Reuse the actual corners so the pad stays flush with the frame.
export function seatSilviaMirrors(body: T.Group) {
  const frame = body.getObjectByName('trim_windowtrim');
  if (
    !(frame instanceof T.Mesh) ||
    !frame.geometry.userData.silviaFrame ||
    body.getObjectByName('mirror_cap')?.visible !== false ||
    frame.getObjectByName('trim_mirror_pad')
  )
    return;
  const { position } = frame.geometry.attributes;
  const index = frame.geometry.index;
  const pad = new T.BufferGeometry();
  const corners: number[] = [];
  for (const i of [3, 2, 1, 0, 4, 14, 13, 17, 16, 15]) {
    const v = index.getX(i);
    corners.push(position.getX(v), position.getY(v), position.getZ(v));
  }
  pad.setAttribute('position', new T.Float32BufferAttribute(corners, 3));
  pad.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 5, 6, 7, 5, 7, 8, 5, 8, 9]);
  pad.computeVertexNormals();
  const mount = new T.Mesh(pad, frame.material);
  mount.name = 'trim_mirror_pad';
  mount.userData = { ...frame.userData };
  frame.add(mount);
}
