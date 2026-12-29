import { describe, expect, it, vi } from 'vitest';

import { pack, unpack } from '@/games/last-local/duo-bytes';
import {
  BUILD,
  crewTalk,
  hostRun,
  joinRun,
  type Crew,
  type RunLink,
} from '@/games/last-local/duo-crew';
import { createDuo, partnerBot, stepDuo } from '@/games/last-local/duo-sim';
import { encodeInput, idle, projectDuo } from '@/games/last-local/duo-wire';
import { random, type SimState } from '@/games/last-local/sim-model';
import type { Input } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

const dt = 1 / 60;

/** A pretend relay: messages take time, some of them never arrive, and sure ones always do. */
function network(delay = 0, loss = 0) {
  let clock = 0;
  const dice = { seed: 9 } as SimState;
  type End = RunLink & {
    data: Set<(from: string, bytes: Uint8Array) => void>;
    leave: Set<(who: string) => void>;
    lost: Set<(closed: boolean) => void>;
    sent: { bytes: number; count: number };
  };
  const ends = new Map<string, End>();
  let post: { at: number; to: string; from: string; bytes: Uint8Array }[] = [];
  const listen = <T,>(set: Set<T>, listener: T) => {
    set.add(listener);
    return () => void set.delete(listener);
  };
  return {
    now: () => clock,
    join(self: string): End {
      const end: End = {
        self,
        data: new Set(),
        leave: new Set(),
        lost: new Set(),
        sent: { bytes: 0, count: 0 },
        send(bytes, sure) {
          end.sent.bytes += bytes.length;
          end.sent.count++;
          for (const to of ends.keys())
            if (to !== self && (sure || random(dice) >= loss))
              post.push({ at: clock + delay, to, from: self, bytes: bytes.slice() });
        },
        onData: (listener) => listen(end.data, listener),
        onLeave: (listener) => listen(end.leave, listener),
        onLost: (listener) => listen(end.lost, listener),
      };
      ends.set(self, end);
      return end;
    },
    drop(who: string) {
      const gone = ends.get(who);
      ends.delete(who);
      gone?.lost.forEach((listener) => listener(false));
      for (const end of ends.values()) end.leave.forEach((listener) => listener(who));
    },
    run(ms: number) {
      clock += ms;
      const due = post.filter((item) => item.at <= clock);
      post = post.filter((item) => item.at > clock);
      for (const { to, from, bytes } of due)
        ends.get(to)?.data.forEach((listener) => listener(from, bytes));
    },
  };
}

const names = ['Asha', 'Bo', 'Chi', 'Dev'];
function crew(count: number, delay = 0, loss = 0) {
  const net = network(delay, loss);
  const links = names.slice(0, count).map((name) => net.join(name.toLowerCase()));
  const events: string[] = [];
  const guests: {
    s: NonNullable<ReturnType<typeof joinRun>>['s'];
    session: ReturnType<typeof hostRun>['session'];
  }[] = [];
  const nameOf = (link: string) => names.find((name) => name.toLowerCase() === link) ?? '?';
  links.slice(1).forEach((link, i) => {
    const off = link.onData((from, bytes) => {
      const start = unpack(bytes);
      if (start?.type !== 'start' || from !== 'asha') return;
      off();
      guests[i] = joinRun({
        link,
        host: 'asha',
        start,
        nameOf,
        now: net.now,
        onPause: (on) => events.push(`${link.self} pause ${on}`),
        onError: (reason) => events.push(`${link.self}: ${reason}`),
      })!;
    });
  });
  const host = hostRun({
    link: links[0],
    seats: links.map((link, i) => ({ link: link.self, name: names[i], gun: guns[i * 3] })),
    pace: 'classic',
    seed: 11,
    match: 1,
    now: net.now,
    onPause: (on) => events.push(`asha pause ${on}`),
  });
  let time = 0;
  /** One step on every screen. Inputs are in seat order. */
  const step = (inputs: Input[] = []) => {
    time++;
    net.run(1000 / 60);
    host.session.sample(host.s, inputs[0] ?? idle, dt);
    guests.forEach((guest, i) => guest?.session.sample(guest.s, inputs[i + 1] ?? idle, dt));
  };
  const run = (steps: number, inputs?: Input[]) => {
    for (let i = 0; i < steps; i++) step(inputs);
  };
  return { net, links, host, guests, events, step, run, time: () => time };
}
/** Nothing on the field, so only the players matter. */
function empty({ host }: ReturnType<typeof crew>) {
  host.s.enemies.length = host.s.pickups.length = 0;
  host.s.toSpawn = 0;
  host.s.remaining = 1;
}

