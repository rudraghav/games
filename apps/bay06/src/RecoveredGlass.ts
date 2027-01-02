import * as T from 'three';
import { matchesCut, type Cut } from './FactorySpoiler';

// Whole, separate sheets exported as opaque grey trim. Use the same
// geometry signature as splitReviewedParts, without a geometry copy.
const panes: Record<string, Cut> = {
  bmwb10e39: ['trim_3', 1410, 2432, 583389341, []],
  forranger: ['trim_8', 149, 178, 3580441400, []],
  lada2111standard: ['trim_16', 105, 104, 180572884, []],
  pors911rwb: ['trim_4', 88, 44, 3154994558, []],
  volkpassatb3: ['trim_11', 171, 166, 3746965775, []],
  volv240classic: ['trim_3', 88, 44, 4155065514, []],
};
export const recoveredGlass = (id: string) => Object.hasOwn(panes, id);
export function bindRecoveredGlass(body: T.Group, id: string) {
  if (!recoveredGlass(id)) return;
  const spec = panes[id],
    sheet = body.getObjectByName(spec[0]);
  if (sheet instanceof T.Mesh && matchesCut(sheet.geometry, spec)) sheet.name = 'glass_recovered';
}
