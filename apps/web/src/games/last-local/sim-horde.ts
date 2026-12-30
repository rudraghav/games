import {
  fieldOpening,
  fieldReinforcements,
  fieldKind,
  fieldLoot,
  fieldSupplies,
  returnPursuer,
} from './field';
import { fieldLunge } from './field-lunge';
import { holdDoor, updateDoors, yardRanks } from './yard';
import { formation, siegeKind, siegeSize, siegeRanks } from './siege';
import { roaming, clamp, clear, distance, inside, move, pointNav, steer } from './sim-geometry';
import { cue, hurt, random, type Mob, type SimState } from './sim-model';
import { elites, holdForElite, promote } from './elites';
import { bite, pace as modePace, swarmSpecial, teamToughness } from './difficulty';
import { assignWing, cutOff } from './pincer';
import { assignRole, crowdLimit, flankAngle, MAX_CROWD, roundShare, roundSize } from './pressure';
import { drop } from './sim-market';
import { closeIn } from './crowd-sense';
import { arrivals, crowd, scoreKill, scoreWaves } from './score-run';
import { inPassage, marchIn } from './gates';
import { hordeOf } from './hordes';
import { beginRound, streetPushes } from './street-push';
import { spit } from './sim-ballistics';
import { tuned } from './upgrades';
import {
  BOSS_RUSH_SPEED,
  bossCrash,
  bossFor,
  checkBossPhase,
  releaseBoss,
  windUpBoss,
} from './bosses';
import type { EnemyKind, Hazard, Point } from './types';

export function phase(h: Hazard, time: number): 'off' | 'warn' | 'active' {
  const elapsed = time - h.offset;
  if (elapsed < 0) return elapsed >= -1.5 ? 'warn' : 'off';
  const t = elapsed % h.period;
  return t < h.duration ? 'active' : t >= h.period - 1.5 ? 'warn' : 'off';
}

// Each enemy has a wind-up during which its aim is fixed so players can dodge.
const traits: Record<EnemyKind, [hp: number, speed: number, radius: number, bite: number]> = {
  walker: [40, 1.72, 0.42, 12],
  runner: [31, 3.5, 0.37, 9],
  spitter: [48, 1.85, 0.44, 11],
  brute: [168, 1.56, 0.69, 22],
  charger: [76, 2.25, 0.52, 18],
  boss: [590, 2.05, 0.86, 25],
};

const swarmHp: Record<EnemyKind, number> = {
  walker: 16,
  runner: 12,
  spitter: 28,
  charger: 39,
  brute: 82,
  boss: 590,
};
function waveSize(s: SimState) {
  if (s.siege) return siegeSize(s);
  return roundSize(s, s.swarm ? Math.min(240, 50 + 22 * s.wave) : Math.min(109, 5 + 4 * s.wave));
}

function nextKind(s: SimState): EnemyKind {
  if (s.map.id === 'field') return fieldKind(s);
  if (s.forgeGuests > 0) return 'runner';
  if (s.siege && !s.score) return siegeKind(s);
  if (s.wave % 5 === 0 && s.toSpawn === Math.ceil(waveSize(s) / 2)) return 'boss';
  if (s.wave >= 3 && s.toSpawn === 2) return 'brute';
  const n = random(s);
  if (s.swarm) {
    const special = swarmSpecial(s, n);
    // Each map with gates sends more of its own kind of trouble.
    const local = s.streets || s.score ? hordeOf(s.map)?.local : undefined;
    if (special)
      return local && local !== 'runner' && s.wave >= 3 && s.nextId % 2 ? local : special;
    const fast = local === 'runner' ? 0.68 : 0.78;
    return n > (s.wave === 1 ? 0.9 : fast) ? 'runner' : 'walker';
  }
  if (n < 0.07 && s.wave >= 4) return 'brute';
  if (n < 0.16 && s.wave >= 3) return 'spitter';
  if (n < 0.25 && s.wave >= 2) return 'charger';
  return n < 0.42 && (s.wave > 1 || s.toSpawn <= 3) ? 'runner' : 'walker';
}

