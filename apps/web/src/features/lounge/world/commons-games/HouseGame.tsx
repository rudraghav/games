'use client';

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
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
  type Attempt,
  type Game,
  type Match,
  type Seat,
  type Shot,
} from './rules';
import './tables.css';

type Props = {
  game: Game;
  onExit: () => void;
  /** A line under the title, such as a friend asking for a game. */
  offer?: ReactNode;
};
/** A match between two guests. The server decides every throw; this table shows it. */
export interface Live {
  names: [string, string];
  /** Your side of the table, or null when you are watching. */
  seat: Seat | null;
  /** The other player's throw, waiting to be shown. */
  replay?: Attempt;
  /** Your last throw has no answer yet. */
  busy: boolean;
  /** The server is somewhere else. Catch up between throws. */
  stale: boolean;
  sync: () => void;
  fire: (attempt: Attempt) => void;
  note: string;
  leaving: boolean;
  stay: () => void;
  leave: () => void;
  /** Skip a player who has gone quiet. */
  skip?: () => void;
  again?: { label: string; start: () => void };
}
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
export function Turn({
  state,
  paired = false,
  advance,
  onExit,
  restart = () => undefined,
  offer,
  live,
}: {
  state: Match;
  paired?: boolean;
  advance: (value: Match) => void;
  onExit: () => void;
  restart?: (two: boolean) => void;
  offer?: ReactNode;
  live?: Live;
}) {
  const { game, turn, result } = state;
  const id = 'table-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const spec = games[game];
  const player = live?.names ?? (paired ? ['Player 1', 'Player 2'] : ['You', 'House']);
  const over = result !== null;
  const bot = !live && !paired && turn === 1 && !over;
  const waiting = !!live && live.seat !== turn && !over;
  const again = live ? live.again?.start : () => restart(paired);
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

  const target = live?.replay?.aim ?? aim;
  const sheet = live?.leaving ? 'leave' : menu;
  const blocked = !!shot || over || bot || waiting || !!live?.busy || !!sheet;
  const pool = game === 'pool';
  const side = game === 'flip';
  const winner =
    result === 'draw'
      ? 'Draw'
      : result === null
        ? ''
        : player[result] + (player[result] === 'You' ? ' win' : ' wins');
  const status = over
    ? winner
    : paired || waiting
      ? player[turn] + ' to play'
      : bot
        ? 'House turn'
        : 'Your turn';

  useEffect(() => {
    if (sheet) dismiss.current?.focus({ preventScroll: true });
    else if (!bot && !waiting) stage.current?.focus({ preventScroll: true });
  }, [sheet, bot, waiting]);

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

  // Show where the other player aimed for a moment, then their throw.
  // Party updates keep arriving meanwhile, and must not start either of these again.
  const replaying = !shot && !!live?.replay;
  const replay = useEffectEvent(() => {
    if (live?.replay) setShot(takeShot(state, live.replay));
  });
  useEffect(() => {
    if (!replaying) return;
    const timer = window.setTimeout(() => replay(), 480);
    return () => window.clearTimeout(timer);
  }, [replaying]);
  const finish = useEffectEvent((next: Match) => advance(next));
  const stale = !shot && !!live?.stale;
  const sync = useEffectEvent(() => live?.sync());
  useEffect(() => {
    if (stale) sync();
  }, [stale]);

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
      if (now - start >= length + 355) finish(shot.next);
      else frameId = requestAnimationFrame(animate);
    }
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [shot, pool, side]);

  function fire() {
    if (blocked) return;
    const attempt = { aim, force: pool ? power : force.current };
    setShot(takeShot(state, attempt));
    live?.fire(attempt);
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
      else if (live?.leaving) live.stay();
      else onExit();
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && e.target === stage.current) {
      e.preventDefault();
      if (!e.repeat && !sheet) {
        if (over) again?.();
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
  const hit = pool ? guide(state.balls, angleOf(state, target)).contact : undefined;
  const readout = pool
    ? hit
      ? 'Aiming at ball ' + hit.id
      : 'Aiming at the cushion'
    : side
      ? ''
      : game === 'darts'
        ? dartsScore(target).label
        : state.cups[state.turn].some((i) => distance(cups[i], target) <= 22)
          ? 'Aiming at a cup'
          : 'Between cups';
  const showResult = shot && frame >= 0.91;
  const title = showResult ? shot.next.last : status;
  const feedback =
    !shot && state.last ? (over || pool ? '' : player[1 - turn] + ' · ') + state.last : '';
  const advice = over
    ? spec.target
    : bot
      ? 'The house is lining up a shot.'
      : waiting
        ? player[turn] + ' is lining up a shot.'
        : instruction[game];
  // Nobody else sees an aim until it is thrown, so do not draw a made-up one.
  const still = waiting && !live?.replay;
  const visual = { id, state, aim: target, shot, t: frame, still };
  return (
    <div className="hg" data-table={game} onKeyDown={key}>
      <div className="hg-layout" data-offer={offer ? true : undefined} inert={!!sheet}>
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
          {!live && (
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
          )}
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
        {offer}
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
              (over
                ? winner + (again ? '. Press Space to play again.' : '.')
                : still
                  ? advice
                  : advice + ' ' + readout)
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
              <PoolTable {...visual} power={live?.replay?.force ?? power} />
            )}
          </svg>
        </div>
        <div className="hg-controls">
          <p>
            {feedback && !showResult ? <b>{feedback}. </b> : null}
            {live?.note
              ? live.note
              : over
                ? again
                  ? 'Play another round?'
                  : ''
                : showResult
                  ? ''
                  : advice}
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
                      hidden={waiting && !shot}
                      style={shot || bot ? { left: (shot?.force ?? power) * 100 + '%' } : undefined}
                      ref={marker}
                    />
                  </div>
                </div>
              ))}
            {live?.skip && !shot ? (
              <Button type="button" className="hg-action" onClick={live.skip}>
                Skip {player[turn]}
              </Button>
            ) : over ? (
              again && (
                <Button type="button" className="hg-action" disabled={live?.busy} onClick={again}>
                  {live?.again?.label ?? 'Play again'}
                </Button>
              )
            ) : live?.seat === null ? null : (
              <Button type="button" className="hg-action" disabled={blocked} onClick={fire}>
                {bot ? 'House' : spec.action}
              </Button>
            )}
            {!live && !over && (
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
      {sheet && (
        <div
          className="hg-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={
            sheet === 'rules'
              ? 'Game rules'
              : sheet === 'leave'
                ? 'Leave this game'
                : 'Change opponent'
          }
        >
          <div>
            <button
              className="hg-icon"
              ref={dismiss}
              type="button"
              aria-label="Close"
              onClick={() => (sheet === 'leave' ? live?.stay() : setMenu(null))}
            >
              <X size={20} />
            </button>
            <h3>
              {sheet === 'rules'
                ? spec.title
                : sheet === 'leave'
                  ? 'Leave this game?'
                  : 'Change opponent?'}
            </h3>
            {sheet === 'leave' ? (
              <>
                <p>Your seat goes to the next person, and the score is cleared.</p>
                <Button type="button" onClick={live?.leave}>
                  Leave game
                </Button>
              </>
            ) : sheet === 'rules' ? (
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
                {!live && <p>Play against the house or take turns on one device.</p>}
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

export default function HouseGame({ game, onExit, offer }: Props) {
  return <MatchView game={game} key={game} onExit={onExit} offer={offer} />;
}

function MatchView({ game, onExit, offer }: Props) {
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
      offer={offer}
    />
  );
}
