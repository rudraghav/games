import { describe, expect, it, vi } from 'vitest';
import { LoungeWorld } from './lounge-world';
import { partyScene } from './model/party-stage';
import { TOY_REVEAL_MS } from './model/toys';
import { createOverlayRegistry } from './overlay';
import { positionBubbles, prepareLabels } from './overlay-content';

describe('shared map label layout', () => {
  it('prepares text and badges without measuring or rewriting unchanged content', () => {
    const world = new LoungeWorld();
    const scene = partyScene(world, 0, 64, false);
    scene.people[0].seated = true;
    scene.level = 'close';
    const table = scene.tables[0];
    Object.assign(table, { label: 'Uno', group: 'Ana and Ben', busy: true });
    const overlay = createOverlayRegistry();
    const writes = vi.fn();
    const tag = {
      dataset: new Proxy<Record<string, string>>(
        {},
        {
          set(target, key, value) {
            writes();
            return Reflect.set(target, key, value);
          },
        },
      ),
      textContent: '',
      get offsetWidth() {
        throw Error('mixed write and layout phases');
      },
    };
    overlay.tables.set(table.spot.id, tag as unknown as HTMLElement);
    overlay.tags.set('self', tag as unknown as HTMLElement);
    const visible = new Map([['self', true]]);
    const update = () => prepareLabels(overlay, scene, world.bubbles, visible, 0);
    update();
    expect(tag.textContent).toBe('Uno · Ana and Ben');
    expect(tag.dataset).toEqual({ level: 'close', busy: 'true', seated: 'true' });
    writes.mockClear();
    update();
    expect(writes).not.toHaveBeenCalled();
    scene.level = 'room';
    update();
    expect(tag.dataset).toMatchObject({ level: 'room', seated: 'false' });
  });

  it('only prepares eligible bubbles and respects delayed toy reveals', () => {
    const world = new LoungeWorld();
    const scene = partyScene(world, 0, 64, false);
    world.bubbles.set('self', {
      text: 'Tails',
      at: 0,
      until: 5000,
      toy: { kind: 'flip', side: 'tails' },
      emote: null,
    });
    const overlay = createOverlayRegistry();
    const words = { textContent: '' };
    const attrs = new Map<string, string>();
    const bubble = {
      firstElementChild: words,
      getAttribute: (key: string) => attrs.get(key) ?? null,
      setAttribute: (key: string, value: string) => attrs.set(key, value),
      removeAttribute: (key: string) => attrs.delete(key),
    };
    overlay.bubbles.set('self', bubble as unknown as HTMLElement);
    const visible = new Map<string, boolean>();
    prepareLabels(overlay, scene, world.bubbles, visible, 0);
    expect(words.textContent).toBe('');
    visible.set('self', true);
    prepareLabels(overlay, scene, world.bubbles, visible, TOY_REVEAL_MS - 1);
    expect(words.textContent).not.toBe('Tails');
    expect(attrs.get('data-revealed')).toBe('false');
    prepareLabels(overlay, scene, world.bubbles, visible, TOY_REVEAL_MS);
    expect(words.textContent).toBe('Tails');
    expect(attrs.get('data-revealed')).toBe('true');
  });

  it('retains measured dimensions, avoids faces and caps the stack at six bubbles', () => {
    const face = { id: 'face', x: 0, y: 0, width: 25, height: 25, priority: 1, fixed: true };
    const bubbles = Array.from({ length: 7 }, (_, i) => ({
      id: String(i),
      x: 100 * i,
      y: 0,
      width: 70,
      height: 40,
      priority: i,
      alternatives: [{ x: 0, y: -80 }],
    }));
    const at = positionBubbles([face], bubbles);
    expect(at.size).toBe(6);
    expect(at.get('0')).toMatchObject({ x: 0, y: -80, width: 70, height: 40 });
    expect(positionBubbles([face], [{ ...bubbles[0], alternatives: [] }]).get('0')).toMatchObject({
      x: 0,
      y: 0,
    });
  });
});
