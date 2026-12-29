import type { Arena, Point, Rect } from './types';

// Solo Open Field has no perimeter. A two-seat session and its presentation
// copies keep their shared arena and all existing wire limits.
/** How close a teammate must stay to help someone up. */
export const reviveRadius = 1.8;
export const roaming = (s: { map: Arena; team?: unknown }) => s.map.id === 'field' && !s.team;
export const fieldViewRadius = 18;

export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
// Keep the existing 40 x 30 radar and spectator format. Its roaming
// window is 80 x 60 units, following the player with north always up.
export const localX = (x: number, center: number) => 20 + clamp((x - center) / 2, -20, 20);
export const localY = (y: number, center: number) => 15 + clamp((y - center) / 2, -15, 15);
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const inside = (p: Point, r: Rect, margin = 0) =>
  Math.abs(p.x - r.x) < r.w / 2 + margin && Math.abs(p.y - r.y) < r.h / 2 + margin;

// Feet use a small, common footprint. A giant can follow a walker through a narrow
// alley. Weapon hit boxes use the separate, larger visible radius of its torso.
const FOOT = 0.42;
const EPS = 1e-6;

// Map walls are static between buildNav calls. For routine moves and
// separation, each cell lists every wall the swept footprint can touch.
// Preserve wall order and use the full list for long dashes or knockback.
const MAX_STEP = 0.25;
const empty: Rect[] = [];
const nearby = new WeakMap<Rect[], { count: number; cells: Rect[][] }>();
function indexWalls(walls: Rect[]) {
  if (walls.length < 4) return;
  const cells: Rect[][] = [];
  for (const w of walls) {
    const dx = w.w / 2 + FOOT + MAX_STEP + EPS,
      dy = w.h / 2 + FOOT + MAX_STEP + EPS;
    for (let y = Math.max(0, Math.floor(w.y - dy)); y <= w.y + dy && y < 30; y++)
      for (let x = Math.max(0, Math.floor(w.x - dx)); x <= w.x + dx && x < 40; x++)
        (cells[y * 40 + x] ??= []).push(w);
  }
  nearby.set(walls, { count: walls.length, cells });
}

export function move(p: Point, dx: number, dy: number, walls: Rect[], open = false) {
  if (open && !walls.length) {
    p.x += dx;
    p.y += dy;
    return;
  }
  // Axis sliding, resolving even very thin barricades by testing the leading edge.
  const ox = p.x,
    oy = p.y;
  if (
    walls.length &&
    Math.abs(dx) <= MAX_STEP &&
    Math.abs(dy) <= MAX_STEP &&
    ox >= FOOT &&
    ox <= 40 - FOOT &&
    oy >= FOOT &&
    oy <= 30 - FOOT
  ) {
    const index = nearby.get(walls);
    if (index && index.count === walls.length)
      walls = index.cells[Math.floor(oy) * 40 + Math.floor(ox)] ?? empty;
  }
  p.x = open ? ox + dx : clamp(ox + dx, FOOT, 40 - FOOT);
  for (const w of walls) {
    if (Math.abs(oy - w.y) >= w.h / 2 + FOOT - EPS) continue;
    const l = w.x - w.w / 2 - FOOT,
      r = w.x + w.w / 2 + FOOT;
    if (ox <= l + EPS && p.x > l) p.x = l;
    if (ox >= r - EPS && p.x < r) p.x = r;
  }
  p.y = open ? oy + dy : clamp(oy + dy, FOOT, 30 - FOOT);
  for (const w of walls) {
    if (Math.abs(p.x - w.x) >= w.w / 2 + FOOT - EPS) continue;
    const t = w.y - w.h / 2 - FOOT,
      b = w.y + w.h / 2 + FOOT;
    if (oy <= t + EPS && p.y > t) p.y = t;
    if (oy >= b - EPS && p.y < b) p.y = b;
  }
}

