/** Resolution steps the map may drop through on a slow device, highest first. */
export function dprLevels(ceiling: number) {
  return [...new Set([ceiling, 1.5, 1].filter((level) => level <= ceiling))].sort((a, b) => b - a);
}

/**
 * The device pixel ratio for the next second. Fill rate is what slow phones run out of, so when
 * the last two seconds averaged under 45 fps the map draws fewer pixels: 2 → 1.5 → 1. It never
 * steps back up during a visit (that would oscillate). Only at the lowest step does a slow map
 * fall back to the list.
 */
export function chooseDpr(perSecond: readonly number[], current: number, ceiling: number) {
  const recent = perSecond.slice(-2);
  if (recent.length < 2 || (recent[0] + recent[1]) / 2 >= 45) return current;
  const levels = dprLevels(ceiling);
  const index = levels.indexOf(current);
  return index >= 0 && index < levels.length - 1 ? levels[index + 1] : current;
}
