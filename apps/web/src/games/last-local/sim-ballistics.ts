import { pace } from './difficulty';
import { blastRadius, collapseDamage, gravityWindow } from './blast';
import { firePayload, payloadFor } from './forge-volley';
import { shotPower, triggerRate, reloadSeconds } from './weapon-stats';
import { hitCache } from './cache';
import { canShatter, fracture } from './ice';
import { topUp } from './inventory';
import { added, tuned } from './upgrades';
import { jobOf, suited } from './weapon-jobs';
import { roles } from './threat-roles';
import type { Body, Effect, Input, Point } from './types';
import { elites } from './elites';
import { roaming, clamp, clear, crossing, distance } from './sim-geometry';
import { cue, held, hurt, operatorOf, perk, random } from './sim-model';
import type { Bullet, Mob, SimState } from './sim-model';

const has = (b: Bullet, e: Effect) => b.effect === e || b.extra === e;

export function reloadDuration(s: SimState) {
  const slot = held(s);
  return (
    reloadSeconds(slot.gun, s.swarm, slot.upgraded) *
    (perk(s, 'reload') ? 0.68 : 1) *
    tuned(s, 'reload')
  );
}
// Read the bar at the last displayed step, before advancing the timer.
// Keep a usable target even on a fast forged gun with stacked reload perks.
export function reloadMeter(s: SimState) {
  const p = s.player;
  const duration = p.reloadTotal ?? reloadDuration(s);
  const progress = clamp(1 - p.reload / duration, 0, 1);
  const half = clamp(0.15 / duration, 0.095, 0.25);
  const start = 0.58 - half;
  const end = 0.58 + half;
  const available = p.reload > 0 && !p.reloadTried;
  return {
    progress,
    start,
    end,
    available,
    ready: available && progress >= start && progress <= end,
  };
}

function reload(s: SimState) {
  const p = s.player,
    slot = held(s);
  if (p.reload > 0 || slot.ammo === slot.gun.mag || (slot !== p.backup && !slot.reserve)) return;
  p.reloadTotal = p.reload = reloadDuration(s);
  p.reloadTried = false;
  cue(s, 'reload', p);
}
export function shoot(s: SimState, input: Input, dt: number, haste: boolean) {
  const p = s.player;
  if (input.swap && p.primary && (p.sidearm ? p.primary.ammo + p.primary.reserve > 0 : true)) {
    p.sidearm = !p.sidearm;
    p.reload = 0;
    p.cooldown = 0.105;
  }
  const slot = held(s),
    g = slot.gun;
  p.cooldown = Math.max(-dt, p.cooldown - dt);
  if (p.reload > 0) {
    // One attempt per magazine. A miss leaves the normal timer untouched.
    const quick = input.reload && reloadMeter(s).ready;
    if (input.reload) p.reloadTried = true;
    p.reload = quick ? 0 : Math.max(0, p.reload - dt);
    if (!p.reload) {
      const amount = topUp(p, slot);
      if (quick && amount > 0) {
        if (slot.upgraded && slot === p.primary && s.map.id !== 'field') slot.primed = true;
        s.run.quickLoads = (s.run.quickLoads ?? 0) + 1;
        s.cues.push({
          type: 'message',
          signal: 'quick',
          ...(slot.primed && { text: payloadFor(g).name + ' ready' }),
          x: p.x,
          y: p.y,
          ...(s.team && { owner: p.id }),
        });
      }
    }
  }
  if (input.reload || !slot.ammo) reload(s);
  const job = jobOf(g.family);
  if (job.spin) {
    const spin = p.spin ?? 0;
    p.spin = input.fire && !p.reload ? Math.min(1, spin + dt / 2.2) : Math.max(0, spin - dt * 1.5);
  } else p.spin = undefined;
  if (!input.fire || p.cooldown > 0 || p.reload > 0 || !slot.ammo) return;

  const fx = slot.upgraded ? g.evoEffect : 'plain';
  const burst = g.effect === 'burst' || fx === 'burst';
  const cadence =
    1 /
    (triggerRate(g, s.swarm) *
      (1 + (job.spin ?? 0) * (p.spin ?? 0)) *
      (haste ? 1.25 : 1) *
      tuned(s, 'cadence'));
  p.cooldown += cadence;
  p.lastShotAt = s.time;
  p.lastShotGun = g.id;
  s.run.volleys++;
  if (!s.run.mods.includes('reserve') || s.run.volleys % 3) slot.ammo--;
  const primed = slot.primed && slot.upgraded && slot === p.primary && s.map.id !== 'field';
  const lucky = job.fifth && s.run.volleys % 5 === 0;
  const color = primed
    ? payloadFor(g).color
    : lucky
      ? '#fff3c4'
      : slot.upgraded
        ? '#98faff'
        : g.color;
  const origin = { x: p.x + Math.cos(p.angle) * 0.82, y: p.y + Math.sin(p.angle) * 0.82 };
  cue(s, 'shot', clear(p, origin, s.nav.walls) ? origin : p, undefined, color).family = g.family;
  const cone = g.spread + added(s, 'spread');
  for (let i = 0; i < (burst ? 3 : 1); i++) {
    for (let j = 0; j < g.pellets; j++) {
      const scatter =
        g.pellets > 1 ? (j + (random(s) - 0.5) * 0.45) / (g.pellets - 1) - 0.5 : random(s) - 0.5;
      const angle = p.angle + scatter * cone;
      s.shots.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(angle) * g.speed,
        vy: Math.sin(angle) * g.speed,
        color,
        hostile: false,
        family: g.family,
        ...(s.team ? { owner: p.id } : { volley: s.run.volleys }),
        effect: g.effect,
        extra: fx,
        damage:
          shotPower(g, s.swarm, slot.upgraded, burst) *
          (lucky ? job.fifth! : 1) *
          (perk(s, 'damage') ? 1.25 : 1) *
          tuned(s, 'damage') *
          (s.run.mods.includes('overdrive') ? (p.hp <= p.maxHp * 0.5 ? 1.8 : 0.95) : 1),
        hitId: -1,
        range: g.range,
        bounce: g.effect === 'bounce' || fx === 'bounce',
        delay: i * Math.min(cadence * 0.27, 0.054),
      });
    }
  }
  if (primed) {
    firePayload(s, g);
    slot.primed = false;
  }
  if (!slot.ammo && !slot.reserve && slot !== p.backup) {
    p.sidearm = true;
    p.cooldown = 0.12;
    const message = cue(s, 'message', p, 'Out of ammo · Sidearm');
    if (s.team) message.owner = p.id;
  } else if (!slot.ammo) reload(s);
}

