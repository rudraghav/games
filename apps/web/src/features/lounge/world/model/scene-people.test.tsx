import { expect, it } from 'vitest';
import { LoungeWorld } from '../lounge-world';
import { layoutFor } from './destinations';
import { scenePeople } from './scene-people';

it('marks you, and who is speaking by voice or by a bubble', () => {
  const world = new LoungeWorld(layoutFor('garden'));
  world.setProfile({ id: 'self', name: 'Asha', avatar: 0, frame: null });
  const you = world.people(0)[0];
  const others = ['typing', 'talking'].map((id) => ({ ...you, id, kind: 'remote' as const }));
  world.bubbles.set('typing', { text: 'Hello', until: 9, at: 0, emote: null, toy: null });
  const speaking = (voices?: ReadonlySet<string>) =>
    scenePeople(world, [you, ...others], true, voices).map((p) => p.speaking);
  expect(speaking()).toEqual([false, true, false]);
  expect(speaking(new Set(['talking']))).toEqual([false, true, true]);
  const drawn = scenePeople(world, [you, ...others], true);
  expect(drawn.map((p) => p.self)).toEqual([true, false, false]);
  expect(drawn[1]).toMatchObject({ x: you.x, z: you.z, lean: 0, bob: 0 });
});
