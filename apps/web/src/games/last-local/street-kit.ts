import type { Kit } from '../arcade-kit/scenery-kit';

/** The three built sides of the square. The camera stands on the south side, so nothing goes there. */
export type Side = 'north' | 'east' | 'west';

/**
 * What stands around one square in the low 3D view. Everything is drawn in local units: x runs
 * along the street, y is up and +z faces the square. One building is 4 wide and 2.4 deep, so its
 * front is at z = 1.2.
 */
export interface Street {
  /** Building `n` of the street, `high` units tall. A quay can put boats on one side instead. */
  house(k: Kit, n: number, high: number, side: Side): void;
  /** Lowest building, and how much taller the tallest one is. */
  rise: [low: number, extra: number];
  /** Over each way in. Keep the middle 2.6 units clear up to a height of 2.2. */
  arch(k: Kit): void;
  /** One of nine shapes far behind the rooftops. Dark, simple and never brighter than the houses. */
  far(k: Kit, i: number): void;
  /** Haze between the houses, and the sky from the top of the picture down to the rooftops. */
  air: { haze: number; sky: [top: string, high: string, glow: string] };
  /**
   * Parts of the map's own props that stand taller than a person. Each spot becomes its own piece,
   * which thins out while it is between the camera and the player.
   */
  tall?: {
    prop: 0 | 1 | 2;
    at: [x: number, z: number][];
    build(k: Kit, x: number, z: number): void;
  };
}
