'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@games/ui';
import type { HouseTableView } from '@games/api-client';
import type { HouseSession } from '../model/house-tables';
import HouseGame, { Turn } from './HouseGame';
import type { Game, Match, Seat } from './rules';

interface Props {
  game: Game;
  session: HouseSession;
  /** Everyone in this house, yourself included. */
  people: { id: string; name: string }[];
  onExit: () => void;
}

/** One line about who is here, and one thing to do about it. */
function Offer({
  text,
  action,
  busy,
}: {
  text: string;
  action?: [string, () => void];
  busy: boolean;
}) {
  return (
    <div className="hg-offer" role="status">
      <span>{text}</span>
      {action && (
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={action[1]}>
          {action[0]}
        </Button>
      )}
    </div>
  );
}

/** A house table at a party. Play the house until a friend sits down, or watch a game that is on. */
export default function PartyGame({ game, session, people, onExit }: Props) {
  const { table, pending, problem } = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  );
  const name = (id: string | null) =>
    id === session.self ? 'You' : (people.find((p) => p.id === id)?.name ?? 'Guest');
  const sit = () => session.join(game);
  const leave = () => void session.act(game, { action: 'leave' });
  if (table?.match)
    return (
      <LiveMatch
        // A new round is a new table, once the last throw of the old one has been shown.
        table={table}
        match={table.match}
        session={session}
        name={name}
        onExit={onExit}
      />
    );
  const waiting = table?.seats.find(Boolean);
  const offer = !waiting ? (
    <Offer
      text={problem || (people.length > 1 ? 'Play someone here?' : 'Want company?')}
      action={['Play a friend', sit]}
      busy={pending}
    />
  ) : waiting === session.self ? (
    <Offer
      text={problem || 'Waiting for a friend. Play the house until then.'}
      action={['Stop waiting', leave]}
      busy={pending}
    />
  ) : (
    <Offer
      text={problem || name(waiting) + ' wants to play.'}
      action={['Play ' + name(waiting), sit]}
      busy={pending}
    />
  );
  return <HouseGame game={game} onExit={onExit} offer={offer} />;
}

const places = ['You’re next.', 'You’re second in line.', 'You’re third in line.'];

function LiveMatch({
  table,
  match,
  session,
  name,
  onExit,
}: {
  table: HouseTableView;
  match: Match;
  session: HouseSession;
  name: (id: string | null) => string;
  onExit: () => void;
}) {
  const { pending, problem, leaving } = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  );
  // What is on screen. It follows the server one throw at a time, so nobody misses a shot.
  const [shown, show] = useState({ round: table.round, match, seats: table.seats });
  const same = shown.round === table.round;
  const next = same && match.turns === shown.match.turns + 1 ? table.shot : null;
  const replay = next?.turns === shown.match.turns ? next : undefined;
  const seat = shown.seats.indexOf(session.self);
  const mine = seat < 0 ? null : (seat as Seat);
  const seated = table.seats.includes(session.self);
  const line = table.queue.indexOf(session.self);
  const rival = mine === null ? '' : name(shown.seats[1 - mine]);
  const waiting = table.queue.find((id) => id !== session.self);
  const { result } = shown.match;
  const round = table.round;
  const settled = same && match.result !== null && result !== null;
  // The loser gives up the seat when someone is waiting for it.
  const label = !table.queue.length
    ? 'Play again'
    : mine !== null && result !== mine && !(result === 'draw' && mine === 0)
      ? 'Give up seat'
      : line === 0
        ? 'Play now'
        : 'Play ' + name(waiting ?? null);
  const offer = seated ? undefined : line >= 0 ? (
    <Offer
      text={problem || (places[line] ?? 'You’re in line.')}
      action={['Leave line', () => void session.act(table.table, { action: 'leave' })]}
      busy={pending}
    />
  ) : (
    <Offer
      text={problem || 'You’re watching.'}
      action={
        table.queue.length < 6 ? ['Play the winner', () => session.join(table.table)] : undefined
      }
      busy={pending}
    />
  );
  return (
    <Turn
      key={shown.round + '-' + shown.match.turns}
      state={shown.match}
      advance={(after) =>
        show({ ...shown, match: same && match.turns === after.turns ? match : after })
      }
      onExit={onExit}
      offer={offer}
      live={{
        names: [name(shown.seats[0]), name(shown.seats[1])],
        seat: mine,
        replay,
        busy: pending || !same,
        stale: !same || (!pending && !replay && match.turns !== shown.match.turns),
        sync: () => show({ round, match, seats: table.seats }),
        fire: ({ aim, force }) =>
          void session.act(table.table, {
            action: 'shoot',
            round,
            turns: shown.match.turns,
            aim: { x: aim.x, y: aim.y },
            force,
          }),
        note:
          (seated && problem) ||
          (settled && table.queue.length
            ? (line === 0 ? 'You are' : name(table.queue[0]) + ' is') + ' next.'
            : '') ||
          (shown.match.turns || mine === null
            ? ''
            : rival + ' is here. ' + (shown.match.turn === mine ? 'You start.' : 'They start.')),
        leaving,
        stay: () => session.stay(),
        leave: () => {
          session.exit(true);
          onExit();
        },
        skip:
          table.idle && same && mine !== null && match.turn !== mine && result === null
            ? () => void session.act(table.table, { action: 'pass', round, turns: match.turns })
            : undefined,
        again:
          settled && (seated || line >= 0)
            ? { label, start: () => void session.act(table.table, { action: 'again', round }) }
            : undefined,
      }}
    />
  );
}
