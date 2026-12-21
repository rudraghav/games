import { it, expect, vi, afterEach } from 'vitest';
import { controls } from '@/games/last-local/input';
import { pressBuffer } from '@/games/last-local/input-buffer';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createState, step } from '@/games/last-local/simulation';

const idle = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
const dt = 1 / 60;
afterEach(() => vi.unstubAllGlobals());
function pad() {
  vi.stubGlobal('window', new EventTarget());
  const surface = Object.assign(new EventTarget(), {
    clientWidth: 400,
    setPointerCapture: vi.fn(),
  });
  const c = controls(surface as unknown as HTMLElement, vi.fn());
  return {
    sample: () => c.sample({ x: 200, y: 100 }, 1),
    send: (type: string, x: number, y: number, id = 1) =>
      surface.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId: id,
          pointerType: 'touch',
          clientX: x,
          clientY: y,
        }),
      ),
    close: c.destroy,
  };
}
it('keeps a right-thumb flick between fixed steps while the left thumb holds a strafe', () => {
  const p = pad();
  p.send('pointerdown', 60, 80, 2);
  p.send('pointermove', 15, 80, 2);
  p.send('pointerdown', 240, 75);
  p.send('pointermove', 240, 121);
  p.send('pointerup', 240, 121);
  expect(p.sample()).toMatchObject({ fire: true, mx: -1, ax: 0, ay: 1, assist: true });
  expect(p.sample()).toMatchObject({ fire: false, mx: -1 });
  p.close();
});
it('does not fire on interrupted gestures or movement inside the dead zone', () => {
  const p = pad();
  p.send('pointerdown', 240, 75);
  p.send('pointermove', 260, 75);
  p.send('pointercancel', 260, 75);
  expect(p.sample().fire).toBe(false);
  p.send('pointerdown', 240, 75);
  p.send('pointermove', 241, 75);
  p.send('pointerup', 241, 75);
  expect(p.sample().fire).toBe(false);
  p.close();
});
it('retains quick spacebar releases and only marks the first held trigger step', () => {
  const p = pad();
  for (const t of ['keydown', 'keyup'])
    window.dispatchEvent(Object.assign(new Event(t), { code: 'Space' }));
  expect(p.sample().fire).toBe(true);
  expect(p.sample().fire).toBe(false);
  p.send('pointerdown', 240, 75);
  p.send('pointermove', 270, 75);
  expect(p.sample()).toMatchObject({ pressed: true, fire: true });
  p.send('pointermove', 271, 75);
  expect(p.sample()).toMatchObject({ pressed: false, fire: true });
  p.close();
});
it.each(['cooldown', 'reload'] as const)(
  'accepts a recent tap on the first available %s step with its original aim',
  (timer) => {
    const s = createState(maps[0], guns[0], 35),
      buffer = pressBuffer();
    s.player[timer] = 0.06;
    for (let i = 0; i < 12; i++) {
      const input = buffer.sample(
        i === 0 ? { ...idle, fire: true, pressed: true, ax: 0, ay: -1 } : { ...idle },
        s.player,
        dt,
      );
      step(s, input, dt);
      expect(s.run.volleys).toBe(i < 3 ? 0 : 1);
      if (i === 3) expect(s.player.angle).toBeCloseTo(-Math.PI / 2);
    }
  },
);
it('clears pending shots on pause, long cooldown, swaps and manual reload', () => {
  for (const cause of ['pause', 'long', 'swap', 'reload']) {
    const s = createState(maps[0], guns[0], 35),
      buffer = pressBuffer();
    s.player.cooldown = cause === 'long' ? 0.4 : 0.08;
    buffer.sample({ ...idle, fire: true, pressed: true }, s.player, dt);
    if (cause === 'pause') buffer.reset();
    else
      buffer.sample({ ...idle, swap: cause === 'swap', reload: cause === 'reload' }, s.player, dt);
    s.player.cooldown = 0;
    expect(buffer.sample({ ...idle }, s.player, dt).fire).toBe(false);
  }
});
it('accepts one early dodge without bypassing its cooldown', () => {
  const s = createState(maps[0], guns[0], 35),
    buffer = pressBuffer();
  s.player.dashCooldown = 0.06;
  for (let i = 0; i < 9; i++) {
    step(s, buffer.sample({ ...idle, dash: i === 0 }, s.player, dt), dt);
    expect(s.cues.filter((c) => c.type === 'dash')).toHaveLength(i === 3 ? 1 : 0);
  }
});
