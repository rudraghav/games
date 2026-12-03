import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Room } from '@games/api-client';
import { LateArrival, lateArrival } from '@/features/room/LateArrival';

type Member = Room['members'][number];
const member = (id: string, seated: boolean, ready: boolean, isBot = false): Member =>
  ({
    id,
    name: id,
    avatar: 0,
    frame: null,
    isBot,
    botLevel: null,
    ready,
    seated,
    connected: true,
    lastSeen: 0,
  }) as Member;
const room = (capacity: number, members: Member[]) => ({ capacity, members }) as unknown as Room;

describe('late arrivals', () => {
  it('offers to save the next seat until it is saved', () => {
    const waiting = room(3, [
      member('host', true, false),
      member('bot', true, true, true),
      member('me', false, false),
    ]);
    expect(lateArrival(waiting, 'me')).toEqual({
      saved: false,
      line: 'This round is already underway. Save the next seat, and watch while you wait.',
    });
    const html = renderToStaticMarkup(
      <LateArrival
        room={waiting}
        selfId="me"
        pending={false}
        watching={false}
        onSave={() => {}}
        onWatch={() => {}}
      />,
    );
    expect(html).toContain('Save me the next seat');
    expect(html).toContain('Watch now');
    expect(html).toContain('aria-expanded="false"');
  });

  it('says a saved seat is yours only while a seat is free for you, in join order', () => {
    const one = room(3, [
      member('host', true, false),
      member('bot', true, true, true),
      member('first', false, true),
      member('me', false, true),
    ]);
    expect(lateArrival(one, 'first').line).toBe(
      'Your seat is saved. You’ll sit down when this round ends.',
    );
    expect(lateArrival(one, 'me')).toEqual({
      saved: true,
      line: 'Every seat is taken or saved. If one frees up, you’ll sit down when this round ends.',
    });
    const html = renderToStaticMarkup(
      <LateArrival
        room={one}
        selfId="me"
        pending={false}
        watching
        onSave={() => {}}
        onWatch={() => {}}
      />,
    );
    expect(html).toContain('Don’t save my seat');
    expect(html).toContain('Hide the table');
  });
});
