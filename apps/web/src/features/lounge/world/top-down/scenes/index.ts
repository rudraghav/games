import type { TopDownPlan, TopDownRoom } from '../../model/top-down';

/** What each room looks like. It loads with the room, not with the lounge. */
export const scenes: Record<TopDownRoom, () => Promise<TopDownPlan>> = {
  beach: () => import('./beach').then((scene) => scene.plan),
  fair: () => import('./fair').then((scene) => scene.plan),
  lodge: () => import('./lodge').then((scene) => scene.plan),
};
