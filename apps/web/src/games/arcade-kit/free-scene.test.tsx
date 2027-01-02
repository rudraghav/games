import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { collectResources, freeScenes } from './free-scene';

it('frees a shared material, its picture and a shared shape once across scenes', () => {
  const picture = new T.Texture();
  const material = new T.MeshStandardMaterial({ map: picture });
  const shape = new T.BoxGeometry();
  const other = new T.MeshBasicMaterial();
  const world = new T.Scene();
  const hands = new T.Scene();
  const group = new T.Group();
  group.add(new T.Mesh(shape, material), new T.Mesh(shape, [material, other]));
  world.add(group);
  hands.add(new T.Mesh(shape, material));
  const disposals = [picture, material, shape, other].map((item) => vi.spyOn(item, 'dispose'));

  freeScenes(world, hands);
  for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1);
  expect(world.children).toHaveLength(0);
  expect(hands.children).toHaveLength(0);
});

it('leaves the shape every sprite shares alone, and frees the sprite material and picture', () => {
  const picture = new T.Texture();
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: picture }));
  const scene = new T.Scene();
  scene.add(sprite);
  const resources = collectResources(scene);
  expect(resources).toEqual(new Set([sprite.material, picture]));
  expect(resources.has(sprite.geometry)).toBe(false);
});

it('also lists instanced meshes, points and lights', () => {
  const crowd = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2);
  const sparks = new T.Points(new T.BufferGeometry(), new T.PointsMaterial());
  const sun = new T.DirectionalLight();
  const scene = new T.Scene();
  scene.add(crowd, sparks, sun);
  const resources = collectResources(scene);
  for (const item of [crowd, crowd.geometry, crowd.material, sparks.geometry, sparks.material, sun])
    expect(resources.has(item)).toBe(true);
  expect(resources.size).toBe(6);
});
