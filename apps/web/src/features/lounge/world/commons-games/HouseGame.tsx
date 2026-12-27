'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowLeft, CircleHelp, RotateCcw, X } from 'lucide-react';
import { Button } from '@games/ui';
import { playSound } from '@/shared/sound';
import { Flip, Pong } from './CupGames';
import { Dartboard } from './Dartboard';
import { Materials } from './fixtures';
import { PoolTable } from './PoolTable';
import { distance, guide } from './pool';
import {
  angleOf,
  cups,
  dartsScore,
  games,
  houseShot,
  initialAim,
  nudge,
  start,
  tablePoint,
  takeShot,
  timing,
  type Game,
  type Match,
  type Shot,
} from './rules';
import './tables.css';

type Props = { game: Game; onExit: () => void };
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const rules = {
  pong: 'Aim at a cup on the other side. Throw at the centre of the meter to hit your mark. Early throws fall short, late ones fly long. Each player has their own rack to clear.',
  flip: 'Flip the empty cup off the edge of the table. Hit the gold band to land it upside down. The meter speeds up after each landing.',
  pool: 'Pot any four coloured balls. The dashed gold line shows where the first ball will go. A pot keeps your turn. A scratch passes the cue and any points still count.',
  darts:
    'Highest score in three throws wins. Aim for the inner band for triples or the outer band for doubles. The bull is worth 50 and its green ring is worth 25.',
};
const instruction = {
  pong: 'Aim at a cup. Throw when the marker reaches gold.',
  flip: 'Flip on gold to land the cup upside down.',
  darts: 'Pick a target. Throw on gold to hit your mark.',
  pool: 'Tap or drag to aim, set the power and shoot.',
};
function SeatScore({ active, score, name }: { active: boolean; score: number; name: string }) {
  return (
    <span className="hg-seat" data-active={active}>
      <span>{name}</span>
      <b>{score}</b>
    </span>
  );
}

