import { describe, expect, it } from 'vitest';
import { INVITE_TOKEN, inviteCardLines, mapInviteCard } from '@games/api-client/invite-card';

/** House-party C11: what a host's secret invite link says in a chat app's preview. */
describe('the invite card', () => {
  const card = mapInviteCard({ game_id: 'uno', host_name: 'Mira', seats_left: 2, seats_total: 4, playing: false });

  it('says who invites you and how many seats are free', () => {
    expect(inviteCardLines(card, 'Uno')).toEqual({ title: 'Join Mira for Uno', details: '2 seats left' });
    expect(inviteCardLines({ ...card, seatsLeft: 1 }, 'Uno').details).toBe('1 seat left');
    expect(inviteCardLines({ ...card, seatsLeft: 0 }, 'Uno').details).toBe('Table full · ask for the next round');
    expect(inviteCardLines({ ...card, playing: true }, 'Uno').details).toBe('Playing now · 2 seats left');
    expect(inviteCardLines({ ...card, playing: true, seatsLeft: 0 }, 'Uno').details).toBe('Playing now · join the next round');
  });

  it('shortens a long name before it ever shortens the seats', () => {
    const long = inviteCardLines({ ...card, hostName: 'Alexandra Konstantinopoulou' }, 'Would you rather');
    expect(long.title).toBe('Join Alexandra Konst… for Would you rather');
    expect(long.details).toBe('2 seats left');
  });

  it('only ever asks for a secret link: never a room code or anything that could be a path', () => {
    expect(INVITE_TOKEN.test('A_private_invite_token_1234567890')).toBe(true);
    for (const value of ['482913', 'ABCD1234', '../../v1/me', 'short-token', `${'a'.repeat(31)}`]) expect(INVITE_TOKEN.test(value)).toBe(false);
  });
});