export function spawn(s: SimState, kind: EnemyKind, spot: Point) {
  const [health, speed, radius] = traits[kind];
  // No forge or damage perks on the field. Keep ordinary guns competitive
  // as the crowd grows by capping health growth and letting speed climb.
  const level = Math.min(s.map.id === 'field' ? 7 : s.score ? 10 : Infinity, s.wave);
  const { growth, boss } = modePace(s);
  const hp = Math.round(
    (s.swarm ? swarmHp[kind] : health) *
      (kind === 'boss' ? boss : 1) *
      (1 + growth * (level - 1)) *
      teamToughness(s) *
      tuned(s, 'foe'),
  );
  const enemy = {
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    kind,
    id: ++s.nextId,
    radius,
    hp,
    maxHp: hp,
    angle: Math.atan2(s.player.y - spot.y, s.player.x - spot.x),
    hit: 0,
    windup: 0,
    frozen: 0,
    burn: 0,
    burnDps: 0,
    special: 0.5 + random(s),
    charge: 0,
    speed: speed * (0.94 + random(s) * 0.14 + Math.min(0.64, 0.042 * (s.wave - 1))),
    impulseX: 0,
    impulseY: 0,
    // Keep the same layout through promotion, damage and boss phase changes.
    // Roles remain undefined until assigned. This keeps the hot loops monomorphic.
    strain: undefined,
    shoulder: undefined,
    counter: undefined,
    plate: undefined,
    flank: undefined,
    wing: undefined,
    elite: undefined,
    champion: undefined,
    secondSalvo: undefined,
    impactAngle: undefined,
    finish: undefined,
    mark: undefined,
    ralliedUntil: undefined,
    gravityUntil: undefined,
    streak: undefined,
    streakUntil: undefined,
    wildfire: undefined,
    gravityVolley: undefined,
    enraged: undefined,
    pattern: undefined,
    turn: undefined,
  };
  s.enemies.push(enemy);
  if (kind === 'boss') cue(s, 'message', spot, 'Boss incoming');
}

function entry(s: SimState): Point {
  const doors = s.map.portals;
  if (!s.doors && s.time < 0.1) {
    // Initial pack should be in sight, without landing on the player's position.
    for (let i = 0; i < 20; i++) {
      const a = s.enemies.length * 2.35 - 0.95 + i * 0.32;
      const r = 6.35 + (i % 4) * 0.4;
      const p = { x: s.player.x + r * Math.cos(a), y: s.player.y + r * Math.sin(a) };
      if (
        p.x > 1 &&
        p.y > 1 &&
        p.x < 39 &&
        p.y < 29 &&
        !s.enemies.some((e) => distance(p, e) < 1.6) &&
        clear(s.player, p, s.nav.walls, 0.46)
      )
        return p;
    }
  }
  for (let i = 0; i < doors.length; i++) {
    s.portal = (s.portal + 1) % doors.length;
    const door = doors[s.portal];
    if (distance(door, s.player) >= 6 && !s.enemies.some((e) => distance(e, door) < 0.75))
      return door;
  }
  return doors.reduce((a, b) => (distance(s.player, a) > distance(s.player, b) ? a : b));
}

/** Decide what the next `count` arrivals are before placing any of them. */
function drawKinds(s: SimState, count: number) {
  const { toSpawn, forgeGuests } = s;
  const kinds: EnemyKind[] = [];
  for (let i = 0; i < count; i++) {
    kinds.push(nextKind(s));
    if (s.forgeGuests > 0) s.forgeGuests--;
    else s.toSpawn--;
  }
  s.toSpawn = toSpawn;
  s.forgeGuests = forgeGuests;
  return kinds;
}

