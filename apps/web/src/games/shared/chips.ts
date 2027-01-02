/**
 * The printed chip drawn beside an amount: the largest denomination that fits in it, as a
 * real stack would start (6 shows a 5 chip). The amount itself is always the text beside
 * the chip; the chip is decoration and says nothing the amount does not.
 */
export const chipDenominations = [1, 5, 10, 25, 100] as const;
export function chipFace(amount: number): (typeof chipDenominations)[number] {
  return [...chipDenominations].reverse().find((value) => amount >= value) ?? 1;
}
