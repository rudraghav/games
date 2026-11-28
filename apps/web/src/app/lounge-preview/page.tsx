import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LoungePreviewEntry } from '@/features/lounge/world/LoungePreviewEntry';

export const metadata: Metadata = {
  title: 'Lounge preview · Games',
  robots: { index: false, follow: false },
};

/**
 * Prototype of the social lounge (docs/LOUNGE.md). Not linked from anywhere, and a production
 * build serves it only when built with NEXT_PUBLIC_LOUNGE_PREVIEW=1, so it cannot ship by accident.
 */
export default function LoungePreviewPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LOUNGE_PREVIEW !== '1') notFound();
  return <LoungePreviewEntry />;
}
