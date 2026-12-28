'use client';

import dynamic from 'next/dynamic';
import { PartyEntry } from '@/features/lounge/world/PartyEntry';

const Game = dynamic(() => import('@/features/room/Room').then((m) => m.RoomScreen), {
  ssr: false,
  loading: () => (
    <main className="center-state" role="status">
      Opening the table…
    </main>
  ),
});

// Only the route composes the two features. Keep the party session mounted.
export function PartyWithGames({ id }: { id: string }) {
  return (
    <PartyEntry
      id={id}
      renderGame={(table, back) => <Game key={table} id={table} insideParty={{ id, back }} />}
    />
  );
}
