'use client';
import { useEffect } from 'react';

/**
 * Keeps the viewer's own pieces and next moves on screen, whatever else is open.
 *
 * Tables mark what belongs to the viewer: every `DecisionDock` carries
 * `data-viewer-pin="actions"`, private hands use `.private-hand` or
 * `data-viewer-pin="hand"`, and a region holding both can say
 * `data-viewer-pin="group"`. The room frame chooses from those marks, makes each
 * chosen element `position: sticky` at the bottom of the viewport (above the
 * phone's room sheet) and stacks them in page order. Tables keep their own markup
 * and order; nothing is moved or duplicated, so screen readers meet the dock where
 * the table puts it.
 */
export const PIN_SELECTOR = '[data-viewer-pin], .private-hand';

/** At most this share of the free viewport is pinned, so the table stays readable. */
export const PIN_SHARE = 0.55;
/** Moves taller than this share of the free viewport are left in place. */
const ACTIONS_SHARE = 0.7;
/** The most a minimised sheet (its peek bar) keeps at the bottom edge. */
const PEEK_SPACE = 64;

export interface PinCandidate {
  kind: 'actions' | 'hand';
  height: number;
}

/**
 * Chooses which candidates to pin, in page order. Move buttons always stay; a hand
 * joins them while the whole stack still fits in `cap`.
 */
export function choosePins(candidates: readonly PinCandidate[], cap: number): boolean[] {
  const chosen = candidates.map((candidate) => candidate.kind === 'actions');
  let used = candidates.reduce(
    (sum, candidate) => sum + (candidate.kind === 'actions' ? candidate.height : 0),
    0,
  );
  // Later hands sit closest to the moves, so they are kept first.
  for (let index = candidates.length - 1; index >= 0; index--) {
    const candidate = candidates[index];
    if (candidate.kind !== 'hand' || used + candidate.height > cap) continue;
    chosen[index] = true;
    used += candidate.height;
  }
  return chosen;
}

/**
 * Bottom offsets for pinned parts listed in page order. A part sits above every
 * later part that shares its column; parts side by side (a dock beside the hand on
 * a wide table) each keep their own place on the bottom edge.
 */
export function stackOffsets(
  parts: readonly { height: number; left: number; right: number }[],
  base: number,
): number[] {
  return parts.map((part, index) =>
    parts
      .slice(index + 1)
      .filter((later) => later.left < part.right - 1 && later.right > part.left + 1)
      .reduce((sum, later) => sum + later.height, base),
  );
}

function scrolls(element: Element) {
  const style = getComputedStyle(element);
  return /(auto|scroll|hidden)/.test(style.overflowX + style.overflowY);
}

/**
 * The element that should actually stick. A sticky box cannot leave its parent,
 * so a mark inside a wrapper that holds nothing else lifts to that wrapper; a mark
 * inside a scrolling box lifts to that box. Returns null when no small enough
 * element can stick.
 */
function stickyTarget(element: HTMLElement, frame: HTMLElement, others: Element[], cap: number) {
  let target = element;
  for (let parent = target.parentElement; parent && parent !== frame;) {
    const box = parent.getBoundingClientRect();
    const own = target.getBoundingClientRect();
    const holdsOthers = others.some((other) => other !== element && parent!.contains(other));
    // `display: contents` and other boxless wrappers measure 0 and are never lifted to.
    const wrapper = !holdsOthers && box.height >= own.height && box.height - own.height < 24;
    if (scrolls(parent)) {
      if (holdsOthers || box.height > cap) return null;
      target = parent;
    } else if (wrapper) target = parent;
    else break;
    parent = target.parentElement;
  }
  // Anything between the target and the frame that scrolls would trap it there.
  for (let parent = target.parentElement; parent && parent !== frame; parent = parent.parentElement)
    if (scrolls(parent)) return null;
  return target;
}

function visible(element: Element) {
  const box = element.getBoundingClientRect();
  return box.height > 0 && box.width > 0 && (element as HTMLElement).checkVisibility?.() !== false;
}

/**
 * Pins the viewer's area inside `frame`. `base` returns the space the room keeps at
 * the bottom of the viewport (the phone sheet or its peek bar), in pixels.
 * `--room-pin-height` on `host` reports the pinned stack's height so that sheet can
 * leave room for it.
 */
