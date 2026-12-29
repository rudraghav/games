'use client';

import { Bot } from 'lucide-react';
import {
  twentyNineDetails,
  type Card,
  type Player,
  type TwentyNineDetails,
} from '@games/api-client';
import { Avatar, PlayingCard } from '@games/ui';
import { playerName, type TableProps } from '../types';
import { seatName } from '../shared/seat-names';
import { TableDecor } from '../shared/TableDecor';
import { TwentyNineWorkspace } from './TwentyNineWorkspace';
import {
  bidLines,
  dealSummary,
  pairLine,
  seatPositions,
  signedPoints,
  suitName,
  teamOf,
  type SeatPosition,
} from './twenty-nine-view';

type Names = {
  /** "You" for the viewer, else the player's name. */
  name: (id: string) => string;
  /** A side from the viewer's seat: "Your team", "Opponents", or "Team 1" for a watcher. */
  side: (team: 0 | 1) => string;
  /** The same side in a word for narrow tables: "Us", "Them", or "Team 1". */
  short: (team: 0 | 1) => string;
};

/**
 * 29 on the salon carpet: four cushion seats (you at the bottom, your partner opposite),
 * the contract and scores on the carpet's head, the current trick in the middle as four
 * slots by seat, and your own hand and decisions below. Everything comes from `detail`
 * and the server's actions; no other hand, the deck or anyone else's hidden trump is
 * ever in this viewer's projection, so none is drawn.
 */
export function TwentyNineTable(props: TableProps) {
  const { match, room, selfId } = props;
  const data = twentyNineDetails(match.detail);
  const order = match.players.map((player) => player.id);
  const seated = order.includes(selfId);
  const myTeam = teamOf(data, selfId);
  const positions = seatPositions(order, seated ? selfId : '');
  const names: Names = {
    name: (id) => (id === selfId ? 'You' : playerName(room, id)),
    side: (team) =>
      myTeam === null ? `Team ${team + 1}` : team === myTeam ? 'Your team' : 'Opponents',
    short: (team) => (myTeam === null ? `Team ${team + 1}` : team === myTeam ? 'Us' : 'Them'),
  };
  const byPosition = (at: SeatPosition) =>
    match.players.find((player) => positions.get(player.id) === at);

  return (
    <div
      className="table-layout trick-game"
      data-phase={match.phase}
      data-version={room.matchVersion ?? undefined}
      data-trump={data.trumpRevealed ? 'revealed' : data.trumpSetAside ? 'hidden' : 'none'}
    >
      <section className="felt-table trick-carpet" aria-label="The 29 table">
        <TableHead data={data} names={names} myTeam={myTeam} selfId={selfId} />
        <div className="trick-ring">
          <TableDecor at="ring" />
          {(['top', 'left', 'right', 'bottom'] as const).map((at) => {
            const player = byPosition(at);
            return player ? (
              <SeatPlate
                key={player.id}
                at={at}
                player={player}
                data={data}
                names={names}
                {...props}
              />
            ) : null;
          })}
          <div className="trick-centre">
            <TableCentre {...props} data={data} names={names} positions={positions} />
          </div>
        </div>
      </section>
      {seated ? <TwentyNineWorkspace {...props} data={data} myTeam={myTeam} /> : null}
    </div>
  );
}