describe('frames as bytes', () => {
  function busy() {
    const d = createDuo([guns[0], guns[9], guns[18], guns[27]], 3, 'siege');
    for (let i = 0; i < 60 * 20; i++)
      stepDuo(
        d,
        d.players.reduce<Input[]>((all, p) => {
          all[p.id] = partnerBot(d, p.id);
          return all;
        }, []),
        dt,
      );
    return d;
  }

  it('brings back what was sent, and is much smaller than JSON', () => {
    const { s } = busy();
    const frame = projectDuo(s);
    const bytes = pack('frame', {
      match: 3,
      count: 70_000,
      heard: [0, 5, 65_535, 2],
      frame,
      past: [],
    });
    const back = unpack(bytes);
    if (back?.type !== 'frame') throw new Error('No frame came back.');
    expect(back).toMatchObject({ match: 3, count: 70_000, heard: [0, 5, 65_535, 2] });
    expect(back.frame.enemies).toHaveLength(frame.enemies.length);
    expect(frame.enemies.length).toBeGreaterThan(20);
    frame.enemies.forEach((row, i) => {
      const got = back.frame.enemies[i];
      expect(got.slice(0, 3)).toEqual(row.slice(0, 3));
      expect(got[3]).toBe(row[3]);
      expect(got[4]).toBe(row[4]);
      expect(Math.abs(got[9] - row[9])).toBeLessThan(1000);
    });
    back.frame.players.forEach((p, i) => {
      const sent = frame.players[i];
      expect(p.id).toBe(sent.id);
      expect(p.x).toBeCloseTo(sent.x, 2);
      expect(p.primary).toEqual(sent.primary);
      expect(p.backup).toEqual(sent.backup);
    });
    expect(back.frame.cues.map((cue) => cue.type)).toEqual(frame.cues.map((cue) => cue.type));
    expect(bytes.length).toBeLessThan(JSON.stringify(frame).length / 2);
  });

  it('refuses anything cut short, too long, padded or out of range, and never throws', () => {
    const { s } = busy();
    const bytes = pack('frame', {
      match: 1,
      count: 1,
      heard: [0, 0],
      frame: projectDuo(s),
      past: [],
    });
    for (let end = 0; end < bytes.length; end += 7)
      expect(unpack(bytes.slice(0, end))).toBeUndefined();
    expect(unpack(new Uint8Array([...bytes, 0]))).toBeUndefined();
    expect(unpack(new Uint8Array(40_000))).toBeUndefined();
    const dice = { seed: 4 } as SimState;
    for (let i = 0; i < 4000; i++) {
      const broken = bytes.slice();
      for (let n = 0; n < 4; n++)
        broken[Math.floor(random(dice) * broken.length)] = Math.floor(random(dice) * 256);
      const read = unpack(broken);
      if (read?.type !== 'frame') continue;
      expect(read.frame.players.length).toBeLessThanOrEqual(4);
      for (const p of read.frame.players) {
        expect(p.x).toBeLessThanOrEqual(40);
        expect(p.y).toBeLessThanOrEqual(30);
      }
      for (const cue of read.frame.cues) expect(cue.text ?? '').not.toMatch(/[<>&]/);
    }
    expect(unpack(pack('hello', { build: 1, gun: guns[2].id, ask: true }))).toEqual({
      type: 'hello',
      build: 1,
      ask: true,
      gun: guns[2].id,
    });
    expect(() => pack('hello', { build: 1, gun: 'made-up', ask: true })).toThrow();
  });
});

