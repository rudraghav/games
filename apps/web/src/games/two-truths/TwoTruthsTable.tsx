'use client';

import { Check, Eye, X } from 'lucide-react';
import { twoTruthsDetails, type TwoTruthsDetails } from '@games/api-client';
import { Avatar, Button } from '@games/ui';
import type { TableProps } from '../types';
import { PlayerStrip } from '../shared/PlayerStrip';
import { nameList } from '../shared/turn-state';
import { seatName } from '../shared/seat-names';
import { LockedStatements, WritingPanel } from './WritingPanel';
import { plural, standings, unvoted, voters, votesByStatement } from './two-truths-view';

/**
 * Two truths and a lie. Everyone writes three statements at once and marks the
 * lie; then each player has one round in the spotlight while the others vote
 * for the lie. Statements are typed text: React prints them as text, and they
 * never reach a title, a notification or the move history (the server's history
 * labels are fixed wording).
 */
export function TwoTruthsTable(props: TableProps) {
  const { match, room, selfId, pending, onAction, moveError } = props;
  const data = twoTruthsDetails(match.detail);
  const blocked = pending || room.paused;
  const member = (id: string) => room.members.find((item) => item.id === id);
  const display = (id: string) => (id === selfId ? 'You' : seatName(member(id)));
  const writing = match.phase === 'writing';
  const shown = data.reveal ?? data.round;
  const spotlight = data.round?.spotlight ?? data.reveal?.spotlight ?? null;
  const voting = data.round && !data.reveal ? data.round : null;
  const seatVoters = spotlight ? voters(match.players, spotlight) : [];

  return (
    <div className="table-layout stable-game-table tt-game" data-phase={match.phase}>
      <PlayerStrip
        {...props}
        // A tick and a word for who is ready or has voted; never what.
        playerBadge={(player) =>
          (writing && data.ready.includes(player.id)) || (voting && data.voted.includes(player.id))
            ? '✓'
            : null
        }
        playerCaption={(player) => {
          const total = plural(data.scores[player.id] ?? player.score, 'point');
          if (writing) return `${total} · ${data.ready.includes(player.id) ? 'Ready' : 'Writing'}`;
          if (voting) {
            if (player.id === voting.spotlight) return `${total} · Spotlight`;
            return data.voted.includes(player.id) ? `${total} · Voted` : total;
          }
          const earned = data.reveal?.points[player.id] ?? 0;
          return earned ? `${total} · +${earned}` : total;
        }}
      />
      <section className="tt-table" aria-label="Two truths and a lie table">
        {room.members.some((item) => item.isBot) ? (
          <p className="small muted">Bot statements are made up, and bot votes are simulated.</p>
        ) : null}
        {writing ? (
          data.own && !data.own.locked ? (
            <WritingPanel
              key={`${room.matchId}:${selfId}`}
              own={data.own}
              limits={data.limits}
              actions={match.actions}
              pending={pending}
              paused={room.paused}
              version={room.matchVersion}
              moveError={moveError}
              onAction={onAction}
            />
          ) : data.own ? (
            <LockedStatements
              own={data.own}
              ready={data.ready.length}
              seats={match.players.length}
            />
          ) : (
            <p className="tt-heading">
              {data.ready.length} of {plural(match.players.length, 'player')} ready
            </p>
          )
        ) : shown && spotlight ? (
          <Round
            data={data}
            match={match}
            room={room}
            selfId={selfId}
            blocked={blocked}
            onAction={onAction}
            display={display}
            voterCount={seatVoters.length}
          />
        ) : null}
        {!writing ? <Scores data={data} match={match} selfId={selfId} display={display} /> : null}
      </section>
    </div>
  );
}

