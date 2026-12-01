import type { Metadata } from 'next';
import { WatchTable } from '@/features/room/screen/WatchTable';

export const metadata: Metadata = { title: 'Watching a table · Games' };

export default async function Page({ params }: { params: Promise<{ table: string }> }) {
  // The server decides who may watch; the table id grants nothing.
  return <WatchTable zone="salon" table={(await params).table} />;
}