export function spit(s: SimState, e: Mob, angles: number[] = [e.angle], speed = 6.6) {
  const { spit: one, volley } = pace(s);
  const damage = e.kind === 'boss' ? volley : one;
  for (const a of angles) {
    s.shots.push({
      x: e.x,
      y: e.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      color: '#ff613c',
      hostile: true,
      effect: 'plain',
      extra: 'plain',
      damage,
      range: 14,
      hitId: -1,
      bounce: false,
      delay: 0,
    });
  }
}

function neighbour(s: SimState, p: Point, range: number, skip?: Set<number>, id?: number) {
  let best: Mob | undefined;
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.id === id || skip?.has(e.id)) continue;
    const d = distance(e, p);
    if (d < range && clear(p, e, s.nav.walls)) {
      best = e;
      range = d;
    }
  }
  return best;
}
function damage(e: Mob, amount: number) {
  e.hp -= amount;
  e.hit = 0.11;
}

function blast(s: SimState, b: Bullet, skip: number) {
  const splash = has(b, 'splash'),
    vortex = has(b, 'vortex');
  if (!splash && !vortex) return;
  const event = cue(s, 'blast', b, undefined, b.color);
  event.family = b.family;
  if (!s.team) event.blast = vortex ? (splash ? 'both' : 'vortex') : 'splash';
  const reach = vortex ? blastRadius.vortex : blastRadius.splash;
  const job = jobOf(b.family);
  let collapsed = 0;
  for (const e of s.enemies) {
    const d = distance(b, e);
    if (e.hp <= 0 || d > reach || !clear(b, e, s.nav.walls)) continue;
    // Resolve old wells before applying new ones. Pellets, piercing hits and
    // the quicker forge payload from one trigger pull all share a volley.
    if (!s.team) {
      if (
        splash &&
        d <= blastRadius.splash &&
        (e.gravityUntil ?? 0) > s.time &&
        (b.volley === undefined || b.volley > (e.gravityVolley ?? -1))
      ) {
        damage(e, collapseDamage);
        e.gravityUntil = undefined;
        collapsed++;
      }
      if (vortex && e.hp > 0 && (b.volley ?? 0) >= (e.gravityVolley ?? 0)) {
        e.gravityUntil = s.time + gravityWindow;
        e.gravityVolley = b.volley;
      }
    }
    if (splash && e.id !== skip && d <= blastRadius.splash) {
      e.impactAngle = Math.atan2(e.y - b.y, e.x - b.x);
      damage(e, b.damage * (0.9 - (job.falloff ?? 0.18) * d) * suited(b.family, e.kind, 0));
    } else if (vortex && job.crush && e.id !== skip) {
      damage(e, b.damage * job.crush * suited(b.family, e.kind, 0));
    }
    if (e.hp <= 0) e.finish = { family: b.family, color: b.color, effect: 'splash' };
    if (vortex && d > 0.03) {
      e.impulseX += (10 * (b.x - e.x)) / d;
      e.impulseY += (10 * (b.y - e.y)) / d;
    }
  }
  if (collapsed) {
    event.collapsed = collapsed;
    s.run.collapses = (s.run.collapses ?? 0) + collapsed;
  }
}

