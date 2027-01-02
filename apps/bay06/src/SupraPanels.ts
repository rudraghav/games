import * as T from 'three';
import { matchesCut, splitReviewedParts, type Cut } from './FactorySpoiler';
import paint from './SupraFaces.json';
import { rearSheet } from './SupraRearGlass';

// Half-open face ranges on the shipped A90. The 25 UV samples of body_8
// distinguish materials, not panels. The painted sample spans the whole
// shell. Its narrow returns bound the bonnet and the leading door edges.
// The doors, roof and hatch follow connected rows in the original skin.
const shell: Cut = ['body_8', 10772, 5462, 2552135798, []];
// After transferring the two windscreen wedges, before cutting the grilles.
const fascia: Cut = ['trim_10', 2896, 1571, 3518331107, []];
const trim = {
  exhaust_bore: [1, 21],
  trim_wingmirror_collar: [41, 46, 1338, 1396, 1401, 1465],
  mirror_glass: [380, 394, 447, 461],
  rear_sides: [626, 635, 667, 676, 711, 713, 725, 727],
};

// Keep the intake trace on the same physical vertices after compacting trim.
export function fasciaFace(face: number) {
  let next = face;
  for (const ranges of Object.values(trim))
    for (let i = 0; i < ranges.length; i += 2)
      if (ranges[i + 1] <= face) next -= ranges[i + 1] - ranges[i];
  return next;
}

export function bindSupraPanels(scene: T.Group) {
  const skin = scene.getObjectByName(shell[0]),
    surround = scene.getObjectByName(fascia[0]);
  if (
    !(skin instanceof T.Mesh) ||
    !(surround instanceof T.Mesh) ||
    !matchesCut(skin.geometry, shell) ||
    !matchesCut(surround.geometry, fascia)
  )
    return;
  const sheet = rearSheet(skin.geometry, surround.geometry, paint.rear_insert, trim.rear_sides);
  if (!sheet) return;
  if (
    !splitReviewedParts(scene, [
      ['body_8', shell[1], shell[2], shell[3], paint],
      ['trim_10', fascia[1], fascia[2], fascia[3], trim],
    ])
  )
    return;
  surround.geometry.userData.supraTrim = true;
  // The floor and two support fins are stored as interior, but belong
  // to the removable chin. Move them into the same clip as the bumper.
  splitReviewedParts(scene, [
    ['interior_9', 310, 156, 607076882, { trim_chin: [1, 5, 7, 9, 12, 26, 117, 121] }],
  ]);
  const centre = scene.getObjectByName('rear_insert') as T.Mesh;
  const sides = scene.getObjectByName('rear_sides') as T.Mesh;
  centre.geometry.dispose();
  sides.geometry.dispose();
  sides.removeFromParent();
  centre.name = 'glass_rear';
  centre.geometry = sheet;
  return true;
}
