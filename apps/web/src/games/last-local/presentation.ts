import { inPassage } from './street-push';
import { roaming, crossing, move } from './sim-geometry';
import type { SimState, Mob, Bullet } from './sim-model';
import type { Body, Player } from './types';

// Budget actual backing pixels, independent of camera zoom. A 390 x 844
// retina screen gets two samples per axis even though world units are small.
export function surfaceRatio(w: number, h: number, dpr: number, quality = 0) {
  const target = Math.min(2, Math.max(1, dpr || 1), Math.sqrt(3_600_000 / Math.max(1, w * h)));
  return Math.max(Math.min(0.85, target), target * [1, 0.78, 0.6, 0.48][quality]);
}

// Isolated stalls and tab suspension tell us little about sustained load.
// A clean recovery window takes at least 120 frames AND 1.92 seconds, so
// high-refresh displays do not rush the next expensive buffer allocation.
export function frameBudget() {
  let n = 0,
    late = 0,
    severe = 0,
    elapsed = 0,
    clean = 0;
  function reset() {
    n = late = severe = elapsed = clean = 0;
  }
  return {
    reset,
    sample(ms: number) {
      if (!Number.isFinite(ms) || ms <= 0 || ms >= 1000) {
        reset();
        return 0;
      }
      // A single faster frame in an otherwise saturated fight should
      // not delay the emergency reduction by a full 120-frame window.
      severe = ms >= 48 ? severe + 1 : Math.max(0, severe - 2);
      if (severe >= 16) {
        reset();
        return -1;
      }
      if (ms > 25) late++;
      elapsed += ms;
      if (++n < 120 || (elapsed < 1920 && late <= 19)) return 0;
      const overloaded = late > 19;
      clean = late < 4 ? clean + 1 : 0;
      n = late = elapsed = 0;
      if (overloaded) return -1;
      if (clean === 3) {
        clean = 0;
        return 1;
      }
      return 0;
    },
  };
}

// Keep a stable set of display objects as ranks thin and refill. Each
// destination can change roles (or become a boss) between adjacent frames.
// Copy optional fields even when missing so an old shield never survives.
type Figure = Mob & { pattern?: string; turn?: number; enraged?: boolean };
function copyMob(src: Figure, dst: Figure) {
  dst.x = src.x;
  dst.y = src.y;
  dst.vx = src.vx;
  dst.vy = src.vy;
  dst.id = src.id;
  dst.kind = src.kind;
  dst.angle = src.angle;
  dst.radius = src.radius;
  dst.hp = src.hp;
  dst.maxHp = src.maxHp;
  dst.hit = src.hit;
  dst.frozen = src.frozen;
  dst.burn = src.burn;
  dst.burnDps = src.burnDps;
  dst.windup = src.windup;
  dst.special = src.special;
  dst.speed = src.speed;
  dst.charge = src.charge;
  dst.impulseX = src.impulseX;
  dst.impulseY = src.impulseY;
  dst.strain = src.strain;
  dst.plate = src.plate;
  dst.elite = src.elite;
  dst.champion = src.champion;
  dst.secondSalvo = src.secondSalvo;
  dst.impactAngle = src.impactAngle;
  dst.shoulder = src.shoulder;
  dst.wing = src.wing;
  dst.flank = src.flank;
  dst.mark = src.mark;
  dst.ralliedUntil = src.ralliedUntil;
  dst.gravityUntil = src.gravityUntil;
  dst.gravityVolley = src.gravityVolley;
  dst.pattern = src.pattern;
  dst.turn = src.turn;
  dst.enraged = src.enraged;
  dst.counter = src.counter;
}

// The simulation runs at 60 Hz. Use only the fractional time remaining on
// this display frame. Project motion onto pooled copies, never onto hitboxes.
export function motionView() {
  const mobs: Mob[] = [],
    shots: Bullet[] = [];
  const sources = new WeakMap<Body, Body>();
  let player = {} as Player;
  const team: Player[] = [];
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
      if (body.hp > 0 && (body.vx || body.vy))
        move(out, body.vx * q, body.vy * q, s.nav.walls, roaming(s));
      return out;
    };
    copy = { ...s };
    copy.time += dt + visualLead;
    copy.player = player = pose(s.player, player);
    copy.team = s.team?.map((p, i) => (team[i] = pose(p, team[i] ?? ({} as Player))));
    for (let i = 0; i < s.enemies.length; i++) {
      const src = s.enemies[i];
      const dst = mobs[i] ?? (mobs[i] = {} as Mob);
      copyMob(src, dst);
      if (dst.hp > 0 && (dst.vx || dst.vy)) {
        const q = Math.min(dt, 0.106 / Math.max(1, Math.abs(dst.vx), Math.abs(dst.vy)));
        move(dst, dst.vx * q, dst.vy * q, s.nav.walls, roaming(s) || inPassage(dst));
      }
    }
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
      b.x = src.x + dx * travel;
      b.y = src.y + dy * travel;
      if (!roaming(s)) {
        b.x = Math.max(0, Math.min(40, b.x));
        b.y = Math.max(0, Math.min(30, b.y));
      }
    }
    shots.length = s.shots.length;
    copy.shots = shots;
    return copy;
  };
}
