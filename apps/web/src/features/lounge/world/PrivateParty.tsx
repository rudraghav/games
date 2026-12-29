'use client';

import type { PartyProps } from './PartyEntry';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ImagePlus, Lock, Unlock, Share2, QrCode } from 'lucide-react';
import { ApiError, type PartyKeepsake, type Room } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { Button, Modal } from '@games/ui';
import { api, supabase } from '@/lib/session';
import { floorRoomSource, listenForPartyChanges } from './party-updates';
import { voiceSdkConfigured } from './model/livekit-loader';
import { tableSignal } from './model/party-visit';
import { DOORS, theSpace } from './model/party-spaces';
import {
  LOOK_EVERY_MS,
  STAYED_S,
  lookDue,
  theNight,
  worthKeeping,
  type Look,
  type Seen,
} from './model/party-keepsake';
import type { Kept } from './PartyKeepsake';
import { roomPath } from '@/shared/game-paths';
import { useLoungeZones } from '@/shared/lounge-access';
import { destinations, partyPlaces, type Destination } from '@/shared/lounge-path';
import { keys } from '@/shared/query-keys';
import { useRoomChanges } from '@/shared/useRoomChanges';
import { PartyAdmission, type GuestPolicy } from '@/shared/PartyAdmission';
import { PhotoDialog } from '@/shared/PhotoDialog';
import { PhotoField } from '@/shared/PhotoField';
import { AddFriend, FriendRequests } from '@/shared/Friends';
import { useFriends } from '@/shared/use-friends';
import { FriendAsk, InviteFriends } from './PartyFriends';
import { typedUsername, usernameProblem } from '@/shared/username';
import { groupRoomCode, roomJoinPath, roomShortPath } from '@/shared/room-invite';

const Code = dynamic(() => import('qrcode.react').then((m) => m.QRCodeSVG), { ssr: false });
const Floor = dynamic(() => import('./PartyFloor'), {
  ssr: false,
  loading: () => (
    <p className="center-state" role="status">
      Setting out the cushions…
    </p>
  ),
});

const Keepsake = dynamic(() => import('./PartyKeepsake').then((m) => m.PartyKeepsake), {
  ssr: false,
  loading: () => (
    <main className="center-state" role="status">
      Making your picture…
    </main>
  ),
});

