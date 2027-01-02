import { describe, expect, it } from 'vitest';
import { playerFromParent, type Save } from './api';
import { nextVersion } from './device';

const owner = 'b45b744c-4bc3-4c69-a66a-2efd971d6b32';
const other = '4eac5328-f885-49bf-865d-5086e330ef21';
const car = (): Save => ({
  name: '  Midnight  ',
  kind: 'car',
  body: { model: 'r34', paint: '#223344' },
});
const garage = (id: string): Save => ({
  name: 'Workshop',
  kind: 'room',
  body: { carIds: [id, '', ''], room: { preset: 'workshop' } },
});

describe('Games account handoff', () => {
  const parent = {} as Window;
  const origin = 'https://games.example';
  const data = { type: 'bay06:player', id: owner, name: '  Alex  ' };
  const event = { source: parent, origin, data };
  it('accepts only the same-origin parent', () => {
    expect(playerFromParent(event, parent, origin)).toEqual({ id: owner, name: 'Alex' });
    expect(playerFromParent({ ...event, source: {} as Window }, parent, origin)).toBeNull();
    expect(
      playerFromParent({ ...event, origin: 'https://other.example' }, parent, origin),
    ).toBeNull();
  });
  it('rejects incomplete messages, unexpected fields and unusable player names', () => {
    for (const change of [
      { type: 'bay06:ready' },
      { id: 'someone' },
      { name: ' ' },
      { name: 'x'.repeat(41) },
      { name: 'A\nB' },
      { extra: 1 },
    ]) {
      expect(
        playerFromParent({ ...event, data: { ...data, ...change } }, parent, origin),
      ).toBeNull();
    }
  });
});

describe('On-device versions', () => {
  it('preserves the original build and gives a saved copy its own history', () => {
    const data = car();
    const first = nextVersion(owner, data, []);
    data.body.paint = '#ffffff';
    const second = nextVersion(owner, { ...data, id: first.id, revision: 1 }, [first]);
    const copy = nextVersion(owner, data, [second]);
    expect(first).toMatchObject({
      owner,
      name: 'Midnight',
      revision: 1,
      body: { paint: '#223344' },
    });
    expect(second).toMatchObject({ id: first.id, revision: 2, body: { paint: '#ffffff' } });
    expect(copy.id).not.toBe(first.id);
    expect(copy.revision).toBe(1);
  });
  it('rejects stale saves even when two tabs started from the same revision', () => {
    const first = nextVersion(owner, car(), []);
    const update = { ...car(), id: first.id, revision: 1 };
    const latest = nextVersion(owner, update, [first]);
    expect(() => nextVersion(owner, update, [latest])).toThrow(/save a copy/);
    expect(() => nextVersion(other, update, [first])).toThrow(/save a copy/);
    expect(() => nextVersion(owner, update, [])).toThrow(/save a copy/);
    expect(() => nextVersion(owner, { ...garage(''), id: first.id, revision: 1 }, [first])).toThrow(
      /save a copy/,
    );
  });
  it('requires each parked car to be a build owned by this account', () => {
    const first = nextVersion(owner, car(), []);
    const data = garage(first.id);
    const room = nextVersion(owner, data, [first]);
    expect(room.body.carIds).toEqual([first.id, '', '']);
    expect(() => nextVersion(other, data, [first])).toThrow(/saved builds/);
    expect(() => nextVersion(owner, data, [undefined])).toThrow(/saved builds/);
    expect(() => nextVersion(owner, garage(room.id), [room])).toThrow(/saved builds/);
  });
  it('rejects invalid names and partial revision references', () => {
    expect(() => nextVersion(owner, { ...car(), name: '  ' }, [])).toThrow(/name/);
    expect(() => nextVersion(owner, { ...car(), revision: 1 }, [])).toThrow(/save a copy/);
  });
});
