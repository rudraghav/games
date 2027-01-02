import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { mapParty } from '@games/api-client/house-party';
import { destinations } from '@/shared/lounge-path';
import { nameList as named } from '@/shared/words';
import { isBackendRoute } from '@/lib/backend-routes';
import { SpaceList } from '../PartySpaces';
import { layoutFor } from './destinations';
import { canHear, soundWalls, wallBetween } from './hearing';
import { houseRoom } from './house';
import { isFree } from './navigation';
import { DoorWatch, doorPoints, theSpace, welcome, type Away } from './party-spaces';

vi.mock('../scenery', () => ({ paintHorizon: vi.fn() }));

const ids = [
  'cca6a440-df4c-420e-83a1-dc551751397c',
  'fb33413f-6f60-46a8-b7c2-1b0c0d22c263',
  'b380eb72-3f38-4ad6-ab26-1cd07033c767',
];
const away = (over: Partial<Away> = {}): Away => ({
  id: ids[1],
  name: 'Ravi',
  avatar: 1,
  frame: null,
  photo: null,
  zone: 'frat',
  calling: null,
  ...over,
});

describe('hearing', () => {
  it('uses the same walls as the server', () => {
    const python = readFileSync('backend/app/rooms/party_walls.py', 'utf8');
    const server: Record<string, number[][]> = {};
    for (const [, zone, rows] of python.matchAll(/^ {4}"(\w+)": \[\n([\s\S]*?)^ {4}\],/gm))
      server[zone] = [...rows.matchAll(/\[([^\]]+)\]/g)].map((row) =>
        row[1].split(',').map(Number),
      );
    expect(Object.keys(server)).toEqual(Object.keys(soundWalls));
    for (const [zone, walls] of Object.entries(soundWalls)) {
      expect(server[zone]).toHaveLength(walls!.length);
      walls!.forEach((wall, i) =>
        [wall.x, wall.z, wall.w, wall.d].forEach((value, k) =>
          expect(server[zone][i][k]).toBeCloseTo(value, 3),
        ),
      );
    }
  });

  it('keeps talk in its room, both ways, and lets it through an opening', () => {
    const pool = { x: -4.2, z: 8 };
    const cards = { x: -1.8, z: 8 };
    expect(houseRoom(pool.x, pool.z)).not.toBe(houseRoom(cards.x, cards.z));
    expect(canHear('frat', pool, cards)).toBe(false);
    expect(canHear('frat', cards, pool)).toBe(false);
    expect(canHear('frat', cards, { x: 1.8, z: 8 })).toBe(true);
    // The same places in a space with no inner walls.
    expect(canHear('garden', pool, cards)).toBe(true);
    expect(wallBetween('frat', cards, cards)).toBe(false);
  });
});

