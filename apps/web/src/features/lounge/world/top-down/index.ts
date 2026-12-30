import type { LoungeWorld } from '../lounge-world';
import { isTopDown } from '../model/top-down';
import { buildTopDown } from './room';
import { scenes } from './scenes';

/**
 * A top-down room in the shape the scene expects of any room. It has no walls, lamps or table
 * cloths of the usual kind, so those parts answer and do nothing.
 */
export async function buildFlatRoom(world: LoungeWorld, anisotropy: number, facing: () => number) {
  const { id } = world.zone;
  const plan = await scenes[isTopDown(id) ? id : 'beach']();
  const flat = await buildTopDown(world, plan, anisotropy, facing);
  const none = () => {};
  return {
    room: flat.room,
    flat,
    plan,
    venue: {
      update: (seconds: number, reduced: boolean, active: boolean) => flat.update(seconds * 1000, seconds, reduced, active),
      hit: () => null,
    },
    setNearSide: none,
    walls: { height: 0, sway: none, update: none, setLight: none },
    nook: null,
    lamps: { update: none },
    shade: null,
    dressing: { update: none, steam: none },
    dispose: () => flat.dispose(),
  };
}
