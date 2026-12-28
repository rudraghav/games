import type { Metadata } from 'next';
import { PartyWithGames } from './PartyWithGames';

export const metadata: Metadata = {
  title: 'Private party · Games',
  robots: { index: false, follow: false },
};

export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  return <PartyWithGames id={(await params).id} />;
}
