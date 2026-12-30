import { expect, test, type Page } from '@playwright/test';
import { requestAs, showActions, type RoomView } from './helpers';

// Run against the unseeded local app. Who can hear whom is checked in party-spaces.test.tsx.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

test('friends walk between two rooms of one party', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const contexts = await Promise.all(
    [1, 2].map(() => browser.newContext({ ...test.info().project.use, baseURL })),
  );
  try {
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
    for (const [page, name] of [
      [host, 'Mira'],
      [guest, 'Ravi'],
    ] as const) {
      expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
      expect((await requestAs(page, 'profile', 'PUT', { name, avatar: 1 })).status()).toBe(200);
    }
    const created = await requestAs(host, 'rooms', 'POST', {
      game_id: 'uno',
      capacity: 4,
      name: 'Mira',
      room_name: 'Two rooms',
    });
    const { id, code }: RoomView = await created.json();
    await requestAs(host, `rooms/${id}/party`, 'PUT', { zone: 'garden', locked: false });
    await requestAs(guest, 'rooms/join', 'POST', { invite: code, name: 'Ravi', avatar: 1 });
    await Promise.all([host, guest].map((page) => page.goto(`/party/${id}?view=list`)));
    await expect(host.getByText('2 here')).toBeVisible();
    await expect(host.getByRole('region', { name: 'Rooms at this party' })).toHaveCount(0);

    await button(host, 'Party controls').click();
    const controls = host.getByRole('dialog');
    await controls.getByRole('checkbox', { name: 'Frat House' }).click();
    await expect(controls.getByText('Door open to the Frat House.')).toBeVisible();
    await host.keyboard.press('Escape');

    await expect(guest.getByText('There’s a door to the Frat House now.')).toBeVisible();
    const rooms = guest.getByRole('region', { name: 'Rooms at this party' });
    await rooms.getByRole('button', { name: 'Go in to Frat House' }).click();
    await expect(guest.getByText('You’re in the Frat House.')).toBeVisible();
    await expect(guest).toHaveURL(/room=frat/);
    await expect(host.getByText('1 here')).toBeVisible();
    await expect(
      host.getByRole('region', { name: 'Rooms at this party' }).getByText('Ravi'),
    ).toBeVisible();

    // A reload keeps you in the room you were in.
    await guest.reload();
    await expect(guest.getByRole('heading', { name: 'Frat House' })).toBeVisible();
    await expect(rooms.getByText('Mira')).toBeVisible();
    expect(
      await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    // The host's call crosses the door. Closing it brings everyone back.
    await showActions(host);
    await button(host, 'Gather everyone').click();
    await expect(guest.getByText('Mira is calling everyone to the Moonlit garden.')).toBeVisible();
    await button(host, 'Party controls').click();
    await controls.getByRole('checkbox', { name: 'Frat House' }).click();
    await expect(
      guest.getByText(/^That door closed\. You’re in the Moonlit garden\./),
    ).toBeVisible();
    await expect(guest).not.toHaveURL(/room=/);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
