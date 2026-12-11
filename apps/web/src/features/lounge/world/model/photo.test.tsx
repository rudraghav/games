import { describe, expect, it } from 'vitest';
import { LoungeWorld } from '../lounge-world';
import { paintPicture } from '../photo-picture';
import { EMOTES, TRAY_EMOTES, bubbleText, emoteOf } from './emotes';
import {
  CAPTION_AREA,
  CAPTION_INK,
  CAPTION_WIDTH,
  GROUP_AREA,
  LAST_TAP_MS,
  NAME_SIZES,
  PHOTO_MAX,
  PHOTO_MS,
  PICTURE_BACKDROP,
  PICTURE_SIZE,
  PhotoBook,
  fitNames,
  nameList,
  photoAction,
  photoAlt,
  photoAnswer,
  photoDate,
  photoFileName,
  photoOf,
  photoOffer,
  photoPeople,
  ringSpots,
  secondsLeft,
  yourPhoto,
} from './photo';

/** House-party B9: the photo booth. Who is in each picture, where they stand, and the picture. */

const CALL_ID = '6f1c2b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
const OTHER_CALL = '0b7e4c2a-9d8f-4e6a-b1c2-d3e4f5a6b7c8';
const everyone = () => true;

/** A book with one call by `host`, heard at local time 1000 (server time 500 s). */
function bookWith(host = 'mira', near = true) {
  const book = new PhotoBook();
  book.hearCall({ id: CALL_ID, host, sentAt: 500, heardAt: 1000, near });
  return book;
}

function answer(book: PhotoBook, user: string, kind: 'join' | 'leave', after: number, call = CALL_ID) {
  book.hearAnswer({ call, user, kind, sentAt: 500 + after, heardAt: 1000 + after * 1000 });
}

describe('photo messages', () => {
  it('reads only the exact call and answers', () => {
    expect(photoOf('/photo')).toEqual({ kind: 'call' });
    expect(photoOf(' /PHOTO ')).toEqual({ kind: 'call' });
    expect(photoOf(photoAnswer('join', CALL_ID))).toEqual({ kind: 'join', call: CALL_ID });
    expect(photoOf(photoAnswer('leave', CALL_ID))).toEqual({ kind: 'leave', call: CALL_ID });
    expect(photoOf('/join-photo now')).toBeNull();
    expect(photoOf(`/join-photo ${CALL_ID} please`)).toBeNull();
    expect(photoOf('photo')).toBeNull();
  });

  it('calls with an emote that is not among the tray’s reactions, and reads answers as actions', () => {
    expect(emoteOf('/photo')?.action).toBe('is taking a group photo');
    expect(EMOTES.map((emote) => emote.token)).toContain('/photo');
    expect(TRAY_EMOTES.map((emote) => emote.id)).not.toContain('photo');
    expect(bubbleText(photoAnswer('join', CALL_ID))).toBe(photoAction('join'));
    expect(bubbleText(photoAnswer('leave', CALL_ID))).toBe('steps out of the photo');
    expect(bubbleText('/join-photo now')).toBe('/join-photo now');
  });
});

