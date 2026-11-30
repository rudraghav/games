'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button, Wordmark } from '@games/ui';
import { api } from '@/lib/session';
import { loungeAccess, LOUNGE_PATH } from '@/shared/lounge-access';
import { keys } from '@/shared/query-keys';
import { banNotice } from './model/moderation';

/**
 * The `/lounge` route's client entry. The server's feature flag decides
 * (`GET /v1/lounge/zones`): while the lounge is not open to you, a calm page says so and
 * nothing of the lounge loads. When it is, the lounge loads lazily, client-only, so its
 * three.js scene and UI are in this route's own chunks and in no other page's bundle.
 */
const LoungeApp = dynamic(() => import('./LoungeApp'), {
  ssr: false,
  loading: () => (
    <p className="page-width lounge-opening" role="status">
      Opening the salon…
    </p>
  ),
});

/** Development builds (and measuring builds) may add simulated people: `?demo=49`. */
function demoCount() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LOUNGE_DEMO !== '1') return 0;
  const value = Number(new URLSearchParams(window.location.search).get('demo') ?? 0);
  return Number.isFinite(value) ? Math.max(0, Math.min(63, Math.floor(value))) : 0;
}

export function LoungeEntry() {
  const zones = useQuery({ queryKey: keys.loungeZones, queryFn: async () => (await loungeAccess()).loungeZones(), retry: 1, staleTime: 0 });
  const salonClosed = zones.isSuccess && !zones.data.find((zone) => zone.id === 'salon')?.mayEnter;
  // Access follows the account, so a guest who was invited needs a way to sign in here.
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me(), enabled: salonClosed });
  if (zones.isPending)
    return (
      <p className="page-width lounge-opening" role="status">
        Checking the salon…
      </p>
    );
  if (zones.isError)
    return (
      <main className="center-state">
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="heading-md">We couldn’t reach the lounge</h1>
        <p className="muted">Check your connection and try again.</p>
        <Button variant="secondary" onClick={() => void zones.refetch()}>
          Try again
        </Button>
      </main>
    );
  const salon = zones.data.find((zone) => zone.id === 'salon');
  if (salon?.banned)
    return (
      <main className="center-state lounge-closed">
        <Link href="/" aria-label="Games home" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
          <Wordmark />
        </Link>
        <h1 className="heading-md">You can’t enter the salon right now</h1>
        <p className="muted">{banNotice(salon.bannedUntil)} Your games and rooms are not affected.</p>
        <Link href="/" className="button button--secondary button--md">
          Back to games
        </Link>
      </main>
    );
  if (!salon?.mayEnter)
    return (
      <main className="center-state lounge-closed">
        <Link href="/" aria-label="Games home" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
          <Wordmark />
        </Link>
        <h1 className="heading-md">The lounge isn’t open yet</h1>
        <p className="muted">
          It’s a shared room where you can walk up to a table and join a game. We’re trying it with a few people first.
          {me.data?.anonymous ? ' If you were invited, sign in with the account you were invited with.' : ''}
        </p>
        <div className="hero-actions">
          {me.data?.anonymous ? (
            <Link href={`/sign-in?next=${encodeURIComponent(LOUNGE_PATH)}`} className="button button--secondary button--md">
              Sign in
            </Link>
          ) : null}
          <Link href="/" className="button button--secondary button--md">
            Back to games
          </Link>
        </div>
      </main>
    );
  return <LoungeApp demo={demoCount()} />;
}
