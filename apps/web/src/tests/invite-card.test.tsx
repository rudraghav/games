import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

/** The picture itself, drawn as the web server draws it: Codex's frame and the site's two fonts. */
describe('the invite card picture', () => {
  // The route reads its frame and fonts from apps/web/assets, relative to the server's folder.
  const web = fileURLToPath(new URL('../..', import.meta.url));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Draws the card for one backend answer, as the route does. */
  async function draw(wire: Record<string, unknown>) {
    vi.spyOn(process, 'cwd').mockReturnValue(web);
    const realFetch = globalThis.fetch;
    // Only the backend's card is answered here; the drawing library loads its own parts as usual.
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input).includes('/v1/invites/')
        ? Response.json(wire)
        : realFetch(input, init),
    );
    // Imported after cwd is set: the module reads the frame and the fonts once, when it loads.
    const { inviteCardImage } = await import('@/features/room/invite-card');
    return inviteCardImage('A_private_invite_token_1234567890');
  }

  it('draws a 1200 × 630 PNG in Fraunces and DM Sans, small enough for chat apps', async () => {
    const response = await draw({ game_id: 'deal-no-mercy', host_name: 'Alexandra Konstantinopoulou', seats_left: 0, seats_total: 5, playing: false });
    const png = Buffer.from(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    // Chat apps leave out a preview picture that is too large; the Geist card was 262–283 KB.
    expect(png.length).toBeLessThan(300_000);
  });

  it('centres the game name in its inset, a one-word name too', async () => {
    const { default: sharp } = await import('sharp');
    for (const game of ['uno', 'two-truths']) {
      const response = await draw({ game_id: game, host_name: 'Mira', seats_left: 2, seats_total: 4, playing: false });
      const { data, info } = await sharp(Buffer.from(await response.arrayBuffer()))
        .raw()
        .toBuffer({ resolveWithObject: true });
      // The name is the only cream (#fffcf7) ink in the inset, away from its carved corners.
      let left = Infinity;
      let right = -Infinity;
      for (let y = 170; y < 470; y++)
        for (let x = 140; x < 512; x++) {
          const at = (y * info.width + x) * info.channels;
          if (data[at] > 240 && data[at + 1] > 235 && data[at + 2] > 225) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      // Codex's inset runs from x 86 to 566, so its centre is 326. "Uno" was drawn 34 px right of it.
      expect(right, game).toBeGreaterThan(left);
      expect(Math.abs((left + right) / 2 - 326), game).toBeLessThanOrEqual(6);
    }
  });
});
