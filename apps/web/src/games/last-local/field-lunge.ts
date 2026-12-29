import { bite } from './difficulty';
import { hurt, type Mob, type SimState } from './sim-model';

// Solo grassland only. A missed run always covers the painted lane, even
// when the target doubles back. A dodge or a freeze leaves time to punish it.
export const LUNGE_RANGE = 6.5;
const windup = 0.6;
const flight = 0.45;
const speed = LUNGE_RANGE / flight;

function recover(e: Mob, hit: boolean) {
  e.shoulder = 'recover';
  e.special = hit ? 0.45 : 0.9;
  e.charge = e.windup = e.vx = e.vy = e.impulseX = e.impulseY = 0;
}

export function fieldLunge(s: SimState, e: Mob, d: number, dt: number, full: number) {
  const p = s.player;
  if (e.shoulder === 'recover') {
    if (e.special > 1e-6) return true;
    e.shoulder = 'ready';
    e.special = 2.75;
    return false;
  }
  if (e.frozen && (e.charge || e.windup)) {
    recover(e, false);
    return true;
  }
  if (e.windup > 0) {
    e.windup -= dt;
    if (e.windup < 1e-6) {
      e.windup = 0;
      e.charge = flight;
    }
    return true;
  }
  if (e.charge > 0) {
    e.vx = Math.cos(e.angle) * speed;
    e.vy = Math.sin(e.angle) * speed;
    e.x += e.vx * Math.min(e.charge, dt);
    e.y += e.vy * Math.min(e.charge, dt);
    e.charge -= dt;
    const reach = p.radius + e.radius + 0.06;
    if (p.invulnerable <= 0 && (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < reach * reach) {
      hurt(s, bite(s, e, full, p), p, e);
      recover(e, true);
    } else if (e.charge < 1e-6) recover(e, false);
    return true;
  }
  if (e.special > 0 || e.frozen || d < 2.6 || d > 6 || p.dashTime > 0) return false;

  // Intercept continued movement, with the windup baked into the forecast.
  // Reject impossible leads instead of snapping the lane to a new target.
  const v2 = p.vx * p.vx + p.vy * p.vy;
  if (v2 < 1 || v2 >= speed * speed) return false;
  const x = p.x + p.vx * windup - e.x,
    y = p.y + p.vy * windup - e.y;
  const dot = x * p.vx + y * p.vy;
  const a = speed * speed - v2;
  const t = (dot + Math.sqrt(dot * dot + a * (x * x + y * y))) / a;
  if (t < 0.12 || t > flight) return false;
  // No overlapping brute warnings. Only a candidate with a feasible shot
  // inspects the pack. This decision consumes no gameplay randomness.
  if (s.enemies.some((m) => m.hp > 0 && m.shoulder && (m.windup || m.charge))) return false;
  e.angle = Math.atan2(y + t * p.vy, x + t * p.vx);
  e.windup = windup;
  e.vx = e.vy = e.impulseX = e.impulseY = 0;
  return true;
}
