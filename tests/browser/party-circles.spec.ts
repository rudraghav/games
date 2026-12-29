import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test.use({ trace: 'off', screenshot: 'off', video: 'off', permissions: [] });

let body: Buffer;
test.beforeAll(() => {
  body = execFileSync(
    process.execPath,
    ['docs/evidence/destinations/circles-preview/render.cjs', '--stdout'],
    { maxBuffer: 4_000_000 },
  );
  expect(body.subarray(0, 15).toString()).toBe('<!doctype html>');
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test('consent and a fresh conversation for each group at ' + width + 'px', async ({ page }) => {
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
    await page.goto('/party-circles.html?view=list');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const open = button('Conversation circle');
    const panel = page.getByRole('dialog', { name: 'Conversation circle' });
    const members = panel.getByRole('list', { name: 'Circle members' }).getByRole('listitem');
    const notes = panel.getByRole('log', { name: 'Circle notes' });
    async function send(text: string) {
      await panel.getByRole('textbox', { name: 'Message your circle' }).fill(text);
      await button('Send').click();
      await expect(notes).toContainText(text);
    }
    await open.click();
    await button('Accept invitation').click();
    await expect(notes).toContainText('Hey! Fancy a game after this?');
    await send('Where should we meet?');
    await expect(notes).toContainText('Come by the pond.', { timeout: 8000 });
    await page.keyboard.press('Escape');
    await open.click();
    await expect(notes).toContainText('Where should we meet?');
    await button('Leave circle').click();
    await expect(panel).toHaveCount(0);
    await open.click();
    await button('Invite Dev').click();
    await expect(members).toHaveCount(2, { timeout: 8000 });
    await expect(notes).toBeVisible();
    await expect(notes).not.toContainText('Where should we meet?');
    await send('Just between us');
    await button('Invite another guest').click();
    await button('Invite Tara').click();
    await expect(members).toHaveCount(3, { timeout: 8000 });
    await expect(notes).toBeVisible();
    await expect(notes).not.toContainText('Just between us');
    await send('Ready, everyone?');
    await expect.poll(() => panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await button('Leave circle').click();
    await expect(panel).toHaveCount(0);
    await expect(button('Dance')).toBeVisible();
    await expect(button('Game tables')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
