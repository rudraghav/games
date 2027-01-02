import { expect, it } from 'vitest';
import { Mesh, Scene, Vector3 } from 'three';
import { maps } from '@/games/last-local/maps';
import { buildSet } from '@/games/last-local/scenery';
import { asianScenes } from '@/games/last-local/scenery-asia';
import { Kit } from '@/games/arcade-kit/scenery-kit';
import { shadeGeometry, shadowWidth } from '@/games/last-local/scenery-shadow';
import { barrier } from '@/games/last-local/scenery-stations';

it('batches each district and its stations separately from the detachable gate', () => {
  for (const map of maps) {
    const scene = new Scene();
    const original = JSON.stringify(map);
    buildSet(scene, map);
    expect(scene.children, map.id).toHaveLength(2);
    const meshes = scene.children as Mesh[];
    const triangles = meshes.reduce((n, mesh) => n + mesh.geometry.index!.count / 3, 0);
    expect(triangles, map.id).toBeLessThan(54000);
    const gate = barrier(scene, map);
    expect(gate, map.id).toHaveLength(2);
    const { x, y, w, h } = map.gate;
    for (const part of gate as Mesh[]) {
      part.geometry.computeBoundingBox();
      const bounds = part.geometry.boundingBox!;
      expect(bounds.min.x, map.id).toBeGreaterThanOrEqual(x - w / 2 - 0.01);
      expect(bounds.max.x, map.id).toBeLessThanOrEqual(x + w / 2 + 0.01);
      expect(bounds.min.z, map.id).toBeGreaterThanOrEqual(y - h / 2 - 0.01);
      expect(bounds.max.z, map.id).toBeLessThanOrEqual(y + h / 2 + 0.01);
    }
    for (const { geometry } of meshes) {
      expect(geometry.attributes.position.count, map.id).toBeLessThan(65536);
      expect(geometry.attributes.position.array.every(Number.isFinite), map.id).toBe(true);
    }
    expect(JSON.stringify(map)).toBe(original);
  }
});

it.each(['wedding', 'tokyo', 'dubai', 'bali'])(
  'varies the actual geometry of repeated %s stalls or boats',
  (id) => {
    const sizes = [0, 1].map((variant) => {
      const k = new Kit();
      k.place(10, 10);
      asianScenes[id][1](k, variant);
      const scene = new Scene();
      k.flush(scene);
      return (scene.children[0] as Mesh).geometry.attributes.position.count;
    });
    expect(sizes[0]).not.toBe(sizes[1]);
  },
);

it('casts the canopy onto both the ground and the counter below without darkening the roof', () => {
  const scene = new Scene();
  const k = new Kit();
  k.place(10, 10);
  k.box(0xffffff, 0, 0.25, 0, 1, 0.5, 1);
  k.box(0xffffff, 0, 2, 0, 3, 0.3, 3);
  k.flush(scene);
  const geometry = (scene.children[0] as Mesh).geometry;
  const { position, color, normal } = geometry.attributes;
  const before = color.clone();
  const depth = shadeGeometry(geometry, new Vector3(0, 1, 0));
  expect(depth[10 * 16 * shadowWidth + 10 * 16]).toBeCloseTo(2.15);
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i) < 0.9) continue;
    if (position.getY(i) < 1) expect(color.getX(i)).toBeLessThan(before.getX(i));
    else expect(color.getX(i)).toBe(before.getX(i));
  }
});
