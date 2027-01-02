'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/session';
import { SiteHeader } from '@/shared/SiteHeader';
import styles from './garage.module.css';

type Player = { id: string; name: string };

export function GarageEntry() {
  const [access, setAccess] = useState<Player | 'pending' | 'guest' | 'error'>(
    supabase ? 'pending' : 'guest',
  );
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let version = 0;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const request = ++version;
      if (!session || session.user.is_anonymous) {
        setAccess('guest');
        return;
      }
      setAccess((previous) =>
        typeof previous === 'object' && previous.id === session.user.id ? previous : 'pending',
      );
      // Only the verified identity crosses into the garage. Keep session tokens here.
      void client.auth
        .getUser(session.access_token)
        .then(({ data, error }) => {
          if (request !== version) return;
          const user = data.user;
          if (error || !user) {
            setAccess('error');
          } else if (user.is_anonymous || user.id !== session.user.id) {
            setAccess('guest');
          } else {
            const name = user.user_metadata?.full_name;
            setAccess({
              id: user.id,
              name:
                typeof name === 'string' && name.trim()
                  ? name.trim().replace(/\s+/g, ' ').slice(0, 40)
                  : 'Driver',
            });
          }
        })
        .catch(() => {
          if (request === version) setAccess('error');
        });
    });
    return () => {
      version++;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (typeof access !== 'object') return;
    function ready(event: MessageEvent) {
      const studio = frame.current?.contentWindow;
      if (
        !studio ||
        event.source !== studio ||
        event.origin !== location.origin ||
        event.data?.type !== 'bay06:ready' ||
        typeof access !== 'object'
      )
        return;
      studio.postMessage({ type: 'bay06:player', ...access }, location.origin);
    }
    window.addEventListener('message', ready);
    return () => window.removeEventListener('message', ready);
  }, [access]);

  if (typeof access === 'object') {
    return (
      <iframe
        ref={frame}
        key={access.id}
        className={styles.studio}
        title="Bay 06 garage"
        src="/bay06/studio/index.html"
        allow="fullscreen"
      />
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="page-width">
        <section className={styles.entry} aria-labelledby="bay06-title">
          <div>
            <h1 id="bay06-title">Bay 06</h1>
            {access === 'pending' ? (
              <p role="status">Opening the garage…</p>
            ) : (
              <>
                <p>
                  {access === 'error'
                    ? 'We couldn’t verify your Games account. Please sign in again.'
                    : 'Sign in to customise cars and save your builds in this browser.'}
                </p>
                <Link href="/sign-in?next=%2Fbay06" className="button button--primary button--md">
                  Sign in to enter
                </Link>
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
