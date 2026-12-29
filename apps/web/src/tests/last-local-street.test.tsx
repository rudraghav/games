import { describe, expect, it } from 'vitest';
import { arcadeMaps, maps } from '@/games/last-local/maps';
import { startWave } from '@/games/last-local/sim-horde';
import { createArena, createState, step } from '@/games/last-local/simulation';
import { StreetLens } from '@/games/last-local/street-lens';
import { inPassage, outward } from '@/games/last-local/street-push';
import { itinerary, resolveChoice } from '@/games/last-local/tour';
import type { Input } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

const bazaar = maps.find((m) => m.id === 'charminar')!;
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  reload: false,
  interact: false,
  swap: false,
};
const run = (mode: 'classic' | 'swarm' | 'siege' = 'swarm', seed = 224) =>
  createState(bazaar, guns[0], seed, mode !== 'classic', mode === 'siege', 'street');

/** Play on without being hurt, clearing the crowd whenever `clear` says so. */
function watch(
  s: ReturnType<typeof run>,
  seconds: number,
  clear: (s: ReturnType<typeof run>) => boolean,
) {
  const seen = new Set<number>();
  const born: { x: number; y: number; time: number; kind: string }[] = [];
  const warned: { at: number; gates: number[]; push: number }[] = [];
  let push = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const wave = s.wave;
    s.player.hp = 100;
    step(s, idle, 1 / 60);
    if (s.wave !== wave) push = 0;
    const g = s.streets!;
    if (g.push !== push && g.at) {
      push = g.push;
      warned.push({ at: s.time, gates: [...g.gates], push });
    }
    for (const e of s.enemies)
      if (!seen.has(e.id)) {
        seen.add(e.id);
        born.push({ x: e.x, y: e.y, time: s.time, kind: e.kind });
      }
    if (clear(s)) for (const e of s.enemies) if (!inPassage(e)) e.hp = 0;
  }
  return { born, warned };
}

describe('the 3D street camera', () => {
  it.each([
    [1280, 800],
    [844, 390],
    [390, 844],
  ])('turns a pixel back into the same ground point at %i by %i', (w, h) => {
    const lens = new StreetLens();
    for (const angle of [0, 1.2, Math.PI, -Math.PI / 2]) {
      lens.follow({ x: 20, y: 15 }, w, h, { angle, time: 0, still: false });
      for (const at of [
        { x: 18, y: 12 },
        { x: 23, y: 16 },
      ]) {
        const back = lens.unproject(lens.project(at));
        expect(back.x).toBeCloseTo(at.x, 5);
        expect(back.y).toBeCloseTo(at.y, 5);
      }
      lens.follow({ x: 20, y: 15 }, w, h, { angle, time: 9, still: false });
    }
  });

  it('shows the player and hardly anything past the south wall when they stand against it', () => {
    for (const [w, h] of [
      [1280, 800],
      [844, 390],
    ])
      for (const angle of [Math.PI / 2, -Math.PI / 2, 0]) {
        const lens = new StreetLens();
        lens.follow({ x: 20, y: 29.4 }, w, h, { angle, time: 0, still: false });
        expect(lens.unproject({ x: w / 2, y: h }).y).toBeLessThan(33);
        expect(lens.project({ x: 20, y: 29.4 }).y).toBeLessThan(0.95 * h);
      }
  });

  it('drops to look up the street, rises to look back, and holds still for reduced motion', () => {
    const settled = (angle: number, still: boolean) => {
      const lens = new StreetLens();
      lens.follow({ x: 20, y: 15 }, 1280, 800, { angle, time: 0, still });
      return { pitch: lens.pitch, yaw: lens.yaw };
    };
    expect(settled(-Math.PI / 2, false).pitch).toBeLessThan(settled(Math.PI / 2, false).pitch);
    expect(settled(0, false).yaw).toBeGreaterThan(0.1);
    expect(settled(0, true)).toEqual(settled(Math.PI / 2, true));
  });
});