function addOne(s: SimState, spot?: Point, kind = nextKind(s)) {
  spawn(s, kind, spot ?? entry(s));
  if (s.forgeGuests > 0) s.forgeGuests--;
  else {
    const e = s.enemies[s.enemies.length - 1];
    if (s.map.id !== 'field' && !s.score && s.wave >= 2 && e.kind === 'walker')
      promote(s, e, waveSize(s));
    const ordinal = s.score ? s.score.arrived++ : waveSize(s) - s.toSpawn;
    if (s.map.overhead) assignRole(s, e, ordinal);
    assignWing(s, e, ordinal);
    s.toSpawn--;
  }
}
// Staggered ranks leave pockets to dodge through. At a map edge a rank
// wraps around the player until it finds clear floor. Keep the first
// wave inside the camera footprint where the surrounding cover allows.
function ranks(s: SimState, count: number, opening: boolean) {
  const p = s.player;
  const start = random(s) * Math.PI * 2;
  const lanes = 3 + (s.map.blocks.length % 3);
  for (let row = 0; row < 10 && count > 0; row++) {
    const radius = (opening ? 5.6 : 9.2) + row;
    const slots = Math.floor(2 * Math.PI * radius);
    for (let i = 0; i < slots && count > 0; i++) {
      const t = (i + (row % 2) * 0.5) / slots;
      if (row < 3 && (t * lanes) % 1 > 0.68) continue;
      const a = start + 2 * Math.PI * t;
      const q = { x: p.x + radius * Math.cos(a), y: p.y + radius * Math.sin(a) };
      if (opening && s.wave === 1 && row < 5 && Math.abs(q.y - p.y) > 6.65) continue;
      if (
        q.x < 0.6 ||
        q.x > 39.4 ||
        q.y < 0.6 ||
        q.y > 29.4 ||
        s.nav.walls.some((w) => inside(q, w, 0.46))
      )
        continue;
      if (
        !opening &&
        s.enemies.some(
          (e) => Math.abs(q.x - e.x) < 1 && Math.abs(q.y - e.y) < 1 && distance(q, e) < 0.92,
        )
      )
        continue;
      addOne(s, q);
      count--;
    }
  }
  // Even near a crowded corner a surge must always make progress.
  for (let i = 0; i < count; i++) addOne(s);
}

export function startWave(s: SimState) {
  s.wave++;
  s.promoted = 0;
  s.remaining = s.toSpawn = waveSize(s);
  s.intermission = 0;
  s.untilSpawn = 0.6;
  const opening = s.siege
    ? Math.min(108, 72 + 4 * s.wave)
    : s.swarm
      ? Math.min(90, 34 + 8 * s.wave)
      : Math.min(3 + s.wave, 9);
  const field = s.map.id === 'field';
  const title =
    s.siege && !field ? 'Siege ' + s.wave + ' · ' + formation(s).name : 'Round ' + s.wave;
  cue(s, 'wave', s.player, title);
  if (s.streets) return beginRound(s);
  if (s.score) {
    if (roaming(s)) fieldOpening(s, Math.round(crowd(s) * 0.85), addOne);
    // Three seconds' worth are already at the gates.
    else s.score.due = 3 * arrivals(s);
    return;
  }
  if (field) {
    fieldOpening(s, opening, addOne);
    return;
  }
  if (s.swarm) s.untilSpawn = s.siege ? 3.25 : 2.6;
  if (s.doors) yardRanks(s, opening, addOne);
  else if (s.siege) siegeRanks(s, opening, true, addOne);
  else if (s.swarm) ranks(s, opening, true);
  else for (let i = 0; i < opening; i++) addOne(s);
}

function push(s: SimState, p: Point, h: Hazard, dt: number) {
  const a = Math.atan2(p.y - h.y, p.x - h.x);
  move(p, Math.cos(a) * dt * 4, Math.sin(a) * dt * 4, s.nav.walls, roaming(s));
}

export function environment(s: SimState, dt: number) {
  const p = s.player;
  let pace = 1,
    haste = false;
  for (const h of s.map.hazards) {
    if (phase(h, s.time) !== 'active') continue;
    const first = phase(h, s.time - dt) !== 'active';
    if (first) {
      cue(s, 'message', h, s.map.eventName);
      if (h.kind === 'blast') cue(s, 'blast', h, undefined, s.map.accent);
    }
    if (!inside(p, h)) continue;
    switch (h.kind) {
      case 'blast':
        if (first) hurt(s, 17);
        break;
      case 'burn':
        hurt(s, 6);
        break;
      case 'shock':
        hurt(s, 9);
        break;
      case 'heal':
        p.hp = Math.min(p.maxHp, p.hp + 15 * dt);
        break;
      case 'haste':
        pace = 1.32;
        haste = true;
        break;
      case 'frost':
        pace = 0.78;
        break;
      case 'push':
        push(s, p, h, dt);
        break;
    }
  }
  return { pace, haste };
}

const committedRush = (e: Mob) =>
  (e.kind === 'boss' || e.strain === 'sprinter' || !!e.shoulder) && (e.charge > 0 || e.windup > 0);

