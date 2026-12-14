'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Maximize2, Minimize2, X } from 'lucide-react';
import type { Match, Room } from '@games/api-client';
import { roomAccessLost } from '../room-snapshot';
import { games, gameById } from '@games/api-client/catalog';
import { Button, Wordmark } from '@games/ui';
import { roomPath, screenPath } from '@/shared/game-paths';
import { groupRoomCode } from '@/shared/room-invite';
import { RailCheers } from '../RailCheers';
import { useRoomScreen } from './useRoomScreen';
import { screenLayout, joinLine, type JoinLine } from './screen-layout';
import { ScreenSeat, plural } from './ScreenParts';
import { QuizScreen } from './QuizScreen';
import { HousieScreen } from './HousieScreen';
import { PartyScreen, TruthOrDareScreen } from './PromptScreen';
import { GenericScreen } from './GenericScreen';
import { TwoTruthsScreen, WouldYouRatherScreen } from './IcebreakerScreen';

const never = () => () => undefined;
// The QR library loads only when a lobby draws its code; until then an empty tile of the same
// size holds its place, so nothing moves.
const JoinQr = dynamic(() => import('./JoinQr').then((module) => module.JoinQr), {
  loading: () => <span className="screen-join__qr" aria-hidden="true" />,
});

export function useOrigin() {
  return useSyncExternalStore(
    never,
    () => window.location.origin,
    () => '',
  );
}

