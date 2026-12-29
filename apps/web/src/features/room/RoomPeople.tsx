'use client';
import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Avatar, Button, Modal } from '@games/ui';
import type { Room } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { loungeAccess, removalEffect } from '@/shared/lounge-access';
import { keys } from '@/shared/query-keys';

/**
 * The host's people tools in a room's Options: remove someone, optionally banning them from
 * this room, and the room's ban list with unban. The confirm dialog says what happens to a
 * match in progress; the server decides (a bot takes the seat, or the match ends).
 */
export function RoomPeople({
  room,
  selfId,
  pending,
  onRemove,
}: {
  room: Room;
  selfId: string;
  pending: boolean;
  onRemove: (userId: string, ban: boolean) => Promise<unknown>;
}) {
  const cache = useQueryClient();
  const [target, setTarget] = useState<string | null>(null);
  const [ban, setBan] = useState(false);
  const banId = useId();
  const bans = useQuery({
    queryKey: keys.roomBans(room.id),
    queryFn: async () => (await loungeAccess()).roomBans(room.id),
  });
  const people = room.members.filter((member) => !member.isBot && member.id !== selfId);
  const chosen = people.find((member) => member.id === target) ?? null;
  const game = gameById(room.gameId);
  const playing = room.status === 'playing';
  const [unbanning, setUnbanning] = useState<string | null>(null);
  return (
    <section className="room-options-group room-people" aria-labelledby={`${banId}-people`}>
      <h3 id={`${banId}-people`} className="room-people-heading">
        People
      </h3>
      {people.length ? (
        <ul className="room-people-list">
          {people.map((member) => (
            <li key={member.id}>
              <Avatar
                name={member.name}
                seed={member.avatar}
                frame={member.frame}
                photo={member.photo}
                size="sm"
              />
              <span className="room-people-name">{member.name}</span>
              <Button
                variant="secondary"
                size="sm"
                aria-haspopup="dialog"
                aria-label={`Remove ${member.name}`}
                disabled={pending}
                onClick={() => {
                  setBan(false);
                  setTarget(member.id);
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">Nobody else is here yet.</p>
      )}
      {bans.data?.length ? (
        <>
          <h3 className="room-people-heading">Banned</h3>
          <ul className="room-people-list">
            {bans.data.map((entry) => (
              <li key={entry.userId}>
                <Avatar name={entry.name} seed={entry.avatar} size="sm" />
                <span className="room-people-name">{entry.name}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Unban ${entry.name}`}
                  pending={unbanning === entry.userId}
                  onClick={async () => {
                    setUnbanning(entry.userId);
                    try {
                      cache.setQueryData(
                        keys.roomBans(room.id),
                        await (await loungeAccess()).unbanFromRoom(room.id, entry.userId),
                      );
                    } finally {
                      setUnbanning(null);
                    }
                  }}
                >
                  Unban
                </Button>
              </li>
            ))}
          </ul>
          <p className="small muted">
            {room.parentPartyId
              ? 'After you unban someone, they can join this table again from the party.'
              : 'Bans end when the room closes. Someone unbanned can join again with the code.'}
          </p>
        </>
      ) : null}
      <Modal
        open={chosen !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={chosen ? `Remove ${chosen.name}?` : 'Remove'}
        description={
          chosen
            ? room.partyZone && !chosen.seated
              ? 'They leave the party and any other table they joined. A live seat there may pass to a bot or end the round.'
              : removalEffect(game, playing, chosen.seated)
            : undefined
        }
      >
        {chosen ? (
          <form
            className="room-people-confirm"
            onSubmit={async (event) => {
              event.preventDefault();
              await onRemove(chosen.id, ban);
              setTarget(null);
              void cache.invalidateQueries({ queryKey: keys.roomBans(room.id) });
            }}
          >
            <label className="room-people-ban" htmlFor={banId}>
              <input
                id={banId}
                type="checkbox"
                checked={ban}
                onChange={(event) => setBan(event.target.checked)}
              />
              <span>
                <strong>{room.parentPartyId ? 'Ban from this table' : 'Ban from this room'}</strong>
                <small>
                  {room.parentPartyId
                    ? 'They stay in the party. They can’t rejoin this table until you unban them.'
                    : 'They can’t come back with the code or a link until you unban them or the room closes.'}
                </small>
              </span>
            </label>
            <div className="room-people-actions">
              <Button type="submit" variant="danger" pending={pending}>
                {ban ? `Remove and ban ${chosen.name}` : `Remove ${chosen.name}`}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setTarget(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </section>
  );
}
