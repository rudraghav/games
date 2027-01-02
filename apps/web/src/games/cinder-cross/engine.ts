import { stations } from './map';
import { chase, clearPath, distance, move } from './geometry';
import { ammo, clip, equip, guns, maxHealth, interact } from './loadout';
import type { Input, Player, World, Zombie } from './model';

export type Game = {
  world: World;
  seed: number;
  serial: number;
  spawn: number;
  heading: Map<number, { x: number; z: number; until: number }>;
};
const decay = (t: number, dt: number) => Math.max(0, t - dt);
const random = (g: Game) => (g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const waveSize = (w: World) =>
  Math.min(180, 5 + 3 * w.round + (w.players.length - 1) * (3 + 2 * w.round));
export const firePools = [
  { x: -1.7, z: -3.65 },
  { x: -1.75, z: -1.82 },
  { x: -1.5, z: 0.15 },
  { x: 2, z: 2.65 },
];
export const flaming = (time: number) => time % 12 < 7.5;

function player(id: number): Player {
  return {
    id,
    x: [2, 3.8, 0.4, 5.2][id],
    z: 12,
    y: 0,
    yaw: -0.27,
    pitch: -0.035,
    hp: 100,
    walk: 0,
    hit: 0,
    gun: 'rifle',
    primary: 'rifle',
    mag: 24,
    reserve: 144,
    pistol: 10,
    reload: 0,
    cooldown: 0,
    shots: 0,
    kills: 0,
    cash: 0,
    forge: 0,
    revive: 0,
    hurt: 0,
    hitmark: 0,
    lastHitYaw: 0,
    head: false,
    upgraded: false,
    perk: false,
  };
}

const alleys = [
  [-17, -15],
  [8, -16],
  [17, 14],
  [-9, 16],
  [17, -12],
  [-17, 0],
  [-17, 12],
  [-2, -16],
  [15, 16],
  [17, 1],
];
function spawn(g: Game, x: number, z: number) {
  const w = g.world,
    id = g.serial++,
    round = w.round;
  const runner = round > 2 && random(g) < Math.min(0.48, 0.09 * round);
  w.zombies.push({
    id,
    x,
    y: 0,
    z,
    walk: 0,
    yaw: Math.atan2(2 - x, z - 12),
    target: 0,
    hp: 78 + 12 * (round - 1),
    hit: 0,
    attack: 0,
    fall: 0,
    speed: (runner ? 3.1 : 1.03) + Math.min(1.55, 0.15 * (round - 1)) + random(g) * 0.38,
  });
}

export function createGame(count = 1, seed = 101): Game {
  const world: World = {
    time: 0,
    round: 1,
    remaining: 0,
    rest: 0,
    gate: false,
    over: false,
    players: Array.from({ length: count }, (_, i) => player(i)),
    zombies: [],
  };
  const game: Game = { seed, world, serial: 10, spawn: 2, heading: new Map() };
  world.remaining = waveSize(world);
  for (const [x, z] of [
    [0.38, 6.15],
    [-3.3, 2.3],
    [6, 1.7],
    [-8, 1],
  ])
    spawn(game, x, z);
  return game;
}

function hurt(p: Player, power: number, yaw: number) {
  if (p.hit > 0 || !p.hp) return;
  p.hp = Math.max(0, p.hp - power);
  p.hurt = 4;
  p.hit = 0.45;
  p.lastHitYaw = yaw;
}

// Cast through head and torso separately in world space, keeping the nearest
// visible target. The shotgun spreads in a fixed fan, independent of frame rate.
function fire(w: World, p: Player, aim: boolean) {
  const gun = guns[p.gun];
  p.cooldown = gun.delay;
  p.shots++;
  if (p.gun === 'pistol') p.pistol--;
  else p.mag--;
  const scatter = p.gun === 'shotgun' ? 3 : 0;
  for (let i = -scatter; i <= scatter; i++) {
    const yaw = p.yaw + i * (aim ? 0.019 : 0.038),
      dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    let nearest = 60,
      victim: Zombie | undefined,
      head = false;
    for (const b of w.zombies) {
      if (!b.hp) continue;
      const x = b.x - p.x,
        z = b.z - p.z,
        d = x * dx + z * dz;
      if (d <= 0 || d >= nearest) continue;
      const width = Math.abs(x * dz - z * dx),
        h = p.y + 1.58 + d * Math.tan(p.pitch) - b.y;
      const skull = h > 1.39 && h < 1.87 && width < 0.23;
      if (!skull && (width > 0.36 || h < 0.12 || h > 1.56)) continue;
      if (!clearPath(p.x, p.z, b.x, b.z, p.y + 1.58, h + b.y, w.gate)) continue;
      nearest = d;
      victim = b;
      head = skull;
    }
    if (victim) {
      victim.hp = Math.max(
        0,
        victim.hp - gun.power * (head ? 2.5 : 1) * (p.gun !== 'pistol' && p.upgraded ? 2.3 : 1),
      );
      victim.hit = 0.2;
      p.hitmark = 0.16;
      p.head = head;
      if (!victim.hp) {
        p.cash += head ? 25 : 20;
        p.kills++;
        w.remaining--;
        victim.fall = 0.001;
      }
    }
  }
}

const armour = stations.find((s) => s.id === 'perk')!;
function control(w: World, p: Player, c: Input, dt: number) {
  if (!p.hp || !c) return;
  p.yaw = c.yaw;
  p.pitch = c.pitch;
  p.hit = decay(p.hit, dt);
  p.hurt = decay(p.hurt, dt);
  p.hitmark = decay(p.hitmark, dt);
  if (!p.hurt) p.hp = Math.min(maxHealth(p), p.hp + dt * 15);
  if (p.forge > 0) p.forge = decay(p.forge, dt) || -1;
  const speed = c.aim ? 2.7 : c.sprint && !c.fire && c.forward > 0 ? 6.25 : 4.15;
  const d = (speed * dt) / Math.max(1, Math.hypot(c.forward, c.right)),
    sx = Math.sin(p.yaw),
    cx = Math.cos(p.yaw);
  // Slide along a crowd instead of letting a sprint pass through a body.
  let dx = (sx * c.forward + cx * c.right) * d,
    dz = (sx * c.right - cx * c.forward) * d;
  for (const b of w.zombies) {
    if (!b.hp || Math.abs(b.y - p.y) > 0.8) continue;
    const gap = distance(b, p);
    if (gap >= 0.64 || !gap) continue;
    const nx = (p.x - b.x) / gap,
      nz = (p.z - b.z) / gap;
    const approach = Math.min(0, nx * dx + nz * dz);
    dx -= approach * nx;
    dz -= approach * nz;
  }
  if (p.y === armour.y) {
    if (Math.abs(p.z - armour.z) < 0.54 && Math.abs(p.x + dx - armour.x) < 0.87) dx = 0;
    if (Math.abs(p.x - armour.x) < 0.87 && Math.abs(p.z + dz - armour.z) < 0.54) dz = 0;
  }
  move(p, dx, dz, w.gate);
  if (flaming(w.time) && p.y === 0 && firePools.some((f) => distance(p, f) < 1.12))
    hurt(p, 12, p.yaw);
  if (c.use) interact(w, p);
  if (c.swap && !p.forge) equip(p, p.gun === 'pistol' ? p.primary : 'pistol');
  p.cooldown = decay(p.cooldown, dt);
  if (p.reload > 0) {
    p.reload = decay(p.reload, dt);
    if (!p.reload) {
      if (p.gun === 'pistol') p.pistol = clip(p);
      else {
        const n = Math.min(clip(p) - p.mag, p.reserve);
        p.reserve -= n;
        p.mag += n;
      }
    }
  } else if (
    (c.reload || (!ammo(p) && !p.cooldown)) &&
    ammo(p) < clip(p) &&
    (p.gun === 'pistol' || p.reserve > 0)
  ) {
    p.reload = guns[p.gun].reload;
  } else if (!p.cooldown) {
    if (c.fire && ammo(p)) fire(w, p, c.aim);
    else if (!ammo(p)) equip(p, 'pistol');
  }
}

function swarm(g: Game, dt: number) {
  const w = g.world,
    alive = w.players.filter((p) => p.hp > 0);
  let living = 0;
  for (const b of w.zombies) {
    if (!b.hp) {
      b.fall += dt * 1.25;
      g.heading.delete(b.id);
      continue;
    }
    living++;
    b.hit = decay(b.hit, dt);
    const p = alive.reduce((a, c) =>
      distance(c, b) + Math.abs(c.y - b.y) < distance(a, b) + Math.abs(a.y - b.y) ? c : a,
    );
    let h = g.heading.get(b.id);
    if (!h || h.until <= w.time || p.id !== b.target) {
      h = { ...chase(w.gate, b, p), until: w.time + 0.105 };
      g.heading.set(b.id, h);
    }
    b.target = p.id;
    b.yaw = Math.atan2(h.x, -h.z);
    const d = distance(b, p);
    const near =
      d < 1.32 &&
      Math.abs(b.y - p.y) < 1 &&
      clearPath(b.x, b.z, p.x, p.z, b.y + 0.95, p.y + 0.95, w.gate);
    if (near) {
      b.attack += dt;
      if (b.attack >= 0.72) {
        hurt(p, 28, Math.atan2(b.x - p.x, p.z - b.z));
        b.attack = -0.55;
      }
    } else b.attack = Math.min(0, b.attack + dt);
    const speed = (near && d < 0.92 ? 0 : b.speed) * (b.hit ? 0.34 : 1);
    let dx = h.x * speed,
      dz = h.z * speed;
    for (const other of w.zombies) {
      if (!other.hp || b === other || Math.abs(b.y - other.y) > 0.7) continue;
      const gap = distance(b, other);
      if (gap >= 0.68) continue;
      const push = ((0.68 - gap) * 5) / (gap || 1);
      dx += (b.x - other.x || 0.001) * push;
      dz += (b.z - other.z) * push;
    }
    move(b, dx * dt, dz * dt, w.gate);
  }
  w.zombies = w.zombies.filter((b) => b.fall < 1);
  g.spawn -= dt;
  if (w.remaining > living && living < 36 && g.spawn <= 0) {
    const start = Math.floor(random(g) * alleys.length);
    for (let i = 0; i < alleys.length; i++) {
      const [x, z] = alleys[(start + i) % alleys.length];
      if (alive.every((p) => distance(p, { x, z }) > 6)) {
        spawn(g, x, z);
        g.spawn = Math.max(0.22, 1.65 - 0.17 * w.round) / Math.sqrt(w.players.length);
        break;
      }
    }
  }
}

export function stepGame(g: Game, inputs: Input[], dt: number) {
  const w = g.world;
  if (w.over) return;
  w.time += dt;
  w.players.forEach((p, i) => control(w, p, inputs[i], dt));
  if (w.players.some((p) => p.hp)) swarm(g, dt);
  if (!w.players.some((p) => p.hp)) {
    w.over = true;
    return;
  }
  for (const p of w.players)
    if (!p.hp) {
      const helped = w.players.some(
        (q) =>
          q.hp &&
          Math.abs(p.y - q.y) < 1 &&
          distance(p, q) < 1.8 &&
          clearPath(p.x, p.z, q.x, q.z, p.y + 0.7, q.y + 0.7, w.gate),
      );
      p.revive = helped ? p.revive + dt : 0;
      if (p.revive >= 1.5) {
        p.hp = 55;
        p.hit = 1;
        p.revive = 0;
      }
    }
  if (!w.remaining) {
    if (!w.rest) w.rest = 7;
    else if ((w.rest = decay(w.rest, dt)) === 0) {
      w.round++;
      w.remaining = waveSize(w);
      g.spawn = 0;
      for (const p of w.players)
        p.reserve = Math.min(guns[p.primary].spare, p.reserve + guns[p.primary].size);
    }
  }
}
