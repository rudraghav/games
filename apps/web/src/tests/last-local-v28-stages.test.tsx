import { Mesh, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Kit } from '@/games/arcade-kit/scenery-kit';
import { maps } from '@/games/last-local/maps';
import { buildEventStages } from '@/games/last-local/event-stages';
import { lightEvent } from '@/games/last-local/event-light';

it('keeps both faces of a folded petal visible to the top-down and WebGL cameras', () => {
  const scene = new Scene(),
    kit = new Kit();
  kit.petal(0xff3680, 0, 0, 0, 1, 0.2, 2, 0);
  kit.flush(scene);
  const g = (scene.children[0] as Mesh).geometry;
  const { position, normal } = g.attributes;
  const ids = g.index!.array;
  const vertex = (i: number) => new Vector3().fromBufferAttribute(position, ids[i]);
  for (let i = 0; i < ids.length; i += 3) {
    const edge = vertex(i + 1).sub(vertex(i));
    expect(edge.cross(vertex(i + 2).sub(vertex(i))).y).toBeGreaterThan(0);
  }
  const rib = [];
  for (let i = 0; i < position.count; i++)
    if (position.getX(i) === 0 && position.getY(i) > 0) rib.push(normal.getX(i));
  expect(Math.min(...rib)).toBeLessThan(-0.2);
  expect(Math.max(...rib)).toBeGreaterThan(0.2);
});

it('centres every wedding pulse on a physical light and keeps the fans inside the playable floor', () => {
  const a = maps.find((a) => a.id === 'wedding')!,
    h = a.hazards[0];
  const scene = new Scene(),
    kit = new Kit();
  buildEventStages(kit, a);
  kit.flush(scene);
  for (const { geometry } of scene.children as Mesh[]) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(min.x).toBeGreaterThanOrEqual(h.x - h.w / 2 - 0.001);
    expect(max.x).toBeLessThanOrEqual(h.x + h.w / 2 + 0.001);
    expect(min.z).toBeGreaterThanOrEqual(h.y - h.h / 2 - 0.001);
    expect(max.z).toBeLessThanOrEqual(h.y + h.h / 2 + 0.001);
  }
  const pos = (scene.getObjectByName('Scenery lights') as Mesh).geometry.attributes.position;
  let pulses = 0;
  lightEvent(a.id, h, true, 1, false, (x, z, y, w, d) => {
    if (w !== d) return;
    let nearest = Infinity;
    for (let i = 0; i < pos.count; i++)
      nearest = Math.min(nearest, Math.hypot(x - pos.getX(i), z - pos.getZ(i)));
    expect(nearest).toBeLessThan(0.1);
    pulses++;
  });
  expect(pulses).toBe(4 + 12 + 1);
});
