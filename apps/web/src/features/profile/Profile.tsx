'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { Avatar, Button } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import { api } from '@/lib/session';
import type { AccountNotice } from '@/lib/account-auth';
import { SiteHeader } from '@/shared/SiteHeader';
import { keys } from '@/shared/query-keys';
import { rememberPlayer } from '@/shared/player-preferences';
import { PhotoField } from '@/shared/PhotoField';
import { AlertSwitch, FriendList } from '@/shared/Friends';
import { UsernameField } from '@/shared/UsernameField';
import { AccountSection } from './AccountSection';
import { historyResult } from './history-result';
import { gamePath, readingPath, roomPath } from '@/shared/game-paths';

export function ProfileScreen({ confirmation }: { confirmation?: AccountNotice }) {
  const cache = useQueryClient();
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me() });
  const [name, setName] = useState<string>();
  const [avatar, setAvatar] = useState<number>();
  const [notice, setNotice] = useState('');
  const displayName = name ?? me.data?.profile?.name ?? '';
  const chosenAvatar = avatar ?? me.data?.profile?.avatar ?? 0;
  const save = useMutation({
    mutationFn: () => api.profile(displayName.trim(), chosenAvatar),
    onSuccess: () => {
      rememberPlayer(displayName.trim(), chosenAvatar);
      void cache.invalidateQueries({ queryKey: keys.me });
      setNotice('Looking good. Your profile is saved.');
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    setNotice('');
    save.mutate();
  }
  return (
    <>
      <SiteHeader />
      <main className="profile-page page-width">
        <div className="profile-intro">
          <h1 className="hero-title">Your profile</h1>
          <p className="muted">Manage your name and account.</p>
          <Link
            href="/rewards"
            className="button button--secondary button--md profile-rewards-link"
          >
            <Award size={17} aria-hidden="true" />
            Progress and rewards
          </Link>
        </div>
        {me.isPending ? (
          <p className="muted">Loading profile…</p>
        ) : me.error ? (
          <p className="error-note" role="alert">
            {me.error.message}
          </p>
        ) : (
          <div className="profile-grid">
            <section className="profile-card">
              <h2 className="heading-md">Player details</h2>
              <form onSubmit={submit}>
                <label className="field">
                  Your name
                  <input
                    className="input"
                    value={displayName}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={30}
                    required
                    autoComplete="nickname"
                  />
                </label>
                <div className="avatar-options" role="group" aria-label="Your avatar colour">
                  {Array.from({ length: 8 }, (_, i) => (
                    <button
                      className="avatar-option"
                      type="button"
                      key={i}
                      aria-label={`Avatar colour ${i + 1}`}
                      aria-pressed={chosenAvatar === i}
                      onClick={() => setAvatar(i)}
                    >
                      <Avatar
                        name={displayName || 'You'}
                        seed={i}
                        frame={me.data?.profile?.frame}
                      />
                    </button>
                  ))}
                </div>
                <Button type="submit" pending={save.isPending}>
                  Save profile
                </Button>
              </form>
              <div className="profile-username">
                <h3 className="heading-sm">Your photo</h3>
                <PhotoField />
              </div>
              <div className="profile-username">
                <h3 className="heading-sm">Let friends find you</h3>
                <UsernameField
                  username={me.data?.profile?.username ?? null}
                  unavailable={
                    me.data?.profile ? undefined : 'Save your name first, then choose a username.'
                  }
                />
              </div>
              {me.data?.profile ? (
                <div className="profile-username" id="friends">
                  <h3 className="heading-sm">Friends</h3>
                  <FriendList />
                  <AlertSwitch playerId={me.data.profile.id} />
                </div>
              ) : null}
              <AccountSection
                anonymous={me.data?.anonymous ?? true}
                preserveGuest={Boolean(me.data?.profile)}
                confirmation={confirmation}
              />
              {notice ? (
                <p className="small profile-notice" role="status">
                  {notice}
                </p>
              ) : null}
              {save.error ? (
                <p className="error-note" role="alert">
                  {save.error.message}
                </p>
              ) : null}
            </section>
            <section className="profile-card">
              <h2 className="heading-md">Your history</h2>
              <div className="match-history">
                {me.data?.history.length ? (
                  me.data.history.map((match) => (
                    <Link
                      className="history-row"
                      key={match.id}
                      href={
                        match.gameId === 'tarot'
                          ? readingPath(match.id)
                          : ['roulette', 'slots'].includes(match.gameId)
                            ? `${gamePath(match.gameId)}/results/${encodeURIComponent(match.id)}`
                            : roomPath({ id: match.roomId, gameId: match.gameId })
                      }
                    >
                      <div>
                        <strong>{gameById(match.gameId).name}</strong>
                        <span className="small muted">
                          {new Intl.DateTimeFormat('en', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }).format(new Date(match.createdAt * 1000))}
                        </span>
                      </div>
                      <span>
                        {historyResult(
                          gameById(match.gameId),
                          match.score,
                          match.winners.includes(me.data.profile?.id || ''),
                        )}
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="history-empty">
                    <span>✳</span>
                    <h3>No matches yet.</h3>
                    <p className="small muted">Completed games and readings appear here.</p>
                    <Link href="/" className="button button--secondary button--md">
                      Find your game
                    </Link>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </>
  );
}
