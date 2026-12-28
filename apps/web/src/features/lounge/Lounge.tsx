'use client';
import { useEffect, useState, type ComponentProps } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Award, LayoutGrid, MoreHorizontal, Plus, Sofa } from 'lucide-react';
import { Button, Menu, Wordmark, SegmentedTabs } from '@games/ui';
import { destinationOf, type Destination } from '@/shared/lounge-path';
import { passiveApi } from '@/lib/session';
import { SiteHeader } from '@/shared/SiteHeader';
import { keys } from '@/shared/query-keys';
import { useHasPlayed } from '@/shared/player-preferences';
import { LOUNGE_PATH, useLoungeOpen } from '@/shared/lounge-access';
import { GameLibrary } from './GameLibrary';
import { RoomShortcut } from './RoomShortcut';
import { Invitations } from './Invitations';
import { ContinueLine } from './ContinueLine';

// Browsing the catalogue and resuming a game do not need the room setup form.
const RoomDialog = dynamic(() => import('@/shared/RoomDialog').then((module) => module.RoomDialog));

const Explore = dynamic(() => import('./PartySetup').then((m) => m.Explore));
const HostParty = dynamic(() => import('./PartySetup').then((m) => m.PartySetup));

/** How often the home page checks for a new invitation while it is in view. */
const INVITATION_REFRESH_MS = 20000;

type ShortcutRoom = ComponentProps<typeof RoomShortcut>['room'];

