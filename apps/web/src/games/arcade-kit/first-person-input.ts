export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'turnLeft'
  | 'turnRight'
  | 'lookUp'
  | 'lookDown'
  | 'sprint'
  | 'fire'
  | 'aim'
  | 'use'
  | 'reload'
  | 'swap'
  | 'pause';

const keys: Partial<Record<string, Action>> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowLeft: 'turnLeft',
  ArrowRight: 'turnRight',
  ArrowUp: 'lookUp',
  ArrowDown: 'lookDown',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Space: 'fire',
  KeyE: 'use',
  KeyR: 'reload',
  KeyQ: 'swap',
  KeyP: 'pause',
  Escape: 'pause',
};
const mouseButtons: Partial<Record<number, Action>> = { 0: 'fire', 2: 'aim' };
const controlActions = new Set<string>(['fire', 'aim', 'use', 'reload', 'swap'] satisfies Action[]);

/** The left part of a touchscreen that walks. The rest looks around. */
const WALK_SIDE = 0.43;
/** How far a thumb travels for full speed, in pixels. */
const STICK_REACH = 43;
/** Pushing the stick nearly all the way sprints. */
const STICK_SPRINT = 0.94;
/** A browser can report one huge jump when it captures the mouse. */
const MOUSE_JUMP = 500;

type Finger = { role: 'walk' | 'look' | 'hold'; x: number; y: number };

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

type Options = {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  signal: AbortSignal;
  /** Whether play is under way. Nothing is read while it is not. */
  active(): boolean;
  pause(): void;
  /** The view turned by this many pixels of mouse or thumb travel. */
  look(dx: number, dy: number, touch: boolean): void;
};

/**
 * Keyboard, mouse and touch for a first-person game. Buttons on screen name their action in
 * `data-control`; `.fp-pad` is the knob of the walking stick. Where the browser will not capture
 * the mouse, dragging or the arrow keys still turn the view.
 */