// Segment against expanded rectangle. First contact along p + t * (dx, dy).
// Negative means the vertical (Y) component reflects. Infinity means a miss.
export function crossing(p: Point, dx: number, dy: number, wall: Rect, pad = 0): number {
  const x = p.x - wall.x,
    y = p.y - wall.y,
    w = wall.w * 0.5 + pad,
    h = wall.h * 0.5 + pad;
  if (Math.abs(x) > w + Math.abs(dx) || Math.abs(y) > h + Math.abs(dy)) return Infinity;
  let tx = -Infinity,
    ux = Infinity,
    ty = -Infinity,
    uy = Infinity;
  if (Math.abs(dx) > EPS) {
    const side = dx > 0 ? w : -w;
    tx = (-side - x) / dx;
    ux = (side - x) / dx;
  } else if (Math.abs(x) > w) return Infinity;
  if (Math.abs(dy) > EPS) {
    const side = dy > 0 ? h : -h;
    ty = (-side - y) / dy;
    uy = (side - y) / dy;
  } else if (Math.abs(y) > h) return Infinity;
  const t = Math.max(0, tx, ty);
  if (t > 1 || t > Math.min(ux, uy)) return Infinity;
  return tx >= ty ? t : -t;
}
export function clear(a: Point, b: Point, walls: Rect[], pad = 0) {
  // Reject walls outside the segment's bounds before the exact slab test.
  // Keep a small margin so endpoint contacts still use crossing's tolerances.
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const x = a.x + dx * 0.5,
    y = a.y + dy * 0.5;
  const rx = Math.abs(dx) * 0.5 + pad + EPS,
    ry = Math.abs(dy) * 0.5 + pad + EPS;
  for (const wall of walls) {
    if (Math.abs(x - wall.x) > wall.w * 0.5 + rx || Math.abs(y - wall.y) > wall.h * 0.5 + ry)
      continue;
    if (crossing(a, dx, dy, wall, pad) !== Infinity) return false;
  }
  return true;
}

type Corner = Point & { edges: { i: number; dist: number }[]; cost: number; closed: boolean };
export type Navigation = { walls: Rect[]; corners: Corner[]; target: Point };

// For the small hand-built courses a visibility graph fits on a few dozen corners.
// Build one at start and once when the paid shortcut opens. The horde shares it.
export function buildNav(walls: Rect[]): Navigation {
  indexWalls(walls);
  const corners: Corner[] = [];
  for (const w of walls)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const p: Corner = {
          x: w.x + sx * (w.w / 2 + FOOT + 0.07),
          y: w.y + sy * (w.h / 2 + FOOT + 0.07),
          edges: [],
          cost: Infinity,
          closed: false,
        };
        if (
          p.x < FOOT ||
          p.y < FOOT ||
          p.x > 40 - FOOT ||
          p.y > 30 - FOOT ||
          walls.some((v) => inside(p, v, FOOT))
        )
          continue;
        for (let i = 0; i < corners.length; i++) {
          const q = corners[i];
          if (clear(p, q, walls, FOOT - EPS)) {
            const dist = distance(p, q);
            p.edges.push({ i, dist });
            q.edges.push({ i: corners.length, dist });
          }
        }
        corners.push(p);
      }
  return { walls, corners, target: { x: -10, y: -10 } };
}

export function pointNav(nav: Navigation, goal: Point, exact = false) {
  if (nav.target.x === goal.x && nav.target.y === goal.y) return;
  if (!exact && distance(nav.target, goal) < 0.14) return;
  const { corners, walls } = nav;
  nav.target = { x: goal.x, y: goal.y };
  for (const p of corners) {
    p.closed = false;
    p.cost = clear(p, goal, walls, FOOT - EPS) ? distance(p, goal) : Infinity;
  }
  for (let i = 0; i < corners.length; i++) {
    let nearest: Corner | undefined;
    for (const q of corners) if (!q.closed && q.cost < (nearest?.cost ?? Infinity)) nearest = q;
    if (!nearest) return;
    nearest.closed = true;
    for (const e of nearest.edges) {
      const end = corners[e.i];
      end.cost = Math.min(end.cost, nearest.cost + e.dist);
    }
  }
}

export function steer(nav: Navigation, p: Point, goal: Point): Point {
  if (clear(p, goal, nav.walls, FOOT - EPS)) return goal;
  let via = goal,
    cost = Infinity;
  for (const v of nav.corners) {
    if (v.cost >= cost) continue;
    // Neither axis can be longer than the straight-line distance.
    if (Math.abs(p.x - v.x) + v.cost >= cost || Math.abs(p.y - v.y) + v.cost >= cost) continue;
    const d = distance(p, v);
    if (d > 0.025 && d + v.cost < cost && clear(p, v, nav.walls, FOOT - EPS)) {
      via = v;
      cost = d + v.cost;
    }
  }
  return via;
}