function TableHead({
  data,
  names,
  myTeam,
  selfId,
}: {
  data: TwentyNineDetails;
  names: Names;
  myTeam: 0 | 1 | null;
  selfId: string;
}) {
  const bid = data.bid ?? data.highBid?.amount ?? null;
  const bidder = data.bidder ?? data.highBid?.player ?? null;
  const pair = pairLine(data.pair);
  const sides = (myTeam === 1 ? [1, 0] : [0, 1]) as (0 | 1)[];
  const ownTrump = data.concealedTrump && data.bidder === selfId;
  return (
    <div className="trick-head">
      <dl className="trick-contract">
        <div>
          <dt>{data.bid === null ? 'High bid' : 'Bid'}</dt>
          <dd>
            {bid === null ? (
              'None yet'
            ) : (
              <>
                <strong>{bid}</strong> <span>{bidder ? names.name(bidder) : ''}</span>
              </>
            )}
          </dd>
        </div>
        {data.target !== null ? (
          <div>
            <dt>Target</dt>
            <dd>
              <strong>{data.target}</strong>
              {pair ? <span>{pair}</span> : null}
            </dd>
          </div>
        ) : null}
        <div className="trick-trump">
          <dt>Trump</dt>
          <dd>
            {data.trumpSuit ? (
              <>
                <strong>
                  <span aria-hidden="true">{data.trumpSuit} </span>
                  {suitName(data.trumpSuit)}
                </strong>
                {data.trumpCard ? (
                  <PlayingCard card={data.trumpCard} compact className="trick-trump-card" />
                ) : null}
              </>
            ) : data.trumpSetAside ? (
              <>
                <strong>Hidden</strong>
                {ownTrump ? (
                  <span className="trick-own-trump">{`You chose ${suitName(data.concealedTrump!.suit)}`}</span>
                ) : null}
              </>
            ) : data.bidder ? (
              <strong>Being chosen</strong>
            ) : (
              <strong>Not chosen yet</strong>
            )}
          </dd>
        </div>
      </dl>
      <div className="trick-score-block">
        <table className="trick-scores">
          <caption className="sr-only">Scores</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Side</span>
              </th>
              <th scope="col">
                <Side long="This deal" short="Deal" />
              </th>
              <th scope="col">
                <Side long={`Match (±${data.matchTarget})`} short="Match" />
              </th>
            </tr>
          </thead>
          <tbody>
            {sides.map((team) => (
              <tr key={team} data-team={team} data-own={team === myTeam || undefined}>
                <th scope="row">
                  <Side long={names.side(team)} short={names.short(team)} />
                </th>
                <td>{data.points[team]}</td>
                <td>{signedPoints(data.gamePoints[team])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <span
          className="trick-score-key"
          aria-hidden="true"
        >{`deal · match ±${data.matchTarget}`}</span>
      </div>
    </div>
  );
}

/**
 * A label with a shorter form for narrow tables. Both are in the page; CSS shows one.
 * On narrow tables the long form stays the accessible name (visually hidden) and the
 * short one is aria-hidden, so "Us" never replaces "Your team" for a screen reader.
 */
function Side({ long, short }: { long: string; short: string }) {
  if (long === short) return <>{long}</>;
  return (
    <>
      <span className="trick-long">{long}</span>
      <span className="trick-short" aria-hidden="true">
        {short}
      </span>
    </>
  );
}

function SeatPlate({
  at,
  player,
  data,
  names,
  match,
  room,
  selfId,
}: TableProps & { at: SeatPosition; player: Player; data: TwentyNineDetails; names: Names }) {
  const member = room.members.find((item) => item.id === player.id);
  const self = player.id === selfId;
  const team = teamOf(data, player.id) ?? 0;
  const active = match.phase !== 'finished' && match.currentPlayer === player.id;
  const lastBid = [...data.bids].reverse().find((bid) => bid.player === player.id);
  const badges = [
    data.dealer === player.id ? 'Dealer' : null,
    data.bidder === player.id
      ? `Bidder · ${data.bid}`
      : match.phase === 'bidding' && lastBid
        ? lastBid.amount === null
          ? 'Passed'
          : `Bid ${lastBid.amount}`
        : null,
    data.revealedBy === player.id && data.trumpRevealed
      ? player.id === data.bidder
        ? 'Revealed trump'
        : 'Asked for trump'
      : null,
  ].filter((badge): badge is string => Boolean(badge));
  const display = self ? 'You' : seatName(member);
  const sideLabel = names.side(team as 0 | 1);
  const cards = `${player.count} ${player.count === 1 ? 'card' : 'cards'}`;
  const connected = member?.connected ?? false;
  const summary = [
    `${member?.name ?? 'Player'}${self ? ' (you)' : ''}${member?.isBot ? ', bot' : ''}`,
    sideLabel,
    connected ? cards : `reconnecting, ${cards}`,
    ...badges,
    active ? 'current turn' : null,
  ]
    .filter(Boolean)
    .join(', ');
  const hiddenTrump = data.trumpSetAside && !data.trumpRevealed && data.bidder === player.id;
  return (
    <div
      className="trick-seat"
      data-at={at}
      data-team={team}
      data-self={self || undefined}
      data-active={active || undefined}
      data-player={player.id}
      role="group"
      aria-label={summary}
    >
      <div className="trick-seat__plate" aria-hidden="true">
        <Avatar
          name={member?.name || 'Player'}
          seed={member?.avatar}
          size="sm"
          frame={member?.frame}
          photo={member?.photo}
        />
        <div className="trick-seat__copy">
          {/* Wide tables show four lines; phones two: name and side, then cards and badges. */}
          <span className="trick-seat__who">
            <strong>
              <span className="trick-seat__name">{display}</span>
              {member?.isBot ? <Bot size={12} aria-label="Bot" /> : null}
            </strong>
            <span className="trick-seat__team">
              <Side long={sideLabel} short={names.short(team as 0 | 1)} />
            </span>
          </span>
          <span className="trick-seat__line">
            <span className="trick-seat__count">
              {connected ? cards : `Reconnecting · ${cards}`}
            </span>
            {badges.length ? (
              <span className="trick-seat__badges">
                {badges.map((badge) => (
                  <b key={badge}>{badge}</b>
                ))}
              </span>
            ) : null}
          </span>
        </div>
        {active ? <span className="turn-light" /> : null}
      </div>
      {hiddenTrump ? (
        <div className="trick-seat__trump">
          <PlayingCard faceDown compact label="The trump card, face down" />
          <span>Trump</span>
        </div>
      ) : null}
    </div>
  );
}

const SLOT_ORDER: SeatPosition[] = ['top', 'left', 'right', 'bottom'];
/** A side's name inside a sentence: "your team", "the opponents", "Team 2". */
const inSentence = (side: string) =>
  side === 'Your team' ? 'your team' : side === 'Opponents' ? 'the opponents' : side;

function TableCentre({
  match,
  selfId,
  data,
  names,
  positions,
}: TableProps & {
  data: TwentyNineDetails;
  names: Names;
  positions: Map<string, SeatPosition>;
}) {
  const sideOf = (id: string | null | undefined) => {
    const team = teamOf(data, id);
    return team === null ? '' : names.side(team);
  };
  const deal = data.lastDeal ? dealSummary(data.lastDeal, names.side, names.name) : null;

  if (match.phase === 'bidding') {
    const lines = bidLines(data.bids, names.name);
    const redealt =
      data.lastDeal?.result === 'all_passed' &&
      data.lastDeal.deal === data.deal - 1 &&
      !data.bids.length;
    return (
      <div className="trick-note">
        <h3>{`Bidding · deal ${data.deal}`}</h3>
        {redealt ? <p>Everyone passed last time, so the cards were dealt again.</p> : null}
        {lines.length ? (
          <ol className="trick-bids" aria-label="Bids so far">
            {lines.map((line, index) => (
              <li key={`${index}:${line}`}>{line}</li>
            ))}
          </ol>
        ) : (
          <p>
            {match.currentPlayer === selfId
              ? 'You bid first.'
              : `${names.name(match.currentPlayer ?? data.dealer)} bids first.`}
          </p>
        )}
      </div>
    );
  }
  if (match.phase === 'trump') {
    return (
      <div className="trick-note">
        <h3>{`${names.name(data.bidder!)} won the bidding at ${data.bid}`}</h3>
        {data.bidder === selfId ? null : (
          <p>The bidder sets one card face down as trump. Only they see it.</p>
        )}
      </div>
    );
  }
  if ((match.phase === 'scored' || match.phase === 'finished') && deal) {
    const finished = match.phase === 'finished';
    const winners = teamOf(data, match.winners[0]);
    return (
      <div className="trick-note trick-summary" aria-live="polite">
        {finished && winners !== null ? (
          <h3>
            {winners === teamOf(data, selfId)
              ? 'Your team wins the match'
              : `${names.side(winners)} win the match`}
          </h3>
        ) : (
          <h3>{deal.title}</h3>
        )}
        {finished ? <p className="trick-summary__deal">{deal.title}</p> : null}
        {deal.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    );
  }
  // Playing: the trick in progress, or the last one until someone leads again.
  const current = data.trick.length > 0;
  const shown = current ? data.trick : (data.lastTrick?.cards ?? []);
  const number = current ? data.tricks.length + 1 : (data.lastTrick?.number ?? 1);
  const leader = current ? data.leader : (data.lastTrick?.leader ?? data.leader);
  const winner = current ? null : (data.lastTrick?.winner ?? null);
  const label = current
    ? `Trick ${number} of 8`
    : data.lastTrick
      ? `Trick ${number} of 8, finished`
      : 'Trick 1 of 8';
  return (
    <div className="trick-play" data-state={current ? 'current' : winner ? 'last' : 'empty'}>
      <div className="trick-slots" role="group" aria-label={label}>
        {SLOT_ORDER.map((at) => {
          const owner = [...positions].find(([, place]) => place === at)?.[0];
          const entry = shown.find((item) => item.player === owner);
          const who = owner ? names.name(owner) : '';
          return (
            <div
              key={at}
              className="trick-slot"
              data-at={at}
              data-leader={(owner && owner === leader) || undefined}
              data-won={(owner && owner === winner) || undefined}
            >
              {entry ? (
                <PlayingCard
                  card={entry.card as Card}
                  compact
                  label={`${who}: ${entry.card.label}`}
                />
              ) : (
                <span className="trick-slot__empty">
                  <span className="sr-only">{`${who}: no card yet`}</span>
                </span>
              )}
              {owner && owner === winner ? (
                <span className="trick-slot__mark" data-mark="won">
                  Won
                </span>
              ) : owner && owner === leader ? (
                <span className="trick-slot__mark">Led</span>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="trick-caption" aria-live="polite">
        {winner && data.lastTrick ? (
          <>
            <strong>{`${names.name(winner)} won trick ${data.lastTrick.number}`}</strong>
            <span>{` · ${data.lastTrick.points} ${data.lastTrick.points === 1 ? 'point' : 'points'} to ${inSentence(sideOf(winner))}`}</span>
          </>
        ) : (
          <strong>{label}</strong>
        )}
      </p>
      {data.trumpRevealed && data.revealedBy && data.revealedInTrick ? (
        <p className="trick-caption trick-caption--quiet">
          {`${names.name(data.revealedBy)} ${data.revealedBy === data.bidder ? 'revealed' : 'asked for'} the trump in trick ${data.revealedInTrick}.`}
        </p>
      ) : null}
    </div>
  );
}
