// Distances use table coordinates. The cue ball is always number zero.
// The server plays the same shots in `backend/app/rooms/house_rules.py`. Moving balls only add,
// multiply, divide and take square roots, which give the same bits in Python and every browser.
// `Math.hypot`, `sin` and `cos` do not, and eight colliding balls would soon disagree.
export interface Point {
  x: number;
  y: number;
}
export interface Ball extends Point {
  id: number;
}
interface Rolling extends Ball {
  vx: number;
  vy: number;
}
export const radius = 14;
export const cloth = { left: 40, top: 37, right: 700, bottom: 367 };
const dt = 1 / 120;
const drag = 235;
export const pockets = [37, 367].flatMap((y) => [40, 370, 700].map((x) => ({ x, y })));
export const distance = (a: Point, b: Point) => {
  const x = a.x - b.x,
    y = a.y - b.y;
  return Math.sqrt(x * x + y * y);
};
/** One step from a towards b. */
export const toward = (a: Point, b: Point): Point => {
  const reach = distance(b, a);
  return reach ? { x: (b.x - a.x) / reach, y: (b.y - a.y) / reach } : { x: 1, y: 0 };
};
export const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
export const unit = (angle: number) => ({ x: Math.cos(angle), y: Math.sin(angle) });
export function shift(p: Point, direction: Point, length: number): Point {
  return { x: p.x + direction.x * length, y: p.y + direction.y * length };
}

export function rack(): Ball[] {
  const setup = [
    [205, 202],
    [486, 202],
    [511, 187.5],
    [536, 231],
    [536, 173],
    [511, 216.5],
    [536, 202],
    [561, 187.5],
  ];
  return setup.map(([x, y], id) => ({ x, y, id }));
}

// Move the cue out of the head spot if another ball has stopped there.
export function spotCue(remaining: Ball[]): Ball {
  for (const x of [205, 170, 135, 100]) {
    for (const d of [0, 35, -35, 70, -70, 105, -105]) {
      const spot = { x, y: 202 + d, id: 0 };
      if (remaining.every((b) => distance(spot, b) >= radius * 2)) return spot;
    }
  }
  // Fewer than eight objects cannot cover all of the above spots.
  return { x: 660, y: 202, id: 0 };
}

function cushion(b: Rolling) {
  const { left, top, right, bottom } = cloth;
  const x = clamp(b.x, left + radius, right - radius);
  const y = clamp(b.y, top + radius, bottom - radius);
  if ((b.x - x) * b.vx > 0) b.vx *= -0.82;
  if ((b.y - y) * b.vy > 0) b.vy *= -0.82;
  b.x = x;
  b.y = y;
}

function collide(a: Rolling, b: Rolling) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const sq = dx * dx + dy * dy;
  if (sq >= 4 * radius * radius) return false;
  const dist = Math.sqrt(sq);
  const x = dist > 0 ? dx / dist : 1,
    y = dist > 0 ? dy / dist : 0;
  const step = (2 * radius - dist) / 2;
  a.x -= x * step;
  b.x += x * step;
  a.y -= y * step;
  b.y += y * step;
  const velocity = (a.vx - b.vx) * x + (a.vy - b.vy) * y;
  if (velocity <= 0) return false;
  // Equal masses exchange the velocity component along the contact normal.
  const impulse = velocity * 0.968;
  a.vx -= x * impulse;
  a.vy -= y * impulse;
  b.vx += x * impulse;
  b.vy += y * impulse;
  return velocity > 16;
}

const snapshot = (balls: Ball[]) => balls.map(({ x, y, id }) => ({ x, y, id }));

