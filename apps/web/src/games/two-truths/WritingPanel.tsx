'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { ApiError, type Action, type ActionOption, type TwoTruthsDetails } from '@games/api-client';
import { Button, DecisionDock } from '@games/ui';
import { checkStatement, flatten, length } from './statement-rules';
import { fieldErrors, nextWritingMove, type Own, type Wanted } from './writing-outbox';
import { plural } from './two-truths-view';

/** How long a sent move may go unseen (the room drops a move sent while another saves). */
const UNSEEN_MS = 2500;
/** After a stale refusal, how long to wait for the refreshed table before sending again. */
const STALE_MS = 1500;
const SLOTS = [0, 1, 2] as const;

type Flight = {
  key: string;
  text: string | null;
  version: number | null;
  sentAt: number;
  sawPending: boolean;
};

type Props = {
  own: Own;
  limits: TwoTruthsDetails['limits'];
  actions: ActionOption[];
  pending: boolean;
  paused: boolean;
  version: number | null;
  moveError?: Error | null;
  onAction: (action: Action) => void;
};

/**
 * The viewer's three statements while everyone writes. The person types
 * freely; a field is sent as a `write` when they leave it, the lie as a
 * `mark_lie` as soon as it is chosen, and Lock in sends whatever is left and
 * then `lock`. The room sends one move at a time, so moves go out one after
 * another from what the person asked for (`nextWritingMove`). A move refused
 * because the table changed is sent again once the table is up to date; one the
 * server refuses (422) shows its reason at the field and is not sent again
 * until the person changes it.
 */
