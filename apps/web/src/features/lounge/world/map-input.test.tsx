import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachInput } from './map-input';

function input() {
  const layer = { appendChild: vi.fn() };
  const base = { style: {}, appendChild: (node: unknown) => node, remove: vi.fn() };
  const knob = { style: {} };
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), {
      createElement: (tag: string) => (tag === 'div' ? base : knob),
    }),
  );
  const element = Object.assign(new EventTarget(), {
    getBoundingClientRect: vi.fn(() => ({ left: 8, top: 16 })),
  });
  const world = { joystick: { x: 0, z: 0 } };
  const onPick = vi.fn();
  const zoomAt = vi.fn();
  const detach = attachInput(element as unknown as HTMLElement, {
    props: { world, overlay: { joystick: layer as unknown as HTMLElement }, onPick },
    pick: () => ({ kind: 'portal' }),
    zoomAt,
  });
  function send(type: string, clientX: number, pointerId = 1, pointerType = 'touch') {
    element.dispatchEvent(
      Object.assign(new Event(type), { clientX, clientY: 80, pointerId, pointerType }),
    );
  }
  return { world, element, send, layer, base, knob, onPick, zoomAt, detach };
}

describe('shared map pointer controls', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('moves the knob and updates input immediately with one bounds read per gesture', () => {
    const { send, layer, element, world, base, knob, detach } = input();
    send('pointerdown', 60);
    send('pointermove', 70);
    expect(layer.appendChild).not.toHaveBeenCalled();
    send('pointermove', 78);
    expect(world.joystick.x).toBeGreaterThan(0);
    expect(base.style).toEqual({ left: '52px', top: '64px' });
    expect(knob.style).toMatchObject({ transform: 'translate3d(18px, 0px, 0)' });
    for (let x = 79; x < 200; x++) send('pointermove', x);
    expect(element.getBoundingClientRect).toHaveBeenCalledTimes(1);
    expect(layer.appendChild).toHaveBeenCalledTimes(1);
    expect(knob.style).toMatchObject({ transform: 'translate3d(52px, 0px, 0)' });
    expect(world.joystick).toEqual({ x: 1, z: 0 });
    send('pointerup', 200);
    expect(world.joystick).toEqual({ x: 0, z: 0 });
    expect(base.remove).toHaveBeenCalledTimes(1);
    detach();
  });

  it('never turns a remaining pinch finger into a walk or tap', () => {
    const { send, layer, world, onPick, zoomAt, detach } = input();
    send('pointerdown', 20);
    send('pointermove', 50);
    send('pointerdown', 100, 2);
    send('pointermove', 150, 2);
    expect(zoomAt).toHaveBeenCalledWith(2, 100, 80);
    send('pointerup', 150, 2);
    send('pointermove', 80);
    send('pointerup', 80);
    expect(layer.appendChild).toHaveBeenCalledTimes(1);
    expect(world.joystick).toEqual({ x: 0, z: 0 });
    expect(onPick).not.toHaveBeenCalled();
    send('pointerdown', 80);
    send('pointerup', 80);
    expect(onPick).toHaveBeenCalledOnce();
    detach();
  });

  it.each(['pointercancel', 'lostpointercapture', 'blur', 'visibilitychange', 'detach'])(
    'clears the active drag on %s',
    (event) => {
      const { send, world, base, onPick, detach } = input();
      send('pointerdown', 40);
      send('pointermove', 82);
      if (event === 'detach') detach();
      else if (event === 'blur') window.dispatchEvent(new Event(event));
      else if (event === 'visibilitychange') document.dispatchEvent(new Event(event));
      else send(event, 82);
      send('pointermove', 74);
      send('pointerup', 40);
      expect(world.joystick).toEqual({ x: 0, z: 0 });
      expect(base.remove).toHaveBeenCalledOnce();
      expect(onPick).not.toHaveBeenCalled();
      detach();
    },
  );

  it('keeps mouse taps and ignores drags even if the last move was coalesced', () => {
    const { send, layer, onPick, detach } = input();
    send('pointerdown', 20, 1, 'mouse');
    send('pointerup', 70, 1, 'mouse');
    expect(onPick).not.toHaveBeenCalled();
    send('pointerdown', 20, 1, 'mouse');
    send('pointerup', 22, 1, 'mouse');
    expect(onPick).toHaveBeenCalledWith({ kind: 'portal' });
    expect(layer.appendChild).not.toHaveBeenCalled();
    detach();
  });
});