function updateEnemy(s: SimState, e: Mob, dt: number, fields: Hazard[]) {
  if (inPassage(e) && !roaming(s)) return marchIn(s, e, dt);
  const committed = committedRush(e);
  e.hit = Math.max(0, e.hit - dt);
  e.frozen = Math.max(0, e.frozen - dt);
  if (e.burn > 0) {
    e.hp -= e.burnDps * dt;
    if (e.hp <= 0) e.finish = { color: '#ff853a', effect: 'burn' };
    e.burn = Math.max(0, e.burn - dt);
    if (e.burn === 0) e.burnDps = 0;
  }
  e.special -= dt;
  let pace = 1,
    blinded = false;
  // Open Field has no walls. Chase the nearest standing operator without
  // changing the angle of a sprinter that has already committed to a rush.
  let p = s.player;
  if (s.team)
    for (const ally of s.team)
      if (ally.hp > 0 && (p.hp <= 0 || distance(e, ally) < distance(e, p))) p = ally;
  let goal: Point = p;
  for (const h of fields) {
    if (h.kind === 'lure' && distance(e, h) < 10 && clear(e, h, s.nav.walls, 0.42)) {
      goal = h;
      blinded = true;
    }
    if (!inside(e, h)) continue;
    switch (h.kind) {
      case 'blast':
        if (phase(h, s.time - dt) !== 'active') {
          e.hp -= 140;
          e.hit = 0.12;
        }
        break;
      case 'burn':
        e.burn = 1.5;
        e.burnDps = Math.max(34, e.burnDps);
        break;
      case 'shock':
        e.hp -= 45 * dt;
        e.frozen = 0.3;
        break;
      case 'frost':
        e.frozen = 0.7;
        pace = 0;
        break;
      case 'slow':
        pace = 0.32;
        break;
      case 'push':
        if (!committed) push(s, e, h, dt);
        break;
      case 'fog':
        pace = 0.44;
        blinded = true;
        break;
    }
  }
  if (e.hp <= 0) return;
  if (e.kind === 'boss') checkBossPhase(s, e);
  let d = distance(e, p);
  const open = roaming(s);
  if (open && d > 30 && !committed && !e.frozen && !e.burn) {
    returnPursuer(s, e);
    d = distance(e, p);
  }
  if (e.shoulder && open && fieldLunge(s, e, d, dt, traits.brute[3])) return;
  const ready = e.kind === 'spitter' || e.kind === 'charger' || e.kind === 'boss';
  if (e.strain === 'sprinter' && (blinded || e.frozen > 0)) e.charge = e.windup = 0;
  const charging = e.charge > 0;
  let speed = e.ralliedUntil && e.ralliedUntil > s.time ? e.speed * 1.38 : e.speed;
  if (e.elite && holdForElite(s, e, dt, d, blinded)) {
    // Shield facing stays locked while the Warden advances, leaving both
    // sides vulnerable to a dodge or a piercing shot.
    speed = e.champion && e.elite === 'guard' && e.windup > 0 && d > 1.4 ? speed * 0.7 : 0;
  } else if (charging) {
    speed = (e.kind === 'boss' ? BOSS_RUSH_SPEED : 10) * Math.min(1, e.charge / dt);
    e.charge = Math.max(0, e.charge - dt);
  } else if (e.windup > 0) {
    speed = 0;
    e.windup = Math.max(0, e.windup - dt);
    if (e.windup === 0 && !blinded && pace > 0) {
      if (e.strain === 'sprinter') e.charge = 0.45;
      else if (e.kind === 'charger') e.charge = 0.65;
      else if (e.kind === 'boss') releaseBoss(s, e);
      else spit(s, e);
    }
  } else {
    const target = goal === p ? steer(s.nav, e, p) : goal;
    // A player circling a building can otherwise match a lone runner's
    // lap indefinitely. Hurry stragglers around cover, then resume normal
    // speed in the player's line of fire.
    if (
      s.stragglerTime > 3 &&
      e.kind !== 'boss' &&
      !blinded &&
      target !== p &&
      !clear(e, p, s.nav.walls)
    )
      speed = Math.max(speed, 4.8);
    e.angle = Math.atan2(target.y - e.y, target.x - e.x);
    if (target === goal && (goal === p ? d : distance(e, goal)) < 0.55 + e.radius * 0.5) speed = 0;
    // Approach swiftly from the far ring, then ease into normal gait.
    // A fleeing player can still outpace pursuers and make a clean break.
    if (open && d > 8 && (e.x - p.x) * p.vx + (e.y - p.y) * p.vy > -2 * d) {
      const t = Math.min(1, (d - 8) / 12);
      speed += t * t * (3 - 2 * t) * (7.5 + (e.id % 7) * 0.95);
    }
    // Nobody dawdles across the square.
    if ((s.streets || (s.score && !open)) && d > 7) speed += Math.min(6, (d - 7) * 0.8);
    if (e.strain === 'crawler') speed *= 1.03 + 0.8 * Math.sin(7.4 * s.time + e.id);
    if (target === p && !blinded) {
      if (s.streets || s.score) e.angle = closeIn(s, e, d);
      else if (e.wing) e.angle = cutOff(s, e, d);
      else if (e.flank) e.angle = flankAngle(s, e, d);
    }
    if (
      e.strain === 'sprinter' &&
      e.special <= 0 &&
      !blinded &&
      !e.frozen &&
      target === p &&
      d > 2.1 &&
      d < 4.8 &&
      clear(e, p, s.nav.walls, 0.42 - 1e-6)
    ) {
      e.windup = 0.52;
      e.special = 3.5;
      speed = 0;
    }
    if (ready && !blinded && target === p && d < 9 && d > 1.7 && clear(e, p, s.nav.walls)) {
      if (e.special <= 0) {
        if (e.kind === 'boss') windUpBoss(s, e);
        else {
          e.windup = e.kind === 'charger' ? 0.58 : 0.72;
          e.special = 3.25;
        }
        speed = 0;
      } else if (e.kind === 'spitter' && d < 5.8) speed = 0;
      else if (e.kind === 'boss' && d < bossFor(s.map).holdDistance) speed = 0;
    }
  }
  speed *= pace * (e.frozen > 0 ? 0.37 : 1);
  const ox = e.x,
    oy = e.y;
  const mass = committed ? 0 : e.kind === 'boss' ? 0.22 : e.kind === 'brute' ? 0.5 : 1;
  const dx = (Math.cos(e.angle) * speed + mass * e.impulseX) * dt;
  const dy = (Math.sin(e.angle) * speed + mass * e.impulseY) * dt;
  move(e, dx, dy, s.nav.walls, roaming(s));
  if (s.doors) holdDoor(s.doors, e, ox);
  // End a rush on impact instead of sliding along cover outside the warning lane.
  if (charging && (Math.abs(e.x - ox - dx) > 1e-6 || Math.abs(e.y - oy - dy) > 1e-6)) {
    e.charge = 0;
    if (e.kind === 'boss') bossCrash(s, e);
  }
  e.impulseX *= Math.exp(-9 * dt);
  e.impulseY *= Math.exp(-9 * dt);
  e.vx = (e.x - ox) / dt;
  e.vy = (e.y - oy) / dt;
  const reach = p.radius + e.radius + 0.06;
  if (Math.abs(e.x - p.x) >= reach || Math.abs(e.y - p.y) >= reach) return;
  const d2 = distance(e, p);
  if (d2 < reach && clear(p, e, s.nav.walls)) {
    if (s.run.mods.includes('thorns') && p.invulnerable <= 0) {
      e.burn = 2;
      e.burnDps = Math.max(e.burnDps, 45);
    }
    hurt(s, bite(s, e, traits[e.kind][3], p), p, e);
    if (committed) return;
    const nudge = Math.min(0.1, reach - d2);
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    move(e, Math.cos(a) * nudge, Math.sin(a) * nudge, s.nav.walls, roaming(s));
  }
}

