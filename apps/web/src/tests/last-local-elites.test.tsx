import { describe, expect, it } from 'vitest';
import { eliteFor, elites, type EliteKind } from '@/games/last-local/elites';
import { maps } from '@/games/last-local/maps';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { buildNav } from '@/games/last-local/sim-geometry';
import { harvest, horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { createArena, type SimState } from '@/games/last-local/simulation';
import { itinerary, resolveChoice } from '@/games/last-local/tour';
import { guns } from '@/games/last-local/weapons';

const frame = 1 / 60;
function tick(s: SimState, frames = 1) {
  for (let i = 0; i < frames; i++) {
    s.time += frame;
    horde(s, frame);
  }
}
function room(kind: EliteKind) {
  const map = maps.find((a) => eliteFor(a).kind === kind)!;
  const s = createArena({ ...map, hazards: [] }, guns[0], 224, false, false);
  s.nav = buildNav([]);
  s.remaining = 1;
  Object.assign(s.player, { x: 20, y: 15 });
  spawn(s, 'walker', { x: 25, y: 15 });
  const mob = s.enemies[0];
  mob.elite = kind;
  mob.special = 0;
  return s;
}

describe('Last Local regional elites', () => {
  it('assigns one signature to every map and rotates through all three on the Night Bazaar tour', () => {
    for (const map of maps) expect(eliteFor(map).hint.length).toBeGreaterThan(12);
    expect(itinerary('charminar').map((map) => eliteFor(map).kind)).toEqual([
      'mortar',
      'guard',
      'caller',
    ]);
  });
  it.each(['classic', 'swarm', 'siege'])('promotes regular slots from round two in %s', (mode) => {
    const s = createArena(maps[0], guns[0], 224, mode !== 'classic', mode === 'siege');
    const base = mode === 'classic' ? 1 : mode === 'swarm' ? 2 : 3;
    for (const wave of [1, 2, 5, 10, 15, 25]) {
      s.wave = wave - 1;
      startWave(s);
      const total = s.remaining;
      let seen = 0;
      let count = 0;
      while (s.remaining) {
        seen += s.enemies.length;
        for (const e of s.enemies) {
          if (e.elite) {
            expect(e.kind).toBe('walker');
            expect(e.elite).toBe(eliteFor(s.map).kind);
            count++;
          }
          e.hp = 0;
        }
        harvest(s);
        s.untilSpawn = 0;
        tick(s);
      }
      expect(seen).toBe(total);
      expect(count).toBe(wave === 1 ? 0 : base + Number(wave >= 5) + Number(wave >= 10));
    }
  });
  it('locks the mortar to old ground and lets cover, movement and invulnerability save the player', () => {
    for (const response of ['stand', 'dash', 'move', 'cover', 'freeze']) {
      const s = room('mortar');
      tick(s);
      const e = s.enemies[0];
      expect(e.mark).toEqual({ x: 20, y: 15 });
      expect(e.windup).toBe(elites.mortar.windup);
      if (response === 'dash') s.player.invulnerable = 2;
      if (response === 'move') s.player.x -= 3;
      if (response === 'freeze') e.frozen = 2;
      if (response === 'cover') {
        s.player.x -= 2;
        s.nav = buildNav([{ x: 19, y: 15, w: 0.4, h: 2 }]);
      }
      tick(s, 80);
      expect(s.player.hp).toBe(response === 'stand' ? 86 : 100);
      expect(s.cues.filter((f) => f.type === 'blast')).toHaveLength(response === 'freeze' ? 0 : 1);
      expect(e.mark).toBeUndefined();
    }
  });
  it('blocks only incoming frontal bullets for the life of the shield', () => {
    const s = room('guard');
    tick(s);
    const e = s.enemies[0];
    const hit = (from: number, pierce = false) => {
      const hp = e.hp;
      s.shots.push({
        x: e.x + from,
        y: e.y,
        vx: -30 * from,
        vy: 0,
        color: '#fff',
        hostile: false,
        effect: 'plain',
        extra: pierce ? 'pierce' : 'plain',
        damage: 5,
        range: 10,
        hitId: -1,
        bounce: false,
        delay: 0,
      });
      advanceShots(s, 0.03);
      return hp - e.hp;
    };
    expect(hit(-1)).toBeCloseTo(1.5);
    expect(hit(1)).toBe(5);
    expect(hit(-1, true)).toBe(5);
    s.player.x = 30;
    tick(s, 20);
    expect(hit(-1)).toBeCloseTo(1.5);
    tick(s, 90);
    expect(hit(-1)).toBe(5);
  });
  it('rallies up to five visible allies for a limited time and never boosts a charge', () => {
    const s = room('caller');
    s.nav = buildNav([{ x: 26, y: 15, w: 0.5, h: 6 }]);
    spawn(s, 'walker', { x: 27.5, y: 15 });
    spawn(s, 'charger', { x: 25, y: 12 });
    for (let i = 0; i < 6; i++) spawn(s, 'walker', { x: 24, y: 12.5 + i });
    for (const e of s.enemies) e.speed = 0;
    tick(s, 64);
    expect(s.enemies.filter((e) => e.ralliedUntil)).toHaveLength(5);
    expect(s.enemies.slice(0, 3).some((e) => e.ralliedUntil)).toBe(false);
    expect(s.cues.filter((f) => f.type === 'link')).toHaveLength(5);
    const boosted = s.enemies[3];
    boosted.speed = 1;
    tick(s);
    expect(Math.hypot(boosted.vx, boosted.vy)).toBeCloseTo(1.38);
    s.time += 2;
    tick(s);
    expect(Math.hypot(boosted.vx, boosted.vy)).toBeCloseTo(1);
  });
  it('awards a single bonus, retains the tally on travel and changes the local enemy', () => {
    const s = room('mortar');
    s.wave = 5;
    s.tour = { origin: 'charminar', stage: 1, elapsed: 0 };
    s.enemies[0].hp = 0;
    harvest(s);
    harvest(s);
    expect(s.cues.filter((c) => c.type === 'kill').map((c) => c.text)).toEqual(['Mortar +18']);
    expect(s.player.scrap).toBe(18);
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.run.elites).toBe(1);
    expect(eliteFor(s.map).kind).toBe('guard');
  });
});
