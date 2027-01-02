import * as T from 'three';
import { matchesCut, splitReviewedParts } from './FactorySpoiler';
import { sectionSources } from './LampSectionSources';

// The five saw-tooth returns on each wing are part of the same primitive
// as the main cover, but are separated by open slots. Never span the
// slots with a new beam. Use the same shoulder seam for sampling and removal.
const accents = [132, 161, 380, 409];
export function chrFrontOpening(group: { faces: number[]; bounds: T.Box3 }) {
  const faces = group.faces.filter(
    (f) => !((accents[0] <= f && f < accents[1]) || (accents[2] <= f && f < accents[3])),
  );
  if (group.faces.length === 217 && faces.length === 188) return { faces, bounds: group.bounds };
}

function seated(body: T.Group, node: T.Mesh) {
  node.updateWorldMatrix(true, false);
  return body.matrixWorld.clone().invert().multiply(node.matrixWorld).equals(new T.Matrix4());
}

// Split only the edited clone. The original connected lens is still
// available for a stock reset and a one-to-one surface comparison.
export function retireCHRFront(body: T.Group, lens: T.Mesh) {
  const [name, n, total, hash] = sectionSources['toyc-hr'].front!;
  const bulbs = body.getObjectByName('headlight_6');
  if (lens.name !== name || !seated(body, lens) || body.getObjectByName('headlight_chr_marker'))
    return false;
  if (
    !(bulbs instanceof T.Mesh) ||
    !bulbs.visible ||
    !matchesCut(bulbs.geometry, ['headlight_6', 282, 298, 1994308104, []])
  )
    return false;
  if (!seated(body, bulbs)) return false;
  if (!splitReviewedParts(body, [[name, n, total, hash, { headlight_chr_marker: accents }]]))
    return false;
  bulbs.visible = false;
  return true;
}
