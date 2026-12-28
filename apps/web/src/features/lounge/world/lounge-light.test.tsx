import { expect, it, vi } from 'vitest';
import { Matrix4, PerspectiveCamera, Texture } from 'three';
import { roomLights } from './lounge-light';
import { layoutFor } from './model/destinations';
import { SalonNook } from './salon-nook';
it.each(['frat', 'dunes', 'salon', 'garden'] as const)(
  'uses one light batch and stable reduced-motion colours in %s',
  (id) => {
    const lamps = layoutFor(id).lamps;
    const glow = new Texture(),
      camera = new PerspectiveCamera();
    const lights = roomLights(id, lamps, glow),
      m = lights.mesh;
    const bonus = id === 'frat' ? 3 : id === 'dunes' ? 4 : 0;
    expect(m.count).toBe(lamps.length + bonus);
    lights.update(camera, 0, true, false, 0.7);
    const matrices = m.instanceMatrix.version,
      version = m.instanceColor!.version,
      colours = m.instanceColor!.array.slice();
    lights.update(camera, 32, true, false, 0.7);
    expect(m.instanceColor!.version).toBe(version);
    expect(m.instanceMatrix.version).toBe(matrices);
    lights.update(camera, 33, true, true, 0.7);
    if (bonus) expect(m.instanceColor!.array).not.toEqual(colours);
    const ground = new Matrix4(),
      rotated = new Matrix4();
    m.getMatrixAt(m.count - 1, ground);
    camera.rotation.set(-1, 0.6, 0);
    lights.update(camera, 33, true, true, 0.7);
    m.getMatrixAt(m.count - 1, rotated);
    expect(rotated.equals(ground)).toBe(!!bonus);
    expect(m.instanceMatrix.version).toBeGreaterThan(matrices);
    const dispose = vi.fn();
    m.addEventListener('dispose', dispose);
    m.geometry.addEventListener('dispose', dispose);
    m.material.addEventListener('dispose', dispose);
    lights.dispose();
    expect(dispose).toHaveBeenCalledTimes(3);
  },
);
it('leaves fireplace art untouched in rooms without a hearth', () => {
  const fire = new Texture(),
    other = new Texture();
  const nook = new SalonNook(layoutFor('reef'), {
    fire,
    nook: new Texture(),
    jukebox: new Texture(),
    glow: other,
    guestbook: new Texture(),
  });
  nook.update(440, false, 0.55);
  expect(nook.group.children).toHaveLength(2);
  expect(fire.offset.x).toBe(0);
  expect(fire.repeat.x).toBe(1);
  nook.dispose();
});
