/**
 * Arrivals (house-party plan B1): who just came into the salon, from two readings of the
 * server's people list. Nobody counts on your own first reading (they were already here),
 * and never yourself or someone you muted or blocked. At most a few, newest last.
 */
export interface Arrival {
  id: string;
  name: string;
}

export function arrivalsBetween(
  before: ReadonlySet<string> | null,
  after: readonly { id: string; name: string }[],
  self: string,
  hidden: ReadonlySet<string>,
  limit = 3,
): Arrival[] {
  if (!before) return [];
  return after
    .filter((person) => person.id !== self && !before.has(person.id) && !hidden.has(person.id))
    .slice(-limit)
    .map(({ id, name }) => ({ id, name }));
}

/** How long one arrival card stays, in milliseconds. */
export const ARRIVAL_MS = 6000;
