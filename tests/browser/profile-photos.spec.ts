import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import { requestAs, type RoomView } from './helpers';

// Run against the unseeded local app. The photo is a drawing from the server's own test files.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

const picture = readFileSync(
  new URL('../../backend/tests/fixtures/photo-with-location.jpg', import.meta.url),
);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
type Profile = components['schemas']['OwnProfileView'];

async function identify(page: Page, name: string) {
  expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
  const saved = await requestAs(page, 'profile', 'PUT', { name, avatar: 1 });
  expect(saved.status()).toBe(200);
}

async function choosePhoto(page: Page) {
  await page
    .locator('.photo-field input[type=file]')
    .setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: picture });
  await button(page, 'Use this photo').click();
}

test('a photo reaches friends at a party, and strangers only when its owner says so', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const contexts = await Promise.all(
    [1, 2, 3].map(() => browser.newContext({ ...test.info().project.use, baseURL })),
  );
  try {
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const [host, friend, stranger] = await Promise.all(contexts.map((c) => c.newPage()));
    await Promise.all([
      identify(host, 'Mira'),
      identify(friend, 'Ravi'),
      identify(stranger, 'Nila'),
    ]);

    await host.goto('/profile');
    await choosePhoto(host);
    await expect(host.getByText('Photo saved.')).toBeVisible();
    await expect(host.locator('.photo-now img')).toBeVisible();
    const read = async (page: Page, id: string) => {
      const answer = await requestAs(page, 'photos', 'POST', { ids: [id] });
      return ((await answer.json()) as components['schemas']['PhotoList']).photos;
    };
    const mine = (await (await requestAs(host, 'me')).json()).profile as Profile;
    const [stored] = await read(host, mine.photo!);
    const bytes = Buffer.from(stored.image, 'base64');
    expect(bytes.length).toBeLessThan(48 * 1024);
    expect(bytes.includes('HIDDEN-NOTE') || bytes.includes('Exif')).toBe(false);
    expect(await read(stranger, mine.photo!)).toEqual([]);

    const created = await requestAs(host, 'rooms', 'POST', {
      game_id: 'uno',
      capacity: 4,
      name: 'Mira',
      room_name: 'Photo party',
    });
    const { id, code }: RoomView = await created.json();
    try {
      await host.goto('/games/uno/rooms/' + id);
      await button(host, 'Host a house party').click();
      await button(host, 'Start party').click();
      await expect(host).toHaveURL((url) => url.pathname === '/party/' + id);
      const joined = await requestAs(friend, 'rooms/join', 'POST', { invite: code, name: 'Ravi' });
      expect(joined.status()).toBe(200);
      await friend.goto('/party/' + id);
      // Ravi adds theirs without leaving the party.
      await button(friend, 'Add your photo').click();
      await choosePhoto(friend);
      await expect(button(friend, 'Add your photo')).toHaveCount(0);
      for (const page of [host, friend]) {
        await button(page, 'List view').click();
        await expect(page.locator('.house-list img.avatar-photo')).toHaveCount(2);
      }
    } finally {
      await requestAs(host, 'rooms/' + id + '/party', 'DELETE').catch(() => undefined);
    }

    await host.goto('/profile');
    await expect(button(host, 'Show it in public lounges')).toBeDisabled();
    await host.getByRole('checkbox', { name: /I am 18 or older/ }).check();
    await button(host, 'Show it in public lounges').click();
    await expect(button(host, 'Hide it in public lounges')).toBeVisible();
    expect(await read(stranger, mine.photo!)).toHaveLength(1);
    await button(host, 'Hide it in public lounges').click();
    await expect(button(host, 'Show it in public lounges')).toBeVisible();
    expect(await read(stranger, mine.photo!)).toEqual([]);

    await button(host, 'Remove photo').click();
    await expect(host.getByText('Photo removed.')).toBeVisible();
    expect(await read(host, mine.photo!)).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
