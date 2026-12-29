import type { Point } from './types';

/** Where the player looks, so the camera can lean the same way. */
export interface Glance {
  /** Heading on the ground, in radians. */
  angle: number;
  /** Run time in seconds. The camera only moves while the run does. */
  time: number;
  /** Reduced motion: the camera follows, but never swings or tilts. */
  still: boolean;
}

const degrees = Math.PI / 180;
const field = 40 * degrees;
/** Height the camera looks at: the operator's chest. */
const focus = 0.95;

/**
 * A low camera with real depth for the 3D streets. Looking up the street it drops to show the
 * hordes coming. Looking back it rises, so nobody is bitten by something below the screen.
 */
export class StreetLens {
  pitch = 40 * degrees;
  yaw = 0;
  reach = 15;
  focal = 1;
  /** Ground point in the middle of the picture. */
  x = 0;
  y = 0;
  private width = 0;
  private height = 0;
  private clock = -1;
  private look = { x: 0, y: -1 };

  follow(p: Point, w: number, h: number, { angle, time, still }: Glance) {
    this.width = w;
    this.height = h;
    const goal = still ? { x: 0, y: -0.35 } : { x: Math.cos(angle), y: Math.sin(angle) };
    const passed = time - this.clock;
    // Half a second to come round. A new run, or a jump in time, starts settled.
    const ease = this.clock < 0 || passed < 0 || passed > 0.5 ? 1 : 1 - Math.exp(-passed * 1.9);
    this.clock = time;
    this.look.x += (goal.x - this.look.x) * ease;
    this.look.y += (goal.y - this.look.y) * ease;
    const { x: side, y: back } = this.look;
    this.yaw = still ? 0 : side * 13 * degrees;
    this.pitch = (39 + 8.5 * back) * degrees;
    // A tall phone sees a narrower street, so step back to keep both pavements in view.
    const aspect = w / h;
    this.reach = 15.5 + 1.5 * Math.max(0, back) + 5 * Math.max(0, 2 - aspect);
    this.focal = h / 2 / Math.tan(field / 2);
    // Keep the operator a little below the middle and lead toward the aim.
    this.x = Math.min(35, Math.max(5, p.x + side * 1.5));
    // Stop at the south wall. Past it there is nothing to see but the dark.
    this.y = Math.min(25.2, Math.max(3.5, p.y - 1.5 + back * 1.5));
  }

  /** Distance from the eye along the line of sight, and the offsets across and up the picture. */
  private place(p: Point, height: number) {
    const dx = p.x - this.x,
      dy = p.y - this.y,
      rise = height - focus;
    const across = dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw),
      along = dx * Math.sin(this.yaw) - dy * Math.cos(this.yaw);
    return {
      across,
      up: along * Math.sin(this.pitch) + rise * Math.cos(this.pitch),
      depth: Math.max(1.2, this.reach + along * Math.cos(this.pitch) - rise * Math.sin(this.pitch)),
    };
  }

  /** Pixels in one unit at this spot. */
  size(p: Point, height = 0) {
    return this.focal / this.place(p, height).depth;
  }

  project(p: Point, height = 0) {
    const { across, up, depth } = this.place(p, height);
    const k = this.focal / depth;
    return { x: this.width / 2 + across * k, y: this.height / 2 - up * k };
  }

  /** The ground point under a pixel, at the given height. Above the horizon it stays far ahead. */
  unproject(at: Point, height = 0): Point {
    const sx = (at.x - this.width / 2) / this.focal,
      sy = (this.height / 2 - at.y) / this.focal;
    const sin = Math.sin(this.pitch),
      cos = Math.cos(this.pitch);
    const fall = sin - sy * cos;
    const drop = focus + this.reach * sin - height;
    const t = fall > 0.02 ? Math.min(80, drop / fall) : 80;
    const along = -this.reach * cos + t * (cos + sy * sin),
      across = t * sx;
    return {
      x: this.x + across * Math.cos(this.yaw) + along * Math.sin(this.yaw),
      y: this.y + across * Math.sin(this.yaw) - along * Math.cos(this.yaw),
    };
  }

  /** Where the eye is and what it looks at, for the 3D renderer. */
  eye() {
    const back = this.reach * Math.cos(this.pitch);
    return {
      x: this.x - Math.sin(this.yaw) * back,
      y: this.y + Math.cos(this.yaw) * back,
      height: focus + this.reach * Math.sin(this.pitch),
      focus,
      field: field / degrees,
    };
  }

  /** Turn a direction on the screen's stick or keys into one on the ground. */
  turn(x: number, y: number): Point {
    const cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw);
    return { x: x * cos - y * sin, y: x * sin + y * cos };
  }
}
