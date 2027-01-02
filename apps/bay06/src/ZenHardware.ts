import type * as T from 'three';
import { type Cut, removeReviewedParts } from './FactorySpoiler';
import type { Car } from './model';

// The remote cooler and five hoses on the Zen Outlaw are partly above
// the nose seam. They do not belong to the grille or its mesh backing.
const cooler: Cut[] = [
  ['trim_2', 13023, 13571, 2144999858, [0, 1746]],
  ['trim_34', 1048, 706, 3455949663, [0, 706]],
];

// The side pipes span both rear quarters. The tip inserts share the
// painted shell and the inner sleeves share their mesh with the seats.
// Each 18-vertex loop follows the open edges of the retained body.
const exits: Cut[] = [
  ['trim_14', 1890, 3384, 1756120815, [0, 3384]],
  ['trim_9', 6270, 7412, 3708726036, [3, 85]],
  [
    'body_0',
    28516,
    45555,
    2449474234,
    [24447, 24889, 45542, 45544],
    [
      [
        19425, 19427, 19428, 19429, 19432, 19434, 19435, 19436, 19438, 19439, 19440, 19442, 19443,
        19444, 19446, 19447, 19448, 19424,
      ],
      [
        27694, 27696, 27697, 27698, 27700, 27701, 27677, 27679, 27680, 27681, 27683, 27686, 27687,
        27688, 27690, 27691, 27692, 27693,
      ],
    ],
  ],
];

export function removeZenHardware(
  body: T.Group,
  c: Pick<Car, 'model' | 'frontBumper' | 'exhaustStyle'>,
) {
  if (c.model !== 'marsuzukizenoutlaw') return 0;
  let removed = 0;
  if (c.frontBumper !== 'Stock') removed += removeReviewedParts(body, cooler);
  if (c.exhaustStyle !== 'Stock') removed += removeReviewedParts(body, exits);
  return removed;
}
