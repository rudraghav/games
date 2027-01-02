import { topUp } from './inventory';
import { inHand } from './loadout';
import { tuned } from './upgrades';
import { clear, distance } from './sim-geometry';
import { cue, type Mob, type SimState } from './sim-model';
import type { Arena, Effect, Point } from './types';

// Location powers run on the same simulation clock as the guns. Their
// particles use the stored origin and heading, never the new cursor position.
type Shape = 'ring' | 'cone' | 'line' | 'cross' | 'nova' | 'heart' | 'corridor' | 'band';
type Power = { name: string; hint: string; color: string; shape: Shape; reach: number };
function power(name: string, hint: string, color: string, shape: Shape, reach: number): Power {
  return { name, hint, color, shape, reach };
}
const powers: Record<string, Power> = {
  wedding: power(
    'Dhol blast',
    'Repel the circle around you and knock incoming shots out of the air.',
    '#ffb64a',
    'ring',
    5.8,
  ),
  dubai: power(
    'Tank breach',
    'Aim a freezing surge of aquarium water at the front rank.',
    '#74daff',
    'cone',
    9,
  ),
  bali: power(
    'Spring tide',
    'Restore 28 health and slow the crowd around the pool.',
    '#76efc0',
    'heart',
    4.6,
  ),
  moon: power(
    'Bass drop',
    'Pull the crowd in, stagger it and gain a short shield.',
    '#e8a2f5',
    'ring',
    7,
  ),
  tokyo: power(
    'Panel cut',
    'Slice a long, narrow opening in the direction you aim.',
    '#ff76ad',
    'line',
    13,
  ),
  paris: power(
    'Arc lights',
    'Send a current through a chain of up to nine targets.',
    '#ffda94',
    'nova',
    7,
  ),
  rome: power(
    'Arena quake',
    'Crush nearby enemies. The centre deals triple damage.',
    '#ff9666',
    'ring',
    6,
  ),
  london: power(
    'Rewind',
    'Reverse nearby projectiles and snap your dodge back to ready.',
    '#95d9f4',
    'ring',
    10,
  ),
  venice: power(
    'Canal surge',
    'Push a broad lane of enemies back and reload your weapon.',
    '#7eddee',
    'line',
    10,
  ),
  ward: power(
    'Defibrillator',
    'Slow nearby enemies. Recover 4 HP per hit, up to 24.',
    '#72ffe2',
    'ring',
    5.8,
  ),
  base: power(
    'Breach round',
    'Punch a line through the horde and shatter front plates.',
    '#ffbb57',
    'line',
    13,
  ),
  farm: power(
    'Reaper',
    'Sweep a wide arc. The first ten hits earn primary ammo.',
    '#ffd079',
    'cone',
    8.5,
  ),
  hollow: power(
    'Last rites',
    'Clear nearby shots and finish wounded non-bosses below 40% HP.',
    '#ede7ef',
    'ring',
    8,
  ),
  yard: power(
    'Trip coil',
    'Stun and repel the pack. Reinforce intact barricades.',
    '#7aebeb',
    'ring',
    7.8,
  ),
  depot: power(
    'Express',
    'Send two electrified rails through the horde ahead.',
    '#ffcc72',
    'line',
    14,
  ),
  seoul: power(
    'Double chorus',
    'Send out two staggered bursts of homing notes.',
    '#f594dc',
    'nova',
    7,
  ),
  miami: power('Afterburn', 'Light a wide fan of targets on fire.', '#ff816a', 'cone', 8.2),
  cairo: power(
    'Sand veil',
    'Scatter enemy fire, slow nearby pursuers and shelter for two seconds.',
    '#eeb669',
    'ring',
    8,
  ),
  rio: power(
    'Confetti cannon',
    'Fire a spinning circle of ricocheting shrapnel.',
    '#ef9adb',
    'nova',
    8,
  ),
  manhattan: power(
    'Gridlock',
    'Vent scalding steam along all four street directions.',
    '#b3d9ed',
    'cross',
    10,
  ),
  santorini: power(
    'Meltemi',
    'Send the horde downwind and refresh your dodge.',
    '#9abfff',
    'cone',
    10,
  ),
  jaipur: power(
    'Peacock fan',
    'Drain health from the enemies in a fan in front of you.',
    '#8ce6ba',
    'cone',
    8,
  ),
  reykjavik: power(
    'Polar night',
    'Freeze the surrounding pack. Shatter already chilled enemies.',
    '#90ebff',
    'ring',
    6.8,
  ),
  sydney: power(
    'Sound check',
    'Fire three staggered rows of piercing sonic waves.',
    '#b8b4ff',
    'cone',
    10,
  ),
  mexico: power(
    'Candle vigil',
    'Ignite the nearest enemies and take a shield for each flame.',
    '#f7974d',
    'heart',
    6,
  ),
  charminar: power(
    'Four minarets',
    'Fire splitting rounds up, down, left and right along the market lanes.',
    '#ffca7b',
    'cross',
    12,
  ),
  bangkok: power(
    'Riptide',
    'Aim a channel through the crowd. Sweep enemies to either bank, even behind you.',
    '#7ae8d8',
    'corridor',
    9,
  ),
  vegas: power(
    'Jackpot',
    'Hit seven or more enemies in one pulse for double damage and 14 bonus scrap.',
    '#ffabda',
    'ring',
    7,
  ),
  antarctica: power(
    'Icebreaker',
    'Fire a ring of frost, then drive the pack back with a second volley.',
    '#98e2fb',
    'nova',
    12,
  ),
  filmcity: power(
    'Retake',
    'Fire an explosive fan twice from the same spot. Dodge away before the replay.',
    '#ffbd68',
    'cone',
    12,
  ),
  singapore: power(
    'Root network',
    'Slow the pack and interrupt charges and spit attacks for three seconds.',
    '#88eac2',
    'ring',
    7,
  ),
  berlin: power(
    'Feedback',
    'Drive the pack back. The outer half of the ring deals triple damage.',
    '#ff8b85',
    'band',
    8,
  ),
  kyoto: power(
    'Lantern relay',
    'Ignite a fan ahead and finish non-boss enemies below half health.',
    '#ff9859',
    'cone',
    9,
  ),
};
export const powerFor = (a: Arena) => powers[a.id];
export const cost = (swarm: boolean) => (swarm ? 22 : 8);
/** Kills for the next power, after this run's upgrades. */
export const needed = (s: SimState) => Math.round(cost(s.swarm) * tuned(s, 'charge'));
export const charge = (s: SimState) =>
  s.map.id === 'field' ? 0 : Math.min(needed(s), s.kills - s.special.spent);
