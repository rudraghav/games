import { describe, expect, it } from 'vitest';
import { createState, phase, prompt, step } from '@/games/last-local/simulation';
import { maps } from '@/games/last-local/maps';
import { guns, pistol } from '@/games/last-local/weapons';
import { gunArt } from '@/games/last-local/weapon-art';
import type { Effect, Hazard, Input } from '@/games/last-local/types';
import {
  buildNav,
  clear,
  distance,
  inside,
  move,
  pointNav,
  steer,
} from '@/games/last-local/sim-geometry';
import { environment, horde, spawn } from '@/games/last-local/sim-horde';
import { drop } from '@/games/last-local/sim-market';
import { held } from '@/games/last-local/sim-model';

const dt = 1 / 60;
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 0,
  ay: 0,
  fire: false,
  swap: false,
  reload: false,
  interact: false,
};
const use = { ...idle, interact: true };
const fire = { ...idle, ax: 1, fire: true };

function firingRange(gun = guns[0]) {
  const s = createState(maps[0], gun, 321);
  s.enemies = [];
  s.pickups = [];
  s.nav = buildNav([]);
  s.toSpawn = 0;
  s.remaining = 1;
  Object.assign(s.player, { x: 10, y: 10 });
  spawn(s, 'brute', { x: 12, y: 10 });
  return s;
}

