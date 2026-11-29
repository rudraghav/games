import type { Action, ActionOption } from '@games/api-client';
import { checkStatement, sameStatement } from './statement-rules';

export type Own = { statements: string[]; lie: number | null; locked: boolean };
export type Limits = { minLength: number; maxLength: number };

/** What the person has asked for so far: the texts they left, the lie, and Lock in. */
export type Wanted = {
  /** Each field's text as it was when the person left it (or pressed Lock in). */
  texts: string[];
  lie: number | null;
  lock: boolean;
};

export type Move = { key: string; action: Action };

/**
 * A field's problem before anything is sent: the statement rules, then a
 * repeat of another field. Empty fields only count once Lock in is pressed.
 */
export function fieldErrors(texts: string[], limits: Limits, requireAll: boolean) {
  return texts.map((text, slot) => {
    if (!text.trim()) return requireAll ? 'Write this statement before locking in.' : null;
    const check = checkStatement(text, limits);
    if (check.error) return check.error;
    const repeat = texts.some(
      (other, i) => i !== slot && other.trim() && sameStatement(other, check.value),
    );
    return repeat ? 'Each statement needs to be different.' : null;
  });
}

/**
 * The one move that brings the saved draft closer to what the person asked
 * for, or null when there is nothing to send. Writes go first (in slot order),
 * then the lie, then Lock in once everything above is saved. A text the server
 * already refused (`refused[slot]`) is not sent again until it changes.
 */
export function nextWritingMove(
  own: Own,
  wanted: Wanted,
  actions: ActionOption[],
  limits: Limits,
  refused: (string | null)[],
): Move | null {
  if (own.locked) return null;
  const errors = fieldErrors(wanted.texts, limits, false);
  for (let slot = 0; slot < wanted.texts.length; slot += 1) {
    const text = wanted.texts[slot];
    if (!text.trim() || errors[slot] || refused[slot] === text) continue;
    const value = checkStatement(text, limits).value;
    if (value === own.statements[slot]) continue;
    const offer = actions.find(
      (option) => option.value.type === 'write' && option.value.slot === slot,
    );
    if (offer) return { key: `write:${slot}`, action: { ...offer.value, choice: value } };
  }
  if (wanted.lie !== null && wanted.lie !== own.lie) {
    const offer = actions.find(
      (option) => option.value.type === 'mark_lie' && option.value.slot === wanted.lie,
    );
    if (offer) return { key: `lie:${wanted.lie}`, action: offer.value };
  }
  if (!wanted.lock) return null;
  const saved = wanted.texts.every(
    (text, slot) => text.trim() && checkStatement(text, limits).value === own.statements[slot],
  );
  if (!saved || own.lie === null || own.lie !== wanted.lie) return null;
  const lock = actions.find((option) => option.value.type === 'lock');
  return lock ? { key: 'lock', action: lock.value } : null;
}
