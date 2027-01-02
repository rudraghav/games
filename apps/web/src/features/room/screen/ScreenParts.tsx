import type { ComponentProps, ReactNode } from 'react';
import { Bot, Check } from 'lucide-react';
import type { Match, Room } from '@games/api-client';
import { MemberAvatar } from '@/games/shared/MemberAvatar';
import { memberOf, type Member } from '@/games/shared/members';
import { rankByTotal } from '@/games/shared/ranking';
import { seatName, seatNameOf } from '@/games/shared/seat-names';
import { plural } from '@/shared/words';

/**
 * One seat on the big screen: avatar, full name, a Bot tag, and a short
 * status in words (the score, "Answered", "Their turn"). The mark beside it
 * repeats the status as a shape, never as colour alone.
 */
export function ScreenSeat({
  member,
  status,
  mark,
  current,
}: {
  member: Member | undefined;
  status?: ReactNode;
  mark?: 'tick' | 'turn' | null;
  current?: boolean;
}) {
  if (!member)
    return (
      <li className="screen-seat" data-empty>
        <span className="screen-seat__open" aria-hidden="true">
          +
        </span>
        <span className="screen-seat__copy">
          <strong>Open seat</strong>
        </span>
      </li>
    );
  return (
    <li className="screen-seat" data-current={current || undefined} data-mark={mark || undefined}>
      <MemberAvatar member={member} name={seatName(member)} size="md" />
      <span className="screen-seat__copy">
        <strong>
          <span className="screen-seat__name">{seatName(member)}</span>
          {member.isBot ? (
            <span className="screen-seat__bot">
              <Bot size={16} aria-hidden="true" />
              Bot
            </span>
          ) : null}
        </strong>
        {status ? <span className="screen-seat__status">{status}</span> : null}
      </span>
      {mark === 'tick' ? (
        <span className="screen-seat__tick" role="img" aria-label="Answered">
          <Check size={22} strokeWidth={3} aria-hidden="true" />
        </span>
      ) : mark === 'turn' ? (
        <span className="screen-seat__turn" role="img" aria-label="Current turn" />
      ) : null}
    </li>
  );
}

/** The seats a step waits for, with a tick for each that has acted: who, never what. */
export function ProgressSeats({
  room,
  ids,
  done,
  doneLabel,
  waitingLabel,
  listLabel,
}: {
  room: Room;
  ids: string[];
  done: string[];
  doneLabel: string;
  waitingLabel: string;
  listLabel: string;
}) {
  return (
    <ul className="screen-seats screen-seats--small" aria-label={listLabel}>
      {ids.map((id) => (
        <ScreenSeat
          key={id}
          member={memberOf(room, id)}
          mark={done.includes(id) ? 'tick' : null}
          status={done.includes(id) ? doneLabel : waitingLabel}
        />
      ))}
    </ul>
  );
}

/** How many seats have acted, above the seats themselves. */
export function ScreenProgress({
  word,
  ...seats
}: {
  /** Ends the count: "2 of 5 ready". */
  word: string;
} & ComponentProps<typeof ProgressSeats>) {
  const { ids, done } = seats;
  return (
    <>
      <p className="screen-progress" aria-live="polite">
        {ids.filter((id) => done.includes(id)).length} of {ids.length} {word}
      </p>
      <ProgressSeats {...seats} />
    </>
  );
}

/** The ranked scores, leaders first. Once the match is over they are final and name the winners. */
export function MatchScores({
  room,
  match,
  rows = rankByTotal(match.players.map((player) => ({ id: player.id, total: player.score }))),
  label = 'Scores',
}: {
  room: Room;
  match: Match;
  rows?: { id: string; total: number; rank: number; note?: string }[];
  label?: string;
}) {
  const finished = match.phase === 'finished';
  const heading = finished ? 'Final scores' : label;
  return (
    <section className="screen-scores" aria-label={heading}>
      <h2>{heading}</h2>
      <ol>
        {rows.map((row) => {
          const winner = finished && match.winners.includes(row.id);
          return (
            <li key={row.id} data-winner={winner || undefined}>
              <span className="screen-scores__rank">{row.rank}</span>
              <span className="screen-scores__name">
                {seatNameOf(room, row.id)}
                {memberOf(room, row.id)?.isBot ? <small> · Bot</small> : null}
                {row.note ? <small> · {row.note}</small> : null}
              </span>
              {winner ? <span className="screen-chip">Winner</span> : null}
              <span className="screen-scores__points">{plural(row.total, 'point')}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
