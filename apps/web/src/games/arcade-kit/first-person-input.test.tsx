import { afterEach, expect, it, vi } from 'vitest';
import { firstPersonInput } from './first-person-input';

afterEach(() => vi.unstubAllGlobals());

/** Enough of an element: its control name, its classes and its place under the root. */
class FakeElement extends EventTarget {
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classes = new Set<string>();
  classList = {
    toggle: (name: string, on: boolean) =>
      void (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  closest = () => (this.dataset.control ? this : null);
}
type Press = { target?: FakeElement; x?: number; y?: number; id?: number; type?: string };

function setup(coarse = false) {
  const doc = Object.assign(new EventTarget(), {
    pointerLockElement: null as FakeElement | null,
    exitPointerLock: vi.fn(() => lock(null)),
  });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('innerWidth', 1000);
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }));
  // A laptop with a touchscreen reports touch points while its main pointer is the mouse.
  vi.stubGlobal('navigator', { maxTouchPoints: 10 });

  const pad = new FakeElement();
  const canvas = Object.assign(new FakeElement(), {
    requestPointerLock: vi.fn(async () => lock(canvas)),
  });
  const root = Object.assign(new FakeElement(), {
    querySelector: () => pad,
    setPointerCapture: vi.fn(),
  });
  function lock(element: FakeElement | null) {
    doc.pointerLockElement = element;
    doc.dispatchEvent(new Event('pointerlockchange'));
  }
  const state = { playing: true };
  const abort = new AbortController();
  const pause = vi.fn();
  const look = vi.fn();
  const input = firstPersonInput({
    root: root as unknown as HTMLElement,
    canvas: canvas as unknown as HTMLCanvasElement,
    signal: abort.signal,
    active: () => state.playing,
    pause,
    look,
  });
  const send = (to: EventTarget, type: string, values: object) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(values))
      Object.defineProperty(event, name, { value });
    to.dispatchEvent(event);
  };
  const pointer =
    (to: EventTarget, type: string) =>
    ({ target = canvas, x = 0, y = 0, id = 1, type: pointerType = 'touch' }: Press = {}) =>
      send(to, type, { target, clientX: x, clientY: y, pointerId: id, pointerType });
  return {
    input,
    root,
    canvas,
    doc,
    state,
    pause,
    look,
    lock,
    key: (type: 'keydown' | 'keyup', code: string, repeat = false) =>
      send(window, type, { code, repeat }),
    mouse: {
      down: (button: number) => send(canvas, 'mousedown', { button }),
      up: (button: number) => send(window, 'mouseup', { button }),
      move: (movementX: number, movementY: number) =>
        send(window, 'pointermove', { pointerId: 1, pointerType: 'mouse', movementX, movementY }),
    },
    finger: {
      down: pointer(root, 'pointerdown'),
      move: pointer(window, 'pointermove'),
      up: pointer(window, 'pointerup'),
    },
    control(name: string) {
      const button = new FakeElement();
      button.dataset.control = name;
      return button;
    },
  };
}

it('fires while aiming with both mouse buttons, and keeps aiming when the trigger is let go', () => {
  const { input, mouse } = setup();
  mouse.down(2);
  expect(input.read()).toMatchObject({ aim: true });
  mouse.down(0);
  let now = input.read();
  expect(now.aim).toBe(true);
  expect(now.down('fire')).toBe(true);
  mouse.up(0);
  now = input.read();
  expect(now.aim).toBe(true);
  expect(now.down('fire')).toBe(false);
  mouse.up(2);
  expect(input.read().aim).toBe(false);
});

it('pauses when the browser takes the mouse back, but not when the game lets it go', async () => {
  const { input, canvas, doc, lock, pause } = setup();
  await input.capture();
  expect(doc.pointerLockElement).toBe(canvas);
  lock(null);
  expect(pause).toHaveBeenCalledTimes(1);

  await input.capture();
  input.release();
  expect(doc.pointerLockElement).toBeNull();
  expect(pause).toHaveBeenCalledTimes(1);
});

it('gives the mouse straight back when it arrives after play has stopped', async () => {
  const { input, state, doc, pause } = setup();
  state.playing = false;
  await input.capture();
  expect(doc.exitPointerLock).toHaveBeenCalledTimes(1);
  expect(doc.pointerLockElement).toBeNull();
  expect(pause).not.toHaveBeenCalled();
});

