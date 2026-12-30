import type { Point } from './types';

const degrees = Math.PI / 180;
/** Height the camera looks at: the operator's chest. */
const focus = 0.95;
const pitch = 50 * degrees;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * A steady camera with real depth for the 3D streets. It never turns or tilts, so walls stay square
 * to the screen and up is always north. It stands far enough back to show as much of the fight as
 * the overhead view does, on a phone as well as on a desktop.
 */
export class StreetLens {
  /** Camera angle above the ground, as the sine used to flatten marks on the floor. */
  readonly squash = Math.sin(pitch);
  reach = 20;
  focal = 1;
  field = 36;
  /** Ground point in the middle of the picture. */
  x = 20;
  y = 15;
  private width = 0;
  private height = 0;

  follow(p: Point, w: number, h: number) {
    this.width = w;
    this.height = h;
    const aspect = w / h;
    // An upright phone sees a narrow street. A wider lens keeps the depth without standing miles back.
    this.field = clamp(50 - 20 * (aspect - 0.6), 36, 50);
    this.focal = h / 2 / Math.tan((this.field * degrees) / 2);
    // Ground units from the operator to each side of the picture.
    const half = clamp(12.5 * Math.sqrt(aspect / 1.6), 6.7, 13);
    this.reach = (half * this.focal) / (w / 2);
    this.x = clamp(p.x, half * 0.8, 40 - half * 0.8);
    // Stop near the south wall, with room under it for thumbs. Past it there is only the dark.
    this.y = 0;
    const below = this.unproject({ x: w / 2, y: h }).y;
    const thumbs = ((w <= 1050 ? 96 : 30) * this.reach) / this.focal;
    this.y = Math.min(Math.max(4.5, p.y - 0.3), 30.4 + thumbs - below);
  }

  /** Distance from the eye along the line of sight, and the offset up the picture. */
  private place(p: Point, height: number) {
    const along = this.y - p.y,
      rise = height - focus;
    return {
      up: along * Math.sin(pitch) + rise * Math.cos(pitch),
      depth: Math.max(1.2, this.reach + along * Math.cos(pitch) - rise * Math.sin(pitch)),
    };
  }

  /** Pixels in one unit at this spot. */
  size(p: Point, height = 0) {
    return this.focal / this.place(p, height).depth;
  }

  project(p: Point, height = 0) {
    const { up, depth } = this.place(p, height);
    const k = this.focal / depth;
    return { x: this.width / 2 + (p.x - this.x) * k, y: this.height / 2 - up * k };
  }

  /** The ground point under a pixel, at the given height. Above the horizon it stays far ahead. */
  unproject(at: Point, height = 0): Point {
    const sx = (at.x - this.width / 2) / this.focal,
      sy = (this.height / 2 - at.y) / this.focal;
    const sin = Math.sin(pitch),
      cos = Math.cos(pitch);
    const fall = sin - sy * cos;
    const drop = focus + this.reach * sin - height;
    const t = fall > 0.02 ? Math.min(80, drop / fall) : 80;
    return { x: this.x + t * sx, y: this.y + this.reach * cos - t * (cos + sy * sin) };
  }

  /** Where the eye is and what it looks at, for the 3D renderer. */
  eye() {
    return {
      x: this.x,
      y: this.y + this.reach * Math.cos(pitch),
      height: focus + this.reach * Math.sin(pitch),
      focus,
      field: this.field,
    };
  }
}