function hit(s: SimState, b: Bullet, e: Mob) {
  e.impactAngle = Math.atan2(b.vy, b.vx);
  const job = jobOf(b.family);
  const fit = suited(b.family, e.kind, distance(shooter(s, b), e));
  let power = b.damage * fit;
  if (job.focus) {
    // A run of hits ends when the enemy gets a moment's rest.
    e.streak = (e.streakUntil ?? 0) > s.time ? Math.min(10, (e.streak ?? 0) + 1) : 0;
    e.streakUntil = s.time + 0.9;
    power *= 1 + job.focus * e.streak;
  }
  const blocked =
    e.elite === 'guard' &&
    e.windup > 0 &&
    e.frozen <= 0 &&
    !has(b, 'pierce') &&
    b.vx * Math.cos(e.angle) + b.vy * Math.sin(e.angle) < 0;
  // A 120-degree frontal plate absorbs part of a direct hit. Only do
  // this check after resolving the nearest collision, never during scans.
  let absorbed = 0;
  if (
    e.plate &&
    !has(b, 'pierce') &&
    b.vx * Math.cos(e.angle) + b.vy * Math.sin(e.angle) < -0.5 * Math.hypot(b.vx, b.vy)
  ) {
    absorbed = Math.min(e.plate, power * 0.8);
    e.plate -= absorbed;
  }
  const ice = !s.team && !blocked && !absorbed && e.frozen > 0 && canShatter(b);
  // Only this projectile's contact can claim the opening. A blast, burn or
  // chain can still hurt the boss without spending the player's opportunity.
  const opening = e.kind === 'boss' && !blocked && !absorbed && e.counter;
  const bonus = opening && opening !== 'pending' && s.time < opening.until ? opening.bonus : 0;
  if (bonus) e.counter = undefined;
  damage(e, (blocked ? power * 0.3 : power - absorbed) + bonus);
  if (job.stops && !blocked && e.kind !== 'boss' && !e.elite && (e.charge > 0 || e.windup > 0)) {
    e.charge = e.windup = 0;
    e.special = Math.max(e.special, 1.6);
    e.impulseX += Math.cos(e.impactAngle) * 5;
    e.impulseY += Math.sin(e.impactAngle) * 5;
  }
  if (ice) {
    fracture(s, e, b.family);
  } else if (absorbed && !e.plate && !e.charge && !e.windup) {
    // Breaking a plate staggers the front rank, but never shifts a warned rush.
    e.impulseX += Math.cos(e.impactAngle) * 4.5;
    e.impulseY += Math.sin(e.impactAngle) * 4.5;
  }
  if (has(b, 'reap') && !blocked && e.kind !== 'boss' && e.hp <= e.maxHp * 0.2) e.hp = 0;
  if (e.hp <= 0) {
    e.finish = {
      family: b.family,
      color: ice ? '#b8f2ff' : b.color,
      effect: ice || has(b, 'frost') ? 'frost' : has(b, 'splash') ? 'splash' : b.effect,
    };
  }
  s.run.hits++;
  const struck =
    blocked || absorbed
      ? cue(s, 'hit', b, undefined, blocked ? elites.guard.color : e.plate ? '#abd8ee' : '#ffc453')
      : cue(s, 'hit', b, undefined, ice ? '#b8f2ff' : fit > 1.2 ? roles[e.kind].color : b.color, e);
  if (bonus) struck.text = 'Counter +' + bonus + ' damage';
  struck.family = b.family;
  struck.angle = e.impactAngle;
  if (blocked) struck.contact = 'guard';
  else if (absorbed) struck.contact = e.plate ? 'plate' : 'breach';
  else if (ice) struck.contact = 'ice';
  if (has(b, 'frost')) e.frozen = job.chill ?? 1.3;
  if (has(b, 'burn')) {
    e.burn = 2;
    e.burnDps = Math.min(65, e.burnDps + b.damage * 0.22);
    e.wildfire = job.spreads;
  }
  if (has(b, 'drain')) {
    const p = shooter(s, b);
    if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + b.damage * 0.035);
  }
  if (has(b, 'shove')) {
    const shove = Math.min(12, b.damage * 0.19) / Math.hypot(b.vx, b.vy);
    e.impulseX += b.vx * shove;
    e.impulseY += b.vy * shove;
  }
  if (has(b, 'chain')) {
    let from = e;
    const struckBy = new Set([e.id]);
    for (let i = job.leaps ?? 1; i > 0; i--) {
      const victim = neighbour(s, from, 3.6, struckBy);
      if (!victim) break;
      struckBy.add(victim.id);
      victim.impactAngle = Math.atan2(victim.y - from.y, victim.x - from.x);
      damage(victim, b.damage * 0.74 * suited(b.family, victim.kind, 0));
      if (victim.hp <= 0) victim.finish = { family: b.family, color: b.color, effect: 'chain' };
      cue(s, 'link', from, undefined, b.color, victim);
      from = victim;
    }
  }
  if (has(b, 'split') && b.hitId < 0) {
    for (const sign of [-1, 1]) {
      const a = Math.atan2(b.vy, b.vx) + sign * 0.34;
      s.shots.push({
        ...b,
        vx: Math.cos(a) * 20,
        vy: Math.sin(a) * 20,
        range: 5,
        hitId: e.id,
        effect: 'plain',
        extra: 'plain',
        damage: b.damage * 0.6,
        bounce: false,
      });
    }
  }
  // Only the original rounds blossom. Shards cannot spawn another ring,
  // damage their parent target twice, or inherit an upgraded status effect.
  if (has(b, 'nova') && b.hitId < 0) {
    const heading = Math.atan2(b.vy, b.vx);
    for (let j = 0; j < 6; j++) {
      const a = heading + ((j + 0.5) * Math.PI) / 3;
      s.shots.push({
        ...b,
        vx: Math.cos(a) * 17,
        vy: Math.sin(a) * 17,
        range: 3.1,
        hitId: e.id,
        effect: 'plain',
        extra: 'plain',
        damage: b.damage * 0.23,
        bounce: false,
        delay: 0,
      });
    }
  }
  blast(s, b, e.id);
}

