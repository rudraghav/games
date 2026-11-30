'use client';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Modal } from '@games/ui';
import { supabase } from '@/lib/session';
import {
  accountNotices,
  continueWithGoogle,
  finishWithGoogleToken,
  rememberReturn,
  type GoogleOutcome,
} from '@/lib/account-auth';

const noSubscription = () => () => {};
/** Google's button can run here: null while rendering on the server. */
function useGoogleButton() {
  return useSyncExternalStore(
    noSubscription,
    () =>
      Boolean(supabase && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) &&
      location.origin === process.env.NEXT_PUBLIC_GOOGLE_ORIGIN,
    () => null,
  );
}

/**
 * Continue with Google, one way everywhere: Google's own button on the production site
 * (Google then names the Games site), the redirect flow elsewhere. A guest with saved
 * play links Google and keeps its games; a Google account that already has a player
 * offers that player instead of an error.
 */
export function GoogleSignIn({
  preserveGuest,
  returnTo,
  conflictFromRedirect = false,
  onSignedIn,
}: {
  preserveGuest: boolean;
  /** The page to come back to after a redirect sign-in. */
  returnTo: string | null;
  /** The redirect came back saying this Google account already has a player. */
  conflictFromRedirect?: boolean;
  onSignedIn: (outcome: Exclude<GoogleOutcome, 'conflict'>) => void;
}) {
  const cache = useQueryClient();
  const slot = useRef<HTMLDivElement>(null);
  const available = useGoogleButton();
  const [buttonFailed, setButtonFailed] = useState(false);
  const mode =
    available === null ? 'checking' : available && !buttonFailed ? 'google-button' : 'redirect';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState<{ token: string; nonce: string } | null>(null);
  const [conflictOpen, setConflictOpen] = useState(conflictFromRedirect);

  async function finish(outcome: GoogleOutcome, token?: { token: string; nonce: string }) {
    if (outcome === 'conflict') {
      setConflict(token ?? null);
      setConflictOpen(true);
      return;
    }
    setConflictOpen(false);
    setConflict(null);
    await cache.invalidateQueries();
    onSignedIn(outcome);
  }

  async function withToken(token: string, nonce: string, existingAccount = false) {
    if (!supabase) return;
    setBusy(true);
    setError('');
    try {
      const outcome = await finishWithGoogleToken(supabase.auth, {
        token,
        nonce,
        preserveGuest,
        existingAccount,
      });
      await finish(outcome, { token, nonce });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : accountNotices.failed);
    } finally {
      setBusy(false);
    }
  }

  async function redirect(existingAccount = false) {
    if (!supabase) return;
    setBusy(true);
    setError('');
    try {
      rememberReturn(returnTo);
      await continueWithGoogle(supabase.auth, {
        origin: location.origin,
        preserveGuest,
        existingAccount,
      });
      // The browser is leaving for Google; stay busy until it does.
    } catch (failure) {
      setBusy(false);
      setError(failure instanceof Error ? failure.message : accountNotices.failed);
    }
  }

  const onToken = useEffectEvent((token: string, nonce: string) => {
    void withToken(token, nonce);
  });

  useEffect(() => {
    const parent = slot.current;
    if (!available || !parent) return;
    let live = true;
    const width = Math.round(Math.min(400, Math.max(220, parent.clientWidth || 320)));
    // Google's loader is fetched only where its button can run.
    import('@/lib/google-identity')
      .then(({ renderGoogleButton }) =>
        renderGoogleButton(
          parent,
          {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            logo_alignment: 'left',
            width,
          },
          (token, nonce) => {
            if (live) onToken(token, nonce);
          },
        ),
      )
      .catch(() => {
        if (live) setButtonFailed(true);
      });
    return () => {
      live = false;
    };
  }, [available]);

  return (
    <div className="google-sign-in">
      <div
        ref={slot}
        className="google-sign-in__button"
        hidden={mode === 'redirect'}
        aria-busy={busy || undefined}
      />
      {mode === 'redirect' ? (
        <Button
          variant="secondary"
          disabled={!supabase || busy}
          pending={busy}
          onClick={() => void redirect()}
        >
          Continue with Google
        </Button>
      ) : null}
      {mode === 'google-button' && busy ? (
        <p className="small muted" role="status">
          Signing you in…
        </p>
      ) : null}
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : null}
      <Modal
        open={conflictOpen}
        onOpenChange={(open) => {
          setConflictOpen(open);
          if (!open) setConflict(null);
        }}
        title="You already have a player"
        description="This Google account already has a Games player. Switch to it to play as that player here. Games you played as a guest on this device stay with the guest and won’t move over."
      >
        <div className="hero-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setConflictOpen(false);
              setConflict(null);
            }}
          >
            Keep playing as a guest
          </Button>
          <Button
            pending={busy}
            onClick={() => {
              if (conflict) void withToken(conflict.token, conflict.nonce, true);
              else void redirect(true);
            }}
          >
            Switch to my player
          </Button>
        </div>
      </Modal>
    </div>
  );
}