const addFriend = (id: string, name: string) => <AddFriend id={id} name={name} />;
const friendAsk = (here: readonly string[]) => <FriendAsk here={here} />;
const addPhoto = (
  <PhotoDialog
    trigger={(open) => (
      <button
        type="button"
        className="icon-button"
        aria-label="Add your photo"
        title="Add your photo"
        aria-haspopup="dialog"
        onClick={open}
      >
        <ImagePlus size={18} />
      </button>
    )}
  />
);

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
  stay,
  setStay,
  playHere,
  invitationChanged,
  guestsMayStart,
  letGuestsStart,
  lastLook,
  takeHome,
}: {
  invitationChanged: boolean;
  /** Whether anyone may start Walk your answer, or only the host. */
  guestsMayStart: boolean;
  letGuestsStart: (allowed: boolean) => Promise<void>;
  /** Read the keepsake while the party still answers. */
  lastLook: () => Promise<boolean>;
  /** Show the keepsake. False when there is nothing worth keeping. */
  takeHome: (ended: boolean) => boolean;
  stay: boolean;
  setStay?: (value: boolean) => void;
  playHere: (id: string) => void;
  room: Room;
  selfId: string;
  zone: Destination;
  anonymous: boolean;
  close: () => void;
  apply: (result: Room) => void;
}) {
  const zones = useLoungeZones(true);
  const friends = useFriends().data;
  const host = room.ownerId === selfId;
  const locked = Boolean(room.partyLocked);
  const [pending, setPending] = useState(false);
  const [depart, setDepart] = useState(false);
  const [target, setTarget] = useState<string>();
  const [username, setUsername] = useState('');
  const [qr, showQr] = useState(false);
  const access = room.partyAccess ?? 'link';
  const [policy, setPolicy] = useState<GuestPolicy>({
    partyAccess: access,
    partyLimit: room.partyLimit ?? 30,
  });
  const selected = room.members.find((m) => m.id === target && !m.isBot && m.id !== selfId);
  const short = new URL(roomShortPath(room.code), window.location.origin).href;
  const changed = policy.partyAccess !== access || policy.partyLimit !== (room.partyLimit ?? 30);
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [confirm, setConfirm] = useState<'rotate' | 'end' | null>(null);
  const [choice, setChoice] = useState<Destination>(zone);
  async function review(operation: () => Promise<Room>, success: string) {
    if (pending) return;
    setPending(true);
    setMessage('');
    try {
      apply(await operation());
      setTarget(undefined);
      setMessage(success);
      setUsername('');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not update the guest list.');
    } finally {
      setPending(false);
    }
  }
  const doors = room.partyDoors ?? [];
  async function change(
    action: 'rotate' | 'end' | 'move' | 'lock' | 'save' | 'doors',
    door?: Destination,
  ) {
    if (pending) return;
    setPending(true);
    setMessage('');
    setLink('');
    showQr(false);
    try {
      if (action === 'end') await lastLook();
      const next =
        action === 'rotate'
          ? await api.rotateInvite(room.id)
          : await api.configureParty(
              room.id,
              action === 'end' ? null : action === 'move' ? choice : zone,
              action === 'lock' ? !locked : locked,
              action === 'save'
                ? policy
                : door
                  ? {
                      doors: doors.includes(door)
                        ? doors.filter((d) => d !== door)
                        : [...doors, door],
                    }
                  : undefined,
            );
      const kept = action === 'end' && takeHome(true);
      setConfirm(null);
      apply(next);
      if (kept) return;
      if (action === 'end' && room.partyHangout) {
        window.location.replace('/');
        return;
      }
      if (action === 'move' || action === 'end') close();
      else
        setMessage(
          door
            ? doors.includes(door)
              ? 'Door closed. Anyone in there comes back to ' + theSpace(zone) + '.'
              : 'Door open to ' + theSpace(door) + '.'
            : action === 'save'
              ? 'Guest settings saved.'
              : action === 'rotate'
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
          text: room.partyHangout
            ? 'Join me for ' + room.name + '.'
            : 'Come hang out and play ' + gameById(room.gameId).name + '.',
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
        <strong className="party-current">
          {room.name} · {room.members.length} of {room.partyLimit ?? 30} people
          {room.members.some((member) => member.isBot) && ' (including bots)'}
        </strong>
        <p>
          {locked
            ? 'The door is locked. Existing members can still return.'
            : access === 'named'
              ? 'Only invited accounts can join this party.'
              : access === 'approval'
                ? 'New visitors need the host’s approval.'
                : 'Anyone with a current invitation or room code can join while there’s space.'}
        </p>
        {host && invitationChanged && access === 'link' && (
          <p role="status">Share the new invitation. The previous link and code have expired.</p>
        )}
        {friends?.requests.length ? <FriendRequests requests={friends.requests} /> : null}
        {friends && !locked && (host || access === 'link') ? (
          <InviteFriends
            roomId={room.id}
            here={room.members.filter((member) => !member.isBot).map((member) => member.id)}
          />
        ) : null}
        {setStay && (
          <div className="party-stay">
            <label>
              <input
                type="checkbox"
                checked={stay}
                onChange={(event) => setStay(event.target.checked)}
                aria-describedby="party-stay-help"
              />
              Play inside the party
            </label>
            <p className="small muted" id="party-stay-help">
              Stay where you are while playing. If voice is on, nearby guests or your circle can
              still hear you when you hold the mic, even outside the game.
            </p>
          </div>
        )}
        <details className="party-guestbook">
          <summary>Your photo</summary>
          <PhotoField />
        </details>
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
                    : room.partyHangout
                      ? 'This closes the gathering and its invitations.'
                      : 'The game room stays available. Party entry restrictions will end.'}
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
                {!!room.partyRequests?.length && (
                  <section className="party-queue">
                    <strong>Waiting to join</strong>
                    {room.partyRequests.map((person) => (
                      <div className="house-control-row" key={person.id}>
                        <strong>{person.name}</strong>
                        <Button
                          variant="secondary"
                          disabled={pending || locked}
                          onClick={() =>
                            void review(
                              () => api.reviewPartyEntry(room.id, person.id, true),
                              'Approved. They can now join.',
                            )
                          }
                        >
                          Admit
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={pending}
                          onClick={() =>
                            void review(
                              () => api.reviewPartyEntry(room.id, person.id, false),
                              'Request declined.',
                            )
                          }
                        >
                          Decline
                        </Button>
                      </div>
                    ))}
                  </section>
                )}
                {!locked && access !== 'named' ? (
                  <div className="house-control-row">
                    <Button disabled={pending} onClick={() => void invite(false)}>
                      <Copy size={16} />
                      Copy invitation
                    </Button>
                    <Button variant="secondary" aria-expanded={qr} onClick={() => showQr(!qr)}>
                      <QrCode size={16} />
                      QR code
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
                {qr && !locked && access !== 'named' && (
                  <div className="party-code">
                    <Code
                      value={short}
                      size={192}
                      level="M"
                      marginSize={4}
                      aria-label="Scan to open this party invitation"
                    />
                    <strong>{groupRoomCode(room.code)}</strong>
                  </div>
                )}
                {!locked && (
                  <details className="party-guestbook" open={access === 'named' || undefined}>
                    <summary>Invite by username</summary>
                    <form
                      className="house-control-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const problem = usernameProblem(username);
                        if (problem) {
                          setMessage(problem);
                          return;
                        }
                        void review(
                          () => api.invite(room.id, username),
                          'Invited @' + username + '.',
                        );
                      }}
                    >
                      <input
                        className="input"
                        aria-label="Friend’s username"
                        placeholder="@username"
                        autoComplete="off"
                        required
                        value={username}
                        onChange={(e) => setUsername(typedUsername(e.target.value))}
                      />
                      <Button variant="secondary" type="submit" disabled={pending}>
                        Invite
                      </Button>
                    </form>
                    {room.pendingInvites.map((person) => (
                      <div className="house-control-row" key={person.username}>
                        <span>@{person.username}</span>
                        <Button
                          variant="ghost"
                          disabled={pending}
                          onClick={() =>
                            void review(
                              () => api.cancelInvite(room.id, person.username),
                              'Invitation cancelled.',
                            )
                          }
                        >
                          Cancel invite
                        </Button>
                      </div>
                    ))}
                  </details>
                )}
                {link && !locked && access !== 'named' ? (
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
                {!anonymous || doors.length ? (
                  <fieldset className="party-door-choice" disabled={pending}>
                    <legend>Rooms joined to this one</legend>
                    <p>
                      Open up to {DOORS}. Friends walk between them, and talk stays in each room.
                    </p>
                    {partyPlaces
                      .filter((place) => place.id !== zone)
                      .map((place) => {
                        const open = doors.includes(place.id);
                        return (
                          <label key={place.id}>
                            <input
                              type="checkbox"
                              checked={open}
                              disabled={
                                !open &&
                                (anonymous ||
                                  doors.length >= DOORS ||
                                  !zones?.some((d) => d.id === place.id && d.mayEnter))
                              }
                              onChange={() => void change('doors', place.id)}
                            />
                            {place.name}
                          </label>
                        );
                      })}
                  </fieldset>
                ) : null}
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
                <details className="party-guestbook">
                  <summary>People in this party ({room.members.length})</summary>
                  {room.members.map((member) => (
                    <div key={member.id} className="house-control-row">
                      <strong>{member.name}</strong>
                      {member.id === selfId ? (
                        <small>Host</small>
                      ) : member.isBot ? (
                        <small>Bot</small>
                      ) : (
                        <Button
                          variant="ghost"
                          disabled={pending}
                          onClick={() => setTarget(member.id)}
                        >
                          Manage
                        </Button>
                      )}
                    </div>
                  ))}
                  {selected && (
                    <div className="party-queue">
                      <p>
                        Remove {selected.name} from this party and their tables? An active game may
                        end. A ban also prevents them returning to this room.
                      </p>
                      <div className="house-control-row">
                        <Button
                          variant="secondary"
                          disabled={pending}
                          onClick={() => setTarget(undefined)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={pending}
                          onClick={() =>
                            void review(() => api.kick(room.id, selected.id), 'Guest removed.')
                          }
                        >
                          Remove
                        </Button>
                        <Button
                          variant="danger"
                          disabled={pending}
                          onClick={() =>
                            void review(() => api.kick(room.id, selected.id, true), 'Guest banned.')
                          }
                        >
                          Ban
                        </Button>
                      </div>
                    </div>
                  )}
                </details>
                <details className="party-guestbook">
                  <summary>Guest settings</summary>
                  <div className="party-stay">
                    <label>
                      <input
                        type="checkbox"
                        checked={guestsMayStart}
                        disabled={pending}
                        onChange={async (event) => {
                          setPending(true);
                          setMessage('');
                          try {
                            await letGuestsStart(event.target.checked);
                          } catch (e) {
                            setMessage(
                              e instanceof Error ? e.message : 'Could not change that. Try again.',
                            );
                          } finally {
                            setPending(false);
                          }
                        }}
                      />
                      Guests can start Walk your answer
                    </label>
                  </div>
                  <PartyAdmission value={policy} onChange={setPolicy} disabled={pending} />
                  {policy.partyAccess !== access && (
                    <p className="small muted">
                      Changing entry rules clears pending invitations and requests. Current members
                      stay.
                      {policy.partyAccess === 'link' && ' You’ll need to share a new link or code.'}
                    </p>
                  )}
                  {changed && (
                    <Button disabled={pending} onClick={() => void change('save')}>
                      Save guest settings
                    </Button>
                  )}
                </details>
                <Button variant="ghost" disabled={pending} onClick={() => setConfirm('end')}>
                  End party
                </Button>
              </>
            )}
          </>
        ) : (
          <>
            <p>Only the host can change spaces or control the door.</p>
            {depart ? (
              <div className="party-queue">
                <p>
                  Give up your place and any game seats? You may need another invitation to come
                  back.
                </p>
                <div className="house-control-row">
                  <Button variant="secondary" disabled={pending} onClick={() => setDepart(false)}>
                    Stay
                  </Button>
                  <Button
                    variant="danger"
                    pending={pending}
                    onClick={async () => {
                      setPending(true);
                      try {
                        await lastLook();
                        await api.leave(room.id);
                        if (!takeHome(false)) window.location.replace('/');
                      } catch (e) {
                        setMessage(e instanceof Error ? e.message : 'Could not leave this party.');
                        setPending(false);
                      }
                    }}
                  >
                    Yes, leave party
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="secondary" onClick={() => setDepart(true)}>
                Leave party
              </Button>
            )}
          </>
        )}
        {message ? <p role="status">{message}</p> : null}
        {!room.partyHangout && setStay && (
          <Link
            className="button button--secondary button--md"
            href={roomPath(room)}
            onNavigate={
              stay
                ? (event) => {
                    event.preventDefault();
                    playHere(room.id);
                  }
                : undefined
            }
          >
            Open main table
          </Link>
        )}
        <Link className="button button--ghost button--md" href="/">
          Back to Games
        </Link>
      </div>
    </Modal>
  );
}

