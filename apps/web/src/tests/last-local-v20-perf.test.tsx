import { describe, expect, it } from 'vitest';
import { projectDuo, visibleCues } from '@/games/last-local/duo-wire';
import { arcadeMaps, grass, maps } from '@/games/last-local/maps';
import { advanceShots, spit } from '@/games/last-local/sim-ballistics';
import { buildNav, move } from '@/games/last-local/sim-geometry';
import { environment, horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { createArena, step } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

const dt = 1 / 60;

describe('crowd collisions', () => {
  it('matches the full wall scan on all maps, at wall edges and after opening gates', () => {
    for (const map of arcadeMaps) {
      for (const walls of [[...map.blocks], [...map.blocks, map.gate]]) {
        buildNav(walls);
        // A plain list without a navigation index exercises the full scan.
        const full = [...walls];
        for (const w of walls)
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [-1, 1],
            [1, -1],
          ]) {
            const x = w.x - dx * (w.w * 0.5 + 0.5);
            const y = w.y - dy * (w.h * 0.5 + 0.5);
            for (const speed of [0.11, 0.25, 0.8]) {
              const p = { x, y },
                reference = { x, y };
              move(p, dx * speed, dy * speed, walls);
              move(reference, dx * speed, dy * speed, full);
              expect(p, map.id).toEqual(reference);
            }
          }
      }
    }
  });

  it('does not miss a newly added thin barricade, even before nav rebuild', () => {
    const walls = Array.from({ length: 4 }, (_, i) => ({ x: 3 + i * 3, y: 4, w: 1, h: 2 }));
    buildNav(walls);
    const wall = { x: 19.5, y: 17, w: 0.02, h: 5 };
    walls.push(wall);
    const p = { x: 19, y: 17 };
    move(p, 0.22, 0, walls);
    expect(p.x).toBeCloseTo(19.07);
    walls.pop();
    buildNav(walls);
    move(p, 0.22, 0, walls);
    expect(p.x).toBeCloseTo(19.29);
  });

  // A change to crowd collisions must not move these. A change to difficulty.ts does: the numbers
  // were last taken when Swarm and Siege became harder than Classic.
  it('keeps the recorded outcomes for 720 ticks of round 15', () => {
    const results = [];
    for (const id of ['charminar', 'bangkok', 'vegas']) {
      const s = createArena(
        maps.find((a) => a.id === id)!,
        guns[0],
        224,
        true,
        true,
      );
      s.wave = 14;
      s.player.hp = s.player.maxHp = 10000;
      startWave(s);
      for (let i = 0; i < 720; i++) {
        const t = i * dt;
        step(
          s,
          {
            mx: Math.cos(t * 0.8),
            my: Math.sin(t * 0.8),
            ax: Math.cos(t * 2),
            ay: Math.sin(t * 2),
            fire: true,
            assist: true,
            dash: i % 180 === 90,
            interact: false,
            reload: false,
            swap: false,
          },
          dt,
        );
      }
      results.push([s.kills, s.run.volleys, s.run.hits, s.player.hp, s.seed, s.enemies.length]);
    }
    expect(results).toEqual([
      [56, 92, 52, 9786, 3042817681, 88],
      [22, 92, 75, 9912, 2533035347, 125],
      [19, 92, 68, 9805, 2020046700, 125],
    ]);
  });
});

describe('damage direction', () => {
  it('captures contact before separation and only shows it to the hurt partner', () => {
    const s = createArena(grass, guns[0], 224, true, false, [guns[1]]);
    const mate = s.team![0];
    s.player.x = 4;
    const point = { x: mate.x - 0.35, y: mate.y };
    spawn(s, 'walker', point);
    horde(s, dt);
    expect(s.enemies[0].x).toBeLessThan(point.x);
    const frame = projectDuo(s);
    expect(visibleCues(frame, 1).find((c) => c.type === 'hurt')?.to).toEqual(point);
    expect(visibleCues(frame, 0).some((c) => c.type === 'hurt')).toBe(false);
  });

  it('uses the incoming shot path and suppresses blocked and invulnerable hits', () => {
    const s = createArena(grass, guns[0], 224, false, false);
    const { x, y } = s.player;
    spawn(s, 'spitter', { x: x - 0.6, y });
    const fire = () => {
      spit(s, s.enemies[0], [0], 12);
      advanceShots(s, dt);
    };
    s.nav = buildNav([{ x: x - 0.55, y, w: 0.02, h: 2 }]);
    fire();
    expect(s.cues.some((c) => c.type === 'hurt')).toBe(false);
    s.nav = buildNav([]);
    fire();
    fire();
    const hits = s.cues.filter((c) => c.type === 'hurt');
    expect(hits).toHaveLength(1);
    expect(hits[0].to).toEqual({ x: x - 0.6 - 12, y });
  });

  it('leaves local hazard damage without any bearing', () => {
    const hazard = {
      ...grass.spawn,
      w: 2,
      h: 2,
      kind: 'burn' as const,
      period: 10,
      duration: 2,
      offset: 0,
    };
    const s = createArena({ ...grass, hazards: [hazard] }, guns[0], 224, false, false);
    environment(s, dt);
    expect(s.player.hp).toBeLessThan(s.player.maxHp);
    expect(s.cues.find((c) => c.type === 'hurt')).toMatchObject({ to: undefined });
  });
});
