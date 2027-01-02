'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Avatar, Button } from '@games/ui';
import { api } from '@/lib/session';
import { errorWords } from '@/shared/error-words';
import { useFriendActions, useFriends } from '@/shared/use-friends';

/** The most friends one request may name, and the most invitations a party holds. */
const AT_ONCE = 20;

/** Ask friends over. They find the invitation at home, and get an alert if they turned it on. */
export function InviteFriends({ roomId, here }: { roomId: string; here: readonly string[] }) {
  const cache = useQueryClient();
  const friends = useFriends().data?.friends ?? [];
  const key = ['party-friends', roomId];
  const asked = useQuery({
    queryKey: key,
    queryFn: () => api.partyFriends(roomId),
    enabled: friends.length > 0,
    staleTime: 0,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  async function change(ids: string[], cancel: boolean, who: string) {
    setBusy(who);
    setMessage('');
    try {
      const now = await api.askFriendsOver(roomId, ids, cancel);
      cache.setQueryData(key, now);
      const reached = ids.filter((id) => now.includes(id)).length;
      setMessage(
        cancel
          ? 'Invitation cancelled.'
          : reached === ids.length
            ? 'Invited ' + who + '.'
            : reached
              ? 'Invited ' + reached + '. The others can’t join this party right now.'
              : who + ' can’t join this party right now.',
      );
    } catch (error) {
      setMessage(errorWords(error));
    } finally {
      setBusy(null);
    }
  }
  if (!friends.length)
    return (
      <p className="small muted">
        Friends you add at a party appear here, so you can invite them with one tap next time.
      </p>
    );
  const waiting = asked.data ?? [];
  const away = friends.filter((f) => !here.includes(f.id) && !waiting.includes(f.id));
  const everyone = 'all ' + away.length + ' friends';
  return (
    <section className="friends" aria-label="Invite friends">
      <div className="house-control-row">
        <strong>Invite friends</strong>
        {away.length > 1 && away.length <= AT_ONCE ? (
          <Button
            variant="ghost"
            disabled={Boolean(busy) || !asked.data}
            onClick={() =>
              void change(
                away.map((f) => f.id),
                false,
                everyone,
              )
            }
          >
            Invite all
          </Button>
        ) : null}
      </div>
      <ul>
        {friends.map((friend) => {
          const invited = waiting.includes(friend.id);
          return (
            <li key={friend.id}>
              <Avatar
                name={friend.name}
                seed={friend.avatar}
                frame={friend.frame}
                photo={friend.photo}
                size="sm"
              />
              <strong>{friend.name}</strong>
              <div className="friend-answers">
                {here.includes(friend.id) ? (
                  <small className="friend-mark">Here</small>
                ) : (
                  <Button
                    variant={invited ? 'ghost' : 'secondary'}
                    pending={busy === friend.name}
                    disabled={Boolean(busy) || !asked.data}
                    aria-label={(invited ? 'Cancel invitation for ' : 'Invite ') + friend.name}
                    onClick={() => void change([friend.id], invited, friend.name)}
                  >
                    {invited ? 'Cancel invite' : 'Invite'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}

/** Someone here asked to be friends. Shown on the floor unless something more urgent is. */
export function FriendAsk({ here }: { here: readonly string[] }) {
  const requests = useFriends().data?.requests ?? [];
  const { busy, error, add, remove } = useFriendActions();
  const friend = requests.find((person) => here.includes(person.id));
  if (!friend) return null;
  return (
    <div>
      <span>{error || friend.name + ' wants to be friends'}</span>
      <Button
        size="sm"
        variant="secondary"
        pending={busy === friend.id}
        onClick={() => void add(friend.id)}
      >
        Accept
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="friend-later"
        disabled={busy === friend.id}
        onClick={() => void remove(friend.id)}
      >
        Not now
      </Button>
    </div>
  );
}
