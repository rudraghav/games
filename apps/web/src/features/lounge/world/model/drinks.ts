/**
 * Drinks and snacks you hold (house-party plan B7). Pick one from the tray and your circle
 * holds it until you put it down: a conversation opener. What you hold travels with your
 * presence (one update when it changes, none while it stays), so it costs no messages while
 * you stand still. Codex painted the four in `drinks.webp`, one 96 px cell each, in this order.
 */
export const DRINKS = [
  { id: 'chai', label: 'Chai' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'soda', label: 'Soda' },
  { id: 'sweet', label: 'A sweet' },
] as const;

export type Drink = (typeof DRINKS)[number]['id'];

/** Each drink's cell in the painted sheet. */
export const DRINK_CELL: Record<Drink, number> = { chai: 0, coffee: 1, soda: 2, sweet: 3 };

/** Is this one of the tray's drinks (a wire value is checked before it is shown)? */
export function isDrink(value: unknown): value is Drink {
  return typeof value === 'string' && DRINKS.some((drink) => drink.id === value);
}

/** How a held drink reads in words, for the list view and screen readers. */
export function holdingLine(drink: Drink): string {
  return `Holding a ${drink}`;
}
