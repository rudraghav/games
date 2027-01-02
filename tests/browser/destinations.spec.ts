import { expect, test, type Page } from '@playwright/test';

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
    await game.getByRole('button', { name: 'Back to the room' }).click();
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
  await map.locator('canvas.lounge-canvas').evaluate((canvas) => {
    const gl = (canvas as HTMLCanvasElement).getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('Expected a WebGL 2 surface with loss simulation');
    extension.loseContext();
  });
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

for (const [zone, name, first, step, table, play] of [
  ['beach', 'Beach house', 'Toast a marshmallow', 'Swimming pool', 'Pool table', 'Play pool'],
  ['fair', 'Night fair', '', 'Teacups', 'Darts', 'Play darts'],
  ['lodge', 'Snow lodge', '', 'Hot spring', 'Pool table', 'Play pool'],
] as const) {
  test(`${name}, seen from above, has one button for what you stand beside`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('response', (response) => {
      if (response.status() >= 400 && response.url().includes('/lounge-top-down/')) errors.push(response.url());
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await arrive(page, '/lounge?zone=' + zone + '&fallback=off&dpr=1');
    await expect(page.locator('.lounge-canvas')).toBeVisible();
    const places = page.getByRole('button', { name: 'Places', exact: true });
    const panel = page.getByRole('dialog', { name: 'Places' });
    // A place you step into offers the walk and nothing else.
    await places.click();
    await panel.getByRole('button', { name: 'Walk to ' + step, exact: true }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Play|Toast|Mix|Dance|Pick)/ })).toHaveCount(0);
    // At a game table the button says the game, and starts it at once.
    await places.click();
    await panel.getByRole('button', { name: 'Walk to ' + table, exact: true }).click();
    await page.getByRole('button', { name: play, exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'House game', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'House game', exact: true })).toHaveCount(0);
    if (first) {
      await places.click();
      await panel.getByRole('button', { name: 'Go and ' + first.toLowerCase(), exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Bonfire' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    expect(errors).toEqual([]);
  });
}

test('the rooms seen from above work as a list too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [zone, name, walk, action, effect] of [
    ['beach', 'Beach house', 'Go to the bonfire', 'Feed the fire', 'throws a log on the fire'],
    ['fair', 'Night fair', 'Go to the carousel', 'Set off fireworks', 'sets off fireworks'],
    ['lodge', 'Snow lodge', 'Go to the big tree', 'Light the tree', 'lights up the tree'],
  ] as const) {
    await arrive(page, '/lounge?zone=' + zone + '&view=list');
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    // Enabled once the space has answered. Before that there is nobody to show it to.
    await expect(page.getByRole('button', { name: 'Last Local arcade' })).toBeEnabled();
    await page.getByRole('button', { name: walk, exact: true }).click();
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(page.locator('.space-visits [role=status]')).toHaveText('Mira ' + effect);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});
