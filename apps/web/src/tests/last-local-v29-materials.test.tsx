import { DataTexture, Mesh, MeshLambertMaterial, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { asianScenes } from '@/games/last-local/scenery-asia';
import { europeScenes } from '@/games/last-local/scenery-europe';
import { nightScenes } from '@/games/last-local/scenery-night';
import { worldScenes } from '@/games/last-local/scenery-world';
import { Kit, finish } from '@/games/arcade-kit/scenery-kit';
import { surfaces } from '@/games/arcade-kit/scenery-surfaces';
import { districtLight } from '@/games/last-local/district-light';
import { bake } from '@/games/last-local/scenery-bake';

it('maps multiple finishes onto each district’s own models without crossing atlas seams', () => {
  const districts = { ...asianScenes, ...europeScenes, ...nightScenes, ...worldScenes };
  const seen = new Set<number>();
  for (const map of maps) {
    const kit = new Kit(),
      scene = new Scene();
    for (const model of districts[map.id]) model(kit);
    kit.flush(scene);
    const mesh = scene.getObjectByName('Scenery') as Mesh;
    const { uv, position } = mesh.geometry.attributes;
    expect(uv.normalized).toBe(true);
    expect(uv.count).toBe(position.count);
    expect(uv.array).toBeInstanceOf(Uint8Array);
    const materials = new Set<number>();
    const ids = mesh.geometry.index!.array;
    let seam = false;
    const tile = (v: number) => (uv.array[v * 2] >> 6) + 4 * (uv.array[v * 2 + 1] >> 6);
    for (let j = 0; j < ids.length; j += 3) {
      const t = tile(ids[j]);
      if (t !== tile(ids[j + 1]) || t !== tile(ids[j + 2])) seam = true;
      if (t) materials.add(t);
      seen.add(t);
    }
    expect(seam, map.id).toBe(false);
    expect(materials.size, map.id).toBeGreaterThanOrEqual(2);
  }
  expect(seen).toEqual(new Set(Object.values(surfaces)));
});

it('preserves wood grain in the offline bake and retires the texture with its material', () => {
  const scene = new Scene(),
    kit = new Kit();
  kit.box(finish(0xa25f31, 'timber'), 0, 0.2, 0, 3.6, 0.4, 2.4);
  kit.flush(scene);
  const material = (scene.children[0] as Mesh).material as MeshLambertMaterial;
  expect(material.map).toBeInstanceOf(DataTexture);
  expect(material.map!.generateMipmaps).toBe(true);
  const disposed = vi.fn();
  material.map!.addEventListener('dispose', disposed);
  const pixels = new Uint8ClampedArray(72 * 36 * 4);
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        createImageData: () => ({ data: pixels }),
        putImageData: () => {},
      }),
    }),
  });
  try {
    bake(scene, districtLight(maps[0], 'ink'), { x: -1, y: -0.5, w: 2, h: 1 });
    const red = pixels.filter((_, i) => i % 4 === 0);
    expect(Math.min(...red)).toBeGreaterThan(0);
    expect(Math.max(...red) - Math.min(...red)).toBeGreaterThan(12);
  } finally {
    vi.unstubAllGlobals();
    material.dispose();
  }
  expect(disposed).toHaveBeenCalledOnce();
});
