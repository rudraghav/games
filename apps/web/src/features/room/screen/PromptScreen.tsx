import { Sparkles } from 'lucide-react';
import {
  partyDetails,
  truthOrDareDetails,
  type Match,
  type Room,
  type TruthOrDareCandidate,
} from '@games/api-client';
import { partyHeadline, partyTitles } from '@/games/party/party-view';
import { rankByTotal } from '@/games/shared/ranking';
import { seatNameOf } from '@/games/shared/seat-names';
import { promptKinds, resultLine } from '@/games/truth-or-dare/truth-or-dare-view';
import { plural } from '@/shared/words';
import { MatchScores, ScreenProgress } from './ScreenParts';

/**
 * Most Likely, Hot Seat and Spill or Chill on a TV: the round, who is in the
 * spotlight, the prompt very large, who has locked in (a tick, never the
 * choice), then the result in words and the scores.
 */
export function PartyScreen({ room, match }: { room: Room; match: Match }) {
  const data = partyDetails(match.detail);
  const name = (id: string) => seatNameOf(room, id);
  const result = data.result;
  const finished = match.phase === 'finished';
  const waitingOn =
    data.mode === 'spill-or-chill' ? [data.spotlight] : match.players.map((p) => p.id);
  const headline = partyHeadline(data, match.players, name);
  const votes =
    result && data.mode === 'most-likely'
      ? match.players
          .filter((player) => (result.tallies[player.id] ?? 0) > 0)
          .sort((a, b) => (result.tallies[b.id] ?? 0) - (result.tallies[a.id] ?? 0))
      : [];
  return (
    <div className="screen-prompt" data-mode={data.mode}>
      <div className="screen-prompt__main">
        <p className="screen-eyebrow">
          {partyTitles[data.mode]} · Round {data.round} of {data.rounds}
        </p>
        <p className="screen-spotlight">
          {data.mode === 'most-likely'
            ? `Round host: ${name(data.spotlight)}`
            : data.mode === 'hot-seat'
              ? `In the hot seat: ${name(data.spotlight)}`
              : `In the spotlight: ${name(data.spotlight)}`}
        </p>
        <h1 className="screen-question">
          <Sparkles size={40} aria-hidden="true" />
          {data.prompt}
        </h1>
        {data.mode === 'hot-seat' ? (
          <ol className="screen-options screen-options--two" aria-label="Options">
            {data.options.map((option, index) => (
              <li
                key={option}
                data-right={result ? result.answer === (index ? 'b' : 'a') : undefined}
              >
                <span className="screen-options__letter">{index ? 'B' : 'A'}</span>
                <span className="screen-options__text">{option}</span>
              </li>
            ))}
          </ol>
        ) : null}
        {headline ? (
          <p className="screen-answer" aria-live="polite">
            {headline}
          </p>
        ) : !finished ? (
          <ScreenProgress
            room={room}
            ids={waitingOn}
            done={data.submitted}
            word="locked in"
            doneLabel="Locked in"
            waitingLabel="Choosing"
            listLabel="Who has locked in"
          />
        ) : null}
        {votes.length ? (
          <ul className="screen-tallies" aria-label="Votes">
            {votes.map((player) => (
              <li key={player.id}>
                <span>{name(player.id)}</span>
                <b>{plural(result!.tallies[player.id], 'vote')}</b>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <MatchScores room={room} match={match} />
    </div>
  );
}

/** Truth or Dare on a TV: whose turn, Truth / Dare / Burning building in words, the prompt large. */
export function TruthOrDareScreen({ room, match }: { room: Room; match: Match }) {
  const data = truthOrDareDetails(match.detail);
  const name = (id: string) => seatNameOf(room, id);
  const candidate = (item: TruthOrDareCandidate) => (item.player ? name(item.player) : item.label!);
  const prompt = data.prompt;
  const last = data.lastResult;
  const finished = match.phase === 'finished';
  const current = prompt?.player ?? match.currentPlayer;
  const Kind = prompt ? promptKinds[prompt.kind] : null;
  const lastLine = last ? resultLine(last, name(last.player)) : null;
  return (
    <div className="screen-prompt" data-mode="truth-or-dare">
      <div className="screen-prompt__main">
        <p className="screen-eyebrow">
          Truth or Dare{data.edition === 'naughty' ? ' · 18+ edition' : ''}
        </p>
        {/* Before a prompt the heading already names whose turn it is. */}
        {current && prompt && !finished ? (
          <p className="screen-spotlight">{`${name(current)}’s turn`}</p>
        ) : null}
        {prompt && Kind ? (
          <>
            <p className="screen-kind" data-kind={prompt.kind}>
              <Kind.Icon size={28} aria-hidden="true" />
              {Kind.label}
              {prompt.swapped ? ' · swapped' : ''}
            </p>
            <h1 className="screen-question">
              {prompt.text ?? 'This prompt is held back until you confirm the 18+ edition.'}
            </h1>
            {prompt.candidates ? (
              <ul className="screen-tallies" aria-label="Candidates">
                {prompt.candidates.map((item, index) => (
                  <li key={index}>
                    <span>{candidate(item)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : !finished && current ? (
          <h1 className="screen-question">{`${name(current)} is choosing Truth or Dare.`}</h1>
        ) : null}
        {lastLine ? (
          <p className="screen-answer" aria-live="polite">
            Last turn: {lastLine} ({last!.points ? `+${last!.points}` : '0'}).
            {last!.text && !prompt ? ` ${last!.text}` : ''}
          </p>
        ) : null}
        {last?.candidates && last.fates && data.fates ? (
          <ul className="screen-tallies" aria-label="Fates chosen">
            {last.candidates.map((item, index) => (
              <li key={index}>
                <span>{candidate(item)}</span>
                <b>{data.fates![last.fates![index]]}</b>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <MatchScores
        room={room}
        match={match}
        rows={rankByTotal(
          match.players.map((player) => ({
            id: player.id,
            total: data.scores[player.id] ?? player.score,
          })),
        )}
      />
    </div>
  );
}
