import { describe, expect, it } from 'vitest';
import type { PartyPulse } from '@games/api-client';
import { PartyPacing } from './party-pacing';

const idle: PartyPulse = { zone: 'garden', x: 1, z: 0, held: null, cue: null };

describe('private party pacing', () => {
  it('sends a fresh visit immediately and schedules from dispatch rather than completion', () => {
    const pace = new PartyPacing();
    expect(pace.delay(50, idle)).toBe(0);
    pace.sent(50, idle);
    expect(pace.delay(290, idle)).toBe(1760);
    expect(pace.delay(8300, idle)).toBe(0);
    pace.sent(8300, idle);
    // A long request cannot leave several missed heartbeats in the queue.
    expect(pace.delay(8310, idle)).toBe(1990);
  });

  it('waits for visible displacement, then flushes the first step and the last fraction', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    expect(pace.walkingSample({ x: 1.02, z: 0 }, false)).toBe(false);
    const step = { ...idle, x: 1.07 };
    expect(pace.walkingSample(step, false)).toBe(true);
    expect(pace.delay(780, step)).toBe(0);
    pace.sent(780, step);
    const stop = { ...step, x: 1.09 };
    expect(pace.walkingSample(stop, false)).toBe(false);
    expect(pace.walkingSample(stop, false)).toBe(false);
    expect(pace.observe(stop)).toBe(true);
    expect(pace.delay(940, stop)).toBe(0);
  });

  it('wakes on the first movement, paces the walk and sends the settled point promptly', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    expect(pace.observe({ x: 1.003, z: 0 })).toBe(false);
    const start = { ...idle, x: 1.2 };
    const end = { ...idle, x: 1.5 };
    expect(pace.observe(start)).toBe(true);
    expect(pace.delay(280, start)).toBe(0);
    pace.sent(280, start);
    expect(pace.observe(end)).toBe(false);
    expect(pace.delay(420, end)).toBe(1060);
    expect(pace.observe(end)).toBe(true);
    expect(pace.delay(560, end)).toBe(0);
    pace.sent(560, end);
    expect(pace.observe(end)).toBe(false);
    expect(pace.delay(700, end)).toBe(1860);
  });

  it('skips a redundant stop after an instant jump in list or reduced motion mode', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    const jump = { ...idle, z: -4 };
    pace.observe(jump);
    pace.sent(260, jump);
    pace.observe(jump);
    expect(pace.delay(400, jump)).toBe(1860);
  });

  it.each<PartyPulse>([
    { ...idle, cue: 'wave' },
    { ...idle, cue: 'gather' },
    { ...idle, cue: 'landmark' },
    { ...idle, cue: 'cheer' },
    { ...idle, held: 'chai' },
    { ...idle, dance: 'bounce' },
  ])('prioritizes $cue $held $dance while preserving the minimum spacing', (action) => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    expect(pace.delay(32, action)).toBe(88);
    expect(pace.delay(450, action)).toBe(0);
    pace.sent(450, action);
    const cleared = { ...action, cue: null };
    expect(pace.delay(650, cleared)).toBe(action.dance ? 880 : 1800);
    if (action.held || action.dance) expect(pace.delay(650, idle)).toBe(0);
  });

  it('coalesces changes during a request and discards an undone action', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    const dance: PartyPulse = { ...idle, dance: 'spin' };
    expect(pace.delay(300, dance)).toBe(0);
    expect(pace.delay(310, idle)).toBe(1690);
    const last = { ...idle, x: 1.8, held: 'chai' as const };
    pace.observe({ x: 1.4, z: 0 });
    pace.observe(last);
    expect(pace.delay(500, last)).toBe(0);
    pace.sent(500, last);
    expect(pace.delay(560, last)).toBe(1140);
  });

  it('wakes on a fresh voice or circle session, even if still, and keeps the faster cadence', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    expect(pace.observe(idle, true)).toBe(true);
    expect(pace.delay(300, idle, true)).toBe(0);
    pace.sent(300, idle, true);
    expect(pace.observe(idle, true)).toBe(false);
    expect(pace.delay(620, idle, true)).toBe(760);
    expect(pace.observe(idle, false)).toBe(true);
    expect(pace.delay(740, idle)).toBe(0);
  });

  it('coalesces server knocks during a pending pulse and resumes idle polling after one read', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    expect(pace.delay(50, idle)).toBe(1950);
    expect(pace.wake()).toBe(true);
    expect(pace.delay(50, idle)).toBe(70);
    for (let i = 0; i < 100; i++) expect(pace.wake()).toBe(false);
    // The previous request has just settled. Consume the wake at dispatch.
    expect(pace.delay(350, idle)).toBe(0);
    pace.sent(350, idle);
    expect(pace.delay(500, idle)).toBe(1850);
    expect(pace.wake()).toBe(true);
    expect(pace.delay(510, idle)).toBe(0);
  });

  it('does not let server knocks override a failure or a hidden-tab restart', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    pace.retry(150, 10000);
    expect(pace.wake()).toBe(true);
    expect(pace.delay(300, idle)).toBe(9850);
    pace.resume(1200);
    expect(pace.wake()).toBe(true);
    expect(pace.delay(1800, idle)).toBe(8350);
    pace.sent(10150, idle);
    expect(pace.delay(10250, idle)).toBe(1900);
  });

  it('charges hints, gestures and ordinary pulses to one shared rolling budget', () => {
    const pace = new PartyPacing();
    let now = 0;
    for (let i = 0; i < 65; i++) {
      if (i % 2) pace.wake();
      const body: PartyPulse = i % 2 ? idle : { ...idle, cue: 'wave' };
      now += pace.delay(now, body);
      pace.sent(now, body);
    }
    expect(now).toBeGreaterThan(60000);
  });

  it('never lets actions or a visibility change bypass retry backoff', () => {
    const pace = new PartyPacing();
    pace.sent(0, idle);
    pace.retry(100, 10000);
    expect(pace.delay(250, { ...idle, cue: 'gather' })).toBe(9850);
    pace.resume(1150);
    expect(pace.delay(1350, idle)).toBe(8750);
    expect(pace.delay(10100, idle)).toBe(0);
    pace.sent(10100, idle);
    pace.resume(12000);
    expect(pace.delay(12000, idle)).toBe(200);
    expect(pace.delay(12200, idle)).toBe(0);
  });

  it.each([
    { mode: 'idle', expected: 30 },
    { mode: 'walking', expected: 50 },
    { mode: 'dancing', expected: 56 },
    { mode: 'voice', expected: 56 },
  ])('bounds steady $mode traffic under varying round trips', ({ mode, expected }) => {
    const pace = new PartyPacing();
    const active = mode === 'voice';
    const body: PartyPulse = mode === 'dancing' ? { ...idle, dance: 'spin' } : { ...idle };
    pace.sent(0, idle);
    if (mode === 'walking') {
      body.x = 2;
      pace.observe(body);
    }
    let t = 5000;
    let sends = 0;
    while (t < 65000) {
      pace.sent(t, body, active);
      const reply = t + [25, 340, 1060][sends % 3];
      if (mode === 'walking') {
        body.x = body.x === 2 ? 3 : 2;
        pace.observe(body);
      }
      t = reply + pace.delay(reply, body, active);
      sends++;
    }
    expect(sends).toBe(expected);
  });

  it('bounds bursts over every rolling minute without spending future voice heartbeats', () => {
    const pace = new PartyPacing();
    const wave: PartyPulse = { ...idle, cue: 'wave' };
    const sends: number[] = [];
    let now = 0;
    while (now < 185000) {
      const gap = pace.delay(now, wave, true);
      expect(gap).toBeLessThanOrEqual(1000);
      now += gap;
      pace.sent(now, wave, true);
      sends.push(now);
      if (sends.length > 64) expect(now - sends[sends.length - 65]).toBeGreaterThan(60000);
    }
    expect(sends.length).toBeGreaterThan(180);
  });
});
