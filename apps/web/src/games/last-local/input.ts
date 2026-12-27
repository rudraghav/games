import { stickScale, touchOptions, type TouchOptions } from './touch-controls';
import type { Input, Point } from './types';

export type Thumb = Point & { id: number; dx: number; dy: number };
export type Action = 'interact' | 'swap' | 'reload' | 'dash' | 'special';
const length = (x: number, y: number) => Math.hypot(x, y) || 1;

export function controls(
  surface: HTMLElement,
  pause: () => void,
  options: TouchOptions = touchOptions(),
) {
  let fixedLeft: Point | undefined, fixedRight: Point | undefined;
  const fixed = () => options.position !== 'floating' && !!fixedLeft && !!fixedRight;
  let left: Thumb | undefined;
  let right: Thumb | undefined;
  let cursor: Point | undefined;
  let firing = false,
    pendingSpace = false;
  let clickTarget: Point | undefined;
  // Latch a deliberate flick even when pointerup arrives before the next simulation step.
  let flick: Point | undefined;
  let stickHeld = false;
  let recentLift: (Point & { at: number }) | undefined;
  let lastMove: Point | undefined;
  let dashDirection: Point | undefined;
  let touch: boolean | undefined;
  let dir = { x: 1, y: 0 };
  const keys = new Set<string>(),
    actions = new Set<Action>();
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const mouse = (e: PointerEvent) => {
    cursor = { x: e.clientX, y: e.clientY };
  };
  const drag = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      mouse(e);
      // A second mouse button changes the active pointer via pointermove.
      // Support dodging mid-burst and releasing fire with the right button held.
      if (e.button === 2 && e.buttons & 2) actions.add('dash');
      if (e.button === 0) {
        firing = Boolean(e.buttons & 1);
        if (firing) clickTarget = cursor;
      }
      return;
    }
    const stick = left?.id === e.pointerId ? left : right?.id === e.pointerId ? right : null;
    if (!stick) return;
    const dx = e.clientX - stick.x,
      dy = e.clientY - stick.y;
    const scale = Math.max(1, length(dx, dy) / (47 * stickScale(options)));
    stick.dx = dx / scale;
    stick.dy = dy / scale;
    // After a long swipe, reverse direction without travelling all the way back.
    if (!fixed()) {
      stick.x = e.clientX - stick.dx;
      stick.y = e.clientY - stick.dy;
    }
    if (stick === right) {
      // Keep small corrections around the trigger point from continually
      // starting a new burst. A lift or return to centre still stops it.
      const held = Math.hypot(stick.dx, stick.dy) > (stickHeld ? 9 : 13) * stickScale(options);
      if (held && (!stickHeld || flick)) flick = { x: stick.dx, y: stick.dy };
      stickHeld = held;
    }
    if (stick === left && Math.hypot(stick.dx, stick.dy) > 8)
      lastMove = { x: stick.dx, y: stick.dy };
  };
  surface.addEventListener(
    'pointerdown',
    (e) => {
      touch = e.pointerType !== 'mouse';
      if (e.target !== surface) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') {
        mouse(e);
        if (e.button === 0) {
          firing = true;
          clickTarget = cursor;
        }
        if (e.button === 2) actions.add('dash');
        return;
      }
      const movement = e.clientX < surface.clientWidth / 2;
      const origin = fixed() ? (movement ? fixedLeft : fixedRight) : undefined;
      const stick = {
        id: e.pointerId,
        x: origin?.x ?? e.clientX,
        y: origin?.y ?? e.clientY,
        dx: 0,
        dy: 0,
      };
      if (movement) {
        cursor = undefined;
        if (
          !left &&
          recentLift &&
          lastMove &&
          e.timeStamp - recentLift.at < 215 &&
          Math.hypot(recentLift.x - e.clientX, recentLift.y - e.clientY) < 74
        ) {
          dashDirection = lastMove;
          actions.add('dash');
          recentLift = undefined;
        }
        left ??= stick;
      } else {
        right ??= stick;
        cursor = undefined;
      }
      if (origin) drag(e);
    },
    opts,
  );
  surface.addEventListener('pointermove', drag, opts);
  const up = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      // A normal release also emits lostpointercapture. Keep a completed click.
      if (e.type === 'pointercancel' || (e.type === 'lostpointercapture' && firing))
        clickTarget = undefined;
      firing = false;
    }
    if (left?.id === e.pointerId) {
      recentLift =
        e.type === 'pointerup' && Math.hypot(left.dx, left.dy) > 8
          ? { x: e.clientX, y: e.clientY, at: e.timeStamp }
          : undefined;
      left = undefined;
    }
    if (right?.id === e.pointerId) {
      if (e.type !== 'pointerup') flick = undefined;
      right = undefined;
      stickHeld = false;
    }
  };
  for (const event of ['lostpointercapture', 'pointercancel', 'pointerup'] as const)
    surface.addEventListener(event, up, opts);
  surface.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || surface.hidden || surface.inert) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) pause();
        return;
      }
      if (!/^(Arrow(Up|Down|Left|Right)|Key[WASDQERF]|Shift(Left|Right)|Space)$/.test(e.code))
        return;
      e.preventDefault();
      if (!left && !right) touch = false;
      keys.add(e.code);
      if (!e.repeat) {
        if (e.code === 'Space') pendingSpace = true;
        if (e.code === 'KeyQ') actions.add('swap');
        if (e.code === 'KeyE') actions.add('interact');
        if (e.code === 'KeyF') actions.add('special');
        if (e.code === 'KeyR') actions.add('reload');
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') actions.add('dash');
      }
    },
    opts,
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts);
  const reset = () => {
    keys.clear();
    actions.clear();
    left = right = cursor = flick = clickTarget = undefined;
    firing = pendingSpace = stickHeld = false;
    lastMove = recentLift = dashDirection = undefined;
  };
  window.addEventListener('blur', reset, opts);
  return {
    action: (name: Action) => actions.add(name),
    reset,
    destroy: () => {
      abort.abort();
      reset();
    },
    layout(move: Point, aim: Point) {
      fixedLeft = move;
      fixedRight = aim;
    },
    autoFire: () => options.autoFire && !!left && !right && !cursor && !firing,
    sticks: () => ({ left, right, cursor, scale: stickScale(options) }),
    onTouch: (fallback: boolean) => Boolean(left || right || (touch ?? fallback)),
    faceForward: () => {
      dir = { x: 1, y: 0 };
    },
    sample(origin: Point, squash: number): Input {
      const key = (name: string, arrow: string) =>
        Number(keys.has('Key' + name) || keys.has('Arrow' + arrow));
      let mx = key('D', 'Right') - key('A', 'Left'),
        my = key('S', 'Down') - key('W', 'Up');
      if (left) {
        const r = length(left.dx, left.dy),
          m = Math.max(0, Math.min(1, (r / stickScale(options) - 4) / 25)) / r;
        mx = left.dx * m;
        my = left.dy * m;
      }
      const dashAngle =
        dashDirection && !mx && !my ? Math.atan2(dashDirection.y, dashDirection.x) : undefined;
      dashDirection = undefined;
      const d = Math.max(1, length(mx, my));
      // A quick click can finish and move away between frames. Held fire tracks live motion.
      const target = !firing && clickTarget ? clickTarget : cursor;
      const x = flick?.x ?? right?.dx ?? (target ? target.x - origin.x : 0);
      const y = (flick?.y ?? right?.dy ?? (target ? target.y - origin.y : 0)) / squash;
      const r = length(x, y);
      if (r > 3) dir = { x: x / r, y: y / r };
      const pressed = pendingSpace || !!clickTarget || !!flick;
      const input = {
        mx: mx / d,
        my: my / d,
        ax: dir.x,
        ay: dir.y,
        assist: !!(right || flick),
        pressed,
        dash: actions.has('dash'),
        dashAngle,
        special: actions.has('special'),
        fire: pressed || firing || keys.has('Space') || stickHeld,
        swap: actions.has('swap'),
        interact: actions.has('interact'),
        reload: actions.has('reload'),
      };
      actions.clear();
      pendingSpace = false;
      flick = clickTarget = undefined;
      return input;
    },
  };
}
