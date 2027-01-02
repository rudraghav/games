import { expect, it } from 'vitest';
import { botPolicies } from './bot';
import { idle } from './model';
import { createGame, stepGame } from './engine';
import { isFrame } from './network-wire';

const partner = botPolicies['cinder-cross'];

it('protects a human teammate until the shared run ends, using public frames only', () => {
  const game = createGame(2, 82);
  const { world } = game;
  const human = idle(world.players[0].yaw);
  let bot = idle();
  let frames = 0;
  // One idle player, one bot. Normal spawn, ammunition, health and damage rules.
  for (let tick = 0; tick < 60 * 240 && !world.over; tick++) {
    if (tick % 6 === 0) {
      const view = structuredClone(world);
      if (!isFrame(view, 2)) throw new Error('Malformed public scene');
      bot = partner(view, 1);
      frames++;
    }
    stepGame(game, [human, bot], 1 / 60);
    if (bot.swap || bot.reload) bot = { ...bot, swap: false, reload: false };
  }
  expect(frames).toBeGreaterThan(10);
  expect(world.players[1].kills).toBeGreaterThan(0);
  expect(world.over).toBe(true);
  expect(world.players.every((p) => p.hp <= 0)).toBe(true);
});

it('walks around street cover to revive a fallen teammate', () => {
  const game = createGame(2, 13);
  const { world } = game;
  const [down, bot] = world.players;
  Object.assign(down, { x: -1, z: -2, hp: 0 });
  Object.assign(bot, { x: 4, z: -2 });
  world.zombies.length = 0;
  world.rest = 20;
  let input = idle();
  for (let tick = 0; tick < 60 * 10 && down.hp <= 0; tick++) {
    if (tick % 6 === 0) input = partner(structuredClone(world), 1);
    stepGame(game, [idle(), input], 1 / 60);
  }
  expect(down.hp).toBeGreaterThan(0);
  expect(bot.walk).toBeGreaterThan(6);
});
