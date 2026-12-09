import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Join } from '@/features/room/Join';
import { inviteCardMetadata } from '@/features/room/invite-card';

/**
 * A shared secret link previews its card (house-party C11), on the host the chat app asked
 * for, so the picture never points at a protected or private address.
 */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const list = await headers();
  const host = list.get('x-forwarded-host') ?? list.get('host');
  if (!host) return {};
  const scheme = list.get('x-forwarded-proto') ?? (host.startsWith('127.0.0.1') || host.startsWith('localhost') ? 'http' : 'https');
  return inviteCardMetadata(token, `${scheme}://${host}`);
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Join invite={(await params).token} />;
}
