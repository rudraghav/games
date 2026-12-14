import type { Metadata } from 'next';
import { PartyEntry } from '@/features/lounge/world/PartyEntry';

export const metadata: Metadata = {
  title: 'Private party · Games',
  robots: { index: false, follow: false },
};

export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  return <PartyEntry id={(await params).id} />;
}
