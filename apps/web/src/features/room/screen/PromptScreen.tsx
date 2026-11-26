import { Flame, MessageCircle, Sparkles, Zap } from 'lucide-react';
import {
  partyDetails,
  truthOrDareDetails,
  type Match,
  type Room,
  type TruthOrDareCandidate,
} from '@games/api-client';
import { nameList } from '@/games/shared/turn-state';
import { ScreenScores, ScreenSeat, memberOf, plural, ranked, screenName } from './ScreenParts';

const titles = {
  'spill-or-chill': 'Spill or Chill',
  'most-likely': 'Most Likely',
  'hot-seat': 'Hot Seat',
};

function scores(room: Room, match: Match, totals?: Record<string, number>) {
  return ranked(
    match.players.map((player) => ({ id: player.id, total: totals?.[player.id] ?? player.score })),
  );
}

/**
 * Most Likely, Hot Seat and Spill or Chill on a TV: the round, who is in the
 * spotlight, the prompt very large, who has locked in (a tick, never the
 * choice), then the result in words and the scores.
 */
export function PartyScreen({ room, match }: { room: Room; match: Match }) {
  const data = partyDetails(match.detail);
  const name = (id: string) => screenName(room, id);
  const result = data.result;
  const finished = match.phase === 'finished';
  const waitingOn =
    data.mode === 'spill-or-chill' ? [data.spotlight] : match.players.map((p) => p.id);
  const headline = (() => {
    if (!result) return null;
    if (data.mode === 'most-likely') {
      const top = Math.max(0, ...Object.values(result.tallies));
      if (!top) return 'Everyone passed. No points this round.';
      const leaders = match.players
        .filter((p) => result.tallies[p.id] === top)
        .map((p) => name(p.id));
      return `Most likely: ${nameList(leaders, 4)} · ${plural(top, 'vote')}${leaders.length > 1 ? ' each' : ''}`;
    }
    if (data.mode === 'hot-seat') {
      if (result.answer === 'pass') return `${name(data.spotlight)} passed. No points this round.`;
      const option = result.answer === 'a' ? data.options[0] : data.options[1];
      // Counted as the table counts it, so the TV and the phones agree.
      const right = Object.values(result.points).filter((points) => points > 0);
      return `${name(data.spotlight)} chose ${result.answer?.toUpperCase()} · ${option}. ${plural(right.length, 'correct prediction')}.`;
    }
    const answer = result.choices[data.spotlight];
    return `${name(data.spotlight)} ${answer === 'share' ? 'spilled (+1)' : answer === 'chill' ? 'chilled (+1)' : 'passed (no point)'}.`;
  })();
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
          {titles[data.mode]} · Round {data.round} of {data.rounds}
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
          <>
            <p className="screen-progress" aria-live="polite">
              {data.submitted.filter((id) => waitingOn.includes(id)).length} of {waitingOn.length}{' '}
              locked in
            </p>
            <ul className="screen-seats screen-seats--small" aria-label="Who has locked in">
              {waitingOn.map((id) => (
                <ScreenSeat
                  key={id}
                  member={memberOf(room, id)}
                  mark={data.submitted.includes(id) ? 'tick' : null}
                  status={data.submitted.includes(id) ? 'Locked in' : 'Choosing'}
                />
              ))}
            </ul>
          </>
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
      <ScreenScores
        room={room}
        label={finished ? 'Final scores' : 'Scores'}
        winners={finished ? match.winners : []}
        rows={scores(room, match)}
      />
    </div>
  );
}

const kinds = {
  truth: { label: 'Truth', Icon: MessageCircle },
  dare: { label: 'Dare', Icon: Zap },
  burning: { label: 'Burning building', Icon: Flame },
};

/** Truth or Dare on a TV: whose turn, Truth / Dare / Burning building in words, the prompt large. */
export function TruthOrDareScreen({ room, match }: { room: Room; match: Match }) {
  const data = truthOrDareDetails(match.detail);
  const name = (id: string) => screenName(room, id);
  const candidate = (item: TruthOrDareCandidate) => (item.player ? name(item.player) : item.label!);
  const prompt = data.prompt;
  const last = data.lastResult;
  const finished = match.phase === 'finished';
  const current = prompt?.player ?? match.currentPlayer;
  const Kind = prompt ? kinds[prompt.kind] : null;
  const lastLine = last
    ? last.outcome === 'passed'
      ? `${name(last.player)} passed on the ${kinds[last.kind].label.toLowerCase()}`
      : last.outcome === 'assigned'
        ? `${name(last.player)} chose three fates`
        : last.kind === 'truth'
          ? `${name(last.player)} answered the truth`
          : `${name(last.player)} did the dare`
    : null;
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
      <ScreenScores
        room={room}
        label={finished ? 'Final scores' : 'Scores'}
        winners={finished ? match.winners : []}
        rows={scores(room, match, data.scores)}
      />
    </div>
  );
}
