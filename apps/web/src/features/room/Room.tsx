'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  WifiOff,
  RefreshCw,
  Settings2,
  Link2,
  Flag,
  LogOut,
  History,
  Sofa,
  Eye,
  Volume2,
  X,
} from 'lucide-react';
import { Button, StandardDeckProvider, Wordmark, TurnNotice } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import { cardBackIds } from '@games/api-client';
import { api } from '@/lib/session';
import { tableRegistry } from '@/games/registry';
import { tableCardBack, tableDeck, tableTheme } from '@/games/table-themes';
import { optimizeCardArt } from '@/shared/card-art';
import { turnState } from '@/games/shared/turn-state';
import { useRoomSounds } from './room-sounds';
import { setSounds } from '@/shared/sound';
import { useRoom } from './useRoom';
import { roomAccessLost } from './room-snapshot';
import { Chat } from './Chat';
import { RoomActivity } from './RoomActivity';
import { ActionToasts } from './ActionToasts';
import { RailCheers } from './RailCheers';
import { Lobby } from './Lobby';
import { RoomResults } from './RoomResults';
import { ResultsProgress } from './ResultsProgress';
import { TurnCoach } from '@/shared/tutorial/TurnCoach';
import { GameRulebook } from '@/shared/tutorial/RulesIllustrations';
import { setGuideEnabled, useGuideEnabled } from '@/shared/tutorial/guide-preference';
import { describeMove, latestMove } from './move-description';
import { useMediaQuery } from '@/shared/use-media-query';
import { forgetRoomMembership } from '@/shared/player-query';
import { gamePath, roomPath, screenPath } from '@/shared/game-paths';
import { AdultsOnlyGate } from './AdultsOnlyGate';
import { InvitePanel } from './InvitePanel';
import {
  ConnectionChip,
  RoomTools,
  RoomToolsButton,
  type ConnectionStatus,
  type RoomTool,
} from './RoomTools';
import {
  closedTools,
  isShowing,
  readTools,
  writeTools,
  type RoomToolId,
  type RoomToolsState,
} from './room-tools-state';
import { usePinnedDock } from './pinned-dock';
// Load party setup only for eligible rooms. Keep the 3D scene on the party route.
const RoomParty = dynamic(() => import('./RoomParty'));
// Only a host who opens configuration needs the game setup form.
const RoomDialog = dynamic(() => import('@/shared/RoomDialog').then((module) => module.RoomDialog));
// The host’s people tools load with the Options panel.
const RoomPeople = dynamic(() => import('./RoomPeople').then((module) => module.RoomPeople));
// Only someone who joined mid-match sees this card, so it loads only for them.
const LateArrival = dynamic(() => import('./LateArrival').then((module) => module.LateArrival));
const SoundOffer = dynamic(() => import('@/shared/SoundOffer').then((module) => module.SoundOffer));
// A late arrival's "Watch now" draws the big screen's public table; loaded only when opened.
const WatchInline = dynamic(() =>
  import('./screen/WatchInline').then((module) => module.WatchInline),
);
import { LOUNGE_PATH, listingControl, loungeAccess, useLoungeZones } from '@/shared/lounge-access';
import { partyPath } from '@/shared/lounge-path';
import './room-rules.css';

/** The shortest time a failed-move note stays up once the table has moved on. */
const ERROR_READ_MS = 6000;

/**
 * These pages state their own progress and end on their own result (a tarot reading, an
 * organiser's draw): no turn notice, no results banner and no game sounds.
 */
const ownsItsStatus = (family: string) => family === 'tarot' || family === 'organiser';

