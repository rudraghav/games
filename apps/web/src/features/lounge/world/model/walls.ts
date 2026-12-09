import type { Zone } from './layout';

/**
 * The salon's painted walls (Codex's wave A art in `design/lounge-assets/wave-a/`), fitted to
 * the zone. Pure, so the fit is unit-tested: which painted piece hangs where, how wide, and
 * which way it faces. The renderer (`salon-walls.ts`) only draws what this says.
 *
 * The camera looks from the south on a wide screen and from the west on a turned phone, so the
 * wall at the top of the screen is the north wall (five dusk windows, painted twice across) or
 * the east wall (the carved doorway at the end of the runner, a woven hanging either side).
 */
export type WallSide = 'north' | 'east' | 'south' | 'west';
export type WallArt = 'north' | 'side' | 'door';

/** Each piece's painted crop in pixels (the sidecars' cells, without the 4 px gutter). */
export const WALL_ART: Record<WallArt, { width: number; height: number }> = {
  north: { width: 1016, height: 248 },
  side: { width: 504, height: 248 },
  door: { width: 248, height: 504 },
};

/** The north wall's art fits twice across the salon at its own shape; every wall is this tall. */
export const NORTH_COPIES = 2;
/** The doorway's carved posts frame the runner; its arch rises above the wall like a portal. */
export const DOOR_WIDTH = 3;

export interface WallPanel {
  side: WallSide;
  art: WallArt;
  /** The middle of the panel's bottom edge, on the wall's inner face. */
  x: number;
  z: number;
  /** Along the wall, in world units. */
  width: number;
  height: number;
  /** Turn around the vertical so the painted face looks into the room. */
  turn: number;
}

/** How tall the walls are: the north wall's art at its own shape across half the north wall. */
export function wallHeight(zone: Zone) {
  const width = (zone.bounds.maxX - zone.bounds.minX) / NORTH_COPIES;
  return (width * WALL_ART.north.height) / WALL_ART.north.width;
}

export function doorHeight() {
  return (DOOR_WIDTH * WALL_ART.door.height) / WALL_ART.door.width;
}

/** A side panel's width at the walls' height, before it is fitted to a stretch of wall. */
function sideWidth(height: number) {
  return (height * WALL_ART.side.width) / WALL_ART.side.height;
}

/** Inner faces look into the room: a plane faces +z until turned. */
const TURN: Record<WallSide, number> = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 };

/**
 * Hang woven panels along one stretch of wall, as many as fit nearest their own shape, each
 * stretched a little to fill the stretch exactly. `from` and `to` run along the wall in the
 * direction the art reads left to right for someone facing that wall.
 */
function hangPanels(side: WallSide, from: number, to: number, at: number, height: number): WallPanel[] {
  const length = Math.abs(to - from);
  const count = Math.max(1, Math.round(length / sideWidth(height)));
  const width = length / count;
  const step = (to - from) / count;
  return Array.from({ length: count }, (_, index) => {
    const along = from + step * (index + 0.5);
    const across = side === 'north' || side === 'south' ? { x: along, z: at } : { x: at, z: along };
    return { side, art: 'side' as const, ...across, width, height, turn: TURN[side] };
  });
}

/** Every painted piece on every wall. */
export function wallPanels(zone: Zone): WallPanel[] {
  const { bounds, portal } = zone;
  const height = wallHeight(zone);
  const northWidth = (bounds.maxX - bounds.minX) / NORTH_COPIES;
  const panels: WallPanel[] = [];
  for (let index = 0; index < NORTH_COPIES; index += 1)
    panels.push({
      side: 'north',
      art: 'north',
      x: bounds.minX + northWidth * (index + 0.5),
      z: bounds.minZ,
      width: northWidth,
      height,
      turn: TURN.north,
    });
  // Facing the east wall (from the west), left is north and right is south.
  const doorFrom = portal.z - DOOR_WIDTH / 2;
  const doorTo = portal.z + DOOR_WIDTH / 2;
  panels.push(...hangPanels('east', bounds.minZ, doorFrom, bounds.maxX, height));
  panels.push({ side: 'east', art: 'door', x: bounds.maxX, z: portal.z, width: DOOR_WIDTH, height: doorHeight(), turn: TURN.east });
  panels.push(...hangPanels('east', doorTo, bounds.maxZ, bounds.maxX, height));
  // Facing the west wall (from the east), left is south; facing the south wall, left is east.
  panels.push(...hangPanels('west', bounds.maxZ, bounds.minZ, bounds.minX, height));
  panels.push(...hangPanels('south', bounds.maxX, bounds.minX, bounds.maxZ, height));
  return panels;
}

/**
 * How far past the wall at the top of the screen the camera may look, in floor units, so the
 * painted wall shows whole instead of a dark outside: its height as foreshortened by the tilt,
 * less a sliver so its top meets the screen's edge rather than the sky behind it.
 */
export function backWallMargin(height: number, tilt: number) {
  return Math.max(1.2, (height * Math.cos(tilt)) / Math.sin(tilt) - 0.2);
}