it('counts a press shorter than a frame once, and a held key as one tap', () => {
  const { input, key } = setup();
  key('keydown', 'KeyR');
  key('keyup', 'KeyR');
  const first = input.read();
  expect(first.tapped('reload')).toBe(true);
  expect(first.down('reload')).toBe(true);
  const second = input.read();
  expect(second.tapped('reload')).toBe(false);
  expect(second.down('reload')).toBe(false);

  key('keydown', 'KeyE');
  expect(input.read().tapped('use')).toBe(true);
  key('keydown', 'KeyE', true);
  const held = input.read();
  expect(held.tapped('use')).toBe(false);
  expect(held.down('use')).toBe(true);
});

it('ignores a second walking thumb and keeps the first one walking', () => {
  const { input, finger, look, root } = setup(true);
  finger.down({ id: 1, x: 100, y: 300 });
  finger.move({ id: 1, x: 100, y: 200 });
  expect(input.read()).toMatchObject({ forward: 1, right: 0, sprint: true });
  finger.down({ id: 2, x: 200, y: 300 });
  finger.move({ id: 2, x: 300, y: 300 });
  finger.up({ id: 2 });
  expect(input.read()).toMatchObject({ forward: 1, right: 0 });
  expect(look).not.toHaveBeenCalled();
  expect(root.setPointerCapture.mock.calls).toEqual([[1]]);

  // A thumb on the other side still looks around.
  finger.down({ id: 3, x: 700, y: 300 });
  finger.move({ id: 3, x: 712, y: 295 });
  expect(look.mock.calls).toEqual([[12, -5, true]]);
  finger.up({ id: 1 });
  expect(input.read()).toMatchObject({ forward: 0, right: 0, sprint: false });
});

it('turns aim on and off with taps on a touchscreen', () => {
  const { input, finger, control } = setup(true);
  const aim = control('aim');
  finger.down({ target: aim });
  finger.up({ target: aim });
  expect(input.aiming()).toBe(true);
  expect(input.read().aim).toBe(true);
  finger.down({ target: aim });
  finger.up({ target: aim });
  expect(input.read().aim).toBe(false);
});

it('lets go of everything on release', async () => {
  const mouse = setup();
  await mouse.input.capture();
  mouse.key('keydown', 'KeyW');
  mouse.mouse.down(0);
  mouse.mouse.down(2);
  mouse.input.release();
  let now = mouse.input.read();
  expect(now).toMatchObject({ forward: 0, aim: false });
  expect(now.down('fire')).toBe(false);
  expect(mouse.doc.pointerLockElement).toBeNull();

  const touch = setup(true);
  touch.finger.down({ id: 1, x: 100, y: 300 });
  touch.finger.move({ id: 1, x: 150, y: 250 });
  touch.finger.down({ id: 2, target: touch.control('aim') });
  touch.finger.down({ id: 3, target: touch.control('fire') });
  expect(touch.input.read().down('fire')).toBe(true);
  touch.input.release();
  now = touch.input.read();
  expect(now).toMatchObject({ right: 0, aim: false });
  expect(now.forward).toBeCloseTo(0);
  expect(now.down('fire')).toBe(false);
  // The old thumb no longer walks until it is put down again.
  touch.finger.move({ id: 1, x: 200, y: 200 });
  expect(touch.input.read().right).toBe(0);
});

it('captures the mouse on a laptop with a touchscreen, also after the screen was touched', async () => {
  const { input, canvas, root, finger, mouse, look } = setup();
  expect(input.touch).toBe(false);
  await input.capture();
  expect(canvas.requestPointerLock).toHaveBeenCalledTimes(1);
  mouse.move(8, 3);
  expect(look.mock.calls).toEqual([[8, 3, false]]);

  input.release();
  finger.down({ x: 700 });
  finger.up();
  expect(input.touch).toBe(true);
  expect(root.classes.has('fp-touch')).toBe(true);
  await input.capture();
  expect(canvas.requestPointerLock).toHaveBeenCalledTimes(1);

  finger.down({ type: 'mouse' });
  mouse.down(0);
  expect(input.touch).toBe(false);
  expect(canvas.requestPointerLock).toHaveBeenCalledTimes(2);
});
