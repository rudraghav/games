import { Group, Raycaster, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { arcadeCabinet } from '@/features/lounge/world/arcade-cabinet';
import {
  approach,
  cabinetOf,
  call,
  challenge,
  interested,
  nearby,
  nextFrame,
  offers,
  seedFor,
} from '@/features/lounge/world/arcade-relay';
import { LoungeWorld } from '@/features/lounge/world/lounge-world';
import { layoutFor } from '@/features/lounge/world/model/destinations';
import { isFree } from '@/features/lounge/world/model/navigation';
import { EARSHOT } from '@/features/lounge/world/model/presence';
import { BroadcastPresence } from '@/features/lounge/world/transport';
import { grass } from '@/games/last-local/maps';
import { createState, step } from '@/games/last-local/simulation';
import { projectRun, readRun } from '@/games/last-local/spectator';
import { guns } from '@/games/last-local/weapons';
import { destinations } from '@/shared/lounge-path';

const run = 'run-123';
const invite = { id: run, userId: 'host', body: call, sentAt: 500 };
const position = { ...approach, seat: null, held: null };
const person = (id: string) => ({ id, name: id, avatar: 0, frame: null });
function room(...ids: string[]) {
  const world = new LoungeWorld();
  world.setProfile(person('viewer'));
  world.setPeople(ids.map(person), false);
  world.setPresenceKeys(ids);
  world.walkTo(approach, true);
  for (const id of ids) world.receive(id, position, 0);
  return world;
}

describe('Last Local arcade invitations', () => {
  it('retains only the latest exact invitation per host, most recent four first', () => {
    const world = room('a', 'b', 'c', 'd', 'e');
    for (const userId of ['a', 'b', 'c', 'd', 'e']) {
      world.hear({ ...invite, userId, id: userId }, 0);
    }
    world.hear({ ...invite, userId: 'b', id: 'race', body: challenge }, 1);
    world.hear({ ...invite, userId: 'a', id: 'ordinary', body: call + ' extra' }, 2);
    const history = [...world.heard];
    expect(offers(world, 500).map((o) => o.id)).toEqual(['race', 'e', 'd', 'c']);
    expect(world.heard).toEqual(history);
  });
  it('rechecks server membership, presence, earshot, blocking and mute after a bubble arrives', () => {
    const world = room('host');
    expect(world.hear(invite, 0)).toBe(true);
    world.receive('stranger', position, 0);
    expect(nearby(world, 'stranger')).toBe(false);
    expect(world.hear({ ...invite, userId: 'stranger' }, 0)).toBe(false);
    world.position.x = approach.x - EARSHOT;
    expect(offers(world, 500)).toEqual([invite]);
    world.position.x -= 0.01;
    expect(offers(world, 500)).toEqual([]);
    world.walkTo(approach, true);
    world.mute('host', true);
    expect(offers(world, 500)).toEqual([]);
    world.mute('host', false);
    world.block('host', true);
    expect(offers(world, 500)).toEqual([]);
    world.block('host', false);
    expect(offers(world, 500)).toEqual([invite]);
    world.setPresenceKeys([]);
    expect(offers(world, 500)).toEqual([]);
  });
  it('expires after two minutes and tolerates at most thirty seconds of clock skew', () => {
    const world = room('host');
    world.hear(invite, 0);
    expect(offers(world, 469)).toEqual([]);
    expect(offers(world, 470)).toEqual([invite]);
    expect(offers(world, 620)).toEqual([invite]);
    expect(offers(world, 621)).toEqual([]);
  });
  it('replays the same opening horde from the accepted bubble ID', () => {
    function opening(id: string) {
      const state = createState(grass, guns[0], seedFor(id), true);
      const idle = {
        mx: 0,
        my: 0,
        ax: 1,
        ay: 0,
        fire: false,
        interact: false,
        swap: false,
        reload: false,
      };
      for (let i = 0; i < 180; i++) step(state, idle, 1 / 60);
      expect(state.enemies.length).toBeGreaterThan(0);
      return projectRun(state);
    }
    expect(seedFor(run)).toBe(1258125691);
    const first = opening(run);
    expect(opening(invite.id)).toEqual(first);
    expect(opening('run-124')).not.toEqual(first);
  });
});

describe('Last Local arcade radar', () => {
  const frame = projectRun(createState(grass, guns[0], seedFor(run), true));
  it('rejects malformed watch requests, replays, stale runs and invalid projections', () => {
    expect(interested({ run, watch: true }, run)).toBe(true);
    for (const bad of [
      null,
      3,
      { run, watch: 1 },
      { run, watch: true, name: 'extra' },
      { run: 'other', watch: true },
    ]) {
      expect(interested(bad, run)).toBe(false);
      expect(nextFrame(bad, run, 1)).toBeNull();
    }
    const packet = { run, seq: 3, frame };
    expect(nextFrame(packet, run, 1)).toEqual({ seq: 3, frame });
    expect(nextFrame(packet, 'other', 1)).toBeNull();
    expect(nextFrame({ ...packet, extra: true }, run, 1)).toBeNull();
    for (const seq of [0, 1, 2, '3', 3.5, NaN, Infinity, 10000001]) {
      expect(nextFrame({ ...packet, seq }, run, 2)).toBeNull();
    }
    for (const bad of [null, [], { ...frame, hp: -1 }, { ...frame, name: 'extra' }]) {
      const candidate = nextFrame({ ...packet, frame: bad }, run, 1);
      expect(readRun(candidate?.frame)).toBeNull();
    }
  });
  it('relays a watch request and frames within one zone, independent of presence and unsubscribe', async () => {
    const topic = 'arcade-' + crypto.randomUUID();
    const host = new BroadcastPresence(topic);
    const viewer = new BroadcastPresence(topic);
    const away = new BroadcastPresence(topic + '-elsewhere');
    const foreign = vi.fn(),
      received = vi.fn(),
      active = vi.fn(),
      events = vi.fn();
    let seq = 0;
    host.observeRadar((value) => {
      if (interested(value, run)) host.radar({ run, seq: ++seq, frame });
    });
    away.observeRadar(foreign);
    const unsubscribe = viewer.observeRadar(received);
    viewer.observeRadar(active);
    viewer.subscribe(events);
    try {
      await host.join('host', position);
      await viewer.join('viewer', position);
      await away.join('away', position);
      await vi.waitFor(() =>
        expect(events).toHaveBeenCalledWith(
          expect.objectContaining({ kind: 'state', userId: 'host' }),
        ),
      );
      events.mockClear();
      viewer.radar({ run: 'other', watch: true });
      viewer.radar({ run, watch: true });
      await vi.waitFor(() => expect(received).toHaveBeenCalledWith({ run, seq: 1, frame }));
      unsubscribe();
      viewer.radar({ run, watch: true });
      await vi.waitFor(() => expect(active).toHaveBeenCalledWith({ run, seq: 2, frame }));
      expect(received).toHaveBeenCalledTimes(1);
      expect(foreign).not.toHaveBeenCalled();
      expect(events).not.toHaveBeenCalled();
    } finally {
      await Promise.all([host.leave(), viewer.leave(), away.leave()]);
    }
  });
});

describe('Last Local cabinet', () => {
  it.each(destinations)(
    'allows a walk from spawn to the controls and blocks the cabinet footprint in %s',
    (id) => {
      const zone = layoutFor(id);
      const world = new LoungeWorld(zone);
      // Rooms seen from above paint the cabinet somewhere of their own, north of where you stand.
      const stand = cabinetOf(world);
      const cabinet = zone.arcade ? { x: stand.x, z: stand.z - 1.7 } : { x: 17.3, z: stand.z };
      expect(isFree(zone, stand)).toBe(true);
      expect(isFree(zone, cabinet)).toBe(false);
      expect(world.walkTo(stand, false)).toBe(true);
      expect(world.walkTo(stand, true)).toBe(true);
      expect(Math.hypot(world.position.x - stand.x, world.position.z - stand.z)).toBeLessThan(0.3);
    },
  );
  it('picks the actual cabinet from the approach and removes it when leaving', () => {
    const context = new Proxy(
      { createRadialGradient: () => ({ addColorStop: vi.fn() }) } as Record<string, unknown>,
      { get: (target, key: string) => target[key] ?? vi.fn() },
    );
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
    try {
      const cabinet = arcadeCabinet();
      const scene = new Group();
      scene.add(cabinet.group);
      scene.updateMatrixWorld(true);
      const eye = new Vector3(approach.x, 1.5, approach.z);
      expect(cabinet.hit(new Raycaster(eye, new Vector3(1, 0, 0)))).toBe(true);
      expect(cabinet.hit(new Raycaster(eye, new Vector3(-1, 0, 0)))).toBe(false);
      cabinet.dispose();
      expect(scene.children).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
