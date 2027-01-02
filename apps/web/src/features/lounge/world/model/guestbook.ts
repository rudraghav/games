import { plural } from '@/shared/words';

/**
 * The salon's guestbook (house-party B8): calendar days and their words. Pure: the server keeps
 * the counts and lines; this decides how they read. Days are `YYYY-MM-DD` strings, each person's
 * own calendar day, so "today" here is the reader's.
 */

/** This device's own calendar day, as the guestbook counts it. */
export function localDay(at: Date = new Date()): string {
  const month = String(at.getMonth() + 1).padStart(2, '0');
  const day = String(at.getDate()).padStart(2, '0');
  return `${at.getFullYear()}-${month}-${day}`;
}

function utcOf(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date);
}

/** "today", "yesterday", or the day of the week ("Friday") for a day in the last week. */
export function dayName(day: string, today: string): string {
  const back = Math.round((utcOf(today) - utcOf(day)) / 86_400_000);
  if (back === 0) return 'today';
  if (back === 1) return 'yesterday';
  return new Date(utcOf(day)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}

/** "6 people came today", "1 person came yesterday", "14 people came Friday". */
export function visitLine(visitors: number, day: string, today: string): string {
  return `${plural(visitors, 'person', 'people')} came ${dayName(day, today)}`;
}

/** The days anyone came, newest first, as lines: a quiet day says nothing. */
export function visitLines(days: readonly { day: string; visitors: number }[], today: string): string[] {
  return days.filter((each) => each.visitors > 0).map((each) => visitLine(each.visitors, each.day, today));
}

/** The longest line, as the server counts it (spaces collapsed). */
export const LINE_LENGTH = 80;

const OFFERED = 'games.lounge.guestbook-offered';

/** This device's storage, or null where the browser refuses it (some private windows). */
export function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Leaving offers the guestbook at most once a day: has it been offered on `today` already?
 * Without storage to remember it, it counts as offered, so nobody is asked on every leave.
 */
export function offeredToday(storage: Pick<Storage, 'getItem'> | null, today: string): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(OFFERED) === today;
  } catch {
    return true;
  }
}

export function markOffered(storage: Pick<Storage, 'setItem'> | null, today: string): void {
  try {
    storage?.setItem(OFFERED, today);
  } catch {
    // Nowhere to remember it: the offer simply may come again.
  }
}
