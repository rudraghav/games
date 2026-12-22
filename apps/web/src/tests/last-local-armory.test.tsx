import { expect, it } from 'vitest';
import { armoryPanel, figures, gunDetail, rack } from '@/games/last-local/armory';
import { maps } from '@/games/last-local/maps';
import { shoot, reloadDuration } from '@/games/last-local/sim-ballistics';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

it('lists every gun exactly once and keeps the chosen starter when filtering', () => {
  const panel = armoryPanel(59, '');
  expect(panel.match(/data-gun-index=/g)).toHaveLength(60);
  expect(panel).toContain('data-gun-index="59" aria-pressed="true"');
  const families = [...new Set(guns.map((g) => g.family))];
  const ids = families.flatMap((family) => {
    const set = rack(family);
    expect(set.every((i) => guns[i].family === family)).toBe(true);
    return set;
  });
  expect(ids.sort((a, b) => a - b)).toEqual(rack('All'));
});

it.each(guns.map((g, i) => [g.name, i] as const))(
  'shows actual standard and forged combat figures for %s',
  (_, i) => {
    const g = guns[i];
    for (const [swarm, siege] of [
      [false, false],
      [true, false],
      [true, true],
    ]) {
      for (const forged of [false, true]) {
        const s = createState(maps[0], g, 42, swarm, siege);
        const slot = s.player.primary!;
        slot.upgraded = forged;
        s.player.cooldown = 0;
        const dt = 1 / 60;
        shoot(
          s,
          { mx: 0, my: 0, ax: 1, ay: 0, swap: false, interact: false, reload: false, fire: true },
          dt,
          false,
        );
        const stats = figures(g, swarm, forged);
        expect(s.shots.reduce((sum, b) => sum + b.damage, 0)).toBeCloseTo(stats[0][1]);
        expect(s.player.cooldown + dt).toBeCloseTo(1 / stats[1][1]);
        expect(slot.ammo + 1).toBe(stats[2][1]);
        expect(reloadDuration(s)).toBeCloseTo(stats[3][1]);
        const info = gunDetail(i, 0, swarm, forged, '01 / 60');
        expect(info).toContain('>' + (forged ? g.evo : g.name) + '</h3>');
        expect(info).toContain((i ? 'Equip ' : 'Keep ') + g.name);
        if (forged) expect(info).toContain('Compared with ' + g.name);
      }
    }
  },
);
