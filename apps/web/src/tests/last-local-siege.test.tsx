import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createState, step } from '@/games/last-local/simulation';
import { clear, distance, inside } from '@/games/last-local/sim-geometry';
import { harvest, horde, startWave } from '@/games/last-local/sim-horde';
import { choose, decision } from '@/games/last-local/survival';
import { ready } from '@/games/last-local/special';
import { formation } from '@/games/last-local/siege';

const siege = () => createState(maps[0], guns[0], 224, false, true);
const dt = 1 / 60;

describe('Last Local Siege', () => {
  it('opts into Swarm combat without changing either existing pace', () => {
    const classic = createState(maps[0], guns[0], 224);
    const swarm = createState(maps[0], guns[0], 224, true);
    expect(classic).toMatchObject({ swarm: false, siege: false, remaining: 9 });
    expect(swarm).toMatchObject({ swarm: true, siege: false, remaining: 72 });
    expect(siege()).toMatchObject({ swarm: true, siege: true, remaining: 144 });
    expect(siege()).toEqual(createState(maps[0], guns[0], 224, true, true));
  });

  it.each(maps)('$name leaves an exit through the opening ranks', (map) => {
    for (const seed of [0, 224, 113530]) {
      const s = createState(map, guns[0], seed, true, true);
      const p = s.player;
      expect(s.enemies).toHaveLength(76);
      const visible = s.enemies.filter((e) => Math.abs(e.x - p.x) < 10 && Math.abs(e.y - p.y) < 6.75);
      expect(visible.length).toBeGreaterThanOrEqual(40);
      expect(
        s.enemies.every(
          (e, i) =>
            distance(p, e) >= 6.4 &&
            !s.nav.walls.some((w) => inside(e, w, 0.42)) &&
            s.enemies.slice(0, i).every((other) => distance(e, other) >= 0.95),
        ),
      ).toBe(true);
      const escape = Array.from({ length: 128 }, (_, i) => (Math.PI * i) / 64).some((a) => {
        const x = Math.cos(a),
          y = Math.sin(a);
        const end = { x: p.x + 8 * x, y: p.y + 8 * y };
        return (
          clear(p, end, s.nav.walls, p.radius) &&
          s.enemies.every(
            (e) =>
              (e.x - p.x) * x + (e.y - p.y) * y < 0 ||
              distance(e, p) > 10 ||
              Math.abs((e.x - p.x) * y - (e.y - p.y) * x) > 1,
          )
        );
      });
      expect(escape).toBe(true);
    }
  });

  it('stages distinct threats, allows forge guests and recycles all 125 slots through round 15', () => {
    const s = siege();
    const names = new Set<string>();
    let peak = 0;
    for (let wave = 1; wave <= 15; wave++) {
      if (wave > 1) {
        // Starting later rounds beside a corner must not starve reinforcements.
        s.player.x = s.player.y = 0.5;
        startWave(s);
      }
      const { name } = formation(s);
      names.add(name);
      expect(s.cues.some((cue) => cue.type === 'wave' && cue.text?.includes(name))).toBe(true);
      if (wave === 5) {
        s.forgeGuests = 3;
        s.remaining += 3;
      }
      const firstKills = s.kills;
      const bosses = s.run.bosses;
      const kinds = new Set<string>();
      for (let batch = 0; batch < 40 && s.remaining; batch++) {
        s.untilSpawn = 0;
        horde(s, dt);
        const count = s.enemies.length;
        peak = Math.max(peak, count);
        expect(count).toBeLessThanOrEqual(125);
        expect(s.remaining).toBe(s.toSpawn + s.forgeGuests + count);
        for (const e of s.enemies) kinds.add(e.kind);
        if (count === 125 || !s.toSpawn) {
          for (const e of s.enemies.slice(0, 40)) e.hp = 0;
          harvest(s);
        }
      }
      expect(s.remaining).toBe(0);
      expect(s.kills - firstKills).toBe(Math.min(340, 116 + 28 * wave) + (wave === 5 ? 3 : 0));
      expect(s.run.bosses - bosses).toBe(wave % 5 === 0 ? 2 : 0);
      if (wave <= 5)
        expect(kinds.has(['runner', 'brute', 'spitter', 'charger', 'boss'][wave - 1])).toBe(true);
    }
    expect(peak).toBe(125);
    expect(names.size).toBe(15);
    startWave(s);
    expect(formation(s).name).toBe('Flank rush');
  });

  it('can extract after 1,000 kills with the starter weapon and arena power', () => {
    const s = siege(),
      p = s.player;
    // The route is a plain circle. Extra health keeps this about the run, not the difficulty.
    p.hp = p.maxHp = 1000;
    for (let i = 0; i < 180 * 60 && !s.over; i++) {
      const d = decision(s);
      if (d?.kind === 'exit') {
        choose(s, 'leave');
        break;
      }
      if (d?.kind === 'mods') choose(s, d.options[1]);
      let target,
        nearest = Infinity;
      for (const enemy of s.enemies) {
        const r = distance(p, enemy);
        if (r < nearest && clear(p, enemy, s.nav.walls)) {
          nearest = r;
          target = enemy;
        }
      }
      const a = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
      step(
        s,
        {
          mx: Math.cos(0.8 * s.time),
          my: Math.sin(0.8 * s.time),
          ax: Math.cos(a),
          ay: Math.sin(a),
          fire: !!target,
          swap: false,
          interact: false,
          reload: false,
          special: ready(s) && s.enemies.length > 7,
        },
        dt,
      );
    }
    expect(s.kills).toBe(1000);
    expect(s.run.bosses).toBe(2);
    expect(s.run.extracted).toBe(true);
  });
});