describe('a run over the link', () => {
  it('seats everyone, names their friends and shows the same game', () => {
    const c = crew(4, 40);
    c.run(120);
    expect(c.guests.map((g) => g.s.player.id)).toEqual([1, 2, 3]);
    expect(c.guests[0].s.team!.map((p) => p.name)).toEqual(['Asha', 'Chi', 'Dev']);
    expect(c.host.s.team!.map((p) => p.name)).toEqual(['Bo', 'Chi', 'Dev']);
    expect(c.guests[2].s.player.primary!.gun).toBe(guns[9]);
    expect(c.host.s.time).toBeGreaterThan(1);
    expect(c.host.s.time - c.guests[0].s.time).toBeLessThan(0.2);
    expect(c.guests[1].s.enemies.length).toBeGreaterThan(0);
  });

  it('moves a guest at once and agrees with the host, with 150 ms of delay and lost messages', () => {
    const c = crew(2, 75, 0.1);
    c.run(60);
    empty(c);
    c.run(30);
    const [guest] = c.guests;
    const from = guest.s.player.x;
    const right = { ...idle, mx: 1 };
    c.step([idle, right]);
    c.step([idle, right]);
    expect(guest.s.player.x).toBeGreaterThan(from);
    let worst = 0;
    let last = guest.s.player.x;
    for (let i = 0; i < 90; i++) {
      c.step([idle, right]);
      worst = Math.max(worst, Math.abs(guest.s.player.x - last - 5.8 * dt));
      last = guest.s.player.x;
    }
    // Smooth: no step is off by more than a sixteenth of a player's width.
    expect(worst).toBeLessThan(0.05);
    c.run(60);
    const real = c.host.s.team![0];
    expect(guest.s.player.x).toBeCloseTo(real.x, 1);
    expect(guest.s.player.y).toBeCloseTo(real.y, 1);
  });

  it('never loses a press, and dodges once, even when most messages are lost', () => {
    const c = crew(2, 60, 0.6);
    c.run(90);
    empty(c);
    const [guest] = c.guests;
    const mate = () => c.host.s.team![0];
    const start = { x: mate().x, y: mate().y };
    c.step([idle, { ...idle, my: 1, dash: true, dashAngle: Math.PI / 2 }]);
    expect(guest.s.player.dashTime).toBeGreaterThan(0);
    c.run(60);
    const moved = Math.hypot(mate().x - start.x, mate().y - start.y);
    expect(moved).toBeGreaterThan(2);
    expect(moved).toBeLessThan(3.6);
    expect(guest.s.player.y).toBeCloseTo(mate().y, 1);
    c.step([idle, { ...idle, swap: true }]);
    c.run(40);
    expect(mate().sidearm).toBe(true);
  });

  it('fires a guest’s gun on the host and shows it near the guest', () => {
    const c = crew(2, 75);
    c.run(60);
    empty(c);
    const [guest] = c.guests;
    const fire = { ...idle, mx: 1, ax: 1, fire: true };
    const at: number[] = [];
    for (let i = 0; i < 60; i++) {
      c.step([idle, fire]);
      for (const cue of guest.s.cues)
        if (cue.type === 'shot' && cue.owner === 1) at.push(Math.abs(cue.x - guest.s.player.x));
    }
    expect(at.length).toBeGreaterThan(3);
    expect(Math.max(...at)).toBeLessThan(1.6);
    expect(c.host.s.run.volleys).toBeGreaterThan(3);
  });

  it('stops everyone while one player is away, then plays on without them after a minute', () => {
    const c = crew(3, 20);
    c.run(60);
    c.guests[0].session.pause(true);
    c.run(5);
    expect(c.events).toEqual(['asha pause true', 'chi pause true']);
    const { time } = c.host.s;
    c.run(60 * 30);
    expect(c.host.s.time).toBe(time);
    c.guests[0].session.pause(false);
    c.run(20);
    expect(c.host.s.time).toBeGreaterThan(time);
    expect(c.events.slice(2)).toEqual(['asha pause false', 'chi pause false']);
    c.guests[0].session.pause(true);
    c.run(60 * 61);
    expect(c.host.s.team!.map((p) => p.name)).toEqual(['Chi']);
    expect(c.guests[1].s.team!.map((p) => p.name)).toEqual(['Asha']);
    expect(c.host.s.time).toBeGreaterThan(time + 0.5);
    expect(c.events.at(-1)).toBe('bo: You were away for a while, so the run went on without you.');
  });

  it('plays on when a guest leaves, and ends for guests when the host leaves', () => {
    const c = crew(3, 20);
    c.run(60);
    c.net.drop('bo');
    const said: string[] = [];
    for (let i = 0; i < 20; i++) {
      c.step();
      said.push(...c.guests[1].s.cues.flatMap((cue) => cue.text ?? []));
    }
    expect(said).toContain('Bo left the run');
    expect(c.events).toEqual(['bo: Your connection dropped, so you left the run.']);
    expect(c.host.s.team).toHaveLength(1);
    c.net.drop('asha');
    c.run(5);
    expect(c.events.at(-1)).toBe('chi: Asha left, so the run ended.');
  });

  it('believes only the host about the game, and only seated players about controls', () => {
    const c = crew(3, 0);
    c.run(30);
    const stranger = c.net.join('eve');
    const fake = projectDuo(c.host.s);
    fake.over = true;
    fake.time += 50;
    const lie = pack('frame', { match: 1, count: 9999, heard: [0, 0, 0], frame: fake, past: [] });
    stranger.send(lie, true);
    c.links[1].send(lie, true);
    c.run(5);
    expect(c.guests[1].s.over).toBe(false);
    const { x } = c.host.s.team![0];
    stranger.send(
      pack('input', { match: 1, count: 500, controls: encodeInput({ ...idle, mx: 1 }) }),
      true,
    );
    stranger.send(pack('pause', { match: 1, away: 1 }), true);
    c.links[1].send(
      pack('input', { match: 2, count: 600, controls: encodeInput({ ...idle, mx: 1 }) }),
      true,
    );
    c.run(10);
    expect(c.host.s.team![0].x).toBeCloseTo(x, 5);
    expect(c.events).toEqual([]);
  });

  it('ignores a flood of messages without stopping the game', () => {
    const c = crew(2, 0);
    c.run(30);
    const { time } = c.host.s;
    for (let i = 0; i < 5000; i++) c.links[1].send(new Uint8Array(20), false);
    c.run(30);
    expect(c.host.s.time).toBeGreaterThan(time + 0.3);
  });

  it('plays a whole four-player run to the end, and everyone sees the same result', () => {
    const c = crew(4, 60, 0.05);
    const mirror = { s: c.host.s, players: [] as (typeof c.host.s.player)[] };
    let held: Input[] = [];
    for (let i = 0; i < 60 * 600 && !c.host.s.over; i++) {
      if (i % 6 === 0) {
        mirror.players = [c.host.s.player, ...c.host.s.team!];
        held = [];
        for (const p of mirror.players) held[p.id] = partnerBot(mirror, p.id);
      }
      c.step(held);
    }
    expect(c.host.s.over).toBe(true);
    c.run(20);
    for (const guest of c.guests) {
      expect(guest.s.over).toBe(true);
      expect([guest.s.wave, guest.s.kills]).toEqual([c.host.s.wave, c.host.s.kills]);
    }
    const seconds = c.time() / 60;
    const { bytes, count } = c.links[0].sent;
    // A twenty-minute evening for four stays far inside what the relay is meant for.
    expect(count / seconds).toBeLessThan(22);
    expect(bytes / seconds).toBeLessThan(60_000);
  }, 60_000);
});

