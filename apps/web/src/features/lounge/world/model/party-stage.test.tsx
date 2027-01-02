import { describe, expect, it, vi } from 'vitest';
import type { PartyTable } from '@games/api-client';
import { destinations } from '@/shared/lounge-path';
import { LoungeWorld } from '../lounge-world';
import { levelOf, PORTRAIT_YAW, safeCentreTarget, tiltFor, toScreenOffset } from './camera';
import { fitTableButton } from './declutter';
import { centre, layoutFor } from './destinations';
import { inFrontOf } from './layout';
import { walkDirection } from './map-keys';
import { isFree } from './navigation';
import { formation } from './party-groups';
import {
  approachPartyTable,
  partyEnter,
  partyFrame,
  partyLabels,
  partyPick,
  partyScene,
  partySigns,
  ringMates,
} from './party-stage';

const me = { id: 'self', name: 'Asha', avatar: 0, frame: null };
const guest = { id: 'guest', name: 'Jon', avatar: 2, frame: null };
const actions = () => ({ onLandmark: vi.fn(), onPerson: vi.fn(), onTable: vi.fn() });

const primary: PartyTable = {
  id: 'private-id',
  gameId: 'uno',
  capacity: 4,
  seated: 2,
  status: 'lobby',
  joined: true,
  mySeat: true,
  canClose: false,
  slot: 0,
};
const side: PartyTable = {
  ...primary,
  id: 'second-id',
  slot: 2,
  gameId: 'housie',
  capacity: 20,
  seated: 8,
  status: 'playing',
};