export function LoungeRooms({
  rooms,
  loading = false,
  error = false,
  onRetry,
}: {
  rooms: readonly ShortcutRoom[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const active = rooms
    .filter((room) => room.status === 'playing' || room.status === 'lobby')
    .toSorted((a, b) => Number(b.status === 'playing') - Number(a.status === 'playing'));
  const finished = rooms.filter((room) => room.status === 'finished');
  return (
    <section className="lounge-rooms" aria-label="Your games">
      {loading ? (
        <div className="lounge-rooms-state" role="status">
          <p>Loading your games…</p>
        </div>
      ) : error ? (
        <div className="lounge-rooms-state" role="alert">
          <h2>Could not load your games</h2>
          <p>Try again to see your games.</p>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : active.length || finished.length ? (
        <>
          {active.length ? (
            <section className="lounge-rooms-group" aria-label="In progress and waiting">
              <h2>In progress and waiting</h2>
              <div className="room-shortcuts">
                {active.map((room) => (
                  <RoomShortcut key={room.id} room={room} />
                ))}
              </div>
            </section>
          ) : null}
          {finished.length ? (
            <section className="lounge-rooms-group" aria-label="Finished games">
              <h2>Finished</h2>
              <div className="recent-rooms">
                {finished.map((room) => (
                  <RoomShortcut key={room.id} room={room} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <div className="lounge-rooms-state">
          <h2>No games yet</h2>
          <p>Readings and games you start or join appear here.</p>
        </div>
      )}
    </section>
  );
}

export function Lounge({ publicLounges = false }: { publicLounges?: boolean }) {
  const [exploring, explore] = useState(false);
  const [hosting, host] = useState<Destination | null>(null);
  const [dialog, setDialog] = useState<{ mode: 'create' | 'join'; gameId: string } | null>(null);
  const [tab, setTab] = useState<'games' | 'rooms'>('games');
  // Set when the header menu asks for Your games, so the tabs come into view.
  const [roomsRequest, setRoomsRequest] = useState(0);
  const played = useHasPlayed();
  // Returning to the tab and a modest interval bring a new invitation without a
  // reload. A hidden tab does not poll, and a visitor who never played is not read.
  const me = useQuery({
    queryKey: keys.me,
    queryFn: () => passiveApi.me(),
    enabled: played,
    refetchInterval: INVITATION_REFRESH_MS,
    refetchOnWindowFocus: 'always',
  });
  // The live lounge appears only once the server's flag admits this player.
  const personal = useLoungeOpen(played);
  const loungeOpen = played ? personal : publicLounges;
  useEffect(() => {
    if (!loungeOpen) return;
    const here = new URL(window.location.href);
    const target = here.searchParams.get('host');
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      here.searchParams.delete('host');
      window.history.replaceState(
        window.history.state,
        '',
        here.pathname + here.search + here.hash,
      );
      host(destinationOf(target));
    });
    return () => cancelAnimationFrame(frame);
  }, [loungeOpen]);
  useEffect(() => {
    if (!roomsRequest) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById('browse')
      ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [roomsRequest]);
  function showRooms() {
    setTab('rooms');
    setRoomsRequest((request) => request + 1);
  }
  return (
    <>
      <SiteHeader showGamesLink={false} onHomeClick={() => setTab('games')}>
        <Button
          size="sm"
          variant="secondary"
          className="header-join"
          aria-label="Join a room"
          onClick={() => setDialog({ mode: 'join', gameId: 'uno' })}
        >
          <span>
            Join<span className="header-join-rest"> a room</span>
          </span>
        </Button>
        <Menu
          label="More"
          icon={<MoreHorizontal size={20} aria-hidden="true" />}
          linkAs={Link}
          items={[
            ...(played && personal
              ? [
                  {
                    label: 'Lounge',
                    icon: <Sofa size={17} aria-hidden="true" />,
                    href: LOUNGE_PATH,
                  },
                ]
              : []),
            {
              label: 'Create room',
              icon: <Plus size={17} aria-hidden="true" />,
              onSelect: () => setDialog({ mode: 'create', gameId: 'uno' }),
            },
            {
              label: 'Your games',
              icon: <LayoutGrid size={17} aria-hidden="true" />,
              onSelect: showRooms,
            },
            {
              label: 'Progress and rewards',
              icon: <Award size={17} aria-hidden="true" />,
              href: '/rewards',
            },
          ]}
        />
      </SiteHeader>
      <main className="page-width lounge-dashboard">
        {/* Time-sensitive, so it is the one thing allowed above the heading. */}
        <Invitations invitations={me.data?.invitations || []} />
        <SegmentedTabs
          label="Browse"
          variant="text"
          className="home-browse"
          heading={
            <h1 id="browse" className="home-headline">
              {tab === 'games' ? 'Choose a game' : 'Your games'}
            </h1>
          }
          afterTabs={
            tab === 'games' && loungeOpen ? (
              <nav aria-label="Lounges and parties" className="party-doors">
                <button onClick={() => explore(true)} aria-haspopup="dialog">
                  <Sofa size={20} aria-hidden />
                  Explore lounges
                </button>
                <button onClick={() => host('salon')} aria-haspopup="dialog">
                  <Plus size={18} aria-hidden />
                  Host a party
                </button>
                <button
                  onClick={() => setDialog({ mode: 'join', gameId: 'uno' })}
                  aria-haspopup="dialog"
                >
                  Join by code
                </button>
              </nav>
            ) : null
          }
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: 'games',
              label: 'Games',
              content: (
                <>
                  <ContinueLine rooms={me.data?.rooms || []} onShowAll={showRooms} />
                  <GameLibrary includeSoloArcade />
                </>
              ),
            },
            {
              value: 'rooms',
              label: 'Your games',
              content: (
                <LoungeRooms
                  rooms={me.data?.rooms || []}
                  loading={played && me.isPending}
                  error={played && me.isError}
                  onRetry={() => void me.refetch()}
                />
              ),
            },
          ]}
        />
      </main>
      <footer className="site-footer page-width">
        <Wordmark />
        <Link href="/privacy">Privacy</Link>
        <span>Free play</span>
      </footer>
      {exploring ? <Explore close={() => explore(false)} /> : null}
      {hosting ? <HostParty initial={hosting} close={() => host(null)} /> : null}
      {dialog ? (
        <RoomDialog
          key={`${dialog.mode}-${dialog.gameId}`}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
          mode={dialog.mode}
          gameId={dialog.gameId}
        />
      ) : null}
    </>
  );
}