export function RoomScreen({
  id,
  tutorialMatchId,
  insideParty,
}: {
  id: string;
  tutorialMatchId?: string;
  insideParty?: { id: string; back: () => void };
}) {
  const cache = useQueryClient();
  const { room: query, me, live, connection, mutation, move, botError, retryBots } = useRoom(id);
  // Wide screens keep the room's tools on a right-hand toolbar; narrower ones use a sheet.
  const desktop = useMediaQuery('(min-width: 1100px)');
  const [tools, setTools] = useState<RoomToolsState>(closedTools);
  const [configuring, setConfiguring] = useState(false);
  // On phones the header button can show the toolbar alone, before a tool is chosen.
  const [sheetTools, setSheetTools] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);
  // A late arrival chose "Watch now" (C9).
  const [watchingLate, setWatchingLate] = useState(false);
  // Elements in state, so pinning starts whenever the table frame mounts.
  const [pageElement, setPageElement] = useState<HTMLDivElement | null>(null);
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);
  // The phone sheet (or its peek bar) keeps this much of the bottom edge.
  const sheetSpace = useCallback(() => {
    const sheet = document.querySelector('.room-tools[data-layout="sheet"]');
    const box = sheet?.getBoundingClientRect();
    return box && box.height ? Math.max(0, window.innerHeight - box.top) : 0;
  }, []);
  usePinnedDock(
    frameElement,
    pageElement,
    query.data?.status === 'playing' && Boolean(query.data?.game),
    sheetSpace,
  );
  const router = useRouter();
  const pathname = usePathname();
  const room = query.data;
  // Only an authorized room projection can provide a party return path.
  const parentPartyHref = room?.parentPartyId ? partyPath(room.parentPartyId) : undefined;
  const returnToParty = insideParty
    ? (event: { preventDefault(): void }) => {
        event.preventDefault();
        insideParty.back();
      }
    : undefined;
  const selfId = me.data?.profile?.id || '';
  // The lounge's entry point and listing appear only once the server's flag admits you.
  const zones = useLoungeZones(Boolean(selfId));
  const loungeOpen = Boolean(zones?.some((zone) => zone.mayEnter));
  const guidePreference = useGuideEnabled(room?.matchId, selfId);
  // Others' messages since the chat last showed; nothing counts as unread on arrival.
  const latestMessage = room?.messages.at(-1)?.createdAt ?? 0;
  const [chatSeenAt, setChatSeenAt] = useState<number | null>(null);
  const chatShowing = isShowing(tools, 'chat');
  // Adjusted while rendering (no effect): the first read and an open chat mark all seen.
  if (room && (chatSeenAt === null || (chatShowing && chatSeenAt !== latestMessage)))
    setChatSeenAt(latestMessage);
  const unreadChat =
    room && chatSeenAt !== null && !chatShowing
      ? room.messages.filter(
          (message) => message.userId !== selfId && message.createdAt > chatSeenAt,
        ).length
      : 0;
  // Each tab remembers which tool was open, folded or widened for this room.
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    if (restoredFor.current === id) return;
    restoredFor.current = id;
    setTools(readTools(id, ['rules', 'chat', 'activity', 'invite', 'options']));
  }, [id]);
  const updateTools = useCallback(
    (next: RoomToolsState) => {
      setTools(next);
      writeTools(id, next);
    },
    [id],
  );
  // Which of the 18+ gate's two buttons is waiting on the server.
  const [gateAction, setGateAction] = useState<'confirm' | 'leave' | null>(null);
  useEffect(() => {
    // A slug is navigation context, never permission or authority over the game.
    // Resolve legacy and stale links only from a successful member-only read.
    if (!room || !selfId || query.isError || me.isError) return;
    if (
      insideParty &&
      pathname === partyPath(insideParty.id) &&
      (room.parentPartyId === insideParty.id || (room.id === insideParty.id && room.partyZone))
    )
      return;
    const canonical = room.partyHangout && room.partyZone ? partyPath(room.id) : roomPath(room);
    if (pathname === canonical) return;
    // After a change of game the table is already the right page with a stale slug.
    // Correct the address in place: a navigation would remount the room and drop an
    // open dialog or a move the player has not sent yet.
    const table = /^\/games\/[^/]+\/rooms\/[^/]+$/;
    if (table.test(pathname) && table.test(canonical))
      window.history.replaceState(null, '', canonical + window.location.search);
    else router.replace(canonical, { scroll: false });
  }, [room, selfId, query.isError, me.isError, pathname, router, insideParty]);
  // A failed move stays readable until the table moves on after it, never for the
  // whole match. A stale move first refreshes the table, so the note belongs to
  // the version shown once that refresh settles, not to the one it was sent from.
  // It also stays up long enough to read when bots keep the table moving.
  const errorVersion = useRef<number | null | undefined>(undefined);
  const errorShownAt = useRef(0);
  const matchVersion = room?.matchVersion ?? null;
  const refreshing = query.isFetching;
  useEffect(() => {
    if (!mutation.error) {
      errorVersion.current = undefined;
      return;
    }
    if (refreshing) return;
    if (errorVersion.current === undefined) {
      errorVersion.current = matchVersion;
      errorShownAt.current = Date.now();
      return;
    }
    if (matchVersion === errorVersion.current) return;
    const timer = window.setTimeout(
      () => mutation.reset(),
      Math.max(0, errorShownAt.current + ERROR_READ_MS - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [mutation, matchVersion, refreshing]);
  // A rematch starts while players are scrolled down at the results; bring the
  // new match's turn banner back into view instead of leaving them mid-page.
  const matchId = room?.game?.id ?? null;
  const shownMatch = useRef(matchId);
  useEffect(() => {
    if (shownMatch.current && matchId && matchId !== shownMatch.current)
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    shownMatch.current = matchId;
  }, [matchId]);
  // Game sounds for this room's moments, and their one-time offer after a first game.
  const sounds = useRoomSounds(
    room,
    selfId,
    Boolean(room && ownsItsStatus(gameById(room.gameId).family)),
  );
  if (room?.partyHangout && room.partyZone && !query.isError && !me.isError)
    return (
      <main className="center-state" role="status">
        Opening your party…
      </main>
    );
  // A stale side-table snapshot must not show a hand after a switch, removal or closure.
  // A temporary network error can still use the offline table.
  if (parentPartyHref && (room?.status === 'closed' || roomAccessLost(query.error))) {
    return (
      <main className="center-state">
        <h1 className="heading-md">This table is no longer available.</h1>
        {room?.status !== 'closed' ? (
          <p className="muted">
            If you still have a seat, open the table in the party to leave it.
          </p>
        ) : null}
        <Link
          href={parentPartyHref}
          onNavigate={returnToParty}
          className="button button--secondary button--md"
        >
          Go to party
        </Link>
      </main>
    );
  }
  const playerUnavailable = room && me.isSuccess && !selfId;
  const entryError = query.error || me.error;
  if (!room || !selfId)
    return (
      <main className="center-state">
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="heading-md">
          {entryError
            ? 'Reconnect to your game'
            : playerUnavailable
              ? 'Player details unavailable'
              : 'Loading game…'}
        </h1>
        <p className="muted">
          {entryError?.message ||
            (playerUnavailable
              ? 'Try again to confirm your place at the table.'
              : 'Connecting to your game.')}
        </p>
        {entryError || playerUnavailable ? (
          <Button
            variant="secondary"
            pending={query.isFetching || me.isFetching}
            onClick={() => void Promise.all([query.refetch(), me.refetch()])}
          >
            Try again
          </Button>
        ) : null}
        <Link href="/" className="button button--secondary button--md">
          Back to the lounge
        </Link>
      </main>
    );
  const game = gameById(room.gameId);
  // The server holds an 18+ edition back until this viewer confirms; its flag
  // decides, and the confirmed snapshot it returns replaces the redacted room.
  if (room.adultConfirmationRequired)
    return (
      <AdultsOnlyGate
        gameName={game.name}
        confirming={mutation.isPending && gateAction === 'confirm'}
        leaving={mutation.isPending && gateAction === 'leave'}
        error={gateAction && mutation.error ? mutation.error.message : null}
        onContinue={() => {
          setGateAction('confirm');
          mutation.mutate(() => api.confirmAdult(id));
        }}
        onLeave={() => {
          setGateAction('leave');
          mutation.mutate(() => api.leave(id), {
            onSuccess: async () => {
              await forgetRoomMembership(cache, id);
              if (parentPartyHref && insideParty) insideParty.back();
              else if (parentPartyHref) router.replace(parentPartyHref);
              else router.push('/');
            },
          });
        }}
      />
    );
  const solo = game.maxPlayers === 1;
  const reading = game.id === 'tarot';
  // One organiser sets up a draw for people who never join the room.
  const organising = game.family === 'organiser';
  const ownsStatus = ownsItsStatus(game.family);
  const optionsLabel = reading
    ? 'Reading options'
    : organising
      ? 'Event options'
      : solo
        ? 'Table options'
        : 'Room options';
  const host = room.ownerId === selfId;
  const guideAvailable = Boolean(
    room.game &&
    room.matchId &&
    host &&
    (solo || room.members.every((member) => member.id === selfId || member.isBot)),
  );
  const guided = guideAvailable && (guidePreference ?? tutorialMatchId === room.matchId);
  const tutorialControlAvailable = guideAvailable && (room.status === 'playing' || guided);
  const rulesLabel = tutorialControlAvailable ? 'Rules & tutorial' : 'Game rules';
  const enableGuide = (enable: boolean) => {
    if (!room.matchId) return;
    setGuideEnabled(room.matchId, selfId, enable);
    // Keep the choice across reload even when the browser restricts local storage.
    const url = new URL(window.location.href);
    if (enable) url.searchParams.set('tutorial', room.matchId);
    else url.searchParams.delete('tutorial');
    window.history.replaceState(null, '', url);
  };
  const openTool = (tool: RoomToolId) => updateTools({ ...tools, panel: tool, minimised: false });
  const self = room.members.find((member) => member.id === selfId);
  // The viewer's own card back. It restyles face-down cards on this screen only;
  // an id this build cannot draw leaves the table's back in place: the theme's own
  // (the salon's Persian back) or the standard one.
  const wornBack = me.data?.profile?.cardBack;
  const cardBack = tableCardBack(
    room.gameId,
    (cardBackIds as readonly string[]).includes(wornBack ?? '') ? wornBack : undefined,
  );
  const theme = tableTheme(room.gameId);
  const Table = tableRegistry[room.gameId];
  const turn = room.game ? turnState(room.game, room, selfId) : null;
  // Offline, the saved table stays readable but stops looking or acting live.
  const offline = connection === 'offline';
  // Move panels can portal outside the inert table frame. Give every table the
  // same local pause without changing the cached server snapshot or pretending
  // that a move is saving. Reconnecting restores the existing draft choices.
  const tableRoom = offline ? { ...room, paused: true } : room;
  // At the end of a match the result and the rematch come first; the final
  // table stays below for review. Tarot's reading is itself the result.
  const resultsFirst = room.status === 'finished' && Boolean(room.game) && !ownsStatus;
  const operate = (operation: () => ReturnType<typeof api.room>) => mutation.mutate(operation);
  const chat = (
    <Chat
      room={room}
      selfId={selfId}
      pending={mutation.isPending}
      showHeading={false}
      send={async (body, kind) => {
        await mutation.mutateAsync(() => api.chat(id, body, kind));
      }}
    />
  );
  // The room stays private through rematches and game changes. If access changes,
  // a host can still end the party and reopen the door from room options.
  const partyOpen = Boolean(
    room.partyZone && zones?.some((zone) => zone.id === room.partyZone && zone.mayEnter),
  );
  const party = (options: boolean) =>
    !solo &&
    !room.listed &&
    room.status !== 'closed' &&
    (parentPartyHref || (host ? loungeOpen || Boolean(room.partyZone) : !options && partyOpen)) ? (
      <RoomParty
        returnToParty={returnToParty}
        room={room}
        host={host}
        anonymous={me.data?.anonymous ?? true}
        zones={zones ?? []}
        options={options}
        disabled={offline || query.isError || mutation.isPending || room.startsIn !== null}
        configure={(zone, locked, policy) =>
          mutation.mutateAsync(() => api.configureParty(id, zone, locked, policy))
        }
      />
    ) : null;
  const lobby = solo ? (
    <section className="center-state">
      <h2 className="heading-md">{reading ? 'Your next spread' : game.name}</h2>
      <Button
        pending={mutation.isPending}
        onClick={() =>
          operate(async () => {
            await api.ready(id, true);
            return api.start(id);
          })
        }
      >
        {reading
          ? 'Start reading'
          : organising
            ? 'Start organising'
            : room.status === 'finished'
              ? 'Play again'
              : 'Start game'}
      </Button>
    </section>
  ) : (
    <Lobby
      room={room}
      selfId={selfId}
      party={party(false)}
      ready={() => operate(() => api.ready(id, !self?.ready))}
      // Start runs everyone's shared 3-2-1 first; at zero this page starts the match.
      start={() => operate(() => api.countdown(id))}
      cancelStart={() => operate(() => api.countdown(id, true))}
      countdownDone={() =>
        operate(async () => {
          try {
            return await api.start(id);
          } catch (error) {
            // Something changed at the last moment: end the countdown so the lobby explains.
            await api.countdown(id, true).catch(() => undefined);
            throw error;
          }
        })
      }
      configure={() => setConfiguring(true)}
      pending={mutation.isPending}
      addBots={(count) => operate(() => api.addBots(id, count))}
      removeBot={(botId) => operate(() => api.kick(id, botId))}
      updateBot={(botId, change) => operate(() => api.updateBot(id, botId, change))}
    />
  );
  const status: ConnectionStatus = {
    state:
      connection === 'offline' || connection === 'reconnecting'
        ? connection
        : live
          ? 'live'
          : 'connected',
    title:
      connection === 'offline'
        ? 'No network connection'
        : connection === 'reconnecting'
          ? 'Trying to reach the table'
          : live
            ? 'Live updates connected'
            : 'Checking the table regularly',
    short:
      connection === 'offline'
        ? 'Offline'
        : connection === 'reconnecting'
          ? 'Retrying'
          : live
            ? 'Live'
            : 'Online',
    label:
      connection === 'offline'
        ? 'Offline'
        : connection === 'reconnecting'
          ? 'Reconnecting'
          : live
            ? 'Live'
            : 'Connected',
  };
  // The lobby already shows the invite ticket; the toolbar offers it once play starts.
  const inviteInLobby = room.status !== 'playing';
  const leavingSeat = Boolean(
    parentPartyHref && room.status === 'playing' && self?.seated && room.matchId,
  );
  const confirmingLeave = leavingSeat && confirmLeave === room.matchId;
  const listing = listingControl({
    host,
    anonymous: me.data?.anonymous ?? true,
    loungeOpen,
    solo,
    closed: room.status === 'closed',
    listed: room.listed,
  });
  const options = (
    <div className="menu-actions">
      {solo ? (
        <Link href="/profile" className="button button--secondary button--md">
          <History size={17} />
          {reading ? 'Saved readings' : 'Past games'}
        </Link>
      ) : null}
      {parentPartyHref ? party(true) : null}
      {!solo && host ? (
        <section className="room-options-group" aria-label="Host controls">
          <Button
            variant="secondary"
            disabled={room.status === 'playing' || mutation.isPending}
            onClick={() => setConfiguring(true)}
          >
            <Settings2 size={17} aria-hidden="true" />
            Change game
          </Button>
          {!parentPartyHref ? (
            <Button
              variant="secondary"
              pending={mutation.isPending}
              onClick={() => operate(() => api.rotateInvite(id))}
            >
              <Link2 size={17} aria-hidden="true" />
              Replace invite link and code
            </Button>
          ) : null}
          {room.status === 'playing' ? (
            <>
              <Button
                variant="danger"
                pending={mutation.isPending}
                aria-describedby={confirmAbandon ? 'end-match-confirmation' : undefined}
                onClick={() => {
                  if (confirmAbandon) {
                    operate(() => api.abandon(id));
                    updateTools({ ...tools, minimised: true });
                    setConfirmAbandon(false);
                  } else setConfirmAbandon(true);
                }}
              >
                <Flag size={17} aria-hidden="true" />
                {confirmAbandon ? 'Yes, end this match' : 'End this match'}
              </Button>
              {confirmAbandon ? (
                <p className="small muted" id="end-match-confirmation">
                  This returns everyone to the lobby. The current match won’t be scored.
                </p>
              ) : null}
            </>
          ) : null}
          {!parentPartyHref ? party(true) : null}
          {listing.shown && !room.partyZone && !parentPartyHref ? (
            <>
              <Button
                variant="secondary"
                role="switch"
                aria-checked={room.listed}
                aria-describedby={listing.reason ? 'room-listing-reason' : 'room-listing-note'}
                disabled={!listing.enabled || mutation.isPending}
                className="room-listing-switch"
                onClick={() =>
                  operate(async () => {
                    await (await loungeAccess()).setListing(id, !room.listed);
                    return api.room(id);
                  })
                }
              >
                <Sofa size={17} aria-hidden="true" />
                List this room in the lounge
                <span aria-hidden="true">{room.listed ? 'On' : 'Off'}</span>
              </Button>
              {listing.reason ? (
                <p className="small muted" id="room-listing-reason">
                  {listing.reason}
                </p>
              ) : (
                <p className="small muted" id="room-listing-note">
                  {room.listed
                    ? 'People in the lounge can join this table. Turn listing off to host a private party.'
                    : 'Private: only people with the code or a link can find it.'}
                </p>
              )}
              {room.listed ? (
                <>
                  <Button
                    variant="secondary"
                    role="switch"
                    aria-checked={!room.watchingOff}
                    aria-describedby="room-watching-note"
                    disabled={!listing.enabled || mutation.isPending}
                    className="room-listing-switch"
                    onClick={() =>
                      operate(async () => {
                        await (await loungeAccess()).setWatching(id, room.watchingOff);
                        return api.room(id);
                      })
                    }
                  >
                    <Eye size={17} aria-hidden="true" />
                    Allow watching
                    <span aria-hidden="true">{room.watchingOff ? 'Off' : 'On'}</span>
                  </Button>
                  <p className="small muted" id="room-watching-note">
                    {room.watchingOff
                      ? 'Nobody in the lounge can watch this table.'
                      : 'People in the lounge can watch the table everyone sees, never anyone’s cards.'}
                  </p>
                </>
              ) : null}
            </>
          ) : null}
          <RoomPeople
            room={room}
            selfId={selfId}
            pending={mutation.isPending}
            onRemove={(userId, ban) => mutation.mutateAsync(() => api.kick(id, userId, ban))}
          />
        </section>
      ) : !solo ? (
        <Button
          variant="secondary"
          pending={mutation.isPending}
          onClick={() => operate(() => api.claim(id))}
        >
          Claim hosting if the host is away
        </Button>
      ) : null}
      <Button
        variant="secondary"
        role="switch"
        aria-checked={sounds.on}
        className="room-sound-switch"
        onClick={() => setSounds(!sounds.on)}
      >
        <Volume2 size={17} aria-hidden="true" />
        Game sounds
        <span aria-hidden="true">{sounds.on ? 'On' : 'Off'}</span>
      </Button>
      {solo ? (
        <Link href={gamePath(room.gameId)} className="button button--ghost button--md">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to {game.name === 'Pop Tarot' ? 'Tarot' : game.name}
        </Link>
      ) : (
        <>
          <Button
            variant={confirmingLeave ? 'danger' : 'ghost'}
            pending={mutation.isPending}
            aria-describedby={confirmingLeave ? 'leave-seat-note' : undefined}
            onClick={() => {
              if (leavingSeat && !confirmingLeave) {
                setConfirmLeave(room.matchId);
                return;
              }
              setConfirmLeave(null);
              mutation.mutate(() => api.leave(id), {
                onSuccess: async () => {
                  await forgetRoomMembership(cache, id);
                  if (parentPartyHref && insideParty) insideParty.back();
                  else if (parentPartyHref) router.replace(parentPartyHref);
                  else router.push('/');
                },
              });
            }}
          >
            <LogOut size={17} aria-hidden="true" />
            {confirmingLeave
              ? 'Yes, leave this table'
              : parentPartyHref
                ? 'Leave this table'
                : 'Leave room'}
          </Button>
          {confirmingLeave ? (
            <>
              <p id="leave-seat-note" className="small muted">
                A bot takes your seat if possible. Otherwise this round ends. You stay in the party.
              </p>
              <Button variant="ghost" onClick={() => setConfirmLeave(null)}>
                Keep my seat
              </Button>
            </>
          ) : null}
        </>
      )}
    </div>
  );
  const roomTools: RoomTool[] = [
    {
      id: 'rules',
      label: rulesLabel,
      short: 'Rules',
      title: `How to play ${game.name}`,
      buttonId: 'room-rulebook-button',
      className: 'room-rulebook-button',
      content: (
        <GameRulebook
          game={game}
          tutorialControl={
            tutorialControlAvailable && (
              <Button
                variant="secondary"
                role="switch"
                aria-label="Step-by-step tutorial"
                aria-checked={guided}
                className="room-tutorial-switch"
                onClick={() => enableGuide(!guided)}
              >
                Step-by-step tutorial
                <span aria-hidden="true">{guided ? 'On' : 'Off'}</span>
              </Button>
            )
          }
        />
      ),
    },
    ...(!solo
      ? ([
          {
            id: 'chat',
            label: 'Open chat',
            openLabel: 'Close chat',
            short: 'Chat',
            title: 'Chat',
            className: 'room-chat-button',
            unread: unreadChat,
            content: chat,
          },
          {
            id: 'activity',
            label: 'Open game activity',
            openLabel: 'Close game activity',
            short: 'Activity',
            title: 'Game activity',
            content: <RoomActivity key={room.matchId} room={room} showHeading={false} />,
          },
          ...(!inviteInLobby && !parentPartyHref
            ? ([
                {
                  id: 'invite',
                  label: 'Invite friends',
                  short: 'Invite',
                  title: 'Invite friends',
                  content: (
                    <InvitePanel
                      room={room}
                      host={host}
                      openSeats={
                        room.capacity - room.members.filter((member) => member.seated).length
                      }
                      showHeading={false}
                    />
                  ),
                },
              ] as RoomTool[])
            : []),
        ] as RoomTool[])
      : []),
    {
      id: 'options',
      label: optionsLabel,
      short: 'Options',
      title: solo ? optionsLabel : 'Your room',
      content: options,
    },
  ];
  const sheetOpen =
    !desktop && isShowing(tools) && roomTools.some((tool) => tool.id === tools.panel);
  return (
    <div
      ref={setPageElement}
      className="room-page"
      data-card-back={cardBack ?? undefined}
      data-tools={desktop ? 'rail' : 'sheet'}
    >
      <header className="room-header">
        <Link
          href={
            insideParty ? partyPath(insideParty.id) : (parentPartyHref ?? gamePath(room.gameId))
          }
          onNavigate={returnToParty}
          aria-label={insideParty || parentPartyHref ? 'Back to party' : `Back to ${game.name}`}
          className="room-brand"
        >
          <ArrowLeft size={17} />
          <Wordmark />
        </Link>
        <div className="room-title">
          <h1>{solo ? game.name : room.name}</h1>
          <span>
            {reading
              ? 'Your private reading'
              : organising
                ? 'You’re the organiser'
                : solo
                  ? 'Your private table'
                  : game.name}
            {room.listed ? <span className="room-listed-mark"> · Listed in lounge</span> : null}
          </span>
        </div>
        {!desktop ? (
          <div className="room-header-tools">
            {/* The lounge's small button sits here while you came from the lounge. */}
            <span id="lounge-dock-anchor" className="lounge-dock-anchor" />
            {/* A healthy link stays quiet on phones; trouble always shows. */}
            <ConnectionChip status={status} />
            <RoomToolsButton
              open={sheetOpen || sheetTools}
              unread={unreadChat}
              onClick={() => {
                const remembered = roomTools.some((tool) => tool.id === tools.panel);
                if (sheetOpen) {
                  // Full: fold the panel to its peek bar.
                  updateTools({ ...tools, minimised: true });
                } else if (remembered && tools.minimised) {
                  updateTools({ ...tools, minimised: false });
                } else {
                  setSheetTools(!sheetTools);
                  if (!sheetTools)
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLElement>('#room-tools [data-tool][tabindex="0"]')
                        ?.focus({ preventScroll: true }),
                    );
                }
              }}
            />
          </div>
        ) : (
          <span id="lounge-dock-anchor" className="lounge-dock-anchor" />
        )}
      </header>
      <main className="room-content">
        <div className="room-main">
          {mutation.error ? (
            <div className="error-note room-error" role="alert">
              <p>{mutation.error.message}</p>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss this message"
                onClick={() => mutation.reset()}
              >
                <X size={16} />
              </Button>
            </div>
          ) : null}
          {offline ? (
            <div className="connection-banner room-offline" role="status">
              <WifiOff size={16} aria-hidden="true" />
              <span>
                <strong>You’re offline.</strong>{' '}
                {mutation.isPaused
                  ? 'Your move will be sent when you reconnect.'
                  : organising
                    ? 'Everything you saved is here.'
                    : solo
                      ? 'Your cards are saved.'
                      : 'This is your last saved table. Moves resume when you reconnect.'}
              </span>
            </div>
          ) : query.isError ? (
            <div className="connection-banner" role="status">
              The connection is taking a moment. Your last saved table is here.
              <Button variant="ghost" size="sm" onClick={() => void query.refetch()}>
                <RefreshCw size={14} />
                Reconnect
              </Button>
            </div>
          ) : null}
          {room.paused ? (
            <div className="connection-banner" role="status">
              Saving a seat for{' '}
              {room.missingPlayers
                .map((id) => room.members.find((m) => m.id === id)?.name || 'a player')
                .join(', ')}
              . Play resumes when everyone reconnects.
            </div>
          ) : null}
          {botError ? (
            <div className="connection-banner" role="alert">
              Bot moves paused.{' '}
              <Button size="sm" variant="secondary" onClick={() => retryBots()}>
                Retry bot moves
              </Button>
            </div>
          ) : null}
          {room.game ? (
            <>
              {(!guided && !ownsStatus) || offline || room.paused ? (
                <TurnNotice
                  label={turn!.label}
                  tone={offline ? 'paused' : turn!.tone}
                  message={
                    offline
                      ? mutation.isPaused
                        ? 'Your move is waiting to be sent.'
                        : 'Moves pause while you’re offline.'
                      : turn!.message
                  }
                  lastMove={latestMove(room, selfId)}
                  pending={mutation.isPending && !mutation.isPaused}
                />
              ) : null}
              {guided ? (
                <TurnCoach
                  key={`${room.matchId}:${selfId}`}
                  room={tableRoom}
                  selfId={selfId}
                  pending={mutation.isPending}
                  offline={offline}
                  botFailed={Boolean(botError)}
                  onAction={move}
                  describeMove={describeMove}
                  onRules={() => openTool('rules')}
                  onExit={() => {
                    enableGuide(false);
                    document.getElementById('room-rulebook-button')?.focus();
                  }}
                />
              ) : null}
              {resultsFirst ? (
                <>
                  <RoomResults room={room} game={game} selfId={selfId} />
                  <ResultsProgress key={room.matchId} />
                  {lobby}
                  {/* Asked at this pause, never mid-game, where it would move the table. */}
                  {sounds.offer ? <SoundOffer /> : null}
                  <h2 className="final-table-heading">Final table</h2>
                </>
              ) : null}
              <div
                ref={setFrameElement}
                className="room-table-frame"
                data-table-theme={theme}
                id={guided ? 'tutorial-game-table' : undefined}
                tabIndex={guided ? -1 : undefined}
                data-offline={offline}
                data-your-turn={(turn?.tone === 'active' && !offline) || undefined}
                inert={offline}
              >
                <StandardDeckProvider deck={tableDeck(room.gameId)}>
                  <Table
                    key={room.matchId}
                    match={room.game}
                    room={tableRoom}
                    selfId={selfId}
                    imageLoader={optimizeCardArt}
                    onAction={move}
                    pending={mutation.isPending || !selfId}
                    moveError={mutation.error}
                  />
                </StandardDeckProvider>
              </div>
            </>
          ) : null}
          {room.status !== 'playing' ? (
            // A finished solo reading offers its own one-tap "Draw a new spread".
            resultsFirst || (room.status === 'finished' && game.maxPlayers === 1) ? null : (
              lobby
            )
          ) : !room.game ? (
            // Joined while a match runs (C9): save the next seat, and watch while you wait.
            <>
              <LateArrival
                room={room}
                selfId={selfId}
                pending={mutation.isPending}
                watching={watchingLate}
                onSave={(save) => operate(() => api.ready(id, save))}
                onWatch={() => setWatchingLate((open) => !open)}
              />
              {watchingLate ? (
                <WatchInline id={id} code={room.code} revision={room.revision} />
              ) : null}
            </>
          ) : null}
        </div>
        {/* Cheers from people watching from the lounge; a solo table has no rail. */}
        {!solo ? <RailCheers cheers={room.cheers} /> : null}
        {/* A solo table has no one else's moves to report. */}
        {room.game && room.status === 'playing' && !solo ? (
          <ActionToasts room={room} selfId={selfId} />
        ) : null}
      </main>
      <RoomTools
        layout={desktop ? 'rail' : 'sheet'}
        tools={roomTools}
        state={tools}
        onChange={(next) => {
          if (next.panel !== 'options') setConfirmAbandon(false);
          if (next.panel !== 'options' || next.minimised) setConfirmLeave(null);
          // A tool chosen, folded or closed replaces the toolbar-only sheet.
          setSheetTools(false);
          updateTools(next);
        }}
        toolsOpen={sheetTools}
        onCloseTools={() => {
          setSheetTools(false);
          document.getElementById('room-tools-toggle')?.focus();
        }}
        bigScreen={solo || parentPartyHref ? undefined : screenPath(room)}
        lounge={loungeOpen && !solo && !parentPartyHref ? LOUNGE_PATH : undefined}
        returnToParty={returnToParty}
        party={
          !solo && room.status === 'playing'
            ? (parentPartyHref ?? (partyOpen ? partyPath(room.id) : undefined))
            : undefined
        }
        status={desktop ? status : undefined}
      />
      {configuring ? (
        <RoomDialog
          key={room.gameId}
          open
          mode="configure"
          partyTable={Boolean(room.partyZone || room.parentPartyId)}
          roomId={id}
          gameId={room.gameId}
          onOpenChange={(open) => {
            if (!open) setConfiguring(false);
          }}
        />
      ) : null}
    </div>
  );
}
