import type { LoungePerson } from '@games/api-client/lounge-access';

/**
 * Pure rules for staying in a zone: who to show, when to renew the pass, what a refusal means,
 * and how long to wait before reconnecting. The session (`../lounge-session.ts`) applies them.
 */

/**
 * Who to draw: presence keys the server's people list confirms, never anyone blocked (locally,
 * at once, before the server's list catches up), never yourself (you are drawn separately).
 * Names and avatars come from the server's list, never from a payload.
 */
export function visiblePeople(
  presenceKeys: Iterable<string>,
  server: readonly LoungePerson[],
  blocked: ReadonlySet<string>,
  selfId: string,
) {
  const known = new Map(server.map((person) => [person.id, person]));
  const shown: LoungePerson[] = [];
  for (const key of new Set(presenceKeys)) {
    if (key === selfId || blocked.has(key)) continue;
    const person = known.get(key);
    if (person) shown.push(person);
  }
  return shown.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/** Refetch the people list when presence holds a key the list does not know. */
export function needsPeopleRefresh(presenceKeys: Iterable<string>, server: readonly LoungePerson[], selfId: string) {
  const known = new Set(server.map((person) => person.id));
  for (const key of presenceKeys) if (key !== selfId && !known.has(key)) return true;
  return false;
}

/** Ask for fresh people at most this often, however many keys arrive at once. */
export const PEOPLE_DEBOUNCE_MS = 1500;
export const PEOPLE_INTERVAL_MS = 30000;
export const TABLES_INTERVAL_MS = 15000;

/**
 * When to renew: the server's `renew_after` (120 s), but never later than 60 s before the pass
 * expires, so one slow or failed call is survivable.
 */
export function renewDelay(renewAfterSeconds: number, expiresAt: number, nowSeconds: number) {
  const latest = (expiresAt - nowSeconds - 60) * 1000;
  return Math.max(5000, Math.min(renewAfterSeconds * 1000, latest));
}

export type Refusal = 'reenter' | 'leave' | 'retry';

/**
 * What a failed enter or renew means. 409: the pass lapsed or was removed (a kick), so enter
 * again (a ban then answers 403). 403: banned, or the lounge closed to you: leave cleanly with
 * the server's words. 404 (no such zone) also leaves. Anything else is a network or server
 * hiccup: retry with backoff.
 */
export function classifyRefusal(status: number | null): Refusal {
  if (status === 409) return 'reenter';
  if (status === 403 || status === 404 || status === 401) return 'leave';
  return 'retry';
}

/** Reconnect backoff: 1, 2, 4, 8, 16, then 30 s, with up to 20% jitter. */
export function backoff(attempt: number, random = Math.random) {
  const base = Math.min(30000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base * (1 + random() * 0.2));
}
