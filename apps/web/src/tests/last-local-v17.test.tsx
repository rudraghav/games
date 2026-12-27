import { afterEach, expect, it, vi } from 'vitest';
import { controls } from '@/games/last-local/input';
import { grass } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createArena, step } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { runMenu } from '@/games/last-local/run-menu';
import type { Input, Point } from '@/games/last-local/types';
import {
  touchOptions,
  stickScale,
  stickGeometry,
  touchPanel,
  autoTarget,
  vibration,
} from '@/games/last-local/touch-controls';

afterEach(() => vi.unstubAllGlobals());
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  reload: false,
  interact: false,
  swap: false,
};
function pad(options = touchOptions()) {
  vi.stubGlobal('window', new EventTarget());
  const surface = Object.assign(new EventTarget(), {
    clientWidth: 400,
    setPointerCapture: vi.fn(),
  });
  const control = controls(surface as unknown as HTMLElement, vi.fn(), options);
  control.layout({ x: 100, y: 135 }, { x: 300, y: 135 });
  const send = (type: string, id: number, x: number, y: number) =>
    surface.dispatchEvent(
      Object.assign(new Event(type), {
        pointerId: id,
        clientX: x,
        clientY: y,
        pointerType: 'touch',
      }),
    );
  return { control, send, sample: () => control.sample({ x: 200, y: 100 }, 1) };
}
it('keeps old saves on manual fire, tolerates invalid values and suppresses unsupported haptics', () => {
  const prefs = touchOptions(
    JSON.parse('{"size":"abc","position":"<b>","autoFire":1,"haptics":"true"}'),
  );
  expect(prefs).toEqual({ size: 'medium', position: 'floating', autoFire: false, haptics: false });
  expect(touchPanel('', prefs, true, false)).not.toContain('data-opt="haptics"');
  expect(touchPanel('', prefs, true, true)).toContain('data-opt="haptics"');
  const s = createArena(grass, guns[0], 1, true, false);
  expect(runMenu(s, '')).toContain('aria-label="Controls &amp; pickups"');
});
it.each(['small', 'medium', 'large'] as const)(
  'scales stick response with the %s drawing and fixes the centre',
  (size) => {
    const options = touchOptions({ size, position: 'low', autoFire: true });
    const scale = stickScale(options);
    const { send, sample, control } = pad(options);
    send('pointerdown', 1, 100, 135);
    expect(control.autoFire()).toBe(true);
    send('pointermove', 1, 280, 135);
    expect(control.sticks().left).toMatchObject({ x: 100, y: 135 });
    expect(sample().mx).toBeCloseTo(1);
    send('pointerdown', 2, 300, 135 - 10 * scale);
    expect(sample().fire).toBe(false);
    expect(control.autoFire()).toBe(false);
    send('pointermove', 2, 300, 135 - 16 * scale);
    expect(sample()).toMatchObject({ fire: true, ay: -1, assist: true });
    send('pointercancel', 2, 300, 135 - 16 * scale);
    expect(control.autoFire()).toBe(true);
    control.reset();
    expect(control.autoFire()).toBe(false);
    expect(sample()).toMatchObject({ fire: false, mx: 0 });
    control.destroy();
  },
);
it('keeps fixed sticks within a 320px landscape screen and off the buttons', () => {
  const preset = (high: boolean) =>
    stickGeometry(
      touchOptions({ size: 'large', position: high ? 'high' : 'low' }),
      568,
      320,
      78,
      39,
      39,
      70,
    );
  const high = preset(true),
    low = preset(false);
  expect(high.floor).toBeGreaterThan(low.floor);
  expect(high.left).toBeGreaterThan(low.left);
  expect(320 - high.floor - 56).toBeGreaterThanOrEqual(70);
  expect(low.floor - 56).toBeGreaterThanOrEqual(78);
  expect(low.right - 56).toBeGreaterThanOrEqual(39);
});
it('auto fire respects cover, screen, range and manual input and spends standard ammo', () => {
  const s = createArena(grass, guns[0], 1, true, false);
  const { x, y } = s.player;
  const camera = {
    width: 400,
    height: 260,
    project: (p: Point) => ({ x: 200 + (p.x - x) * 50, y: 130 + (p.y - y) * 50 }),
  };
  const aim = autoTarget();
  const sample = (patch: Partial<Input> = {}, active = true) => {
    const input = { ...idle, ...patch };
    aim(s, input, camera, active);
    return input;
  };
  spawn(s, 'walker', { x: x - 2, y });
  s.nav.walls = [{ x: x - 1, y, w: 0.6, h: 1 }];
  spawn(s, 'walker', { x, y: y + 3 });
  expect(sample().fire).toBe(false);
  spawn(s, 'walker', { x: x + 2, y: y - 1 });
  expect(sample({}, false).fire).toBe(false);
  expect(sample({ assist: true }).fire).toBe(false);
  expect(sample({ reload: true }).fire).toBe(false);
  expect(sample({ fire: true, ax: -1 }).ax).toBe(-1);
  const input = sample();
  expect(input.fire).toBe(true);
  expect(input.ax).toBeCloseTo(2 / Math.sqrt(5));
  expect(input.ay).toBeCloseTo(-1 / Math.sqrt(5));
  step(s, input, 1 / 60);
  expect(s.player.primary?.ammo).toBe(guns[0].mag - 1);
  s.player.primary!.gun = { ...guns[0], range: 1 };
  expect(sample().fire).toBe(false);
});
it('throttles motor calls in rapid fire and tolerates platform refusal', () => {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', { vibrate });
  const pulse = vibration();
  const shot = { type: 'shot' as const, x: 1, y: 2 };
  for (let i = 0; i < 1000; i += 16) pulse(shot, i);
  expect(vibrate).toHaveBeenCalledTimes(6);
  vibrate.mockImplementation(() => {
    throw Error('Blocked');
  });
  expect(() => pulse({ ...shot, type: 'dash' }, 1500)).not.toThrow();
});
