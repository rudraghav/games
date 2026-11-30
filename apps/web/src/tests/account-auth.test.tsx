import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient, Session } from '@supabase/supabase-js';
import {
  accountNotice,
  authFailure,
  callbackDestination,
  continueWithGoogle,
  finishWithGoogleToken,
  safeReturnPath,
} from '@/lib/account-auth';

function client(anonymous: boolean | null) {
  const response: Awaited<ReturnType<SupabaseClient['auth']['getSession']>> =
    anonymous == null
      ? { data: { session: null }, error: null }
      : {
          data: { session: { user: { id: 'current-player', is_anonymous: anonymous } } as Session },
          error: null,
        };
  const getSession = vi.fn<SupabaseClient['auth']['getSession']>().mockResolvedValue(response);
  const linkIdentity = vi
    .fn()
    .mockResolvedValue({ data: { url: 'https://accounts.google.com/' }, error: null });
  const signInWithOAuth = vi.fn<SupabaseClient['auth']['signInWithOAuth']>().mockResolvedValue({
    data: { provider: 'google', url: 'https://accounts.google.com/' },
    error: null,
  });
  const signInWithIdToken = vi.fn().mockResolvedValue({ data: {}, error: null });
  return { getSession, linkIdentity, signInWithOAuth, signInWithIdToken };
}
describe('Google account flow', () => {
  it('links a guest with saved play instead of replacing its identity', async () => {
    const auth = client(true);
    expect(
      await continueWithGoogle(auth, { origin: 'https://games.example', preserveGuest: true }),
    ).toBe('link');
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://games.example/auth/callback',
        scopes: 'openid email profile',
        queryParams: { prompt: 'select_account' },
      },
    });
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });
  it('uses regular OAuth for a fresh visitor, allowing returning accounts to sign in', async () => {
    const auth = client(true);
    expect(
      await continueWithGoogle(auth, { origin: 'https://games.example', preserveGuest: false }),
    ).toBe('sign-in');
    expect(auth.signInWithOAuth).toHaveBeenCalledOnce();
    expect(auth.linkIdentity).not.toHaveBeenCalled();
  });
  it('links Google to an existing email player without replacing that player', async () => {
    const auth = client(false);
    expect(
      await continueWithGoogle(auth, { origin: 'https://games.example', preserveGuest: false }),
    ).toBe('link');
  });
  it('switches identity only when the player explicitly chooses an existing account', async () => {
    const auth = client(true);
    expect(
      await continueWithGoogle(auth, {
        origin: 'https://games.example',
        preserveGuest: true,
        existingAccount: true,
      }),
    ).toBe('sign-in');
  });
  it('turns a redirect conflict into a plain notice without provider detail', async () => {
    const auth = client(true);
    auth.linkIdentity.mockResolvedValue({
      data: null,
      error: { code: 'identity_already_exists', message: 'private provider detail' },
    });
    await expect(
      continueWithGoogle(auth, { origin: 'https://games.example', preserveGuest: true }),
    ).rejects.toThrow('That Google account already has a Games player.');
  });
  it('does not silently sign in over the guest when Google is already linked elsewhere', async () => {
    const auth = client(true);
    auth.linkIdentity.mockResolvedValue({
      data: null,
      error: { code: 'identity_already_exists', message: 'private provider detail' },
    });
    await expect(
      continueWithGoogle(auth, { origin: 'https://games.example', preserveGuest: true }),
    ).rejects.toThrow('already has a Games player');
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });
  it('handles cancellation/conflicts without echoing arbitrary provider content', () => {
    expect(authFailure('identity_already_exists', 'server_error')).toBe('identity-exists');
    expect(authFailure(undefined, 'access_denied')).toBe('canceled');
    expect(accountNotice('https://another-site.example')).toBeUndefined();
    expect(accountNotice('__proto__')).toBeUndefined();
  });
});

describe('Google button on this site', () => {
  const token = { token: 'id-token', nonce: 'raw-nonce' };
  it('links the token to a guest with saved play, keeping the same player', async () => {
    const auth = client(true);
    expect(await finishWithGoogleToken(auth, { ...token, preserveGuest: true })).toBe('linked');
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      token: 'id-token',
      nonce: 'raw-nonce',
    });
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });
  it('signs a fresh visitor in with the token', async () => {
    const auth = client(null);
    expect(await finishWithGoogleToken(auth, { ...token, preserveGuest: false })).toBe('signed-in');
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'google',
      token: 'id-token',
      nonce: 'raw-nonce',
    });
  });
  it('reports a Google account that already has a player as a choice, not an error', async () => {
    const auth = client(true);
    auth.linkIdentity.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: 'identity_already_exists', message: 'private provider detail' },
    });
    expect(await finishWithGoogleToken(auth, { ...token, preserveGuest: true })).toBe('conflict');
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });
  it('switches to the existing player only when asked', async () => {
    const auth = client(true);
    expect(
      await finishWithGoogleToken(auth, { ...token, preserveGuest: true, existingAccount: true }),
    ).toBe('signed-in');
    expect(auth.linkIdentity).not.toHaveBeenCalled();
  });
  it('never echoes provider text on other failures', async () => {
    const auth = client(null);
    auth.signInWithIdToken.mockResolvedValue({
      data: {},
      error: { code: 'bad_jwt', message: 'private provider detail' },
    });
    await expect(finishWithGoogleToken(auth, { ...token, preserveGuest: false })).rejects.toThrow(
      'Sign-in could not finish. Please try again.',
    );
  });
});

describe('returning after sign-in', () => {
  it('accepts only plain paths on this site', () => {
    expect(safeReturnPath('/lounge')).toBe('/lounge');
    expect(safeReturnPath('/games/uno?tab=rules#top')).toBe('/games/uno?tab=rules#top');
    for (const bad of [
      'https://evil.example/',
      '//evil.example/x',
      '/\\evil.example',
      'lounge',
      '/auth/callback',
      '/sign-in',
      '/a b',
      '/x\n',
      'javascript:alert(1)',
      `/${'a'.repeat(600)}`,
      undefined,
      42,
    ])
      expect(safeReturnPath(bad)).toBeNull();
  });
  it('goes back to the saved page after success, and to sign-in with it after a failure', () => {
    expect(callbackDestination('connected', encodeURIComponent('/lounge'))).toBe('/lounge');
    expect(callbackDestination('connected', undefined)).toBe('/profile?confirmation=connected');
    expect(callbackDestination('connected', '/profile')).toBe('/profile?confirmation=connected');
    expect(callbackDestination('canceled', '/lounge')).toBe(
      '/sign-in?confirmation=canceled&next=%2Flounge',
    );
    expect(callbackDestination('identity-exists', '/profile')).toBe(
      '/profile?confirmation=identity-exists',
    );
    expect(callbackDestination('failed', encodeURIComponent('https://evil.example'))).toBe(
      '/profile?confirmation=failed',
    );
    expect(callbackDestination('failed', '%E0%A4%A')).toBe('/profile?confirmation=failed');
    expect(callbackDestination('canceled', undefined)).toBe('/profile?confirmation=canceled');
  });
});
