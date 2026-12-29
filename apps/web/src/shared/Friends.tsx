'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing } from 'lucide-react';
import { Avatar, Button } from '@games/ui';
import type { Friend } from '@games/api-client/friends';
import { api } from '@/lib/session';
import { alertState, turnOffAlerts, turnOnAlerts } from './alerts';
import { keys } from './query-keys';
import { useFriendActions, useFriends } from './use-friends';

function Person({ friend, children }: { friend: Friend; children: React.ReactNode }) {
  return (
    <li>
      <Avatar
        name={friend.name}
        seed={friend.avatar}
        frame={friend.frame}
        photo={friend.photo}
        size="sm"
      />
      <strong>{friend.name}</strong>
      {children}
    </li>
  );
}

/** "Maya wants to be friends", with Accept and Not now. */
export function FriendRequests({ requests }: { requests: readonly Friend[] }) {
  const { busy, error, add, remove } = useFriendActions();
  if (!requests.length && !error) return null;
  return (
    <section aria-label="Friend requests" className="friends">
      <ul>
        {requests.map((friend) => (
          <Person key={friend.id} friend={friend}>
            <span className="muted">wants to be friends</span>
            <div className="friend-answers">
              <Button
                variant="secondary"
                pending={busy === friend.id}
                aria-label={'Accept ' + friend.name}
                onClick={() => void add(friend.id)}
              >
                Accept
              </Button>
              <Button
                variant="ghost"
                disabled={busy === friend.id}
                aria-label={'Not now, ' + friend.name}
                onClick={() => void remove(friend.id)}
              >
                Not now
              </Button>
            </div>
          </Person>
        ))}
      </ul>
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Alerts for this browser. With `offer` it appears only while there is something to turn on, so a
 * page can suggest it without keeping a setting on show.
 */
export function AlertSwitch({ playerId, offer = false }: { playerId: string; offer?: boolean }) {
  const cache = useQueryClient();
  const friends = useFriends();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const state = useQuery({
    queryKey: keys.alerts(playerId),
    queryFn: () => alertState(playerId),
    staleTime: 0,
  });
  const key = friends.data?.alerts.key;
  if (!key || !state.data || state.data === 'unsupported') return null;
  if (offer && state.data !== 'off' && !message) return null;
  async function change(on: boolean) {
    setPending(true);
    setMessage('');
    setFailed(false);
    // A browser's very first alert address can take its maker's service half a minute.
    const slow = window.setTimeout(
      () => setMessage('Still setting up. The first time can take a minute.'),
      5000,
    );
    try {
      if (on) await turnOnAlerts(key!, playerId, (device) => api.turnOnAlerts(device));
      else await turnOffAlerts((endpoint) => api.turnOffAlerts(endpoint));
      // The line above the button says the rest. An offer has no such line once it is taken.
      setMessage(on && offer ? 'Alerts are on in this browser.' : '');
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      window.clearTimeout(slow);
      setPending(false);
      void cache.invalidateQueries({ queryKey: keys.alerts(playerId) });
    }
  }
  return (
    <div className="alert-switch">
      <p aria-live="polite">
        {state.data === 'install'
          ? 'To get alerts on this phone, add Games to your Home Screen, open it from there, then turn alerts on.'
          : state.data === 'blocked'
            ? 'Alerts are blocked for Games in your browser’s site settings.'
            : state.data === 'on'
              ? 'You get an alert here when a friend invites you, even with Games closed.'
              : 'Get an alert when a friend invites you, even with Games closed.'}
      </p>
      {state.data === 'on' && !offer ? (
        <Button variant="secondary" pending={pending} onClick={() => void change(false)}>
          Turn off alerts
        </Button>
      ) : state.data === 'off' ? (
        <Button variant="secondary" pending={pending} onClick={() => void change(true)}>
          <BellRing size={16} aria-hidden="true" />
          Turn on alerts
        </Button>
      ) : null}
      {message ? (
        <p className={failed ? 'error-note' : 'small'} role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Everyone who said yes, for the profile page. */
export function FriendList() {
  const friends = useFriends({ every: 60_000 });
  const { busy, error, remove } = useFriendActions();
  const [asking, setAsking] = useState<string | null>(null);
  if (friends.isError)
    return (
      <p className="error-note" role="alert">
        Your friends could not load. {friends.error.message}
      </p>
    );
  if (!friends.data) return <p className="small muted">Loading…</p>;
  return (
    <>
      <FriendRequests requests={friends.data.requests} />
      {friends.data.friends.length ? (
        <section className="friends" aria-label="Friends">
          <ul>
            {friends.data.friends.map((friend) => (
              <Person key={friend.id} friend={friend}>
                <div className="friend-answers">
                  {asking === friend.id ? (
                    <>
                      <Button
                        variant="danger"
                        pending={busy === friend.id}
                        aria-label={'Remove ' + friend.name}
                        onClick={() => void remove(friend.id)}
                      >
                        Remove
                      </Button>
                      <Button variant="ghost" onClick={() => setAsking(null)}>
                        Keep
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      aria-label={'Remove ' + friend.name + ' from your friends'}
                      onClick={() => setAsking(friend.id)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </Person>
            ))}
          </ul>
        </section>
      ) : (
        <p className="small muted">
          No friends yet. At a house party, open the guest list and choose Add friend.
        </p>
      )}
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

/** Beside someone at your party: ask, answer, or say you already are friends. */
export function AddFriend({ id, name }: { id: string; name: string }) {
  const friends = useFriends().data;
  const { busy, error, add } = useFriendActions();
  if (!friends) return null;
  if (friends.friends.some((friend) => friend.id === id))
    return <small className="friend-mark">Friend</small>;
  if (friends.asked.includes(id)) return <small className="friend-mark">Asked</small>;
  const theyAsked = friends.requests.some((friend) => friend.id === id);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        pending={busy === id}
        aria-label={(theyAsked ? 'Accept ' : 'Add ') + name + (theyAsked ? '' : ' as a friend')}
        onClick={() => void add(id)}
      >
        {theyAsked ? 'Accept friend' : 'Add friend'}
      </Button>
      {error ? (
        <small className="friend-mark" role="alert">
          {error}
        </small>
      ) : null}
    </>
  );
}
