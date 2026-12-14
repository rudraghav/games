import type { Metadata } from 'next';
import { destinationOf } from '@/shared/lounge-path';
import { WatchTable } from '@/features/room/screen/WatchTable';

export const metadata: Metadata = { title: 'Watching a table · Games' };

export default async function Page({ params, searchParams }: { params: Promise<{ table: string }>; searchParams: Promise<{ zone?: string | string[] }> }) {
  // The server decides who may watch; the table id grants nothing.
  return <WatchTable zone={destinationOf((await searchParams).zone)} table={(await params).table} />;
}
