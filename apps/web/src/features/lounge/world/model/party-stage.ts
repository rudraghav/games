import type { PartyTable } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import type { Direction, LoungeWorld } from '../lounge-world';
import type { ScenePick } from '../SalonScene';
import type { OverlayPerson } from '../overlay';
import { defaultZoom, farFloor, fitToInsets, tiltFor, yawFor, type Insets } from './camera';
import { centre, landmarkRadius, nearLandmark } from './destinations';
import { nearestSpot } from './layout';
import { firePoint } from './fireside';
import { pose } from './motion';
import { buildSceneSpec, type TableSign } from './scene-spec';

const directions = new Map<string, Direction>([
  ['arrowup', 'up'],
  ['w', 'up'],
  ['arrowdown', 'down'],
  ['s', 'down'],
  ['arrowleft', 'left'],
  ['a', 'left'],
  ['arrowright', 'right'],
  ['d', 'right'],
]);

export const partyDirection = (key: string) => directions.get(key.toLowerCase());

/** Frame the gathering point and the visitor together on arrival. After a walk,
 * resetting the view follows the visitor instead of returning them to spawn. */
export function partyFrame(
  world: LoungeWorld,
  size: { width: number; height: number },
  insets: Insets,
) {
  const yaw = yawFor(size.width, size.height);
  const floor = farFloor(size, insets, world.zone.bounds, yaw);
  const { x, z } = world.position;
  const together = world.zone.id !== 'salon' && nearLandmark(world.position);
  const radius = landmarkRadius + 0.35;
  const focus = together
    ? {
        minX: Math.min(x - 1, centre.x - radius),
        maxX: Math.max(x + 1, centre.x + radius),
        minZ: Math.min(z - 1, centre.z - radius),
        maxZ: Math.max(z + 1, centre.z + radius),
      }
    : { minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1 };
  const maximum = Math.min(76, defaultZoom(size.width) * 1.22);
  const { ppu } = fitToInsets(size, insets, focus, {
    minimum: Math.max(floor, 32),
    maximum,
    view: { yaw, tilt: tiltFor(maximum) },
  });
  return {
    floor,
    yaw,
    ppu,
    pan: { x: (focus.minX + focus.maxX) / 2 - x, z: (focus.minZ + focus.maxZ) / 2 - z },
  };
}

export function partyLabels(world: LoungeWorld, now: number): OverlayPerson[] {
  return world
    .people(now)
    .filter((p) => p.kind !== 'demo')
    .map(({ id, name, kind }) => ({ id, name, self: kind === 'self' }));
}

// The hearth faces Table 1. Put the next game across the landmark, then
// expand east and west. Empty slots never shift a neighbour to another rug.
const spots = ['t2', 't5', 't3', 't1'];

export function approachPartyTable(world: LoungeWorld, slot: number, instant: boolean) {
  const spot = spots[slot];
  return Boolean(spot && world.approach(spot, instant));
}

type PartySign = TableSign & { slot: number; description: string };

export function partySigns(tables?: readonly PartyTable[]): PartySign[] {
  if (!tables) return [];
  return spots.map<PartySign>((spot, slot) => {
    const table = tables.find((item) => item.slot === slot);
    const title = 'Table ' + (slot + 1);
    if (!table)
      return {
        slot,
        spot,
        label: title + ' · Empty',
        description: title + ', empty',
        activity: null,
      };
    const { gameId, capacity, seated, status } = table;
    const game = gameById(gameId).name;
    const state =
      status === 'playing'
        ? 'Playing'
        : status === 'finished'
          ? 'Finished'
          : seated >= capacity
            ? 'Full'
            : 'Waiting';
    return {
      slot,
      spot,
      label: title + ' · ' + game + ' · ' + seated + '/' + capacity,
      description: title + ', ' + game + ', ' + seated + ' of ' + capacity + ' seats, ' + state,
      activity: {
        gameId,
        seatsTaken: seated,
        seatsTotal: capacity,
        status: status === 'playing' ? 'playing' : 'open',
      },
    };
  });
}

/** Neither public listings nor a game's private snapshot belong on the map. */
export function partyScene(
  world: LoungeWorld,
  now: number,
  ppu: number,
  reduced: boolean,
  speaking?: ReadonlySet<string>,
  signs?: readonly TableSign[],
) {
  return buildSceneSpec({
    zone: world.zone,
    selfId: world.selfId || 'self',
    people: world
      .people(now)
      .filter((p) => p.kind !== 'demo')
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        frame: p.frame,
        photo: p.photo,
        x: p.x,
        z: p.z,
        seated: p.seated,
        held: p.held,
        self: p.kind === 'self',
        speaking: speaking?.has(p.id) || world.bubbles.has(p.id),
        ...(p.kind === 'self' ? pose(world.motion, reduced) : { lean: 0, bob: 0 }),
      })),
    rooms: [],
    signs,
    claims: world.claims(),
    ppu,
    selectedId: null,
    hoverId: null,
    path: world.path,
    landmarkActive: world.landmarkActive(now),
  });
}

/** A map tap opens a table preview. Approaching a cushion never joins a game. */
export function partyPick(
  world: LoungeWorld,
  pick: ScenePick,
  instant: boolean,
  actions: {
    onPerson: (id: string) => void;
    tables?: readonly PartyTable[];
    onTable: (slot: number) => void;
    onLandmark: () => void;
    /** The doorway leads to the party's other spaces. */
    onDoor?: () => void;
  },
) {
  const { zone } = world;
  switch (pick.kind) {
    case 'person':
      if (world.shown(pick.id)) actions.onPerson(pick.id);
      break;
    case 'landmark':
      actions.onLandmark();
      break;
    case 'table': {
      const slot = actions.tables ? spots.indexOf(pick.spot) : 0;
      if (slot >= 0) actions.onTable(slot);
      else world.approach(pick.spot, instant);
      break;
    }
    case 'anchor': {
      const anchor = zone.anchors.find((a) => a.id === pick.anchor);
      if (anchor) world.walkTo(anchor, instant);
      break;
    }
    case 'floor':
      world.walkTo(pick.point, instant);
      break;
    case 'portal':
    case 'guestbook':
      world.walkTo({ x: zone.bounds.maxX - 2, z: zone[pick.kind].z }, instant);
      if (pick.kind === 'portal') actions.onDoor?.();
      break;
  }
}

export function partyEnter(world: LoungeWorld, linked = false): ScenePick | null {
  // The innermost cushions are also in reach of the centrepiece. Use the
  // nearest target, so Enter on those seats still goes to the game.
  const { x, z } = world.position;
  const { portal } = world.zone;
  if (linked && Math.hypot(x - portal.x, z - portal.z) < 3) return { kind: 'portal' };
  const table = nearestSpot(world.zone, world.position, 3.4);
  const object = world.zone.id === 'salon' ? firePoint(world.zone) : centre;
  const distance = Math.hypot(x - object.x, z - object.z);
  if (table && Math.hypot(x - table.x, z - table.z) <= distance)
    return { kind: 'table', spot: table.id };
  return distance <= 3.4 ? { kind: 'landmark' } : null;
}
