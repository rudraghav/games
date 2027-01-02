import * as T from 'three';
import { removeReviewedParts, type Cut } from './FactorySpoiler';

// Ten tiny detached quads almost a metre ahead of the bumper skewed the
// original length normalization. Keep the packed grille and chrome intact.
const strayChrome: Cut[] = [
  [
    'chrome_19',
    4674,
    4149,
    801032224,
    [99, 101, 485, 487, 1401, 1403, 2051, 2053, 2741, 2745, 2850, 2854, 3911, 3913, 3922, 3924],
  ],
];

// Measured body_45 bounds and the fleet importer's dimension rules applied
// to the corrected rig. Height includes the antenna.
const nose = -1.2630659341812134;
const tail = 2.2049999237060547;
const center = (nose + tail) / 2;
const scale = 4.41 / (tail - nose);
export const ix35Dimensions = {
  width: 1.89,
  height: 1.826,
  waist: 1.282,
  arch: 0.348,
  deck: 1.545,
};

// Packed black mouldings, pillars, wipers and rail mounts have a white
// placeholder finish in the source. Keep trim names for later marker cuts
// and the player's trim colour, and never recolour a shared source material.
const mouldings = new Set(['trim_18', 'trim_20', 'trim_25', 'trim_28', 'trim_72']);

// This donor has open windows in all four doors. Each row follows the
// forward and aft seals of one opening, in the original rig's millimetres.
// Set the glass just inside the moulding. Keep the original quarter panes.
const panes = {
  front: [
    [-74, 901, 623, 133, 901, 623],
    [-61, 923, 615, 304, 923, 622],
    [-47, 943, 608, 587, 943, 619],
    [-29, 995, 591, 596, 995, 603],
    [-12, 1045, 573, 605, 1045, 587],
    [47, 1084, 559, 613, 1084, 572],
    [151, 1138, 539, 623, 1138, 551],
    [243, 1179, 524, 631, 1179, 533],
    [342, 1211, 512, 636, 1211, 517],
    [452, 1233, 503, 639, 1233, 506],
    [571, 1243, 499, 640, 1243, 501],
  ],
  rear: [
    [720, 948, 618, 825, 948, 618],
    [721, 961, 614, 967, 961, 614],
    [722, 975, 610, 1123, 975, 607],
    [723, 991, 605, 1241, 991, 598],
    [724, 1005, 601, 1281, 1005, 592],
    [727, 1050, 586, 1281, 1050, 578],
    [730, 1100, 567, 1281, 1100, 561],
    [733, 1150, 546, 1241, 1150, 544],
    [736, 1190, 527, 1210, 1190, 528],
    [738, 1210, 517, 1192, 1210, 520],
    [740, 1229, 508, 1021, 1229, 511],
    [751, 1240, 503, 860, 1240, 504],
  ],
};
function doorGlass(rows: number[][], side: number) {
  const points: number[] = [],
    faces: number[] = [];
  for (const [i, row] of rows.entries()) {
    for (const j of [0, 3]) {
      points.push(
        (row[j] / 1000 - center) * scale,
        (row[j + 1] * scale) / 1000,
        (side * row[j + 2] * scale) / 1000,
      );
    }
    if (i === 0) continue;
    const k = i * 2;
    faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(side > 0 ? faces : faces.reverse());
  geometry.computeVertexNormals();
  return geometry;
}

function restoreGlass(scene: T.Group) {
  const front = scene.getObjectByName('trim_81');
  if (
    front instanceof T.Mesh &&
    front.geometry.attributes.position.count === 59 &&
    front.geometry.index?.count === 78 * 3
  ) {
    front.userData.original = front.name;
    front.name = 'glass_ix_windscreen';
    for (const [end, rows] of Object.entries(panes)) {
      for (const side of [-1, 1]) {
        const pane = new T.Mesh(doorGlass(rows, side), front.material);
        pane.name = 'glass_ix_door_' + end + (side > 0 ? '_l' : '_r');
        scene.add(pane);
      }
    }
  }
  for (const obj of scene.children) {
    if (!(obj instanceof T.Mesh) || !mouldings.has(obj.name) || !obj.material?.color) continue;
    obj.material = obj.material.clone();
    obj.material.color.set('#242830');
  }
}

// Run once on the fresh scene before binding panels or computing localCar.
// Fitters read raw mesh coordinates and hub positions, so a scene transform
// would leave wheel replacements, paint and bumper cuts in the old frame.
export function correctIx35(scene: T.Group, id: string) {
  if (id !== 'hyuix35') return false;
  const hubs = ['fl', 'fr', 'rl', 'rr'].map((side) => scene.getObjectByName('wheel_' + side));
  for (const [i, hub] of hubs.entries()) {
    if (
      !hub ||
      hub.parent !== scene ||
      Math.abs(hub.position.x - (i < 2 ? -0.598465 : 1.503868)) > 0.0001
    )
      return false;
  }
  const shell = scene.getObjectByName('body_45');
  if (!(shell instanceof T.Mesh) || shell.parent !== scene) return false;
  const bounds = new T.Box3().setFromBufferAttribute(shell.geometry.attributes.position);
  if (Math.abs(bounds.min.x - nose) > 0.0001 || Math.abs(bounds.max.x - tail) > 0.0001)
    return false;
  if (removeReviewedParts(scene, strayChrome) !== 20) return false;

  for (const item of scene.children) {
    const wheel = hubs.includes(item);
    if (wheel) {
      item.position.x -= center;
      item.position.multiplyScalar(scale);
    }
    for (const obj of wheel ? item.children : [item]) {
      if (!(obj instanceof T.Mesh)) continue;
      const geometry = obj.geometry.clone();
      if (!wheel) geometry.translate(-center, 0, 0);
      geometry.scale(scale, scale, scale);
      obj.geometry = geometry;
    }
  }
  restoreGlass(scene);
  scene.updateMatrixWorld(true);
  return true;
}
