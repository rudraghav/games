import { projectDuo, receiveDuo } from './duo-wire';
import { inHand } from './loadout';
import { grass } from './maps';
import type { Pace } from './pace';
import { advanceShots } from './sim-ballistics';
import { distance, move, reviveRadius } from './sim-geometry';
import { harvest, horde, startWave } from './sim-horde';
import { action } from './sim-market';
import { cue, type SimState } from './sim-model';
import { createArena, heldInput, tickPlayer } from './simulation';
import { record } from './survival';
import type { Gun, Input, Player } from './types';

/** Two to four players in one Open Field run. A player's id is their seat, and never changes. */
export type Duo = { s: SimState; players: Player[] };

export const crewSize = 4;
const reviveSeconds = 1.5;
// Two stand side by side. The third and fourth stand behind them.
const places = [
  [-0.9, 0],
  [0.9, 0],
  [-0.9, 1.8],
  [0.9, 1.8],
];

export function createDuo(guns: readonly Gun[], seed: number, pace: Pace): Duo {
  const s = createArena(grass, guns[0], seed, pace !== 'classic', pace === 'siege', guns.slice(1));
  const players = [s.player, ...s.team!];
  for (const p of players) {
    p.x += places[p.id][0];
    p.y += places[p.id][1];
    if (p.id % 2) p.angle = Math.PI;
  }
  startWave(s);
  return { s, players };
}

/** Make this player the one that the shared movement, pickup and weapon code acts for. */
function seat({ s, players }: Duo, p: Player) {
  if (s.player === p && s.team?.length === players.length - 1) return;
  s.player = p;
  s.team = players.filter((mate) => mate !== p);
}

/** Someone left. The others play on without them. */
export function leaveDuo(duo: Duo, id: number) {
  const { s, players } = duo;
  const gone = players.find((p) => p.id === id);
  if (!gone || s.over) return;
  duo.players = players.filter((p) => p !== gone);
  if (!duo.players.length) {
    s.over = true;
    return;
  }
  s.player = duo.players[0];
  s.team = duo.players.slice(1);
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

function recover(s: SimState, down: Player, standing: Player[], dt: number) {
  down.vx = down.vy = down.dashTime = down.hit = 0;
  if (!standing.some((p) => distance(down, p) <= reviveRadius)) {
    down.revive = 0;
    return;
  }
  down.revive = (down.revive ?? 0) + dt / reviveSeconds;
  if (down.revive < 1 - 1e-9) return;
  down.hp = 45;
  down.invulnerable = 2;
  down.revive = 0;
  cue(s, 'message', down, 'Teammate revived', '#84e4bd');
}

// Seat order is stable outside this update. Use the active operator as the
// local player while running shared movement, ammo collection and weapon code.
function tick(duo: Duo, inputs: readonly Input[], dt: number) {
  const { s, players } = duo;
  s.time += dt;
  const existing = s.nextId;
  // Floor pickups age once, with the first player standing.
  let pickupTime = dt;
  for (const p of players) {
    if (p.hp <= 0) continue;
    seat(duo, p);
    let input = inputs[p.id];
    // Two presses for one gun must never hand a later player a gun just
    // discarded by an earlier one. Only interact with drops seen before this step.
    const claim = input.interact && action(s)?.item;
    if (claim && claim.id > existing) input = { ...input, interact: false };
    tickPlayer(s, input, dt, pickupTime);
    pickupTime = 0;
  }
  seat(duo, players[0]);
  const standing = players.filter((p) => p.hp > 0);
  for (let i = 0; i < standing.length; i++)
    for (let j = i + 1; j < standing.length; j++) separate(s, standing[i], standing[j]);
  if (standing.length) {
    advanceShots(s, dt);
    horde(s, dt);
    const before = s.kills;
    harvest(s);
    record(s, s.kills - before);
  }
  const helpers = players.filter((p) => p.hp > 0);
  for (const p of players) {
    if (p.hp > 0 || !helpers.length) p.revive = 0;
    else recover(s, p, helpers, dt);
  }
  if (!helpers.length) {
    s.over = true;
    cue(s, 'over', players[0], 'Round ' + s.wave);
  }
}

/** One input for each seat, by the player's id. */
export function stepDuo(duo: Duo, inputs: readonly Input[], dt: number) {
  const { s } = duo;
  s.cues.length = 0;
  if (s.over || !(dt > 0)) return;
  dt = Math.min(dt, 0.25);
  const steps = Math.ceil(dt * 60);
  tick(duo, inputs, dt / steps);
  if (steps === 1) return;
  const held = inputs.map(heldInput);
  for (let i = 1; i < steps && !s.over; i++) tick(duo, held, dt / steps);
}

// Called at 10 Hz with the same public projection sent to a human in this
// seat. One pass over a bounded crowd. No future spawns, random state or
// knowledge of another player's controls. All actions use ordinary input.
export function botInput(
  s: Pick<SimState, 'player' | 'team' | 'enemies' | 'pickups' | 'over'>,
): Input {
  const p = s.player;
  // Whoever is down comes first. Otherwise stay with the nearest teammate.
  const [ally] = [...(s.team ?? [])].sort(
    (a, b) => Number(a.hp > 0) - Number(b.hp > 0) || distance(p, a) - distance(p, b),
  );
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
  if (p.hp <= 0 || s.over) return input;
  const gun = inHand(p);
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
  const gap = ally ? distance(p, ally) : 0;
  const rescue = !!ally && ally.hp <= 0;
  if (ally && (rescue || gap > 4.5)) {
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
      if (d >= reach || !d || (ally && distance(ally, drop) > 4.5)) continue;
      reach = d;
      input.mx = (drop.x - p.x) / d;
      input.my = (drop.y - p.y) / d;
    }
  }
  return input;
}

// In offline practice the companion receives the same public view as a
// second client. Keep the full simulation out of the actual bot policy.
export function partnerBot(d: Duo, seat = 1): Input {
  return botInput(receiveDuo(projectDuo(d.s, []), seat));
}
