import { PERSON_DIAMETER, type Point, type Rect } from './layout';

/**
 * The camera, as plain numbers. Zoom is `ppu`: CSS pixels per world unit at the point the
 * camera looks at, so a medallion is `ppu * PERSON_DIAMETER` pixels across there. The renderer
 * turns it into a perspective camera's distance; everything here is unit-tested.
 */

/** The camera looks down at this angle from the horizontal, with a narrow field of view. */
export const CAMERA_TILT = (55 * Math.PI) / 180;
export const FIELD_OF_VIEW = 32;
/** Zoom limits: the whole zone on a phone, up to close faces. */
export const ZOOM_MIN = 9;
export const ZOOM_MAX = 110;
/** Below this the view is "far" (the zone as a map); above `CLOSE_AT`, "close". */
export const FAR_BELOW = 28;
export const CLOSE_AT = 80;

export type ZoomLevel = 'far' | 'room' | 'close';

export function levelOf(ppu: number): ZoomLevel {
  return ppu < FAR_BELOW ? 'far' : ppu >= CLOSE_AT ? 'close' : 'room';
}

/** How each level is announced to screen readers and shown in the toast. */
export const levelWords: Record<ZoomLevel, string> = {
  far: 'Zoomed out: whole salon',
  room: 'Room view',
  close: 'Zoomed in: close up',
};

/**
 * A 0..1 blend for each level's details, so moving between levels fades rather than pops
 * (instant under reduced motion, where the caller uses `levelOf` alone).
 */
export function levelBlend(ppu: number) {
  const fade = (edge: number, width: number) => Math.max(0, Math.min(1, (ppu - edge) / width + 0.5));
  return { room: fade(FAR_BELOW, 6), close: fade(CLOSE_AT, 10) };
}

export function clampZoom(ppu: number) {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, ppu));
}

/** The world distance from the camera to its target that gives this zoom. */
export function distanceFor(ppu: number, viewportHeight: number, fov = FIELD_OF_VIEW) {
  return viewportHeight / (2 * ppu * Math.tan((fov * Math.PI) / 360));
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Screen-edge UI keeps at least this far from the edges, and groups this far apart. */
export const EDGE_GAP = 16;
export const GROUP_GAP = 8;

/**
 * The default zoom for a viewport: a medallion at least 48px across on a 390px phone and
 * about 60px on a desktop, and a little smaller only on the narrowest phones.
 */
export function defaultZoom(width: number) {
  return clampZoom(width >= 900 ? 60 : Math.max(42, Math.min(54, width / 8)));
}

export function circlePixels(ppu: number) {
  return ppu * PERSON_DIAMETER;
}

export interface Framing {
  ppu: number;
  /** The world point the camera looks at. */
  target: Point;
}

/**
 * Frame `focus` (a world rectangle) inside the safe area left by `insets`: the zoom that fits
 * it (never below `minimum`, never above the default), and a target shifted so the focus's
 * centre sits at the safe area's centre rather than the screen's. Depth on screen is
 * foreshortened by the tilt; `margin` leaves room for perspective.
 */
export function fitToInsets(
  viewport: { width: number; height: number },
  insets: Insets,
  focus: Rect,
  options: { minimum: number; maximum: number; margin?: number },
): Framing {
  const margin = options.margin ?? 0.9;
  const safeWidth = Math.max(1, viewport.width - insets.left - insets.right);
  const safeHeight = Math.max(1, viewport.height - insets.top - insets.bottom);
  const width = Math.max(0.5, focus.maxX - focus.minX);
  const depth = Math.max(0.5, focus.maxZ - focus.minZ) * Math.sin(CAMERA_TILT);
  const fits = Math.min((safeWidth * margin) / width, (safeHeight * margin) / depth);
  const ppu = clampZoom(Math.max(options.minimum, Math.min(options.maximum, fits)));
  return { ppu, target: safeCentreTarget(viewport, insets, { x: (focus.minX + focus.maxX) / 2, z: (focus.minZ + focus.maxZ) / 2 }, ppu) };
}

/** The camera target that puts world point `at` at the centre of the safe area. */
export function safeCentreTarget(
  viewport: { width: number; height: number },
  insets: Insets,
  at: Point,
  ppu: number,
): Point {
  const dx = (insets.left - insets.right) / 2;
  const dy = (insets.top - insets.bottom) / 2;
  // A point `dx` right of the screen centre is `dx / ppu` world units east of the target.
  return { x: at.x - dx / ppu, z: at.z - dy / (ppu * Math.sin(CAMERA_TILT)) };
}

/**
 * Zoom around a screen point: the world point under the cursor or pinch stays put. `offset`
 * is that point's distance from the screen centre in pixels; returns the camera target's shift.
 */
export function zoomAround(offset: { x: number; y: number }, from: number, to: number): Point {
  const k = 1 / from - 1 / to;
  return { x: offset.x * k, z: (offset.y * k) / Math.sin(CAMERA_TILT) };
}

/** Where a world point lands on screen in the flat approximation, relative to the centre. */
export function toScreenOffset(point: Point, target: Point, ppu: number) {
  return { x: (point.x - target.x) * ppu, y: (point.z - target.z) * ppu * Math.sin(CAMERA_TILT) };
}

/**
 * Follow the viewer, but stop at the walls so the screen is not spent on the dark outside; a
 * room smaller than the view stays centred.
 */
export function keepInRoom(value: number, min: number, max: number, halfView: number) {
  const margin = 1.2;
  const low = min - margin + halfView;
  const high = max + margin - halfView;
  return low > high ? (min + max) / 2 : Math.min(high, Math.max(low, value));
}
