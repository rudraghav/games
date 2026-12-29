import { expect, test, type Page } from '@playwright/test';
import { requestAs, type RoomView } from './helpers';

// Run against the unseeded local app. Sound itself is checked in party-speaker.test.tsx.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

test('one guest puts a record on and everyone at the party gets it', async ({
  browser,
  baseURL,
}) => {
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
      room_name: 'Record party',
    });
    const { id, code }: RoomView = await created.json();
    await requestAs(host, `rooms/${id}/party`, 'PUT', { zone: 'garden', locked: false });
    await requestAs(guest, 'rooms/join', 'POST', { invite: code, name: 'Ravi', avatar: 1 });
    const party = `/party/${id}?view=list`;

    // The party opens with music chosen, and asks before making a sound.
    await host.goto(party);
    await expect(host.getByText('Night Bus Home is playing.')).toBeVisible();
    await expect(button(host, 'Music, Night Bus Home playing, muted')).toBeVisible();
    await host.getByRole('status').getByRole('button', { name: 'Turn on sound' }).click();
    await expect(button(host, 'Music, Night Bus Home playing')).toBeVisible();
    // With someone here already, saying hello comes first and the music waits its turn.
    await guest.goto(party);
    await expect(guest.getByText('Wave to say hello.')).toBeVisible();
    await guest.getByRole('status').getByRole('button', { name: 'Dismiss' }).click();
    await expect(guest.getByText('Night Bus Home is playing.')).toBeVisible();
    await expect(button(guest, 'Music, Night Bus Home playing, muted')).toBeVisible();

    await button(guest, /^Music,/).click();
    const crate = guest.getByRole('dialog', { name: 'Music' });
    await crate.getByRole('button', { name: /Baraat Bass/ }).click();
    await expect(crate.getByText('Dhol and bass · Your pick')).toBeVisible();
    await expect(host.getByText('Ravi put on Baraat Bass.')).toBeVisible();
    await expect(button(host, 'Music, Baraat Bass playing')).toBeVisible();
    expect(
      await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    await button(host, /^Music,/).click();
    await expect(host.getByText('Dhol and bass · Ravi’s pick')).toBeVisible();
    await button(host, 'Stop the music for everyone').click();
    await expect(crate.getByText('No music')).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
