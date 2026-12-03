/**
 * A friendly name to arrive with (house-party plan B1): the name card comes pre-filled, so
 * nobody faces an empty box. Two plain words from the salon's own colours and a small animal.
 * Pure: the caller supplies the random numbers.
 */
const COLOURS = ['Saffron', 'Indigo', 'Amber', 'Brass', 'Velvet', 'Teal', 'Copper', 'Ivory', 'Rose', 'Jade', 'Walnut', 'Coral'] as const;
const ANIMALS = ['Fox', 'Heron', 'Otter', 'Sparrow', 'Tiger', 'Hare', 'Owl', 'Koi', 'Finch', 'Lynx', 'Swan', 'Gecko'] as const;

/** A two-word name from two random numbers in [0, 1). Never longer than 24 characters. */
export function funName(first: number, second: number) {
  const pick = <T,>(list: readonly T[], value: number) => list[Math.min(list.length - 1, Math.max(0, Math.floor(value * list.length)))];
  return `${pick(COLOURS, first)} ${pick(ANIMALS, second)}`;
}

export const FUN_NAME_COUNT = COLOURS.length * ANIMALS.length;
