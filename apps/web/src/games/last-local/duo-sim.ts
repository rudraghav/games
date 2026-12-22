import { projectDuo, receiveDuo } from './duo-wire';
import { grass } from './maps';
import { advanceShots } from './sim-ballistics';
import { distance, move } from './sim-geometry';
import { harvest, horde, startWave } from './sim-horde';
import { action } from './sim-market';
import { cue, type SimState } from './sim-model';
import { createArena, heldInput, tickPlayer } from './simulation';
import { record } from './survival';
import type { Gun, Input, Player } from './types';

export type Duo = { s: SimState; players: [Player, Player] };

const reviveRadius = 1.8;
const reviveSeconds = 1.5;

export function createDuo(a: Gun, b: Gun, seed: number, pace: 'classic' | 'swarm' | 'siege'): Duo {
  const s = createArena(grass, a, seed, pace !== 'classic', pace === 'siege', b);
  const players: [Player, Player] = [s.player, s.partner!];
  players[0].x -= 0.9;
  players[1].x += 0.9;
  players[1].angle = Math.PI;
  startWave(s);
  return { s, players };
}

// Keep both outlines readable while still letting teammates cross or dodge.
function separate(s: SimState, a: Player, b: Player) {
  const gap = distance(a, b);
  if (a.dashTime || b.dashTime || gap >= a.radius + b.radius) return;
  const push = Math.min(0.08, (a.radius + b.radius - gap) / 2);
  const x = gap ? (push * (b.x - a.x)) / gap : push;
  const y = gap ? (push * (b.y - a.y)) / gap : 0;
  move(a, -x, -y, s.nav.walls);
  move(b, x, y, s.nav.walls);
}

function recover(s: SimState, down: Player, rescuer: Player, dt: number) {
  down.vx = down.vy = down.dashTime = down.hit = 0;
  if (distance(down, rescuer) > reviveRadius) {
    s.revive = 0;
    return;
  }
  s.revive = (s.revive ?? 0) + dt / reviveSeconds;
  if (s.revive < 1 - 1e-9) return;
  down.hp = 45;
  down.invulnerable = 2;
  s.revive = 0;
  cue(s, 'message', down, 'Teammate revived', '#84e4bd');
}

// Seat order is stable outside this update. Use the active operator as the
// local player while running shared movement, ammo collection and weapon code.
function tick({ s, players: [a, b] }: Duo, inputs: [Input, Input], dt: number) {
  s.time += dt;
  const existing = s.nextId;
  if (a.hp > 0) tickPlayer(s, inputs[0], dt);
  if (b.hp > 0) {
    s.player = b;
    s.partner = a;
    // Two presses for one gun must never hand the second player a gun just
    // discarded by the first. Only interact with drops seen before this step.
    const claim = inputs[1].interact && action(s)?.item;
    const input = claim && claim.id > existing ? { ...inputs[1], interact: false } : inputs[1];
    tickPlayer(s, input, dt, a.hp > 0 ? 0 : dt);
    s.player = a;
    s.partner = b;
  }
  if (a.hp > 0 && b.hp > 0) separate(s, a, b);
  if (a.hp > 0 || b.hp > 0) {
    advanceShots(s, dt);
    horde(s, dt);
    const before = s.kills;
    harvest(s);
    record(s, s.kills - before);
  }
  if (!a.hp && !b.hp) {
    s.over = true;
    s.revive = 0;
    cue(s, 'over', a, 'Round ' + s.wave);
  } else if (!a.hp) recover(s, a, b, dt);
  else if (!b.hp) recover(s, b, a, dt);
  else s.revive = 0;
}

export function stepDuo(duo: Duo, inputs: [Input, Input], dt: number) {
  const { s } = duo;
  s.cues.length = 0;
  if (s.over || !(dt > 0)) return;
  dt = Math.min(dt, 0.25);
  const steps = Math.ceil(dt * 60);
  tick(duo, inputs, dt / steps);
  if (steps === 1) return;
  const held: [Input, Input] = [heldInput(inputs[0]), heldInput(inputs[1])];
  for (let i = 1; i < steps && !s.over; i++) tick(duo, held, dt / steps);
}

// Called at 10 Hz with the same public projection sent to a human in this
// seat. One pass over a bounded crowd. No future spawns, random state or
// knowledge of another player's controls. All actions use ordinary input.
export function botInput(
  s: Pick<SimState, 'player' | 'partner' | 'enemies' | 'pickups' | 'over'>,
): Input {
  const p = s.player,
    ally = s.partner;
  const input: Input = {
    mx: 0,
    my: 0,
    ax: 0,
    ay: 0,
    fire: false,
    swap: false,
    interact: false,
    reload: false,
  };
  if (p.hp <= 0 || !ally || s.over) return input;
  const gun = p.sidearm || !p.primary ? p.backup : p.primary;
  let closest = Infinity;
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const d = distance(p, e);
    if (d >= closest) continue;
    closest = d;
    input.ax = d ? (e.x - p.x) / d : 1;
    input.ay = d ? (e.y - p.y) / d : 0;
  }
  input.fire = closest <= gun.gun.range;
  input.reload = !p.reload && !input.fire && gun.ammo <= gun.gun.mag * 0.45;
  input.swap = !!(p.sidearm && p.primary && (p.primary.ammo || p.primary.reserve));
  const gap = distance(p, ally);
  const rescue = ally.hp <= 0;
  if (rescue || gap > 4.5) {
    if (gap > 1.25) {
      input.mx = (ally.x - p.x) / gap;
      input.my = (ally.y - p.y) / gap;
      input.dash = rescue && gap > 4 && !p.dashCooldown;
    }
  } else if (closest < 2.5) {
    // Back away under fire without leaving the other seat isolated.
    input.mx = -input.ax;
    input.my = -input.ay;
  } else if (p.primary && !p.primary.reserve) {
    let reach = 5;
    for (const drop of s.pickups) {
      if (drop.kind !== 'ammo') continue;
      const d = distance(p, drop);
      if (d >= reach || !d || distance(ally, drop) > 4.5) continue;
      reach = d;
      input.mx = (drop.x - p.x) / d;
      input.my = (drop.y - p.y) / d;
    }
  }
  return input;
}

// In offline practice the companion receives the same public view as a
// second client. Keep the full simulation out of the actual bot policy.
export function partnerBot(d: Duo): Input {
  return botInput(receiveDuo(projectDuo(d.s, []), 1));
}