describe('doors', () => {
  it.each(destinations)('lets a full party walk into %s without standing on each other', (zone) => {
    const layout = layoutFor(zone);
    const points = doorPoints(zone);
    expect(points).toHaveLength(30);
    points.forEach((point, i) => {
      expect(isFree(layout, point)).toBe(true);
      for (const other of points.slice(i + 1))
        expect(Math.hypot(point.x - other.x, point.z - other.z)).toBeGreaterThan(0.95);
    });
    // The first few come out within a few steps of the doorway.
    for (const point of points.slice(0, 5))
      expect(Math.hypot(point.x - layout.portal.x, point.z - layout.portal.z)).toBeLessThan(6);
  });

  it('says a new door and the host’s call once each', () => {
    const watch = new DoorWatch();
    const at = { zone: 'garden' as const, spaces: ['garden' as const], elsewhere: [] as Away[] };
    expect(watch.accept({ ...at, spaces: [] })).toBeUndefined();
    const open = { ...at, spaces: ['garden' as const, 'frat' as const] };
    expect(watch.accept(open)).toEqual({
      message: 'There’s a door to the Frat House now.',
      door: 'frat',
    });
    expect(watch.accept(open)).toBeUndefined();
    const calling = { ...open, elsewhere: [away({ calling: 'one' })] };
    expect(watch.accept(calling)?.message).toBe('Ravi is calling everyone to the Frat House.');
    expect(watch.accept(calling)).toBeUndefined();
    // Doors that were open before you came are not news.
    expect(new DoorWatch().accept(open)).toBeUndefined();
  });

  it('reads like a sentence', () => {
    expect(named(['Ravi'])).toBe('Ravi');
    expect(named(['Ravi', 'Mira', 'Tara'])).toBe('Ravi, Mira and Tara');
    expect(named(['Ravi', 'Mira', 'Tara', 'Dev'])).toBe('Ravi, Mira and 2 more');
    expect(theSpace('dunes')).toBe('Dune Palace');
    expect(welcome('frat', [])).toBe('You’re in the Frat House.');
    expect(welcome('frat', ['Ravi', 'Mira'])).toBe(
      'You’re in the Frat House. Ravi and Mira are here.',
    );
  });

  it('shows who is in every room, and only offers the ones you are not in', () => {
    const html = renderToStaticMarkup(
      <SpaceList
        spaces={['garden', 'frat', 'reef']}
        current="garden"
        self={{ id: ids[0], name: 'Dev', avatar: 1, frame: null }}
        people={[
          {
            ...away({ id: ids[0], name: 'Dev' }),
            x: 0,
            z: 0,
            held: null,
            dance: null,
            cue: null,
            cueId: null,
            cueForYou: false,
          },
        ]}
        elsewhere={[away(), away({ id: ids[2], name: 'Mira' })]}
        live
        go={vi.fn()}
      />,
    );
    const rows = html.split('<li').slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('You’re here');
    expect(rows[0]).not.toContain('<button');
    expect(rows[1]).toContain('Ravi and Mira');
    expect(rows[1]).toContain('aria-label="Go in to Frat House"');
    expect(rows[2]).toContain('Nobody yet');
    expect(rows[2]).toContain('<button');
  });

  it('reaches the server only with a POST', () => {
    const path = 'v1/rooms/0a1b2c3d-0000-4000-8000-000000000000/party/enter';
    expect(isBackendRoute(path, 'POST')).toBe(true);
    for (const method of ['GET', 'PUT', 'DELETE']) expect(isBackendRoute(path, method)).toBe(false);
  });
});

describe('what the server says about rooms', () => {
  const person = {
    id: ids[0],
    name: 'Dev',
    avatar: 1,
    x: 0,
    z: 0,
    held: null,
    cue: null,
    cue_id: null,
    cue_for_you: false,
  };
  const wire = {
    zone: 'garden' as const,
    owner_id: ids[1],
    revision: 1,
    people: [person],
    voice_available: false,
    voice_peers: null,
    spaces: ['garden' as const, 'frat' as const],
    elsewhere: [{ id: ids[1], name: 'Ravi', avatar: 1, zone: 'frat' as const, calling: 'c1' }],
  };
  it('keeps rooms apart, and only believes a call from the host', () => {
    expect(mapParty(wire as never).elsewhere[0]).toMatchObject({ zone: 'frat', calling: 'c1' });
    expect(mapParty({ ...wire, owner_id: ids[0] } as never).elsewhere[0].calling).toBeNull();
    const older = mapParty({ ...wire, spaces: undefined, elsewhere: undefined } as never);
    expect(older.spaces).toEqual([]);
    for (const broken of [
      { spaces: ['frat'] },
      { spaces: ['garden', 'reef'] },
      { spaces: ['garden', 'frat', 'frat'] },
      { elsewhere: [{ ...wire.elsewhere[0], id: ids[0] }] },
      { elsewhere: [{ ...wire.elsewhere[0], zone: 'garden' }] },
    ])
      expect(() => mapParty({ ...wire, ...broken } as never)).toThrow();
  });
});
