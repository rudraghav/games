import * as T from 'three';
import { splitReviewedParts, type Partition } from './FactorySpoiler';

// The wheel split compacts chrome_6 and trim_23. These are triangle ranges
// in the aligned rig, before paint coordinates or surface variants exist.
// Keep the stationary sill ribs, A-pillar trim and rear glass on the shell.
const doorParts: Partition[] = [
  ['body_2', 46905, 65156, 2634510899, { body_door_returns_r: [7219, 8136, 65146, 65149] }],
  [
    'body_5',
    38470,
    64055,
    3691019913,
    {
      body_door_skin_r: [15979, 18789],
      mirror_housing_mach_r: [14768, 15979, 64051, 64052],
    },
  ],
  [
    'chrome_6',
    19298,
    31672,
    2912284019,
    {
      mirror_glass_mach_r: [12690, 12701],
      chrome_handle_mach_r: [12701, 14325, 31660, 31661],
      chrome_door_trim_r: [14325, 15132, 31659, 31660],
    },
  ],
  ['trim_7', 15020, 14692, 2697390418, { trim_door_ribs_r: [5839, 6278] }],
  ['interior_13', 4509, 7249, 3217792308, { interior_door_card_r: [3181, 5645] }],
  ['glass_14', 1018, 2016, 485988734, { glass_door_mach_r: [383, 766, 2014, 2015] }],
  ['trim_23', 1589, 2493, 3720208990, { trim_door_pull_r: [662, 1363, 2491, 2492] }],
  ['trim_25', 78, 128, 3604841722, { trim_door_inlay_r: [64, 128] }],
];

// Fit a rigid XZ rotation to the reflected 194 unique window vertices.
// The fixed point is the hinge in the centred body frame. The door opens
// 27.304 degrees in the source; keep that angle for the existing Doors edit.
const angle = 0.476546989;
const hinge = [-0.619959187, 0.648, -0.842617488] as const;

export function closeMachDoor(scene: T.Group, id: string): boolean {
  if (id !== 'mach1' || scene.getObjectByName('door_r')) return false;
  for (const [key, , , , names] of doorParts) {
    const node = scene.getObjectByName(key);
    if (
      !(node instanceof T.Mesh) ||
      node.parent !== scene ||
      Math.abs(node.position.z + 0.274044) > 0.00001 ||
      Object.keys(names).some((name) => !!scene.getObjectByName(name))
    )
      return false;
  }
  if (!splitReviewedParts(scene, doorParts)) return false;

  const door = new T.Group();
  door.name = 'door_r';
  door.userData.openAngle = angle;
  door.position.set(...hinge);
  door.rotation.y = angle;
  scene.add(door);
  for (const [, , , , names] of doorParts) {
    for (const key of Object.keys(names)) door.attach(scene.getObjectByName(key)!);
  }
  door.rotation.y = 0;
  scene.updateMatrixWorld(true);
  return true;
}
