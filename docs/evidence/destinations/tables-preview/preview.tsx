import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DefaultLoadingManager } from 'three';
import { ArrowLeft, Check, CircleHelp, RotateCcw, Sparkles } from 'lucide-react';
import { Button, Modal } from '@games/ui';
import type { PartyTable } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { destinations, type Destination } from '@/shared/lounge-path';
import { places } from './model/destinations';
import { paintHorizon } from './scenery';
import PartyFloor from './PartyFloor';
import { you, indexFor } from 'local:visitors';
import { caller, exhibition, Tables } from 'local:tables';
import { dance } from 'local:rehearsal';
import { conversation } from 'local:circles';

const instructions = conversation ?? dance;

DefaultLoadingManager.setURLModifier((path) => assets[path] || path);

function View({ zone }: { zone: Destination }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) paintHorizon(canvas.current, zone);
  }, [zone]);
  return <canvas ref={canvas} aria-hidden width={360} height={144} />;
}

function Warmup({ tables }: { tables: Tables }) {
  const [, render] = useState(0);
  const refresh = () => render((n) => n + 1);
  const puzzle = tables.puzzle;
  const pair = puzzle.revealed;
  const won = puzzle.matched.size === 6;
  useEffect(() => {
    if (pair.length !== 2) return;
    const timer = window.setTimeout(() => {
      puzzle.cover();
      refresh();
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [pair.length, puzzle]);
  const pairs = puzzle.matched.size / 2;
  return (
    <>
      <h2>Lobby warm-up</h2>
      <p>Find three matching views. Your progress stays at this table.</p>
      <div className="sample-tiles" role="group" aria-label="Match the views">
        {puzzle.faces.map((face: Destination, i: number) => {
          const found = puzzle.matched.has(i);
          const up = found || pair.includes(i);
          return (
            <button
              type="button"
              key={i}
              aria-disabled={up || pair.length === 2}
              data-found={found || undefined}
              onClick={() => {
                puzzle.flip(i);
                refresh();
              }}
              aria-label={
                'Tile ' +
                (i + 1) +
                (up ? ', ' + places[face].name : '') +
                (found ? ', matched' : '')
              }
            >
              {up ? (
                <>
                  <View zone={face} />
                  <span>
                    {found ? <Check aria-hidden size={16} /> : null}
                    {face}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles aria-hidden size={18} />
                  {i + 1}
                </>
              )}
            </button>
          );
        })}
      </div>
      <p role="status">
        {won
          ? 'All three pairs in ' + puzzle.turns + ' turns!'
          : pair.length === 2
            ? 'Different places. Try another pair.'
            : pairs + ' of 3 pairs · ' + puzzle.turns + ' turns'}
      </p>
      {won && (
        <Button
          variant="secondary"
          onClick={() => {
            tables.resetPuzzle();
            refresh();
          }}
        >
          <RotateCcw size={16} /> Play again
        </Button>
      )}
    </>
  );
}

function Housie({ time }: { time: number }) {
  const { numbers, current } = caller(time);
  return (
    <>
      <h2>Call {numbers.length} of 90</h2>
      <div className="sample-call">
        <strong>{current}</strong>
        <div>
          Previous calls
          <p>{numbers.length === 1 ? 'First call' : numbers.slice(-5, -1).join(' · ')}</p>
        </div>
      </div>
      <div className="sample-sheet" aria-hidden>
        {Array.from({ length: 90 }, (_, i) => (
          <span
            data-mark={i + 1 === current ? 'now' : numbers.includes(i + 1) ? 'called' : undefined}
            key={i}
          >
            {i + 1}
          </span>
        ))}
      </div>
    </>
  );
}
function Four({ time }: { time: number }) {
  const { pieces, count, last, won } = exhibition(time);
  return (
    <>
      <h2>
        {won
          ? 'Coral makes a row of four!'
          : 'Move ' + count + ' · ' + (count % 2 ? 'Coral' : 'Gold')}
      </h2>
      <div
        className="sample-columns"
        role="img"
        aria-label={
          won
            ? 'Four coral pieces connect across the bottom row.'
            : 'Piece dropped in column ' + ((last % 7) + 1)
        }
      >
        {pieces.map((color: number, i: number) => (
          <span
            key={i}
            data-player={color}
            data-last={i === last || undefined}
            data-win={(won && i >= 38) || undefined}
          />
        ))}
      </div>
    </>
  );
}

function Table({ tables }: { tables: Tables }) {
  const table = tables.selected;
  const [time, clock] = useState(() => performance.now() - tables.start);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    const timer = window.setInterval(() => clock(performance.now() - tables.start), 350);
    return () => window.clearInterval(timer);
  }, [tables]);
  const moves = exhibition(time);
  return (
    <main className="demo-table sample-game">
      <article>
        <div className="demo-content">
          <p className="eyebrow">
            Table {table.slot + 1} · {table.mySeat ? 'Your seat' : 'Watching'} · {table.seated} of{' '}
            {table.capacity} seated
          </p>
          <h1 tabIndex={-1} ref={title}>
            {gameById(table.gameId).name}
          </h1>
          {table.status === 'lobby' ? (
            <Warmup tables={tables} />
          ) : table.slot === 1 ? (
            <Housie time={time} />
          ) : (
            <Four time={time} />
          )}
          <div className="sample-scores">
            <h3>Across the room</h3>
            {table.slot !== 1 && (
              <p>
                <span>2 · Housie</span> <strong>Called {caller(time).current}</strong>
              </p>
            )}
            {table.slot !== 2 && (
              <p>
                <span>3 · Four in a Row</span>{' '}
                <strong>{moves.won ? 'Coral wins' : 'Move ' + moves.count}</strong>
              </p>
            )}
          </div>
          <a className="button button--primary button--md" href="#party">
            <ArrowLeft size={16} />
            Go to party
          </a>
        </div>
      </article>
    </main>
  );
}

function Preview() {
  const [tables, replace] = useState(() => new Tables('garden'));
  const [cast, setCast] = useState(() => conversation?.create('garden'));
  const [visit, restart] = useState(0);
  const [guide, open] = useState(false);
  const [playing, show] = useState(location.hash === '#game');
  useEffect(() => {
    const navigate = () => {
      open(false);
      if (location.hash === '#game') cast?.reset();
      show(location.hash === '#game');
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [cast]);
  function enter(zone: Destination, reset = false) {
    if (reset) replace(new Tables(zone));
    else tables.move(zone);
    setCast(conversation?.create(zone));
    restart((n) => n + 1);
    open(false);
  }
  function go() {
    location.hash = 'game';
  }
  const actions = {
    open: async (slot: number, gameId: string, capacity: number) => {
      tables.open(slot, gameId, capacity);
      go();
    },
    join: async (id: string) => {
      tables.join(id);
      go();
    },
    leave: async (id: string) => {
      if (tables.selected.id !== id) return;
      tables.join(tables.mainId);
      restart((n) => n + 1);
    },
    close: async (id: string) => {
      tables.close(id);
      restart((n) => n + 1);
    },
    visit: (table: PartyTable) => {
      if (tables.selected.id === table.id) go();
    },
  };
  return (
    <>
      <div className="demo-bar">
        <strong>{instructions?.label ?? 'Offline demo · Simulated tables'}</strong>
        {!playing && (
          <>
            <span>{instructions?.hint ?? 'Choose Tables to watch a match or open a game.'}</span>
            <button aria-haspopup="dialog" onClick={() => open(true)}>
              <CircleHelp size={16} aria-hidden />
              Guide
            </button>
          </>
        )}
      </div>
      {playing ? (
        <Table tables={tables} />
      ) : (
        <PartyFloor
          zone={tables.zone}
          key={visit}
          self={you}
          ownerId={you.id}
          index={indexFor(tables.zone)}
          locked
          gameName={gameById(tables.selected.gameId).name}
          gameHref="#game"
          danceEnabled={Boolean(dance)}
          circleAction={cast?.act}
          tableActions={actions}
          onControls={() => open(true)}
          onRevision={() => {}}
          onFailure={() => open(true)}
          pulse={async (body, signal) => {
            signal.throwIfAborted();
            const now = performance.now();
            const party = tables.pulse(
              body,
              now,
              matchMedia('(prefers-reduced-motion: reduce)').matches,
            );
            const floor = dance ? dance.pulse(party, body, now) : party;
            return cast ? { ...floor, circle: cast.read(now) } : floor;
          }}
        />
      )}
      {guide && (
        <Modal
          open
          title={instructions?.title ?? 'One party, four tables'}
          description="This demo runs on your device with simulated guests and matches."
          onOpenChange={open}
        >
          <div className="demo-options">
            {instructions?.guide ?? (
              <>
                <p>
                  Choose <strong>Tables</strong> or tap a rug. Watch the numbers at Table 2 or
                  follow the pieces at Table 3. Both keep going while you walk.
                </p>
                <p>
                  Open a game at Table 4. Play the picture warm-up in its lobby, then choose{' '}
                  <strong>Go to party</strong>. Each lobby remembers its own pairs.
                </p>
              </>
            )}
            <h3>Move the party</h3>
            <div className="demo-places">
              {destinations.map((zone) => (
                <button key={zone} aria-pressed={zone === tables.zone} onClick={() => enter(zone)}>
                  <View zone={zone} />
                  <span>
                    <strong>{places[zone].name}</strong>
                    <small>{places[zone].act}</small>
                  </span>
                  {zone === tables.zone && <Check size={16} aria-label="Current space" />}
                </button>
              ))}
            </div>
            <div className="demo-row">
              <Button variant="secondary" onClick={() => enter(tables.zone, true)}>
                <RotateCcw size={16} />
                Start over
              </Button>
              <Button onClick={() => open(false)}>Back to party</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById('app')!).render(<Preview />);
