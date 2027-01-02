'use client';
import { Armchair, Eye, EyeOff } from 'lucide-react';
import { Button } from '@games/ui';
import type { Room } from '@games/api-client';
import { memberOf } from '@/games/shared/members';

/**
 * Where a late arrival stands (house-party C9): someone who joined while a match runs.
 * A saved seat is "ready" without a seat; when the match ends the server seats saved
 * people in the order they joined while seats are free.
 */
export function lateArrival(room: Room, selfId: string) {
  const self = memberOf(room, selfId);
  const saved = Boolean(self?.ready && !self.seated);
  const free = room.capacity - room.members.filter((member) => member.seated).length;
  const queue = room.members.filter((member) => !member.isBot && member.ready && !member.seated);
  const place = queue.findIndex((member) => member.id === selfId);
  const line = !saved
    ? 'This round is already underway. Save the next seat, and watch while you wait.'
    : place >= 0 && place < free
      ? 'Your seat is saved. You’ll sit down when this round ends.'
      : 'Every seat is taken or saved. If one frees up, you’ll sit down when this round ends.';
  return { saved, line };
}

export function LateArrival({
  room,
  selfId,
  pending,
  watching,
  onSave,
  onWatch,
}: {
  room: Room;
  selfId: string;
  pending: boolean;
  watching: boolean;
  onSave: (save: boolean) => void;
  onWatch: () => void;
}) {
  const { saved, line } = lateArrival(room, selfId);
  return (
    <section className="center-state late-arrival" aria-labelledby="late-arrival-title">
      <h2 id="late-arrival-title" className="heading-md">
        You’re next in.
      </h2>
      <p className="muted" role="status">
        {line}
      </p>
      <div className="late-arrival-actions">
        {saved ? (
          <Button variant="secondary" disabled={pending} onClick={() => onSave(false)}>
            Don’t save my seat
          </Button>
        ) : (
          <Button variant="primary" disabled={pending} onClick={() => onSave(true)}>
            <Armchair size={18} aria-hidden="true" />
            Save me the next seat
          </Button>
        )}
        <Button
          variant="ghost"
          aria-expanded={watching}
          aria-controls="late-arrival-table"
          onClick={onWatch}
        >
          {watching ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
          {watching ? 'Hide the table' : 'Watch now'}
        </Button>
      </div>
    </section>
  );
}
