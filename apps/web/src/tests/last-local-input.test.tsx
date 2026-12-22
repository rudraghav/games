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
    mouse: (type: string, x: number, y: number, button: number, buttons: number) =>
      surface.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId: 3,
          pointerType: 'mouse',
          clientX: x,
          clientY: y,
          button,
          buttons,
        }),
      ),
    send: (type: string, x: number, y: number, id = 1) =>
      surface.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId: id,
          pointerType: 'touch',
          clientX: x,
          clientY: y,
        }),
      ),
    controls: c,
    close: c.destroy,
  };
}
it('fires only with right stick deflection and lets the movement thumb keep strafing', () => {
  const p = pad();
  expect(p.controls.onTouch(false)).toBe(false);
  p.send('pointerdown', 80, 120, 2);
  p.send('pointermove', 40, 120, 2);
  expect(p.sample()).toMatchObject({ fire: false, mx: -1 });
  expect(p.controls.onTouch(false)).toBe(true);
  p.send('pointerdown', 280, 120);
  p.send('pointermove', 320, 120);
  for (let i = 0; i < 20; i++) expect(p.sample()).toMatchObject({ fire: true, ax: 1, mx: -1 });
  p.send('pointermove', 280, 120);
  expect(p.sample()).toMatchObject({ fire: false, mx: -1 });
  p.send('pointermove', 280, 80);
  expect(p.sample()).toMatchObject({ fire: true, ay: -1, mx: -1 });
  p.send('pointerup', 280, 80);
  expect(p.sample()).toMatchObject({ fire: false, mx: -1 });
  p.controls.reset();
  p.controls.faceForward();
  expect(p.sample()).toMatchObject({ fire: false, mx: 0, ax: 1, ay: 0 });
  p.mouse('pointerdown', 210, 50, 0, 1);
  expect(p.controls.onTouch(true)).toBe(false);
  p.close();
});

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

it('fires a quick click at its original target when the mouse has already moved away', () => {
  const p = pad();
  p.mouse('pointerdown', 350, 100, 0, 1);
  p.mouse('pointerup', 350, 100, 0, 0);
  p.mouse('lostpointercapture', 350, 100, -1, 0);
  p.mouse('pointermove', 200, 10, -1, 0);
  expect(p.sample()).toMatchObject({ pressed: true, fire: true, ax: 1, ay: 0 });
  expect(p.sample()).toMatchObject({ fire: false, ax: 0, ay: -1 });
  p.close();
});

it('tracks held fire live and preserves a tap while the right button stays down', () => {
  const p = pad();
  p.mouse('pointerdown', 350, 100, 0, 1);
  p.mouse('pointermove', 200, 10, -1, 1);
  expect(p.sample()).toMatchObject({ fire: true, ax: 0, ay: -1 });
  p.mouse('pointermove', 200, 10, 2, 3);
  p.mouse('pointermove', 200, 10, 0, 2);
  expect(p.sample()).toMatchObject({ fire: false, dash: true });
  p.mouse('pointermove', 100, 100, 0, 3);
  p.mouse('pointermove', 100, 100, 0, 2);
  p.mouse('pointermove', 200, 10, -1, 2);
  expect(p.sample()).toMatchObject({ fire: true, ax: -1, ay: 0 });
  expect(p.sample().fire).toBe(false);
  p.close();
});

it.each(['pointercancel', 'lostpointercapture', 'blur'])(
  'drops an unfinished mouse press on %s',
  (type) => {
    const p = pad();
    p.mouse('pointerdown', 350, 100, 0, 1);
    if (type === 'blur') window.dispatchEvent(new Event('blur'));
    else p.mouse(type, 350, 100, -1, 1);
    expect(p.sample()).toMatchObject({ fire: false, pressed: false });
    p.close();
  },
);

it('keeps a left-thumb dodge and right-thumb flick independent across cooldowns', () => {
  const p = pad(),
    s = createState(maps[0], guns[0], 35),
    buffer = pressBuffer();
  s.player.dashCooldown = s.player.cooldown = 0.06;
  p.send('pointerdown', 80, 100, 2);
  p.send('pointermove', 30, 100, 2);
  p.send('pointerup', 30, 100, 2);
  p.send('pointerdown', 30, 100, 2);
  p.send('pointerdown', 240, 75);
  p.send('pointermove', 280, 75);
  p.send('pointerup', 280, 75);
  const first = buffer.sample(p.sample(), s.player, dt);
  expect(first).toMatchObject({ mx: 0, my: 0, ax: 1, ay: 0 });
  step(s, first, dt);
  for (let i = 1; i <= 3; i++) {
    const input = buffer.sample({ ...idle, my: 1, ax: 0, ay: -1 }, s.player, dt);
    expect(input.my).toBe(1);
    if (i === 3) expect(input).toMatchObject({ fire: true, dash: true, ax: 1, ay: 0 });
    step(s, input, dt);
  }
  expect(s.player.dashAngle).toBeCloseTo(Math.PI);
  expect(s.player.vx).toBeLessThan(0);
  expect(s.run.volleys).toBe(1);
  p.close();
});

it('uses current aim for a stationary dodge when an older shot comes due', () => {
  const s = createState(maps[0], guns[0], 35),
    buffer = pressBuffer();
  s.player.cooldown = 2 * dt;
  step(s, buffer.sample({ ...idle, fire: true, pressed: true }, s.player, dt), dt);
  step(s, buffer.sample({ ...idle, ax: 0, ay: -1, dash: true }, s.player, dt), dt);
  expect(s.player.dashAngle).toBeCloseTo(-Math.PI / 2);
  expect(s.player.angle).toBeCloseTo(0);
  expect(s.run.volleys).toBe(1);
});

it('clears a queued dodge on pause', () => {
  const s = createState(maps[0], guns[0], 35),
    buffer = pressBuffer();
  s.player.dashCooldown = 0.06;
  buffer.sample({ ...idle, dash: true, mx: -1 }, s.player, dt);
  buffer.reset();
  s.player.dashCooldown = 0;
  expect(buffer.sample({ ...idle }, s.player, dt).dash).toBeFalsy();
});