export const ready = (s: SimState) => charge(s) >= needed(s) && s.time - s.special.usedAt >= 3;

export function unleash(s: SimState) {
  if (!ready(s) || s.over || s.player.hp <= 0) return false;
  const p = s.player,
    id = s.map.id,
    { reach, color, name } = powerFor(s.map);
  const dx = Math.cos(p.angle),
    dy = Math.sin(p.angle);
  s.special = { usedAt: s.time, spent: s.kills, x: p.x, y: p.y, aim: p.angle };
  const hit = (e: Mob, dmg: number, push = 0, freeze = 0, fire = 0) => {
    const d = Math.max(0.1, distance(p, e));
    e.impactAngle = Math.atan2(e.y - p.y, e.x - p.x);
    e.hp -= dmg;
    e.hit = 0.13;
    e.frozen = Math.max(e.frozen, freeze);
    if (fire) {
      e.burn = Math.max(e.burn, fire);
      e.burnDps = Math.max(e.burnDps, 26);
    }
    if (e.kind !== 'boss') {
      e.impulseX += (push * (e.x - p.x)) / d;
      e.impulseY += (push * (e.y - p.y)) / d;
    }
  };
  const shield = (seconds: number) => {
    p.invulnerable = Math.max(p.invulnerable, seconds);
  };
  const heal = (amount: number) => {
    p.hp = Math.min(p.maxHp, p.hp + amount);
  };
  const targets = s.enemies.filter(
    (e) => e.hp > 0 && distance(e, p) <= reach && clear(p, e, s.nav.walls),
  );
  const shoot = (a: number, fx: Effect, delay: number) => {
    const speed = fx === 'seek' ? 13 : 18;
    s.shots.push({
      x: p.x,
      y: p.y,
      vx: speed * Math.cos(a),
      vy: speed * Math.sin(a),
      range: 12,
      hitId: -1,
      damage: 46,
      effect: fx,
      extra: 'plain',
      bounce: fx === 'bounce',
      hostile: false,
      color,
      delay,
    });
  };
  if (id === 'hollow' || id === 'london' || id === 'cairo' || id === 'wedding') {
    s.shots = s.shots.filter((b) => {
      if (!b.hostile || distance(b, p) > reach || !clear(p, b, s.nav.walls)) return true;
      if (id !== 'london') return false;
      b.hostile = false;
      b.vx *= -1.7;
      b.vy *= -1.7;
      b.damage = 96;
      b.range = 14;
      b.color = color;
      b.effect = 'pierce';
      return true;
    });
  }
  if (id === 'london' || id === 'santorini') p.dashCooldown = 0;
  if (id === 'venice') {
    topUp(p, inHand(p));
    p.reload = 0;
  }
  if (id === 'yard')
    for (const d of s.doors ?? []) {
      if (d.hp > 0) {
        d.hp = 100;
        d.repair = 0;
      }
    }
  if (id === 'bali') heal(28);
  if (id === 'moon') shield(1.25);
  if (id === 'cairo') shield(2);
  if (id === 'paris') {
    let point: Point = p;
    const visited = new Set<number>();
    for (let i = 0; i < 9; i++) {
      let dest: Mob | undefined,
        best = i ? 4.6 : reach;
      for (const candidate of s.enemies) {
        const d = distance(point, candidate);
        if (
          !visited.has(candidate.id) &&
          candidate.hp > 0 &&
          d <= best &&
          clear(point, candidate, s.nav.walls)
        ) {
          dest = candidate;
          best = d;
        }
      }
      if (!dest) break;
      visited.add(dest.id);
      hit(dest, 76, 0, 0.8);
      cue(s, 'link', point, undefined, color, dest);
      point = dest;
    }
  } else if (id === 'charminar') {
    for (let i = 0; i < 4; i++) {
      for (let j = -1; j <= 1; j++) shoot((i * Math.PI) / 2 + j * 0.13, 'split', 0);
    }
  } else if (id === 'antarctica') {
    for (let i = 0; i < 12; i++) {
      const a = p.angle + (i * Math.PI) / 6;
      shoot(a, 'frost', 0);
      shoot(a, 'shove', 0.24);
    }
  } else if (id === 'filmcity') {
    for (let i = -4; i <= 4; i++) {
      shoot(p.angle + i * 0.24, 'splash', 0);
      shoot(p.angle + i * 0.24, 'splash', 0.36);
    }
  } else if (id === 'seoul' || id === 'rio') {
    for (let i = 0; i < 20; i++) {
      shoot(
        p.angle + (i * Math.PI) / 10,
        id === 'rio' ? 'bounce' : 'seek',
        id === 'rio' ? i * 0.012 : (i % 2) * 0.25,
      );
    }
  } else if (id === 'sydney') {
    for (let j = 0; j < 3; j++)
      for (let i = -3; i <= 3; i++) shoot(p.angle + i * 0.192 + (j % 2) * 0.08, 'pierce', j * 0.15);
  } else {
    const jackpot = id === 'vegas' && targets.length >= 7;
    if (jackpot) {
      p.scrap += 14;
      cue(s, 'pickup', p, '+14 scrap', color);
    }
    if (id === 'mexico') targets.sort((a, b) => distance(a, p) - distance(b, p));
    let drains = 0;
    for (const e of targets) {
      const x = e.x - p.x,
        y = e.y - p.y,
        along = x * dx + y * dy,
        side = Math.abs(y * dx - x * dy),
        d = Math.hypot(x, y);
      switch (id) {
        case 'wedding':
          hit(e, 49, 20, 0.7);
          break;
        case 'dubai':
          if (along >= d * 0.54) hit(e, 64, 11, 4);
          break;
        case 'bali':
          hit(e, 19, 6, 2.6);
          break;
        case 'moon':
          hit(e, 68, -11, 1.4);
          break;
        case 'tokyo':
          if (along >= 0 && side <= 1.4) hit(e, 180);
          break;
        case 'rome':
          hit(e, d < 3 ? 153 : 51, 8);
          break;
        case 'london':
          if (d < 4) hit(e, 37, 8, 1.9);
          break;
        case 'venice':
          if (along >= 0 && side <= 3.1) hit(e, 55, 23);
          break;
        case 'ward':
          hit(e, 35, 4, 2.1);
          if (drains++ < 6) cue(s, 'link', p, undefined, color, e);
          break;
        case 'base':
          if (along >= 0 && side <= 1.45) {
            if (e.plate) {
              e.plate = 0;
              const strike = cue(s, 'hit', e, undefined, '#ffc453');
              strike.contact = 'breach';
              strike.angle = p.angle;
            }
            hit(e, 124, 14);
          }
          break;
        case 'farm':
          if (along >= d * 0.5) {
            hit(e, 65, 8);
            drains++;
          }
          break;
        case 'hollow':
          if (e.kind !== 'boss' && e.hp < e.maxHp * 0.4) hit(e, e.hp);
          else hit(e, 28, 5);
          break;
        case 'yard':
          hit(e, 38, 21, 2.4);
          break;
        case 'depot':
          if (along >= 0 && Math.abs(side - 1.5) <= 1.05) hit(e, 115, 0, 2);
          break;
        case 'miami':
          if (along >= d * 0.36) hit(e, 26, 0, 0, 3.2);
          break;
        case 'cairo':
          hit(e, 15, 3, 3);
          break;
        case 'manhattan':
          if (Math.min(Math.abs(x), Math.abs(y)) < 1.5) hit(e, 94, 9);
          break;
        case 'santorini':
          if (along >= 0) hit(e, 54, 32, 1.2);
          break;
        case 'jaipur':
          if (along >= d * 0.55) {
            hit(e, 61);
            drains++;
          }
          break;
        case 'reykjavik':
          hit(e, e.frozen > 0 ? 150 : 26, 0, 4);
          break;
        case 'bangkok':
          if (side <= 2.25) {
            hit(e, 62, 0, 1.25);
            if (e.kind !== 'boss') {
              const bank = y * dx - x * dy < 0 ? -1 : 1;
              e.impulseX -= dy * bank * 23;
              e.impulseY += dx * bank * 23;
            }
          }
          break;
        case 'vegas':
          hit(e, jackpot ? 94 : 47);
          break;
        case 'singapore':
          hit(e, 44, 0, 3);
          if (e.kind === 'charger' || e.kind === 'spitter') {
            e.charge = 0;
            e.windup = 0;
            e.special = Math.max(e.special, 3);
            cue(s, 'link', p, undefined, color, e);
          }
          break;
        case 'berlin':
          hit(e, d >= reach / 2 ? 135 : 45, 23);
          break;
        case 'kyoto':
          if (along >= d * 0.5) {
            const finish = e.kind !== 'boss' && e.hp < e.maxHp / 2;
            hit(e, finish ? e.hp : 45, 0, 0, 2.25);
            if (finish) cue(s, 'link', p, undefined, color, e);
          }
          break;
        case 'mexico':
          if (drains < 8) {
            hit(e, 42, 0, 0, 2);
            cue(s, 'link', p, undefined, color, e);
            drains++;
          }
          break;
      }
    }
    if (id === 'ward') heal(Math.min(24, drains * 4));
    if (id === 'farm' && p.primary && drains) {
      const slot = p.primary;
      const gain = Math.min(
        slot.gun.reserve - slot.reserve,
        Math.ceil(slot.gun.mag * Math.min(10, drains) * 0.15),
      );
      if (gain > 0) {
        slot.reserve += gain;
        cue(s, 'pickup', p, '+' + gain + ' ammo', color);
      }
    }
    if (id === 'jaipur') heal(Math.min(32, drains * 5));
    if (id === 'mexico') shield(0.5 + 0.33 * drains);
  }
  cue(s, 'blast', p, name, color);
  return true;
}
