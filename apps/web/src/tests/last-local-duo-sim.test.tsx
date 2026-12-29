import { expect, it } from 'vitest';
import { botInput, createDuo, leaveDuo, partnerBot, stepDuo } from '@/games/last-local/duo-sim';
import { projectDuo } from '@/games/last-local/duo-wire';
import { rescueNotice } from '@/games/last-local/run';
import { distance, roaming } from '@/games/last-local/sim-geometry';
import { spawn } from '@/games/last-local/sim-horde';
import { drop } from '@/games/last-local/sim-market';
import { heldInput } from '@/games/last-local/simulation';
import { decision } from '@/games/last-local/survival';
import { guns } from '@/games/last-local/weapons';
import type { Input } from '@/games/last-local/types';

const idle: Input = {
  mx: 0,
  my: 0,
  ax: 0,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
const shoot = { ...idle, ax: 1, fire: true };
const dt = 1 / 60;
function quiet() {
  const duo = createDuo([guns[0], guns[1]], 32, 'classic');
  duo.s.enemies.length = 0;
  duo.s.pickups.length = 0;
  duo.s.toSpawn = 0;
  return duo;
}

it.each(['classic', 'swarm', 'siege'] as const)(
  'keeps a single %s clock, enemy budget and independent loadouts',
  (pace) => {
    const d = createDuo([guns[0], guns[1]], 42, pace);
    const {
      s,
      players: [a, b],
    } = d;
    expect(s.map.id).toBe('field');
    expect(s.run.mods).toEqual([]);
    expect(s.supplyCache).toBeUndefined();
    expect(s.enemies.every((e) => distance(e, a) >= 6 && distance(e, b) >= 6)).toBe(true);
    const ttl = s.pickups[0].ttl;
    const initial = s.remaining;
    const first = s.enemies[0],
      delay = first.special;
    expect([a.id, b.id]).toEqual([0, 1]);
    expect(a.backup).not.toBe(b.backup);
    stepDuo(
      d,
      [
        { ...shoot, my: 1 },
        { ...shoot, my: -1, ax: -1 },
      ],
      dt,
    );
    expect(s.player).toBe(a);
    expect(s.team).toEqual([b]);
    expect(a.y - b.y).toBeCloseTo(11.6 * dt);
    expect(s.time).toBeCloseTo(dt);
    expect(a.primary!.ammo).toBe(guns[0].mag - 1);
    expect(b.primary!.ammo).toBe(guns[1].mag - 1);
    expect(s.pickups[0].ttl).toBeCloseTo(ttl - dt);
    expect(first.special).toBeCloseTo(delay - dt);
    expect(s.cues.filter((c) => c.type === 'shot').map((c) => c.owner)).toEqual([0, 1]);
    expect(s.remaining).toBe(initial);
    expect(s.shots.filter((c) => c.owner === 1)).toHaveLength(3);
    stepDuo(
      d,
      [
        { ...idle, swap: true },
        { ...idle, reload: true },
      ],
      0.25,
    );
    expect(a.sidearm).toBe(true);
    expect(b.sidearm).toBe(false);
    expect(b.reload).toBeGreaterThan(0);
    expect(b.reloadTried).toBe(false);
    expect(s.cues.find((c) => c.type === 'reload')?.owner).toBe(1);
    expect(s.pickups.every((p) => p.kind === 'ammo' || p.kind === 'gun')).toBe(true);
  },
);

it('never transfers a just-dropped weapon to the losing claimant, nor duplicates a refill', () => {
  const d = quiet(),
    {
      s,
      players: [a, b],
    } = d;
  b.x = a.x + 0.95;
  const original = a.primary,
    other = b.primary;
  drop(s, a, 'gun');
  const ground = s.pickups[0].gun;
  const take = { ...idle, interact: true };
  stepDuo(d, [take, take], dt);
  expect(a.primary?.gun).toBe(ground);
  expect(b.primary).toBe(other);
  expect(s.pickups).toHaveLength(1);
  expect(s.gunBag[s.pickups[0].id]).toBe(original);
  stepDuo(d, [idle, take], dt);
  expect(b.primary).toBe(original);
  expect(s.cues.filter((c) => c.type === 'pickup').map((c) => c.owner)).toEqual([1]);
  a.primary!.reserve = b.primary!.reserve = 0;
  drop(s, b, 'ammo');
  stepDuo(d, [idle, idle], dt);
  expect(a.primary!.reserve).toBeGreaterThan(0);
  expect(b.primary!.reserve).toBe(0);
  expect(s.pickups.every((p) => p.kind !== 'ammo')).toBe(true);
});

it('retains the shooter for burst origins and draining shots and disallows healing a downed shooter', () => {
  const d = quiet(),
    b = d.players[1];
  b.y += 5;
  stepDuo(d, [idle, shoot], 0.14);
  expect(d.s.shots).toHaveLength(3);
  expect(d.s.shots.every((e) => e.owner === 1 && Math.abs(e.y - b.y) < 0.3)).toBe(true);
  for (const downed of [false, true]) {
    const drain = guns.find((g) => g.effect === 'drain')!;
    const team = createDuo([guns[0], drain], 9, 'classic');
    const {
      s,
      players: [p, q],
    } = team;
    p.hp = 48;
    q.hp = 55;
    q.x = p.x + 6;
    s.enemies.length = 0;
    spawn(s, 'brute', { x: q.x + 3, y: q.y });
    stepDuo(team, [idle, shoot], dt);
    if (downed) q.hp = 0;
    stepDuo(team, [idle, idle], 0.2);
    expect(s.run.hits).toBeGreaterThan(0);
    expect(p.hp).toBe(48);
    if (downed) expect(q.hp).toBe(0);
    else expect(q.hp).toBeGreaterThan(55);
  }
});

it('targets either seat, ignores the downed operator and ends only on a team wipe', () => {
  const d = quiet(),
    {
      s,
      players: [a, b],
    } = d;
  a.x = 4;
  b.x = 14;
  b.hp = 1;
  spawn(s, 'walker', { x: b.x - 0.3, y: b.y });
  stepDuo(d, [idle, idle], dt);
  expect(s.cues.find((c) => c.type === 'hurt')?.owner).toBe(1);
  expect(b.hp).toBe(0);
  expect(s.over).toBe(false);
  const x = s.enemies[0].x;
  stepDuo(d, [idle, { ...shoot, mx: 1, dash: true }], 0.1);
  expect(s.enemies[0].x).toBeLessThan(x);
  expect(b.x).toBe(14);
  expect(b.primary!.ammo).toBe(guns[1].mag);
  a.hp = 1;
  spawn(s, 'walker', a);
  stepDuo(d, [idle, idle], dt);
  expect(s.over).toBe(true);
  expect(s.cues.filter((c) => c.type === 'over')).toHaveLength(1);
  const end = s.time;
  stepDuo(d, [shoot, shoot], dt);
  expect(s.time).toBe(end);
  expect(s.cues).toHaveLength(0);
});

it.each([0, 1])(
  'requires an uninterrupted rescue of seat %d and restores a temporary shield',
  (seat) => {
    const d = quiet(),
      injured = d.players[seat],
      rescuer = d.players[1 - seat];
    injured.hp = 0;
    injured.x = rescuer.x + 1;
    for (let i = 0; i < 45; i++) stepDuo(d, [idle, idle], dt);
    expect(injured.revive).toBeCloseTo(0.5);
    rescuer.x -= 1;
    stepDuo(d, [idle, idle], dt);
    expect(injured.revive).toBe(0);
    rescuer.x += 1;
    for (let i = 0; i < 89; i++) stepDuo(d, [idle, idle], dt);
    expect(injured.hp).toBe(0);
    stepDuo(d, [idle, idle], dt);
    expect(d.s.cues.find((c) => c.type === 'message')?.owner).toBeUndefined();
    expect(injured.hp).toBe(45);
    expect(injured.invulnerable).toBe(2);
    expect(injured.revive).toBe(0);
    spawn(d.s, 'walker', injured);
    stepDuo(d, [idle, idle], dt);
    expect(injured.hp).toBe(45);
  },
);

it('allows the second operator to finish a wave alone and protects both spawn points', () => {
  const d = quiet(),
    {
      s,
      players: [a, b],
    } = d;
  a.hp = 0;
  a.x = 0.5;
  b.x = 38;
  b.y = 29;
  spawn(s, 'walker', { x: b.x - 1, y: b.y });
  s.remaining = 1;
  s.enemies[0].hp = 1;
  stepDuo(d, [idle, { ...shoot, ax: -1 }], 0.1);
  expect(s.kills).toBe(1);
  expect(s.intermission).toBeGreaterThan(0);
  expect(s.cues.find((c) => c.text === 'Round 1 clear')).toMatchObject({ type: 'message' });
  expect(s.cues.find((c) => c.text === 'Round 1 clear')?.owner).toBeUndefined();
  expect(decision(s)).toBeUndefined();
  for (let i = 0; i < 110 && s.wave === 1; i++) stepDuo(d, [idle, idle], dt);
  expect(s.wave).toBe(2);
  expect(s.enemies.every((e) => distance(a, e) > 6 && distance(b, e) > 6)).toBe(true);
  for (let i = 0; i < 20; i++) {
    s.enemies.length = 0;
    s.untilSpawn = 0;
    s.toSpawn = 5;
    stepDuo(d, [idle, idle], dt);
    expect(s.enemies.every((e) => distance(a, e) > 7.8 && distance(b, e) > 7.8)).toBe(true);
  }
});

it('has the bot return to a fallen partner and fire while reviving without reading hidden state', () => {
  const d = quiet(),
    {
      s,
      players: [human, bot],
    } = d;
  human.hp = 0;
  bot.x = human.x + 9;
  spawn(s, 'walker', { x: bot.x + 4, y: bot.y });
  const visible = {
    player: bot,
    team: [human],
    enemies: s.enemies,
    pickups: s.pickups,
    over: false,
  };
  const projection = new Proxy(visible, {
    get(t, key) {
      if (!(key in t)) throw Error('private field ' + String(key));
      return Reflect.get(t, key);
    },
  });
  let held = idle;
  for (let i = 0; i < 240 && !human.hp; i++) {
    if (i % 6 === 0) held = botInput(projection);
    stepDuo(d, [idle, held], dt);
    held = heldInput(held);
  }
  expect(human.hp).toBe(45);
  expect(s.run.volleys).toBeGreaterThan(0);
  expect(s.over).toBe(false);
});

it('completes a normal one-human bot match through a team wipe', () => {
  const d = createDuo([guns[0], guns[0]], 224, 'siege');
  const {
    s,
    players: [human, bot],
  } = d;
  let held = idle;
  for (let i = 0; i < 10800 && !s.over; i++) {
    if (i % 6 === 0) held = partnerBot(d);
    stepDuo(d, [i < 240 ? shoot : idle, held], dt);
    held = heldInput(held);
  }
  expect(s.over).toBe(true);
  expect(s.kills).toBeGreaterThan(0);
  expect(s.remaining + s.kills).toBeGreaterThanOrEqual(144);
  expect(human.hp + bot.hp).toBe(0);
});

const four = () => createDuo([guns[0], guns[7], guns[12], guns[20]], 5, 'swarm');
function calm() {
  const duo = four();
  duo.s.enemies.length = duo.s.pickups.length = 0;
  duo.s.toSpawn = 0;
  return duo;
}

it('gives four players their own seat, gun and starting place, clear of the first wave', () => {
  const { s, players } = four();
  expect(players.map((p) => p.id)).toEqual([0, 1, 2, 3]);
  expect(players.map((p) => p.primary!.gun)).toEqual([guns[0], guns[7], guns[12], guns[20]]);
  for (const p of players) {
    expect(players.every((q) => p === q || distance(p, q) > 1)).toBe(true);
    expect(s.enemies.every((e) => distance(e, p) >= 6)).toBe(true);
  }
  expect(s.player).toBe(players[0]);
  expect(s.team).toEqual(players.slice(1));
});

it('steers, fires and ages the floor once for a full team', () => {
  const d = calm();
  drop(d.s, { x: 2, y: 2 }, 'gun');
  const { ttl } = d.s.pickups[0];
  const from = d.players.map((p) => p.y);
  stepDuo(d, [shoot, { ...shoot, my: 1 }, idle, { ...idle, my: -1 }], dt);
  expect(d.s.pickups[0].ttl).toBeCloseTo(ttl - dt);
  expect(d.players.map((p, i) => Math.sign(p.y - from[i]))).toEqual([0, 1, 0, -1]);
  expect(new Set(d.s.cues.filter((c) => c.type === 'shot').map((c) => c.owner))).toEqual(
    new Set([0, 1]),
  );
  expect(d.s.player).toBe(d.players[0]);
});

it('lets anyone help anyone, two at a time, and ends only when all four are down', () => {
  const d = calm();
  const [a, b, c, e] = d.players;
  b.hp = c.hp = 0;
  Object.assign(b, { x: 10, y: 10 });
  Object.assign(e, { x: 11, y: 10 });
  Object.assign(c, { x: 11, y: 11 });
  Object.assign(a, { x: 30, y: 20 });
  for (let i = 0; i < 45; i++) stepDuo(d, [idle, idle, idle, idle], dt);
  expect(b.revive).toBeCloseTo(0.5);
  expect(c.revive).toBeCloseTo(0.5);
  expect(rescueNotice({ player: e, team: [a, b, c] })).toBe('Reviving · 50%');
  expect(rescueNotice({ player: a, team: [b, c, e] })).toBe('2 teammates down · Stay close for 1.5s');
  expect(rescueNotice({ player: b, team: [a, c, e] })).toBe('Being revived · 50%');
  for (let i = 0; i < 45; i++) stepDuo(d, [idle, idle, idle, idle], dt);
  expect([b.hp, c.hp]).toEqual([45, 45]);
  for (const p of d.players.slice(0, 3)) p.hp = 0;
  Object.assign(e, { x: 1, y: 1 });
  stepDuo(d, [idle, idle, idle, idle], dt);
  expect(d.s.over).toBe(false);
  e.hp = 0;
  stepDuo(d, [idle, idle, idle, idle], dt);
  expect(d.s.over).toBe(true);
});

it('chases whoever is nearest and standing', () => {
  const d = calm();
  const [a, b, c, e] = d.players;
  [a, b, c, e].forEach((p, i) => Object.assign(p, { x: 5 + i * 10, y: 15 }));
  spawn(d.s, 'walker', { x: 23, y: 15 });
  const all = [idle, idle, idle, idle];
  const x = () => d.s.enemies[0].x;
  let before = x();
  stepDuo(d, all, 0.1);
  expect(x()).toBeGreaterThan(before);
  c.hp = 0;
  before = x();
  stepDuo(d, all, 0.1);
  expect(x()).toBeLessThan(before);
});

it('plays on when someone leaves, keeps every other seat, and ends when nobody is left', () => {
  const d = calm();
  const [a, b, c, e] = d.players;
  const inputs = [idle, idle, { ...idle, mx: 1 }, idle];
  leaveDuo(d, 1);
  leaveDuo(d, 1);
  expect(d.players).toEqual([a, c, e]);
  expect(d.s.team).toEqual([c, e]);
  const { x } = c;
  stepDuo(d, inputs, dt);
  expect(c.x).toBeGreaterThan(x);
  expect(b.y).toBe(d.players[0].y);
  expect(projectDuo(d.s).players.map((p) => p.id)).toEqual([0, 2, 3]);
  // A downed player cannot be helped by someone who has gone.
  leaveDuo(d, 3);
  leaveDuo(d, 2);
  expect(d.s.team).toEqual([]);
  expect(roaming(d.s)).toBe(false);
  stepDuo(d, inputs, dt);
  expect(d.s.over).toBe(false);
  leaveDuo(d, 0);
  expect(d.s.over).toBe(true);
});
