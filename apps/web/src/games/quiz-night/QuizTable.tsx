'use client';

import { Check, Eye, Sparkles, X } from 'lucide-react';
import { quizDetails } from '@games/api-client';
import { Button, Scoreboard } from '@games/ui';
import { plural } from '@/shared/words';
import type { TableProps } from '../types';
import { PlayerStrip } from '../shared/PlayerStrip';
import { seatNameOf, viewerNames } from '../shared/seat-names';
import {
  answerOptions,
  findAction,
  optionLetters,
  pickCounts,
  pickWords,
  standings,
} from './quiz-view';

export function QuizTable(props: TableProps) {
  const { match, room, selfId, pending, onAction } = props;
  const data = quizDetails(match.detail);
  const { question, reveal } = data;
  const blocked = pending || room.paused;
  const finished = match.phase === 'finished';
  const answers = answerOptions(match.actions);
  const revealNow = findAction(match.actions, 'reveal');
  const next = findAction(match.actions, 'next');
  const seated = match.players.some((player) => player.id === selfId);
  const { name: display } = viewerNames(room, selfId, seatNameOf);
  const answered = new Set(reveal ? reveal.answered : data.answered);
  const waiting = match.players.length - data.answered.length;
  const counts = pickCounts(data);
  const rows = standings(data, match.players);
  const mine = data.myAnswer;

  return (
    <div className="table-layout stable-game-table quiz-game" data-phase={match.phase}>
      <PlayerStrip
        {...props}
        // A tick and the word for who has answered; never what they picked.
        playerBadge={(player) => (!reveal && answered.has(player.id) ? '✓' : null)}
        playerCaption={(player) => {
          const total = plural(data.scores[player.id] ?? player.score, 'pt');
          // A seat still answering carries the strip's pending marker instead.
          if (!reveal) return answered.has(player.id) ? `${total} · Answered` : total;
          const points = reveal.points[player.id] ?? 0;
          return `${total} · ${points ? `+${points}` : 'no points'}`;
        }}
      />
      <section className="quiz-table" aria-label="Quiz night table">
        <header className="quiz-meta">
          <span className="quiz-meta__count tabular-nums">
            Question {question.number} of {question.total}
          </span>
          <span className="quiz-meta__category">{question.categoryLabel}</span>
          {question.double ? (
            <span className="quiz-double">
              <Sparkles size={15} aria-hidden="true" />
              Final question · double points
            </span>
          ) : null}
        </header>

        <h2 className="quiz-question" id="quiz-question">
          {question.text}
        </h2>

        {/* The room pins the answers with Reveal/Next when both fit; on a short phone only
            the actions stay pinned, so the answers never cover the question. */}
        <ol className="quiz-options" aria-labelledby="quiz-question" data-viewer-pin="hand">
          {question.options.map((text, index) => {
            const option = answers.get(index);
            const correct = reveal ? reveal.correct === index : false;
            const own = mine === index;
            const state = reveal
              ? correct
                ? 'correct'
                : own
                  ? 'wrong'
                  : 'other'
              : own
                ? 'chosen'
                : 'open';
            const tag = reveal
              ? correct
                ? own
                  ? 'Right answer · your pick'
                  : 'Right answer'
                : own
                  ? 'Your pick'
                  : null
              : own
                ? 'Your answer'
                : null;
            const body = (
              <>
                <span className="quiz-option__letter" aria-hidden="true">
                  {reveal && correct ? (
                    <Check size={18} strokeWidth={3} />
                  ) : reveal && own ? (
                    <X size={18} strokeWidth={3} />
                  ) : (
                    optionLetters[index]
                  )}
                </span>
                <span className="quiz-option__text">
                  <span className="sr-only">{optionLetters[index]}. </span>
                  {text}
                </span>
                {tag || reveal ? (
                  <span className="quiz-option__tag small">
                    {tag ? <span>{tag}</span> : null}
                    {reveal ? (
                      <span className="tabular-nums">{plural(counts[index], 'pick')}</span>
                    ) : null}
                  </span>
                ) : null}
              </>
            );
            return (
              <li key={index} className="quiz-option" data-state={state}>
                {option ? (
                  <button
                    type="button"
                    className="quiz-option__button"
                    disabled={blocked}
                    onClick={() => onAction(option.value)}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="quiz-option__button" aria-disabled="true">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="quiz-actions" aria-live="polite" data-viewer-pin="actions">
          {reveal ? (
            <p className="quiz-actions__line">
              {reveal.firstCorrect
                ? `${display(reveal.firstCorrect)} ${
                    reveal.firstCorrect === selfId ? 'were' : 'was'
                  } first with the right answer (+${data.scoring.firstBonus}).`
                : 'Nobody got this one.'}
            </p>
          ) : (
            <p className="quiz-actions__line tabular-nums">
              {data.answered.length} of {match.players.length} answered
              {seated && mine === null && answers.size ? ' · choose an answer' : ''}
            </p>
          )}
          {revealNow ? (
            <Button
              variant="secondary"
              disabled={blocked}
              aria-describedby="quiz-reveal-note"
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
            <p className="small muted quiz-actions__note" id="quiz-reveal-note">
              Anyone can reveal once someone has answered.{' '}
              {waiting ? `${plural(waiting, 'player')} still answering would score nothing.` : ''}
            </p>
          ) : null}
        </div>

        <section className="quiz-scores" aria-labelledby="quiz-scores-heading">
          <div className="table-section-heading">
            <h2 id="quiz-scores-heading">{finished ? 'Final scores' : 'Scores'}</h2>
            <span className="small muted">
              {data.scoring.answerPoints} a right answer, +{data.scoring.firstBonus} for the first
            </span>
          </div>
          <Scoreboard
            block="quiz-board"
            roundLabel={reveal ? 'This question' : undefined}
            rows={rows.map((row) => ({
              id: row.id,
              rank: row.rank,
              name: display(row.id),
              total: row.total,
              self: row.id === selfId,
              winner: finished && match.winners.includes(row.id),
              result: row.result ?? undefined,
              round: (
                <>
                  {pickWords(row)}
                  {row.points ? (
                    <span className="tabular-nums">
                      {' '}
                      · +{row.points}
                      {row.first ? ', first' : ''}
                    </span>
                  ) : null}
                </>
              ),
            }))}
          />
          {question.double && !finished ? (
            <p className="small muted">
              Everything on the final question counts ×{data.scoring.finalMultiplier}.
            </p>
          ) : null}
        </section>
      </section>
    </div>
  );
}
