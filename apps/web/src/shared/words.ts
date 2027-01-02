/** "1 card", "2 cards", "0 cards"; pass the plural when it is not just an added s. */
export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** How many can play: "1 player", "4 players", "2–6 players". */
export const playerCount = (min: number, max: number) =>
  min === max ? plural(min, 'player') : `${min}–${max} players`;

/** "1st", "2nd", "3rd", "11th", "21st". */
export function ordinal(place: number) {
  const teen = place % 100 >= 11 && place % 100 <= 13;
  return `${place}${teen ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th')}`;
}

/** Joins names for a sentence, collapsing long lists so a phone banner stays short. */
export function nameList(names: readonly string[], limit = 3) {
  if (names.length <= 1) return names[0] || '';
  if (names.length > limit)
    return `${names.slice(0, limit - 1).join(', ')} and ${names.length - limit + 1} more`;
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** A gain or loss with its sign, using a true minus: "+5", "−5" and "0". */
export const signed = (value: number, zero = '0') =>
  value > 0 ? `+${value}` : value < 0 ? `−${-value}` : zero;
