/**
 * Dragging a bottom sheet closed on a phone. The rules follow the open-source Vaul drawer
 * (MIT): a release closes the sheet when it was flicked fast or dragged far, and dragging up
 * past its resting place resists instead of following. Pure numbers; the panel applies them.
 */

/** A release faster than this (pixels per millisecond, downward) closes the sheet. */
export const FLICK_SPEED = 0.4;
/** A release past this share of the sheet's height closes it, however slow. */
export const CLOSE_SHARE = 0.25;
/** A drag shorter than this is a tap, not a drag. */
export const DRAG_SLOP = 6;

/** Where the sheet sits for a drag of `dy` pixels (down is positive): up is resisted. */
export function sheetOffset(dy: number) {
  return dy >= 0 ? dy : -Math.min(16, Math.sqrt(-dy) * 2);
}

/** Whether letting go after dragging `dy` pixels in `ms` milliseconds closes the sheet. */
export function closesOnRelease(dy: number, ms: number, height: number) {
  if (dy <= DRAG_SLOP) return false;
  return dy / Math.max(1, ms) > FLICK_SPEED || dy > height * CLOSE_SHARE;
}
