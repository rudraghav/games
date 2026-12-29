import { describe, expect, it } from 'vitest';
import {
  CrowdWatch,
  HostNudge,
  Newcomers,
  QUIET_MS,
  SideBySide,
  type Bystander,
} from './party-offers';
import { stops } from './venues';

const p = (id: string, x: number, z = 0, free = true): Bystander => ({ id, x, z, free });

describe('two people who stop beside each other', () => {
  it('are offered a circle once they have both stood still', () => {
    const watch = new SideBySide();
    watch.look(0, p('me', 0), [p('dev', 6)]);
    expect(watch.look(1000, p('me', 0), [p('dev', 1.2)])).toBeUndefined();
    expect(watch.look(4500, p('me', 0), [p('dev', 1.2)])).toBeUndefined();
    expect(watch.look(5000, p('me', 0), [p('dev', 1.2)])).toBe('dev');
    // Said once. Standing there longer is not a reason to say it again.
    expect(watch.look(60_000, p('me', 0), [p('dev', 1.2)])).toBeUndefined();
    watch.look(61_000, p('me', 0), [p('dev', 8)]);
    expect(watch.look(70_000, p('me', 0), [p('dev', 1.2)])).toBeUndefined();
  });

  it('are left alone at the door, in a circle, or while something else is said', () => {
    const door = new SideBySide();
    door.look(0, p('me', 0), [p('dev', 1)]);
    expect(door.look(9000, p('me', 0), [p('dev', 1)])).toBeUndefined();
    // Until one of them waves.
    door.greet('dev');
    expect(door.look(9100, p('me', 0), [p('dev', 1)])).toBe('dev');
    const busy = new SideBySide();
    busy.look(0, p('me', 0), [p('dev', 6)]);
    busy.look(1000, p('me', 0), [p('dev', 1)]);
    expect(busy.look(9000, p('me', 0), [p('dev', 1, 0, false)])).toBeUndefined();
    expect(busy.look(9000, p('me', 0, 0, false), [p('dev', 1)])).toBeUndefined();
    expect(busy.look(9000, p('me', 0), [p('dev', 1)], true)).toBeUndefined();
    expect(busy.look(9100, p('me', 0), [p('dev', 1)])).toBe('dev');
  });
});

describe('a crowded circle', () => {
  const circle = (count: number) => ({
    memberIds: Array.from({ length: count }, (_, i) => 'p' + i),
  });
  const after = (count: number, self: string) => {
    const watch = new CrowdWatch();
    watch.look(0, circle(count), self);
    expect(watch.look(39_000, circle(count), self)).toBeUndefined();
    return [watch.look(40_000, circle(count), self), watch.look(90_000, circle(count), self)];
  };
  it('asks one member at five and two at seven, once each', () => {
    expect(after(5, 'p4')).toEqual(['p3', undefined]);
    for (const self of ['p0', 'p1', 'p2', 'p3'])
      expect(after(5, self)).toEqual([undefined, undefined]);
    expect(after(7, 'p6')[0]).toBe('p5');
    expect(after(7, 'p4')[0]).toBe('p3');
    expect(after(4, 'p3')[0]).toBeUndefined();
  });
  it('starts the clock again when it thins out', () => {
    const watch = new CrowdWatch();
    watch.look(0, circle(5), 'p4');
    watch.look(30_000, circle(4), 'p4');
    watch.look(31_000, circle(5), 'p4');
    expect(watch.look(60_000, circle(5), 'p4')).toBeUndefined();
    expect(watch.look(71_000, circle(5), 'p4')).toBe('p3');
  });
});

describe('who just arrived', () => {
  it('is news once, and not for people already here or walking between rooms', () => {
    const news = new Newcomers();
    news.accept(['a'], ['next-door']);
    expect(news.take()).toEqual([]);
    news.accept(['a', 'asha', 'next-door'], []);
    expect(news.take()).toEqual(['asha']);
    news.accept(['a'], []);
    news.accept(['a', 'asha'], []);
    expect(news.take()).toEqual([]);
  });
  it('forgets someone who left before they were welcomed', () => {
    const news = new Newcomers();
    news.accept([]);
    news.accept(['asha', 'dev']);
    news.accept(['dev']);
    expect(news.take()).toEqual(['dev']);
  });
});

describe('the host’s nudge', () => {
  const others = [p('a', 6), p('b', 0, 6), p('c', -6)];
  const look = (nudge: HostNudge, now: number, people = others, over = {}) =>
    nudge.look(now, p('host', 0), people, { canAsk: true, ...over });

  it('waits for three people to be idle and apart, then counts who is free', () => {
    const nudge = new HostNudge();
    expect(look(nudge, 0)).toBeUndefined();
    expect(look(nudge, 44_000)).toBeUndefined();
    expect(look(nudge, 45_000)).toEqual({ kind: 'answer', free: 3 });
  });
  it('says nothing while people talk, dance or play', () => {
    const nudge = new HostNudge();
    const together = [p('a', 6), p('b', 6.8), p('c', 9, 9, false)];
    look(nudge, 0, together);
    expect(look(nudge, 60_000, together)).toBeUndefined();
    expect(look(nudge, 60_000, others, { quiet: true })).toBeUndefined();
  });
  it('keeps “Not now” for ten minutes', () => {
    const nudge = new HostNudge();
    look(nudge, 0);
    nudge.rest(50_000);
    expect(look(nudge, 50_000 + QUIET_MS - 1)).toBeUndefined();
    expect(look(nudge, 50_000 + QUIET_MS)).toBeDefined();
  });
  it('suggests the table people already stand by', () => {
    const { approach } = stops.frat.find((s) => s.id === 'pool')!;
    const near = [p('a', approach.x - 2, approach.z), p('b', approach.x + 2, approach.z)];
    const nudge = new HostNudge();
    const options = { canAsk: true, freeTables: ['pong', 'pool'] as const };
    const host = p('host', approach.x, approach.z - 9);
    nudge.look(0, host, near, options);
    expect(nudge.look(50_000, host, near, options)).toEqual({
      kind: 'table',
      table: 'pool',
      near: 2,
    });
    expect(nudge.look(50_000, host, near, { canAsk: true, freeTables: [] })).toEqual({
      kind: 'answer',
      free: 2,
    });
  });
});
