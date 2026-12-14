import type { Metadata } from 'next';
import { destinationOf } from '@/shared/lounge-path';
import { LoungeEntry } from '@/features/lounge/world/LoungeEntry';

export const metadata: Metadata = {
  title: 'Lounge · Games',
  robots: { index: false, follow: false },
};

/** The live lounge (docs/LOUNGE.md). The server's feature flag decides who may enter. */
export default async function LoungePage({ searchParams }: { searchParams: Promise<{ zone?: string | string[] }> }) {
  return <LoungeEntry zone={destinationOf((await searchParams).zone)} />;
}
