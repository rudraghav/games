import { stickScale, touchOptions, type TouchOptions } from './touch-controls';
import type { Input, Point } from './types';

export type Thumb = Point & { id: number; dx: number; dy: number };
export type Action = 'interact' | 'swap' | 'reload' | 'dash' | 'special' | 'cycle';
const length = (x: number, y: number) => Math.hypot(x, y) || 1;

/** What the controls need from a camera with depth. */
export interface Lens {
  /** From the player to the ground under a screen point. */
  toward(at: Point): Point;
  /** A direction on the screen as one on the ground. */
  turn(x: number, y: number): Point;
}

export function controls(
  surface: HTMLElement,
  pause: () => void,
  options: TouchOptions = touchOptions(),
  onFireChange?: (enabled: boolean) => void,
) {
  let fixedLeft: Point | undefined, fixedRight: Point | undefined;
  const fixed = () => options.position !== 'floating' && !!fixedLeft && !!fixedRight;
  let left: Thumb | undefined;
  let right: Thumb | undefined;
  let cursor: Point | undefined;
  let tappedArrow: Point | undefined;
  let cycle: Input['cycle'];
  let lastWheel = -Infinity;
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
  const coarse = typeof matchMedia === 'function' ? matchMedia('(pointer:coarse)') : undefined;
  let dir = { x: 1, y: 0 };
  const keys = new Set<string>(),
    actions = new Set<Action>();
  const arrows = () => {
    const x = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    const y = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
    return x || y ? { x: x * 32, y: y * 32 } : undefined;
  };
  const autoFire = () => {
    if (!options.autoFire || right || firing) return false;
    // A touch player must be holding the movement stick. Desktop auto fire
    // can defend a stationary player, including before the first mouse move.
    if (left) return !cursor;
    return !(touch ?? coarse?.matches);
  };
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const mouse = (e: PointerEvent) => {
    touch = false;
    tappedArrow = undefined;
    cursor = { x: e.clientX, y: e.clientY };
  };
  const drag = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      // A trackpad hover must not steal an active thumb or leave auto fire
      // running after both sticks lift on a convertible laptop.
      if ((left || right) && !firing && !e.buttons) return;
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
  surface.addEventListener(
    'wheel',
    (e) => {
      if (
        surface.hidden ||
        surface.inert ||
        e.ctrlKey ||
        e.metaKey ||
        !e.deltaY ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      )
        return;
      e.preventDefault();
      // Smooth trackpads send a long tail of tiny inertial events for a single flick.
      const gap = e.timeStamp - lastWheel;
      lastWheel = e.timeStamp;
      if (!e.deltaMode && Math.abs(e.deltaY) < 45 && gap < 110) return;
      if (gap >= 55 || e.deltaMode) cycle = e.deltaY > 0 ? 1 : -1;
    },
    { ...opts, passive: false },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || surface.hidden || surface.inert) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) pause();
        return;
      }
      if (!/^(Arrow(Up|Down|Left|Right)|Key[WASDQERFGZX]|Shift(Left|Right)|Space)$/.test(e.code))
        return;
      e.preventDefault();
      if (!left && !right) touch = false;
      keys.add(e.code);
      if (!e.repeat) {
        if (e.code.startsWith('Arrow')) {
          cursor = undefined;
          tappedArrow = arrows();
        }
        if (e.code === 'KeyG') {
          options.autoFire = !options.autoFire;
          onFireChange?.(options.autoFire);
        }
        if (e.code === 'KeyZ') cycle = -1;
        if (e.code === 'KeyX') cycle = 1;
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
    tappedArrow = cycle = undefined;
    lastWheel = -Infinity;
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
    autoFire,
    sticks: () => ({
      left,
      right,
      cursor: autoFire() ? undefined : cursor,
      scale: stickScale(options),
    }),
    onTouch: (fallback: boolean) => Boolean(left || right || (touch ?? fallback)),
    faceForward: () => {
      dir = { x: 1, y: 0 };
    },
    /** `lens` is the street camera, which can lean. Without it, up on screen is always north. */
    sample(origin: Point, squash: number, lens?: Lens): Input {
      let mx = Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
        my = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
      if (left) {
        const r = length(left.dx, left.dy),
          m = Math.max(0, Math.min(1, (r / stickScale(options) - 4) / 25)) / r;
        mx = left.dx * m;
        my = left.dy * m;
      }
      const north = !lens || dashDirection === undefined;
      const flicked = north ? dashDirection : lens.turn(dashDirection!.x, dashDirection!.y);
      const dashAngle = flicked && !mx && !my ? Math.atan2(flicked.y, flicked.x) : undefined;
      dashDirection = undefined;
      const d = Math.max(1, length(mx, my));
      // A quick click can finish and move away between frames. Held fire tracks live motion.
      const target = !firing && clickTarget ? clickTarget : cursor;
      const arrow = target || right || flick || touch ? undefined : (arrows() ?? tappedArrow);
      const x = flick?.x ?? right?.dx ?? arrow?.x ?? (target ? target.x - origin.x : 0);
      const y = (flick?.y ?? right?.dy ?? arrow?.y ?? (target ? target.y - origin.y : 0)) / squash;
      const r = length(x, y);
      if (r > 3) {
        const mouse = !flick && !right && !arrow && target;
        // The mouse points at a spot on the ground. A stick or a key points along the screen.
        const way = !lens ? { x, y } : mouse ? lens.toward(mouse) : lens.turn(x, y);
        const far = length(way.x, way.y);
        if (far > 0) dir = { x: way.x / far, y: way.y / far };
      }
      if (lens) ({ x: mx, y: my } = lens.turn(mx, my));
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
        fire: pressed || firing || keys.has('Space') || stickHeld || (!!arrow && options.autoFire),
        cycle: actions.has('swap')
          ? undefined
          : (cycle ?? (actions.has('cycle') ? (1 as const) : undefined)),
        swap: actions.has('swap'),
        interact: actions.has('interact'),
        reload: actions.has('reload'),
      };
      actions.clear();
      pendingSpace = false;
      tappedArrow = cycle = undefined;
      flick = clickTarget = undefined;
      return input;
    },
  };
}
