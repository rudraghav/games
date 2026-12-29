import type { ReactNode } from 'react';
import { Bot, Check } from 'lucide-react';
import type { Room } from '@games/api-client';
import { Avatar } from '@games/ui';
import { seatName } from '@/games/shared/seat-names';

type Member = Room['members'][number];

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** A seat's name as the screen prints it: the full name, with bots marked in words. */
export function screenName(room: Room, id: string) {
  return seatName(room.members.find((member) => member.id === id));
}

export function memberOf(room: Room, id: string): Member | undefined {
  return room.members.find((member) => member.id === id);
}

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
      <Avatar
        name={seatName(member)}
        seed={member.avatar}
        frame={member.frame}
        photo={member.photo}
        size="md"
      />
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

/** A ranked scoreboard: rank, name and points, the leaders first. */
export function ScreenScores({
  room,
  rows,
  label,
  // A room seats at most 20, so every player is listed.
  limit = 20,
  winners = [],
}: {
  room: Room;
  rows: { id: string; total: number; rank: number; note?: string }[];
  label: string;
  limit?: number;
  winners?: string[];
}) {
  const shown = rows.slice(0, limit);
  return (
    <section className="screen-scores" aria-label={label}>
      <h2>{label}</h2>
      <ol>
        {shown.map((row) => (
          <li key={row.id} data-winner={winners.includes(row.id) || undefined}>
            <span className="screen-scores__rank">{row.rank}</span>
            <span className="screen-scores__name">
              {screenName(room, row.id)}
              {memberOf(room, row.id)?.isBot ? <small> · Bot</small> : null}
              {row.note ? <small> · {row.note}</small> : null}
            </span>
            {winners.includes(row.id) ? <span className="screen-chip">Winner</span> : null}
            <span className="screen-scores__points">{plural(row.total, 'point')}</span>
          </li>
        ))}
      </ol>
      {rows.length > shown.length ? (
        <p className="screen-muted">and {plural(rows.length - shown.length, 'more player')}</p>
      ) : null}
    </section>
  );
}

/** Ranks by total, highest first; equal totals share a rank. */
export function ranked(totals: { id: string; total: number }[]) {
  const rows = [...totals].sort((a, b) => b.total - a.total);
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((other) => other.total === row.total) + 1,
  }));
}
