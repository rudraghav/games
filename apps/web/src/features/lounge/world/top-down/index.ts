import type { LoungeWorld } from '../lounge-world';
import { beachPlan } from '../model/beach';
import { buildTopDown } from './room';

/**
 * A top-down room in the shape the scene expects of any room. It has no walls, lamps or table
 * cloths of the usual kind, so those parts answer and do nothing.
 */
export async function buildFlatRoom(world: LoungeWorld, anisotropy: number, facing: () => number) {
  const flat = await buildTopDown(world, beachPlan, anisotropy, facing);
  const none = () => {};
  return {
    room: flat.room,
    flat,
    plan: beachPlan,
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
