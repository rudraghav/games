'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '@games/api-client';
import { createLoungeApi } from '@games/api-client/lounge';
import { gameById } from '@games/api-client/catalog';
import { Wordmark } from '@games/ui';
import { sessionToken } from '@/lib/session';
import { groupRoomCode } from '@/shared/room-invite';
import { ScreenBody, useOrigin } from './BigScreen';
import { joinLine } from './screen-layout';

const lounge = createLoungeApi(sessionToken);
const WATCH_REFRESH_MS = 1000;

/**
 * Watching a lounge table: the same public view as the big screen (no hands, no controls),
 * read through the lounge while you are in it and the host allows watching.
 */
export function WatchTable({ zone, table }: { zone: string; table: string }) {
  const origin = useOrigin();
  const screen = useQuery({
    queryKey: ['lounge-watch', zone, table],
    queryFn: () => lounge.tableScreen(zone, table),
    refetchInterval: WATCH_REFRESH_MS,
    refetchIntervalInBackground: false,
    retry: false,
  });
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
        <Link href="/lounge" className="button button--secondary button--lg">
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
          <Link href="/lounge" className="button button--ghost button--md">
            <ArrowLeft size={18} aria-hidden="true" />
            Back to the lounge
          </Link>
        </div>
      </header>
      <main className="big-screen__body">
        <ScreenBody room={room} join={joinLine(origin, room.code, groupRoomCode)} />
      </main>
    </div>
  );
}
