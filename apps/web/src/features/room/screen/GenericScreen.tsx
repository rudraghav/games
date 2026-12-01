'use client';
import { Component, type ReactNode } from 'react';
import type { Match, Room } from '@games/api-client';
import { StandardDeckProvider } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import { tableRegistry } from '@/games/registry';
import { tableCardBack, tableDeck, tableTheme } from '@/games/table-themes';
import { turnState } from '@/games/shared/turn-state';
import { optimizeCardArt } from '@/shared/card-art';
import { latestMove } from '../move-description';
import { ScreenSeat } from './ScreenParts';
import { familyOf, showsReadOnlyTable } from './screen-layout';

/** If a table cannot draw a watcher's projection, the seats and turn still show. */
class TableBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const noMove = () => undefined;

/**
 * Every other game on a TV: whose turn, the seats with names, scores and a turn
 * mark, the last move in words, and the game's own table drawn read-only where
 * it can be. The screen is a viewer with no seat, so nobody's hand is in it,
 * and the table frame is inert: nothing on it can be pressed.
 */
export function GenericScreen({ room, match }: { room: Room; match: Match }) {
  const known = familyOf(room.gameId) !== null;
  const turn = turnState(match, room, '');
  const last = latestMove(room, '');
  const Table = known && showsReadOnlyTable(room.gameId) ? tableRegistry[room.gameId] : undefined;
  const game = known ? gameById(room.gameId) : null;
  const scoreLabel = game && game.scoreOrder !== 'none' ? game.scoreLabel : null;
  const finished = match.phase === 'finished';
  return (
    <div className="screen-generic" data-table={Table ? '' : undefined}>
      <section className="screen-generic__status" aria-live="polite">
        <h1 className="screen-turn">{turn.label}</h1>
        {last ? <p className="screen-answer">Last move: {last}</p> : null}
      </section>
      <ul className="screen-seats" aria-label="Players">
        {match.players.map((player) => {
          const member = room.members.find((item) => item.id === player.id);
          const winner = finished && match.winners.includes(player.id);
          const current = !finished && match.currentPlayer === player.id;
          return (
            <ScreenSeat
              key={player.id}
              member={member}
              current={current}
              mark={current ? 'turn' : null}
              status={[
                winner ? 'Winner' : current ? 'Their turn' : player.eliminated ? 'Out' : null,
                scoreLabel ? `${scoreLabel} ${player.score}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          );
        })}
      </ul>
      {Table ? (
        <TableBoundary>
          <section
            className="screen-table"
            inert
            aria-label="The table"
            data-table-theme={tableTheme(room.gameId)}
            data-card-back={tableCardBack(room.gameId, undefined)}
          >
            <StandardDeckProvider deck={tableDeck(room.gameId)}>
              <Table
                match={match}
                room={room}
                selfId=""
                onAction={noMove}
                pending={false}
                imageLoader={optimizeCardArt}
              />
            </StandardDeckProvider>
          </section>
        </TableBoundary>
      ) : null}
    </div>
  );
}
