/**
 * The server's statement rules (`backend/app/games/two_truths/engine.py`
 * `clean` and `same`), mirrored so a person sees a problem at the field before
 * anything is sent. The server still decides: a refused `write` is shown at
 * its field too. Messages never repeat the text.
 */

export const STATEMENT_MIN = 3;
export const STATEMENT_MAX = 100;

// Bidirectional overrides and isolates, the zero-width space, word joiner and BOM.
// The joiners U+200C and U+200D stay allowed: Indic scripts and emoji need them.
const INVISIBLE = /[\u202A-\u202E\u2066-\u2069\u200B\u2060\uFEFF]/u;
const CONTROL = /[\p{Cc}\u2028\u2029]/u;
// Python's `\b` is Unicode-aware for text patterns; lookarounds stand in for it here.
const LINK = new RegExp(
  String.raw`[a-z][a-z0-9+.-]*:\/\/|(?<![\p{L}\p{N}_])www\.|(?<![\p{L}\p{N}_])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.` +
    String.raw`(?:com|in|net|org|io|co|me|ly|app|dev|xyz|info|biz|link|gg|tv|site|online|shop)(?![\p{L}\p{N}_])`,
  'iu',
);

/** Trimmed with every run of spaces (no-break spaces too) turned into one, as the server stores it. */
export function collapse(text: string) {
  return text.split(/\s+/u).filter(Boolean).join(' ');
}

/** Characters as the server counts them (code points, not UTF-16 units). */
export function length(text: string) {
  return [...text].length;
}

export type StatementCheck = { value: string; error: string | null };

/** The statement as it would be saved, or why it can't be. */
export function checkStatement(
  text: string,
  limits: { minLength: number; maxLength: number } = {
    minLength: STATEMENT_MIN,
    maxLength: STATEMENT_MAX,
  },
): StatementCheck {
  if (CONTROL.test(text) || INVISIBLE.test(text))
    return { value: text, error: 'Remove line breaks and hidden characters.' };
  const value = collapse(text);
  const size = length(value);
  if (size < limits.minLength)
    return { value, error: `Write at least ${limits.minLength} characters.` };
  if (size > limits.maxLength)
    return { value, error: `Keep it to ${limits.maxLength} characters.` };
  if (LINK.test(value)) return { value, error: 'A statement can’t contain a link.' };
  return { value, error: null };
}

/** Two statements the server treats as the same, ignoring case and spacing. */
export function sameStatement(one: string, two: string) {
  return collapse(one).toLocaleLowerCase() === collapse(two).toLocaleLowerCase();
}

/** Line breaks typed or pasted into a one-line statement become spaces. */
export function flatten(text: string) {
  return text.replace(/[\r\n\t]+/g, ' ');
}