function Round({
  data,
  match,
  room,
  selfId,
  blocked,
  onAction,
  display,
  voterCount,
}: {
  data: TwoTruthsDetails;
  match: TableProps['match'];
  room: TableProps['room'];
  selfId: string;
  blocked: boolean;
  onAction: TableProps['onAction'];
  display: (id: string) => string;
  voterCount: number;
}) {
  const reveal = data.reveal;
  const shown = (reveal ?? data.round)!;
  const spotlight = shown.spotlight;
  const seat = room.members.find((item) => item.id === spotlight);
  const mine = spotlight === selfId;
  const votes = reveal ? votesByStatement(reveal) : null;
  const missed = reveal ? unvoted(reveal) : [];
  const voteFor = (index: number) =>
    match.actions.find(
      (option) => option.value.type === 'vote' && option.value.choice === String(index),
    );
  const revealNow = match.actions.find((option) => option.value.type === 'reveal');
  const next = match.actions.find((option) => option.value.type === 'next');
  const total = data.round?.total ?? match.players.length;
  const waiting = voterCount - data.voted.length;
  const fooled = reveal?.fooled.length ?? 0;

  return (
    <>
      <header className="tt-round">
        <Avatar name={seatName(seat)} seed={seat?.avatar} frame={seat?.frame} photo={seat?.photo} />
        <span className="tt-round__copy">
          <span className="small muted tabular-nums">
            Round {shown.number} of {total}
          </span>
          <strong className="tt-round__name">
            {mine ? 'Your statements' : `${seatName(seat)}’s statements`}
          </strong>
        </span>
      </header>
      <ol
        className="tt-statements"
        aria-label={mine ? 'Your statements' : `${seatName(seat)}’s statements`}
        data-viewer-pin="hand"
      >
        {shown.statements.map((text, index) => {
          const option = reveal ? undefined : voteFor(index);
          const own = data.myVote === index || (reveal?.votes[selfId] ?? null) === index;
          const lie = reveal ? reveal.lie === index : false;
          const state = reveal
            ? lie
              ? 'lie'
              : 'true'
            : mine && data.myLie === index
              ? 'own-lie'
              : own
                ? 'chosen'
                : 'open';
          const tags = [
            reveal ? (lie ? 'The lie' : 'True') : mine && data.myLie === index ? 'Your lie' : null,
            own && !mine ? 'Your guess' : null,
          ].filter(Boolean);
          const body = (
            <>
              <span className="tt-statement__number" aria-hidden="true">
                {reveal ? (
                  lie ? (
                    <X size={18} strokeWidth={3} />
                  ) : (
                    <Check size={18} strokeWidth={3} />
                  )
                ) : (
                  index + 1
                )}
              </span>
              <span className="tt-statement__text">
                {option ? <span className="sr-only">I think this is the lie: </span> : null}
                {text}
              </span>
              {tags.length || votes ? (
                <span className="tt-statement__tag small">
                  {tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                  {votes ? (
                    <span className="tt-statement__votes">
                      {votes[index].length
                        ? `${plural(votes[index].length, 'vote')}: ${nameList(votes[index].map(display), 4)}`
                        : 'No votes'}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </>
          );
          return (
            <li key={index} className="tt-statement" data-state={state}>
              {option ? (
                <button
                  type="button"
                  className="tt-statement__body"
                  disabled={blocked}
                  onClick={() => onAction(option.value)}
                >
                  {body}
                </button>
              ) : (
                <div className="tt-statement__body">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      {reveal ? (
        <p className="tt-reveal-line" aria-live="polite">
          {mine
            ? fooled
              ? `You fooled ${plural(fooled, 'player')} (+${fooled}).`
              : 'Nobody was fooled.'
            : fooled
              ? `${seatName(seat)} fooled ${plural(fooled, 'player')} (+${fooled}).`
              : `Nobody was fooled by ${seatName(seat)}.`}
          {reveal.correct.length
            ? ` Spotted the lie: ${nameList(reveal.correct.map(display), 4)} (+1${reveal.correct.length > 1 ? ' each' : ''}).`
            : ''}
          {missed.length ? ` No vote: ${nameList(missed.map(display), 4)}.` : ''}
        </p>
      ) : null}
      {reveal && !next ? null : (
        <div className="tt-actions" aria-live="polite" data-viewer-pin="actions">
          {reveal ? null : (
            <p className="tt-actions__line tabular-nums">
              {data.voted.length} of {voterCount} voted
            </p>
          )}
          {revealNow ? (
            <Button
              variant="secondary"
              disabled={blocked}
              aria-describedby="tt-reveal-note"
              onClick={() => onAction(revealNow.value)}
            >
              <Eye size={17} aria-hidden="true" />
              Reveal now
            </Button>
          ) : null}
          {next ? (
            <Button disabled={blocked} onClick={() => onAction(next.value)}>
              {next.label}
            </Button>
          ) : null}
          {revealNow ? (
            <p className="small muted tt-actions__note" id="tt-reveal-note">
              Anyone can reveal once someone has voted.
              {waiting ? ` ${plural(waiting, 'player')} still voting would score nothing.` : ''}
            </p>
          ) : null}
        </div>
      )}
    </>
  );
}

function Scores({
  data,
  match,
  selfId,
  display,
}: {
  data: TwoTruthsDetails;
  match: TableProps['match'];
  selfId: string;
  display: (id: string) => string;
}) {
  const finished = match.phase === 'finished';
  const rows = standings(data, match.players);
  return (
    <section className="tt-scores" aria-labelledby="tt-scores-heading">
      <div className="tt-scores__heading">
        <h2 id="tt-scores-heading">{finished ? 'Final scores' : 'Scores'}</h2>
        <span className="small muted">+1 for spotting a lie, +1 for each player you fool</span>
      </div>
      <table className="tt-board">
        <thead>
          <tr>
            <th scope="col" className="tt-board__rank">
              <span className="sr-only">Rank</span>
            </th>
            <th scope="col">Player</th>
            {data.reveal ? <th scope="col">This round</th> : null}
            <th scope="col" className="tt-board__total">
              Points
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const winner = finished && match.winners.includes(row.id);
            return (
              <tr key={row.id} data-self={row.id === selfId || undefined}>
                <td className="tt-board__rank tabular-nums">{row.rank}</td>
                <th scope="row" className="tt-board__name">
                  {display(row.id)}
                  {winner ? <span className="tt-board__winner small">Winner</span> : null}
                </th>
                {data.reveal ? (
                  <td className="tt-board__round tabular-nums">
                    {row.round ? `+${row.round}` : '0'}
                  </td>
                ) : null}
                <td className="tt-board__total tabular-nums">{row.total}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
