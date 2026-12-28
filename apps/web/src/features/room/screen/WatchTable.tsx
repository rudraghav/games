'use client';
import Link from 'next/link';
import { loungePath } from '@/shared/lounge-path';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '@games/api-client';
import { CHEERS, createWatchApi, type Cheer } from '@games/api-client/watch';
import { gameById } from '@games/api-client/catalog';
import { Wordmark } from '@games/ui';
import { sessionToken } from '@/lib/session';
import { groupRoomCode } from '@/shared/room-invite';
import { watchDelay } from '../room-refresh';
import { RailCheers } from '../RailCheers';
import { ScreenBody, useOrigin } from './BigScreen';
import { joinLine } from './screen-layout';

const lounge = createWatchApi(sessionToken);

/**
 * Watching a lounge table: the same public view as the big screen (no hands, no controls),
 * read through the lounge while you are in it and the host allows watching.
 */
export function WatchTable({ zone, table }: { zone: string; table: string }) {
  const origin = useOrigin();
  const screen = useQuery({
    queryKey: ['lounge-watch', zone, table],
    queryFn: () => lounge.tableScreen(zone, table),
    refetchInterval: (query) => watchDelay(query.state.data, query.state.error),
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    gcTime: 0,
    refetchIntervalInBackground: false,
    retry: false,
  });
  const [cheerError, setCheerError] = useState<string | null>(null);
  async function cheer(emoji: Cheer) {
    try {
      await lounge.cheer(zone, table, emoji);
      setCheerError(null);
      // Your own cheer rises here too, from the next view.
      void screen.refetch({ cancelRefetch: false });
    } catch (error) {
      setCheerError(error instanceof Error ? error.message : 'Your cheer did not send. Try again.');
    }
  }
  // A refusal (watching switched off, the table emptied, you left the lounge) ends the view
  // at once; only a network hiccup keeps the last table on screen.
  const refused = screen.error instanceof ApiError && screen.error.status < 500;
  const room = refused ? undefined : screen.data;
  if (!room)
    return (
      <main className="big-screen big-screen--state">
        <Wordmark />
        <h1>{screen.isError ? 'You can’t watch this table now' : 'Finding the table…'}</h1>
        <p className="screen-muted">
          {screen.isError
            ? /pass|enter/i.test(screen.error.message)
              ? 'Watching works while you are in the lounge. Go back in and choose the table again.'
              : screen.error.message
            : 'Watching shows the table everyone can see, never anyone’s cards.'}
        </p>
        <Link href={loungePath(zone)} className="button button--secondary button--lg">
          Back to the lounge
        </Link>
      </main>
    );
  return (
    <div className="big-screen" data-watching>
      <header className="big-screen__bar">
        <div className="big-screen__title">
          <strong>Watching · {room.name}</strong>
          <span>
            {gameById(room.gameId).name}
            {room.paused ? ' · paused until everyone reconnects' : ''}
          </span>
        </div>
        <div className="big-screen__tools">
          <span id="lounge-dock-anchor" className="lounge-dock-anchor" />
          <Link href={loungePath(zone)} className="button button--ghost button--md">
            <ArrowLeft size={18} aria-hidden="true" />
            Back to the lounge
          </Link>
        </div>
      </header>
      <main className="big-screen__body">
        <ScreenBody room={room} join={joinLine(origin, room.code, groupRoomCode)} />
        <RailCheers cheers={room.cheers} />
      </main>
      <footer className="watch-cheers">
        <div className="watch-cheers__buttons" role="group" aria-label="Cheer the players on">
          <span className="watch-cheers__title" aria-hidden="true">
            Cheer them on
          </span>
          {CHEERS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="watch-cheer"
              aria-label={`Cheer with ${emoji}`}
              onClick={() => void cheer(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
        {cheerError ? (
          <p className="watch-cheers__note" role="alert">
            {cheerError}
          </p>
        ) : (
          <p className="watch-cheers__note">The players see your cheer, not your name.</p>
        )}
      </footer>
    </div>
  );
}