describe('Last Local practice', () => {
  it('has 28 distinct layouts and recognisable guns for every base and forged form', () => {
    expect(maps.length).toBeGreaterThanOrEqual(28);
    expect(new Set(maps.map((a) => a.id)).size).toBe(maps.length);
    expect(new Set(maps.map((a) => JSON.stringify(a.blocks))).size).toBe(maps.length);
    expect(new Set(maps.map((a) => a.eventName)).size).toBe(maps.length);
    expect(guns.length).toBeGreaterThan(50);
    expect(new Set(guns.map((g) => g.id)).size).toBe(guns.length);
    expect(new Set(guns.map((g) => g.evo)).size).toBe(guns.length);
    expect(new Set(guns.flatMap((g) => [gunArt(g), gunArt(g, true)])).size).toBe(guns.length * 2);
  });

  describe.each(maps)('$name', (map) => {
    it('connects every entrance, starting point, press and shop before and after opening the gate', () => {
      const checkpoints = [...map.portals, map.spawn, map.press, map.shop];
      for (const walls of [[...map.blocks, map.gate], map.blocks]) {
        const nav = buildNav(walls);
        for (const target of checkpoints) {
          expect(walls.some((w) => inside(target, w, 0.42))).toBe(false);
          pointNav(nav, target);
          for (const start of checkpoints) {
            const p = { ...start };
            for (let i = 0; i < 1400 && distance(p, target) > 0.8; i++) {
              const targetCorner = steer(nav, p, target);
              const a = Math.atan2(targetCorner.y - p.y, targetCorner.x - p.x);
              move(p, Math.cos(a) * 0.048, Math.sin(a) * 0.048, walls);
            }
            expect(distance(p, target), JSON.stringify({ start, target, p })).toBeLessThanOrEqual(
              0.8,
            );
          }
        }
      }
    });

    it('spawns three kinds of supplies and lets the player spend only once on each upgrade', () => {
      const s = createState(map, guns[0], 123),
        p = s.player;
      expect(s.pickups.map((item) => item.kind).sort()).toEqual(['ammo', 'gun', 'health']);
      Object.assign(p, map.press);
      expect(prompt(s)).toContain(guns[0].evo);
      step(s, use, dt);
      expect(p.primary?.gun).toBe(guns[0]);
      expect(p.scrap).toBe(0);
      p.scrap = 1000;
      step(s, use, dt);
      expect(p.primary).toBeNull();
      expect(held(s).gun).toBe(pistol);
      expect(s.remaining).toBe(12);
      step(s, use, dt);
      expect(p.scrap).toBe(800);
      Object.assign(p, map.spawn);
      drop(s, p, 'gun');
      step(s, use, dt);
      expect(p.primary).toBeNull();
      for (let i = 0; i < 362; i++) step(s, idle, dt);
      expect(s.forgeTime).toBe(0);
      expect(s.forging?.gun).toBe(guns[0]);
      Object.assign(p, map.press);
      step(s, idle, dt);
      expect(p.primary?.gun).toBe(guns[0]);
      expect(p.primary?.upgraded).toBe(true);
      expect(s.forging).toBeNull();
      Object.assign(p, map.shop);
      expect(prompt(s)).toContain(map.perk);
      step(s, use, dt);
      expect(p.perk).toBe(true);
      expect(p.scrap).toBe(700);
      held(s).reserve = 0;
      step(s, use, dt);
      expect(held(s).reserve).toBe(guns[0].reserve);
      expect(p.scrap).toBe(670);
      const w = map.gate;
      Object.assign(p, {
        x: w.x + (w.w < w.h ? w.w / 2 + 0.8 : 0),
        y: w.y + (w.w >= w.h ? w.h / 2 + 0.8 : 0),
      });
      expect(prompt(s)).toContain('Open');
      step(s, use, dt);
      expect(s.gateOpen).toBe(true);
      expect(s.nav.walls).not.toContain(map.gate);
      expect(p.scrap).toBe(620);
    });

    it('runs three waves with real firing, reloads and losses without blocking the next round', () => {
      const s = createState(map, guns[0], 2),
        p = s.player;
      // The test player holds position and fires at the nearest visible target.
      while (s.time < 75 && !s.over && s.wave < 4) {
        const target = s.enemies
          .filter((e) => clear(p, e, s.nav.walls))
          .sort((a, b) => distance(p, a) - distance(p, b))[0];
        const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
        step(s, { ...idle, ax: Math.cos(angle), ay: Math.sin(angle), fire: !!target }, dt);
        if (s.remaining !== s.toSpawn + s.forgeGuests + s.enemies.length)
          throw Error('Wave counter drift');
      }
      expect(s.wave).toBe(4);
      expect(s.kills).toBe(39);
      expect(p.scrap).toBeGreaterThanOrEqual(390);
    });
  });

  it.each(guns)(
    '$name fires in both forms, damages a target and uses its specific effects',
    (gun) => {
      for (const upgraded of [false, true]) {
        const s = firingRange(gun),
          slot = held(s),
          target = s.enemies[0];
        slot.upgraded = upgraded;
        // Inspect the projectile before impact, even for the fastest light pulse.
        // The separate laser test covers point-blank contact in the first frame.
        target.x = Math.max(target.x, s.player.x + gun.speed * dt + target.radius + 0.25);
        step(s, fire, dt);
        expect(slot.ammo).toBe(gun.mag - 1);
        expect(s.shots.length).toBeGreaterThanOrEqual(gun.pellets);
        expect(s.shots[0].effect).toBe(gun.effect);
        expect(s.shots[0].extra).toBe(upgraded ? gun.evoEffect : 'plain');
        for (let i = 0; i < 40 && target.hp > 0; i++) step(s, idle, dt);
        expect(target.hp).toBeLessThan(target.maxHp);
      }
    },
  );

  it('allows reverse fire and independently cancels each axis', () => {
    const s = firingRange(),
      p = s.player;
    step(s, { ...fire, mx: -1 }, dt);
    expect(p.vx).toBeLessThan(0);
    expect(s.shots[0].vx).toBeGreaterThan(0);
    step(s, fire, dt);
    expect(p.vx).toBe(0);
    step(s, { ...idle, my: 1 }, dt);
    expect(p.vy).toBeGreaterThan(0);
    expect(s.cues.some((c) => c.type === 'shot')).toBe(false);
  });

  it('keeps the primary when collecting supplies, allows deliberate swaps and returns to the pistol on empty', () => {
    const s = firingRange(),
      p = s.player,
      primary = held(s);
    p.hp = 25;
    primary.reserve = 0;
    primary.upgraded = true;
    for (const kind of ['health', 'shield', 'ammo', 'gun', 'scrap'] as const) drop(s, p, kind);
    step(s, idle, dt);
    expect(p.hp).toBe(57);
    expect(p.invulnerable).toBe(4);
    expect(p.scrap).toBe(20);
    expect(primary.reserve).toBeGreaterThan(0);
    expect(s.pickups.map((item) => item.kind)).toEqual(['gun']);
    expect(p.primary).toBe(primary);
    step(s, use, dt);
    expect(p.primary).not.toBe(primary);
    step(s, use, dt);
    expect(p.primary).toBe(primary);
    primary.ammo = 1;
    primary.reserve = 0;
    for (let i = 0; i < 15; i++) step(s, fire, dt);
    expect(held(s).gun).toBe(pistol);
    p.backup.ammo = 0;
    for (let i = 0; i < 80; i++) step(s, idle, dt);
    expect(p.backup.ammo).toBe(pistol.mag);
  });

  it('prevents rounds from tunnelling through cover, even on a long render frame', () => {
    const s = firingRange();
    s.nav = buildNav([{ x: 11, y: 10, w: 0.05, h: 2 }]);
    const target = s.enemies[0];
    step(s, fire, 0.2);
    expect(target.hp).toBe(target.maxHp);
    expect(s.cues.some((c) => c.type === 'hit')).toBe(true);
  });

  it('uses the actual projectile effects on first impacts and forged shots', () => {
    function strike(effect: Effect) {
      const s = firingRange({ ...guns[0], effect, spread: 0 });
      s.player.hp = 50;
      spawn(s, 'walker', { x: 13, y: 10 });
      const [first, second] = s.enemies;
      step(s, fire, dt);
      for (let frame = 0; frame < 5; frame++) step(s, idle, dt);
      return { s, first, second };
    }
    expect(strike('frost').first.frozen).toBeGreaterThan(0);
    expect(strike('drain').s.player.hp).toBeGreaterThan(50);
    expect(strike('burn').first.burn).toBeGreaterThan(0);
    expect(strike('shove').first.impulseX).toBeGreaterThan(0);
    expect(strike('vortex').second.impulseX).toBeLessThan(0);
    expect(strike('plain').second.hp).toBe(40);
    for (const fx of ['pierce', 'splash', 'chain'] as const)
      expect(strike(fx).second.hp).toBeLessThan(40);
    expect(strike('burst').first.hp).toBeLessThan(strike('plain').first.hp);
    expect(strike('split').s.shots).toHaveLength(2);

    const b = firingRange({ ...guns[0], effect: 'bounce', spread: 0 });
    b.nav = buildNav([{ x: 11, y: 10, w: 0.1, h: 3 }]);
    step(b, fire, dt);
    step(b, idle, dt);
    expect(b.shots[0].vx).toBeLessThan(0);
    const c = firingRange({ ...guns[0], effect: 'seek', spread: 0 });
    c.enemies[0].y = 11;
    step(c, fire, dt);
    expect(c.shots[0].vy).toBeGreaterThan(0);
  });

  it('preserves loaded rounds when switching while reloading', () => {
    const s = firingRange();
    step(s, fire, dt);
    const before = held(s).ammo;
    step(s, { ...idle, reload: true }, dt);
    expect(s.player.reload).toBeGreaterThan(0);
    step(s, { ...idle, swap: true }, dt);
    expect(s.player.reload).toBe(0);
    expect(held(s).gun.id).toBe('pistol');
    step(s, { ...idle, swap: true }, dt);
    expect(held(s).ammo).toBe(before);
  });

  it('reproduces a seeded run, ends in defeat and stops advancing after death', () => {
    const a = createState(maps[0], guns[1], 8),
      b = createState(maps[0], guns[1], 8);
    while (a.time < 35 && !a.over) {
      step(a, idle, dt);
      step(b, idle, dt);
    }
    expect(a).toEqual(b);
    expect(a.over).toBe(true);
    const t = a.time;
    step(a, fire, dt);
    expect(a.time).toBe(t);
    expect(a.cues).toHaveLength(0);
    expect(createState(maps[0], guns[1], 8).over).toBe(false);
  });

  it('warns before every hazard and applies the intended field effect', () => {
    for (const h of maps.flatMap((m) => m.hazards)) {
      expect(phase(h, h.offset - 1)).toBe('warn');
      expect(phase(h, h.offset)).toBe('active');
      expect(phase(h, h.offset + h.duration + 0.05)).toBe('off');
      expect(phase(h, h.offset + h.period)).toBe('active');
    }
    const field = (kind: Hazard['kind']) => {
      const s = firingRange(),
        p = s.player,
        mob = s.enemies[0];
      const area = { x: 13, y: 10, w: 8, h: 6, kind, offset: 4, period: 15, duration: 3 };
      s.map = { ...s.map, hazards: [area] };
      s.time = 4;
      p.hp = 70;
      const speeds = environment(s, dt);
      horde(s, dt);
      return { p, mob, ...speeds };
    };
    expect(field('haste').haste).toBe(true);
    expect(field('heal').p.hp).toBeGreaterThan(70);
    expect(field('push').p.x).toBeLessThan(10);
    expect(field('burn').mob.burn).toBeGreaterThan(0);
    expect(field('shock').p.hp).toBeLessThan(70);
    expect(field('frost').mob.frozen).toBeGreaterThan(0);
    expect(field('blast').mob.hp).toBeLessThan(100);
    expect(Math.abs(field('slow').mob.vx)).toBeLessThan(1);
    expect(Math.abs(field('fog').mob.vx)).toBeLessThan(1);
    expect(field('lure').mob.vx).toBeGreaterThan(0);
  });
});
