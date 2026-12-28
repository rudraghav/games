import type { Effect, Gun } from './types';
import type { SimState } from './sim-model';
import { shotPower } from './weapon-stats';

type Payload = {
  name: string;
  hint: string;
  color: string;
  effect: Effect;
  extra: Effect;
  // Radians either side of aim, in emission order.
  angles: number[];
};

const tight = [-0.135, 0, 0.135];
const fan = [-0.58, -0.29, 0, 0.29, 0.58];
const line = [0];
const fork = [-0.22, 0, 0.22];
const payloads: Record<string, Payload> = {
  Rifle: {
    name: 'Trident',
    hint: 'three piercing shots that push enemies back',
    color: '#ffc565',
    effect: 'pierce',
    extra: 'shove',
    angles: tight,
  },
  SMG: {
    name: 'Hornets',
    hint: 'five seeking fire rounds',
    color: '#ff9664',
    effect: 'seek',
    extra: 'burn',
    angles: fan,
  },
  LMG: {
    name: 'Riot line',
    hint: 'a fan of explosive knockback rounds',
    color: '#f9ca75',
    effect: 'splash',
    extra: 'shove',
    angles: fan,
  },
  Shotgun: {
    name: 'Ice slug',
    hint: 'one freezing blast in the centre of the spread',
    color: '#94e3ff',
    effect: 'splash',
    extra: 'frost',
    angles: line,
  },
  Scatter: {
    name: 'Crosscut',
    hint: 'three bouncing shots that split on impact',
    color: '#f5af74',
    effect: 'bounce',
    extra: 'split',
    angles: fork,
  },
  Pistol: {
    name: 'Red thread',
    hint: 'a life-draining round that jumps to a second enemy',
    color: '#fa8690',
    effect: 'drain',
    extra: 'chain',
    angles: line,
  },
  Revolver: {
    name: 'Deadeye',
    hint: 'a piercing finisher against wounded targets',
    color: '#ffc873',
    effect: 'reap',
    extra: 'pierce',
    angles: line,
  },
  Marksman: {
    name: 'Cold bore',
    hint: 'one long piercing freeze shot',
    color: '#83d4fe',
    effect: 'pierce',
    extra: 'frost',
    angles: line,
  },
  Launcher: {
    name: 'Implosion',
    hint: 'a blast that pulls the pack inward',
    color: '#d7abff',
    effect: 'vortex',
    extra: 'splash',
    angles: line,
  },
  Arc: {
    name: 'Stormfront',
    hint: 'three electric bolts that jump and freeze',
    color: '#89cdff',
    effect: 'chain',
    extra: 'frost',
    angles: fork,
  },
  Frost: {
    name: 'Whiteout',
    hint: 'five freezing shots that bank off walls',
    color: '#bcf0ff',
    effect: 'frost',
    extra: 'bounce',
    angles: fan,
  },
  Flame: {
    name: 'Backdraft',
    hint: 'three firebombs ahead of the flame',
    color: '#ffab61',
    effect: 'burn',
    extra: 'splash',
    angles: fork,
  },
  Rail: {
    name: 'Star core',
    hint: 'a piercing shot that scatters six shards',
    color: '#ccb3ff',
    effect: 'pierce',
    extra: 'nova',
    angles: line,
  },
  Laser: {
    name: 'Prism',
    hint: 'three piercing beams that bounce off cover',
    color: '#ff82a1',
    effect: 'bounce',
    extra: 'pierce',
    angles: tight,
  },
  Ray: {
    name: 'Event horizon',
    hint: 'a homing orb that pulls enemies together',
    color: '#aef09d',
    effect: 'seek',
    extra: 'vortex',
    angles: line,
  },
  Oddity: {
    name: 'Pinwheel',
    hint: 'a bouncing disc that throws out six shards',
    color: '#e0a8ff',
    effect: 'bounce',
    extra: 'nova',
    angles: line,
  },
};

export function payloadFor(gun: Gun) {
  return payloads[gun.family];
}

// A timed reload arms exactly one supplemental discharge. No extra magazine
// debit or random draw. A spread weapon concentrates its bonus into fewer
// rounds, and high-rate weapons earn more per successful reload.
export function firePayload(s: SimState, gun: Gun) {
  const mode = payloadFor(gun);
  const p = s.player;
  const power = shotPower(gun, s.swarm, true, false) * gun.pellets;
  const damage = (power * Math.min(2.5, 0.95 + gun.rate * 0.14)) / mode.angles.length;
  const speed = Math.max(25, gun.speed);
  for (const offset of mode.angles) {
    const angle = p.angle + offset;
    s.shots.push({
      x: p.x,
      y: p.y,
      vx: speed * Math.cos(angle),
      vy: speed * Math.sin(angle),
      family: gun.family,
      hostile: false,
      color: mode.color,
      ...(!s.partner && { volley: s.run.volleys }),
      effect: mode.effect,
      extra: mode.extra,
      damage,
      range: Math.max(14, gun.range),
      hitId: -1,
      bounce: mode.effect === 'bounce',
      delay: 0,
    });
  }
}
