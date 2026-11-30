import type { SupabaseClient } from '@supabase/supabase-js';

type AccountAuth = Pick<
  SupabaseClient['auth'],
  'getSession' | 'linkIdentity' | 'signInWithOAuth' | 'signInWithIdToken'
>;
export type AccountNotice = 'connected' | 'failed' | 'identity-exists' | 'canceled';

export const accountNotices: Record<AccountNotice, string> = {
  connected: 'You’re signed in. Your player is ready.',
  failed: 'Sign-in could not finish. Please try again.',
  'identity-exists': 'That Google account already has a Games player.',
  canceled: 'Sign-in was canceled. You can keep playing.',
};

export function accountNotice(value: unknown): AccountNotice | undefined {
  return typeof value === 'string' && Object.hasOwn(accountNotices, value)
    ? (value as AccountNotice)
    : undefined;
}

export function authFailure(code: string | undefined, error?: string | null): AccountNotice {
  if (code === 'identity_already_exists' || code === 'email_exists') return 'identity-exists';
  return error === 'access_denied' ? 'canceled' : 'failed';
}

/**
 * A page on this site to return to after signing in, or null. Only a plain path is
 * accepted: never another origin, a protocol-relative `//host`, a backslash trick or
 * the sign-in routes themselves.
 */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 512) return null;
  if (!value.startsWith('/') || value.startsWith('//') || /[\\\s\u0000-\u001f]/.test(value))
    return null;
  let url: URL;
  try {
    url = new URL(value, 'https://games.invalid');
  } catch {
    return null;
  }
  if (url.origin !== 'https://games.invalid') return null;
  if (url.pathname.startsWith('/auth/') || url.pathname === '/sign-in') return null;
  return url.pathname + url.search + url.hash;
}

/** Where a Google redirect comes back to: read once by `/auth/callback`. */
export const RETURN_COOKIE = 'games-return';

export function rememberReturn(path: string | null) {
  const safe = safeReturnPath(path);
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = safe
    ? `${RETURN_COOKIE}=${encodeURIComponent(safe)}; Path=/; Max-Age=900; SameSite=Lax${secure}`
    : `${RETURN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

/** The callback's destination: the saved page after success, otherwise the sign-in page. */
export function callbackDestination(notice: AccountNotice, saved: string | undefined) {
  const back = safeReturnPath(saved ? safeDecode(saved) : undefined);
  // No saved page (an email confirmation, or a profile-page link): the profile page.
  if (!back || back.startsWith('/profile')) return `/profile?confirmation=${notice}`;
  if (notice === 'connected') return back;
  return `/sign-in?${new URLSearchParams({ confirmation: notice, next: back })}`;
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

/** A guest keeps its games by linking Google; anyone else signs in. */
function shouldLink(
  session: { user: { is_anonymous?: boolean } } | null,
  preserveGuest: boolean,
  existingAccount: boolean,
) {
  return Boolean(session && !existingAccount && (!session.user.is_anonymous || preserveGuest));
}

export type GoogleOutcome = 'linked' | 'signed-in' | 'conflict';

/**
 * Google's own button on this site gave an ID token. Link it to the guest (keeping its
 * games) or sign in with it. A Google account that already has a player comes back as
 * `conflict`, so the page can offer that player instead of a dead end.
 */
export async function finishWithGoogleToken(
  auth: AccountAuth,
  {
    token,
    nonce,
    preserveGuest,
    existingAccount = false,
  }: { token: string; nonce: string; preserveGuest: boolean; existingAccount?: boolean },
): Promise<GoogleOutcome> {
  const { data, error: sessionError } = await auth.getSession();
  if (sessionError) throw new Error('Please reconnect your player and try again.');
  const credentials = { provider: 'google', token, nonce } as const;
  if (shouldLink(data.session, preserveGuest, existingAccount)) {
    const linked = await auth.linkIdentity(credentials);
    if (!linked.error) return 'linked';
    if (authFailure(linked.error.code) === 'identity-exists') return 'conflict';
    throw new Error(accountNotices.failed);
  }
  const signedIn = await auth.signInWithIdToken(credentials);
  if (signedIn.error) throw new Error(accountNotices.failed);
  return 'signed-in';
}

/** The redirect flow, used where Google's button cannot run (local and preview sites). */
export async function continueWithGoogle(
  auth: AccountAuth,
  {
    origin,
    preserveGuest,
    existingAccount = false,
  }: {
    origin: string;
    preserveGuest: boolean;
    existingAccount?: boolean;
  },
) {
  const { data, error: sessionError } = await auth.getSession();
  if (sessionError) throw new Error('Please reconnect your player and try again.');
  const link = shouldLink(data.session, preserveGuest, existingAccount);
  const options = {
    redirectTo: `${new URL(origin).origin}/auth/callback`,
    scopes: 'openid email profile',
    queryParams: { prompt: 'select_account' },
  };
  const result = link
    ? await auth.linkIdentity({ provider: 'google', options })
    : await auth.signInWithOAuth({ provider: 'google', options });
  if (result.error) {
    if (result.error.code === 'identity_already_exists')
      throw new Error(accountNotices['identity-exists']);
    if (
      ['provider_disabled', 'provider_not_found', 'manual_linking_disabled'].includes(
        result.error.code || '',
      )
    ) {
      throw new Error('Google sign-in is still being configured. You can keep playing as a guest.');
    }
    throw new Error('We could not open Google sign-in. Please try again.');
  }
  return link ? 'link' : 'sign-in';
}
