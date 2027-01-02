import { expect, test } from '@playwright/test';
import { homeGameCount } from './home-catalogue';

test.use({ trace: 'off', screenshot: 'off' });

test('Bay 06 is a searchable Solo game with an account gate', async ({ page }, info) => {
  const carRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.endsWith('.glb') || path.startsWith('/bay06/studio/')) carRequests.push(path);
  });
  await page.goto('/');
  const library = page.getByRole('region', { name: 'Games', exact: true });
  const search = library.getByRole('searchbox', { name: 'Search games' });
  const tile = library.getByRole('link', { name: 'Open Bay 06', exact: true });
  const choose = (name: string) => library.getByRole('button', { name, exact: true }).click();
  await expect(library.locator('.game-tile')).toHaveCount(homeGameCount);
  await expect(page.locator('a[href="/bay06"], a[href="/games/bay06"]')).toHaveCount(1);
  await expect(tile).toHaveAttribute('href', '/games/bay06');
  await expect(tile.locator('.game-art')).toHaveCSS('background-image', /bay06\/cover\.webp/);
  await expect(tile.locator('.game-tile-meta')).toContainText('Solo');
  await search.fill('bay06');
  await expect(library.locator('.game-tile')).toHaveCount(1);
  await expect(tile).toBeVisible();
  await search.press('Escape');
  for (const filter of ['With friends', 'Quick with bots', 'Two players', 'For teams']) {
    await choose(filter);
    await expect(tile).toHaveCount(0);
  }
  await choose('Solo');
  await expect(tile).toBeVisible();
  if (process.env.BAY06_CAPTURE) {
    await page.evaluate(() => document.fonts.ready);
    await tile.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.vercel/bay06-qa/solo-${info.project.name}.png` });
  }
  for (const term of [
    'cars',
    'garage',
    'car customisation',
    'car customization',
    'tuning',
    'BAY 06',
  ]) {
    await search.fill(term);
    await expect(tile).toBeVisible();
  }
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/bay06$/);
  await expect(page.getByRole('link', { name: 'Sign in to enter' })).toHaveAttribute(
    'href',
    '/sign-in?next=%2Fbay06',
  );
  await expect(page.locator('iframe[src*="bay06"]')).toHaveCount(0);
  expect(carRequests).toEqual([]);
});
