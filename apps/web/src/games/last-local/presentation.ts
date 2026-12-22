import { crossing, move } from './sim-geometry';
import type { SimState, Mob, Bullet } from './sim-model';
import type { Body, Player } from './types';

// Budget actual backing pixels, independent of camera zoom. A 390 x 844
// retina screen gets two samples per axis even though world units are small.
export function surfaceRatio(w: number, h: number, dpr: number, quality = 0) {
  const target = Math.min(2, Math.max(1, dpr || 1), Math.sqrt(3_600_000 / Math.max(1, w * h)));
  return Math.max(Math.min(0.85, target), target * [1, 0.78, 0.6, 0.48][quality]);
}

// Ignore isolated stalls such as first-use audio and tab suspension. Recover
// one level only after 6 seconds of stable frames on a 60 Hz display.
export function frameBudget() {
  let n = 0,
    late = 0,
    clean = 0;
  return {
    reset() {
      n = late = clean = 0;
    },
    sample(ms: number) {
      if (ms > 25) late++;
      if (++n < 120) return 0;
      n = 0;
      const overloaded = late > 19;
      clean = late < 4 ? clean + 1 : 0;
      late = 0;
      if (overloaded) return -1;
      if (clean === 3) {
        clean = 0;
        return 1;
      }
      return 0;
    },
  };
}

// The simulation runs at 60 Hz. Use only the fractional time remaining on
// this display frame. Project motion onto pooled copies, never onto hitboxes.
export function motionView() {
  const mobs: Mob[] = [],
    shots: Bullet[] = [];
  const sources = new WeakMap<Body, Body>();
  let player = {} as Player,
    partner = {} as Player;
  let copy: SimState | undefined;
  return (s: SimState, fraction: number, still: boolean, visualLead = 0) => {
    if (still || s.over || fraction + visualLead <= 0.00005 || s.intermission > 0) return s;
    const dt = Math.min(fraction, 1 / 60);
    const pose = <T extends Body>(body: T, out: T): T => {
      if (sources.get(out) !== body) {
        out = { ...body };
        sources.set(out, body);
      } else Object.assign(out, body);
      const q = Math.min(dt, 0.106 / Math.max(1, Math.abs(body.vx), Math.abs(body.vy)));
      if (body.hp > 0 && (body.vx || body.vy)) move(out, body.vx * q, body.vy * q, s.nav.walls);
      return out;
    };
    copy = { ...s };
    copy.time += dt + visualLead;
    copy.player = player = pose(s.player, player);
    copy.partner = s.partner ? (partner = pose(s.partner, partner)) : undefined;
    for (let i = 0; i < s.enemies.length; i++) mobs[i] = pose(s.enemies[i], mobs[i] ?? ({} as Mob));
    mobs.length = s.enemies.length;
    copy.enemies = mobs;
    // Keep tracers moving on 90/120 Hz screens too. Stop the visual tip at
    // cover or end of range and let the next simulation tick decide the hit.
    for (let i = 0; i < s.shots.length; i++) {
      const src = s.shots[i],
        b = (shots[i] = Object.assign(shots[i] ?? {}, src));
      // Reused slots may switch from player shots to enemy spit.
      b.family = src.family;
      b.owner = src.owner;
      if (src.delay > 0) continue;
      const dx = src.vx * dt,
        dy = src.vy * dt;
      let travel = Math.min(1, src.range / Math.max(0.00001, Math.hypot(dx, dy)));
      for (const wall of s.nav.walls)
        travel = Math.min(travel, Math.abs(crossing(src, dx, dy, wall)));
      b.x = Math.max(0, Math.min(40, src.x + dx * travel));
      b.y = Math.max(0, Math.min(30, src.y + dy * travel));
    }
    shots.length = s.shots.length;
    copy.shots = shots;
    return copy;
  };
}
