import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

let source: Buffer;
test.beforeAll(() => {
  source = execFileSync(
    process.execPath,
    ['docs/evidence/destinations/tables-preview/render.cjs', '--stdout'],
    { maxBuffer: 4_000_000 },
  );
  expect(source.subarray(0, 15).toString()).toBe('<!doctype html>');
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test('visit, open and free a party table at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 820 });
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'document'
        ? route.fulfill({
            body: source,
            contentType: 'text/html',
            headers: { 'Permissions-Policy': 'microphone=(), camera=()' },
          })
        : route.abort(),
    );
    await page.goto('/party-tables.html?view=list');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const directory = button('Game tables');
    const back = page.getByRole('link', { name: 'Go to party' });
    const fourth = page.getByRole('button', { name: /^Table 4, Open a game/ });
    await directory.click();
    await page.getByRole('button', { name: /^Table 2, Housie/ }).click();
    await button('Visit table').click();
    await expect(page.getByRole('heading', { name: 'Across the room' })).toBeVisible();
    await back.click();
    await directory.click();
    await fourth.click();
    const choice = page.getByRole('combobox', { name: 'Game', exact: true });
    await expect(choice).toBeEnabled();
    await choice.selectOption('four-in-a-row');
    await expect(choice).toHaveValue('four-in-a-row');
    await button('Open table').click();
    await expect(page.getByRole('group', { name: 'Match the views' })).toBeVisible();
    await back.click();
    await directory.click();
    await page.getByRole('button', { name: /^Table 4, Four in a Row/ }).click();
    await button('Close table').click();
    await button('Confirm close').click();
    await directory.click();
    await expect(fourth).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
