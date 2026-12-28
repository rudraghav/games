import { ApiError, type Room } from '@games/api-client';

const PRESENCE_MS = 15_000;

/**
 * A heartbeat already returns the viewer's full room. Use that response for the
 * initial read and periodic reconciliation. Other refreshes, including broadcasts
 * and lobby polling, must never postpone the next presence update.
 */
export function roomReader(
  id: string,
  transport: {
    room(id: string): Promise<Room>;
    heartbeat(id: string): Promise<Room>;
  },
) {
  let due = 0;
  return {
    read(visible: boolean, now: number) {
      // Browser intervals can fire just before a fractional millisecond deadline.
      if (!visible || now + 2 < due) return transport.room(id);
      due = now + PRESENCE_MS;
      return transport.heartbeat(id);
    },
    delay(live: boolean, status: Room['status'] | undefined, now: number) {
      const nextBeat = due ? Math.max(100, due - now) : PRESENCE_MS;
      return live ? nextBeat : Math.min(nextBeat, status === 'playing' ? 4000 : 2000);
    },
  };
}

/** Public watchers never subscribe to the members-only room topic. */
export function watchDelay(room: Room | undefined, error: unknown) {
  if (error instanceof ApiError && error.status < 500 && error.status !== 429) return false;
  if (error) return error instanceof ApiError && error.status === 429 ? 10_000 : 3000;
  return room?.status === 'playing' && !room.paused ? 1000 : 2500;
}
