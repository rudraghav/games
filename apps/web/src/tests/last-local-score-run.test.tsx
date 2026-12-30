import { afterEach, describe, expect, it, vi } from 'vitest';
import { fieldRecords, verdict } from '@/games/last-local/field-record';
import { arcadeMaps, grass, maps } from '@/games/last-local/maps';
import { MAX_CROWD } from '@/games/last-local/pressure';
import { runMenu } from '@/games/last-local/run-menu';
import {
  arrivals,
  chainTime,
  crowd,
  multiplier,
  scoreHurt,
  scoreKill,
  scoreRun,
} from '@/games/last-local/score-run';
import { startWave } from '@/games/last-local/sim-horde';
import { createState, step } from '@/games/last-local/simulation';
import { touchOptions } from '@/games/last-local/touch-controls';
import type { Input } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

afterEach(() => vi.unstubAllGlobals());
const moving: Input = {
  mx: 1,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  reload: false,
  interact: false,
  swap: false,
};
const run = (mode: 'classic' | 'swarm' | 'siege' = 'swarm', seed = 9) => {
  const s = createState(grass, guns[0], seed, mode !== 'classic', mode === 'siege', 'score');
  if (!s.wave) startWave(s);
  return s;
};
/** Average arrivals over whole pulses, `from` seconds in. */
const rate = (s: ReturnType<typeof run>, from: number) => {
  let sum = 0;
  for (let i = 0; i < 220; i++) sum += arrivals(Object.assign(s, { time: from + i / 10 }));
  return sum / 220;
};

describe('the crowd in a score run', () => {
  it('grows every minute, and Classic is thinner than Swarm and Siege', () => {
    const s = run();
    const byMinute = [0, 60, 120, 180, 240].map((t) => rate(s, t));
    for (let i = 1; i < byMinute.length; i++)
      expect(byMinute[i]).toBeGreaterThan(byMinute[i - 1] + 0.8);
    expect(crowd(Object.assign(s, { time: 120 }))).toBeGreaterThan(
      crowd(Object.assign(s, { time: 0 })),
    );
    expect(rate(run('classic'), 0)).toBeLessThan(rate(run('swarm'), 0));
    expect(rate(run('swarm'), 0)).toBeLessThan(rate(run('siege'), 0));
  });

  it('never clears, never pauses, and springs a different surprise every half minute', () => {
    const s = run();
    const heard = new Set<string>();
    let empty = 0,
      longest = 0;
    for (let i = 0; i < 170 * 60; i++) {
      s.player.hp = 100;
      step(s, moving, 1 / 60);
      for (const c of s.cues.splice(0)) if (c.type === 'wave' && c.text) heard.add(c.text);
      expect(s.intermission).toBe(0);
      empty = s.enemies.length ? 0 : empty + 1 / 60;
      longest = Math.max(longest, empty);
      if (i % 40 === 0) for (const e of s.enemies.slice(0, 4)) e.hp = 0;
    }
    // Clearing the field buys a breath, never a break.
    expect(longest).toBeLessThan(1);
    for (const name of ['Runners', 'The wall', 'Heavies', 'The ring'])
      expect(
        [...heard].some((t) => t.startsWith(name)),
        name,
      ).toBe(true);
  });

  it.each(['swarm', 'siege'] as const)(
    'keeps surprises coming in a full %s crowd, within the limit',
    (mode) => {
      const s = run(mode);
      let most = 0,
        waves = 0;
      for (let i = 0; i < 330 * 60; i++) {
        s.player.hp = 100;
        step(s, moving, 1 / 60);
        most = Math.max(most, s.enemies.length);
        waves += s.cues.splice(0).filter((c) => c.type === 'wave').length;
      }
      expect(most).toBeGreaterThan(110);
      expect(most).toBeLessThanOrEqual(MAX_CROWD);
      expect(waves).toBeGreaterThanOrEqual(9);
    },
    20_000,
  );

  it('sends half of the arrivals from ahead of a runner', () => {
    const s = run();
    s.enemies = [];
    const seen = new Set<number>();
    let ahead = 0,
      all = 0;
    for (let i = 0; i < 30 * 60; i++) {
      s.player.hp = 100;
      step(s, moving, 1 / 60);
      for (const e of s.enemies)
        if (!seen.has(e.id)) {
          seen.add(e.id);
          all++;
          const d = Math.hypot(e.x - s.player.x, e.y - s.player.y);
          if ((e.x - s.player.x) / d > 0.5) ahead++;
        }
      if (i % 20 === 0) s.enemies = s.enemies.slice(-20);
    }
    // Evenly spread arrivals would put a third of them in that arc.
    expect(ahead / all).toBeGreaterThan(0.5);
  });
});