export function horde(s: SimState, dt: number) {
  if (s.intermission > 0) {
    s.intermission -= dt;
    if (s.intermission <= 0) startWave(s);
  }
  s.stragglerTime = s.swarm && s.remaining === 1 ? s.stragglerTime + dt : 0;
  s.untilSpawn -= dt;
  const limit = crowdLimit(s);
  if (roaming(s)) fieldSupplies(s, dt);
  if (s.streets) streetPushes(s, dt, limit, drawKinds, addOne);
  else if (s.score) scoreWaves(s, dt, limit, addOne);
  else if (s.map.id === 'field') {
    if (s.toSpawn && s.untilSpawn <= 0) fieldReinforcements(s, limit, addOne);
  } else if (
    s.swarm &&
    s.toSpawn + s.forgeGuests > 0 &&
    s.untilSpawn <= 0 &&
    s.enemies.length < limit
  ) {
    const pack = s.siege ? formation(s) : undefined;
    const batch = Math.min(
      limit - s.enemies.length,
      s.forgeGuests || Math.min(s.toSpawn, pack?.batch ?? 12 + 3 * s.wave),
    );
    if (s.doors) {
      if (!yardRanks(s, batch, addOne)) addOne(s);
    } else if (pack) siegeRanks(s, batch, false, addOne);
    else ranks(s, batch, false);
    s.untilSpawn = pack?.interval ?? Math.max(1.9, 3.35 - 0.16 * s.wave);
  } else if (
    !s.swarm &&
    s.toSpawn + s.forgeGuests > 0 &&
    s.enemies.length < limit &&
    s.untilSpawn <= 0
  ) {
    if (!s.doors || !yardRanks(s, 1, addOne)) addOne(s);
    s.untilSpawn = s.forgeGuests ? 0.28 : Math.max(0.2, 0.66 - 0.04 * s.wave);
  }
  if (s.doors) updateDoors(s, dt);
  if (!s.enemies.length) return;
  // On stopping, refresh even a small move. Rounding a corner by a few
  // centimetres can invalidate the cached last leg of an enemy route.
  pointNav(s.nav, s.player, !s.player.vx && !s.player.vy);
  const fields = s.map.hazards.filter((h) => phase(h, s.time) === 'active');
  for (const e of s.enemies) if (e.hp > 0) updateEnemy(s, e, dt, fields);
  if (s.swarm) {
    separateCrowd(s, dt);
  } else {
    // Resolve each pair once. At the bounded maximum there are 2,080 pairs,
    // usually rejected by squared distance before taking a square root.
    const open = roaming(s);
    for (let i = 0; i < s.enemies.length; i++) {
      const e = s.enemies[i];
      if (e.hp <= 0) continue;
      for (let j = i + 1; j < s.enemies.length; j++) {
        const b = s.enemies[j];
        if (b.hp > 0) separate(s, e, b, dt, open);
      }
    }
  }
  // Resolve the separation impulse too. Each fixed step is shorter than a plank.
  if (s.doors) for (const e of s.enemies) holdDoor(s.doors, e, e.x);
}