// Precompute a bounded replay. Slow displays can skip samples without changing a pot.
export function strike(balls: Ball[], dir: Point, power: number) {
  const velocity = clamp(power, 0, 1) * 885 + 95;
  const moving = balls.map((ball) => ({
    ...ball,
    vx: ball.id === 0 ? dir.x * velocity : 0,
    vy: ball.id === 0 ? dir.y * velocity : 0,
  }));
  const frames = [snapshot(moving)];
  const potted: number[] = [];
  let firstHit = -1;
  for (let step = 1; step <= 600; step++) {
    for (let i = moving.length - 1; i >= 0; i--) {
      const b = moving[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (pockets.some((p) => distance(b, p) < 24)) {
        potted.push(b.id);
        moving.splice(i, 1);
      } else {
        cushion(b);
      }
    }
    for (let i = 0; i < moving.length; i++) {
      for (let j = i + 1; j < moving.length; j++) {
        if (collide(moving[i], moving[j]) && firstHit < 0) firstHit = step;
      }
    }
    let busy = false;
    for (const ball of moving) {
      cushion(ball);
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      const gain = speed > dt * drag ? (speed - dt * drag) / speed : 0;
      ball.vx *= gain;
      ball.vy *= gain;
      if (gain) busy = true;
    }
    if (step % 2 === 0 || !busy) frames.push(snapshot(moving));
    if (!busy) break;
  }
  const scratch = potted.includes(0);
  const end = snapshot(moving);
  if (scratch) end.unshift(spotCue(end));
  return { frames, potted, scratch, end, firstHit: firstHit * dt };
}

// Trace the entire radius of the moving cue, ending at the first ball or cushion.
export function guide(balls: Ball[], angle: number) {
  const cue = balls[0],
    dir = unit(angle);
  let length = Math.min(
    dir.x === 0
      ? Infinity
      : ((dir.x > 0 ? cloth.right - radius : cloth.left + radius) - cue.x) / dir.x,
    dir.y === 0
      ? Infinity
      : ((dir.y > 0 ? cloth.bottom - radius : cloth.top + radius) - cue.y) / dir.y,
  );
  let contact: Ball | undefined;
  for (const other of balls.slice(1)) {
    const dx = other.x - cue.x,
      dy = other.y - cue.y;
    const along = dx * dir.x + dy * dir.y;
    const cross = dx * dir.y - dy * dir.x;
    if (along <= 0 || Math.abs(cross) >= radius * 2) continue;
    const entry = Math.max(0, along - Math.sqrt(4 * radius * radius - cross * cross));
    if (entry < length) {
      contact = other;
      length = entry;
    }
  }
  return { end: shift(cue, dir, length), contact };
}

function clearPath(start: Point, end: Point, others: Ball[]) {
  const len = distance(start, end);
  if (len < 0.01) return false;
  const dir = { x: (end.x - start.x) / len, y: (end.y - start.y) / len };
  return others.every((b) => {
    const depth = (b.x - start.x) * dir.x + (b.y - start.y) * dir.y;
    return distance(b, shift(start, dir, clamp(depth, 0, len))) >= 2 * radius - 0.01;
  });
}

// A bounded house player reads only the visible resting balls. Up to 7 × 6
// contact points, no simulated future shots and no access to the human's aim.
export function lineUp(balls: Ball[], turn: number) {
  const [cue, ...targets] = balls;
  const nearest = targets.slice().sort((a, b) => distance(cue, a) - distance(cue, b))[0];
  if (!nearest) return { angle: 0, power: 0.6 };
  let angle = Math.atan2(nearest.y - cue.y, nearest.x - cue.x);
  let value = Infinity,
    power = 0.84;
  for (const ball of targets) {
    const others = targets.filter((b) => b !== ball);
    for (const pocket of pockets) {
      const travel = distance(ball, pocket);
      const normal = { x: (pocket.x - ball.x) / travel, y: (pocket.y - ball.y) / travel };
      const ghost = shift(ball, normal, -2 * radius);
      if (ghost.x < 54 || ghost.x > 686 || ghost.y < 51 || ghost.y > 353) continue;
      const bearing = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
      const dot = Math.cos(bearing) * normal.x + Math.sin(bearing) * normal.y;
      const lead = distance(cue, ghost);
      if (dot <= 0.42 || !clearPath(cue, ghost, others) || !clearPath(ball, pocket, others))
        continue;
      const cost = (lead + travel) / dot;
      if (cost < value) {
        value = cost;
        angle = bearing;
        power = clamp((Math.sqrt(2 * drag * (lead + travel / (dot * dot))) + 32) / 885, 0.42, 1);
      }
    }
  }
  return { angle: angle + Math.sin(turn * 19.47) * 0.011, power };
}
