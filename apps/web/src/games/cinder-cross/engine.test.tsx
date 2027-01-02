import { it, expect } from 'vitest';
import { createGame, firePools, stepGame, type Game } from './engine';
import { idle, type Input } from './model';
import { offer } from './loadout';

function advance(game: Game, frames = 1, buttons: Partial<Input> = {}) {
  const inputs = game.world.players.map((p) => ({ ...idle(p.yaw, p.pitch), ...buttons }));
  for (let i = 0; i < frames; i++) stepGame(game, inputs, 1 / 60);
}
function emptyStreet() {
  const g = createGame();
  g.spawn = 120;
  g.world.zombies.length = 0;
  return g;
}

it('targets the visible head first and spends a round on a blocked shot', () => {
  const g = createGame(),
    w = g.world,
    p = w.players[0];
  advance(g, 1, { fire: true, pitch: 0 });
  expect([p.kills, p.cash, p.mag, p.head, w.remaining]).toEqual([1, 25, 23, true, 7]);
  advance(g, 1, { reload: true });
  expect(p.reload).toBeGreaterThan(1);
  advance(g, 105);
  expect([p.mag, p.reserve]).toEqual([24, 143]);
  w.zombies.splice(1);
  Object.assign(w.zombies[0], { x: 2, z: -8 });
  advance(g, 1, { yaw: 0, fire: true, pitch: 0 });
  expect([p.mag, p.kills, p.hitmark]).toEqual([23, 1, 0]);
});

it('makes the forge hold the primary through six seconds of pistol-only play', () => {
  const g = emptyStreet(),
    w = g.world,
    p = w.players[0];
  Object.assign(p, { x: -1.35, z: -2, cash: 199 });
  w.time = 8;
  advance(g, 1, { use: true });
  expect(p.gun).toBe('rifle');
  p.cash++;
  advance(g, 1, { use: true });
  expect(p.cash).toBe(0);
  expect(p.forge).toBe(6);
  p.x = -3.5;
  advance(g, 359, { swap: true });
  expect(p.gun).toBe('pistol');
  expect(p.forge).toBeGreaterThan(0);
  advance(g, 5, { use: true });
  expect(p.forge).toBe(-1);
  expect(p.upgraded).toBe(false);
  p.x = -1.4;
  advance(g, 1, { use: true });
  expect([p.upgraded, p.gun, p.mag, p.forge]).toEqual([true, 'rifle', 36, 0]);
  expect(offer(w, p)).toBeUndefined();
});

it('opens a shared route while purchases remain personal and height matters', () => {
  const g = createGame(2),
    w = g.world,
    [p, friend] = w.players;
  Object.assign(p, { x: -16, z: 6.5, cash: 290 });
  advance(g, 1, { use: true });
  expect(w.gate).toBe(true);
  Object.assign(p, { x: -10, z: -8, y: 0 });
  expect(offer(w, p)).toBeUndefined();
  p.y = 3.6;
  advance(g, 1, { use: true });
  expect(p.hp).toBe(150);
  expect(friend.perk).toBe(false);
  Object.assign(p, { x: 16, z: -4, y: 0 });
  advance(g, 1, { use: true });
  expect(p.primary).toBe('shotgun');
  expect(friend.primary).toBe('rifle');
  Object.assign(p, { x: -13.5, z: 2.5, reserve: 1 });
  advance(g, 1, { use: true });
  expect([p.reserve, p.cash]).toEqual([56, 0]);
});

it('uses the same fuel cycle for damage and a safe crossing', () => {
  const g = emptyStreet(),
    p = g.world.players[0];
  Object.assign(p, firePools[0]);
  advance(g);
  expect(p.hp).toBe(88);
  g.world.time = 8;
  advance(g, 60);
  expect(p.hp).toBe(88);
  advance(g, 200);
  expect(p.hp).toBeLessThan(88);
});

it('lets a player clear the opening wave with standard weapons and starts a larger one', () => {
  const g = createGame(1, 4),
    w = g.world,
    p = w.players[0];
  for (let tick = 0; tick < 60 * 52 && w.round === 1 && !w.over; tick++) {
    const b = w.zombies
      .filter((b) => b.hp)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!b) advance(g);
    else advance(g, 1, { yaw: Math.atan2(b.x - p.x, p.z - b.z), pitch: 0, fire: true });
  }
  expect(w.over).toBe(false);
  expect([p.kills, w.round, w.remaining]).toEqual([8, 2, 11]);
  advance(g, 60 * 50);
  expect(w.over).toBe(true);
  const frozen = w.time;
  advance(g, 30, { fire: true });
  expect(w.time).toBe(frozen);
});
