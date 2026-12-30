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
export const ZOOM_MIN = 8;
export const ZOOM_MAX = 110;
/** Below this the view is "far" (the zone as a map); above `CLOSE_AT`, "close". */
export const FAR_BELOW = 28;
export const CLOSE_AT = 80;
/** The closest a whole-room view may be, so that it still differs from standing in the room. */
export const FAR_MOST = 46;

/**
 * Where "far" begins on this screen. On a large one the whole room fits at a closer zoom, and
 * that view is still the map.
 */
export const farEdge = (floor: number) => Math.max(FAR_BELOW, floor + 3);

export type ZoomLevel = 'far' | 'room' | 'close';

export function levelOf(ppu: number, edge = FAR_BELOW): ZoomLevel {
  return ppu < edge ? 'far' : ppu >= CLOSE_AT ? 'close' : 'room';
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
export function levelBlend(ppu: number, edge = FAR_BELOW) {
  const fade = (edge: number, width: number) => Math.max(0, Math.min(1, (ppu - edge) / width + 0.5));
  return { room: fade(edge, 6), close: fade(CLOSE_AT, 10) };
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
/** A row of buttons over the chat box, with the gap under it. */
export const CHIP_ROW = 44 + GROUP_GAP;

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
 * How the camera looks at the floor: `tilt` from the horizontal and `yaw` around the vertical.
 * Yaw 0 puts north (−z) up the screen; on a portrait phone the lounge turns the view a quarter
 * (`PORTRAIT_YAW`) so the salon's long side (x) runs up the screen, with east up.
 */
export interface View {
  tilt: number;
  yaw: number;
}

export const PORTRAIT_YAW = -Math.PI / 2;
export const flatView: View = { tilt: CAMERA_TILT, yaw: 0 };

/** Turn the view a quarter on a portrait screen narrower than a tablet. */
export function yawFor(width: number, height: number) {
  return width < 700 && height > width ? PORTRAIT_YAW : 0;
}

/**
 * The camera tilts a little further down as you zoom out, so the far level reads as a map
 * (and the whole salon fills more of a tall phone): 55° in the room, 70° at the far level.
 */
export function tiltFor(ppu: number, reducedMotion = false, straightDown = false, edge = FAR_BELOW) {
  if (straightDown) return Math.PI / 2;
  const far = reducedMotion ? (levelOf(ppu, edge) === 'far' ? 1 : 0) : 1 - levelBlend(ppu, edge).room;
  return CAMERA_TILT + far * (FAR_TILT - CAMERA_TILT);
}

/** The world directions of screen right and screen down for a view. */
export function screenAxes(yaw: number) {
  return {
    right: { x: Math.cos(yaw), z: -Math.sin(yaw) },
    down: { x: Math.sin(yaw), z: Math.cos(yaw) },
  };
}

/** A screen-space direction (right, down) as a world direction for this yaw. */
export function screenToWorld(vector: { x: number; z: number }, yaw: number): Point {
  const { right, down } = screenAxes(yaw);
  return { x: right.x * vector.x + down.x * vector.z, z: right.z * vector.x + down.z * vector.z };
}

/** A world rectangle's size on screen in world units (across, and down before foreshortening). */
function screenExtent(focus: Rect, yaw: number) {
  const width = Math.max(0.5, focus.maxX - focus.minX);
  const depth = Math.max(0.5, focus.maxZ - focus.minZ);
  const turned = Math.abs(Math.sin(yaw)) > 0.5;
  return turned ? { across: depth, down: width } : { across: width, down: depth };
}

/**
 * Frame `focus` (a world rectangle) inside the safe area left by `insets`: the zoom that fits
 * it (never below `minimum`, never above `maximum`), and a target shifted so the focus's
 * centre sits at the safe area's centre rather than the screen's. Depth on screen is
 * foreshortened by the tilt; `margin` leaves room for perspective.
 */
export function fitToInsets(
  viewport: { width: number; height: number },
  insets: Insets,
  focus: Rect,
  options: { minimum: number; maximum: number; margin?: number; view?: View },
): Framing {
  const view = options.view ?? flatView;
  const margin = options.margin ?? 0.9;
  const safeWidth = Math.max(1, viewport.width - insets.left - insets.right);
  const safeHeight = Math.max(1, viewport.height - insets.top - insets.bottom);
  const extent = screenExtent(focus, view.yaw);
  const fits = Math.min((safeWidth * margin) / extent.across, (safeHeight * margin) / (extent.down * Math.sin(view.tilt)));
  const ppu = clampZoom(Math.max(options.minimum, Math.min(options.maximum, fits)));
  const centre = { x: (focus.minX + focus.maxX) / 2, z: (focus.minZ + focus.maxZ) / 2 };
  return { ppu, target: safeCentreTarget(viewport, insets, centre, ppu, view) };
}

/** The camera target that puts world point `at` at the centre of the safe area. */
export function safeCentreTarget(
  viewport: { width: number; height: number },
  insets: Insets,
  at: Point,
  ppu: number,
  view: View = flatView,
): Point {
  const dx = (insets.left - insets.right) / 2;
  const dy = (insets.top - insets.bottom) / 2;
  const shift = fromScreen({ x: dx, y: dy }, ppu, view);
  return { x: at.x - shift.x, z: at.z - shift.z };
}

/** A screen offset in pixels (right, down) as a world offset at the camera's target. */
export function fromScreen(offset: { x: number; y: number }, ppu: number, view: View = flatView): Point {
  return screenToWorld({ x: offset.x / ppu, z: offset.y / (ppu * Math.sin(view.tilt)) }, view.yaw);
}

/**
 * Zoom around a screen point: the world point under the cursor or pinch stays put. `offset`
 * is that point's distance from the screen centre in pixels; returns the camera target's shift.
 */
export function zoomAround(offset: { x: number; y: number }, from: number, to: number, view: View = flatView): Point {
  const before = fromScreen(offset, from, view);
  const after = fromScreen(offset, to, view);
  return { x: before.x - after.x, z: before.z - after.z };
}

/** Where a world point lands on screen in the flat approximation, relative to the centre. */
export function toScreenOffset(point: Point, target: Point, ppu: number, view: View = flatView) {
  const { right, down } = screenAxes(view.yaw);
  const dx = point.x - target.x;
  const dz = point.z - target.z;
  return { x: (dx * right.x + dz * right.z) * ppu, y: (dx * down.x + dz * down.z) * ppu * Math.sin(view.tilt) };
}

/** The far level's camera tilt (see `tiltFor`). */
export const FAR_TILT = (70 * Math.PI) / 180;

/**
 * How far out zooming goes: where the whole zone just fits the safe area (so on a portrait
 * phone, turned a quarter, it fills most of the height), never below `ZOOM_MIN` and never
 * closer than `FAR_MOST`.
 */
export function farFloor(viewport: { width: number; height: number }, insets: Insets, zone: Rect, yaw: number, tilt = FAR_TILT) {
  const whole = wholeRoom(zone, yaw, tilt);
  const { ppu } = fitToInsets(viewport, insets, whole, { minimum: ZOOM_MIN, maximum: ZOOM_MAX, margin: 0.97, view: { tilt, yaw } });
  // The near edge of the floor is closer to the camera, so it looks wider than the middle.
  const near = (screenExtent(whole, yaw).down / 2) * Math.cos(tilt);
  return Math.max(ZOOM_MIN, Math.min(FAR_MOST, ppu * (1 - near / distanceFor(ppu, viewport.height))));
}

/** The painted walls stand about this tall. */
const WALL_TALL = 4.4;
/** The floor, and the wall that shows above its far edge: what the overview has to fit. */
export function wholeRoom(bounds: Rect, yaw: number, tilt: number): Rect {
  const wall = (WALL_TALL * Math.cos(tilt)) / Math.sin(tilt);
  return {
    minX: bounds.minX + Math.min(0, -Math.sin(yaw)) * wall,
    maxX: bounds.maxX + Math.max(0, -Math.sin(yaw)) * wall,
    minZ: bounds.minZ - Math.max(0, Math.cos(yaw)) * wall,
    maxZ: bounds.maxZ,
  };
}

/**
 * Keep a world point (your circle) inside the safe area: the smallest shift of the camera
 * target that brings it inside, `radius` pixels clear of every edge.
 */
export function keepInSafeArea(
  viewport: { width: number; height: number },
  insets: Insets,
  point: Point,
  target: Point,
  ppu: number,
  radius: number,
  view: View = flatView,
): Point {
  const at = toScreenOffset(point, target, ppu, view);
  const left = insets.left - viewport.width / 2 + radius;
  const right = viewport.width / 2 - insets.right - radius;
  const top = insets.top - viewport.height / 2 + radius;
  const bottom = viewport.height / 2 - insets.bottom - radius;
  const clamp = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
  const wanted = { x: clamp(at.x, left, right), y: clamp(at.y, top, bottom) };
  const shift = fromScreen({ x: at.x - wanted.x, y: at.y - wanted.y }, ppu, view);
  return { x: target.x + shift.x, z: target.z + shift.z };
}

/** How far past a side wall the camera may look, in floor units. */
export const WALL_MARGIN = 1.2;

/**
 * Follow the viewer, but stop at the walls so the screen is not spent on the dark outside; a
 * room smaller than the view stays centred. Each end may allow a different margin: the wall at
 * the top of the screen is painted and tall, so the camera may look further past it there.
 */
export function keepInRoom(value: number, min: number, max: number, halfView: number, margins: { low: number; high: number } = { low: WALL_MARGIN, high: WALL_MARGIN }) {
  const low = min - margins.low + halfView;
  const high = max + margins.high - halfView;
  return low > high ? (min + max) / 2 + (margins.high - margins.low) / 2 : Math.min(high, Math.max(low, value));
}
