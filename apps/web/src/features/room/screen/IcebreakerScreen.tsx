import { Check, X } from 'lucide-react';
import {
  twoTruthsDetails,
  wouldRatherDetails,
  type Match,
  type Room,
  type WouldRatherSide,
} from '@games/api-client';
import { nameList } from '@/games/shared/turn-state';
import { splitView } from '@/games/party/would-rather-view';
import { standings, votesByStatement } from '@/games/two-truths/two-truths-view';
import { ScreenScores, ScreenSeat, memberOf, plural, ranked, screenName } from './ScreenParts';

/**
 * Would you rather on a TV: the two options large, who has decided (a tick,
 * never a side), then the split with each side's count, the majority in words
 * and who guessed it.
 */
export function WouldYouRatherScreen({ room, match }: { room: Room; match: Match }) {
  const data = wouldRatherDetails(match.detail);
  const name = (id: string) => screenName(room, id);
  const result = data.result;
  const finished = match.phase === 'finished';
  const split = result ? splitView(result, match.players, '') : null;
  const text = (side: WouldRatherSide) => data.options[side === 'a' ? 0 : 1];
  return (
    <div className="screen-prompt" data-mode="would-you-rather">
      <div className="screen-prompt__main">
        <p className="screen-eyebrow">
          Would you rather · Round {data.round} of {data.rounds}
        </p>
        <p className="screen-spotlight">Round host: {name(data.spotlight)}</p>
        <h1 className="screen-question">{data.prompt}</h1>
        <ol className="screen-options screen-options--two" aria-label="Options">
          {(['a', 'b'] as const).map((side) => (
            <li key={side} data-right={result ? result.answer === side : undefined}>
              <span className="screen-options__letter">{side.toUpperCase()}</span>
              <span className="screen-options__text">{text(side)}</span>
              {result ? (
                <span className="screen-options__tally">
                  {result.answer === side ? (
                    <b>
                      <Check size={24} strokeWidth={3} aria-hidden="true" /> Most picked
                    </b>
                  ) : null}
                  {plural(result.tallies[side], 'pick')}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        {result && split ? (
          <>
            <p className="screen-answer" aria-live="polite">
              {split.headline(text)}. {split.rightLine(name)}
            </p>
            <ul className="screen-tallies" aria-label="Who picked what">
              {(['a', 'b'] as const).map((side) =>
                split.sides[side].length ? (
                  <li key={side}>
                    <span>Picked {side.toUpperCase()}</span>
                    <b>{nameList(split.sides[side].map(name), 6)}</b>
                  </li>
                ) : null,
              )}
              {split.passed.length ? (
                <li>
                  <span>Passed</span>
                  <b>{nameList(split.passed.map(name), 6)}</b>
                </li>
              ) : null}
            </ul>
          </>
        ) : !finished ? (
          <>
            <p className="screen-progress" aria-live="polite">
              {data.submitted.length} of {match.players.length} decided
            </p>
            <ul className="screen-seats screen-seats--small" aria-label="Who has decided">
              {match.players.map((player) => (
                <ScreenSeat
                  key={player.id}
                  member={memberOf(room, player.id)}
                  mark={data.submitted.includes(player.id) ? 'tick' : null}
                  status={data.submitted.includes(player.id) ? 'Decided' : 'Choosing'}
                />
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <ScreenScores
        room={room}
        label={finished ? 'Final scores' : 'Scores'}
        winners={finished ? match.winners : []}
        rows={ranked(match.players.map((player) => ({ id: player.id, total: player.score })))}
      />
    </div>
  );
}

/**
 * Two truths and a lie on a TV. While everyone writes it shows only who is
 * ready; from a round's start, that player's three statements and who has
 * voted (never how); then the lie in words and each statement's voters.
 */
export function TwoTruthsScreen({ room, match }: { room: Room; match: Match }) {
  const data = twoTruthsDetails(match.detail);
  const name = (id: string) => screenName(room, id);
  const finished = match.phase === 'finished';
  const reveal = data.reveal;
  const shown = reveal ?? data.round;
  const votes = reveal ? votesByStatement(reveal) : null;
  const rows = standings(data, match.players);
  const scores = (
    <ScreenScores
      room={room}
      label={finished ? 'Final scores' : 'Scores'}
      winners={finished ? match.winners : []}
      rows={rows.map((row) => ({
        id: row.id,
        total: row.total,
        rank: row.rank,
        note: row.round ? `+${row.round}` : undefined,
      }))}
    />
  );
  if (match.phase === 'writing' || !shown)
    return (
      <div className="screen-prompt" data-mode="two-truths">
        <div className="screen-prompt__main">
          <p className="screen-eyebrow">Two truths and a lie</p>
          <h1 className="screen-question">Everyone is writing two truths and a lie.</h1>
          <p className="screen-progress" aria-live="polite">
            {data.ready.length} of {match.players.length} ready
          </p>
          <ul className="screen-seats screen-seats--small" aria-label="Who is ready">
            {match.players.map((player) => (
              <ScreenSeat
                key={player.id}
                member={memberOf(room, player.id)}
                mark={data.ready.includes(player.id) ? 'tick' : null}
                status={data.ready.includes(player.id) ? 'Ready' : 'Writing'}
              />
            ))}
          </ul>
        </div>
      </div>
    );
  const voters = match.players.filter((player) => player.id !== shown.spotlight);
  return (
    <div className="screen-prompt" data-mode="two-truths">
      <div className="screen-prompt__main">
        <p className="screen-eyebrow">
          Two truths and a lie · Round {shown.number} of {data.round?.total ?? match.players.length}
        </p>
        <p className="screen-spotlight">In the spotlight: {name(shown.spotlight)}</p>
        <h1 className="screen-question">
          {reveal ? 'The lie is revealed' : 'Which one is the lie?'}
        </h1>
        <ol className="screen-options screen-statements" aria-label="Statements">
          {shown.statements.map((text, index) => {
            const lie = reveal ? reveal.lie === index : undefined;
            return (
              <li key={index} data-lie={lie}>
                <span className="screen-options__letter">
                  {lie ? <X size={24} strokeWidth={3} aria-hidden="true" /> : index + 1}
                </span>
                <span className="screen-options__text">{text}</span>
                {votes ? (
                  <span className="screen-options__tally">
                    <b>{lie ? 'The lie' : 'True'}</b>
                    {plural(votes[index].length, 'vote')}
                    {votes[index].length ? ` · ${nameList(votes[index].map(name), 4)}` : ''}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
        {reveal ? (
          <p className="screen-answer" aria-live="polite">
            The lie was {reveal.lie + 1}.{' '}
            {reveal.fooled.length
              ? `${name(reveal.spotlight)} fooled ${plural(reveal.fooled.length, 'player')}.`
              : `Nobody was fooled by ${name(reveal.spotlight)}.`}
          </p>
        ) : (
          <>
            <p className="screen-progress" aria-live="polite">
              {data.voted.length} of {voters.length} voted
            </p>
            <ul className="screen-seats screen-seats--small" aria-label="Who has voted">
              {voters.map((player) => (
                <ScreenSeat
                  key={player.id}
                  member={memberOf(room, player.id)}
                  mark={data.voted.includes(player.id) ? 'tick' : null}
                  status={data.voted.includes(player.id) ? 'Voted' : 'Thinking'}
                />
              ))}
            </ul>
          </>
        )}
      </div>
      {reveal || finished ? scores : null}
    </div>
  );
}