describe('who is in a picture', () => {
  it('puts the caller first, then everyone who got in, in the server’s order', () => {
    const book = bookWith();
    answer(book, 'ben', 'join', 3);
    answer(book, 'asha', 'join', 1);
    expect(photoPeople(book, CALL_ID, everyone)).toEqual(['mira', 'asha', 'ben']);
  });

  it('leaves out anyone who stepped out, and puts someone who got in again at the end', () => {
    const book = bookWith();
    answer(book, 'asha', 'join', 1);
    answer(book, 'ben', 'join', 2);
    answer(book, 'asha', 'leave', 3);
    expect(photoPeople(book, CALL_ID, everyone)).toEqual(['mira', 'ben']);
    answer(book, 'asha', 'join', 4);
    expect(photoPeople(book, CALL_ID, everyone)).toEqual(['mira', 'ben', 'asha']);
  });

  it('is cancelled when the caller steps out, and ignores answers after the countdown or to another call', () => {
    const late = bookWith();
    answer(late, 'asha', 'join', PHOTO_MS / 1000 + 0.5);
    answer(late, 'ben', 'join', 2, OTHER_CALL);
    expect(photoPeople(late, CALL_ID, everyone)).toEqual(['mira']);
    const cancelled = bookWith();
    answer(cancelled, 'asha', 'join', 1);
    answer(cancelled, 'mira', 'leave', 2);
    expect(photoPeople(cancelled, CALL_ID, everyone)).toBeNull();
    expect(photoPeople(cancelled, OTHER_CALL, everyone)).toBeNull();
  });

  it('never shows anyone this device may not show: blocked either way, muted, or gone', () => {
    const book = bookWith();
    for (const [index, id] of ['asha', 'ben', 'cy'].entries()) answer(book, id, 'join', index + 1);
    const shown = (id: string) => id !== 'ben';
    expect(photoPeople(book, CALL_ID, shown)).toEqual(['mira', 'asha', 'cy']);
    // A caller who can't be shown has no photo here at all.
    expect(photoPeople(book, CALL_ID, (id) => id !== 'mira')).toBeNull();
  });

  it('holds at most eight, first come, first in', () => {
    const book = bookWith();
    const joiners = Array.from({ length: 10 }, (_, index) => `p${index}`);
    joiners.forEach((id, index) => answer(book, id, 'join', 1 + index * 0.1));
    const people = photoPeople(book, CALL_ID, everyone)!;
    expect(people).toHaveLength(PHOTO_MAX);
    expect(people).toEqual(['mira', ...joiners.slice(0, PHOTO_MAX - 1)]);
  });
});

describe('the photo you are in, and the one you could get in', () => {
  it('follows you from calling or getting in until its picture is taken', () => {
    const book = bookWith('me');
    expect(yourPhoto(book, 'me', everyone)).toMatchObject({ call: CALL_ID, yours: true, people: ['me'], until: 1000 + PHOTO_MS });
    const theirs = bookWith();
    expect(yourPhoto(theirs, 'me', everyone)).toBeNull();
    answer(theirs, 'me', 'join', 2);
    expect(yourPhoto(theirs, 'me', everyone)).toMatchObject({ yours: false, people: ['mira', 'me'] });
    answer(theirs, 'me', 'leave', 3);
    expect(yourPhoto(theirs, 'me', everyone)).toBeNull();
    answer(theirs, 'me', 'join', 4);
    theirs.taken.add(CALL_ID);
    expect(yourPhoto(theirs, 'me', everyone)).toBeNull();
  });

  it('is not yours when you got in after it was full', () => {
    const book = bookWith();
    Array.from({ length: PHOTO_MAX - 1 }, (_, index) => answer(book, `p${index}`, 'join', 1));
    answer(book, 'me', 'join', 2);
    expect(yourPhoto(book, 'me', everyone)).toBeNull();
  });

  it('offers a call heard within earshot, until just before the shutter', () => {
    const book = bookWith();
    expect(photoOffer(book, 'me', 2000, everyone)).toEqual({ call: CALL_ID, host: 'mira', until: 1000 + PHOTO_MS });
    expect(photoOffer(book, 'me', 1000 + PHOTO_MS - LAST_TAP_MS, everyone)).toBeNull();
    expect(photoOffer(bookWith('mira', false), 'me', 2000, everyone)).toBeNull();
    // Your own call is never offered back to you.
    expect(photoOffer(bookWith('me'), 'me', 2000, everyone)).toBeNull();
    // Nor a call from someone you can't see.
    expect(photoOffer(book, 'me', 2000, (id) => id !== 'mira')).toBeNull();
  });

  it('offers nothing when the photo is full or you are already in one', () => {
    const full = bookWith();
    Array.from({ length: PHOTO_MAX - 1 }, (_, index) => answer(full, `p${index}`, 'join', 1));
    expect(photoOffer(full, 'me', 2000, everyone)).toBeNull();
    const busy = bookWith();
    busy.hearCall({ id: OTHER_CALL, host: 'me', sentAt: 501, heardAt: 1500, near: true });
    expect(photoOffer(busy, 'me', 2000, everyone)).toBeNull();
  });

  it('counts down in whole seconds and forgets calls long over', () => {
    expect(secondsLeft(13_000, 1_000)).toBe(12);
    expect(secondsLeft(13_000, 12_100)).toBe(1);
    expect(secondsLeft(13_000, 14_000)).toBe(0);
    const book = bookWith();
    answer(book, 'asha', 'join', 1);
    book.prune(1000 + 60_000);
    expect(book.calls.size).toBe(1);
    book.prune(1000 + 200_000);
    expect(book.calls.size).toBe(0);
    expect(book.answers).toHaveLength(0);
  });
});

