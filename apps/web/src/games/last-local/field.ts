import { fieldViewRadius, roaming } from './sim-geometry';
import { cue, random, type Mob, type SimState } from './sim-model';
import { drop } from './sim-market';
import { scoreKill } from './score-run';
import type { EnemyKind, Point } from './types';

// The field has no ranged enemies or upgrades. Vary the pressure by mixing
// fast pursuers with slower, heavier bodies that catch a circling player.
export function fieldKind(s: SimState): EnemyKind {
  const n = random(s);
  if (s.wave >= 3 && n < Math.min(0.055, 0.012 * (s.wave - 2))) return 'brute';
  return n < Math.min(0.35, (s.siege ? 0.16 : 0.08) + 0.025 * s.wave) ? 'runner' : 'walker';
}

// A viewport-independent ring keeps seeded challenges identical on any
// screen. Even the largest permitted camera leaves two units of clearance.
// Following ranks spill through staggered gaps instead of tracing a circle.
const arrival = fieldViewRadius + 2;
const tau = Math.PI * 2;
const turn = Math.PI * (3 - Math.sqrt(5));
function arrivalPoint(s: SimState, a: number, radius: number) {
  return { x: s.player.x + Math.cos(a) * radius, y: s.player.y + Math.sin(a) * radius };
}
function enter(s: SimState, count: number, place: (s: SimState, q: Point) => void) {
  const start = random(s) * tau;
  for (let i = 0; i < count; i++) {
    // Eight directions, with a slight drift between groups of eight.
    // Changing the order by three sectors spaces even a Classic opening.
    const angle = start + (i * 3 * tau) / 8 + Math.floor(i / 8) * turn + (random(s) - 0.5) * 0.54;
    for (let tries = 0; tries < 12; tries++) {
      const q = arrivalPoint(s, angle + tries * turn, arrival + random(s) * 5 + tries * 0.33);
      if (s.enemies.some((e) => (q.x - e.x) ** 2 + (q.y - e.y) ** 2 < 1)) continue;
      place(s, q);
      break;
    }
  }
}

/** Place newcomers over the horizon. `spread` is the arc they use, centred on your heading. */
export function bringIn(s: SimState, count: number, spread: number, place: (at: Point) => void) {
  const p = s.player;
  const moving = p.vx || p.vy;
  const heading = moving ? Math.atan2(p.vy, p.vx) : random(s) * tau;
  for (let i = 0; i < count; i++)
    for (let tries = 0; tries < 10; tries++) {
      const a = heading + (random(s) - 0.5) * spread;
      const q = arrivalPoint(s, a, arrival + random(s) * 3 + tries * 0.7);
      if (s.enemies.some((e) => (q.x - e.x) ** 2 + (q.y - e.y) ** 2 < 1)) continue;
      place(q);
      break;
    }
}

/** A spot over the horizon ahead, `side` units off the line and `deep` units past it. */
export function scatterAhead(s: SimState, side: number, deep: number, place: (at: Point) => void) {
  const p = s.player;
  const a = p.vx || p.vy ? Math.atan2(p.vy, p.vx) : p.angle;
  const far = Math.sqrt(Math.max(0, arrival ** 2 - side ** 2)) + deep;
  place({
    x: p.x + Math.cos(a) * far - Math.sin(a) * side,
    y: p.y + Math.sin(a) * far + Math.cos(a) * side,
  });
}

// A long sprint must not strand the wave behind the player. Bring a
// pursuer back from beyond the camera, still wounded and still part
// of the same wave. No new IDs, loot, free kills or difficulty changes.
export function returnPursuer(s: SimState, e: Mob) {
  const p = s.player;
  const moving = p.vx || p.vy;
  const direction = moving ? Math.atan2(p.vy, p.vx) : random(s) * tau;
  const span = s.remaining < 4 ? 0.35 : 2.8;
  const a = direction + (random(s) - 0.5) * span;
  const q = arrivalPoint(s, a, arrival + random(s) * 4);
  e.x = q.x;
  e.y = q.y;
  e.angle = a + Math.PI;
  e.impulseX = e.impulseY = e.vx = e.vy = 0;
}

