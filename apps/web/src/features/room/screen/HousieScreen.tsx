import { housieDetails, type Match, type Room } from '@games/api-client';
import { ScreenScores, plural, ranked, screenName } from './ScreenParts';

const numbers = Array.from({ length: 90 }, (_, index) => index + 1);

/**
 * Housie on a TV: the last called number very large, the 1–90 board with every
 * called number marked (filled and ringed, and named "called" to screen readers),
 * and the prizes with their winners. No ticket is ever on the screen.
 */
export function HousieScreen({ room, match }: { room: Room; match: Match }) {
  const data = housieDetails(match.detail);
  const called = new Set(data.called);
  const finished = match.phase === 'finished';
  return (
    <div className="screen-housie">
      <section className="screen-housie__call" aria-live="polite" aria-label="Last number called">
        <p className="screen-eyebrow">{data.lastCalled ? 'Last number' : 'No number called yet'}</p>
        <span className="screen-ball" key={data.lastCalled ?? 0}>
          {data.lastCalled ?? '–'}
        </span>
        <p className="screen-progress">{plural(data.called.length, 'number')} called of 90</p>
      </section>
      <ol className="screen-board" aria-label="Numbers 1 to 90">
        {numbers.map((number) => (
          <li
            key={number}
            data-called={called.has(number) || undefined}
            data-last={number === data.lastCalled || undefined}
            aria-label={`${number}${called.has(number) ? ', called' : ''}`}
          >
            {number}
          </li>
        ))}
      </ol>
      <section className="screen-prizes" aria-label="Prizes">
        <h2>Prizes</h2>
        <ul>
          {data.prizes.map((prize) => (
            <li key={prize.key} data-won={prize.winners.length > 0 || undefined}>
              <span className="screen-prizes__label">
                {prize.label}
                <small> · {plural(prize.points, 'point')}</small>
              </span>
              <span className="screen-prizes__winner">
                {prize.winners.length
                  ? `Won by ${prize.winners.map((id) => screenName(room, id)).join(', ')}${prize.wonOnCall ? ` at call ${prize.wonOnCall}` : ''}`
                  : 'Still open'}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <ScreenScores
        room={room}
        label={finished ? 'Final scores' : 'Scores'}
        winners={finished ? match.winners : []}
        rows={ranked(match.players.map((player) => ({ id: player.id, total: player.score })))}
      />
    </div>
  );
}
