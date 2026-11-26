import { Check } from 'lucide-react';
import { quizDetails, type Match, type Room } from '@games/api-client';
import { optionLetters, pickCounts, standings } from '@/games/quiz-night/quiz-view';
import { ScreenScores, ScreenSeat, memberOf, plural, screenName } from './ScreenParts';

/**
 * Quiz night on a TV: the question and its four answers, who has answered (a
 * tick per seat, never a pick), then the reveal with each answer's tally and
 * the right answer in words, and the leaderboard between questions and at the end.
 */
export function QuizScreen({ room, match }: { room: Room; match: Match }) {
  const data = quizDetails(match.detail);
  const { question } = data;
  const reveal = data.reveal?.number === question.number ? data.reveal : null;
  const counts = pickCounts(data);
  const rows = standings(data, match.players);
  const finished = match.phase === 'finished';
  const answered = reveal ? reveal.answered : data.answered;
  return (
    <div
      className="screen-quiz"
      data-phase={finished ? 'finished' : reveal ? 'reveal' : 'question'}
    >
      <div className="screen-quiz__main">
        <p className="screen-eyebrow">
          Question {question.number} of {question.total} · {question.categoryLabel}
          {question.double ? (
            <span className="screen-chip screen-chip--ochre">Final question · double points</span>
          ) : null}
        </p>
        <h1 className="screen-question">{question.text}</h1>
        <ol className="screen-options" aria-label="Answers">
          {question.options.map((text, index) => {
            const right = reveal?.correct === index;
            return (
              <li key={index} data-right={reveal ? right : undefined}>
                <span className="screen-options__letter">{optionLetters[index]}</span>
                <span className="screen-options__text">{text}</span>
                {reveal ? (
                  <span className="screen-options__tally">
                    {right ? (
                      <b>
                        <Check size={24} strokeWidth={3} aria-hidden="true" /> Right answer
                      </b>
                    ) : null}
                    {plural(counts[index], 'pick')}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
        {reveal ? (
          <p className="screen-answer" aria-live="polite">
            The answer is {optionLetters[reveal.correct]}: {question.options[reveal.correct]}.
            {reveal.firstCorrect
              ? ` ${screenName(room, reveal.firstCorrect)} was first to get it right.`
              : ' Nobody got it right.'}
          </p>
        ) : (
          <p className="screen-progress" aria-live="polite">
            {answered.length} of {match.players.length} answered
          </p>
        )}
        {!reveal && !finished ? (
          <ul className="screen-seats screen-seats--small" aria-label="Who has answered">
            {match.players.map((player) => (
              <ScreenSeat
                key={player.id}
                member={memberOf(room, player.id)}
                mark={answered.includes(player.id) ? 'tick' : null}
                status={answered.includes(player.id) ? 'Answered' : 'Thinking'}
              />
            ))}
          </ul>
        ) : null}
      </div>
      {reveal || finished ? (
        <ScreenScores
          room={room}
          label={finished ? 'Final scores' : 'Leaderboard'}
          winners={finished ? match.winners : []}
          rows={rows.map((row) => ({
            id: row.id,
            total: row.total,
            rank: row.rank,
            note: reveal && row.points ? `+${row.points}` : undefined,
          }))}
        />
      ) : null}
    </div>
  );
}
