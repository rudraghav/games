import { expect, test, type Page } from '@playwright/test';
import { requestAs, type RoomView } from './helpers';

// Run against the unseeded local app. Alerts that reach a closed browser need a real push service:
// their message, signature and address checks are in backend/tests/test_friends.py.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

test('two people become friends at a party, and one invites the other to come back', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const contexts = await Promise.all(
    [1, 2].map(() => browser.newContext({ ...test.info().project.use, baseURL })),
  );
  try {
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const [mira, leo] = await Promise.all(contexts.map((c) => c.newPage()));
    expect((await mira.request.post('/api/dev-session?linked=1')).status()).toBe(200);
    expect((await leo.request.post('/api/dev-session')).status()).toBe(200);
    // The home page reads nothing for a visitor who has never played here.
    await contexts[1].addInitScript(() =>
      localStorage.setItem('games:player:v1', JSON.stringify({ name: 'Leo', avatar: 2 })),
    );
    const created = await requestAs(mira, 'rooms', 'POST', {
      game_id: 'uno',
      capacity: 4,
      name: 'Mira',
      room_name: 'Garden party',
      party_zone: 'garden',
      party_hangout: true,
    });
    const { id, code }: RoomView = await created.json();
    await requestAs(leo, 'rooms/join', 'POST', { invite: code, name: 'Leo', avatar: 2 });
    await Promise.all([mira, leo].map((page) => page.goto(`/party/${id}`)));

    await button(leo, 'List view').click();
    await button(leo, 'Add Mira as a friend').click();
    await expect(leo.getByText('Asked', { exact: true })).toBeVisible();
    await expect(mira.getByText('Leo wants to be friends')).toBeVisible({ timeout: 30_000 });
    await button(mira, 'Accept').click();
    await expect(mira.getByText('Leo wants to be friends')).toHaveCount(0);

    // Leo goes home. Mira asks them back with one tap.
    expect((await requestAs(leo, `rooms/${id}/leave`, 'POST')).status()).toBe(200);
    await mira.reload();
    await button(mira, 'Party controls').click();
    await button(mira, 'Invite Leo').click();
    await expect(mira.getByText('Invited Leo.')).toBeVisible();
    await expect(button(mira, 'Cancel invitation for Leo')).toBeVisible();
    await leo.goto('/');
    await expect(leo.getByRole('heading', { name: 'House party' })).toBeVisible();
    await expect(leo.getByText('Mira invited you to Garden party')).toBeVisible();
    await button(leo, 'Join Garden party').click();
    await expect(button(leo, /See guests, 2 here/)).toBeVisible();

    // Either can end it, and it ends for both.
    await leo.goto('/profile#friends');
    await button(leo, 'Remove Mira from your friends').click();
    await button(leo, 'Remove Mira').click();
    await expect(leo.getByText(/^No friends yet/)).toBeVisible();
    const left = await (await requestAs(mira, 'friends', 'GET')).json();
    expect(left.friends).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
