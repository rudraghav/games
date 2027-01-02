/**
 * Repeatable numbers for artwork and sound: the same seed always gives the same picture. For looks
 * only. A game's rules keep their own seed in the game's state, so drawing never changes a run.
 */
export function stream(seed: number) {
  const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  const next = () => draw() / 4294967296;
  return {
    /** From 0 up to, but not including, 1. */
    next,
    /** A whole number from 0 up to, but not including, n. */
    upTo: (n: number) => Math.floor(next() * n),
    /** As `upTo`, by remainder. The numbers differ, so changing a picture to the other repaints it. */
    pick: (n: number) => (draw() >>> 8) % n,
  };
}