function guide(s: SimState, b: Bullet, dt: number) {
  const e = neighbour(s, b, 5, undefined, b.hitId);
  if (!e) return;
  const angle = Math.atan2(b.vy, b.vx);
  const diff = Math.atan2(e.y - b.y, e.x - b.x) - angle;
  const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
  if (Math.abs(turn) > Math.PI * 0.63) return;
  const a = angle + clamp(turn, -dt * 7, dt * 7);
  const speed = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(a) * speed;
  b.vy = Math.sin(a) * speed;
}

// Earliest intersection with a swept bullet, so even rail shots cannot skip
// a narrow target at low frame rates.
function contact(p: Point, dx: number, dy: number, target: Body, bulk = 0) {
  const x = target.x - p.x,
    y = target.y - p.y,
    r = target.radius + 0.07 + bulk;
  if (Math.abs(x) > Math.abs(dx) + r || Math.abs(y) > Math.abs(dy) + r) return Infinity;
  const c = x * x + y * y - r * r;
  if (c <= 0) return 0;
  const dot = x * dx + y * dy;
  if (dot <= 0) return Infinity;
  const speed2 = dx * dx + dy * dy;
  const disc = dot * dot - speed2 * c;
  return disc < 0 ? Infinity : (dot - Math.sqrt(disc)) / speed2;
}

