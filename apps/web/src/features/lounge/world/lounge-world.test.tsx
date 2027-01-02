import { describe, expect, it } from 'vitest';
import { LoungeWorld } from './lounge-world';
import { layoutFor } from './model/destinations';
import { PEER_TIMEOUT_MS } from './model/presence';

// Where someone stands and the live service's list of who is here arrive separately, in any order.
const ravi = { id: 'ravi', name: 'Ravi', avatar: 1, frame: null };
function room() {
  const world = new LoungeWorld(layoutFor('beach'));
  world.selfId = 'me';
  world.setPresenceKeys(['me']);
  world.setPeople([ravi], false);
  const here = { ...world.position, seat: null, held: null };
  return { world, here };
}

describe('people arriving and leaving', () => {
  it('keeps someone who spoke before the list had them, though they never move again', () => {
    const { world, here } = room();
    world.receive('ravi', here, 0);
    expect(world.shown('ravi')).toBe(true);
    // Someone else came or went: this list was made before Ravi was on it.
    world.setPresenceKeys(['me', 'nila']);
    expect(world.shown('ravi')).toBe(true);
    world.setPresenceKeys(['me', 'nila', 'ravi']);
    world.tick(PEER_TIMEOUT_MS * 3, 0.02, false);
    expect(world.shown('ravi')).toBe(true);
  });

  it('keeps them through a people list that was read before they came in', () => {
    const { world, here } = room();
    world.setPeople([], false);
    world.receive('ravi', here, 0);
    world.setPresenceKeys(['me']);
    world.setPeople([], false);
    expect(world.shown('ravi')).toBe(false);
    world.setPeople([ravi], false);
    expect(world.shown('ravi')).toBe(true);
  });

  it('removes someone at once when a list that had them no longer does', () => {
    const { world, here } = room();
    world.receive('ravi', here, 0);
    world.setPresenceKeys(['me', 'ravi']);
    world.setPresenceKeys(['me']);
    expect(world.shown('ravi')).toBe(false);
  });

  it('lets go of a voice no list ever confirms, such as a last message after leaving', () => {
    const { world, here } = room();
    world.setPresenceKeys(['me', 'ravi']);
    world.receive('ravi', here, 0);
    world.setPresenceKeys(['me']);
    world.receive('ravi', here, 10);
    world.tick(PEER_TIMEOUT_MS, 0.02, false);
    expect(world.peers.has('ravi')).toBe(true);
    world.tick(11 + PEER_TIMEOUT_MS, 0.02, false);
    expect(world.peers.has('ravi')).toBe(false);
  });

  // Refreshing the page: the new visit speaks, the old visit ends, and only then is the new one listed.
  it('brings back someone whose old visit ended after they came in again', () => {
    const { world, here } = room();
    world.setPresenceKeys(['me', 'ravi']);
    world.receive('ravi', here, 0);
    world.setPresenceKeys(['me']);
    expect(world.shown('ravi')).toBe(false);
    world.tick(1400, 0.02, false);
    world.setPresenceKeys(['me', 'ravi']);
    expect(world.shown('ravi')).toBe(true);
    world.tick(PEER_TIMEOUT_MS * 3, 0.02, false);
    expect(world.shown('ravi')).toBe(true);
  });

  it('believes the first position of a new visit, however far from the old one', () => {
    const { world, here } = room();
    const bounds = world.zone.bounds;
    const far = { ...here, x: here.x > (bounds.minX + bounds.maxX) / 2 ? bounds.minX : bounds.maxX };
    world.setPresenceKeys(['me', 'ravi']);
    world.receive('ravi', far, 0);
    world.receive('ravi', here, 100); // too far to walk in that time: the old visit is still listed
    world.setPresenceKeys(['me']);
    world.setPresenceKeys(['me', 'ravi']);
    expect(world.peers.get('ravi')?.accepted).toMatchObject({ x: here.x, z: here.z });
    world.receive('ravi', far, 200);
    expect(world.peers.get('ravi')?.accepted).toMatchObject({ x: far.x, z: far.z });
  });

  it('does not bring back someone removed, a cleared room, or an old position', () => {
    for (const end of ['removed', 'cleared', 'old'] as const) {
      const { world, here } = room();
      world.setPresenceKeys(['me', 'ravi']);
      world.receive('ravi', here, 0);
      world.setPresenceKeys(end === 'cleared' ? [] : ['me']);
      if (end === 'removed') world.forget('ravi');
      if (end === 'old') world.tick(PEER_TIMEOUT_MS + 1, 0.02, false);
      world.setPresenceKeys(['me', 'ravi']);
      expect(world.peers.has('ravi'), end).toBe(false);
    }
  });
});
