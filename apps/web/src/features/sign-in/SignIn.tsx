'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { passiveApi, passiveToken, supabase } from '@/lib/session';
import { accountNotices, type AccountNotice } from '@/lib/account-auth';
import { GoogleSignIn } from '@/shared/GoogleSignIn';
import { SiteHeader } from '@/shared/SiteHeader';
import { keys } from '@/shared/query-keys';

/**
 * The header's Sign in: Google first, a guest way out, and back to the page the
 * person came from. Reads an existing session only; it never creates a guest.
 */
export function SignInScreen({
  next,
  confirmation,
}: {
  next: string | null;
  confirmation?: AccountNotice;
}) {
  const router = useRouter();
  const back = next ?? '/';
  const me = useQuery({
    queryKey: keys.me,
    // No session yet: nothing to ask the API (and no 401 in the console).
    queryFn: async () => ((await passiveToken()) || !supabase ? passiveApi.me() : null),
    retry: false,
  });
  const signedIn = me.data && !me.data.anonymous;
  const notice =
    confirmation === 'failed' || confirmation === 'canceled' ? accountNotices[confirmation] : '';
  return (
    <>
      <SiteHeader />
      <main className="sign-in-page page-width">
        <section className="profile-card sign-in-card" aria-labelledby="sign-in-title">
          <h1 id="sign-in-title" className="hero-title">
            Sign in
          </h1>
          {me.isPending ? (
            <p className="muted">Checking your player…</p>
          ) : signedIn ? (
            <>
              <p className="muted">
                You’re signed in{me.data?.profile?.name ? ` as ${me.data.profile.name}` : ''}.
              </p>
              <div className="hero-actions">
                <Link className="button button--primary button--md" href={back}>
                  Continue
                </Link>
                <Link className="button button--secondary button--md" href="/profile">
                  Your profile
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="muted">
                Use your Google account to keep your player, games and rewards on every device.
              </p>
              <GoogleSignIn
                preserveGuest={Boolean(me.data?.profile)}
                returnTo={back}
                conflictFromRedirect={confirmation === 'identity-exists'}
                onSignedIn={() => router.replace(back)}
              />
              {!supabase ? (
                <p className="small muted">Google sign-in works on the online Games site.</p>
              ) : null}
              {notice ? (
                <p className="small profile-notice" role="status">
                  {notice}
                </p>
              ) : null}
              <p className="small muted sign-in-guest">
                No account needed to play. <Link href={back}>Keep playing as a guest</Link>
              </p>
            </>
          )}
        </section>
      </main>
    </>
  );
}
