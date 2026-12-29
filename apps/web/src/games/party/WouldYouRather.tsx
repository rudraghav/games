'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import {
  ApiError,
  readWouldRatherChoice,
  wouldRatherChoice,
  wouldRatherDetails,
  type WouldRatherSide,
} from '@games/api-client';
import { Avatar, Button, DecisionDock } from '@games/ui';
import type { TableProps } from '../types';
import { PlayerStrip } from '../shared/PlayerStrip';
import { useTableDraft } from '../shared/table-draft';
import { nameList } from '../shared/turn-state';
import { seatName } from '../shared/seat-names';
import { splitView } from './would-rather-view';

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
const letter = (side: WouldRatherSide) => side.toUpperCase();

type Draft = { pick: WouldRatherSide | 'pass' | null; guess: WouldRatherSide | null };

/**
 * Would you rather, the fourth party mode. Each round everyone makes one locked
 * decision in two taps: their own side, then which side they think most of the
 * room picks (or Pass). Nothing about anyone's decision is shown before the
 * reveal except who has decided; the reveal is the split with every name.
 */
export function WouldYouRatherTable(props: TableProps) {
  const { match, room, selfId, pending, onAction, moveError } = props;
  const data = wouldRatherDetails(match.detail);
  // The unsent decision belongs to this round only and survives a refresh.
  const [draft, setDraft] = useTableDraft<Draft>(
    `party:${room.id}:${room.matchId}:${data.mode}:${data.round}:${selfId}`,
    { pick: null, guess: null },
  );
  const member = (id: string) => room.members.find((item) => item.id === id);
  const display = (id: string) => (id === selfId ? 'You' : seatName(member(id)));
  const spotlight = member(data.spotlight);
  const spotlightName = data.spotlight === selfId ? 'You' : seatName(spotlight);
  const next = match.actions.find((option) => option.value.type === 'next_prompt');
  const picks = match.actions.filter((option) => option.value.type === 'pick');
  const blocked = pending || room.paused;
  const result = data.result;
  const finished = match.phase === 'finished';
  const left = data.rounds - data.round;
  const choice = draft.pick ? wouldRatherChoice(draft.pick, draft.guess) : null;
  const chosen = picks.find((option) => option.value.choice === choice);
  // Everyone decides at once, so a Lock in is often sent against a table another
  // seat has just moved on. That refusal (409) is not about this decision: send
  // the same decision again once the refreshed table arrives, at most twice.
  const sent = useRef<{ round: number; choice: string; version: number | null; tries: number }>(
    null,
  );
  useEffect(() => {
    const last = sent.current;
    if (!last) return;
    if (data.ownChoice || last.round !== data.round) {
      sent.current = null;
      return;
    }
    const stale = moveError instanceof ApiError && moveError.status === 409;
    const again = picks.find((option) => option.value.choice === last.choice);
    if (pending || room.paused || !stale || !again) return;
    if (room.matchVersion === last.version || last.tries >= 2) return;
    sent.current = { ...last, version: room.matchVersion, tries: last.tries + 1 };
    onAction(again.value);
  });
  const lock = () => {
    if (!chosen) return;
    sent.current = {
      round: data.round,
      choice: chosen.value.choice ?? '',
      version: room.matchVersion,
      tries: 0,
    };
    onAction(chosen.value);
  };
  const decided = data.submitted.length;
  const own = data.ownChoice ? readWouldRatherChoice(data.ownChoice) : null;
  const optionText = (side: WouldRatherSide) => data.options[side === 'a' ? 0 : 1];
  const split = result ? splitView(result, match.players, selfId) : null;

  const note = chosen
    ? pending
      ? 'Saving your choice…'
      : draft.pick === 'pass'
        ? 'Passing scores nothing this round.'
        : `You pick ${letter(draft.pick as WouldRatherSide)} and guess most pick ${letter(draft.guess!)}. Not locked in yet.`
    : draft.pick && draft.pick !== 'pass'
      ? 'Now guess which side most people pick.'
      : draft.guess
        ? 'Now choose your own side.'
        : null;

  return (
    <div className="table-layout stable-game-table">
      <PlayerStrip
        {...props}
        // A tick and the word for who has decided; never what.
        playerBadge={(player) => (!result && data.submitted.includes(player.id) ? '✓' : null)}
        playerCaption={(player) => {
          const total = plural(player.score, 'point');
          if (result) {
            const earned = result.points[player.id] ?? 0;
            return earned ? `${total} · +${earned}` : total;
          }
          return data.submitted.includes(player.id) ? `${total} · Decided` : total;
        }}
      />
      <section
        className="party-table wyr-table"
        data-mode="would-you-rather"
        aria-label="Would you rather table"
      >
        {room.members.some((item) => item.isBot) ? (
          <p className="small muted">Bot picks are simulated.</p>
        ) : null}
        <div className="party-table__topline">
          <p className="eyebrow">Would you rather</p>
          <span className="small tabular-nums">
            Round {data.round} of {data.rounds}
            {finished ? '' : left ? ` · ${plural(left, 'round')} left` : ' · last round'}
          </span>
        </div>
        <div className="party-spotlight">
          <Avatar
            name={seatName(spotlight)}
            seed={spotlight?.avatar}
            frame={spotlight?.frame}
            photo={spotlight?.photo}
          />
          <span>
            <small>Round host · brings up the next prompt</small>
            <strong>{spotlightName}</strong>
          </span>
        </div>
        <div className="party-prompt">
          <h2 id="wyr-prompt">{data.prompt}</h2>
          {/* While choosing, the options are the choice buttons below; at the reveal, the split. */}
          {picks.length || result ? null : (
            <div className="party-options" aria-label="The two options">
              {(['a', 'b'] as const).map((side) => (
                <p key={side}>
                  <b>{letter(side)}</b>
                  <span>{optionText(side)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
        <DecisionDock
          key={`${data.round}:${match.phase}`}
          className="party-decision-workspace"
          size="fit"
          label="Would you rather choices and reveal"
          // The whole decision is pinned only while it fits; Lock in and Next prompt always are,
          // so the choices never cover the prompt on a short phone.
          data-viewer-pin="hand"
          pending={pending}
        >
          {result && split ? (
            <div className="party-reveal wyr-reveal" aria-live="polite">
              <h3>{split.headline()}</h3>
              <p className="wyr-right">{split.rightLine(display)}</p>
              <div data-decision-actions data-viewer-pin="actions">
                {next ? (
                  <Button onClick={() => onAction(next.value)} disabled={blocked}>
                    {next.label}
                  </Button>
                ) : !finished ? (
                  <p className="small muted">{spotlightName} brings up the next prompt.</p>
                ) : null}
              </div>
              <div className="wyr-split">
                {(['a', 'b'] as const).map((side) => (
                  <section
                    key={side}
                    className="wyr-side-result"
                    data-majority={result.answer === side || undefined}
                    aria-label={`Picked ${letter(side)}`}
                  >
                    <header>
                      <b className="wyr-letter">{letter(side)}</b>
                      <span className="wyr-side-result__text">{optionText(side)}</span>
                      <span className="wyr-side-result__count tabular-nums">
                        {plural(result.tallies[side], 'pick')}
                        {result.answer === side ? ' · majority' : ''}
                      </span>
                    </header>
                    {split.sides[side].length ? (
                      <ul>
                        {split.sides[side].map((id) => {
                          const guess = result.predictions[id];
                          const earned = result.points[id] ?? 0;
                          return (
                            <li key={id}>
                              <strong>{display(id)}</strong>
                              <small>
                                {guess ? `guessed most pick ${letter(guess)}` : ''}
                                {earned ? ' · right, +1' : ''}
                              </small>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="small muted">Nobody picked this.</p>
                    )}
                  </section>
                ))}
              </div>
              {split.passed.length ? (
                <p className="small muted">Passed: {nameList(split.passed.map(display), 6)}</p>
              ) : null}
            </div>
          ) : (
            <div className="party-decisions wyr-decisions">
              <p className="small muted party-waiting tabular-nums" aria-live="polite">
                {decided} of {match.players.length} decided
              </p>
              {own ? (
                <div className="party-locked">
                  <Check size={19} aria-hidden="true" />
                  <span>
                    {own.pick === 'pass'
                      ? 'You passed this round.'
                      : `You picked ${letter(own.pick)} and guessed most pick ${letter(own.guess!)}.`}
                  </span>
                </div>
              ) : null}
              {picks.length ? (
                <>
                  <fieldset className="wyr-step">
                    <legend>Your pick</legend>
                    <div className="wyr-sides">
                      {(['a', 'b'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          className="wyr-side"
                          aria-pressed={draft.pick === side}
                          aria-describedby="wyr-prompt"
                          disabled={blocked}
                          onClick={() => setDraft((current) => ({ ...current, pick: side }))}
                        >
                          <b className="wyr-letter" aria-hidden="true">
                            {letter(side)}
                          </b>
                          <span className="wyr-side__text">
                            <span className="sr-only">{letter(side)}: </span>
                            {optionText(side)}
                          </span>
                          {draft.pick === side ? (
                            <span className="wyr-side__tag">
                              <Check size={16} aria-hidden="true" />
                              Your pick
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="wyr-step">
                    <legend>Which will most people pick?</legend>
                    <div className="wyr-guesses">
                      {(['a', 'b'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          className="wyr-guess"
                          aria-pressed={draft.guess === side && draft.pick !== 'pass'}
                          disabled={blocked}
                          onClick={() =>
                            setDraft((current) => ({
                              pick: current.pick === 'pass' ? null : current.pick,
                              guess: side,
                            }))
                          }
                        >
                          {draft.guess === side && draft.pick !== 'pass' ? (
                            <Check size={16} aria-hidden="true" />
                          ) : null}
                          Most pick {letter(side)}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <div
                    className="party-commit-bar wyr-commit"
                    data-decision-actions
                    data-viewer-pin="actions"
                  >
                    {note ? (
                      <p className="small party-commit-note" aria-live="polite">
                        {note}
                      </p>
                    ) : null}
                    <div className="wyr-commit__buttons">
                      <Button
                        variant="secondary"
                        aria-pressed={draft.pick === 'pass'}
                        disabled={blocked}
                        onClick={() =>
                          setDraft((current) =>
                            current.pick === 'pass'
                              ? { pick: null, guess: null }
                              : { pick: 'pass', guess: null },
                          )
                        }
                      >
                        {draft.pick === 'pass' ? <Check size={16} aria-hidden="true" /> : null}
                        Pass
                      </Button>
                      <Button
                        className="party-commit"
                        disabled={blocked || !chosen}
                        pending={pending}
                        onClick={lock}
                      >
                        {draft.pick === 'pass' ? 'Confirm pass' : 'Lock in'}
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </DecisionDock>
      </section>
    </div>
  );
}