export function usePinnedDock(
  frame: HTMLElement | null,
  host: HTMLElement | null,
  enabled: boolean,
  base: () => number,
) {
  useEffect(() => {
    if (!frame || !host) return;
    const root: HTMLElement = frame;
    const page: HTMLElement = host;
    let pinned: HTMLElement[] = [];
    let offsets: number[] = [];
    let frameRequest = 0;
    let lastReserved = 0;
    let lastPinned: HTMLElement[] = [];
    let settleRequest = 0;
    // Retried for a few frames: the room's bottom padding for the sheet may still be
    // settling (reduced motion keeps a near-zero transition), capping the scroll.
    const settle = (attempt = 0) => {
      const behind = Math.max(
        0,
        ...pinned.map(
          (element, index) =>
            element.getBoundingClientRect().bottom - (window.innerHeight - offsets[index]),
        ),
      );
      if (behind <= 1) return;
      window.scrollBy({ top: Math.ceil(behind), behavior: 'instant' });
      if (attempt < 4) settleRequest = requestAnimationFrame(() => settle(attempt + 1));
    };
    const schedule = () => {
      if (!frameRequest) frameRequest = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    // Observing an element reports it once at once, so each is observed only once.
    const watched = new Set<HTMLElement>();
    const release = (element: HTMLElement) => {
      delete element.dataset.roomPin;
      delete element.dataset.roomPinTop;
      delete element.dataset.roomStuck;
      element.style.removeProperty('--pin-bottom');
    };
    const markStuck = () => {
      const bottom = window.innerHeight;
      pinned.forEach((element, index) => {
        const box = element.getBoundingClientRect();
        if (Math.abs(box.bottom - (bottom - offsets[index])) < 1.5)
          element.dataset.roomStuck = 'true';
        else delete element.dataset.roomStuck;
      });
    };
    function measure() {
      frameRequest = 0;
      // Measure from each element's place in the page, not from where it sticks.
      pinned.forEach(release);
      pinned = [];
      offsets = [];
      const reserved = base();
      page.style.setProperty('--room-sheet-space', `${Math.round(reserved)}px`);
      if (!enabled) {
        page.style.setProperty('--room-pin-height', '0px');
        return;
      }
      // The cap ignores a full sheet: the sheet shrinks to leave room for the dock,
      // never the other way round. Only the peek bar's strip is set aside.
      const free = window.innerHeight - Math.min(reserved, PEEK_SPACE);
      const cap = Math.max(0, free * PIN_SHARE);
      const marks = [...root.querySelectorAll<HTMLElement>(PIN_SELECTOR)].filter(visible);
      // An outer mark speaks for the marks inside it; a group too tall to pin lets
      // its own docks and hands be considered instead.
      const expand = (element: HTMLElement): HTMLElement[] => {
        const inner = marks.filter(
          (other) =>
            other !== element &&
            element.contains(other) &&
            !marks.some(
              (middle) =>
                middle !== element &&
                middle !== other &&
                element.contains(middle) &&
                middle.contains(other),
            ),
        );
        if (!inner.length || element.getBoundingClientRect().height <= cap) return [element];
        return inner.flatMap(expand);
      };
      const outer = marks.filter(
        (element) => !marks.some((other) => other !== element && other.contains(element)),
      );
      const chosenMarks = outer.flatMap(expand);
      const targets: { element: HTMLElement; kind: PinCandidate['kind']; height: number }[] = [];
      for (const mark of chosenMarks) {
        const target = stickyTarget(mark, root, chosenMarks, cap);
        if (!target || targets.some((entry) => entry.element === target)) continue;
        const actions =
          target.matches('[data-viewer-pin="actions"], [data-viewer-pin="group"]') ||
          Boolean(target.querySelector('[data-viewer-pin="actions"]'));
        targets.push({
          element: target,
          kind: actions ? 'actions' : 'hand',
          height: target.getBoundingClientRect().height,
        });
      }
      targets.sort((a, b) =>
        a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      );
      // Moves taller than most of the screen cannot usefully stay in view.
      const kept = choosePins(targets, cap)
        .map((keep, index) => (keep ? targets[index] : null))
        .filter((entry): entry is (typeof targets)[number] => Boolean(entry))
        .filter((entry) => entry.height <= free * ACTIONS_SHARE);
      // A sticky box cannot leave its parent. Each part must share a parent with the
      // bottom part, or it could be held back on top of it while the page scrolls.
      const last = kept.at(-1)?.element;
      const chosen = kept.filter(
        (entry) => entry.element === last || Boolean(entry.element.parentElement?.contains(last!)),
      );
      offsets = stackOffsets(
        chosen.map((entry) => {
          const box = entry.element.getBoundingClientRect();
          return { height: entry.height, left: box.left, right: box.right };
        }),
        reserved,
      );
      pinned = chosen.map((entry) => entry.element);
      pinned.forEach((element, index) => {
        element.dataset.roomPin = 'true';
        if (index === 0) element.dataset.roomPinTop = 'true';
        element.style.setProperty('--pin-bottom', `${offsets[index]}px`);
        if (!watched.has(element)) {
          watched.add(element);
          resize.observe(element);
        }
      });
      for (const element of watched)
        if (!pinned.includes(element)) {
          watched.delete(element);
          resize.unobserve(element);
        }
      // The tallest column decides how much of the screen the stack takes.
      const height = Math.max(
        0,
        ...chosen.map((entry, index) => offsets[index] - reserved + entry.height),
      );
      page.style.setProperty('--room-pin-height', `${Math.round(height)}px`);
      // A sticky part cannot rise above its parent's top. When the stack is first
      // pinned (the turn starts, a hand joins or leaves it) or a sheet opens or
      // resizes, a parent that starts low on a short screen can hold the stack below
      // its slot: half the moves off screen, the rest over their own heading. Scroll
      // once so every pinned part sits in its slot; later scrolling is the player's.
      const changed =
        pinned.length !== lastPinned.length ||
        pinned.some((element, index) => element !== lastPinned[index]);
      lastPinned = pinned;
      if (changed || Math.abs(reserved - lastReserved) > 1) {
        cancelAnimationFrame(settleRequest);
        settleRequest = requestAnimationFrame(() => settle());
      }
      lastReserved = reserved;
      markStuck();
    }
    resize.observe(root);
    const sheet = page.querySelector('.room-tools');
    if (sheet) resize.observe(sheet);
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, { childList: true, subtree: true });
    if (sheet) mutations.observe(sheet, { attributes: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', markStuck, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(frameRequest);
      cancelAnimationFrame(settleRequest);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', markStuck);
      pinned.forEach(release);
      page.style.removeProperty('--room-pin-height');
      page.style.removeProperty('--room-sheet-space');
    };
  }, [frame, host, enabled, base]);
}