export function firstPersonInput({ root, canvas, signal, active, pause, look }: Options) {
  const pad = root.querySelector<HTMLElement>('.fp-pad');
  const opts = { signal };
  // Who holds each action: a key, a mouse button or a finger.
  const holders = new Map<string | number, Action>();
  // A press that ends before the next frame still counts.
  const pressed = new Set<Action>();
  const fingers = new Map<number, Finger>();
  const stick = { right: 0, forward: 0 };
  let captured = false,
    aimLatched = false,
    touch = false;

  const held = (action: Action) => [...holders.values()].includes(action);
  const aiming = () => aimLatched || held('aim');
  const axis = (more: Action, less: Action) => Number(held(more)) - Number(held(less));

  function setTouch(on: boolean) {
    touch = on;
    root.classList.toggle('fp-touch', on);
    if (!on) aimLatched = false;
  }
  function begin(source: string | number, action: Action) {
    holders.set(source, action);
    pressed.add(action);
  }
  function moveStick(right: number, forward: number) {
    stick.right = right;
    stick.forward = forward;
    if (pad) pad.style.transform = `translate(${right * 31}px, ${-forward * 31}px)`;
  }
  function reset() {
    holders.clear();
    pressed.clear();
    fingers.clear();
    aimLatched = false;
    moveStick(0, 0);
  }
  /** Lets go of everything, the mouse included. */
  function release() {
    reset();
    captured = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  /** Asks for the mouse. Call it from a click or a key press. */
  async function capture() {
    if (touch || !canvas.requestPointerLock) return;
    try {
      await canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try {
        await canvas.requestPointerLock();
      } catch {
        // Dragging and the arrow keys still work, and the next click asks again.
      }
    }
  }

  // A laptop with a touchscreen still starts with its mouse.
  setTouch(matchMedia('(pointer: coarse)').matches);
  signal.addEventListener('abort', release, { once: true });
  document.addEventListener(
    'pointerlockchange',
    () => {
      const had = captured;
      captured = document.pointerLockElement === canvas;
      if (captured && !active()) release();
      else if (had && !captured && active()) pause();
    },
    opts,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (!active() || event.metaKey || event.altKey || event.ctrlKey) return;
      const action = keys[event.code];
      if (!action) return;
      event.preventDefault();
      if (event.repeat) return;
      if (action === 'pause') pause();
      else begin(event.code, action);
    },
    opts,
  );
  window.addEventListener('keyup', (event) => holders.delete(event.code), opts);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault(), opts);
  // Mouse chords need a down and an up for each button. A pointerdown covers only
  // the first button in a chord, so holding aim would swallow the trigger.
  canvas.addEventListener(
    'mousedown',
    (event) => {
      if (!active() || touch) return;
      event.preventDefault();
      const action = mouseButtons[event.button];
      if (action) begin(`mouse ${event.button}`, action);
      if (!captured) void capture();
    },
    opts,
  );
  window.addEventListener('mouseup', (event) => holders.delete(`mouse ${event.button}`), opts);
  root.addEventListener(
    'pointerdown',
    (event) => {
      const finger = event.pointerType !== 'mouse';
      if (finger !== touch) setTouch(finger);
      if (!active() || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>('[data-control]')?.dataset.control;
      if (event.target !== canvas && !control) return;
      if (!finger && !control) return;
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      if (control && controlActions.has(control)) {
        const action = control as Action;
        if (action === 'aim') aimLatched = !aimLatched;
        else begin(event.pointerId, action);
        // The trigger thumb can also drag to aim.
        fingers.set(event.pointerId, { role: action === 'fire' ? 'look' : 'hold', ...at });
      } else {
        const walks = control === 'walk' || event.clientX < innerWidth * WALK_SIDE;
        const walking = [...fingers.values()].some((other) => other.role === 'walk');
        if (walks && walking) return;
        fingers.set(event.pointerId, { role: walks ? 'walk' : 'look', ...at });
      }
      root.setPointerCapture(event.pointerId);
    },
    opts,
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!active()) return;
      const finger = fingers.get(event.pointerId);
      if (!finger) {
        if (event.pointerType !== 'mouse' || !(captured || event.buttons)) return;
        const { movementX, movementY } = event;
        if (Math.max(Math.abs(movementX), Math.abs(movementY)) < MOUSE_JUMP)
          look(movementX, movementY, false);
        return;
      }
      const dx = event.clientX - finger.x,
        dy = event.clientY - finger.y;
      if (finger.role === 'walk') {
        const reach = Math.max(STICK_REACH, Math.hypot(dx, dy));
        moveStick(dx / reach, -dy / reach);
      } else if (finger.role === 'look') {
        look(dx, dy, true);
        finger.x = event.clientX;
        finger.y = event.clientY;
      }
    },
    opts,
  );
  function lift({ pointerId }: PointerEvent) {
    if (fingers.get(pointerId)?.role === 'walk') moveStick(0, 0);
    fingers.delete(pointerId);
    holders.delete(pointerId);
  }
  window.addEventListener('pointerup', lift, opts);
  window.addEventListener('pointercancel', lift, opts);

  return {
    capture,
    release,
    aiming,
    get touch() {
      return touch;
    },
    /** What the player wants now. Short presses are handed over once. */
    read() {
      const taps = new Set(pressed);
      pressed.clear();
      return {
        forward: clamp(stick.forward + axis('forward', 'back')),
        right: clamp(stick.right + axis('right', 'left')),
        turn: axis('turnRight', 'turnLeft'),
        tilt: axis('lookDown', 'lookUp'),
        sprint: held('sprint') || stick.forward > STICK_SPRINT,
        aim: aiming(),
        /** Held down, or pressed since the last read. */
        down: (action: Action) => held(action) || taps.has(action),
        /** Pressed since the last read. */
        tapped: (action: Action) => taps.has(action),
      };
    },
  };
}

export type Controls = ReturnType<ReturnType<typeof firstPersonInput>['read']>;
