import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { startWave } from '@/games/last-local/sim-horde';
import { createArena, createState, step } from '@/games/last-local/simulation';
import { StreetLens } from '@/games/last-local/street-lens';
import { inPassage, outward } from '@/games/last-local/gates';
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
  const sizes: [number, number][] = [
    [1280, 800],
    [844, 390],
    [390, 844],
  ];

  it.each(sizes)('turns a pixel back into the same ground point at %i by %i', (w, h) => {
    const lens = new StreetLens();
    lens.follow({ x: 20, y: 15 }, w, h);
    for (const at of [
      { x: 18, y: 12 },
      { x: 23, y: 16 },
    ]) {
      const back = lens.unproject(lens.project(at));
      expect(back.x).toBeCloseTo(at.x, 5);
      expect(back.y).toBeCloseTo(at.y, 5);
    }
  });

  it.each(sizes)('keeps the square straight and up pointing north at %i by %i', (w, h) => {
    const lens = new StreetLens();
    for (const x of [6, 20, 34]) {
      lens.follow({ x, y: 15 }, w, h);
      const [here, east, north] = [
        { x, y: 15 },
        { x: x + 3, y: 15 },
        { x, y: 12 },
      ].map((p) => lens.project(p));
      expect(east.y).toBeCloseTo(here.y, 6);
      expect(north.y).toBeLessThan(here.y);
    }
    // In the middle of the picture, straight up the screen is straight north.
    lens.follow({ x: 20, y: 15 }, w, h);
    expect(lens.project({ x: 20, y: 8 }).x).toBeCloseTo(lens.project({ x: 20, y: 18 }).x, 6);
  });

  it('shows five steps in every direction, on a phone as well', () => {
    for (const [w, h] of sizes) {
      const lens = new StreetLens();
      lens.follow({ x: 20, y: 15 }, w, h);
      for (const [dx, dy] of [
        [5, 0],
        [-5, 0],
        [0, 5],
        [0, -5],
      ]) {
        const at = lens.project({ x: 20 + dx, y: 15 + dy });
        expect(at.x, `${w} ${dx} ${dy}`).toBeGreaterThan(0);
        expect(at.x, `${w} ${dx} ${dy}`).toBeLessThan(w);
        expect(at.y, `${w} ${dx} ${dy}`).toBeGreaterThan(0);
        expect(at.y, `${w} ${dx} ${dy}`).toBeLessThan(h);
      }
    }
  });

  it('shows the player and hardly anything past the south wall when they stand against it', () => {
    for (const [w, h] of sizes) {
      const lens = new StreetLens();
      lens.follow({ x: 20, y: 29.4 }, w, h);
      // Touch screens keep a little more, so thumbs do not cover the operator.
      expect(lens.unproject({ x: w / 2, y: h }).y).toBeLessThan(w <= 1050 ? 34 : 33);
      expect(lens.project({ x: 20, y: 29.4 }).y).toBeLessThan(0.95 * h);
    }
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
    expect(fast).toBeLessThan(4);
    expect(gap(() => false)).toBeGreaterThan(fast + 2);
  });

  it('leaves a pickup at the gate of a broken push', () => {
    const s = run();
    while (!s.enemies.length || s.streets!.at || s.streets!.line.length) step(s, idle, 1 / 60);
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

  it('plays every shared map this way, and keeps plain rounds for challenges and co-op', () => {
    for (const map of maps)
      expect(createState(map, guns[0], 1, true, false, 'street').streets, map.id).toBeDefined();
    expect(createArena(bazaar, guns[0], 1, true, false).streets).toBeUndefined();
    expect(createState(bazaar, guns[0], 1, true, false).streets).toBeUndefined();
  });

  it('keeps the gates through a 3D tour, and a 2D tour of the same route has none', () => {
    const origin = bazaar;
    const travel = (modern: boolean) => {
      const s = createState(origin, guns[0], 5, true, false, modern ? 'street' : undefined);
      s.tour = modern
        ? { origin: origin.id, stage: 1, elapsed: 0, modern }
        : { origin: origin.id, stage: 1, elapsed: 0 };
      const before = s.streets;
      Object.assign(s, { wave: 5, remaining: 0, toSpawn: 0, intermission: 4, enemies: [] });
      expect(resolveChoice(s, 'continue')).toBe(true);
      expect(s.map.id).toBe(itinerary(origin.id)[1].id);
      return { before, after: s.streets };
    };
    const deep = travel(true);
    // A fresh plan: the last map's gates mean nothing here.
    expect(deep.after).toBeDefined();
    expect(deep.after).not.toBe(deep.before);
    expect(travel(false).after).toBeUndefined();
  });
});
