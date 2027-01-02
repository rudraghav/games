import type { Group } from 'three';
import { splitReviewedParts } from './FactorySpoiler';

// The seven recessed inserts live in grill_upper, but the pressed dividers
// and slot returns share body_shell with the headlights' surrounds. These
// two ranges follow the existing outer seam without slicing the surrounds.
// Keep the stock paint and split once before the source is cloned.
export function bindHumveeGrille(root: Group) {
  if (root.getObjectByName('body_humvee_bars')) return;
  splitReviewedParts(root, [
    ['body_shell', 98963, 48271, 152400595, { body_humvee_bars: [40207, 40669, 44414, 44506] }],
  ]);
}
