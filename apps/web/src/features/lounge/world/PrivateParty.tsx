'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Lock, Unlock, Share2 } from 'lucide-react';
import { ApiError, type Room } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { Button, Modal } from '@games/ui';
import { api, supabase } from '@/lib/session';
import { listenForPartyChanges } from './party-updates';
import { voiceSdkConfigured } from './model/livekit-loader';
import { tableSignal } from './model/party-visit';
import { roomPath } from '@/shared/game-paths';
import { useLoungeZones } from '@/shared/lounge-access';
import { partyPlaces, type Destination } from '@/shared/lounge-path';
import { keys } from '@/shared/query-keys';
import { roomJoinPath, roomShortPath } from '@/shared/room-invite';

const Floor = dynamic(() => import('./PartyFloor'), {
  ssr: false,
  loading: () => (
    <p className="center-state" role="status">
      Setting out the cushions…
    </p>
  ),
});

function State({ message, room, again }: { message: string; room?: Room; again?: () => void }) {
  return (
    <main className="center-state">
      <h1 className="heading-md">{message}</h1>
      {again ? (
        <Button variant="secondary" onClick={again}>
          Try again
        </Button>
      ) : null}
      <Link className="button button--primary button--md" href={room ? roomPath(room) : '/'}>
        {room ? 'Go to game' : 'Back to games'}
      </Link>
    </main>
  );
}