describe('rounds on a 3D street', () => {
  it('lets nobody appear beside the player: every arrival starts outside a lit gate', () => {
    const { born, warned } = watch(run(), 40, () => true);
    expect(born.length).toBeGreaterThan(40);
    expect(warned.length).toBeGreaterThanOrEqual(3);
    for (const e of born) {
      expect(inPassage(e)).toBe(true);
      const push = warned.filter((w) => w.at < e.time).at(-1)!;
      expect(e.time - push.at).toBeGreaterThan(1.6);
      const near = push.gates.some(
        (i) => Math.hypot(bazaar.portals[i].x - e.x, bazaar.portals[i].y - e.y) < 14,
      );
      expect(near).toBe(true);
    }
  });

  it('makes each push larger than the last, more of them later, and spends the whole round', () => {
    for (const [wave, pushes] of [
      [1, 1],
      [3, 2],
      [6, 3],
    ]) {
      const s = run();
      s.enemies = [];
      s.wave = wave - 1;
      startWave(s);
      const { sizes } = s.streets!;
      expect(sizes).toHaveLength(pushes);
      for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
      expect(sizes.reduce((a, b) => a + b)).toBe(s.toSpawn);
    }
  });

  it('sends the next push early to a fast shooter, and in the end to a slow one', () => {
    const gap = (clear: (s: ReturnType<typeof run>) => boolean) => {
      const s = run();
      s.enemies = [];
      s.wave = 3;
      startWave(s);
      const { warned } = watch(s, 14, clear);
      return warned[1].at - warned[0].at;
    };
    const fast = gap((s) => s.enemies.length > 0 && !s.enemies.some(inPassage));
    expect(fast).toBeLessThan(3);
    expect(gap(() => false)).toBeGreaterThan(fast + 2);
  });

  it('leaves a pickup at the gate of a broken push', () => {
    const s = run();
    while (!s.enemies.length || s.streets!.at) step(s, idle, 1 / 60);
    const gate = bazaar.portals[s.streets!.gates[0]],
      out = outward(gate);
    // Take some of the crowd away without killing it, so none of this is their own loot.
    s.enemies.length = Math.ceil(s.enemies.length * 0.6);
    s.pickups = [];
    step(s, idle, 1 / 60);
    expect(s.pickups).toHaveLength(0);
    s.enemies.length = Math.floor(s.enemies.length / 2);
    step(s, idle, 1 / 60);
    expect(s.pickups).toHaveLength(1);
    const [p] = s.pickups;
    expect(Math.hypot(p.x - gate.x + out.x * 1.6, p.y - gate.y + out.y * 1.6)).toBeLessThan(1.5);
  });

  it('sends a push from both sides at somebody who stays in one spot', () => {
    for (const seed of [224, 321, 418, 515]) {
      const s = run('swarm', seed);
      const { warned } = watch(s, 30, (now) => !now.enemies.some(inPassage));
      const later = warned.filter((w) => w.at > 10);
      expect(later.length).toBeGreaterThan(1);
      for (const { gates } of later) {
        const p = s.player,
          [a, b] = gates.map((i) => bazaar.portals[i]);
        expect((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)).toBeLessThan(0);
      }
    }
  });

  it('marches everyone out of the passages, so a round can always be finished', () => {
    const s = run('siege');
    const inside = new Map<number, number>();
    let longest = 0;
    for (let i = 0; i < 90 * 60; i++) {
      s.player.hp = 100;
      step(s, idle, 1 / 60);
      for (const e of s.enemies) {
        if (!inPassage(e)) e.hp = 0;
        else {
          inside.set(e.id, (inside.get(e.id) ?? 0) + 1 / 60);
          longest = Math.max(longest, inside.get(e.id)!);
        }
      }
    }
    expect(s.wave).toBeGreaterThan(2);
    expect(longest).toBeLessThan(5);
  });

  it('keeps the old rounds for challenges, co-op, Arcade and every other map', () => {
    expect(createArena(bazaar, guns[0], 1, true, false).streets).toBeUndefined();
    expect(createState(bazaar, guns[0], 1, true, false).streets).toBeUndefined();
    for (const map of [...maps, ...arcadeMaps].filter((m) => !m.street))
      expect(createState(map, guns[0], 1, true, false, 'street').streets, map.id).toBeUndefined();
  });

  it('starts pushes when a tour reaches the street, and drops them when it leaves', () => {
    const origin = maps.find((m) => itinerary(m.id).findIndex((stop) => stop.street) === 1)!;
    const s = createState(origin, guns[0], 5, true, false, 'street');
    s.tour = { origin: origin.id, stage: 1, elapsed: 0, modern: true };
    const travel = (wave: number) => {
      Object.assign(s, { wave, remaining: 0, toSpawn: 0, intermission: 4, enemies: [] });
      expect(resolveChoice(s, 'continue')).toBe(true);
    };
    travel(5);
    expect(s.map.id).toBe(bazaar.id);
    expect(s.streets).toBeDefined();
    travel(10);
    expect(s.map.id).not.toBe(bazaar.id);
    expect(s.streets).toBeUndefined();
    // An Arcade tour of the same route keeps the old rounds.
    const flat = createState(origin, guns[0], 5, true, false);
    flat.tour = { origin: origin.id, stage: 1, elapsed: 0 };
    Object.assign(flat, { wave: 5, remaining: 0, toSpawn: 0, intermission: 4, enemies: [] });
    resolveChoice(flat, 'continue');
    expect(flat.map.id).toBe(bazaar.id);
    expect(flat.streets).toBeUndefined();
  });
});
