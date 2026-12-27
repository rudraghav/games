import { expect, it, vi } from 'vitest';
import { arcadeActors } from '@/games/last-local/arcade-actors';
import { rangeSession } from '@/games/last-local/armory-range';
import { soundPreview } from '@/games/last-local/audio';
import { blastRadius } from '@/games/last-local/blast';
import { combatVfx } from '@/games/last-local/combat-vfx';
import { grass, maps } from '@/games/last-local/maps';
import { runMenu } from '@/games/last-local/run-menu';
import { guns } from '@/games/last-local/weapons';
import { View, worldContext } from '@/games/last-local/world';

function impact(name: string, forged = false) {
  const gun = guns.find((g) => g.name === name)!;
  const { s, tick } = rangeSession(grass, gun, false, forged);
  for (let i = 0; i < 125; i++) {
    tick();
    const event = s.cues.find((c) => c.type === 'blast');
    if (event) return { s, event, gun };
  }
  throw Error('Range did not receive a blast');
}

it('carries weapon traits through real volleys, retaining shared audio limits', () => {
  const blast = impact('Firecracker'),
    well = impact('Little Planet'),
    forged = impact('Little Planet', true);
  expect(blast.event.blast).toBe('splash');
  expect(well.event.blast).toBe('vortex');
  expect(forged.event.blast).toBe('both');
  const signatures = new Set<string>();
  for (const { event, gun } of [blast, well, forged]) {
    const preview = soundPreview(maps[0], false, false, 0.55);
    preview.play(0, event, gun, false);
    const sound = preview.finish();
    expect(sound.every((n) => Number.isFinite(n) && Math.abs(n) <= 1)).toBe(true);
    signatures.add(sound.slice(0, 256).join(','));
    preview.play(0.05, well.event, well.gun, false);
    expect(preview.finish().every((v, i) => v === sound[i])).toBe(true);
  }
  expect(signatures.size).toBe(3);
});

it('projects the two Supernova radii at ground level, including reduced motion at extreme scale', () => {
  const { s, event } = impact('Little Planet', true);
  s.shots.length = 0;
  const view = new View();
  const ops: [string, number[]][] = [];
  const c = new Proxy({} as Record<PropertyKey, unknown>, {
    get: (o, k) => o[k] ?? ((...args: number[]) => ops.push([String(k), args])),
  }) as unknown as CanvasRenderingContext2D;
  const fx = combatVfx(c);
  for (let i = 0; i < 4; i++) fx.add({ ...event, x: event.x + (i + 1) * 0.2 }, s.time);
  fx.add(event, s.time);
  for (const overhead of [true, false])
    for (const width of [390, 2850]) {
      view.follow(event, width, 1210, overhead);
      const ground = view.project(event);
      ops.length = 0;
      fx.draw(view, s, true);
      expect(ops).toContainEqual(['translate', [ground.x, ground.y]]);
      expect(ops.filter(([op]) => op === 'bezierCurveTo')).toHaveLength(4);
      expect(ops).toContainEqual(['scale', [1, view.squash]]);
      const rims = ops.filter(([k]) => k === 'arc').map(([, a]) => a[2]);
      for (const radius of Object.values(blastRadius)) expect(rims).toContain(radius * view.scale);
      const still = ops.slice();
      ops.length = 0;
      s.time += 0.01;
      fx.draw(view, s, true);
      expect(ops).toEqual(still);
    }
  ops.length = 0;
  s.time += 0.18;
  view.x = event.x + view.width / (2 * view.scale) + 3;
  fx.draw(view, s, false);
  expect(ops.some(([k]) => k === 'bezierCurveTo')).toBe(true);
  ops.length = 0;
  s.time += 0.4;
  fx.draw(view, s, false);
  expect(ops.some(([k]) => k === 'bezierCurveTo')).toBe(false);
});

it('retries without MSAA and distinguishes automatic fallback from Light graphics', () => {
  const valid = { isContextLost: () => false };
  const getContext = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce(valid);
  const canvas = { getContext } as unknown as HTMLCanvasElement;
  expect(worldContext(canvas, 1)).toBe(valid);
  expect(getContext.mock.calls.map(([, opts]) => opts.antialias)).toEqual([true, false]);
  getContext.mockClear().mockReturnValue({ isContextLost: () => true });
  expect(() => worldContext(canvas, 2)).toThrow('3D surface unavailable');
  expect(getContext).toHaveBeenCalledTimes(1);
  const { s } = impact('Firecracker');
  expect(runMenu(s, '')).not.toContain('Light graphics');
  expect(runMenu(s, '', '', '', 'Light graphics')).not.toContain('3D unavailable');
  expect(runMenu(s, '', '', '', 'Light graphics · 3D unavailable')).toContain('3D unavailable');
});

it('recycles the compact angled actor sheet on each graphics change', () => {
  const surface = { width: 0, height: 0, getContext: () => ({}) };
  vi.stubGlobal('document', { createElement: () => surface });
  try {
    for (const compact of [true, false, true]) {
      const actors = arcadeActors(undefined, compact);
      expect(surface.width).toBe(compact ? 1344 : 1920);
      expect(surface.height).toBe(surface.width);
      actors.dispose();
      expect(surface.width + surface.height).toBe(0);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