describe('the multiplier', () => {
  it('climbs with kills in a row, pays more, and a bite costs exactly one step', () => {
    const s = run();
    const walker = s.enemies.find((e) => e.kind === 'walker' && !e.strain)!;
    scoreKill(s, walker);
    const first = s.score!.points;
    while (multiplier(s.score!) < 3) scoreKill(s, walker);
    const before = s.score!.points;
    scoreKill(s, walker);
    expect(s.score!.points - before).toBe(3 * first);
    scoreHurt(s.score!);
    expect(multiplier(s.score!)).toBe(2);
    scoreHurt(s.score!);
    scoreHurt(s.score!);
    expect(multiplier(s.score!)).toBe(1);
    expect(s.score!.best).toBe(3);
  });

  it('runs out when no kill comes in time, sooner at a high multiplier', () => {
    const s = run();
    s.enemies = [];
    const high = { ...scoreRun(), chain: 1000 };
    expect(chainTime(high)).toBeLessThan(chainTime(scoreRun()));
    s.score!.chain = 50;
    s.score!.until = s.time + 0.5;
    for (let i = 0; i < 24; i++) step(s, moving, 1 / 60);
    expect(s.score!.chain).toBe(50);
    for (let i = 0; i < 12; i++) step(s, moving, 1 / 60);
    expect(s.score!.chain).toBe(0);
  });
});

describe('around the run', () => {
  it('keeps points apart from the old kill records and says how near the best was', () => {
    const saved = new Map([['games.last-local.field.kills.v1.Swarm', '900']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => saved.set(k, v),
    });
    const records = fieldRecords();
    const s = run();
    s.score!.points = 1200;
    s.over = true;
    expect(records.top(s)).toBe(0);
    expect(records.finish(s)).toBe(true);
    expect(records.top(s)).toBe(1200);
    expect(records.best(s)).toBe(900);
    s.score!.points = 1000;
    expect(records.finish(s)).toBe(false);
    expect(verdict(s, 1200, false)).toBe('200 points short of your best, 1,200');
  });

  it('shows score, time, kills and the top multiplier when paused', () => {
    const s = run();
    s.score!.points = 12345;
    const html = runMenu(s, '');
    expect(html).toContain('12,345');
    expect(html).toContain('Top multiplier');
    expect(html).not.toContain('<dt>Round');
  });

  it('keeps a best score for every map, and lists none before the first run', () => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => saved.set(k, v),
    });
    const records = fieldRecords();
    const over = (id: string, points: number) => {
      const map = arcadeMaps.find((m) => m.id === id)!;
      const s = createState(map, guns[0], 1, true, false, 'score');
      s.score!.points = points;
      s.over = true;
      return s;
    };
    expect(records.label(over('charminar', 0))).toBe('');
    expect(records.finish(over('charminar', 900))).toBe(true);
    expect(records.finish(over('tokyo', 300))).toBe(true);
    expect(records.finish(over('charminar', 800))).toBe(false);
    expect(records.top(over('charminar', 0))).toBe(900);
    expect(records.top(over('tokyo', 0))).toBe(300);
    expect(records.top(run())).toBe(0);
  });

  it('is only played when asked for: challenges and co-op keep their rounds', () => {
    for (const map of [grass, maps[0]]) {
      expect(createState(map, guns[0], 1, true, false).score, map.id).toBeUndefined();
      expect(createState(map, guns[0], 1, true, false, 'score').score, map.id).toBeDefined();
    }
  });

  it('tells a saved choice of auto fire from the default', () => {
    expect(touchOptions(null).firePicked).toBeUndefined();
    expect(touchOptions({ autoFire: false }).firePicked).toBeUndefined();
    expect(touchOptions({ autoFire: true }).firePicked).toBe(true);
    expect(touchOptions({ autoFire: false, firePicked: true })).toMatchObject({
      autoFire: false,
      firePicked: true,
    });
  });
});