function shooter(s: SimState, b: Bullet) {
  return operatorOf(s, b.owner);
}

function travel(s: SimState, b: Bullet, dt: number) {
  if (b.delay > 0) {
    b.delay -= dt;
    if (b.delay > 0) return true;
    const p = shooter(s, b);
    if (p.hp <= 0) return false;
    b.x = p.x;
    b.y = p.y;
  }
  if (has(b, 'seek')) guide(s, b, dt);
  const speed = Math.hypot(b.vx, b.vy);
  let step = Math.min(b.range, speed * dt);
  for (let pass = 0; pass < 3 && step > 1e-7; pass++) {
    const dx = (step * b.vx) / speed,
      dy = (step * b.vy) / speed;
    let wall = Infinity;
    for (const w of s.nav.walls) {
      const edge = crossing(b, dx, dy, w);
      if (Math.abs(edge) < Math.abs(wall)) wall = edge;
    }
    if (!roaming(s) && (b.x + dx < 0 || b.x + dx > 40)) {
      const t = ((dx > 0 ? 40 : 0) - b.x) / dx;
      if (t < Math.abs(wall)) wall = t;
    }
    if (!roaming(s) && (b.y + dy < 0 || b.y + dy > 30)) {
      const t = ((dy > 0 ? 30 : 0) - b.y) / dy;
      if (t < Math.abs(wall)) wall = -t;
    }
    let t = Math.abs(wall),
      victim: Mob | undefined;
    if (b.hostile) {
      const k = contact(b, dx, dy, s.player);
      if (k <= 1 && k < t) {
        // Look back along the incoming path, even if the projectile spawned
        // inside the player's radius. Only a confirmed hit sends a bearing.
        hurt(s, b.damage, s.player, { x: b.x - b.vx, y: b.y - b.vy });
        return false;
      }
    } else {
      const { bulk } = jobOf(b.family);
      for (const e of s.enemies) {
        if (e.hp <= 0 || b.hitId === e.id) continue;
        const k = contact(b, dx, dy, e, bulk);
        if (k < t && k <= 1) {
          t = k;
          victim = e;
        }
      }
    }
    const fraction = Math.min(t, 1);
    if (!b.hostile && s.supplyCache && !s.supplyCache.opened)
      hitCache(s, b, { x: b.x + dx * fraction, y: b.y + dy * fraction });
    b.x += dx * fraction;
    b.y += dy * fraction;
    b.range -= step * fraction;
    step *= 1 - fraction;
    if (victim) {
      hit(s, b, victim);
      // A lethal arcade shot may carry through the front rank. Ordinary
      // rounds lose power quickly. Piercing guns keep cutting a longer lane.
      if (s.swarm && victim.hp <= 0 && !has(b, 'splash') && b.damage > 8) {
        b.hitId = victim.id;
        b.damage *= has(b, 'pierce') ? 0.84 : 0.64;
        continue;
      }
      if ((!has(b, 'pierce') && !jobOf(b.family).bulk) || b.hitId >= 0) return false;
      b.hitId = victim.id;
      b.damage *= 0.8;
    } else if (t <= 1) {
      // Back off the surface to avoid contacting the same wall at t=0.
      b.x -= (0.002 * b.vx) / speed;
      b.y -= (0.002 * b.vy) / speed;
      const impact = cue(s, 'hit', b, undefined, b.color);
      impact.family = b.family;
      const horizontal = wall < 0 || Object.is(wall, -0);
      impact.angle = horizontal ? (b.vy < 0 ? Math.PI / 2 : -Math.PI / 2) : b.vx < 0 ? 0 : Math.PI;
      if (b.bounce) impact.contact = 'ricochet';
      if (!b.bounce) {
        blast(s, b, -1);
        return false;
      }
      b.bounce = false;
      if (horizontal) b.vy *= -1;
      else b.vx *= -1;
    }
  }
  if (b.range <= 1e-6) {
    blast(s, b, -1);
    return false;
  }
  return true;
}

export function advanceShots(s: SimState, dt: number) {
  let kept = 0;
  for (let i = 0; i < s.shots.length; i++) {
    const shot = s.shots[i];
    if (travel(s, shot, dt)) s.shots[kept++] = shot;
  }
  s.shots.length = kept;
}
