import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test.use({ trace: 'off', screenshot: 'off', video: 'off', permissions: [] });

let body: Buffer;
test.beforeAll(() => {
  body = execFileSync(
    process.execPath,
    ['docs/evidence/destinations/dance-preview/render.cjs', '--stdout'],
    { maxBuffer: 4_000_000 },
  );
  expect(body.subarray(0, 15).toString()).toBe('<!doctype html>');
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test('dance, listen and join from the list at ' + width + 'px', async ({ page }) => {
    const reduced = width === 320 || width === 768;
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.setViewportSize({ width, height: width === 320 ? 568 : 820 });
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'document'
        ? route.fulfill({
            body,
            contentType: 'text/html',
            headers: { 'Permissions-Policy': 'microphone=(), camera=()' },
          })
        : route.abort(),
    );
    await page.goto('/party-dance.html?view=list');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const dance = button('Dance');
    const panel = page.getByRole('dialog', { name: 'Dance together' });
    await expect(button('Party sounds')).toHaveAttribute('aria-pressed', 'false');
    await dance.click();
    await button('Spin').click();
    await expect(button('Spin')).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Dance with Tara')).toContainText('Spinning');
    const face = panel.locator('.dance-face').first();
    if (reduced) await expect(face).toHaveCSS('transform', 'none');
    else await expect(face).not.toHaveCSS('transform', 'none');
    await expect.poll(() => panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await button('Turn on sounds & beat').click();
    await button('Mute beat').click();
    await button('Dance with Mira').click();
    await expect(panel).toHaveCount(0);
    await expect(dance).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('listitem').filter({ hasText: 'You' })).toContainText('Swaying');
    await dance.click();
    await button('Stop dancing').click();
    await expect(button('Dance with Tara')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dance).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('link', { name: 'Go to game' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
