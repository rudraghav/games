import { Color, InstancedMesh, Scene } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { appearanceCode, jacket, pallor } from '@/games/last-local/actors-wardrobe';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { quiet } from '@/games/last-local/threat-roles';
import { guns } from '@/games/last-local/weapons';

function stage() {
  const s = createArena(
    maps.find((m) => m.id === 'dubai')!,
    guns[0],
    224,
    true,
    true,
  );
  const scene = new Scene();
  const draw = createActors(scene);
  const batches = scene.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
  draw(s, true);
  const solo = batches.map((m) => m.count);
  const signature = () =>
    batches.map((m, i) => ({
      colors: m.instanceColor!.array.slice(solo[i] * 3, m.count * 3),
      transforms: m.instanceMatrix.array.slice(solo[i] * 16, m.count * 16),
    }));
  return { s, draw, batches, signature };
}

it('keeps each destination distinct and mixes fabrics with multiple faces inside one rank', () => {
  const palettes = new Set();
  const codes = Array.from({ length: 80 }, (_, i) => appearanceCode(i + 1));
  for (const { id } of maps) {
    const colors = new Set(codes.map((code) => jacket(id, code)));
    expect(colors.size).toBe(4);
    palettes.add([...colors].join());
    for (const coat of colors) {
      expect(
        new Set(codes.filter((code) => jacket(id, code) === coat).map(pallor)).size,
      ).toBeGreaterThan(1);
    }
  }
  expect(palettes.size).toBe(maps.length);
});

it('varies the rendered silhouette while keeping identity stable through culling and reduced motion', () => {
  const { s, draw, batches, signature } = stage();
  spawn(s, 'walker', s.player);
  const actor = s.enemies[0];
  const first = actor.id;
  draw(s, true);
  const before = signature();
  const shapes = new Set();
  const face = new Color();
  for (let i = 0; i < 32; i++) {
    actor.id = first + i;
    draw(s, true);
    shapes.add(batches.map((m) => m.count).join());
    const forms = batches.find((m) => m.name.endsWith('forms'))!;
    const colors = new Set<number>();
    for (let i = 0; i < forms.count; i++) {
      forms.getColorAt(i, face);
      colors.add(face.getHex());
    }
    const worn = (paint: string | number) =>
      new Color(paint).lerp(new Color(quiet.color), quiet.share).getHex();
    expect(colors.has(worn(pallor(appearanceCode(actor.id))))).toBe(true);
    expect(colors.has(worn(jacket(s.map.id, appearanceCode(actor.id))))).toBe(true);
  }
  expect(shapes.size).toBeGreaterThanOrEqual(5);
  s.enemies = [];
  draw(s);
  s.time += 10;
  s.enemies = [{ ...actor, id: first }];
  draw(s, true);
  expect(signature()).toEqual(before);
});

it('fits even 125 close-up figures per role in the existing batches with no truncated gear', () => {
  const { s, draw, batches } = stage();
  const buffers = batches.map((m) => m.instanceMatrix);
  const full = new Set();
  for (const kind of ['walker', 'runner', 'brute', 'spitter', 'charger'] as const) {
    s.enemies = [];
    for (let i = 0; i < 125; i++) spawn(s, kind, s.player);
    for (const map of maps) {
      s.map = map;
      draw(s);
      for (const m of batches)
        if (!m.name.endsWith('player marker') && m.count >= m.instanceMatrix.count)
          full.add(kind + ' ' + map.id + ' ' + m.name);
    }
  }
  expect(full).toEqual(new Set());
  expect(batches).toHaveLength(11);
  for (const [i, m] of batches.entries()) expect(m.instanceMatrix).toBe(buffers[i]);
});
