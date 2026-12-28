import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type Room } from '@games/api-client';
import { roomChanges } from '@/shared/room-changes';
import { roomReader, watchDelay } from '@/features/room/room-refresh';

const playing = { status: 'playing', revision: 1 } as Room;
const transport = () => ({
  room: vi.fn().mockResolvedValue(playing),
  heartbeat: vi.fn().mockResolvedValue(playing),
});

function channel() {
  let current = 10;
  const reads = {
    revision: () => current,
    refreshing: vi.fn(() => false),
    saving: vi.fn(() => false),
    visible: vi.fn(() => true),
    refresh: vi.fn(async () => true),
  };
  const changes = roomChanges('one', reads);
  return {
    ...changes,
    reads,
    accept(version: number) {
      current = version;
    },
    signal(version: number) {
      changes.changed({ roomId: 'one', version });
    },
  };
}

afterEach(() => vi.useRealTimers());

describe('room reads', () => {
  it('reconciles a live minute from four heartbeat responses without parallel GETs', async () => {
    const api = transport();
    const reader = roomReader('one', api);
    for (let now = 0; now < 60_000; now += reader.delay(true, 'playing', now)) {
      await expect(reader.read(true, now)).resolves.toBe(playing);
    }
    expect(api.heartbeat).toHaveBeenCalledTimes(4);
    expect(api.room).not.toHaveBeenCalled();
  });

  it('preserves a presence deadline during bursts, fallback and a hidden tab', () => {
    const api = transport();
    const reader = roomReader('one', api);
    void reader.read(true, 0);
    for (const now of [1200, 4100, 8400, 14_000]) void reader.read(true, now);
    expect(reader.delay(false, 'playing', 12_000)).toBe(3000);
    expect(reader.delay(false, undefined, 12_000)).toBe(2000);
    expect(reader.delay(true, 'playing', 14_000)).toBe(1000);
    void reader.read(false, 16_000);
    expect(api.heartbeat).toHaveBeenCalledTimes(1);
    void reader.read(true, 17_000);
    expect(api.heartbeat).toHaveBeenCalledTimes(2);
    expect(api.room).toHaveBeenCalledTimes(5);
  });

  it('never trusts another room, a stale revision or an unvalidated hint', () => {
    const c = channel();
    c.changed({ roomId: 'other', version: 11 });
    c.changed({ roomId: 'one', version: '11' });
    c.changed({ roomId: 'one', version: Infinity });
    c.changed(null);
    c.signal(10);
    c.signal(9);
    expect(c.reads.refresh).not.toHaveBeenCalled();
    c.reconnect();
    expect(c.reads.refresh).toHaveBeenCalledTimes(1);
  });

  it('collapses a burst covered by the first response', async () => {
    const c = channel();
    for (let revision = 11; revision <= 50; revision++) c.signal(revision);
    c.accept(50);
    await Promise.resolve();
    expect(c.reads.refresh).toHaveBeenCalledTimes(1);
  });

  it('follows up once when a read predates the latest change', async () => {
    const c = channel();
    c.signal(11);
    c.signal(12);
    c.signal(13);
    c.accept(12);
    await Promise.resolve();
    expect(c.reads.refresh).toHaveBeenCalledTimes(2);
    c.accept(13);
    await Promise.resolve();
    expect(c.reads.refresh).toHaveBeenCalledTimes(2);
  });

  it('recovers a hint that arrived during an older scheduled read', async () => {
    const c = channel();
    c.reads.refreshing.mockReturnValueOnce(true);
    c.signal(11);
    await Promise.resolve();
    expect(c.reads.refresh).toHaveBeenCalledTimes(2);
  });

  it('skips own echoes but bounds the wait for an unresolved move', async () => {
    vi.useFakeTimers();
    const c = channel();
    c.reads.saving.mockReturnValue(true);
    c.signal(11);
    c.accept(11);
    await vi.advanceTimersByTimeAsync(80);
    expect(c.reads.refresh).not.toHaveBeenCalled();
    c.signal(12);
    await vi.advanceTimersByTimeAsync(80);
    expect(c.reads.refresh).toHaveBeenCalledTimes(1);
    c.signal(13);
    c.stop();
    await vi.advanceTimersByTimeAsync(80);
    expect(c.reads.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not loop on refusal or schedule reads after teardown', async () => {
    const c = channel();
    c.reads.visible.mockReturnValueOnce(false);
    c.signal(11);
    expect(c.reads.refresh).not.toHaveBeenCalled();
    c.reads.refresh.mockResolvedValue(false);
    c.signal(12);
    c.signal(13);
    await Promise.resolve();
    c.stop();
    c.signal(14);
    c.reconnect();
    expect(c.reads.refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps active public play responsive and stops polling after a refusal', () => {
    expect(watchDelay(playing, null)).toBe(1000);
    expect(watchDelay({ ...playing, paused: true }, null)).toBe(2500);
    expect(watchDelay({ ...playing, status: 'finished' }, null)).toBe(2500);
    expect(watchDelay(playing, new Error('offline'))).toBe(3000);
    expect(watchDelay(playing, new ApiError(429, 'busy'))).toBe(10_000);
    expect(watchDelay(playing, new ApiError(403, 'closed'))).toBe(false);
  });
});
