import type { SceneHandle, ScenePick, SalonSceneProps } from './SalonScene';
import { joystickInput, joystickKnob } from './model/motion';

interface MapRenderer {
  readonly props: {
    world: Pick<SalonSceneProps['world'], 'joystick'>;
    overlay: Pick<SalonSceneProps['overlay'], 'joystick'>;
    onPick: SalonSceneProps['onPick'];
  };
  pick(x: number, y: number): ScenePick | null;
  zoomAt: SceneHandle['zoomAt'];
}

/** Tap to walk or pick, drag for the joystick (touch), pinch and wheel to zoom. */
export function attachInput(element: HTMLElement, renderer: MapRenderer) {
  const pointers = new Map<
    number,
    { x: number; y: number; startX: number; startY: number; at: number; type: string }
  >();
  let pinch: { distance: number } | null = null;
  let stick: { id: number; base: HTMLDivElement; knob: HTMLSpanElement } | null = null;
  const props = () => renderer.props;
  function down(event: PointerEvent) {
    element.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      at: performance.now(),
      type: event.pointerType,
    });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) };
      if (stick) endStick();
    }
  }
  function endStick() {
    stick?.base.remove();
    stick = null;
    props().world.joystick = { x: 0, z: 0 };
  }
  function reset() {
    pointers.clear();
    pinch = null;
    if (stick) endStick();
  }
  function move(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    // The last finger of a pinch must lift before a new drag can start.
    if (pinch) {
      if (pointers.size !== 2) return;
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      renderer.zoomAt(distance / Math.max(1, pinch.distance), (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch.distance = distance;
      return;
    }
    // Press and drag on a touch screen: a joystick appears under the thumb.
    const dx = pointer.x - pointer.startX;
    const dy = pointer.y - pointer.startY;
    if (!stick && pointer.type !== 'mouse' && Math.hypot(dx, dy) > 12) {
      const rect = element.getBoundingClientRect();
      const base = document.createElement('div');
      base.className = 'lounge-joystick';
      base.style.left = `${pointer.startX - rect.left}px`;
      base.style.top = `${pointer.startY - rect.top}px`;
      const knob = base.appendChild(document.createElement('span'));
      props().overlay.joystick?.appendChild(base);
      stick = { id: event.pointerId, base, knob };
    }
    if (stick && stick.id === event.pointerId) {
      props().world.joystick = joystickInput(dx, dy);
      const knob = joystickKnob(dx, dy);
      stick.knob.style.transform = `translate3d(${knob.x}px, ${knob.z}px, 0)`;
    }
  }
  function up(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size === 0) pinch = null;
      return;
    }
    if (stick && stick.id === event.pointerId) {
      endStick();
      return;
    }
    if (!pointer) return;
    const moved = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    if (moved < 10 && performance.now() - pointer.at < 600) {
      const picked = renderer.pick(event.clientX, event.clientY);
      if (picked) props().onPick(picked);
    }
  }
  function cancel(event: PointerEvent) {
    pointers.delete(event.pointerId);
    if (stick?.id === event.pointerId) endStick();
    if (pointers.size === 0) pinch = null;
  }
  // A plain wheel (or a trackpad pinch, which arrives as a wheel with Ctrl) zooms around the
  // cursor. The map never pans by dragging: the camera follows you.
  function wheel(event: WheelEvent) {
    event.preventDefault();
    renderer.zoomAt(
      Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)),
      event.clientX,
      event.clientY,
    );
  }
  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', cancel);
  element.addEventListener('lostpointercapture', cancel);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  element.addEventListener('wheel', wheel, { passive: false });
  return () => {
    element.removeEventListener('pointerdown', down);
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', up);
    element.removeEventListener('pointercancel', cancel);
    element.removeEventListener('lostpointercapture', cancel);
    window.removeEventListener('blur', reset);
    document.removeEventListener('visibilitychange', reset);
    reset();
    element.removeEventListener('wheel', wheel);
  };
}