describe('the salon hears a photo', () => {
  function salonWorld() {
    const world = new LoungeWorld();
    world.setProfile({ id: 'me', name: 'Ravi', avatar: 1, frame: null });
    world.setPeople(
      [
        { id: 'mira', name: 'Mira', avatar: 2, frame: 'frame-gold' },
        { id: 'asha', name: 'Asha', avatar: 3, frame: null },
        { id: 'far', name: 'Far', avatar: 0, frame: null },
      ],
      false,
    );
    const { x, z } = world.position;
    const { bounds } = world.zone;
    // The far corner from where you stand, well beyond earshot.
    const far = { x: x - bounds.minX > bounds.maxX - x ? bounds.minX + 0.5 : bounds.maxX - 0.5, z: z - bounds.minZ > bounds.maxZ - z ? bounds.minZ + 0.5 : bounds.maxZ - 0.5 };
    expect(Math.hypot(far.x - x, far.z - z)).toBeGreaterThan(10);
    world.receive('mira', { x: x - 1, z, seat: null, held: null }, 0);
    world.receive('asha', { x: x - 1.5, z, seat: null, held: null }, 0);
    world.receive('far', { ...far, seat: null, held: null }, 0);
    return world;
  }

  it('offers a call heard within earshot, and counts answers from anyone it can show', () => {
    const world = salonWorld();
    world.hear({ id: CALL_ID, userId: 'mira', body: '/photo', sentAt: 500 }, 100);
    expect(world.photos.calls.get(CALL_ID)).toMatchObject({ host: 'mira', near: true, heardAt: 100 });
    expect(world.bubbles.get('mira')?.text).toBe('is taking a group photo');
    // Someone across the room got in: no bubble here, but they are in the picture.
    world.hear({ id: 'a1', userId: 'far', body: photoAnswer('join', CALL_ID), sentAt: 501 }, 200);
    expect(world.bubbles.has('far')).toBe(false);
    expect(photoPeople(world.photos, CALL_ID, world.inPictures)).toEqual(['mira', 'far']);
    expect(photoOffer(world.photos, 'me', 300, world.inPictures)?.host).toBe('mira');
  });

  it('does not offer a call from across the room, nor count anyone muted or blocked', () => {
    const world = salonWorld();
    world.hear({ id: CALL_ID, userId: 'far', body: '/photo', sentAt: 500 }, 100);
    expect(world.photos.calls.get(CALL_ID)?.near).toBe(false);
    expect(photoOffer(world.photos, 'me', 300, world.inPictures)).toBeNull();
    world.mute('asha', true);
    world.hear({ id: 'a1', userId: 'asha', body: photoAnswer('join', CALL_ID), sentAt: 501 }, 200);
    expect(world.photos.answers).toHaveLength(0);
    world.mute('asha', false);
    world.hear({ id: 'a2', userId: 'asha', body: photoAnswer('join', CALL_ID), sentAt: 502 }, 300);
    world.block('asha', true);
    expect(photoPeople(world.photos, CALL_ID, world.inPictures)).toEqual(['far']);
  });

  it('counts someone who got in moments after arriving, once the people list confirms them', () => {
    const world = salonWorld();
    world.photoSent({ id: CALL_ID, userId: 'me', body: '/photo', sentAt: 500 }, 100);
    // Their answer arrives before the people list has them: kept, but not shown yet.
    world.hear({ id: 'a1', userId: 'new', body: photoAnswer('join', CALL_ID), sentAt: 501 }, 200);
    expect(yourPhoto(world.photos, 'me', world.inPictures)?.people).toEqual(['me']);
    world.setPeople([...world.server.values(), { id: 'new', name: 'Nia', avatar: 0, frame: null }], false);
    world.receive('new', { ...world.position, seat: null, held: null }, 300);
    expect(yourPhoto(world.photos, 'me', world.inPictures)?.people).toEqual(['me', 'new']);
  });

  it('keeps your own call and answers as the server stamped them', () => {
    const world = salonWorld();
    world.photoSent({ id: CALL_ID, userId: 'me', body: '/photo', sentAt: 500 }, 100);
    expect(yourPhoto(world.photos, 'me', world.inPictures)).toMatchObject({ yours: true, people: ['me'] });
    expect(world.photoClock).toBe(100);
    world.hear({ id: 'a1', userId: 'mira', body: photoAnswer('join', CALL_ID), sentAt: 503 }, 400);
    expect(yourPhoto(world.photos, 'me', world.inPictures)?.people).toEqual(['me', 'mira']);
  });
});

