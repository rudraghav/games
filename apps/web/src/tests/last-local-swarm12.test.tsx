import { expect, it } from 'vitest';
import { classicMaps } from '@/games/last-local/classic-maps';
import { arcadeMaps, grass, maps } from '@/games/last-local/maps';
import { createArena, step } from '@/games/last-local/simulation';
import { advanceShots, shoot } from '@/games/last-local/sim-ballistics';
import { harvest, horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { inside } from '@/games/last-local/sim-geometry';
import { guns } from '@/games/last-local/weapons';

const dt = 1 / 60;
const idle = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  reload: false,
  interact: false,
};

function single() {
  const s = createArena(grass, guns[0], 224, true, true);
  s.wave = 5;
  s.remaining = 2;
  spawn(s, 'walker', { x: s.player.x - 4, y: s.player.y });
  return { s, e: s.enemies[0] };
}

it.each([1, 3, 4, 7, 8, 15])(
  'queues excess Siege attackers in round %i, then reuses slots',
  (round) => {
    const s = createArena(grass, guns[0], 224, true, true);
    s.wave = round - 1;
    startWave(s);
    const count = s.remaining;
    const cap = Math.min(160, 125 + 7 * Math.max(0, round - 3));
    for (let i = 0; i < 16; i++) {
      s.untilSpawn = 0;
      horde(s, dt);
      expect(s.enemies.length).toBeLessThanOrEqual(cap);
    }
    expect(s.enemies).toHaveLength(cap);
    expect(s.toSpawn).toBe(count - cap);
    const grid = s.crowd!.next;
    for (const e of s.enemies.slice(0, 8)) e.hp = 0;
    harvest(s);
    // Occupied edge slots defer arrivals until a later beat.
    for (let i = 0; i < 8 && s.enemies.length < cap; i++) {
      s.untilSpawn = 0;
      horde(s, dt);
    }
    expect(s.enemies).toHaveLength(cap);
    expect(s.crowd!.next).toBe(grid);
    expect(s.kills + s.enemies.length + s.toSpawn).toBe(count);
  },
);

it.each(arcadeMaps.filter((m) => m.overhead))(
  '$name supports all strains and both flanks',
  (map) => {
    const s = createArena(map, guns[0], 224, true, true);
    s.wave = 7;
    startWave(s);
    const strains = new Set(s.enemies.map((e) => e.strain));
    expect(strains).toEqual(new Set([undefined, 'crawler', 'sprinter', 'armored']));
    expect(s.enemies.filter((e) => e.elite).every((e) => !e.strain)).toBe(true);
    expect(s.enemies.some((e) => e.flank === 1)).toBe(true);
    expect(s.enemies.some((e) => e.flank === -1)).toBe(true);
    // Let all timers run, including damage and deaths caused by the map itself.
    s.player.invulnerable = 20;
    for (let i = 0; i < 900 && s.enemies.length < 160; i++) step(s, idle, dt);
    expect(s.enemies).toHaveLength(160);
    expect(s.enemies.length + s.toSpawn).toBe(s.remaining);
    expect(
      s.enemies.every(
        (e) => Number.isFinite(e.x + e.y) && !s.nav.walls.some((w) => inside(e, w, 0.4199)),
      ),
    ).toBe(true);
  },
);

it('leaves the original maps and Swarm pace at 125', () => {
  for (const [map, siege] of [
    [grass, false],
    [maps[0], true],
  ] as const) {
    const s = createArena(map, guns[0], 224, true, siege);
    s.wave = 7;
    startWave(s);
    for (let i = 0; i < 12; i++) {
      s.untilSpawn = 0;
      horde(s, dt);
    }
    expect(s.enemies).toHaveLength(125);
    if (!map.overhead) expect(s.enemies.every((e) => !e.flank && !e.strain)).toBe(true);
  }
});

it('warns on a fixed heading, then overshoots a sidestepping player', () => {
  const { s, e } = single();
  const x = e.x,
    y = e.y;
  e.strain = 'sprinter';
  e.special = 0;
  horde(s, dt);
  expect(e.windup).toBeCloseTo(0.52);
  s.player.y += 2;
  for (let i = 0; i < 32; i++) horde(s, dt);
  expect(e.charge).toBeCloseTo(0.45);
  expect(e.x).toBe(x);
  for (let i = 0; i < 27; i++) horde(s, dt);
  expect(e.x).toBeCloseTo(x + 4.5);
  expect(e.y).toBeCloseTo(y);
  expect(s.shots).toHaveLength(0);
  expect(s.player.hp).toBe(100);
});

it('interrupts a windup when frozen', () => {
  const { s, e } = single();
  Object.assign(e, { strain: 'sprinter', windup: 0.01, frozen: 1, special: 0 });
  horde(s, dt);
  expect(e.windup).toBe(0);
  expect(e.charge).toBe(0);
});