function separate(s: SimState, e: Mob, b: Mob, dt: number, open: boolean) {
  const dx = e.x - b.x,
    dy = e.y - b.y,
    // Modelled bodies are wider than painted ones. A little more room keeps each of them readable.
    r = (e.radius + b.radius) * (s.streets ? 1.45 : 0.97);
  // Both bodies are live. Skip non-overlapping pairs before
  // normalizing, preserving the exact contact calculation for overlaps.
  if (dx * dx + dy * dy > r * r + 1e-12) return;
  const d = Math.hypot(dx, dy);
  if (d >= r || (!open && (inPassage(e) || inPassage(b)))) return;
  const force = clamp((r - d) * dt * 13, 0, 0.11);
  const x = d > 1e-6 ? dx / d : 1,
    y = d > 1e-6 ? dy / d : 0;
  if (!committedRush(e)) move(e, force * x, force * y, s.nav.walls, open);
  if (!committedRush(b)) move(b, -force * x, -force * y, s.nav.walls, open);
}

// Two-unit cells are wider than a pair of bosses. Query just nine cells,
// linking indices in reusable buffers without shuffling simulation order.
function separateCrowd(s: SimState, dt: number) {
  // A sliding 64×64 window covers the incoming ring and all pursuers.
  // Clamp the *cell*, never the body. Extreme knockback goes into the
  // outermost cell and still passes the exact pair distance check.
  const open = roaming(s);
  const columns = open ? 34 : 22;
  const rows = open ? 34 : 17;
  const { heads, next } = (s.crowd ??= {
    heads: new Int16Array(columns * rows),
    next: new Int16Array(MAX_CROWD),
  });
  heads.fill(-1);
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.hp <= 0) continue;
    // Clamp the cell of anyone still in a passage behind a gate.
    const col = open
      ? clamp(16 + Math.floor((e.x - s.player.x) / 2), 0, 31)
      : clamp(Math.floor(e.x / 2), 0, 19);
    const row = open
      ? clamp(16 + Math.floor((e.y - s.player.y) / 2), 0, 31)
      : clamp(Math.floor(e.y / 2), 0, 14);
    const index = 1 + col + columns * (1 + row);
    for (let y = index - columns; y <= index + columns; y += columns)
      for (let x = y - 1; x <= y + 1; x++)
        for (let j = heads[x]; j >= 0; j = next[j]) separate(s, e, s.enemies[j], dt, open);
    next[i] = heads[index];
    heads[index] = i;
  }
}

