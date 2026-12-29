import { afterEach, expect, it, vi } from 'vitest';
import { playClock, type Interruption } from '@/games/last-local/play-clock';
import { runMenu } from '@/games/last-local/run-menu';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { grass, maps } from '@/games/last-local/maps';

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, () => void>();
  let request = 0;
  const win = Object.assign(new EventTarget(), {
    setTimeout: (callback: () => void, delay: number) => {
      expect(delay).toBe(2000);
      timers.set(++request, callback);
      return request;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = request++;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const abort = new AbortController();
  const tick = vi.fn<(now: number, ms: number) => void>();
  const pause = vi.fn((why?: Interruption) => {
    clock.stop();
    return why;
  });
  const blur = vi.fn();
  const clock = playClock(abort.signal, tick, pause, blur);
  function fire(time: number) {
    expect(frames.size).toBe(1);
    const [id, callback] = [...frames][0];
    frames.delete(id);
    callback(time);
  }
  return { doc, win, abort, clock, tick, pause, blur, frames, timers, fire };
}

it('pauses on a hidden launch or retry without waiting for an event or asking for a frame', () => {
  const { doc, clock, pause, frames, timers, fire, tick } = setup();
  doc.hidden = true;
  clock.start();
  clock.start();
  expect(pause.mock.calls).toEqual([['background'], ['background']]);
  expect(frames.size + timers.size).toBe(0);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(clock.running).toBe(false);
  clock.start();
  clock.start();
  const delayedTimeout = [...timers.values()][0];
  fire(0);
  delayedTimeout();
  fire(10);
  expect(tick.mock.calls).toEqual([
    [0, 1000 / 60],
    [10, 10],
  ]);
  expect(timers.size).toBe(0);
});

it('returns to pause on a missing first frame and ignores the retired callback after retry', () => {
  const { clock, tick, pause, frames, timers, fire } = setup();
  clock.start();
  const prior = [...frames.values()][0];
  const timeout = [...timers.values()][0];
  timeout();
  expect(pause).toHaveBeenCalledWith('no-frames');
  expect(frames.size + timers.size).toBe(0);
  clock.start();
  prior(2500);
  timeout();
  expect(tick).not.toHaveBeenCalled();
  expect(pause).toHaveBeenCalledOnce();
  fire(3010);
  expect(tick).toHaveBeenCalledWith(3010, 1000 / 60);
  expect(timers.size).toBe(0);
});

it('pauses once across tab hiding, page cache and focus loss, with no catch-up on resume', () => {
  const { win, doc, clock, tick, pause, blur, frames, fire } = setup();
  clock.start();
  fire(100);
  win.dispatchEvent(new Event('blur'));
  expect(blur).toHaveBeenCalledOnce();
  doc.hidden = true;
  win.dispatchEvent(new Event('blur'));
  doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('pagehide'));
  expect(pause).toHaveBeenCalledOnce();
  expect(blur).toHaveBeenCalledOnce();
  doc.hidden = false;
  win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  expect(frames.size).toBe(0);
  clock.start();
  fire(60000);
  expect(tick).toHaveBeenLastCalledWith(60000, 1000 / 60);
  win.dispatchEvent(new Event('pagehide'));
  expect(clock.running).toBe(false);
  clock.start();
  win.dispatchEvent(new Event('pageshow'));
  expect(clock.running).toBe(true);
  win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  expect(frames.size).toBe(0);
  expect(pause).toHaveBeenCalledTimes(3);
});

it('rechecks visibility before sampling inputs even when the event arrives late', () => {
  const { doc, clock, tick, pause, frames, timers, fire } = setup();
  clock.start();
  doc.hidden = true;
  fire(100);
  expect(tick).not.toHaveBeenCalled();
  expect(pause).toHaveBeenCalledWith('background');
  expect(frames.size + timers.size).toBe(0);
});

it('never schedules a second frame if a run is switched or disposed inside a tick', () => {
  const { win, clock, tick, abort, pause, frames, timers, fire } = setup();
  clock.start();
  tick.mockImplementationOnce(() => {
    clock.stop();
    clock.start();
  });
  fire(10);
  expect(frames.size).toBe(1);
  tick.mockImplementationOnce(() => abort.abort());
  fire(20);
  win.dispatchEvent(new Event('pagehide'));
  clock.start();
  expect(frames.size + timers.size).toBe(0);
  expect(pause).not.toHaveBeenCalled();
});

it('distinguishes a background pause from a missing frame, keeping the graphics recovery choice', () => {
  const run = createState(maps[0], guns[0], 3);
  const text = runMenu(run, '', '', '', 'Light graphics · 3D unavailable', 'no-frames');
  expect(text).toContain('Animation did not start');
  expect(text).toContain('Retry 3D');
  expect(text).toContain('data-action="resume"');
  expect(runMenu(createState(grass, guns[0], 9), '', '', '', 'Arcade 2D', 'background')).toContain(
    'paused in the background',
  );
  expect(runMenu(run, '')).not.toContain('Animation did not start');
});