describe('where everyone stands in the picture', () => {
  it('keeps every circle inside the frame’s teal field, apart from its neighbours', () => {
    for (let count = 1; count <= PHOTO_MAX; count++) {
      const spots = ringSpots(count);
      expect(spots).toHaveLength(count);
      for (const spot of spots) {
        expect(spot.x - spot.diameter / 2).toBeGreaterThanOrEqual(GROUP_AREA.x);
        expect(spot.x + spot.diameter / 2).toBeLessThanOrEqual(GROUP_AREA.x + GROUP_AREA.w);
        expect(spot.y - spot.diameter / 2).toBeGreaterThanOrEqual(GROUP_AREA.y);
        expect(spot.y + spot.diameter / 2).toBeLessThanOrEqual(GROUP_AREA.y + GROUP_AREA.h);
      }
      for (let a = 0; a < spots.length; a++)
        for (let b = a + 1; b < spots.length; b++)
          expect(Math.hypot(spots[a].x - spots[b].x, spots[a].y - spots[b].y)).toBeGreaterThan(spots[a].diameter + 40);
    }
  });

  it('uses Codex’s ring for a full photo and stands small groups level', () => {
    const eight = ringSpots(8);
    for (const spot of eight) {
      expect(spot.diameter).toBe(144);
      expect(Math.hypot(spot.x - 540, spot.y - 484)).toBeCloseTo(248, 5);
    }
    const [left, right] = ringSpots(2);
    expect(left.y).toBeCloseTo(right.y, 5);
    expect(left.x).toBeLessThan(right.x);
    // An odd count starts at the top.
    expect(ringSpots(3)[0].x).toBeCloseTo(540, 5);
    expect(ringSpots(1)).toEqual([{ x: 540, y: 484, diameter: 240 }]);
  });
});

describe('the names and the date', () => {
  // About half an em a letter: enough to test the fitting without a browser.
  const measure = (text: string, size: number) => text.length * size * 0.5;

  it('lists names the way people say them', () => {
    expect(nameList(['Mira'])).toBe('Mira');
    expect(nameList(['Mira', 'Asha'])).toBe('Mira and Asha');
    expect(nameList(['Mira', 'Asha', 'Ben'])).toBe('Mira, Asha and Ben');
  });

  it('shrinks the names to fit, then names the first few and how many more', () => {
    expect(fitNames(['Mira', 'Asha', 'Ben'], measure)).toEqual({ text: 'Mira, Asha and Ben', size: NAME_SIZES[0] });
    const long = ['Fearless Falcon', 'Gentle Giraffe', 'Merry Mongoose', 'Quiet Quokka', 'Brave Badger', 'Lucky Lynx', 'Sunny Seal', 'Clever Crane'];
    const fitted = fitNames(long, measure);
    expect(fitted.size).toBe(NAME_SIZES[NAME_SIZES.length - 1]);
    expect(fitted.text).toMatch(/^Fearless Falcon, .* and \d more$/);
    expect(measure(fitted.text, fitted.size)).toBeLessThanOrEqual(CAPTION_WIDTH);
  });

  it('dates the picture in words, describes it, and names its file', () => {
    // Noon UTC is 11 December from Honolulu to Auckland.
    const sentAt = Date.UTC(2026, 11, 11, 12, 0) / 1000;
    expect(photoDate(sentAt)).toBe('Friday 11 December 2026');
    expect(photoAlt(['Mira', 'Ravi'], 'Friday 11 December 2026')).toBe('Group photo in the salon of Mira and Ravi, Friday 11 December 2026');
    expect(photoFileName(sentAt)).toMatch(/^salon-photo-2026-12-11-\d{4}\.jpg$/);
  });
});

