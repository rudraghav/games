import { expect, it } from 'vitest';
import { armoryPanel, classes, rack } from '@/games/last-local/armory';
import { rangeSession } from '@/games/last-local/armory-range';
import { maps } from '@/games/last-local/maps';
import { guns, pistol } from '@/games/last-local/weapons';
import { buildNav } from '@/games/last-local/sim-geometry';
import { spawn } from '@/games/last-local/sim-horde';
import { held } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { advanceShots, shoot } from '@/games/last-local/sim-ballistics';

const fire = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  swap: false,
  interact: false,
  reload: false,
  fire: true,
};
const dt = 1 / 60;
const gun = (name: string) => guns.find((g) => g.name === name)!;
function lane(name: string, forged = false, boss = false) {
  const s = createArena(maps[0], gun(name), 20, false, false);
  s.nav = buildNav([]);
  s.wave = 1;
  s.player.x = s.player.y = 10;
  held(s).upgraded = forged;
  spawn(s, boss ? 'boss' : 'brute', { x: 12, y: 10 });
  shoot(s, fire, dt, false);
  return s;
}

it('keeps sixteen individually selectable families and unique unordered forge pairs', () => {
  const panel = armoryPanel(0, '');
  expect(Object.keys(classes)).toHaveLength(16);
  for (const [family, [label]] of Object.entries(classes)) {
    expect(rack(family)).toHaveLength(5);
    expect(panel).toContain('<option value="' + family + '">' + label + '</option>');
  }
  expect(new Set(guns.map((g) => [g.effect, g.evoEffect].sort().join('/'))).size).toBe(80);
  expect(new Set(guns.flatMap((g) => [g.name, g.evo])).size).toBe(160);
});
it('lets only the backup pistol run on unlimited reserves', () => {
  for (const i of rack('Pistol')) {
    const s = lane(guns[i].name);
    expect(held(s).reserve).toBeGreaterThan(0);
    held(s).reserve = 0;
    held(s).ammo = 1;
    s.player.cooldown = 0;
    shoot(s, fire, dt, false);
    expect(held(s).gun).toBe(pistol);
  }
});
it.each(['Prism', 'Ultraviolet', 'Sunburn', 'Redline'])(
  'registers a point-blank %s hit on the first step but respects a thin wall',
  (name) => {
    for (const wall of [false, true]) {
      const s = lane(name);
      const target = s.enemies[0];
      if (wall) s.nav = buildNav([{ x: 10.5, y: 10, w: 0.08, h: 3 }]);
      advanceShots(s, dt);
      expect(target.hp < target.maxHp).toBe(!wall);
    }
  },
);
it('limits finishing shots to weakened non-boss targets and unblocked hits', () => {
  for (const boss of [false, true])
    for (const guard of [false, true]) {
      const s = lane('Ultraviolet', true, boss);
      const t = s.enemies[0];
      t.maxHp = 1000;
      t.hp = 250;
      if (guard) {
        t.windup = 1;
        t.elite = 'guard';
        t.angle = Math.PI;
      }
      advanceShots(s, dt);
      expect(t.hp === 0).toBe(!boss && !guard);
    }
});
it('releases one bounded six-shard ring without striking its source twice', () => {
  const s = lane('Event Horizon', true);
  const t = s.enemies[0];
  while (!s.run.hits && s.shots.length) advanceShots(s, dt);
  expect(s.shots).toHaveLength(6);
  expect(
    s.shots.every((b) => b.hitId === t.id && b.extra === 'plain' && b.effect === 'plain'),
  ).toBe(true);
  for (let i = 0; i < 30; i++) advanceShots(s, dt);
  expect(s.shots).toHaveLength(0);
  expect(s.run.hits).toBe(1);
});
it('keeps a dry run isolated for every gun and both forms', () => {
  for (const g of guns)
    for (const upgraded of [true, false]) {
      const { tick, s } = rangeSession(maps[0], g, false, upgraded);
      for (let i = 0; i < 126; i++) tick();
      expect(s.run.volleys, g.name).toBeGreaterThan(0);
      expect(s.run.hits, g.name).toBeGreaterThan(0);
      expect(s.shots.every((b) => Number.isFinite(b.x + b.y + b.damage))).toBe(true);
      expect(s.player.scrap).toBe(0);
      expect(s.kills).toBe(0);
    }
});
