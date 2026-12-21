import type { LoungeWorld } from './lounge-world';
import { bubbleWords } from './model/bubbles';
import { place, type Placement } from './model/declutter';
import type { SceneSpec } from './model/scene-spec';
import { TOY_REVEAL_MS } from './model/toys';
import type { OverlayRegistry } from './overlay';

export function syncAttribute(element: HTMLElement, name: string, value: string | null) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/** Batch only changed content. A label's first measured size includes badges, icons and new words. */
export function prepareLabels(
  overlay: OverlayRegistry,
  spec: Pick<SceneSpec, 'people' | 'tables' | 'level'>,
  bubbles: LoungeWorld['bubbles'],
  visible: ReadonlyMap<string, unknown>,
  now: number,
) {
  for (const table of spec.tables) {
    if (!table.label && !table.group) continue;
    const element = overlay.tables.get(table.spot.id);
    if (!element) continue;
    const text =
      table.label && table.group ? table.label + ' · ' + table.group : (table.label ?? table.group);
    if (element.textContent !== text) element.textContent = text;
    if ((element.dataset.busy === 'true') !== table.busy) element.dataset.busy = String(table.busy);
    if (element.dataset.level !== spec.level) element.dataset.level = spec.level;
  }
  for (const person of spec.people) {
    const tag = overlay.tags.get(person.id);
    const seated = person.seated && spec.level === 'close';
    if (tag && (tag.dataset.seated === 'true') !== seated) tag.dataset.seated = String(seated);
    if (spec.level === 'far' || !visible.has(person.id)) continue;
    const bubble = bubbles.get(person.id);
    if (!bubble || bubble.until <= now) continue;
    const element = overlay.bubbles.get(person.id);
    const words = element?.firstElementChild;
    if (!element || !words) continue;
    const text = bubbleWords(bubble, person.self ? null : person.name, now);
    if (words.textContent !== text) words.textContent = text;
    const toy = bubble.toy;
    syncAttribute(element, 'data-emote', bubble.emote);
    syncAttribute(element, 'data-toy', toy?.kind ?? null);
    syncAttribute(element, 'data-revealed', toy ? String(now - bubble.at >= TOY_REVEAL_MS) : null);
    syncAttribute(element, 'data-toy-face', toy?.kind === 'flip' ? toy.side : null);
  }
}

/** Prefer sites clear of faces. Fall back above the speaker without covering another bubble.
 * Keep the measured size so positioning the tail never forces another layout. */
export function positionBubbles(obstacles: Placement[], bubbles: Placement[]) {
  const result = new Map<string, Placement>();
  if (!bubbles.length) return result;
  const spaced = place([...obstacles.filter((box) => box.fixed), ...bubbles], 6);
  const settled = bubbles
    .filter((box) => spaced.has(box.id))
    .map((box) => ({ ...box, ...spaced.get(box.id)!, fixed: true }));
  const remaining = bubbles
    .filter((box) => !spaced.has(box.id))
    .map((box) => ({ ...box, alternatives: undefined, ignore: undefined }));
  const crowded = place([...settled, ...remaining], 6 - settled.length);
  for (const box of bubbles) {
    const at = spaced.get(box.id) ?? crowded.get(box.id);
    if (at)
      result.set(box.id, {
        ...box,
        ...at,
        alternatives: undefined,
        ignore: undefined,
        priority: -5,
      });
  }
  return result;
}