/** Whether this page is full screen, and a toggle for it (absent where the browser has none). */
function useFullscreen() {
  const [on, setOn] = useState(false);
  const supported = useSyncExternalStore(
    never,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return { on, supported, toggle };
}

function gameName(gameId: string) {
  return games.some((game) => game.id === gameId) ? gameById(gameId).name : 'Game';
}

function Board({ room, match }: { room: Room; match: Match }) {
  const layout = screenLayout(room);
  if (layout === 'quiz') return <QuizScreen room={room} match={match} />;
  if (layout === 'housie') return <HousieScreen room={room} match={match} />;
  if (layout === 'party') return <PartyScreen room={room} match={match} />;
  if (layout === 'would-you-rather') return <WouldYouRatherScreen room={room} match={match} />;
  if (layout === 'two-truths') return <TwoTruthsScreen room={room} match={match} />;
  if (layout === 'truth-or-dare') return <TruthOrDareScreen room={room} match={match} />;
  return <GenericScreen room={room} match={match} />;
}

/**
 * The lobby on a TV: how to join, very large, and the seats filling up. With `qr` (the big screen
 * itself, not a watch page on the viewer's own device) the short link is also a QR code to scan.
 */
export function LobbyScreen({ room, join, qr = false }: { room: Room; join: JoinLine; qr?: boolean }) {
  const seated = room.members.filter((member) => member.seated);
  const waiting = room.members.filter((member) => !member.seated);
  return (
    <div className="screen-lobby">
      {room.code ? (
        <section className="screen-join" aria-label="How to join">
          <div className="screen-join__text">
            <p className="screen-eyebrow">Join on your phone</p>
            <p className="screen-join__link">
              {join.link.split('/').map((part, index) => (
                <span key={index}>
                  {index ? '/' : ''}
                  {index ? <wbr /> : null}
                  {part}
                </span>
              ))}
            </p>
            <p className="screen-join__code">
              <span>code</span> {join.code}
            </p>
          </div>
          {qr && join.url ? <JoinQr url={join.url} link={join.link} /> : null}
        </section>
      ) : (
        <p className="screen-muted">Guests join this table from the private party.</p>
      )}
      <section className="screen-lobby__seats" aria-label="Seats">
        <h2>
          {seated.length} of {plural(room.capacity, 'seat')} taken
        </h2>
        <ul className="screen-seats" data-many={room.capacity > 10 || undefined}>
          {Array.from({ length: room.capacity }, (_, index) => {
            const member = seated[index];
            return (
              <ScreenSeat
                key={member?.id ?? `open-${index}`}
                member={member}
                mark={member?.ready ? 'tick' : null}
                status={member ? (member.ready ? 'Ready' : 'Not ready yet') : undefined}
              />
            );
          })}
        </ul>
        {waiting.length ? (
          <p className="screen-muted">
            Waiting for the next seat: {waiting.map((member) => member.name).join(', ')}
          </p>
        ) : null}
      </section>
    </div>
  );
}

/** What the body of the screen shows for this room; `qr` adds the join QR code to the lobby. */
export function ScreenBody({ room, join, qr = false }: { room: Room; join: JoinLine; qr?: boolean }) {
  if (screenLayout(room) === 'lobby' || !room.game) return <LobbyScreen room={room} join={join} qr={qr} />;
  if (room.adultConfirmationRequired)
    // The server sent no prompt text; say why instead of drawing an empty table.
    return (
      <section className="screen-held">
        <h1 className="screen-question">This room uses the 18+ edition.</h1>
        <p className="screen-answer">
          Confirm you are 18 or older in the room on this device to show the table here.
        </p>
      </section>
    );
  return <Board room={room} match={room.game} />;
}

/**
 * The big screen for a room: a full-viewport page to put on a TV or laptop
 * while everyone plays on their phones. It reads the public screen projection,
 * follows live updates, and has no game controls; only full screen and exit.
 */
export function BigScreen({ id }: { id: string }) {
  const { screen: query, live } = useRoomScreen(id);
  const room = roomAccessLost(query.error) ? undefined : query.data;
  const origin = useOrigin();
  const fullscreen = useFullscreen();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // Correct a stale game slug only after the member-only read succeeded.
    if (!room) return;
    const canonical = screenPath(room);
    if (pathname !== canonical) router.replace(canonical, { scroll: false });
  }, [room, pathname, router]);
  if (!room)
    return (
      <main className="big-screen big-screen--state">
        <Wordmark />
        <h1>{query.isError ? 'This screen is unavailable' : 'Opening the big screen…'}</h1>
        <p className="screen-muted">
          {query.isError
            ? query.error.message
            : 'Connecting to the room. Everyone plays on their own phone.'}
        </p>
        {query.isError ? (
          <Link href="/" className="button button--secondary button--lg">
            Back to the lounge
          </Link>
        ) : null}
      </main>
    );
  const join = joinLine(origin, room.code, groupRoomCode);
  const layout = screenLayout(room);
  return (
    <div className="big-screen" data-layout={layout}>
      <header className="big-screen__bar">
        <div className="big-screen__title">
          <strong>{room.name}</strong>
          <span>
            {gameName(room.gameId)}
            {room.paused ? ' · paused until everyone reconnects' : ''}
          </span>
        </div>
        <div className="big-screen__tools">
          <span className="big-screen__live" data-live={live || undefined}>
            {live ? 'Live' : 'Updating'}
          </span>
          {fullscreen.supported ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={fullscreen.toggle}
              aria-pressed={fullscreen.on}
            >
              {fullscreen.on ? (
                <Minimize2 size={18} aria-hidden="true" />
              ) : (
                <Maximize2 size={18} aria-hidden="true" />
              )}
              {fullscreen.on ? 'Leave full screen' : 'Full screen'}
            </Button>
          ) : null}
          <Link href={roomPath(room)} className="button button--ghost button--sm">
            <X size={18} aria-hidden="true" />
            Exit big screen
          </Link>
        </div>
      </header>
      <main className="big-screen__body">
        <ScreenBody room={room} join={join} qr />
        <RailCheers cheers={room.cheers} />
      </main>
      {room.code && layout !== 'lobby' ? (
        <aside className="big-screen__corner" aria-label="How to join">
          Join at <b>{join.link}</b> · code <b>{join.code}</b>
        </aside>
      ) : null}
    </div>
  );
}
