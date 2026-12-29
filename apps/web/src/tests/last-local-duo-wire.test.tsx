import { expect, it } from 'vitest';
import { createDuo, stepDuo } from '@/games/last-local/duo-sim';
import {
  receiveDuo,
  projectDuo,
  idle,
  encodeInput,
  decodeInput,
  validInvite,
} from '@/games/last-local/duo-wire';
import { presentation } from '@/games/last-local/duo-client';
import { guns } from '@/games/last-local/weapons';
import { drop } from '@/games/last-local/sim-market';
import { spawn } from '@/games/last-local/sim-horde';
import { loadGun } from '@/games/last-local/sim-model';

const match = () => createDuo([guns[0], guns[7]], 1337, 'siege');
const dt = 1 / 60;
it('accepts exactly 12 unambiguous characters for a private invite', () => {
  expect(validInvite.test('ABCD23XYZ789')).toBe(true);
  for (const token of [
    'ABCD23XYO789',
    'ABCD23XYI789',
    'ABCD23XY0789',
    'ABCD23XY1789',
    'ABCD1234',
    'ABCDE2345ABCC',
  ])
    expect(validInvite.test(token)).toBe(false);
});
it('limits input to normalized controls and one-shot flags', () => {
  const i = {
    ...idle,
    ax: -1,
    ay: 0.7,
    mx: 1,
    my: -0.42,
    pressed: true,
    fire: true,
    assist: true,
    dash: true,
    swap: true,
    interact: true,
    reload: true,
    dashAngle: Math.PI,
  };
  expect(decodeInput(encodeInput(i))).toEqual({ ...i, dashAngle: 3.142 });
  for (const packet of [
    null,
    {},
    [0, 0, 0, 0, 0, null, { hp: 999 }],
    [0, 0, 0, 0, 128, null],
    [0, 0, 0, 0, -1, null],
    [0, 0, 0, 0, 1, 3143],
    [0, 0, 0, -1001, 0, null],
    [0, 0.1, 0, 0, 0, null],
    [0, 0, 1, 0, '1', 0],
    [null, 0, 0, 0, 1, null],
    [NaN, 0, 0, 0, 1, null],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1, Infinity],
  ])
    expect(decodeInput(packet)).toBeUndefined();
});
it('replicates only visible state and dropped magazines without hidden server fields', () => {
  const d = match(),
    s = d.s;
  const magazine = loadGun(guns[22]);
  magazine.ammo = 2;
  magazine.reserve = 0;
  drop(s, s.player, 'gun', magazine);
  const last = s.pickups.at(-1)!;
  s.gunBag[88888] = loadGun(guns[52]);
  Object.assign(s.player, { secret: 'hidden' });
  Object.assign(s.enemies[0], { secret: 'hidden' });
  Object.assign(s.pickups[0], { secret: 'hidden' });
  Object.assign(s.cues[0], { secret: 'hidden' });
  s.cues.push(
    { type: 'pickup', x: 1, y: 2, text: 'Ammo', owner: 1 },
    { type: 'hurt', x: 1, y: 2, text: '-9', owner: 1 },
    { type: 'shot', x: 1, y: 2, owner: 1 },
  );
  s.player.revive = 0.31;
  const encoded = JSON.stringify(projectDuo(s));
  for (const key of [
    'secret',
    'seed',
    'toSpawn',
    'untilSpawn',
    'gunBag',
    'portal',
    'nav',
    'nextId',
    'mark',
    'flank',
    'crowd',
    'special',
  ])
    expect(encoded).not.toContain('"' + key + '"');
  const host = receiveDuo(JSON.parse(encoded), 0);
  const mate = receiveDuo(JSON.parse(encoded), 1);
  expect(host.player.id).toBe(0);
  expect(mate.player.id).toBe(1);
  expect(host.team).toEqual([mate.player]);
  expect(mate.team).toEqual([host.player]);
  expect(mate.player.primary?.gun).toBe(guns[7]);
  expect(mate.siege).toBe(true);
  expect(host.player.revive).toBe(0.31);
  expect(mate.team![0].revive).toBe(0.31);
  expect(host.gunBag).toEqual({ [last.id]: magazine });
  expect(host.gunBag[last.id]).not.toBe(magazine);
  expect(host.cues.map((x) => x.type)).toEqual(['wave', 'shot']);
  expect(mate.cues.map((x) => x.type)).toEqual(['wave', 'pickup', 'hurt', 'shot']);
  expect(host.enemies.length).toEqual(s.enemies.length);
  for (const [i, mob] of host.enemies.entries()) {
    expect(mob.id).toBe(s.enemies[i].id);
    expect(mob.x).toBeCloseTo(s.enemies[i].x, 2);
    expect(mob.y).toBeCloseTo(s.enemies[i].y, 2);
    expect(mob.strain).toBe(s.enemies[i].strain);
  }
});
it('hides future burst projectiles and preserves the original shared ground gun on the server', () => {
  const d = match();
  d.s.player.primary = loadGun(guns.find((g) => g.effect === 'burst')!);
  stepDuo(d, [{ ...idle, fire: true, ax: 1 }, idle], dt);
  expect(d.s.shots.length).toBeGreaterThan(1);
  const copy = receiveDuo(projectDuo(d.s), 0);
  expect(copy.shots.length).toBe(d.s.shots.filter((x) => x.delay <= 0).length);
  expect(copy.shots.length).toBeLessThan(d.s.shots.length);
  const hp = d.s.player.hp;
  copy.player.hp = 0;
  copy.enemies.length = 0;
  copy.pickups.pop();
  expect(d.s.player.hp).toBe(hp);
  expect(d.s.enemies.length).toBeGreaterThan(0);
  expect(d.s.pickups.length).toBe(3);
});
it('replays each cue once, ignores late snapshots and interpolates the other seat', () => {
  const d = match(),
    view = presentation(0, projectDuo(d.s)),
    s = view.state;
  const gun = s.player.primary,
    start = s.team![0].x;
  const advance = () => view.update(s, dt);
  advance();
  expect(s.cues.map((c) => c.type)).toEqual(['wave']);
  advance();
  expect(s.cues).toHaveLength(0);
  stepDuo(
    d,
    [
      { ...idle, ax: -1, fire: true },
      { ...idle, mx: 1 },
    ],
    dt * 3,
  );
  const f = projectDuo(d.s);
  view.push(f);
  view.push(f);
  advance();
  expect(s.player.primary).toBe(gun);
  expect(s.cues.filter((c) => c.type === 'shot')).toHaveLength(1);
  expect(s.team![0].x).toBeGreaterThan(start);
  expect(s.team![0].x).toBeLessThan(d.players[1].x);
  view.push(f);
  advance();
  advance();
  expect(s.cues).toHaveLength(0);
  expect(s.team![0].x).toBeCloseTo(d.players[1].x);
  expect(view.visualLead()).toBeCloseTo(2 / 60);
  advance();
  expect(view.visualLead()).toBeCloseTo(2 / 60);
  expect(s.time).toBe(f.time);
  d.s.over = true;
  d.s.time += dt;
  d.players[0].hp = d.players[1].hp = 0;
  view.push(projectDuo(d.s, []));
  advance();
  expect(s.over).toBe(true);
  expect(s.player.hp + s.team![0].hp).toBe(0);
});
it('keeps a 160-enemy movement frame below 16 KiB and never alters the source state', () => {
  const d = match(),
    s = d.s;
  while (s.enemies.length < 160) spawn(s, 'walker', { x: 12, y: 13 });
  stepDuo(d, [idle, idle], dt);
  const before = JSON.stringify(s);
  const f = projectDuo(s, []);
  expect(f.enemies).toHaveLength(160);
  expect(new TextEncoder().encode(JSON.stringify(f)).byteLength).toBeLessThan(16384);
  expect(JSON.stringify(s)).toBe(before);
});
