import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { bossFor } from '@/games/last-local/bosses';
import { decision } from '@/games/last-local/survival';
import { offer } from '@/games/last-local/upgrades';
import { createState, step, type SimState } from '@/games/last-local/simulation';
import { itinerary, resolveChoice, tourStops } from '@/games/last-local/tour';
import { runMenu } from '@/games/last-local/run-menu';
import { charge } from '@/games/last-local/special';
import atlas from '@/games/last-local/atlas.json';

function stop(s: SimState, wave: number) {
  s.wave = wave;
  s.intermission = 4;
  s.enemies = [];
  s.remaining = s.toSpawn = 0;
  s.time = 122;
}
function departure(siege = true) {
  const s = createState(itinerary('charminar')[0], guns[9], 224, false, siege);
  s.tour = { origin: s.map.id, stage: 1, elapsed: 0 };
  stop(s, 5);
  return s;
}
describe('Last Local World Tour', () => {
  it('has a matching selection painting for every destination', () => {
    expect(maps).toHaveLength(28);
    expect(new Set(atlas).size).toBe(maps.length);
    expect(atlas.every((src) => src.startsWith('data:image/webp;base64,'))).toBe(true);
  });
  it.each(maps)('$name starts a journey through three distinct bosses and destinations', (map) => {
    const route = itinerary(map.id);
    expect(route[0]).toBe(map);
    expect(new Set(route.map((a) => bossFor(a).name)).size).toBe(tourStops);
    expect(new Set(route.map((a) => a.location)).size).toBe(tourStops);
  });
  it('preserves a paid forge order, armor, skills and stats, resets shop effects and restarts at round six', () => {
    const s = departure();
    s.run.mods = ['armor', 'dash'];
    s.run.streak = 9;
    s.run.bestStreak = 69;
    s.run.bosses = 2;
    s.kills = 1000;
    s.player.scrap = 88;
    s.player.dashPeriod = 1.6;
    s.player.perk = true;
    s.player.hp = 3;
    s.forgeTime = 2;
    s.forging = s.player.primary;
    s.player.primary = null;
    s.player.sidearm = true;
    s.gateOpen = true;
    expect(runMenu(s, '')).toContain('Travel to Floating Market');
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.map.id).toBe('bangkok');
    expect(s.tour).toEqual({ origin: 'charminar', stage: 2, elapsed: 122 });
    expect(s.player).toMatchObject({
      ...s.map.spawn,
      hp: 150,
      maxHp: 150,
      scrap: 88,
      perk: false,
      sidearm: false,
      dashPeriod: 1.6,
      primary: { gun: guns[9], upgraded: true, ammo: guns[9].mag, reserve: guns[9].reserve },
    });
    expect(s.run).toMatchObject({
      bosses: 2,
      bestStreak: 69,
      streak: 0,
      forged: 1,
      lastDecision: 5,
    });
    expect(charge(s)).toBe(0);
    expect(s.gateOpen).toBe(false);
    expect(s.enemies).toHaveLength(0);
    expect(s.cues).toHaveLength(0);
    expect(decision(s)).toBeUndefined();
    expect(resolveChoice(s, 'continue')).toBe(false);
    for (let i = 0; i < 215; i++)
      step(
        s,
        { mx: 0, my: 0, ax: 1, ay: 0, fire: false, swap: false, interact: false, reload: false },
        1 / 60,
      );
    expect(s.wave).toBe(6);
    expect(s.remaining).toBe(284);
    expect(s.enemies.length).toBeGreaterThan(70);
    stop(s, 10);
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.map.id).toBe('vegas');
    expect(s.player.primary).toMatchObject({ upgraded: true });
    stop(s, 15);
    expect(runMenu(s, '')).toContain('Finish tour');
    expect(runMenu(s, '')).toContain('6:06');
    expect(resolveChoice(s, 'continue')).toBe(false);
    expect(resolveChoice(s, 'leave')).toBe(true);
    expect(runMenu(s, '')).toContain('Tour complete');
  });
  it('allows early extraction and prevents skipping fights and choices', () => {
    const s = departure(false);
    stop(s, 2);
    expect(resolveChoice(s, 'continue')).toBe(false);
    expect(resolveChoice(s, 'leave')).toBe(false);
    expect(resolveChoice(s, offer(s)[0])).toBe(true);
    stop(s, 5);
    s.remaining = 1;
    expect(resolveChoice(s, 'continue')).toBe(false);
    s.remaining = 0;
    expect(resolveChoice(s, 'leave')).toBe(true);
    expect(s.run.extracted).toBe(true);
    expect(runMenu(s, '')).toContain('Extracted');
    expect(runMenu(s, '')).not.toContain('Tour complete');
  });
  it('keeps endless survival on its original map', () => {
    const s = createState(maps[0], guns[0], 12);
    stop(s, 15);
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.map).toBe(maps[0]);
    expect(s.tour).toBeUndefined();
    expect(s.over).toBe(false);
  });
});
