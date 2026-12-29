import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { mapPhotos } from '../../../../packages/api-client/src/photos';
import { mapPerson } from '../../../../packages/api-client/src/lounge';
import { Avatar, AvatarPhotos } from '@games/ui';
import { cropSquare, settled, WHOLE } from '@/shared/photo-crop';
import { LoungeWorld } from '@/features/lounge/world/lounge-world';
import { layoutFor } from '@/features/lounge/world/model/destinations';
import { paintCircle, type CircleArt } from '@/features/lounge/world/avatar-atlas';

vi.mock('@/lib/session', () => ({ api: {} }));
const id = 'b9b2f7de-7f13-4a60-9f0b-0c8ad1b0f0a1';

describe('cropping a photo', () => {
  it('starts as the largest middle square and never leaves the picture', () => {
    expect(cropSquare(400, 300, WHOLE)).toEqual({ left: 50, top: 0, side: 300 });
    for (const crop of [
      { x: -3, y: 9, zoom: 1 },
      { x: 1, y: 0, zoom: 4 },
      { x: 0, y: 1, zoom: 99 },
    ]) {
      const { left, top, side } = cropSquare(400, 300, crop);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(left + side).toBeLessThanOrEqual(400);
      expect(top + side).toBeLessThanOrEqual(300);
      expect(side).toBeGreaterThanOrEqual(75);
    }
  });
  it('brings the middle back to the edge, so a drag past it can be dragged straight back', () => {
    const at = settled(400, 300, { x: 5, y: 0.5, zoom: 2 });
    expect(at).toEqual({ x: 325 / 400, y: 0.5, zoom: 2 });
    expect(cropSquare(400, 300, { ...at, x: at.x - 0.1 }).left).toBeCloseTo(210);
  });
});

describe('photos from the server', () => {
  it('accepts only a JPEG in letters, never a link', () => {
    expect(mapPhotos({ photos: [{ id, image: '/9j/4AAQ' }] }).get(id)).toBe(
      'data:image/jpeg;base64,/9j/4AAQ',
    );
    for (const image of ['https://example.com/a.jpg', 'PHN2Zz4=', '/9j/"onload=', ''])
      expect(() => mapPhotos({ photos: [{ id, image }] })).toThrow();
  });
  it('reads a photo id that is missing or malformed as no photo', () => {
    const person = { id, name: 'Mira', avatar: 1 };
    expect(mapPerson(person).photo).toBeNull();
    expect(mapPerson({ ...person, photo: id }).photo).toBe(id);
  });
});

describe('a person’s circle', () => {
  it('keeps the initials until the photo is here, then covers them', () => {
    const draw = (src?: string) =>
      renderToStaticMarkup(
        <AvatarPhotos use={() => src}>
          <Avatar name="Mira Das" photo={id} />
        </AvatarPhotos>,
      );
    expect(draw()).toContain('MD');
    expect(draw()).not.toContain('<img');
    expect(draw('data:image/jpeg;base64,/9j/4AAQ')).toMatch(/MD.*<img class="avatar-photo"/);
    expect(renderToStaticMarkup(<Avatar name="Mira Das" />)).not.toContain('data-photo');
  });

  it('paints the photo in place of the initials on the map', () => {
    const calls: string[] = [];
    const context = new Proxy({} as CanvasRenderingContext2D, {
      get: (_, name) => () => void calls.push(String(name)),
      set: () => true,
    });
    const art: CircleArt = { frames: new Map(), portraits: null, font: 'x' };
    const person = { name: 'Mira', avatar: 1, picture: null, frame: null };
    paintCircle(context, 0, 0, 76, person, art);
    expect(calls).toContain('fillText');
    calls.length = 0;
    paintCircle(context, 0, 0, 76, { ...person, photo: {} as CanvasImageSource }, art);
    expect(calls).toContain('drawImage');
    expect(calls).not.toContain('fillText');
  });

  it('reaches the map for you and for guests', () => {
    const world = new LoungeWorld(layoutFor('salon'));
    world.setProfile({ id: 'me', name: 'Me', avatar: 0, frame: null, photo: id });
    world.setPresenceKeys(['me', 'ravi']);
    world.setPeople([{ id: 'ravi', name: 'Ravi', avatar: 1, frame: null, photo: 'p2' }], false);
    world.receive('ravi', { x: 0, z: 0, held: null, seat: null }, 0);
    const people = world.people(0);
    expect(people.map((person) => [person.id, person.photo])).toEqual([
      ['me', id],
      ['ravi', 'p2'],
    ]);
  });
});
