import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mapParty, mapPartyRun } from '../../../../packages/api-client/src/house-party';
import type { PartyRun, PartyRunGrant, RunCommand } from '@games/api-client';
import { connectRun } from '@/features/lounge/world/model/run-link';
import { loadLiveKit } from '@/features/lounge/world/model/livekit-loader';
import { TeamSession } from '@/features/lounge/world/model/team-run';

vi.mock('@/features/lounge/world/model/livekit-loader', () => ({ loadLiveKit: vi.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [me, mira, dev, runId, myLink, miraLink, devLink] = [1, 2, 3, 10, 21, 22, 23].map(id);
const names: Record<string, string> = { [me]: 'Asha', [mira]: 'Mira', [dev]: 'Dev' };
const links: Record<string, string> = { [me]: myLink, [mira]: miraLink, [dev]: devLink };
const team = (users: string[], inside = true, playing = false): PartyRun => ({
  id: runId,
  playing,
  seats: users.map((userId) => ({
    userId,
    name: names[userId],
    link: inside ? links[userId] : null,
  })),
});
const grant = (users: string[]): PartyRunGrant => ({
  url: 'wss://sample.livekit.cloud',
  token: 'secret-pass',
  link: myLink,
  run: team(users),
});
const pulse = (runs: PartyRun[]) => ({ runs, runsAvailable: true });

/** The relay's own SDK, without a network. */
class Room {
  static last: Room;
  handlers = new Map<string, (...args: never[]) => void>();
  sent: { bytes: Uint8Array; reliable: boolean; topic: string }[] = [];
  connected?: [string, string, unknown];
  gone = 0;
  localParticipant = {
    publishData: async (bytes: Uint8Array, o: { reliable: boolean; topic: string }) =>
      void this.sent.push({ bytes, ...o }),
  };
  constructor(readonly options: object) {
    Room.last = this;
  }
  on(event: string, handler: (...args: never[]) => void) {
    this.handlers.set(event, handler);
  }
  tell(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.(...(args as never[]));
  }
  async connect(url: string, token: string, options: unknown) {
    this.connected = [url, token, options];
  }
  async disconnect() {
    this.gone++;
  }
}
beforeEach(() => {
  vi.mocked(loadLiveKit)
    .mockReset()
    .mockResolvedValue({ Room, setLogLevel() {} } as never);
});

function session(answer: (command: RunCommand) => Promise<PartyRunGrant | null>) {
  const asked: RunCommand[] = [];
  const ask = (command: RunCommand) => {
    asked.push(command);
    return answer(command);
  };
  const value = new TeamSession(me, { ask, connect: connectRun });
  return { value, asked };
}

describe('what the party says about teams', () => {
  const wire = {
    zone: 'garden' as const,
    owner_id: mira,
    revision: 1,
    people: [],
    voice_available: false,
    voice_peers: null,
  };
  it('maps teams and gives none for an older server', () => {
    const seats = [{ user_id: mira, name: 'Mira', link: null }];
    const party = mapParty({
      ...wire,
      runs_available: true,
      runs: [{ id: runId, seats, playing: true }],
    });
    expect(party.runsAvailable).toBe(true);
    expect(party.runs).toEqual([team([mira], false, true)]);
    const { runs, runsAvailable } = mapParty(wire as never);
    expect([runs, runsAvailable]).toEqual([[], false]);
  });

  it('refuses another relay and never repeats the pass in an error', () => {
    const run = { id: runId, playing: false, seats: [{ user_id: me, name: 'Asha', link: myLink }] };
    const good = { url: 'wss://sample.livekit.cloud', token: 'secret-pass', link: myLink, run };
    expect(mapPartyRun(good)).toEqual(grant([me]));
    expect(mapPartyRun(null)).toBeNull();
    let said = '';
    try {
      mapPartyRun({ ...good, url: 'wss://elsewhere.example' });
    } catch (error) {
      said = String(error);
    }
    expect(said).toBe('Error: This run is unavailable.');
  });
});

describe('a run’s own data channel', () => {
  const open = (signal = new AbortController().signal) => connectRun({ ...grant([me]), signal });

  it('carries bytes one way or the other, only on its own topic, and reports who left', async () => {
    const link = await open();
    const room = Room.last;
    expect(room.connected).toEqual([
      'wss://sample.livekit.cloud',
      'secret-pass',
      { autoSubscribe: false },
    ]);
    const heard: [string, number[]][] = [];
    const left: string[] = [];
    link.onData((from, bytes) => heard.push([from, [...bytes]]));
    link.onLeave((who) => left.push(who));
    link.send(new Uint8Array([1]), false);
    link.send(new Uint8Array([2]), true);
    expect(room.sent.map(({ bytes, ...rest }) => [...bytes, ...Object.values(rest)])).toEqual([
      [1, false, 'last-local'],
      [2, true, 'last-local'],
    ]);
    const from = { identity: miraLink };
    room.tell('dataReceived', new Uint8Array([7]), from, 0, 'last-local');
    room.tell('dataReceived', new Uint8Array([8]), from, 0, 'something else');
    room.tell('dataReceived', new Uint8Array([9]), undefined, 0, 'last-local');
    room.tell('participantDisconnected', from);
    expect(heard).toEqual([[miraLink, [7]]]);
    expect(left).toEqual([miraLink]);
  });

  it('says once whether the party closed it or the network did, then stays quiet', async () => {
    for (const [reason, closed] of [
      [4, true],
      [5, true],
      [undefined, false],
      [9, false],
    ] as const) {
      const link = await open();
      const room = Room.last;
      const lost = vi.fn();
      const data = vi.fn();
      link.onLost(lost);
      link.onData(data);
      room.tell('disconnected', reason);
      room.tell('disconnected', reason);
      room.tell('dataReceived', new Uint8Array([7]), { identity: miraLink }, 0, 'last-local');
      link.send(new Uint8Array([1]), true);
      expect(lost.mock.calls).toEqual([[closed]]);
      expect(data).not.toHaveBeenCalled();
      expect(room.sent).toEqual([]);
    }
  });

  it('leaves no connection behind when it is cancelled or refused', async () => {
    const controller = new AbortController();
    const link = await open(controller.signal);
    const lost = vi.fn();
    link.onLost(lost);
    controller.abort();
    expect(Room.last.gone).toBe(1);
    expect(lost).not.toHaveBeenCalled();
    vi.spyOn(Room.prototype, 'connect').mockRejectedValueOnce(new Error('secret-pass'));
    await expect(open()).rejects.toThrow('Couldn’t reach your friends. Try again.');
    expect(Room.last.gone).toBe(1);
  });
});

describe('a guest’s place in a team', () => {
  it('mentions a friend’s new team once, and never your own or a full one', () => {
    const { value } = session(async () => null);
    expect(value.accept(pulse([]), 1)).toBeUndefined();
    expect(value.accept(pulse([team([me], false)]), 2)).toBeUndefined();
    expect(value.accept(pulse([]), 3)).toBeUndefined();
    expect(value.accept(pulse([team([mira], false)]), 4)).toEqual({
      message: 'Mira wants a team for Last Local.',
      team: runId,
    });
    expect(value.accept(pulse([team([mira, dev], false)]), 5)).toBeUndefined();
    const { value: late } = session(async () => null);
    expect(late.accept(pulse([team([mira], false, true)]), 1)).toBeUndefined();
    const { value: off } = session(async () => null);
    expect(off.accept({ runs: [team([mira], false)], runsAvailable: false }, 1)).toBeUndefined();
  });

  it('joins, follows the party’s list, and ignores a pulse from before the answer', async () => {
    const { value, asked } = session(async () => grant([mira, me]));
    const early = performance.now() - 1;
    expect(await value.enter(runId)).toBe(true);
    expect(await value.enter(runId)).toBe(false);
    const crew = value.snapshot().crew!;
    expect(crew.host).toBe(miraLink);
    const lost = vi.fn();
    crew.link.onLost(lost);
    value.accept(pulse([]), early);
    expect(lost).not.toHaveBeenCalled();
    const changed = vi.fn();
    crew.subscribe(changed);
    value.accept(pulse([team([mira, me, dev], true, true)]), performance.now() + 1);
    expect(changed).toHaveBeenCalledOnce();
    expect(crew.members().map((m) => m.name)).toEqual(['Mira', 'Asha', 'Dev']);
    expect(crew.busy()).toBe(true);
    // The party can know that a friend left before the relay notices.
    const left: string[] = [];
    crew.link.onLeave((who) => left.push(who));
    value.accept(pulse([team([mira, me])]), performance.now() + 1);
    expect(left).toEqual([devLink]);
    // Removed by the party: the game hears that it closed, and the pass goes back once.
    value.accept(pulse([]), performance.now() + 2);
    expect(lost.mock.calls).toEqual([[true]]);
    expect(value.snapshot().crew).toBe(crew);
    value.leave();
    expect(value.snapshot().crew).toBeNull();
    expect(asked.map((command) => command.action)).toEqual(['join', 'leave']);
  });

  it('closes its own connection before it tells the party', async () => {
    const order: string[] = [];
    const { value } = session(async ({ action }) => {
      if (action === 'leave') order.push('party told, closed ' + Room.last.gone);
      return grant([me]);
    });
    await value.enter();
    const crew = value.snapshot().crew!;
    expect(crew.host).toBe(crew.link.self);
    value.leave();
    value.leave();
    expect(order).toEqual(['party told, closed 1']);
  });

  it('gives the place back when you leave while still joining', async () => {
    let answer: (value: PartyRunGrant) => void = () => undefined;
    const { value, asked } = session(({ action }) =>
      action === 'leave'
        ? Promise.resolve(null)
        : new Promise((resolve) => {
            answer = resolve;
          }),
    );
    const joining = value.enter();
    expect(value.snapshot().joining).toBe(true);
    value.leave();
    answer(grant([me]));
    expect(await joining).toBe(false);
    expect(asked.at(-1)).toEqual({ action: 'leave', runId, link: myLink });
    expect(value.snapshot()).toMatchObject({ crew: null, joining: false });
    expect(loadLiveKit).not.toHaveBeenCalled();
  });

  it('says why it could not join and lets you try again', async () => {
    let fail = true;
    const { value } = session(async () => {
      if (fail) throw new Error('That team is full. Start another one.');
      return grant([me]);
    });
    expect(await value.enter(runId)).toBe(false);
    expect(value.snapshot()).toMatchObject({
      crew: null,
      joining: false,
      problem: 'That team is full. Start another one.',
    });
    fail = false;
    expect(await value.enter()).toBe(true);
    expect(value.snapshot().problem).toBe('');
  });

  it('marks a run once when it starts and ends, and a lost message does not matter', async () => {
    const { value, asked } = session(async ({ action }) => {
      if (action === 'play') throw new Error('offline');
      return grant([me]);
    });
    await value.enter();
    const crew = value.snapshot().crew!;
    crew.playing(false);
    crew.playing(true);
    crew.playing(true);
    expect(crew.busy()).toBe(true);
    crew.playing(false);
    expect(asked.map(({ action }) => action)).toEqual(['open', 'play', 'rest']);
  });
});
