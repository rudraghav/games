import type { Input, World } from './model';
import { clearPath, distance } from './geometry';

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

export function controls(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  active: () => boolean,
  menu: () => void,
) {
  const keys = new Set<string>();
  const opts = { signal };
  const fingers = new Map<number, { x: number; y: number; mode: string }>();
  const pad = root.querySelector<HTMLElement>('.cc-pad')!;
  let locked = false;
  let shot = false,
    fire = false,
    aim = false,
    use = false,
    swap = false,
    reload = false;
  let forward = 0,
    right = 0,
    yaw = 0,
    pitch = 0;
  let touch = navigator.maxTouchPoints > 0;
  root.classList.toggle('cc-touch', touch);
  function reset() {
    keys.clear();
    fingers.clear();
    pad.style.transform = '';
    shot = fire = aim = use = swap = reload = false;
    forward = right = 0;
  }
  function release() {
    reset();
    locked = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  function capture() {
    if (touch || !canvas.requestPointerLock) return;
    try {
      const result = canvas.requestPointerLock();
      result?.catch(() => {
        /* Drag or use arrows when capture isn't available. */
      });
    } catch {
      /* Some embedding contexts only support dragging. */
    }
  }
  document.addEventListener(
    'pointerlockchange',
    () => {
      const had = locked;
      locked = document.pointerLockElement === canvas;
      if (locked && !active()) return release();
      if (had && !locked && active()) menu();
    },
    opts,
  );
  signal.addEventListener('abort', release, { once: true });
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active() || e.metaKey || e.altKey || e.ctrlKey) return;
      if (
        !/^(Key[WASDEQRP]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right)|Escape)$/.test(e.code)
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      keys.add(e.code);
      switch (e.code) {
        case 'Escape':
        case 'KeyP':
          menu();
          break;
        case 'KeyE':
          use = true;
          break;
        case 'KeyR':
          reload = true;
          break;
        case 'KeyQ':
          swap = true;
          break;
        case 'Space':
          shot = true;
          break;
      }
    },
    opts,
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts);
  const turn = (dx: number, dy: number, rate: number) => {
    const k = rate * (aim ? 0.58 : 1);
    yaw += dx * k;
    pitch = clamp(pitch - dy * k, 1.38);
  };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
  // Mouse chords need a down/up for each button. Pointerdown only covers
  // the first button in a chord, so holding aim would swallow the trigger.
  canvas.addEventListener(
    'mousedown',
    (e) => {
      if (!active()) return;
      e.preventDefault();
      if (e.button === 0) shot = fire = true;
      if (e.button === 2) aim = true;
      if (!locked) capture();
    },
    opts,
  );
  window.addEventListener(
    'mouseup',
    (e) => {
      if (e.button === 0) fire = false;
      if (e.button === 2) aim = false;
    },
    opts,
  );
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!active()) return;
      const el = e.target as HTMLElement;
      const action = el.closest<HTMLElement>('[data-control]')?.dataset.control;
      if (el !== canvas && !action) return;
      const finger = e.pointerType !== 'mouse';
      if (!finger && !action) return;
      e.preventDefault();
      if (finger && !touch) {
        touch = true;
        root.classList.add('cc-touch');
      }
      const mode = action ?? (e.clientX < innerWidth * 0.43 ? 'walk' : 'look');
      if (mode === 'fire') shot = fire = true;
      if (mode === 'aim') aim = !aim;
      if (mode === 'swap') swap = true;
      if (mode === 'use') use = true;
      if (mode === 'reload') reload = true;
      fingers.set(e.pointerId, { mode, x: e.clientX, y: e.clientY });
      root.setPointerCapture(e.pointerId);
    },
    opts,
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!active()) return;
      const touch = fingers.get(e.pointerId);
      if (touch) {
        const dx = e.clientX - touch.x,
          dy = e.clientY - touch.y;
        if (touch.mode === 'walk') {
          const length = Math.max(43, Math.hypot(dx, dy));
          right = dx / length;
          forward = -dy / length;
          pad.style.transform = 'translate(' + right * 31 + 'px,' + -forward * 31 + 'px)';
        } else if (touch.mode === 'look' || touch.mode === 'fire') {
          turn(dx, dy, 3.4 / Math.min(650, innerWidth));
          touch.x = e.clientX;
          touch.y = e.clientY;
        }
      } else if (e.pointerType === 'mouse' && (locked || e.buttons))
        turn(e.movementX, e.movementY, 0.00245);
    },
    opts,
  );
  function up(e: PointerEvent) {
    const finger = fingers.get(e.pointerId);
    if (finger?.mode === 'walk') {
      forward = right = 0;
      pad.style.transform = '';
    }
    if (finger?.mode === 'fire') fire = false;
    fingers.delete(e.pointerId);
  }
  window.addEventListener('pointerup', up, opts);
  window.addEventListener('pointercancel', up, opts);
  const held = (key: string) => Number(keys.has(key));
  return {
    capture,
    release,
    face: (h: number, v: number) => {
      yaw = h;
      pitch = v;
    },
    read(dt: number, w: World, seat: number): Input {
      turn(held('ArrowRight') - held('ArrowLeft'), held('ArrowDown') - held('ArrowUp'), dt * 2.25);
      const trigger = fire || shot || keys.has('Space');
      if (touch && trigger) {
        // Mild assistance only around the reticle, never through walls.
        const p = w.players[seat];
        let best = 0.145,
          x = 0,
          y = 0;
        for (const b of w.zombies) {
          const delta = Math.atan2(b.x - p.x, p.z - b.z) - yaw;
          const h = Math.atan2(Math.sin(delta), Math.cos(delta)),
            v = Math.atan2(b.y - p.y - 0.17, distance(p, b)) - pitch;
          const error = Math.hypot(h, v);
          if (
            b.hp &&
            error < best &&
            clearPath(p.x, p.z, b.x, b.z, p.y + 1.58, b.y + 1.41, w.gate)
          ) {
            x = h;
            y = v;
            best = error;
          }
        }
        yaw += x * 0.36;
        pitch += y * 0.36;
      }
      const input = {
        yaw,
        pitch,
        forward: clamp(forward + held('KeyW') - held('KeyS'), 1),
        right: clamp(right + held('KeyD') - held('KeyA'), 1),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || forward > 0.94,
        fire: trigger,
        aim,
        use,
        swap,
        reload,
      };
      shot = use = swap = reload = false;
      return input;
    },
  };
}

export function heldInput(input: Input) {
  return { ...input, swap: false, use: false, reload: false };
}
