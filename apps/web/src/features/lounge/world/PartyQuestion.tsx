'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { SkipForward, X } from 'lucide-react';
import { secondsLeft, tally, type LiveRound, type Side } from './model/party-question';
import './party-question.css';

type Props = {
  round: LiveRound;
  /** The side you are standing on. */
  side: Side | null;
  walk: (side: Side) => void;
  /** Set for whoever may move the round along. */
  skip?: () => void;
  stop?: () => void;
};

function useSeconds(round: LiveRound) {
  const [left, setLeft] = useState(() => secondsLeft(round, performance.now()));
  useEffect(() => {
    const tick = () => setLeft(secondsLeft(round, performance.now()));
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [round]);
  return left;
}

/** Empties at the pace of the real clock. Mounted afresh for each question. */
function TimeLeft({ round }: { round: LiveRound }) {
  const [wait] = useState(() => Math.max(0, round.endsAt - performance.now()));
  return (
    <i
      className="party-question-line"
      aria-hidden="true"
      style={{ '--wait': wait + 'ms' } as CSSProperties}
    />
  );
}

/** The question everyone is walking to. Your feet are the answer; the buttons walk you there. */
export function PartyQuestion({ round, side, walk, skip, stop }: Props) {
  const left = useSeconds(round);
  const asking = round.phase === 'ask';
  const total = round.sides[0].length + round.sides[1].length;
  return (
    <section className="party-question" aria-label="Walk your answer">
      {asking ? <TimeLeft key={round.id + round.index} round={round} /> : null}
      <p className="sr-only" role="status">
        {asking
          ? `${round.text} Press 1 for ${round.options[0]}, 2 for ${round.options[1]}.`
          : `${round.text} ${tally(round)}.`}
      </p>
      <header>
        <div aria-hidden="true">
          <small>
            Question {round.index + 1} of {round.total}
          </small>
          <h2>{round.text}</h2>
        </div>
        {asking ? (
          <strong className="party-question-time" aria-hidden="true">
            {left}
          </strong>
        ) : null}
        {skip && stop ? (
          <div className="party-question-run">
            <button
              type="button"
              className="icon-button"
              aria-label="Next question"
              title="Next question"
              onClick={skip}
            >
              <SkipForward size={16} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Stop the questions"
              title="Stop the questions"
              onClick={stop}
            >
              <X size={16} />
            </button>
          </div>
        ) : null}
      </header>
      <div className="party-question-sides">
        {([0, 1] as const).map((which) => {
          const count = round.sides[which].length;
          return asking ? (
            <button
              type="button"
              key={which}
              data-side={which}
              aria-pressed={side === which}
              aria-keyshortcuts={String(which + 1)}
              onClick={() => walk(which)}
            >
              {round.options[which]}
            </button>
          ) : (
            <div
              key={which}
              data-side={which}
              data-mine={round.side === which || undefined}
              aria-hidden="true"
              style={{ '--share': total ? count / total : 0 } as CSSProperties}
            >
              <span>{round.options[which]}</span>
              <strong>{count}</strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}
