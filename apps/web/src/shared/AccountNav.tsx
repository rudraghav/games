'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { passiveApi } from '@/lib/session';
import { keys } from './query-keys';
import { useHasPlayed } from './player-preferences';

export function AccountNav() {
  const played = useHasPlayed();
  const me = useQuery({ queryKey: keys.me, queryFn: () => passiveApi.me(), enabled: played });
  const signedIn = me.data && !me.data.anonymous;
  const path = usePathname();
  // The sign-in page is the destination itself.
  if (path === '/sign-in') return null;
  const next =
    path && path !== '/' && path !== '/sign-in' ? `?next=${encodeURIComponent(path)}` : '';
  return (
    <Link
      href={signedIn ? '/profile' : `/sign-in${next}`}
      className={signedIn ? 'icon-button' : 'button button--secondary button--sm'}
      aria-label={signedIn ? 'Your profile' : undefined}
    >
      <UserRound size={18} />
      {signedIn ? null : <span className="account-label">Sign in</span>}
    </Link>
  );
}
