import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

interface ScoreboardRow {
  id: string;
  /** 1 for the leader; equal totals share a rank. */
  rank: number;
  name: string;
  total: number;
  self?: boolean;
  winner?: boolean;
  /** What this player did in the round just revealed. */
  round?: ReactNode;
  /** How that round went: a `right` one is printed darker. */
  result?: string;
}

/**
 * The ranked table of a round game: rank, player, the round just revealed and the points.
 * The heading, scoring note and footnote around it belong to the game.
 */
export function Scoreboard({
  block,
  rows,
  roundLabel,
}: {
  /** The game's own class name for the table; its Points cells get `${block}__total`. */
  block: string;
  rows: readonly ScoreboardRow[];
  /** Heads the round column, which is drawn only when this is given. */
  roundLabel?: string;
}) {
  const totalClass = cn('scoreboard-table__total', `${block}__total`);
  return (
    <table className={cn('scoreboard-table', block)}>
      <thead>
        <tr>
          <th scope="col" className="scoreboard-table__rank">
            <span className="sr-only">Rank</span>
          </th>
          <th scope="col">Player</th>
          {roundLabel ? <th scope="col">{roundLabel}</th> : null}
          <th scope="col" className={totalClass}>
            Points
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} data-self={row.self || undefined} data-result={row.result}>
            <td className="scoreboard-table__rank tabular-nums">{row.rank}</td>
            <th scope="row" className="scoreboard-table__name">
              {row.name}
              {row.winner ? <span className="scoreboard-table__winner small">Winner</span> : null}
            </th>
            {roundLabel ? (
              <td className="scoreboard-table__round tabular-nums">{row.round}</td>
            ) : null}
            <td className={cn(totalClass, 'tabular-nums')}>{row.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