describe('private party map', () => {
  it.each([
    [320, 370],
    [390, 512],
    [768, 420],
    [1440, 750],
    [740, 212],
  ])('frames the avatar and landmark clear of controls at %i by %i', (width, height) => {
    const world = new LoungeWorld(layoutFor('garden'));
    const size = { width, height };
    const insets =
      width < 600
        ? { top: 64, bottom: 16, left: 16, right: 16 }
        : { top: 16, bottom: 16, left: 16, right: 64 };
    const { ppu, pan, yaw, floor } = partyFrame(world, size, insets);
    expect(levelOf(ppu)).toBe('room');
    expect(levelOf(floor)).toBe('far');
    expect(yaw).toBe(width < 700 && width < height ? PORTRAIT_YAW : 0);
    const view = { yaw, tilt: tiltFor(ppu) };
    const origin = safeCentreTarget(size, insets, world.position, ppu, view);
    const target = { x: origin.x + pan.x, z: origin.z + pan.z };
    for (const point of [world.position, centre]) {
      const offset = toScreenOffset(point, target, ppu, view);
      expect(width / 2 + offset.x).toBeGreaterThan(insets.left + 22);
      expect(width / 2 + offset.x).toBeLessThan(width - insets.right - 22);
      expect(height / 2 + offset.y).toBeGreaterThan(insets.top + 22);
      expect(height / 2 + offset.y).toBeLessThan(height - insets.bottom - 22);
    }
  });

  it.each([
    [390, 512],
    [768, 420],
    [1440, 750],
  ])('shows everyone in your circle, whole, at %i by %i', (width, height) => {
    const world = new LoungeWorld(layoutFor('frat'));
    const size = { width, height };
    const insets = { top: 64, bottom: 16, left: 16, right: 16 };
    const places = formation(world.zone, world.position, 5);
    const alone = partyFrame(world, size, insets);
    const { ppu, pan, yaw } = partyFrame(world, size, insets, places);
    expect(ppu).toBeLessThanOrEqual(alone.ppu);
    const view = { yaw, tilt: tiltFor(ppu) };
    const origin = safeCentreTarget(size, insets, world.position, ppu, view);
    const target = { x: origin.x + pan.x, z: origin.z + pan.z };
    const face = ppu * 0.57;
    for (const place of places) {
      const offset = toScreenOffset(place, target, ppu, view);
      expect(width / 2 + offset.x - face).toBeGreaterThan(insets.left);
      expect(width / 2 + offset.x + face).toBeLessThan(width - insets.right);
    }
  });

  it('counts only the people standing in your own ring', () => {
    const world = new LoungeWorld(layoutFor('garden'));
    const { x, z } = world.position;
    vi.spyOn(world, 'people').mockReturnValue(
      [
        { id: 'near', x: x + 2, z },
        { id: 'far', x: x + 20, z },
        { id: 'also far', x: x + 21, z },
        { id: 'stranger', x: x - 1, z },
      ].map((p) => ({ ...p, name: p.id })) as never,
    );
    const group = (hostId: string, memberIds: string[]) => ({ hostId, memberIds, open: true });
    const ring = (groups: Parameters<typeof ringMates>[1]) =>
      ringMates(world, groups, 0).map((p) => p.id);
    expect(ring([group(world.selfId, [world.selfId, 'near', 'far'])])).toEqual([
      world.selfId,
      'near',
    ]);
    expect(ring([group('near', ['near', 'stranger'])])).toEqual([]);
    // You have walked off for a drink, or nobody has come over yet.
    expect(ring([group(world.selfId, [world.selfId, 'far'])])).toEqual([]);
    expect(ring([group(world.selfId, [world.selfId, 'far', 'also far'])])).toEqual([]);
  });

  it.each([320, 390, 768, 1024, 1440])(
    'fits the table button inside the map at %i pixels',
    (width) => {
      const size = { width, height: 360 };
      const insets =
        width < 600
          ? { top: 64, right: 16, bottom: 16, left: 16 }
          : { top: 16, right: 64, bottom: 16, left: 16 };
      for (const x of [0, width / 2, width]) {
        const label = fitTableButton({ x, y: 160 }, 204, size, insets)!;
        expect(label.x - 102).toBeGreaterThanOrEqual(insets.left);
        expect(label.x + 102).toBeLessThanOrEqual(width - insets.right);
      }
      expect(fitTableButton({ x: 20, y: 20 }, 204, size, insets)).toBeNull();
      expect(fitTableButton({ x: 20, y: 350 }, 204, size, insets)).toBeNull();
      expect(fitTableButton({ x: -20, y: 160 }, 204, size, insets)).toBeNull();
    },
  );

  it('follows screen directions after turning a phone and stops at the pond', () => {
    const world = new LoungeWorld(layoutFor('garden'));
    world.setYaw(PORTRAIT_YAW);
    const { x } = world.position;
    for (const [arrow, letter, way] of [
      ['ArrowUp', 'w', 'up'],
      ['ArrowDown', 's', 'down'],
      ['ArrowLeft', 'a', 'left'],
      ['ArrowRight', 'd', 'right'],
    ])
      for (const key of [arrow, letter, letter.toUpperCase()]) expect(walkDirection(key)).toBe(way);
    expect(walkDirection('Enter')).toBeUndefined();
    expect(walkDirection(undefined)).toBeUndefined();
    world.press(walkDirection('ArrowDown')!, true);
    for (let frame = 0; frame < 100; frame++) {
      world.tick(frame * 20, 0.02, false);
      expect(isFree(world.zone, world.position)).toBe(true);
    }
    world.releaseKeys();
    expect(world.position.x).toBeLessThan(x);
    expect(world.position.x).toBeGreaterThan(centre.x);
  });

  it.each(destinations)('allows private movement and one game destination in %s', (id) => {
    const world = new LoungeWorld(layoutFor(id));
    world.setProfile(me);
    const callbacks = actions();
    for (const kind of ['portal', 'guestbook'] as const) {
      partyPick(world, { kind }, true, callbacks);
      const step = inFrontOf(world.zone, kind);
      expect(Math.hypot(world.position.x - step.x, world.position.z - step.z)).toBeLessThan(0.3);
      expect(world.path).toHaveLength(0);
    }
    for (const spot of world.zone.spots) {
      const chair = world.zone.anchors.find((a) => a.spot === spot.id)!;
      partyPick(world, { kind: 'anchor', anchor: chair.id }, true, callbacks);
      expect(world.position).toEqual({ x: chair.x, z: chair.z });
      const target = partyEnter(world);
      expect(target).toEqual({ kind: 'table', spot: spot.id });
      partyPick(world, target!, false, callbacks);
    }
    expect(callbacks.onTable).toHaveBeenCalledTimes(world.zone.spots.length);
    expect(callbacks.onPerson).not.toHaveBeenCalled();
    expect(callbacks.onLandmark).not.toHaveBeenCalled();
    partyPick(world, { kind: 'floor', point: world.zone.spawn }, false, callbacks);
    expect(world.path.length).toBeGreaterThan(0);
  });

  it.each(destinations)(
    'walks around furniture and opens the same slot with Enter or a rug tap in %s',
    (id) => {
      const tables = [side, primary];
      const callbacks = { ...actions(), tables };
      const world = new LoungeWorld(layoutFor(id));
      world.setProfile(me);
      const signs = partySigns(tables);
      expect(new Set(signs.map((s) => s.spot)).size).toBe(4);
      let time = 0;
      for (const instant of [false, true]) {
        for (const { slot, spot } of signs) {
          expect(approachPartyTable(world, slot, instant)).toBe(true);
          if (instant) expect(world.path).toHaveLength(0);
          for (let i = 0; world.path.length && i < 600; i++) {
            time += 40;
            world.tick(time, 0.04, false);
            if (!isFree(world.zone, world.position))
              throw new Error('Blocked on approach to ' + spot);
          }
          expect(world.path).toHaveLength(0);
          const target = partyEnter(world);
          expect(target).toEqual({ kind: 'table', spot });
          partyPick(world, target!, instant, callbacks);
          expect(callbacks.onTable).toHaveBeenLastCalledWith(slot);
        }
      }
      expect(approachPartyTable(world, 4, true)).toBe(false);
      partyPick(world, { kind: 'table', spot: 't6' }, true, callbacks);
      expect(callbacks.onTable).toHaveBeenCalledTimes(8);
      expect(callbacks.onLandmark).not.toHaveBeenCalled();
    },
  );

  it.each(destinations)('opens the selected rug before any game starts in %s', (id) => {
    const world = new LoungeWorld(layoutFor(id));
    world.setProfile(me);
    const callbacks = { ...actions(), tables: [] };
    for (const { slot, spot } of partySigns([])) {
      partyPick(world, { kind: 'table', spot }, true, callbacks);
      expect(callbacks.onTable).toHaveBeenLastCalledWith(slot);
    }
    expect(callbacks.onTable).toHaveBeenCalledTimes(4);
  });

  it('parks the avatar during a table game and clears held input before returning', () => {
    const world = new LoungeWorld(layoutFor('frat'));
    world.setProfile(me);
    expect(approachPartyTable(world, 2, false)).toBe(true);
    expect(world.path.length).toBeGreaterThan(0);
    world.keys.add('up');
    world.joystick = { x: 1, z: 0 };
    const position = { ...world.position };
    world.park();
    world.tick(40, 0.04, false);
    expect(world.keys.size).toBe(0);
    expect(world.joystick).toEqual({ x: 0, z: 0 });
    expect(world.path).toEqual([]);
    expect(world.position).toEqual(position);
  });

  it('keeps private map labels, game cloths and seat counts independent of join rights and table order', () => {
    const world = new LoungeWorld(layoutFor('garden'));
    world.setProfile(me);
    const signs = partySigns([side, primary]);
    expect(signs).toEqual(partySigns([primary, side]));
    expect(signs[0].label).toBe('Table 1 · Uno · 2/4');
    expect(signs[1].label).toBe('Table 2 · Empty');
    expect(signs[2].description).toBe('Table 3, Housie, 8 of 20 seats, Playing');
    expect(signs[2]).toEqual(
      partySigns([{ ...side, id: 'changed', joined: false, canClose: true, mySeat: false }])[2],
    );
    const projection = partyScene(world, 1, 60, true, undefined, signs);
    expect(projection.tags.filter((tag) => tag.kind === 'table')).toHaveLength(4);
    expect(projection.tables.find((t) => t.spot.id === signs[2].spot)?.room).toEqual({
      status: 'playing',
      gameId: 'housie',
      seatsTaken: 8,
      seatsTotal: 20,
    });
    expect(projection.tables.find((t) => t.spot.id === signs[1].spot)?.room).toBeNull();
    expect(JSON.stringify(projection)).not.toContain('private-id');
    expect(JSON.stringify(projection)).not.toContain('second-id');
    const closed = partySigns([primary]);
    expect(closed[2].spot).toBe(signs[2].spot);
    expect(closed[2].activity).toBeNull();
    expect(partySigns(undefined)).toEqual([]);
    expect(partySigns([]).map((s) => s.label)).toEqual([
      'Table 1 · Empty',
      'Table 2 · Empty',
      'Table 3 · Empty',
      'Table 4 · Empty',
    ]);
  });

  it('draws authorized guests only and drops stale taps as soon as they leave', () => {
    const world = new LoungeWorld(layoutFor('reef'), { demo: 2 });
    world.setProfile(me);
    world.setPeople([guest], false);
    const pose = { x: 2.5, z: 0.5, held: 'chai' as const, seat: null };
    world.receive(guest.id, pose, 0);
    world.receive('unconfirmed', pose, 0);
    world.setRooms([
      {
        code: 'unused',
        gameId: 'uno',
        gameName: 'Uno',
        name: 'unused',
        hostName: 'Example',
        seatsTaken: 1,
        seatsTotal: 3,
        status: 'open',
      },
    ]);
    const callbacks = actions();
    partyPick(world, { kind: 'person', id: guest.id }, true, callbacks);
    expect(callbacks.onPerson).toHaveBeenCalledWith(guest.id);
    const scene = partyScene(world, 10, 60, false);
    expect(scene.tables.every((t) => t.room === null)).toBe(true);
    expect(scene.people.map((p) => p.id).sort()).toEqual(['guest', 'self']);
    expect(scene.people.find((p) => !p.self)?.held).toBe('chai');
    expect(partyLabels(world, 10).map((label) => label.name)).toEqual(['Asha', 'Jon']);
    world.setPeople([], false);
    partyPick(world, { kind: 'person', id: guest.id }, true, callbacks);
    expect(callbacks.onPerson).toHaveBeenCalledTimes(1);
    expect(partyLabels(world, 20)).toEqual([{ id: me.id, name: me.name, self: true }]);
    expect(partyScene(world, 20, 60, false).people).toHaveLength(1);
  });

  it('draws a conversation by its host and takes a tap on it to that circle', () => {
    const world = new LoungeWorld(layoutFor('garden'));
    world.setProfile(me);
    const other = { ...guest, id: 'other', name: 'Mira' };
    world.setPeople([guest, other], false);
    const pose = { x: 6, z: 0.5, held: null, seat: null };
    world.receive(guest.id, pose, 0);
    world.receive(other.id, { ...pose, x: 7.6 }, 0);
    const circles = [{ hostId: guest.id, memberIds: [guest.id, other.id], open: true }];
    const talk = { circles, round: null, side: null };
    const scene = partyScene(world, 10, 60, false, new Set([other.id]), undefined, talk);
    expect(scene.party?.gatherings).toHaveLength(1);
    expect(scene.party?.gatherings[0]).toMatchObject({
      id: guest.id,
      count: 2,
      open: true,
      mine: false,
    });
    expect(scene.party?.gatherings[0].members.map((m) => m.speaking)).toEqual([false, true]);
    expect(partyScene(world, 10, 60, false).party).toBeUndefined();
    const onCircle = vi.fn();
    const callbacks = { ...actions(), onCircle };
    partyPick(world, { kind: 'circle', host: guest.id }, true, callbacks);
    expect(onCircle).toHaveBeenCalledWith(guest.id);
    expect(callbacks.onPerson).not.toHaveBeenCalled();
  });

  it('uses one action for Enter and tapping, and keeps an active landmark in reduced motion', () => {
    const world = new LoungeWorld(layoutFor('stars'));
    world.setProfile(me);
    const callbacks = actions();
    const target = partyEnter(world);
    expect(target).toEqual({ kind: 'landmark' });
    partyPick(world, target!, true, callbacks);
    expect(callbacks.onLandmark).toHaveBeenCalledOnce();
    world.said('/planets', 20);
    expect(partyScene(world, 40, 60, true).landmarkActive).toBe(true);
    expect(partyScene(world, 7000, 60, true).landmarkActive).toBe(false);
  });
});
