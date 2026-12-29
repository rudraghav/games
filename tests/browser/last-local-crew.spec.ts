import { execFileSync } from 'node:child_process';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// The real waiting room and game in two tabs that talk through a BroadcastChannel.
// No party, server, relay or key. `scripts/last-local/crew-page.mjs` says what is replaced.
test.use({ trace: 'off', screenshot: 'off', video: 'off', reducedMotion: 'reduce' });

let source: Buffer;
test.beforeAll(() => {
  source = execFileSync(process.execPath, ['scripts/last-local/crew-page.mjs'], {
    maxBuffer: 24_000_000,
  });
});
async function open(context: BrowserContext, name: string, errors: string[]) {
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(name + ': ' + error.message));
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({ body: source, contentType: 'text/html' })
      : route.abort(),
  );
  await page.goto('/team-run-check.html?me=' + name);
  await expect(page.getByRole('heading', { name: 'Team run' })).toBeVisible();
  return page;
}
const seats = (page: Page) => page.getByRole('list', { name: 'Team' }).getByRole('listitem');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const room = (page: Page) => page.getByRole('heading', { name: 'Team run' });

test('friends gather, play one run on two screens, wait for each other, and hear why it closed', async ({
  context,
}) => {
  const errors: string[] = [];
  const asha = await open(context, 'asha', errors);
  await expect(button(asha, 'Start')).toBeDisabled();
  await expect(asha.getByText('Friends at the party can join from the arcade.')).toBeVisible();

  const bo = await open(context, 'bo', errors);
  await expect(seats(bo)).toHaveText([/^Asha.*Host$/, /^You/, '2 places open']);
  await expect(button(bo, 'Start')).toHaveCount(0);
  await expect(bo.getByRole('group', { name: 'Horde size' })).toBeHidden();

  // A gun chosen on one screen shows on the other.
  await button(bo, 'Change gun').click();
  await bo
    .getByRole('button', { name: /Three Wishes/ })
    .first()
    .click();
  await bo
    .getByRole('button', { name: /Three Wishes/ })
    .last()
    .click();
  await expect(room(bo)).toBeVisible();
  await expect(seats(asha).nth(1)).toHaveText(/Bo.*Three Wishes/);

  await button(asha, 'Classic').click();
  await button(asha, 'Start').click();
  for (const page of [asha, bo]) {
    await expect(room(page)).toBeHidden();
    await expect(page.locator('[data-wave]')).toBeVisible();
  }

  await bo.getByRole('button', { name: 'Pause' }).click();
  await expect(asha.getByText('Teammate paused')).toBeVisible();
  await expect(bo.getByText('If you leave, your friends play on.')).toBeAttached();
  await button(bo, 'Resume').click();
  await expect(asha.getByText('Teammate paused')).toBeHidden();

  // The host leaves while the guest is in the middle of the run.
  await asha.getByRole('button', { name: 'Pause' }).click();
  await expect(asha.getByText('If you leave, the run ends for everyone.')).toBeAttached();
  await button(asha, 'Back to party').click();
  await expect(asha).toHaveTitle('Back at the party');
  await expect(bo.getByRole('alert')).toHaveText('Asha left, so this run is closed.');
  await expect(seats(bo)).toHaveCount(0);
  await expect(button(bo, 'Back to party')).toBeFocused();
  await button(bo, 'Back to party').click();
  await expect(bo).toHaveTitle('Back at the party');
  expect(errors).toEqual([]);
});

test('a guest who closes the page does not stop the run', async ({ context }) => {
  const errors: string[] = [];
  const asha = await open(context, 'asha', errors);
  const bo = await open(context, 'bo', errors);
  await expect(seats(asha)).toHaveCount(3);
  await button(asha, 'Start').click();
  await expect(room(bo)).toBeHidden();
  await bo.goto('about:blank');
  await expect(asha.getByText('Bo left the run')).toBeVisible();
  await expect(asha.locator('[data-wave]')).toHaveText('Round 1');
  expect(errors).toEqual([]);
});
