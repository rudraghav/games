import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setFireLevel } from '@/shared/sound';
import { followFire } from './fire-sound';
import { LoungeWorld } from './lounge-world';
import { layoutFor } from './model/destinations';
import { firePoint, FAR } from './model/fireside';

vi.mock('@/shared/sound', () => ({ setFireLevel: vi.fn(), playSound: vi.fn() }));

const sent = vi.mocked(setFireLevel);
const page = Object.assign(new EventTarget(), { hidden: false });
beforeEach(() => {
  sent.mockClear();
  page.hidden = false;
  vi.stubGlobal('document', page);
});
afterEach(() => vi.unstubAllGlobals());

/** The world, and a way to stand some distance from the fire and say so. */
function byTheFire() {
  const world = new LoungeWorld(layoutFor('salon'));
  const fire = firePoint(world.zone);
  let listen = () => undefined as void;
  const unsubscribe = vi.fn();
  vi.spyOn(world, 'onSpatialChange').mockImplementation((listener) => {
    listen = listener;
    return unsubscribe;
  });
  const stand = (distance: number) => {
    world.position = { x: fire.x, z: fire.z + distance };
    listen();
  };
  return { world, stand, unsubscribe };
}

it('sends the level at once, skips tiny steps, and always reaches silence', () => {
  const { world, stand } = byTheFire();
  world.position = firePoint(world.zone);
  followFire(world);
  expect(sent.mock.calls).toEqual([[1]]);
  stand(2.51);
  expect(sent).toHaveBeenCalledTimes(1);
  stand(FAR - 1);
  const quiet = sent.mock.lastCall![0];
  expect(quiet).toBeGreaterThan(0);
  expect(quiet).toBeLessThan(0.02);
  stand(FAR);
  expect(sent).toHaveBeenLastCalledWith(0);
  stand(FAR + 1);
  expect(sent).toHaveBeenCalledTimes(3);
});

it('goes quiet in a hidden tab and stops for good when you leave', () => {
  const { world, unsubscribe } = byTheFire();
  world.position = firePoint(world.zone);
  const stop = followFire(world);
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(sent).toHaveBeenLastCalledWith(0);
  stop();
  expect(unsubscribe).toHaveBeenCalledOnce();
  const before = sent.mock.calls.length;
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(sent).toHaveBeenCalledTimes(before);
  expect(sent).toHaveBeenLastCalledWith(0);
});