function Controls({
  room,
  selfId,
  zone,
  anonymous,
  close,
  apply,
}: {
  room: Room;
  selfId: string;
  zone: Destination;
  anonymous: boolean;
  close: () => void;
  apply: (result: Room) => void;
}) {
  const zones = useLoungeZones(true);
  const host = room.ownerId === selfId;
  const locked = Boolean(room.partyLocked);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [confirm, setConfirm] = useState<'rotate' | 'end' | null>(null);
  const [choice, setChoice] = useState<Destination>(zone);
  async function change(action: 'rotate' | 'end' | 'move' | 'lock') {
    if (pending) return;
    setPending(true);
    setMessage('');
    setLink('');
    try {
      const next =
        action === 'rotate'
          ? await api.rotateInvite(room.id)
          : await api.configureParty(
              room.id,
              action === 'end' ? null : action === 'move' ? choice : zone,
              action === 'lock' ? !locked : locked,
            );
      setConfirm(null);
      apply(next);
      if (action === 'move' || action === 'end') close();
      else
        setMessage(
          action === 'rotate'
            ? 'The old link and code no longer work.'
            : next.partyLocked
              ? 'Door locked. Members can come back.'
              : 'Door unlocked. Your existing invitations work again.',
        );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not change this party. Try again.');
    } finally {
      setPending(false);
    }
  }
  async function invite(share: boolean) {
    const path = room.inviteToken ? roomJoinPath(room.inviteToken) : roomShortPath(room.code);
    const url = new URL(path, window.location.origin).href;
    setLink('');
    setMessage('');
    try {
      if (share && navigator.share)
        await navigator.share({
          url,
          title: 'Join my house party',
          text: 'Come hang out and play ' + gameById(room.gameId).name + '.',
        });
      else {
        await navigator.clipboard.writeText(url);
        setMessage('Invite link copied. Send it only to people you want to join.');
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setLink(url);
      setMessage('Select the link below to copy it.');
    }
  }
  return (
    <Modal
      open
      title="Party controls"
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <div className="house-control-stack">
        <p>
          {locked
            ? 'The door is locked. Existing members can still return.'
            : 'Anyone with a current invitation or room code can join while there’s space.'}
        </p>
        {host ? (
          <>
            {confirm ? (
              <div className="house-control-stack">
                <strong>
                  {confirm === 'rotate'
                    ? 'Replace the current invitation and code?'
                    : 'End the party for everyone?'}
                </strong>
                <p>
                  {confirm === 'rotate'
                    ? 'Old links and codes will stop working. Current members stay.'
                    : 'The game room stays available and new guests can join with a valid invitation.'}
                </p>
                <div className="house-control-row">
                  <Button variant="secondary" disabled={pending} onClick={() => setConfirm(null)}>
                    Cancel
                  </Button>
                  <Button variant="danger" pending={pending} onClick={() => void change(confirm)}>
                    {confirm === 'rotate' ? 'Replace invite' : 'End party'}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {!locked ? (
                  <div className="house-control-row">
                    <Button disabled={pending} onClick={() => void invite(false)}>
                      <Copy size={16} />
                      Copy invitation
                    </Button>
                    {typeof navigator.share === 'function' ? (
                      <Button
                        variant="secondary"
                        disabled={pending}
                        onClick={() => void invite(true)}
                      >
                        <Share2 size={16} />
                        Share
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                {link && !locked ? (
                  <input
                    aria-label="Party invitation"
                    className="input"
                    value={link}
                    readOnly
                    onFocus={(event) => event.target.select()}
                  />
                ) : null}
                <div className="house-control-row">
                  <Button variant="secondary" pending={pending} onClick={() => void change('lock')}>
                    {locked ? <Unlock size={16} /> : <Lock size={16} />}
                    {locked ? 'Unlock door' : 'Lock door'}
                  </Button>
                  <Button variant="ghost" disabled={pending} onClick={() => setConfirm('rotate')}>
                    Replace invite
                  </Button>
                </div>
                {!anonymous ? (
                  <>
                    <label>
                      Bring the group to
                      <select
                        className="input"
                        value={choice}
                        onChange={(event) => setChoice(event.target.value as Destination)}
                      >
                        {partyPlaces.map((p) => (
                          <option
                            key={p.id}
                            value={p.id}
                            disabled={!zones?.some((d) => d.id === p.id && d.mayEnter)}
                          >
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {choice !== zone ? (
                      <>
                        <p>
                          Guests with access will follow. Your table and invitation stay the same.
                        </p>
                        <Button pending={pending} onClick={() => void change('move')}>
                          Move party
                        </Button>
                      </>
                    ) : null}
                  </>
                ) : null}
                <Button variant="ghost" disabled={pending} onClick={() => setConfirm('end')}>
                  End party
                </Button>
              </>
            )}
          </>
        ) : (
          <p>Only the host can change spaces or control the door.</p>
        )}
        {message ? <p role="status">{message}</p> : null}
        <Link className="button button--secondary button--md" href={roomPath(room)}>
          Open main table
        </Link>
      </div>
    </Modal>
  );
}

/** Fetch fresh member access before mounting a map, even on a return with a warm room cache. */
export function PrivateParty({ id }: { id: string }) {
  const cache = useQueryClient();
  const [controls, setControls] = useState(false);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const key = keys.room(id);
  const me = useQuery({
    queryKey: keys.me,
    queryFn: () => api.me(),
    retry: false,
    refetchOnMount: 'always',
  });
  const room = useQuery({
    queryKey: key,
    queryFn: () => api.room(id),
    retry: false,
    refetchOnMount: 'always',
    refetchInterval: (query) => (query.state.data?.startsIn != null ? 1200 : false),
    structuralSharing: (old, incoming) => {
      const current = old as Room | undefined;
      return current && current.revision > (incoming as Room).revision ? current : incoming;
    },
  });
  const fresh = me.isFetchedAfterMount && room.isFetchedAfterMount;
  const data = room.data;
  const profile = me.data?.profile;
  const viewer = profile?.id;
  const destination = data?.partyZone;
  const listen = useCallback(
    (wake: () => void) =>
      viewer && destination
        ? listenForPartyChanges(supabase, id, destination, viewer, wake)
        : () => {},
    [id, destination, viewer],
  );
  const retry = () => {
    setFailure('');
    setAttempt((n) => n + 1);
    void me.refetch();
    void room.refetch();
  };
  if (me.isError || room.isError)
    return <State message="This party isn’t available to you." again={retry} />;
  if (!fresh)
    return (
      <main className="center-state" role="status">
        Checking your invitation…
      </main>
    );
  if (!data || !profile || data.status === 'closed')
    return <State message="Open the host’s invitation to join." />;
  const index = data.members.filter((m) => !m.isBot).findIndex((m) => m.id === profile.id);
  if (index < 0) return <State message="This party is for room members." />;
  if (!data.partyZone || data.adultConfirmationRequired)
    return (
      <State
        room={data}
        message={
          data.partyZone
            ? 'Confirm your age at the table first.'
            : 'There’s no party open at this table.'
        }
      />
    );
  if (failure) return <State room={data} message={failure} again={retry} />;
  const zone = data.partyZone;
  function update(next: Room) {
    cache.setQueryData<Room>(key, (old) => (old && old.revision > next.revision ? old : next));
  }
  function arrive(next: Room) {
    // Do not render a cached seat from a previous table visit.
    cache.setQueryData(keys.room(next.id), next);
    window.location.assign(roomPath(next));
  }
  function handleFailure(error: unknown) {
    setControls(false);
    if (error instanceof ApiError && error.status === 409) {
      void room.refetch().then((result) => {
        if (result.data?.partyZone === zone) setFailure('Please rejoin your party.');
      });
    } else {
      setFailure(error instanceof Error ? error.message : 'Check your access to this party.');
      void room.refetch();
    }
  }
  return (
    <>
      <Floor
        key={[id, zone, attempt, profile.id].join('/')}
        zone={zone}
        self={{ id: profile.id, name: profile.name, avatar: profile.avatar, frame: profile.frame }}
        index={index}
        ownerId={data.ownerId}
        locked={Boolean(data.partyLocked)}
        gameName={gameById(data.gameId).name}
        tableStatus={tableSignal(
          data.status,
          data.startsIn,
          data.game?.currentPlayer === profile.id,
        )}
        gameHref={roomPath(data)}
        danceEnabled
        circleAction={(command, circleId, signal) =>
          api.changePartyCircle(id, zone, command, circleId, signal)
        }
        tableActions={{
          href: roomPath,
          visit: (table) => window.location.assign(roomPath(table)),
          open: async (slot, gameId, capacity) =>
            arrive(await api.openPartyTable(id, zone, slot, gameId, capacity)),
          join: async (tableId) => arrive(await api.joinPartyTable(id, zone, tableId)),
          leave: async (tableId) => {
            await api.leave(tableId);
            cache.removeQueries({ queryKey: keys.room(tableId), exact: true });
            void room.refetch();
          },
          close: async (tableId) => {
            await api.closePartyTable(id, zone, tableId);
            cache.removeQueries({ queryKey: keys.room(tableId), exact: true });
            void room.refetch();
          },
        }}
        voice={
          voiceSdkConfigured
            ? {
                join: (signal, circleId) => api.joinPartyVoice(id, zone, true, signal, circleId),
                leave: (voiceId) => api.leavePartyVoice(id, zone, voiceId),
              }
            : undefined
        }
        listenForChange={listen}
        pulse={(body, signal) => api.pulseParty(id, body, signal)}
        onFailure={handleFailure}
        onControls={() => setControls(true)}
        onRevision={(revision) => {
          if (revision > data.revision && !room.isFetching) void room.refetch();
        }}
      />
      {controls ? (
        <Controls
          key={zone + data.ownerId}
          room={data}
          selfId={profile.id}
          zone={zone}
          anonymous={Boolean(me.data?.anonymous)}
          close={() => setControls(false)}
          apply={update}
        />
      ) : null}
    </>
  );
}
