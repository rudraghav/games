import type { Group } from 'three';
import { type Partition, splitReviewedParts } from './FactorySpoiler';

// Each cage has a fixed floor, box walls and a moving gate. The source
// trim also covers the top rails and (on the EV) the outside front of
// the box. Leave those faces with the stock material. Each range is a
// half-open span of original triangles in the shipped decoder's order.
const xp: Partition[] = [
  ['trim_bed_liner', 28, 22, 3287947770, { body_bed_floor: [0, 10, 14, 22] }],
  ['body_bed', 50, 80, 1102910289, { body_bed_inner: [38, 44, 60, 66] }],
  ['body_boot', 38, 72, 307135659, { body_boot_inner: [10, 14, 16, 18, 38, 40] }],
];
const ev: Partition[] = [
  ['trim_bed_liner', 116, 48, 3152514609, { body_bed_floor: [0, 12, 16, 23, 37, 44] }],
  ['body_bed', 127, 95, 1761647929, { body_bed_inner: [7, 10, 40, 42, 44, 46, 62, 65] }],
  ['body_boot', 114, 66, 650669104, { body_boot_inner: [19, 23, 44, 48] }],
];

export function separateRangerLiner(body: Group, id: string) {
  const parts = id === 'rangerxp' ? xp : id === 'rangerev' ? ev : undefined;
  if (!parts || body.getObjectByName('body_boot_inner')) return false;
  return splitReviewedParts(body, parts);
}
