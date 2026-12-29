'use client';
import { AlertSwitch, FriendRequests } from '@/shared/Friends';
import { useFriends } from '@/shared/use-friends';

/** People asking to be friends, and one offer: hear about the next party with Games closed. */
export function HomeFriends({ playerId }: { playerId: string }) {
  const friends = useFriends({ every: 60_000 }).data;
  if (!friends) return null;
  return (
    <>
      <FriendRequests requests={friends.requests} />
      {friends.friends.length ? <AlertSwitch playerId={playerId} offer /> : null}
    </>
  );
}