// Re-keying a turn cancels the previous release timer, animation and bot.
// Match state only crosses the boundary after a complete, deterministic shot.
function Turn({
  state,
  paired,
  advance,
  onExit,
  restart,
}: {
  state: Match;
  paired: boolean;
  advance: (value: Match) => void;
  onExit: () => void;
  restart: (two: boolean) => void;
}) {
  const { game, turn, result } = state;
  const id = 'table-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const spec = games[game];
  const player = paired ? ['Player 1', 'Player 2'] : ['You', 'House'];
  const over = result !== null;
  const bot = !paired && turn === 1 && !over;
  const [house] = useState(() => (bot ? houseShot(state) : undefined));
  const [aim, setAim] = useState(() => house?.aim ?? initialAim(state));
  const [power, setPower] = useState(house?.force ?? 0.72);
  const [shot, setShot] = useState<Shot>();
  const [frame, setFrame] = useState(0);
  const [menu, setMenu] = useState<'rules' | 'reset' | null>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const force = useRef(0);
  const stage = useRef<SVGSVGElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);

  const blocked = !!shot || over || bot || !!menu;
  const pool = game === 'pool';
  const side = game === 'flip';
  const winner =
    result === 'draw'
      ? 'Draw'
      : result === null
        ? ''
        : player[result] + (result === 0 && !paired ? ' win' : ' wins');
  const status = over
    ? winner
    : paired
      ? player[turn] + ' to play'
      : bot
        ? 'House turn'
        : 'Your turn';

  useEffect(() => {
    if (menu) dismiss.current?.focus({ preventScroll: true });
    else if (!bot) stage.current?.focus({ preventScroll: true });
  }, [menu, bot]);

  useEffect(() => {
    if (blocked || pool) return;
    let frameId = 0;
    const origin = performance.now();
    const update = (now: number) => {
      force.current = timing(state, (now - origin) / 1000);
      if (marker.current) marker.current.style.left = force.current * 100 + '%';
      frameId = requestAnimationFrame(update);
    };
    frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [blocked, pool, state]);

  useEffect(() => {
    if (!house || shot || menu) return;
    const timer = window.setTimeout(() => {
      setShot(takeShot(state, house));
    }, 930);
    return () => window.clearTimeout(timer);
  }, [house, state, shot, menu]);

  useEffect(() => {
    if (!shot) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    const length = 1000 * shot.duration * (reduced ? 0.25 : 1);
    const start = performance.now();
    let frameId = 0,
      reported = false,
      knock = false;
    playSound(pool ? 'tick' : side ? 'flip' : 'draw');
    function animate(now: number) {
      if (!shot) return;
      const t = Math.max(0, (now - start) / length);
      if (
        !knock &&
        shot.pool &&
        shot.pool.firstHit >= 0 &&
        t * shot.duration >= shot.pool.firstHit + 0.12
      ) {
        knock = true;
        playSound('clink');
      }
      setFrame(reduced ? (t < 0.9 ? 0 : 1) : Math.min(1, t));
      if (t >= 0.95 && !reported) {
        reported = true;
        playSound(shot.next.result !== null ? 'win' : shot.points ? 'cheer' : 'sit');
      }
      if (now - start >= length + 355) advance(shot.next);
      else frameId = requestAnimationFrame(animate);
    }
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [shot, advance, pool, side]);

  function fire() {
    if (blocked) return;
    setShot(takeShot(state, { aim, force: pool ? power : force.current }));
  }

  function point(e: PointerEvent<SVGSVGElement>) {
    if (blocked || side || !e.isPrimary) return;
    if (e.type === 'pointerdown') {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.focus({ preventScroll: true });
    } else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    setAim(tablePoint(game, p));
  }
  function key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (menu) setMenu(null);
      else onExit();
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && e.target === stage.current) {
      e.preventDefault();
      if (!e.repeat && !menu) {
        if (over) restart(paired);
        else fire();
      }
      return;
    }
    if (blocked || e.target instanceof HTMLInputElement) return;
    if (e.key in directions && !side) {
      e.preventDefault();
      const [dx, dy] = directions[e.key];
      if (pool && dy) setPower((p) => Math.max(0.05, Math.min(1, p - dy * 0.05)));
      else setAim((p) => nudge(state, p, dx, dy, e.shiftKey));
    }
  }
  const hit = pool ? guide(state.balls, angleOf(state, aim)).contact : undefined;
  const readout = pool
    ? hit
      ? 'Aiming at ball ' + hit.id
      : 'Aiming at the cushion'
    : side
      ? ''
      : game === 'darts'
        ? dartsScore(aim).label
        : state.cups[state.turn].some((i) => distance(cups[i], aim) <= 22)
          ? 'Aiming at a cup'
          : 'Between cups';
  const showResult = shot && frame >= 0.91;
  const title = showResult ? shot.next.last : status;
  const feedback =
    !shot && state.last ? (over || pool ? '' : player[1 - turn] + ' · ') + state.last : '';
  const advice = over ? spec.target : bot ? 'The house is lining up a shot.' : instruction[game];
  const visual = { id, state, aim, shot, t: frame };
  return (
    <div className="hg" data-table={game} onKeyDown={key}>
      <div className="hg-layout" inert={menu !== null}>
        <header className="hg-head">
          <Button
            size="icon"
            variant="ghost"
            type="button"
            onClick={onExit}
            aria-label="Back to Frat House"
          >
            <ArrowLeft size={20} />
          </Button>
          <h2>{spec.title}</h2>
          <button
            type="button"
            className="hg-mode"
            disabled={!!shot}
            onClick={() => {
              if (state.turns && !over) setMenu('reset');
              else restart(!paired);
            }}
            aria-label={paired ? 'Switch to house opponent' : 'Switch to two players'}
          >
            {paired ? '2 players' : 'Vs house'}
          </button>
          <button
            type="button"
            className="hg-icon"
            disabled={!!shot}
            onClick={() => setMenu('rules')}
            aria-label="Game rules"
          >
            <CircleHelp size={20} />
          </button>
        </header>
        <div className="hg-score" aria-live="polite" aria-atomic="true">
          <SeatScore
            active={over ? result === 0 : turn === 0}
            name={player[0]}
            score={state.scores[0]}
          />
          <div>
            <strong>{title}</strong>
            <span>
              {game === 'darts' && !over
                ? 'Dart ' + (1 + Math.floor(state.turns / 2)) + ' of 3'
                : spec.target}
            </span>
          </div>
          <SeatScore
            active={over ? result === 1 : turn === 1}
            name={player[1]}
            score={state.scores[1]}
          />
        </div>
        <div className="hg-stage">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox={pool ? '0 0 740 404' : '0 0 500 432'}
            role="group"
            ref={stage}
            aria-label={
              spec.title +
              ' table. ' +
              (over ? winner + '. Press Space to play again.' : advice + ' ' + readout)
            }
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Space Enter"
            tabIndex={blocked ? -1 : 0}
            onPointerDown={point}
            onPointerMove={point}
            onClick={side ? fire : undefined}
          >
            <Materials id={id} />
            {game === 'pong' ? (
              <Pong {...visual} />
            ) : game === 'darts' ? (
              <Dartboard {...visual} />
            ) : side ? (
              <Flip {...visual} />
            ) : (
              <PoolTable {...visual} power={power} />
            )}
          </svg>
        </div>
        <div className="hg-controls">
          <p>
            {feedback && !showResult ? <b>{feedback}. </b> : null}
            {over ? 'Play another round?' : showResult ? '' : advice}
          </p>
          <div className="hg-actions">
            {!over &&
              (pool ? (
                <label className="hg-power">
                  <span>Power {Math.round(power * 100)}%</span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={Math.round(power * 100)}
                    onChange={(e) => setPower(+e.target.value / 100)}
                    disabled={blocked}
                    aria-label="Shot power"
                  />
                </label>
              ) : (
                <div className="hg-meter" aria-hidden="true">
                  <div>
                    <span className="hg-target" />
                    <span
                      className="hg-needle"
                      style={shot || bot ? { left: (shot?.force ?? power) * 100 + '%' } : undefined}
                      ref={marker}
                    />
                  </div>
                </div>
              ))}
            <Button
              type="button"
              className="hg-action"
              disabled={!over && blocked}
              onClick={over ? () => restart(paired) : fire}
            >
              {over ? 'Play again' : bot ? 'House' : spec.action}
            </Button>
            {!over && (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label="Restart game"
                onClick={() => restart(paired)}
              >
                <RotateCcw size={19} />
              </Button>
            )}
          </div>
        </div>
      </div>
      {menu && (
        <div
          className="hg-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={menu === 'rules' ? 'Game rules' : 'Change opponent'}
        >
          <div>
            <button
              className="hg-icon"
              ref={dismiss}
              type="button"
              aria-label="Close"
              onClick={() => setMenu(null)}
            >
              <X size={20} />
            </button>
            <h3>{menu === 'rules' ? spec.title : 'Change opponent?'}</h3>
            {menu === 'rules' ? (
              <>
                <p>{rules[game]}</p>
                <p>
                  {pool
                    ? 'Use left and right to aim, up and down for power.'
                    : side
                      ? 'Press Space, tap the cup or use Flip.'
                      : 'Tap or drag to aim, or use the arrow keys.'}{' '}
                  {!side ? 'Hold Shift for fine aim. Press Space on the table to shoot.' : ''}
                </p>
                <p>Play against the house or take turns on one device.</p>
                <Button type="button" onClick={() => setMenu(null)}>
                  Back to game
                </Button>
              </>
            ) : (
              <>
                <p>Switching starts a fresh game on this device.</p>
                <Button type="button" onClick={() => restart(!paired)}>
                  {paired ? 'Play the house' : 'Play with a friend'}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function HouseGame({ game, onExit }: Props) {
  return <MatchView game={game} key={game} onExit={onExit} />;
}

function MatchView({ game, onExit }: Props) {
  const [paired, setPaired] = useState(false);
  const [round, setRound] = useState(0);
  const [state, setState] = useState(() => start(game));
  function restart(two: boolean) {
    setPaired(two);
    setState(start(game));
    setRound((n) => n + 1);
  }
  return (
    <Turn
      key={round + '-' + state.turns}
      state={state}
      paired={paired}
      advance={setState}
      onExit={onExit}
      restart={restart}
    />
  );
}
