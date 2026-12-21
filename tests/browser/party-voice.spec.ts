import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

// Exercise the real party UI and hold control with synthetic Web Audio.
// The fixture replaces only the people, relay and device. No app or keys required.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});
test('voice rehearsal gates playback, follows the guest, and releases on blur', async ({
  page,
}) => {
  const source = execFileSync(
    process.execPath,
    ['docs/evidence/destinations/voice-preview/render.cjs', '--stdout'],
    { maxBuffer: 4_000_000 },
  );
  expect(source.subarray(0, 15).toString()).toBe('<!doctype html>');
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({
          body: source,
          contentType: 'text/html',
          headers: { 'Permissions-Policy': 'microphone=(), camera=()' },
        })
      : route.abort(),
  );
  await page.goto('/voice-rehearsal.html?view=list');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const menu = button('Party voice');
  await menu.click();
  await expect(button('Join voice')).toBeDisabled();
  const stereo = page.getByRole('checkbox', { name: 'Use stereo with headphones' });
  await expect(stereo).not.toBeChecked();
  await stereo.check();
  await expect(button('Join voice')).toBeDisabled();
  await page.getByRole('checkbox', { name: 'I’m 18 or older' }).check();
  await button('Join voice').click();
  await expect(button('Mute Mira')).toBeVisible();
  await expect(button('Mute Dev')).toHaveCount(0);
  await button('Mute Mira').click();
  await expect(button('Unmute Mira')).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Dev' })
    .getByRole('button', { name: 'Walk over' })
    .click();
  await menu.click();
  await expect(button('Mute Dev')).toBeVisible();
  await expect(button('Unmute Mira')).toHaveCount(0);
  await button('Test simulated mic').click();
  await button('Enable push to talk').click();
  const hold = button('Hold to talk');
  await expect(hold).toBeEnabled();
  await hold.focus();
  await page.keyboard.down('Space');
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.up('Space');
  await hold.hover();
  await page.mouse.down();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.up();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await menu.click();
  await button('Leave voice').click();
  await expect(hold).toHaveCount(0);
  await menu.click();
  await expect(button('Join voice')).toBeDisabled();
});
