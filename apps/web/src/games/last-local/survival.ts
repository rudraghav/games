import type { Input } from './types';
import { clear, move } from './sim-geometry';
import { cue, held, type Mod, type SimState } from './sim-model';

// Aim remains manual. A stick can close a small angular gap to a visible enemy.
// Always measure from the raw stick heading so the assist cannot turn itself.
export function aim(s: SimState, input: Input) {
  const angle = Math.atan2(input.ay, input.ax);
  if (!input.assist || !input.fire) return angle;
  const p = s.player,
    range = Math.min(13, held(s).gun.range);
  let correction = 0,
    nearest = Infinity;
  for (const e of s.enemies) {
    const dx = e.x - p.x,
      dy = e.y - p.y,
      d = Math.hypot(dx, dy);
    if (e.hp <= 0 || d > range || d < 0.1) continue;
    const raw = Math.atan2(dy, dx) - angle;
    const gap = Math.atan2(Math.sin(raw), Math.cos(raw));
    const cost = Math.abs(gap) * 20 + d * 0.078;
    if (Math.abs(gap) > 0.128 || cost >= nearest || !clear(p, e, s.nav.walls)) continue;
    nearest = cost;
    correction = gap * 0.8;
  }
  return angle + correction;
}

export function dodgeHeading(input: Input, facing: number) {
  if (input.dashAngle !== undefined) return input.dashAngle;
  if (input.mx || input.my) return Math.atan2(input.my, input.mx);
  return input.ax || input.ay ? Math.atan2(input.ay, input.ax) : facing;
}

export function dodge(s: SimState, input: Input, dt: number) {
  const p = s.player;
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (input.dash && !p.dashCooldown) {
    p.dashTime = 0.18;
    p.dashCooldown = p.dashPeriod;
    p.dashAngle = dodgeHeading(input, p.angle);
    p.invulnerable = Math.max(p.invulnerable, 0.24);
    if (s.run.mods.includes('aftershock')) {
      for (const e of s.enemies) {
        const x = e.x - p.x,
          y = e.y - p.y,
          len = Math.hypot(x, y);
        if (len > 3.3 || !clear(p, e, s.nav.walls)) continue;
        e.frozen = Math.max(e.frozen, 1.35);
        const theta = Math.atan2(y, x);
        move(e, 0.42 * Math.cos(theta), 0.42 * Math.sin(theta), s.nav.walls);
      }
      cue(s, 'blast', p, undefined, '#a3ddee');
    }
    cue(s, 'dash', p);
  }
  const travel = Math.min(dt, p.dashTime) * 17.5;
  p.dashTime = Math.max(0, p.dashTime - dt);
  return travel;
}

export function record(s: SimState, kills: number) {
  const r = s.run;
  if (kills) {
    const last = s.kills - kills;
    r.streak = s.time - r.lastKillAt <= 2 ? r.streak + kills : kills;
    r.bestStreak = Math.max(r.streak, r.bestStreak);
    r.lastKillAt = s.time;
    if (s.player.hp > 0 && r.mods.includes('siphon')) {
      const packs = Math.floor(s.kills / 5) - Math.floor(last / 5);
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + packs * 6);
    }
  }
}

export const MODS: Record<
  Mod,
  {
    title: string;
    body: string;
    icon:
      'Zap' | 'Repeat2' | 'Heart' | 'Shield' | 'ChevronsRight' | 'Crosshair' | 'Aperture' | 'Radar' | 'Skull';
  }
> = {
  dash: { title: 'Quickstep', body: 'Dodge again after 1.6 seconds instead of 2.6.', icon: 'ChevronsRight' },
  armor: { title: 'Plate carrier', body: 'Add 35 to your current and maximum health.', icon: 'Shield' },
  cadence: { title: 'Hair trigger', body: 'Fire both guns 18% faster.', icon: 'Zap' },
  siphon: { title: 'Second wind', body: 'Recover 6 health every fifth kill.', icon: 'Heart' },
  reload: { title: 'Fast hands', body: 'Cut reload time by 24% on both guns.', icon: 'Repeat2' },
  aftershock: { title: 'Cold snap', body: 'Dodge to chill and push away nearby enemies.', icon: 'Aperture' },
  overdrive: { title: 'Last stand', body: 'Deal 40% more damage at half health or less.', icon: 'Skull' },
  reserve: {
    title: 'Scavenger',
    body: 'Every fourth trigger pull returns a spare round if firing your primary.',
    icon: 'Crosshair',
  },
  bulwark: { title: 'Safe landing', body: 'Start each new wave with a four-second shield.', icon: 'Radar' },
};
const paths: Mod[][] = [
  ['dash', 'armor', 'cadence'],
  ['siphon', 'reload', 'aftershock'],
  ['overdrive', 'reserve', 'bulwark'],
];
export type Decision = { kind: 'mods'; options: Mod[] } | { kind: 'exit' };
export function decision(s: SimState): Decision | undefined {
  if (s.map.id === 'field' || s.over || !s.intermission || s.wave === s.run.lastDecision || s.remaining) return;
  if (s.wave % 5 === 0) return { kind: 'exit' };
  if (s.wave % 5 !== 2 && s.wave % 5 !== 4) return;
  const options = paths[s.run.mods.length % paths.length].filter((k) => !s.run.mods.includes(k));
  if (options.length) return { kind: 'mods', options };
}
// The host only pauses at a clear, after resolving all enemies. Travel, drops
// and the four-second intermission are frozen until the player decides.
export function choose(s: SimState, choice: Mod | 'leave' | 'continue') {
  const d = decision(s);
  if (!d) return false;
  if (d.kind === 'exit') {
    if (choice !== 'leave' && choice !== 'continue') return false;
    if (choice === 'leave') {
      s.run.extracted = true;
      s.over = true;
      cue(s, 'extract', s.player, 'Extracted');
    }
  } else {
    if (choice === 'leave' || choice === 'continue' || !d.options.includes(choice)) return false;
    s.run.mods.push(choice);
    if (choice === 'armor') {
      s.player.maxHp += 35;
      s.player.hp += 35;
    }
    if (choice === 'dash') {
      s.player.dashPeriod = 1.6;
      s.player.dashCooldown = Math.min(1.6, s.player.dashCooldown);
    }
    cue(s, 'mod', s.player, MODS[choice].title);
  }
  s.run.lastDecision = s.wave;
  return true;
}
