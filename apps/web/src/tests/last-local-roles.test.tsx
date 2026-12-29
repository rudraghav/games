import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { grade, treatments } from '@/games/last-local/direction';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { roles } from '@/games/last-local/threat-roles';
import type { EnemyKind } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';
import { tilt } from '@/games/last-local/world';

const kinds = Object.keys(roles) as EnemyKind[];

it('gives every enemy type its own edge and keeps walkers the quietest', () => {
  expect(new Set(kinds.map((k) => roles[k].edge)).size).toBe(kinds.length);
  for (const kind of kinds.filter((k) => k !== 'walker')) {
    expect(roles[kind].width).toBeGreaterThan(1.5 * roles.walker.width);
    expect(roles[kind].strength).toBeGreaterThan(roles.walker.strength);
  }
});

it('edges each 3D enemy in its own colour, just behind the body and larger than it', () => {
  const s = createArena(maps[0], guns[0], 224, true, true);
  const scene = new Scene();
  const draw = createActors(scene);
  const mesh = (name: string) => scene.getObjectByName('Figures · ' + name) as InstancedMesh;
  draw(s, true);
  expect(mesh('form edges').count).toBe(0);
  const bodies = mesh('forms').count;
  const seen = new Set<number>();
  for (const kind of kinds) {
    s.enemies = [];
    spawn(s, kind, { x: s.player.x + 3, y: s.player.y });
    draw(s, true);
    const edge = mesh('form edges');
    expect(edge.count, kind).toBeGreaterThan(0);
    const color = new Color();
    edge.getColorAt(0, color);
    seen.add(color.getHex());
    // Moving straight away from the camera leaves an edge in place on screen, so each one must
    // sit 0.3 behind a body part of the same shape and be a little larger.
    const camera = new Vector3(0, tilt, Math.sqrt(1 - tilt * tilt));
    const at = (from: InstancedMesh, i: number) => {
      const m = new Matrix4();
      from.getMatrixAt(i, m);
      return {
        place: new Vector3().setFromMatrixPosition(m),
        span: new Vector3().setFromMatrixColumn(m, 0).length(),
      };
    };
    const parts = Array.from({ length: mesh('forms').count - bodies }, (_, i) =>
      at(mesh('forms'), bodies + i),
    );
    for (let i = 0; i < edge.count; i++) {
      const rim = at(edge, i);
      rim.place.addScaledVector(camera, 0.3);
      expect(
        parts.some((part) => part.place.distanceTo(rim.place) < 0.002 && part.span < rim.span),
        kind + ' ' + i,
      ).toBe(true);
    }
  }
  expect(seen.size).toBe(kinds.length);
});

it('brightens every look before adding contrast, so no arena sinks to black', () => {
  for (const map of maps) {
    const { filter } = treatments[grade(map.id, 'auto')];
    const value = (name: string) => Number(filter.match(new RegExp(name + '\\(([\\d.]+)\\)'))![1]);
    expect(filter.startsWith('brightness'), map.id).toBe(true);
    // The darkest authored floors sit near 8% grey. They must stay above 5%.
    const floor = (0.08 * value('brightness') - 0.5) * value('contrast') + 0.5;
    expect(floor, map.id).toBeGreaterThan(0.05);
  }
});