export function WritingPanel({
  own,
  limits,
  actions,
  pending,
  paused,
  version,
  moveError,
  onAction,
}: Props) {
  const [drafts, setDrafts] = useState<string[]>(own.statements);
  const [wanted, setWanted] = useState<Wanted>({
    texts: own.statements,
    lie: own.lie,
    lock: false,
  });
  const [touched, setTouched] = useState([false, false, false]);
  const [refused, setRefused] = useState<(string | null)[]>([null, null, null]);
  const [serverErrors, setServerErrors] = useState<(string | null)[]>([null, null, null]);
  const [problem, setProblem] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const flight = useRef<Flight | null>(null);
  const tries = useRef(new Map<string, number>());
  const hold = useRef<{ until: number; version: number | null } | null>(null);
  const fields = useRef<(HTMLTextAreaElement | null)[]>([]);

  // Another tab (or a refresh) may have saved a field: follow it unless this
  // tab has its own unsent change there.
  const [seen, setSeen] = useState(own);
  if (JSON.stringify(seen) !== JSON.stringify(own)) {
    setSeen(own);
    const follow = (text: string, slot: number) =>
      text === seen.statements[slot] ? own.statements[slot] : text;
    setDrafts((current) => current.map(follow));
    setWanted((current) => ({
      ...current,
      texts: current.texts.map(follow),
      lie: current.lie === seen.lie ? own.lie : current.lie,
    }));
  }

  const want = (update: (current: Wanted) => Wanted) => {
    tries.current.clear();
    setWanted(update);
  };

  function refuse(sent: Flight, message: string) {
    if (sent.key.startsWith('write:')) {
      const slot = Number(sent.key.slice(6));
      setRefused((current) => current.map((text, i) => (i === slot ? sent.text : text)));
      setServerErrors((current) => current.map((text, i) => (i === slot ? message : text)));
      setWanted((current) => ({ ...current, lock: false }));
    } else if (sent.key.startsWith('lie:')) {
      setWanted((current) => ({ ...current, lie: own.lie, lock: false }));
      setProblem(message);
    } else {
      setWanted((current) => ({ ...current, lock: false }));
      setProblem(message);
    }
  }

  useEffect(() => {
    if (own.locked) return;
    const sent = flight.current;
    if (sent) {
      if (pending) {
        sent.sawPending = true;
        return;
      }
      if (!sent.sawPending) {
        const wait = sent.sentAt + UNSEEN_MS - Date.now();
        if (wait > 0) {
          const timer = window.setTimeout(() => setTick((n) => n + 1), wait);
          return () => window.clearTimeout(timer);
        }
        flight.current = null;
      } else {
        flight.current = null;
        if (version === sent.version) {
          if (moveError instanceof ApiError && moveError.status === 422) {
            refuse(sent, moveError.message);
            return;
          }
          // Out of date (or unreachable): wait for the refreshed table, then try again.
          hold.current = { until: Date.now() + STALE_MS, version };
        }
      }
    }
    if (pending || paused) return;
    if (hold.current && hold.current.version === version) {
      const wait = hold.current.until - Date.now();
      if (wait > 0) {
        const timer = window.setTimeout(() => setTick((n) => n + 1), wait);
        return () => window.clearTimeout(timer);
      }
    }
    hold.current = null;
    const move = nextWritingMove(own, wanted, actions, limits, refused);
    if (!move) return;
    const id = `${move.key}:${move.action.choice ?? ''}`;
    const count = tries.current.get(id) ?? 0;
    const text = move.key.startsWith('write:') ? wanted.texts[move.action.slot ?? 0] : null;
    if (count >= 3) {
      refuse(
        { key: move.key, text, version, sentAt: 0, sawPending: true },
        'This wasn’t saved. Check your connection and try again.',
      );
      return;
    }
    tries.current.set(id, count + 1);
    flight.current = { key: move.key, text, version, sentAt: Date.now(), sawPending: false };
    onAction(move.action);
  });

  const errors = fieldErrors(drafts, limits, false);
  const shown = SLOTS.map((slot) => {
    if (refused[slot] !== null && refused[slot] === drafts[slot]) return serverErrors[slot];
    const tooLong = length(drafts[slot].trim()) > limits.maxLength;
    return touched[slot] || tooLong ? errors[slot] : null;
  });
  const saved = SLOTS.map(
    (slot) =>
      Boolean(drafts[slot].trim()) &&
      checkStatement(drafts[slot], limits).value === own.statements[slot],
  );
  const unsaved = SLOTS.some(
    (slot) => drafts[slot].trim() && !saved[slot] && !shown[slot] && !errors[slot],
  );

  function leave(slot: number) {
    setTouched((current) => current.map((value, i) => (i === slot ? true : value)));
    want((current) => ({
      ...current,
      texts: current.texts.map((text, i) => (i === slot ? drafts[slot] : text)),
    }));
  }

  function lock(event: FormEvent) {
    event.preventDefault();
    setTouched([true, true, true]);
    const required = fieldErrors(drafts, limits, true);
    const lieMissing = wanted.lie === null;
    const first = required.findIndex(Boolean);
    setProblem(lieMissing && first < 0 ? 'Choose which statement is the lie.' : null);
    if (first >= 0 || lieMissing) {
      if (first >= 0) fields.current[first]?.focus();
      else document.querySelector<HTMLInputElement>('input[name="two-truths-lie"]')?.focus();
      want((current) => ({ ...current, texts: drafts }));
      return;
    }
    want((current) => ({ ...current, texts: drafts, lock: true }));
  }

  const status = wanted.lock
    ? 'Locking in…'
    : unsaved || pending
      ? 'Saving…'
      : saved.every(Boolean) && own.lie !== null
        ? 'All three are saved. Nothing can change after you lock in.'
        : 'Each statement saves when you leave it. You can change anything until you lock in.';

  return (
    <form className="tt-form" onSubmit={lock} noValidate aria-labelledby="tt-form-heading">
      <h2 id="tt-form-heading" className="tt-heading">
        Your three statements
      </h2>
      <ol className="tt-fields">
        {SLOTS.map((slot) => {
          const id = `tt-statement-${slot}`;
          const error = shown[slot];
          const size = length(drafts[slot].trim());
          return (
            <li key={slot} className="tt-field" data-lie={wanted.lie === slot || undefined}>
              <label htmlFor={id} className="tt-field__label">
                Statement {slot + 1}
              </label>
              <textarea
                ref={(element) => {
                  fields.current[slot] = element;
                }}
                id={id}
                className="tt-field__input"
                rows={2}
                value={drafts[slot]}
                autoComplete="off"
                spellCheck
                disabled={paused}
                aria-invalid={error ? true : undefined}
                aria-describedby={`${id}-count${error ? ` ${id}-error` : ''}`}
                onChange={(event) => {
                  const text = flatten(event.target.value);
                  setDrafts((current) => current.map((value, i) => (i === slot ? text : value)));
                }}
                onBlur={() => leave(slot)}
                onKeyDown={(event) => {
                  // A statement is one line: Enter saves it instead of adding a break.
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
              />
              <div className="tt-field__foot">
                {error ? (
                  <p id={`${id}-error`} className="tt-field__error">
                    {error}
                  </p>
                ) : saved[slot] ? (
                  <p className="tt-field__saved">
                    <Check size={14} aria-hidden="true" />
                    Saved
                  </p>
                ) : (
                  <span />
                )}
                <span
                  id={`${id}-count`}
                  className="tt-field__count tabular-nums"
                  data-over={size > limits.maxLength || undefined}
                >
                  <span className="sr-only">Characters: </span>
                  {size} / {limits.maxLength}
                </span>
              </div>
              <label className="tt-lie">
                <input
                  type="radio"
                  name="two-truths-lie"
                  checked={wanted.lie === slot}
                  aria-label={`Statement ${slot + 1} is the lie`}
                  disabled={paused}
                  onChange={() => {
                    setProblem(null);
                    want((current) => ({ ...current, lie: slot }));
                  }}
                />
                <span aria-hidden="true">This is the lie</span>
              </label>
            </li>
          );
        })}
      </ol>
      <DecisionDock
        className="tt-dock"
        size="fit"
        label="Lock in your statements"
        pending={pending}
      >
        <p className="small tt-dock__line" aria-live="polite">
          {problem ? <span className="tt-field__error">{problem}</span> : status}
        </p>
        <Button type="submit" disabled={paused || wanted.lock} pending={wanted.lock}>
          Lock in
        </Button>
      </DecisionDock>
    </form>
  );
}

/** A locked set, read back to its writer: the three statements and which is the lie. */
export function LockedStatements({
  own,
  ready,
  seats,
}: {
  own: Own;
  ready: number;
  seats: number;
}) {
  return (
    <section className="tt-locked" aria-labelledby="tt-locked-heading">
      <h2 id="tt-locked-heading" className="tt-heading">
        Your statements are locked in
      </h2>
      <ol className="tt-statements">
        {own.statements.map((text, slot) => (
          <li
            key={slot}
            className="tt-statement"
            data-state={own.lie === slot ? 'own-lie' : 'open'}
          >
            <div className="tt-statement__body">
              <span className="tt-statement__number" aria-hidden="true">
                {slot + 1}
              </span>
              <span className="tt-statement__text">{text}</span>
              <span className="tt-statement__tag small">
                {own.lie === slot ? 'Your lie' : 'True'}
              </span>
            </div>
          </li>
        ))}
      </ol>
      <p className="small muted tabular-nums" aria-live="polite">
        {ready} of {plural(seats, 'player')} ready
      </p>
    </section>
  );
}
