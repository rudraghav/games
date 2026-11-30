'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@games/ui';
import { supabase } from '@/lib/session';
import { accountNotices, type AccountNotice } from '@/lib/account-auth';
import { GoogleSignIn } from '@/shared/GoogleSignIn';
import { keys } from '@/shared/query-keys';

export function AccountSection({
  anonymous,
  preserveGuest,
  confirmation,
}: {
  anonymous: boolean;
  preserveGuest: boolean;
  confirmation?: AccountNotice;
}) {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState(
    confirmation && confirmation !== 'identity-exists' ? accountNotices[confirmation] : '',
  );
  const identity = useQuery({
    queryKey: keys.account,
    enabled: Boolean(supabase),
    queryFn: async () => {
      const { data, error } = await supabase!.auth.getUser();
      if (error) throw new Error('Please reconnect to check your account.');
      return {
        email: data.user?.email,
        google: data.user?.identities?.some((identity) => identity.provider === 'google'),
      };
    },
  });
  const emailLink = useMutation({
    mutationFn: async () => {
      if (!supabase) throw new Error('Account linking is available in the online Games preview.');
      const result = await supabase.auth.updateUser(
        { email: email.trim() },
        { emailRedirectTo: `${location.origin}/auth/callback` },
      );
      if (result.error)
        throw new Error(
          'The confirmation could not be sent. Check your email address and try again.',
        );
    },
    onSuccess: () => {
      setNotice('Check your email to confirm. Your player and history stay together.');
      setEmail('');
    },
  });
  const busy = emailLink.isPending;
  return (
    <section className="account-link" aria-label="Your Games account">
      <h3 className="heading-sm">{anonymous ? 'Keep your seat.' : 'Your account.'}</h3>
      <p className="small muted">
        {anonymous
          ? 'Save your player and game history across devices.'
          : identity.data?.email || 'Your player is connected.'}
      </p>
      {identity.data?.google ? (
        <p className="small">Google connected</p>
      ) : supabase && identity.isPending ? null : (
        <GoogleSignIn
          preserveGuest={preserveGuest}
          returnTo="/profile"
          conflictFromRedirect={confirmation === 'identity-exists'}
          onSignedIn={() => setNotice(accountNotices.connected)}
        />
      )}
      {anonymous ? (
        <form
          className="account-email"
          onSubmit={(event) => {
            event.preventDefault();
            setNotice('');
            emailLink.mutate();
          }}
        >
          <label className="field">
            Or confirm an email
            <input
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              maxLength={254}
              disabled={busy || !supabase}
            />
          </label>
          <Button
            variant="secondary"
            type="submit"
            pending={emailLink.isPending}
            disabled={!supabase || busy}
          >
            Send confirmation
          </Button>
        </form>
      ) : null}
      {!supabase ? (
        <p className="small muted">Account sign-in is available in the online Games preview.</p>
      ) : null}
      {notice ? (
        <p className="small profile-notice" role="status">
          {notice}
        </p>
      ) : null}
      {emailLink.error ? (
        <p className="error-note" role="alert">
          {emailLink.error.message}
        </p>
      ) : null}
    </section>
  );
}