// Travelling players run across loose supplies without having to loop
// back over old kills. Seeded cadence follows distance, never frame rate.
// Only spawn over the horizon and keep the same per-kind floor budgets.
export function fieldSupplies(s: SimState, dt: number) {
  const p = s.player;
  if (!p.vx && !p.vy) return;
  const trail = (s.fieldTrail ??= { distance: 7, drops: 0 });
  trail.distance += Math.hypot(p.vx, p.vy) * dt;
  if (trail.distance < 8) return;
  trail.distance -= 8;
  // Ammo every 16 units. Three early guns give a runner choices in
  // the first 20 seconds. After that, spread the next one out every
  // 80 units so kill drops matter and the pack stays quick to cycle.
  const beat = trail.drops++;
  const kind = beat % 2 ? 'gun' : 'ammo';
  const spacing = beat < 9 ? 4 : 10;
  if (kind === 'gun' && (beat - 9) % spacing !== 0) return;
  let kept = 0,
    count = 0;
  for (const item of s.pickups) {
    if ((item.x - p.x) ** 2 + (item.y - p.y) ** 2 > 31 ** 2 && !s.gunBag[item.id]) continue;
    s.pickups[kept++] = item;
    if (item.kind === kind) count++;
  }
  s.pickups.length = kept;
  if (count >= (kind === 'ammo' ? 8 : 6)) return;
  const angle = Math.atan2(p.vy, p.vx) + (random(s) - 0.5) * 0.105;
  const q = arrivalPoint(s, angle, arrival + random(s) * 1.75);
  if (!s.pickups.some((item) => (q.x - item.x) ** 2 + (q.y - item.y) ** 2 < 3)) drop(s, q, kind);
}

// Open with loose groups separated by three escape lanes. Offset the
// next line of attackers slightly, keeping a gap all the way through.
// The rings extend far enough to fit a full wave even at a corner.
export function fieldOpening(s: SimState, count: number, place: (s: SimState, q: Point) => void) {
  if (roaming(s)) return enter(s, count, place);
  const crew = [s.player, ...(s.team ?? [])];
  const center = crew.find((p) => p.hp > 0) ?? s.player;
  const start = random(s) * Math.PI * 2;
  for (let r = s.wave === 1 ? 6.4 : 8; count && r < 29; r += 1.25) {
    const slots = Math.floor((2 * Math.PI * r) / 1.25);
    for (let i = 0; i < slots && count; i++) {
      // Visit all three groups in turn, even for small Classic openings.
      const lane = i % 3;
      const t = (Math.floor(i / 3) + random(s) * 0.91) / slots;
      if (t > 0.242) continue;
      const a = start + 2 * Math.PI * (lane / 3 + t);
      // A staggered leading edge reads as a crowd even before they move.
      const d = r + random(s) * 1.65 + 0.44 * (1 + Math.cos(7 * a));
      const x = center.x + Math.cos(a) * d,
        y = center.y + Math.sin(a) * d;
      if (x < 0.7 || y < 0.7 || x > 39.3 || y > 29.3) continue;
      if (crew.some((p) => p !== center && Math.hypot(x - p.x, y - p.y) < 6.4)) continue;
      if (s.enemies.some((e) => (x - e.x) ** 2 + (y - e.y) ** 2 < 0.93)) continue;
      place(s, { x, y });
      count--;
    }
  }
}

// Reinforcements walk in from different edges, never materializing on
// top of a player skirting the boundary. Retry a blocked slot next beat.
export function fieldReinforcements(
  s: SimState,
  cap: number,
  place: (s: SimState, q: Point) => void,
) {
  const batch = s.siege ? 8 : s.swarm ? 5 : 1;
  let count = Math.min(batch, s.toSpawn, cap - s.enemies.length);
  s.untilSpawn = Math.max(0.34, 0.65 - 0.03 * s.wave);
  if (roaming(s)) {
    if (count > 0) enter(s, count, place);
    return;
  }
  for (let i = 0; count > 0 && i < batch * 6; i++) {
    const side = s.portal++ % 4;
    const x = side % 2 ? (side === 1 ? 39.3 : 0.7) : 0.7 + random(s) * 38.6;
    const y = side % 2 ? 0.7 + random(s) * 28.6 : side === 0 ? 0.7 : 29.3;
    if (Math.hypot(x - s.player.x, y - s.player.y) < 8) continue;
    if (s.team?.some((p) => Math.hypot(x - p.x, y - p.y) < 8)) continue;
    if (s.enemies.some((e) => Math.abs(x - e.x) < 1.1 && Math.abs(y - e.y) < 1.1)) continue;
    place(s, { x, y });
    count--;
  }
}

export function fieldLoot(s: SimState, at: Mob) {
  if (s.score) scoreKill(s, at);
  else cue(s, 'kill', at);
  const gun = s.kills % (s.swarm ? 19 : 7) === 0;
  if (!gun && s.kills % (s.swarm ? 8 : 4)) return;
  // Suppress stacked icons and keep space for replacements at the next pack.
  if (s.pickups.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 1.6)) return;
  const kind = gun ? 'gun' : 'ammo';
  if (s.pickups.filter((p) => p.kind === kind).length < (gun ? 6 : 8)) drop(s, at, kind);
}
