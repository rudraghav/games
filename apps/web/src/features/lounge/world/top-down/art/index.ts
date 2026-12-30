import type { TopDownRoom } from '../../model/top-down';

/** One room's painted sheet: how large it is, and where each object is on it. */
export interface Sheet {
  sheet: { width: number; height: number };
  props: Readonly<Record<string, readonly [number, number, number, number]>>;
}
export const sheets: Record<TopDownRoom, () => Promise<Sheet>> = {
  beach: () => import('./beach'),
  fair: () => import('./fair'),
  lodge: () => import('./lodge'),
};
