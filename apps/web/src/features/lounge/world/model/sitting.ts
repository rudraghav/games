import { anchorAt, type Zone } from './layout';
import { screenAxes } from './camera';

/**
 * How someone on an anchor is drawn, so sitting reads as sitting. Pure and unit-tested; the
 * renderer only applies it.
 *
 * - On a cushion: no brass stand; the circle sinks into the cushion so the cushion's own top
 *   hides its lower edge, Codex's painted cushion front (`cushion-lips.webp`) is drawn over it,
 *   and it leans a little toward the table.
 * - On a diwan's edge: no stand, the circle rests on the floor at the diwan.
 * - On a standing spot, or walking: the stand, as before.
 */
export type Sitting = 'standing' | 'cushion' | 'diwan';

export interface SeatPose {
  sitting: Sitting;
  /** The height of the circle's lower edge above the floor. */
  bottom: number;
  /** Whether the brass stand shows under the circle. */
  stand: boolean;
  /** A small shift toward the table, in world units. */
  shift: { x: number; z: number };
  /** A small lean toward the table as seen on screen, in radians (positive leans left). */
  roll: number;
  /** The cushion's colour in the cushion-front sheet, or null for none. */
  lip: number | null;
  /** The cushion under a sitter (its centre and size), where the painted front is drawn. */
  cushion: { x: number; z: number; size: number } | null;
}

/** The brass stand's height: a standing circle's lower edge. */
export const STAND = 0.08;
/** A sitter's lower edge: under the floor, so the cushion's top (at 0.155) and front cover it. */
export const SUNK = -0.12;
/** Toward the table: a little, so the cushion's front still covers the circle's edge. */
export const LEAN_SHIFT = 0.08;
export const LEAN_ROLL = 0.1;

/** Cells of `cushion-lips.webp`, left to right. */
export const LIP_CELL: Record<string, number> = {
  'cushion-indigo': 0,
  'cushion-saffron': 1,
  'cushion-turquoise': 2,
  'cushion-red': 3,
};

const standing: SeatPose = { sitting: 'standing', bottom: STAND, stand: true, shift: { x: 0, z: 0 }, roll: 0, lip: null, cushion: null };

/** The pose for someone at `point`, seated (on an anchor) or not, for a view turned by `yaw`. */
export function seatPose(zone: Zone, point: { x: number; z: number; seated: boolean }, yaw: number): SeatPose {
  if (!point.seated) return standing;
  const anchor = anchorAt(zone, point, 0.3);
  if (!anchor || anchor.kind === 'stand') return standing;
  // A diwan or the hearth's cushion: low and soft, with no stand and no table to lean to.
  if (anchor.kind === 'diwan' || anchor.kind === 'hearth') return { ...standing, sitting: 'diwan', bottom: 0.02, stand: false };
  const table = zone.spots.find((spot) => spot.id === anchor.spot);
  const cushion = zone.props.find((prop) => prop.kind.startsWith('cushion') && Math.hypot(prop.x - anchor.x, prop.z - anchor.z) < 0.05);
  let shift = { x: 0, z: 0 };
  let roll = 0;
  if (table) {
    const dx = table.x - anchor.x;
    const dz = table.z - anchor.z;
    const length = Math.hypot(dx, dz) || 1;
    shift = { x: (dx / length) * LEAN_SHIFT, z: (dz / length) * LEAN_SHIFT };
    // Lean the top of the circle toward the table: right on screen is a clockwise (negative) turn.
    const { right } = screenAxes(yaw);
    roll = -LEAN_ROLL * ((dx * right.x + dz * right.z) / length);
  }
  return {
    sitting: 'cushion',
    bottom: SUNK,
    stand: false,
    shift,
    roll,
    lip: cushion ? (LIP_CELL[cushion.kind] ?? null) : null,
    cushion: cushion ? { x: cushion.x, z: cushion.z, size: cushion.size } : null,
  };
}

/**
 * Where the painted cushion front stands: Codex painted it as a front view (its upper edge
 * dips around the sitter, tassels at its lower corners), so it faces the camera like the
 * circles do, its lower edge on the cushion's near side, just in front of the sitter. Its width
 * is the cushion's painted width (the sheet's 244 of 256 px), its height the sheet's shape.
 */
export const LIP_FORWARD = 0.16;
export const LIP_BASE = 0.1;
export function lipPlacement(cushion: { x: number; z: number; size: number }, yaw: number) {
  const { down } = screenAxes(yaw);
  const width = cushion.size * 0.82 * (244 / 256);
  return {
    x: cushion.x + down.x * LIP_FORWARD,
    z: cushion.z + down.z * LIP_FORWARD,
    /** The lower edge's height. */
    y: LIP_BASE,
    width,
    height: width * (56 / 120),
  };
}