// Keep pickup clutter and forge timing comparable across wave sizes.
// The final three numbers are cumulative chances after guaranteed drops.
const standardLoot = {
  small: 10,
  brute: 25,
  gunEvery: 11,
  ammoEvery: 5,
  health: 0.095,
  scrap: 0.14,
  shield: 0.18,
};
const swarmLoot = {
  small: 2,
  brute: 8,
  gunEvery: 29,
  ammoEvery: 11,
  health: 0.035,
  scrap: 0.047,
  shield: 0.056,
};

const siegeLoot = {
  small: 1,
  brute: 6,
  gunEvery: 42,
  ammoEvery: 13,
  health: 0.028,
  scrap: 0.037,
  shield: 0.042,
};

// A score run never pauses to tidy up, so it drops less and the floor stays readable.
const scoreLoot = {
  ...swarmLoot,
  gunEvery: 41,
  ammoEvery: 23,
  health: 0.016,
  scrap: 0.021,
  shield: 0.026,
};

// The next body burns a little cooler, so a fire crosses a pack and then dies out.
function wildfire(s: SimState, e: Mob) {
  for (const next of s.enemies) {
    if (next === e || next.hp <= 0 || distance(next, e) > 2.2 || !clear(e, next, s.nav.walls))
      continue;
    next.burn = 2;
    next.burnDps = Math.max(next.burnDps, e.burnDps * 0.75);
    next.wildfire = true;
    cue(s, 'link', e, undefined, '#ff853a', next);
  }
}

export function harvest(s: SimState) {
  const loot =
    s.score && s.swarm ? scoreLoot : s.siege ? siegeLoot : s.swarm ? swarmLoot : standardLoot;
  // A 3D push falls in one place. Half the ammo boxes is plenty, and you can still see the ground.
  const ammoEvery = loot.ammoEvery * (s.streets && s.swarm ? 2 : 1);
  let alive = 0;
  for (const e of s.enemies) {
    if (e.hp > 0) {
      s.enemies[alive++] = e;
      continue;
    }
    if (e.wildfire && e.burn > 0) wildfire(s, e);
    s.kills++;
    if (e.kind === 'boss') s.run.bosses++;
    if (!s.score) s.remaining--;
    if (s.map.id === 'field') {
      fieldLoot(s, e);
      continue;
    }
    // Fewer enemies pay a little more each, so the forge opens as early as ever.
    let reward =
      e.kind === 'boss' ? 75 : (e.kind === 'brute' ? loot.brute : loot.small) / roundShare(s);
    if (e.elite) {
      s.run.elites = (s.run.elites ?? 0) + 1;
      reward += e.champion ? 20 : s.swarm ? 3 : 8;
      reward = Math.round(reward * tuned(s, 'scrap'));
      const spec = elites[e.elite];
      if (!s.score) cue(s, 'kill', e, spec.name + ' +' + reward, spec.color);
    } else {
      reward = Math.max(1, Math.round(reward * tuned(s, 'scrap')));
      if (!s.score) cue(s, 'kill', e, '+' + reward, '#ffce65');
    }
    if (s.score) scoreKill(s, e);
    s.player.scrap += reward;
    const roll = random(s);
    if (e.kind === 'boss' || s.kills % loot.gunEvery === 0) drop(s, e, 'gun');
    else if (s.kills % ammoEvery === 0) drop(s, e, 'ammo');
    else if (roll < loot.health) drop(s, e, 'health');
    else if (roll < loot.scrap) drop(s, e, 'scrap');
    else if (roll < loot.shield) drop(s, e, 'shield');
  }
  s.enemies.length = alive;
  if (!s.remaining && !s.intermission && (s.player.hp > 0 || s.team?.some((p) => p.hp > 0))) {
    s.intermission = s.map.id === 'field' ? 1.5 : 4;
    cue(s, 'message', s.player, 'Round ' + s.wave + ' clear');
  }
}