const roomInAddress = () => {
  const room = new URLSearchParams(window.location.search).get('room');
  return destinations.find((id) => id === room) ?? null;
};
function rememberRoom(space: Destination | null) {
  const url = new URL(window.location.href);
  if (space) url.searchParams.set('room', space);
  else url.searchParams.delete('room');
  window.history.replaceState(window.history.state, '', url);
}

/** Fetch fresh member access before mounting a map, even on a return with a warm room cache. */
export function PrivateParty({ id, renderGame }: PartyProps) {
  // Which of the party's linked spaces you are in. The address remembers it for a reload.
  const [space, setSpace] = useState<Destination | null>(roomInAddress);
  const [cameBy, setCameBy] = useState<'door'>();
  const entered = useRef<string | null>(null);
  const [stay, setStay] = useState(false);
  const [playing, setPlaying] = useState<string>();
  const cache = useQueryClient();
  const [controls, setControls] = useState(false);
  const [invitationChanged, setInvitationChanged] = useState(false);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [guestsMayStart, setGuestsMayStart] = useState(false);
  /** The evening, ready before it ends: once the host ends a party it answers nobody. */
  const seen = useRef<Seen | null>(null);
  const keepsake = useRef<PartyKeepsake | null>(null);
  const [kept, setKept] = useState<Kept | null>(null);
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
  // Someone here may ask to be friends while you talk.
  useFriends({ enabled: Boolean(me.data?.profile), every: 10_000 });
  const fresh = me.isFetchedAfterMount && room.isFetchedAfterMount;
  const data = room.data;
  const profile = me.data?.profile;
  const viewer = profile?.id;
  const destination = data?.partyZone;
  const onRevision = useRoomChanges(
    id,
    fresh && !me.isError && !room.isError && !failure && !kept && data?.id === id
      ? floorRoomSource(data, viewer, playing)
      : null,
  );
  const listen = useCallback(
    (wake: () => void) =>
      viewer && destination
        ? listenForPartyChanges(supabase, id, destination, viewer, wake)
        : () => {},
    [id, destination, viewer],
  );
  const lastLook = useCallback(async () => {
    try {
      keepsake.current = await api.partyKeepsake(id);
      return true;
    } catch {
      // The look before this one still stands.
      return false;
    }
  }, [id]);
  useEffect(() => {
    if (!viewer || !destination) return;
    let last: Look | null = null;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const due = lookDue(last, seen.current, performance.now());
      if (due && (await lastLook())) last = due;
    }, LOOK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [viewer, destination, lastLook]);
  function takeHome(ended: boolean) {
    const night = keepsake.current;
    if (!profile || !night || !worthKeeping(night)) return false;
    const clock = Date.now();
    if (!ended && clock / 1000 - night.arrivedAt < STAYED_S) return false;
    setControls(false);
    setKept({
      night: theNight(night, profile, seen.current, performance.now(), clock),
      at: clock,
      ended,
      next:
        ended && data && !data.partyHangout
          ? { href: roomPath(data), label: 'Go to game' }
          : undefined,
    });
    return true;
  }
  // The room stopped answering. Only the end of the party leaves you something to keep.
  const lost =
    !kept &&
    (room.isError ||
      Boolean(failure) ||
      Boolean(fresh && data && (data.status === 'closed' || !data.partyZone)));
  const findOut = useEffectEvent(async () => {
    if (!seen.current || !keepsake.current) return;
    try {
      await api.partyKeepsake(id);
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 410) takeHome(true);
    }
  });
  useEffect(() => {
    if (lost) void findOut();
  }, [lost]);
  const retry = () => {
    setPlaying(undefined);
    setFailure('');
    setAttempt((n) => n + 1);
    void me.refetch();
    void room.refetch();
  };
  if (kept) return <Keepsake kept={kept} />;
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
  const main = data.partyZone;
  const doors = data.partyDoors ?? [];
  // A closed door leads back to the main space.
  const zone = space && doors.includes(space) ? space : main;
  const visitKey = [id, zone, attempt, profile.id].join('/');
  function goThrough(next: Destination) {
    setSpace(next === main ? null : next);
    setCameBy('door');
    rememberRoom(next === main ? null : next);
    window.scrollTo(0, 0);
  }
  function update(next: Room) {
    if (next.partyAccess === 'link' && data?.partyAccess !== 'link') setInvitationChanged(true);
    cache.setQueryData<Room>(key, (old) => (old && old.revision > next.revision ? old : next));
  }
  function playHere(table: string) {
    setControls(false);
    setPlaying(table);
    window.scrollTo(0, 0);
  }
  function back() {
    setPlaying(undefined);
    window.scrollTo(0, 0);
    if (!room.isFetching) void room.refetch();
  }
  function visit(next: Pick<Room, 'id' | 'gameId'>) {
    if (stay && renderGame) playHere(next.id);
    else window.location.assign(roomPath(next));
  }
  function arrive(next: Room) {
    // Do not render a cached seat from a previous table visit.
    cache.setQueryData(keys.room(next.id), next);
    visit(next);
  }
  function handleFailure(error: unknown) {
    setControls(false);
    if (error instanceof ApiError && error.status === 409) {
      void room.refetch().then((result) => {
        const now = result.data;
        if (now?.partyZone === zone || (now?.partyDoors ?? []).includes(zone))
          setFailure('Please rejoin your party.');
        else rememberRoom(null);
      });
    } else {
      setFailure(error instanceof Error ? error.message : 'Check your access to this party.');
      void room.refetch();
    }
  }
  return (
    <>
      <Floor
        key={visitKey}
        zone={zone}
        onDoor={goThrough}
        cameBy={space && space !== main && zone === main ? 'closed' : cameBy}
        self={{
          id: profile.id,
          name: profile.name,
          avatar: profile.avatar,
          frame: profile.frame,
          photo: profile.photo,
        }}
        addPhoto={addPhoto}
        index={index}
        ownerId={data.ownerId}
        locked={Boolean(data.partyLocked)}
        hangout={!!data.partyHangout}
        partyLimit={data.partyLimit}
        partyName={data.name}
        waitingGuests={data.ownerId === profile.id ? data.partyRequests?.length : undefined}
        doorLabel={
          data.partyAccess === 'approval'
            ? 'Ask to join'
            : data.partyAccess === 'named'
              ? 'Named guests'
              : 'Invite only'
        }
        gameName={data.partyHangout ? data.name : gameById(data.gameId).name}
        tableStatus={tableSignal(
          data.status,
          data.startsIn,
          data.game?.currentPlayer === profile.id,
        )}
        gameHref={roomPath(data)}
        playHere={stay && renderGame ? playHere : undefined}
        backToFloor={playing ? back : undefined}
        mainId={id}
        danceEnabled
        circleAction={(command, circleId, signal) =>
          api.changePartyCircle(id, zone, command, circleId, signal)
        }
        tableActions={{
          href: roomPath,
          visit,
          open: async (slot, gameId, capacity) =>
            arrive(await api.openPartyTable(id, main, slot, gameId, capacity)),
          join: async (tableId) => arrive(await api.joinPartyTable(id, main, tableId)),
          leave: async (tableId) => {
            await api.leave(tableId);
            cache.removeQueries({ queryKey: keys.room(tableId), exact: true });
            void room.refetch();
          },
          close: async (tableId) => {
            await api.closePartyTable(id, main, tableId);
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
        music={{
          choose: (record) => api.choosePartyRecord(id, zone, record),
          speaker: async (position) => (await import('./party-speaker')).createSpeaker(position),
        }}
        houseTable={(table, command) => api.playHouseTable(id, table, command)}
        teamRun={
          voiceSdkConfigured
            ? {
                ask: (command) => api.partyRun(id, zone, command),
                connect: async (pass) => (await import('./model/run-link')).connectRun(pass),
              }
            : undefined
        }
        question={(command) => api.partyQuestion(id, zone, command)}
        listenForChange={listen}
        pulse={async (body, signal) => {
          // Say which room you are in once per visit. The newest tab wins.
          if (doors.length && entered.current !== visitKey) {
            await api.enterPartySpace(id, zone, body, signal);
            entered.current = visitKey;
          }
          const party = await api.pulseParty(id, body, signal);
          seen.current = { party, at: performance.now() };
          setGuestsMayStart(party.question?.guestsMayStart ?? false);
          return party;
        }}
        onFailure={handleFailure}
        onControls={() => {
          setInvitationChanged(false);
          setControls(true);
        }}
        onRevision={onRevision}
        friend={addFriend}
        asking={friendAsk}
      />
      {playing && renderGame?.(playing, back)}
      {controls ? (
        <Controls
          key={[main, data.ownerId, data.partyAccess, data.partyLimit].join('/')}
          room={data}
          selfId={profile.id}
          zone={main}
          anonymous={Boolean(me.data?.anonymous)}
          close={() => setControls(false)}
          apply={update}
          stay={stay}
          setStay={renderGame && !playing ? setStay : undefined}
          playHere={playHere}
          invitationChanged={invitationChanged}
          guestsMayStart={guestsMayStart}
          letGuestsStart={async (allowed) => {
            const next = await api.partyQuestion(id, main, {
              action: allowed ? 'allow' : 'disallow',
            });
            setGuestsMayStart(next.guestsMayStart);
          }}
          lastLook={lastLook}
          takeHome={takeHome}
        />
      ) : null}
    </>
  );
}
