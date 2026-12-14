'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { roomAccessLost } from '../room-snapshot';
import { api } from '@/lib/session';
import { keys } from '@/shared/query-keys';
import { groupRoomCode } from '@/shared/room-invite';
import { ScreenBody, useOrigin } from './BigScreen';
import { joinLine } from './screen-layout';

/**
 * The table everyone can see, inside the room page, for a member without a seat while a
 * match runs (C9 "Watch now"): the big screen's public view, never anyone's cards. It
 * refreshes whenever the room's revision moves (the room page already follows it live)
 * and every few seconds otherwise; it opens no second realtime channel.
 */
export function WatchInline({
  id,
  code,
  revision,
}: {
  id: string;
  code: string;
  revision: number;
}) {
  const origin = useOrigin();
  const screen = useQuery({
    queryKey: [...keys.screen(id), revision],
    queryFn: () => api.screen(id),
    placeholderData: keepPreviousData,
    refetchInterval: 4000,
  });
  return (
    <div id="late-arrival-table" className="room-watch" aria-label="The table, as everyone sees it">
      {screen.data && !roomAccessLost(screen.error) ? (
        <ScreenBody room={screen.data} join={joinLine(origin, code, groupRoomCode)} />
      ) : (
        <p className="muted">
          {screen.isError ? 'The table can’t be shown right now.' : 'Finding the table…'}
        </p>
      )}
    </div>
  );
}
