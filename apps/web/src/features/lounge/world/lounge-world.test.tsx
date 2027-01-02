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
});
