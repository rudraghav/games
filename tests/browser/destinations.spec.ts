import { expect, test, type Page } from '@playwright/test';

test.use({
  launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] },
});

// Requires a local, empty lounge with LOUNGE_ACCESS=everyone.
async function arrive(page: Page, path: string) {
  expect((await page.request.post('/api/dev-session?linked=1')).ok()).toBe(true);
  const named = await page.request.put('/api/backend/v1/profile', {
    data: { name: 'Mira', avatar: 1 },
  });
  expect(named.ok()).toBe(true);
  await page.goto(path);
}

test('switching spaces in the list changes the audience, activity and game shelf', async ({
  page,
}) => {
  await arrive(page, '/lounge?view=list');
  await expect(page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  for (const [zone, name, action, effect, games] of [
    ['terrace', 'Monsoon terrace', 'Release lanterns', 'releases three lanterns', 6],
    ['garden', 'Moonlit garden', 'Feed the koi', 'feeds the koi', 5],
    ['reef', 'Coral club', 'Blow bubbles', 'blows a trail of bubbles', 3],
    ['stars', 'Starlight observatory', 'Align the planets', 'lines up the planets', 3],
  ] as const) {
    await page.getByRole('button', { name: 'Spaces', exact: true }).click();
    const spaces = page.getByRole('dialog', { name: 'Explore the lounges' });
    const link = spaces.getByRole('link', { name: new RegExp(name) });
    await expect(link).toHaveAttribute('href', '/lounge?zone=' + zone + '&view=list');
    await link.click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    const host = page.getByRole('button', { name: 'Start a game here', exact: true });
    await expect(host).toBeVisible();
    const sent = page.waitForResponse((r) => r.url().endsWith('/v1/lounge/zones/' + zone + '/say'));
    await page.getByRole('button', { name: action, exact: true }).click();
    expect((await sent).ok()).toBe(true);
    await expect(page.locator('.space-visits [role=status]')).toHaveText('Mira ' + effect);
    await host.click();
    const sheet = page.getByRole('dialog', { name: 'Start a game at this table' });
    await expect(sheet.locator('.lounge-picker input[type=radio]')).toHaveCount(games);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('link', { name: 'Private Tarot' })).toHaveCount(
      zone === 'stars' ? 1 : 0,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});

test.describe('map controls', () => {
  test('walk and zoom controls stay clear of Spaces', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await arrive(page, '/lounge?zone=garden&fallback=off&dpr=1');
    await expect(page.locator('.lounge-canvas')).toBeVisible();
    for (const width of [320, 362, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 820 });
      const spaces = page.getByRole('button', { name: 'Spaces', exact: true });
      await expect(spaces).toBeInViewport();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const tools = document
              .querySelector('.lounge-map .space-tools')!
              .getBoundingClientRect();
            const zoom = document.querySelector('.lounge-zoom')!.getBoundingClientRect();
            return (
              tools.right <= zoom.left ||
              zoom.right <= tools.left ||
              tools.bottom <= zoom.top ||
              zoom.bottom <= tools.top
            );
          }),
        )
        .toBe(true);
      await spaces.click();
      await expect(page.getByRole('dialog', { name: 'Explore the lounges' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: 'List view' }).click();
    await expect(page.getByRole('button', { name: 'Feed the koi' })).toBeVisible();
  });
});

test('Frat House opens all four local tables and can switch opponent', async ({ page }) => {
  await arrive(page, '/lounge?zone=frat&view=list');
  for (const name of ['Beer pong', 'Flip cup', 'Pool', 'Darts']) {
    await page.getByRole('button', { name: 'House games' }).click();
    await page.getByRole('button', { name: 'Play ' + name }).click();
    const game = page.getByRole('dialog', { name: 'House game', exact: true });
    await expect(game.getByRole('group', { name: /table\./ })).toBeVisible();
    await game.getByRole('button', { name: 'Switch to two players' }).click();
    await expect(game.getByRole('button', { name: 'Switch to house opponent' })).toBeVisible();
    await game.getByRole('button', { name: 'Back to Frat House' }).click();
    await expect(game).toHaveCount(0);
  }
});
test('Dune Palace offers all four stops and shows what you pick up', async ({ page }) => {
  await arrive(page, '/lounge?zone=dunes&view=list');
  const guide = page.getByRole('button', { name: 'Festival map' });
  await guide.click();
  for (const name of ['Palace stage', 'Afterglow tent', 'Desert camp', 'Chai stall']) {
    await expect(page.getByRole('button', { name: 'Walk to ' + name })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Get chai' }).click();
  await expect(page.getByText(/Chai stall · Holding a chai/)).toBeVisible();
});
test('map context loss preserves access to the festival', async ({ page }) => {
  await arrive(page, '/lounge?zone=dunes');
  const map = page.getByRole('application', { name: /Dune Palace map/ });
  await expect(map).toBeVisible();
  await map.locator('canvas.lounge-canvas').dispatchEvent('webglcontextlost');
  await expect(page.getByRole('main', { name: 'Dune Palace as a list' })).toBeVisible();
  await page.getByRole('button', { name: 'Festival map' }).click();
  await expect(page.getByRole('button', { name: 'Listen at Palace stage' })).toBeVisible();
});
test('Frat House serves a drink and assembles a backyard s’more without a timer', async ({
  page,
}) => {
  await arrive(page, '/lounge?zone=frat&view=list');
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await press('House games');
  await press('Go and mix · Drinks bar');
  await press('Coffee');
  await press('Ice cream');
  await press('Take cold brew float');
  await expect(page.getByText(/Holding a coffee/).first()).toBeVisible();
  await press('House games');
  await press('Go and toast · Backyard bonfire');
  await press('Toast without timer');
  await press('Turn skewer');
  await press('Turn skewer');
  await press('Add chocolate & crackers');
  await press('Take s’more');
  await expect(page.getByText(/Holding a sweet/).first()).toBeVisible();
});

test('looking at a place on the map never moves you or starts anything', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await arrive(page, '/lounge?zone=frat&fallback=off&dpr=1');
  await expect(page.locator('.lounge-canvas')).toBeVisible();
  const open = page.getByRole('button', { name: 'Show the small map' });
  if (await open.isVisible()) await open.click();
  const you = page.locator('.lounge-minimap-self');
  const spot = async () => [await you.getAttribute('cx'), await you.getAttribute('cy')].join();
  const start = await spot();
  const pool = page.getByRole('button', { name: 'Look at Pool' });
  await pool.focus();
  await page.keyboard.press('Enter');
  const look = page.getByRole('dialog', { name: 'Pool' });
  await expect(look).toContainText('Trophy hall');
  await expect(look.getByRole('button', { name: 'Go and play Pool' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(look).toHaveCount(0);
  await expect(pool).toBeFocused();
  expect(await spot()).toBe(start);
  // Walking there starts nothing. From then on the button plays at once.
  await page.keyboard.press('Enter');
  await look.getByRole('button', { name: 'Walk to Pool' }).click();
  await expect(look).toHaveCount(0);
  await expect.poll(spot).not.toBe(start);
  await expect(page.getByRole('dialog', { name: 'House game', exact: true })).toHaveCount(0);
  await pool.focus();
  await page.keyboard.press('Enter');
  await expect(look).toContainText('You’re here');
  await look.getByRole('button', { name: 'Play Pool', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'House game', exact: true })).toBeVisible();
});