it('staggers crawler movement and folds the flank back in at close range', () => {
  const { s, e } = single();
  e.strain = 'crawler';
  s.time = (2.5 * Math.PI - e.id) / 7.4;
  horde(s, dt);
  const fast = e.vx;
  s.time += Math.PI / 7.4;
  horde(s, dt);
  expect(e.vx).toBeGreaterThan(0);
  expect(fast).toBeGreaterThan(e.vx * 4);
  e.strain = undefined;
  e.flank = -1;
  horde(s, dt);
  expect(e.vy).toBeLessThan(0);
  Object.assign(e, { x: s.player.x - 2, y: s.player.y });
  horde(s, dt);
  expect(e.vy).toBeCloseTo(0);
});

it('bypasses a plate with side, rear and piercing shots, then carries excess damage through the break', () => {
  const { s, e } = single();
  Object.assign(e, { strain: 'armored', plate: 24, hp: 100 });
  function shot(dx: number, dy: number, pierce = false) {
    s.shots.push({
      x: e.x + dx,
      y: e.y + dy,
      vx: -40 * dx,
      vy: -40 * dy,
      damage: 20,
      range: 5,
      effect: pierce ? 'pierce' : 'plain',
      extra: 'plain',
      bounce: false,
      hitId: -1,
      color: '#fff',
      hostile: false,
      delay: 0,
    });
    advanceShots(s, dt);
  }
  shot(0, 1);
  shot(-1, 0);
  shot(1, 0, true);
  expect(e.plate).toBe(24);
  expect(e.hp).toBe(40);
  shot(1, 0);
  expect(e.hp).toBe(36);
  expect(e.plate).toBe(8);
  shot(1, 0);
  expect(e.hp).toBe(24);
  expect(e.plate).toBe(0);
  shot(1, 0);
  expect(e.hp).toBe(4);
});

it('times recoil on successful triggers and remembers the killing shot after harvest', () => {
  const { s, e } = single();
  Object.assign(e, { x: s.player.x + 1.7, hp: 1, strain: 'sprinter' });
  s.time = 5;
  const input = { ...idle, fire: true };
  shoot(s, input, dt, false);
  const angle = Math.atan2(s.shots[0].vy, s.shots[0].vx);
  s.time += dt;
  shoot(s, input, dt, false);
  expect(s.player.lastShotAt).toBe(5);
  for (let i = 0; i < 8; i++) advanceShots(s, dt);
  harvest(s);
  expect(s.enemies).toHaveLength(0);
  const fallen = s.cues.find((c) => c.type === 'kill')?.fallen;
  expect(fallen).toMatchObject({
    angle: e.angle,
    radius: e.radius,
    kind: e.kind,
    id: e.id,
    strain: 'sprinter',
    impactAngle: angle,
  });
  e.angle = 3;
  expect(fallen!.angle).toBe(0);
});

// Start one frame before activation to test the warning-to-impact edge.
// Use both zones so a misplaced second pulse or obstructed tile can't slip by.
it.each(classicMaps)('$name applies its active zones to the advertised targets', (map) => {
  expect(map.hazards).toHaveLength(2);
  for (const h of map.hazards) {
    const s = createArena(map, guns[0], 224, true, true);
    s.wave = s.remaining = 1;
    s.time = h.offset - dt * 1.5;
    expect(s.nav.walls.some((w) => inside(h, w, 0.42))).toBe(false);
    Object.assign(s.player, { x: h.x, y: h.y, hp: 60 });
    if (map.id !== 'ward') spawn(s, 'walker', { x: h.x + 1.4, y: h.y });
    const e = s.enemies[0];
    if (map.id === 'hollow') Object.assign(e, { strain: 'sprinter', windup: 0.35 });
    step(s, idle, dt);
    expect(s.player.hp).toBe(60);
    if (e) expect(e.hp).toBe(e.maxHp);
    step(s, idle, dt);
    expect(s.cues.some((c) => c.text === map.eventName)).toBe(true);
    if (map.id === 'ward') {
      expect(s.player.hp).toBeCloseTo(60 + 15 * dt);
    } else if (map.id === 'base') {
      expect(s.player.hp).toBe(43);
      expect(s.kills).toBe(1);
      expect(s.enemies).toHaveLength(0);
    } else if (map.id === 'farm') {
      expect(s.player.hp).toBe(54);
      expect(e.burn).toBeGreaterThan(0);
      step(s, idle, dt);
      expect(e.hp).toBeLessThan(e.maxHp);
    } else {
      expect(map.id).toBe('hollow');
      expect(s.player.hp).toBe(60);
      expect(e.windup).toBe(0);
      expect(Math.hypot(e.vx, e.vy)).toBeCloseTo(e.speed * 0.44);
    }
  }
});