describe('the waiting room', () => {
  it('tells everyone which gun each friend brings, including someone who arrives late', () => {
    const net = network(10);
    const party = (link: RunLink): Crew => ({
      link,
      host: 'asha',
      members: () => [],
      subscribe: () => () => undefined,
      busy: () => false,
      playing: () => undefined,
    });
    const a = crewTalk(party(net.join('asha')), guns[0]);
    net.run(20);
    const b = crewTalk(party(net.join('bo')), guns[4]);
    expect(b.gunOf('asha')).toBeUndefined();
    net.run(20);
    net.run(20);
    expect(a.gunOf('bo')).toBe(guns[4]);
    expect(b.gunOf('asha')).toBe(guns[0]);
    b.bring(guns[6]);
    net.run(20);
    expect(a.gunOf('bo')).toBe(guns[6]);
    expect(a.mismatch('bo')).toBe(false);
    const old = net.join('chi');
    old.send(pack('hello', { build: BUILD + 1, gun: guns[1].id, ask: false }), true);
    net.run(20);
    expect(a.mismatch('chi')).toBe(true);
    net.drop('bo');
    expect(a.gunOf('bo')).toBeUndefined();
    a.close();
    b.close();
  });

  it('finds a friend again after their connection dropped and came back', () => {
    vi.useFakeTimers();
    try {
      const net = network(10);
      const members = [
        { link: 'asha', name: 'Asha' },
        { link: 'bo', name: 'Bo' },
      ];
      const party = (link: RunLink): Crew => ({
        link,
        host: 'asha',
        members: () => members,
        subscribe: () => () => undefined,
        busy: () => false,
        playing: () => undefined,
      });
      const asha = net.join('asha');
      const a = crewTalk(party(asha), guns[0]);
      const b = crewTalk(party(net.join('bo')), guns[4]);
      net.run(20);
      net.run(20);
      expect(a.gunOf('bo')).toBe(guns[4]);
      const quiet = asha.sent.count;
      vi.advanceTimersByTime(20_000);
      expect(asha.sent.count).toBe(quiet);
      // Only one side saw the other go. Bo's own browser never noticed.
      asha.leave.forEach((listener) => listener('bo'));
      expect(a.gunOf('bo')).toBeUndefined();
      vi.advanceTimersByTime(2_100);
      net.run(20);
      net.run(20);
      expect(a.gunOf('bo')).toBe(guns[4]);
      a.close();
      b.close();
      const after = asha.sent.count;
      vi.advanceTimersByTime(20_000);
      expect(asha.sent.count).toBe(after);
    } finally {
      vi.useRealTimers();
    }
  });
});
