import { describe, expect, it, vi } from 'vitest';
import { mapParty } from '@games/api-client/house-party';
import type { components } from '@games/api-client/wire';
import { Visit, partyWorld } from '@/features/lounge/world/model/party-visit';
import {
  DanceClock,
  DanceSession,
  type DanceStep,
} from '@/features/lounge/world/model/party-dance';

type View = components['schemas']['PartyView'];
const me = {
  id: 'b84b8427-86af-47c8-99ee-a9eaa3d79405',
  name: 'Mira',
  avatar: 1,
  frame: null,
  x: 0,
  z: 2,
  held: null,
  cue: null,
  cue_id: null,
  cue_for_you: false,
};
const other = { ...me, id: 'e791f921-b979-4abc-ad30-16c4528d6347', name: 'Dev', x: 1.5 };
const room: View = {
  zone: 'garden',
  owner_id: me.id,
  revision: 1,
  people: [me, other],
  voice_available: false,
  runs_available: false,
  voice_peers: null,
};
function boot() {
  const world = partyWorld('garden', me, 0);
  const visit = new Visit(world, 'garden');
  const session = new DanceSession(world);
  const pulse = (time: number, remote: DanceStep | null, echo: DanceStep | null = null) => {
    const data = mapParty({
      ...room,
      beat_ms: time % 8000,
      people: [
        { ...me, dance: echo },
        { ...other, dance: remote },
      ],
    });
    visit.accept(data, time);
    return session.accept(data, time, time + 10);
  };
  return { world, session, pulse };
}
function audio() {
  return { start: vi.fn(async () => true), update: vi.fn(), stop: vi.fn() };
}

describe('Voluntary party dancing', () => {
  it('validates generated fields, rejects bad phases, strips unknown data and tolerates an older host', () => {
    expect(mapParty(room).beatMs).toBeNull();
    const party = mapParty({
      ...room,
      beat_ms: 0,
      people: [{ ...other, dance: 'spin', cue: 'wave', cue_id: 'hello' }],
    });
    expect(party.people[0]).toMatchObject({ dance: 'spin', cue: 'wave', cueId: 'hello' });
    expect(mapParty({ ...room, people: [{ ...other, dance: 'spin' }] }).people[0].dance).toBeNull();
    for (const beat_ms of [0.1, -1, 8000, Infinity]) {
      expect(() => mapParty({ ...room, beat_ms })).toThrow();
    }
    const invalid = { ...other, dance: 'auto' };
    expect(() => mapParty({ ...room, beat_ms: 3, people: [invalid] } as View)).toThrow();
  });

  it('aligns devices with unrelated clocks, crosses the bar smoothly and ignores delayed samples', () => {
    const one = new DanceClock();
    const two = new DanceClock();
    one.sync(7990, 10, 30);
    two.sync(790, 29000, 29040);
    expect(one.beat(30)).toBeCloseTo(0);
    expect(one.beat(820)).toBeCloseTo(two.beat(29020));
    one.sync(7999, 8010, 8030);
    expect(one.beat(8030)).toBeLessThan(0.01);
    one.sync(1000, 9010, 10500);
    expect(one.beat(12030)).toBeCloseTo(8, 1);
    expect(one.beat(8000030)).toBeCloseTo(0, 1);
  });

  it('shares a clock for matched gestures without moving feet or forcing a step', () => {
    const { world, session, pulse } = boot();
    const from = { ...world.position };
    session.choose('spin');
    expect(session.snapshot().step).toBeNull();
    pulse(7970, 'sway');
    expect(world.danceStep(me.id)).toBeUndefined();
    expect(world.danceStep(other.id)).toBe('sway');
    session.choose('sway');
    expect(world.danceStep(me.id)).toBe('sway');
    expect(world.danceBeat(8350)).toEqual(session.beat(8350));
    expect(world.position).toEqual(from);
    session.choose(null);
    pulse(9020, 'spin', 'sway');
    expect(world.danceStep(me.id)).toBeUndefined();
    expect(world.danceStep(other.id)).toBe('spin');
    pulse(9990, null);
    expect(world.danceStep(other.id)).toBeUndefined();
  });

  it('offers a group dance once, suppresses repeated starts and never auto-joins', () => {
    const { session, pulse } = boot();
    expect(pulse(1000, 'sway')).toBeUndefined();
    pulse(2000, null);
    expect(pulse(3100, 'bounce')?.id).toBe(other.id);
    expect(pulse(4200, 'spin')).toBeUndefined();
    pulse(5300, null);
    expect(pulse(6400, 'spin')).toBeUndefined();
    pulse(35000, null);
    expect(pulse(36100, 'sway')?.id).toBe(other.id);
    expect(session.snapshot().step).toBeNull();
    session.choose('spin');
    pulse(72000, null);
    expect(pulse(73100, 'bounce')).toBeUndefined();
  });

  it('drops absent guests, step, permission and sound on stale or expired visits', async () => {
    const { world, session, pulse } = boot();
    const time = Math.floor(performance.now());
    pulse(time, 'sway');
    const bus = audio();
    await session.hear(bus);
    expect(bus.update).toHaveBeenCalledTimes(1);
    session.choose('spin');
    session.accept(mapParty({ ...room, people: [me], beat_ms: 1 }), time + 10, time + 20);
    expect(world.danceStep(other.id)).toBeUndefined();
    session.expire(time + 9600);
    expect(session.snapshot()).toEqual({ available: false, step: null, audio: 'off' });
    expect(bus.stop).toHaveBeenCalledOnce();
    expect(world.danceStep(me.id)).toBeUndefined();
    session.accept(mapParty({ ...room, beat_ms: 2 }), time, time + 9500);
    expect(session.snapshot().available).toBe(false);
    pulse(time + 10100, 'spin');
    expect(session.snapshot().audio).toBe('off');
    expect(bus.start).toHaveBeenCalledOnce();
    session.clear();
  });

  it('cannot restore sound after an outstanding start resolves on a hidden page', async () => {
    const { session, pulse } = boot();
    const bus = audio();
    const pending = Promise.withResolvers<boolean>();
    bus.start.mockReturnValueOnce(pending.promise);
    pulse(Math.floor(performance.now()), 'spin');
    const start = session.hear(bus);
    expect(session.snapshot().audio).toBe('starting');
    session.clear();
    pending.resolve(true);
    await start;
    expect(bus.stop).toHaveBeenCalledOnce();
    expect(bus.update).not.toHaveBeenCalled();
    expect(session.snapshot().audio).toBe('off');
  });

  it('keeps a silent dance available after playback denial and allows retry', async () => {
    const { session, pulse } = boot();
    const bus = audio();
    pulse(Math.floor(performance.now()), 'bounce');
    session.choose('sway');
    bus.start.mockResolvedValueOnce(false);
    await session.hear(bus);
    expect(session.snapshot()).toMatchObject({ step: 'sway', audio: 'failed' });
    await session.hear(bus);
    expect(session.snapshot().audio).toBe('on');
    expect(bus.update.mock.calls[0][2]).toHaveLength(2);
    session.mute();
    expect(bus.stop).toHaveBeenCalledTimes(2);
    expect(session.snapshot()).toMatchObject({ step: 'sway', audio: 'off' });
    session.clear();
  });
});
