import { anchorAt, type Zone } from './layout';
import { screenAxes } from './camera';
import { isTopDown } from './top-down';

/** The picture and the painted cushion lip use different origins. The walking
 * anchor never moves when a seated guest is aligned with the furniture. */
export type Sitting = 'standing' | 'cushion' | 'diwan';

export interface SeatPose {
  sitting: Sitting;
  /** Rendered seat surface above the local floor, including upper-storey furniture. */
  surface: number;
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

const standing: SeatPose = { sitting: 'standing', surface: 0, bottom: STAND, stand: true, shift: { x: 0, z: 0 }, roll: 0, lip: null, cushion: null };

/** The pose for someone at `point`, seated (on an anchor) or not, for a view turned by `yaw`. */
export function seatPose(zone: Zone, point: { x: number; z: number; seated: boolean }, yaw: number): SeatPose {
  if (!point.seated) return isTopDown(zone.id) ? { ...standing, stand: false } : standing;
  const anchor = anchorAt(zone, point, 0.3);
  if (!anchor || anchor.kind === 'stand') return isTopDown(zone.id) ? { ...standing, stand: false } : standing;
  if (anchor.kind === 'hearth') return { ...standing, sitting: 'diwan', surface: 0.25, bottom: 0.02, stand: false };
  // Seen from above there is no seat height, only a place to be.
  if (isTopDown(zone.id)) {
    const shift = { x: 0, z: anchor.kind === 'diwan' ? -0.79 * Math.sin(anchor.facing) : 0 };
    return { ...standing, sitting: anchor.kind === 'diwan' ? 'diwan' : 'cushion', surface: 0.04, stand: false, shift };
  }
  if (anchor.kind === 'diwan') {
    // Bench anchors are 0.45 outside the seat so walkers can reach them. Move
    // the hips just inside the cushion, leaving movement and audio untouched.
    const surface = zone.id === 'reef' || zone.id === 'garden' ? 0.46 : zone.id === 'terrace' ? 0.53 : 0.6;
    return { ...standing, sitting: 'diwan', surface, bottom: 0.02, stand: false,
      shift: { x: 0, z: -0.79 * Math.sin(anchor.facing) } };
  }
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
    // Model tops in venue-models, palace and destination-furniture.
    surface: zone.id === 'frat' ? 0.41 : zone.id === 'dunes' ? 0.32 : zone.id === 'salon' ? 0.2 : 0.25,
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

/**
 * Where a person's round picture goes: its lower edge on the stand, or just inside the seat, and
 * tilted back most of the way toward the camera so a face stays round. `radius` is the picture's.
 */
export function discPlacement(
  at: { x: number; y: number; z: number },
  pose: Pick<SeatPose, 'stand' | 'lip'>,
  radius: number,
  tilt: number,
  yaw: number,
) {
  // Looking straight down, a picture lies flat and faces you.
  const lean = tilt > 1.5 ? Math.PI / 2 : tilt * 0.75;
  const up = { x: -Math.sin(yaw) * Math.sin(lean), y: Math.cos(lean), z: -Math.cos(yaw) * Math.sin(lean) };
  // The salon's painted cushion front covers a little more of the picture than a plain seat does.
  const lower = pose.stand || lean === Math.PI / 2 ? STAND : pose.lip === null ? -0.03 : -0.12;
  // Centre the leaning picture over the feet, so a wall just behind someone never cuts it.
  const back = radius * Math.sin(lean);
  return {
    x: at.x + up.x * radius + Math.sin(yaw) * back,
    y: at.y + lower + up.y * radius,
    z: at.z + up.z * radius + Math.cos(yaw) * back,
    lean,
    up,
  };
}