describe('the picture', () => {
  /** A 2D context that records what is drawn, with the style in force at each call. */
  function recorder() {
    const calls: { name: string; args: unknown[]; fillStyle: unknown; font: string }[] = [];
    const state: Record<string, unknown> = { fillStyle: '', font: '10px sans-serif' };
    const context = new Proxy(state, {
      get(target, property: string) {
        if (property in target) return target[property];
        if (property === 'measureText')
          return (text: string) => ({ width: text.length * parseFloat(String(target.font).split(' ')[1]) * 0.5 });
        return (...args: unknown[]) => {
          calls.push({ name: property, args, fillStyle: target.fillStyle, font: String(target.font) });
        };
      },
      set(target, property: string, value) {
        target[property] = value;
        return true;
      },
    });
    return { context: context as unknown as CanvasRenderingContext2D, calls };
  }
  const frame = { kind: 'frame' } as unknown as CanvasImageSource;
  const gold = { kind: 'gold' } as unknown as HTMLImageElement;
  const art = { frame, circles: { frames: new Map([['frame-gold', gold]]), portraits: null, font: 'DM Sans' }, heading: 'Fraunces' };
  const person = (name: string, frameKind: string | null = null) => ({ name, avatar: 1, picture: null, frame: frameKind });

  it('lays the frame over the salon’s dusk, a circle for each person, then the names and the date in cream', () => {
    const { context, calls } = recorder();
    const people = [person('Mira', 'frame-gold'), person('Asha'), person('Ravi')];
    paintPicture(context, art, people, 'Friday 11 December 2026');
    expect(calls[0]).toMatchObject({ name: 'fillRect', args: [0, 0, PICTURE_SIZE, PICTURE_SIZE], fillStyle: PICTURE_BACKDROP });
    expect(calls[1]).toMatchObject({ name: 'drawImage', args: [frame, 0, 0, PICTURE_SIZE, PICTURE_SIZE] });
    // Two arcs a circle (the ivory edge, then the clip), centred on the ring's spots.
    const centres = calls.filter((call) => call.name === 'arc').map((call) => [call.args[0], call.args[1]]);
    const spots = ringSpots(3).flatMap((spot) => [[spot.x, spot.y], [spot.x, spot.y]]);
    expect(centres).toEqual(spots);
    // The earned frame is drawn round the person who wears it.
    expect(calls.filter((call) => call.name === 'drawImage' && call.args[0] === gold)).toHaveLength(1);
    const words = calls.filter((call) => call.name === 'fillText');
    expect(words.slice(0, 3).map((call) => call.args[0])).toEqual(['M', 'A', 'R']);
    const [names, date] = words.slice(3);
    expect(names).toMatchObject({ args: ['Mira, Asha and Ravi', 540, CAPTION_AREA.y + 31], fillStyle: CAPTION_INK });
    expect(date).toMatchObject({ args: ['Friday 11 December 2026', 540, CAPTION_AREA.y + 67], fillStyle: CAPTION_INK });
    expect(date.font).toContain('Fraunces');
    for (const line of [names, date]) {
      expect(line.args[2] as number).toBeGreaterThan(CAPTION_AREA.y);
      expect(line.args[2] as number).toBeLessThan(CAPTION_AREA.y + CAPTION_AREA.h);
    }
  });

  it('fits eight people with long names', () => {
    const { context, calls } = recorder();
    const people = ['Fearless Falcon', 'Gentle Giraffe', 'Merry Mongoose', 'Quiet Quokka', 'Brave Badger', 'Lucky Lynx', 'Sunny Seal', 'Clever Crane'].map((name) =>
      person(name),
    );
    paintPicture(context, art, people, 'Friday 11 December 2026');
    expect(calls.filter((call) => call.name === 'arc')).toHaveLength(16);
    const names = calls.filter((call) => call.name === 'fillText').at(-2)!;
    expect(names.args[0]).toMatch(/and \d more$/);
    expect(names.font.startsWith(`500 ${NAME_SIZES[NAME_SIZES.length - 1]}px`)).toBe(true);
  });
});
