'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { TwentyNineDetails } from '@games/api-client';
import { Button, DecisionDock, Hand, PlayingCard } from '@games/ui';
import type { TableProps } from '../types';
import { useTableDraft } from '../shared/table-draft';
import { repeatsNotice, turnState } from '../shared/turn-state';
import {
  bidAction,
  bidRange,
  cardStates,
  clampBid,
  handPoints,
  handRule,
  sortHand,
  suitName,
  teamOf,
} from './twenty-nine-view';

type Draft = { amount: number | null; trump: string | null };
const EMPTY: Draft = { amount: null, trump: null };

/**
 * The viewer's own hand and decisions: the bid stepper, the trump choice with its
 * confirm step, one-tap play of a legal card (dimmed cards say why), Ask for the
 * trump, Declare the pair and Deal the next hand. Every move is an offered action
 * sent unchanged (a bid carries the chosen amount).
 */
export function TwentyNineWorkspace({
  match,
  room,
  selfId,
  pending,
  onAction,
  data,
  myTeam,
}: TableProps & { data: TwentyNineDetails; myTeam: 0 | 1 | null }) {
  const blocked = pending || room.paused;
  const options = match.actions;
  const of = (type: string) => options.filter((option) => option.value.type === type);
  const [draft, setDraft] = useTableDraft<Draft>(
    `twenty-nine:${room.id}:${room.matchId ?? 'match'}:${room.matchVersion ?? 0}:${selfId}`,
    EMPTY,
  );
  const [note, setNote] = useState<{ version: number | null; text: string } | null>(null);
  const noteText = note?.version === room.matchVersion ? note.text : '';
  const turn = turnState(match, room, selfId);
  const hand = sortHand(match.hand);

  const range = bidRange(options);
  const skip = of('skip')[0];
  const trumps = of('choose_trump');
  const plays = of('play');
  const ask = of('ask_trump')[0];
  const pair = of('declare_pair')[0];
  const next = of('next_round')[0];

  const amount = range ? clampBid(draft.amount, range.min, range.max) : null;
  const chosenTrump = trumps.find((option) => option.value.card === draft.trump) ?? null;
  const states = plays.length ? cardStates(hand, options, data, selfId) : [];
  const playableIds = plays.length ? states.filter((s) => s.playable).map((s) => s.id) : undefined;
  const rule = handRule(states);

  function tap(id: string) {
    if (blocked) return;
    if (trumps.length) {
      setDraft((old) => ({ ...old, trump: old.trump === id ? null : id }));
      return;
    }
    const play = plays.find((option) => option.value.card === id);
    if (play) {
      setNote(null);
      onAction(play.value);
      return;
    }
    const state = states.find((item) => item.id === id);
    const card = hand.find((item) => item.id === id);
    if (state?.reason && card)
      setNote({ version: room.matchVersion, text: `${card.label}: ${state.reason}.` });
  }

  const bidderTeam = teamOf(data, data.bidder);
  const lines: string[] = [];
  if (range) {
    lines.push(`Your four cards hold ${handPoints(hand)} of the 28 points.`);
    if (amount === 28) lines.push('28 is the highest bid and ends the bidding at once.');
  } else if (trumps.length) {
    lines.push(
      chosenTrump
        ? 'Only you will see this card. It leaves your hand until someone asks for the trump.'
        : 'Tap a card in your hand to set it aside as trump.',
    );
  } else if (pair) {
    lines.push(
      myTeam !== null && myTeam === bidderTeam
        ? 'You hold the king and queen of trumps: your team’s target goes down by 4.'
        : 'You hold the king and queen of trumps: the bidders’ target goes up by 4.',
    );
  }
  if (ask)
    lines.push(
      data.bidder === selfId
        ? 'Reveal the trump: your hidden card comes back to your hand face up, and you must play a trump if you can.'
        : 'Ask for the trump: the hidden card is shown to everyone, and you must play a trump if you have one.',
    );
  const dockLines = lines.filter((line) => !repeatsNotice(line, turn.message));
  const showDock = Boolean(range || skip || trumps.length || ask || pair || next);
  const concealed = data.concealedTrump;
  // Between deals (and at the end) the hand is empty: only the dock, if any, remains.
  const holding = hand.length > 0 || Boolean(concealed);
  if (!holding && !showDock) return null;

  return (
    <section
      className="trick-workspace"
      aria-label="Your hand and decisions"
      data-viewer-pin="group"
    >
      {holding ? (
        <>
          <div className="trick-workspace__heading">
            <h2>
              Your hand{' '}
              <span className="trick-count">{`· ${hand.length} ${hand.length === 1 ? 'card' : 'cards'}`}</span>
            </h2>
            <p className="small muted trick-legend">Points: J 3 · 9 2 · A 1 · 10 1</p>
          </div>
          <div className="trick-hand-row">
            {concealed ? (
              <figure className="trick-concealed">
                <PlayingCard
                  card={concealed}
                  compact
                  label={`Your trump (hidden): ${concealed.label}`}
                />
                <figcaption>
                  Your trump (hidden)
                  <span className="sr-only">{`, ${suitName(concealed.suit)}`}</span>
                </figcaption>
              </figure>
            ) : null}
            <div className="trick-hand" data-viewer-pin="hand">
              <Hand
                cards={hand}
                label="Your hand"
                selectedIds={draft.trump && trumps.length ? [draft.trump] : []}
                playableIds={playableIds}
                disabled={blocked || !(plays.length || trumps.length)}
                onSelect={plays.length || trumps.length ? tap : undefined}
              />
            </div>
          </div>
        </>
      ) : null}
      {noteText || (rule && plays.length) ? (
        <p className="small trick-rule" role="status">
          {noteText || (
            <>
              {`${rule}.`}
              <span className="trick-rule__more"> Dimmed cards can’t be played now.</span>
            </>
          )}
        </p>
      ) : null}
      {showDock ? (
        <DecisionDock className="trick-dock" size="fit" label="Your 29 decisions" pending={pending}>
          {range && amount !== null ? (
            <div className="trick-bid" role="group" aria-label="Your bid">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Lower the bid"
                disabled={blocked || amount <= range.min}
                onClick={() => setDraft((old) => ({ ...old, amount: amount - 1 }))}
              >
                <Minus size={18} aria-hidden="true" />
              </Button>
              <output className="trick-bid__amount" aria-live="polite" aria-label="Bid amount">
                {amount}
              </output>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Raise the bid"
                disabled={blocked || amount >= range.max}
                onClick={() => setDraft((old) => ({ ...old, amount: amount + 1 }))}
              >
                <Plus size={18} aria-hidden="true" />
              </Button>
              <span className="small muted trick-bid__range">{`${range.min} to ${range.max}`}</span>
            </div>
          ) : null}
          {dockLines.map((line) => (
            <p key={line} className="small trick-dock__line">
              {line}
            </p>
          ))}
          <div className="trick-actions" data-decision-actions="">
            {range && amount !== null ? (
              <Button
                disabled={blocked}
                pending={pending}
                onClick={() => onAction(bidAction(range.option, amount))}
              >
                {`Bid ${amount}`}
              </Button>
            ) : null}
            {skip ? (
              <Button
                variant={range ? 'secondary' : 'primary'}
                disabled={blocked}
                onClick={() => onAction(skip.value)}
              >
                {skip.label}
              </Button>
            ) : null}
            {chosenTrump ? (
              <>
                <Button
                  disabled={blocked}
                  pending={pending}
                  onClick={() => onAction(chosenTrump.value)}
                >
                  {chosenTrump.label}
                </Button>
                <Button
                  variant="ghost"
                  disabled={pending}
                  onClick={() => setDraft((old) => ({ ...old, trump: null }))}
                >
                  Choose another
                </Button>
              </>
            ) : null}
            {pair ? (
              <Button disabled={blocked} onClick={() => onAction(pair.value)}>
                {pair.label}
              </Button>
            ) : null}
            {ask ? (
              <Button variant="secondary" disabled={blocked} onClick={() => onAction(ask.value)}>
                {ask.label}
              </Button>
            ) : null}
            {next ? (
              <Button disabled={blocked} pending={pending} onClick={() => onAction(next.value)}>
                {next.label}
              </Button>
            ) : null}
          </div>
        </DecisionDock>
      ) : null}
    </section>
  );
}
