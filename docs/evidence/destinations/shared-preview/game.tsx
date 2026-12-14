import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, Check, Flower, RotateCcw } from 'lucide-react';
import { Button } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import type { Destination } from '@/shared/lounge-path';
import { places } from './model/destinations';
import { paintHorizon } from './scenery';
import type { SharedTables } from 'local:shared-tables';

function Horizon({ face }: { face: Destination }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) paintHorizon(canvas.current, face);
  }, [face]);
  return <canvas ref={canvas} aria-hidden width={316} height={180} />;
}

type Props = {
  tables: SharedTables;
  id: string;
  names: Record<string, string>;
  back: () => void;
};

export function Game({ tables, id, names, back }: Props) {
  useSyncExternalStore(tables.subscribe, tables.snapshot, tables.snapshot);
  const board = tables.board(id);
  const [original] = useState(board.id);
  const title = useRef<HTMLHeadingElement>(null);
  const closed = original !== board.id;
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [closed]);
  const seated = board.seated.includes(id);
  const complete = board.matched === board.total;
  const canPlay = seated && !board.comparing;
  const lead = board.leader;
  const recent = board.lastPlayer;
  const showNames = (ids: string[]) =>
    ids.map((guest) => (guest === id ? 'You' : names[guest])).join(', ');
  const player = recent === id ? 'You' : recent && names[recent];
  const up = board.tiles.find((t) => t.face && !t.matched)?.face;
  const status = complete
    ? 'All three pairs matched!'
    : board.comparing
      ? 'Different views. Try another pair.'
      : up
        ? player + ' turned over ' + places[up].name + '.'
        : player
          ? player + ' completed a pair!'
          : seated
            ? 'Turn over any two tiles to find a pair.'
            : board.openSeat
              ? 'A seat just opened up.'
              : 'You can watch while the table is full.';
  return (
    <main className="shared-pairs">
      <section>
        <Button variant="secondary" onClick={back}>
          <ArrowLeft aria-hidden size={16} />
          Go to party
        </Button>
        {closed ? (
          <>
            <h1 tabIndex={-1} ref={title}>
              That table closed
            </h1>
            <p>You have a seat at Table 1 again.</p>
          </>
        ) : (
          <>
            <header>
              <p>
                Table {board.slot + 1} · {gameById(board.gameId).name} lobby
              </p>
              <h1 tabIndex={-1} ref={title}>
                Match the lounges
              </h1>
              <p>This offline warm-up is shared by everyone at the table.</p>
            </header>
            <div className="shared-pairs-guests">
              <p>
                <strong>Playing</strong> {showNames(board.seated) || 'Open seats'}
              </p>
              {board.watching.length > 0 && (
                <p>
                  <strong>Watching</strong> {showNames(board.watching)}
                </p>
              )}
            </div>
            <div role="group" aria-label="Match the lounges" className="shared-pairs-tiles">
              {board.tiles.map(({ face, matched }, i) => {
                const available = canPlay && !face;
                const name = face ? places[face].name : '';
                return (
                  <button
                    key={i}
                    type="button"
                    aria-disabled={!available}
                    aria-label={
                      'Tile ' + (i + 1) + (face ? ', ' + name : '') + (matched ? ', matched' : '')
                    }
                    data-face={face || undefined}
                    data-matched={matched || undefined}
                    onClick={() => {
                      if (available) tables.flip(id, board.id, board.version, i);
                    }}
                  >
                    {face ? (
                      <>
                        <Horizon face={face} />
                        <span>{name}</span>
                        {matched && <Check aria-hidden size={20} strokeWidth={3} />}
                      </>
                    ) : (
                      <>
                        <Flower aria-hidden size={26} strokeWidth={1.4} />
                        <span>{i + 1}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <p role="status" aria-atomic="true">
              <strong>
                {board.matched} of {board.total} pairs · {board.turns}{' '}
                {board.turns === 1 ? 'turn' : 'turns'}
              </strong>
              <span>{status}</span>
            </p>
            {!seated && board.openSeat && (
              <Button onClick={() => tables.join(id, board.id)}>Take a seat</Button>
            )}
            {complete && lead === id && (
              <Button onClick={() => tables.replay(id, board.id, board.version)}>
                <RotateCcw aria-hidden size={16} />
                Play again
              </Button>
            )}
            {complete && lead && lead !== id && <p>{names[lead]} can start a new puzzle.</p>}
          </>
        )}
      </section>
    </main>
  );
}
