import type { LoungeWorld } from '../lounge-world';
import { pose } from './motion';
import type { SpecInput } from './scene-spec';

/** People as the scene draws them. Only you lean and bob. A chat bubble counts as speaking. */
export function scenePeople(
  world: LoungeWorld,
  people: ReturnType<LoungeWorld['people']>,
  reduced: boolean,
  speaking?: ReadonlySet<string>,
): SpecInput['people'] {
  return people.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    frame: p.frame,
    photo: p.photo,
    x: p.x,
    z: p.z,
    seated: p.seated,
    held: p.held,
    self: p.kind === 'self',
    speaking: speaking?.has(p.id) || world.bubbles.has(p.id),
    ...(p.kind === 'self' ? pose(world.motion, reduced) : { lean: 0, bob: 0 }),
  }));
}
